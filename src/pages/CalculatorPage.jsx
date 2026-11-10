import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  AlertTriangle,
  BookOpenCheck,
  Calculator,
  Landmark,
  Layers,
  Package,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card, Input, PageHeader, Select, TONES } from "../components/ui.jsx";
import { TaxBreakdown, TaxComposition } from "../components/tax/TaxBreakdown.jsx";
import { NcmPicker } from "../components/ncm/NcmPicker.jsx";
import { useApp } from "../context/AppContext.jsx";
import { EMPTY_PRODUCT } from "../data/seed.js";
import { COUNTRIES, INCOTERMS, UFS, UNITS, agenciesFor, countryByIso, segmentForNcm } from "../lib/constants.js";
import { cn, flag, formatBRL, formatNumber, formatPercent } from "../lib/utils.js";
import { calculateImport } from "../lib/tax.js";
import { getNcm } from "../services/siscomex.js";

function FieldLabel({ children, hint }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-[11px] font-medium text-slate-600">{children}</span>
      {hint ? <span className="text-[9.5px] text-slate-400">{hint}</span> : null}
    </div>
  );
}

function SummaryRow({ label, value, muted = false, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className={cn("text-[11px]", muted ? "text-slate-400" : "text-slate-500")}>{label}</span>
      <span className={cn("tnum text-[11.5px]", strong ? "font-semibold text-slate-900" : "font-medium text-slate-700")}>{value}</span>
    </div>
  );
}

export function CalculatorPage({ navigate, param }) {
  const { products, settings, openForm, evaluate, toast, tributos } = useApp();
  const blank = () => ({
    ...EMPTY_PRODUCT,
    currency: settings.currency,
    exchange: settings.exchange,
    destinationUf: settings.uf,
    rates: {
      ...EMPTY_PRODUCT.rates,
      icms: settings.icms,
      siscomex: 0,
      afrmm: 0,
    },
  });

  const [draft, setDraft] = useState(blank);
  const [entry, setEntry] = useState(null);
  const [loadingNcm, setLoadingNcm] = useState(false);
  const [loadedFrom, setLoadedFrom] = useState(null);

  const applyEntry = (base, ncmEntry) => ({
    ...base,
    ncm: ncmEntry.code,
    ncmDescription: ncmEntry.description,
      category: base.category || segmentForNcm(ncmEntry.code)?.id || "",
      classificationConfirmed: base.ncm === ncmEntry.code ? base.classificationConfirmed : false,
    rates: {
      ...base.rates,
      ii: ncmEntry.tributos?.ii ?? base.rates.ii,
      ipi: ncmEntry.tributos?.ipi ?? base.rates.ipi,
    },
  });

  useEffect(() => {
    if (!param) return;
    let active = true;
    const decoded = decodeURIComponent(param);
    const product = products.find((item) => item.id === decoded);
    if (product) {
      setDraft({
        ...blank(),
        ...product,
        rates: { ...EMPTY_PRODUCT.rates, ...(product.rates ?? {}) },
      });
      setLoadedFrom(product.name);
      getNcm(product.ncm).then((found) => active && setEntry(found)).catch(() => {});
      return () => {
        active = false;
      };
    }
    if (/^\d{4}\.\d{2}\.\d{2}$/.test(decoded)) {
      setLoadingNcm(true);
      getNcm(decoded)
        .then((found) => {
          if (!active || !found) return;
          setEntry(found);
          setDraft((prev) =>
            applyEntry(
              {
                ...prev,
                ncm: found.code,
                ncmDescription: found.description,
                category: segmentForNcm(found.code)?.id ?? prev.category,
              },
              found,
            ),
          );
          setLoadedFrom(`NCM ${found.code}`);
        })
        .finally(() => active && setLoadingNcm(false));
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);

  const set = (key, value) => setDraft((prev) => ({
    ...prev,
    [key]: value,
    ...(["quantity", "unitValue", "currency", "exchange", "freight", "insurance", "incoterm", "siscomexDeclarations", "siscomexAdditions", "customsExpenses", "declarationProcess"].includes(key) ? { valuesConfirmed: false } : {}),
  }));
  const setRate = (key, value) => setDraft((prev) => ({
    ...prev,
    rates: { ...prev.rates, [key]: value },
    ...(key === "afrmm" ? { afrmmConfirmed: false } : {}),
  }));

  const handleNcm = async (item) => {
    setLoadingNcm(true);
    const found = await getNcm(item.code);
    setLoadingNcm(false);
    if (!found) return;
    setEntry(found);
    setDraft((prev) => applyEntry({ ...prev, category: "", classificationConfirmed: false }, found));
    setLoadedFrom(`NCM ${found.code}`);
  };

  const handleOrigin = (iso) => {
    const country = countryByIso(iso);
    setDraft((prev) => ({ ...prev, originIso: iso, origin: country?.nome ?? "", valuesConfirmed: false }));
  };

  const handleDestination = (uf) => {
    const found = UFS.find((item) => item.uf === uf);
    setDraft((prev) => ({
      ...prev,
      destinationUf: uf,
      valuesConfirmed: false,
      rates: { ...prev.rates, icms: found?.icms ?? prev.rates.icms },
    }));
  };

  const handleTransport = (transportMode) => {
    const afrmm = ["maritime_long_haul", "cabotage"].includes(transportMode) ? (settings.afrmm ?? 8) : 0;
    setDraft((prev) => ({ ...prev, transportMode, valuesConfirmed: false, afrmmConfirmed: false, rates: { ...prev.rates, afrmm } }));
  };

  const restore = () => {
    if (!entry?.tributos) {
      toast({ type: "info", title: "Sem alíquotas oficiais", message: "Selecione uma NCM para carregar II e IPI da TEC/TIPI." });
      return;
    }
    setDraft((prev) => ({ ...prev, rates: { ...prev.rates, ii: entry.tributos.ii, ipi: entry.tributos.ipi } }));
    toast({ type: "success", title: "Alíquotas restauradas", message: `II ${entry.tributos.ii}% · IPI ${entry.tributos.ipi}%` });
  };

  const clear = () => {
    setDraft(blank());
    setEntry(null);
    setLoadedFrom(null);
  };

  const tax = useMemo(() => calculateImport(draft), [draft]);
  const result = useMemo(() => evaluate(draft), [draft, evaluate]);
  const agencies = useMemo(() => agenciesFor(draft.ncm, `${draft.name} ${draft.description}`), [draft.ncm, draft.name, draft.description]);
  const country = countryByIso(draft.originIso);
  const official = tributos?.[draft.ncm] ?? entry?.tributos ?? null;
  const changedRates = official && (Number(draft.rates.ii) !== Number(official.ii) || Number(draft.rates.ipi) !== Number(official.ipi));
  const countryHasPreference = Boolean(country?.acordo);
  const manufacturerDescriptionProvided = Boolean(String(draft.description ?? "").trim());
  const watchCaseMayConflict = /^9101\./.test(draft.ncm) && /\b(aço|aco|steel|inox|stainless)\b/i.test(draft.description ?? "");
  const accuracyItems = [
    [manufacturerDescriptionProvided, "Descrição do fabricante informada"],
    [Boolean(entry?.code === draft.ncm && draft.classificationConfirmed && !watchCaseMayConflict), "NCM conferida para este produto"],
    [Boolean(draft.originIso), "País de origem confirmado"],
    [Boolean(draft.transportMode), "Modal de transporte informado"],
    [draft.transportMode !== "other_waterway" || draft.afrmmConfirmed, "AFRMM fluvial/lacustre conferido"],
    [Boolean(draft.declarationProcess), "Tipo de declaração informado"],
    [Boolean(draft.valuesConfirmed), "Preço, frete, seguro e câmbio conferidos"],
  ];
  const pendingAccuracy = accuracyItems.filter(([done]) => !done).map(([, label]) => label);

  return (
    <div>
      <PageHeader
        eyebrow="Inteligência tributária"
        title="Simulador tributário"
        subtitle="Informe os dados do produto e da operação. O resultado fica mais confiável quando NCM, transporte, câmbio e custos vêm dos documentos reais."
        actions={
          <>
            <Button variant="secondary" icon={BookOpenCheck} onClick={() => navigate("ncm")}>
              Consultar NCM
            </Button>
            <Button
              icon={Package}
              onClick={() =>
                openForm({
                  ...draft,
                  name: draft.name || (draft.ncmDescription ? `Importação ${draft.ncm}` : ""),
                })
              }
            >
              Levar ao cadastro
            </Button>
          </>
        }
      />

      {loadedFrom ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50/70 px-3 py-2 text-[10.5px] text-blue-700 ring-1 ring-inset ring-blue-200/60">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="size-3.5" /> Cálculo carregado de <span className="font-semibold">{loadedFrom}</span>
            {country ? <span className="text-blue-500">· origem {country.nome}</span> : null}
          </span>
          <button onClick={clear} className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-600">
            <Trash2 className="size-3" /> Limpar
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <BookOpenCheck className="size-4" />
                </span>
                <div>
                  <h2 className="text-[13px] font-semibold text-slate-900">Classificação e valores</h2>
                  <p className="text-[10.5px] text-slate-500">Use a descrição técnica e confirme a NCM do produto, não apenas o nome comercial.</p>
                </div>
              </div>
              {entry ? <Badge tone="emerald" dot>Tabela oficial</Badge> : null}
            </div>

            <div className="mb-3">
              <FieldLabel hint="use a descrição do fornecedor; acrescente detalhes técnicos se disponíveis">Descrição do fabricante</FieldLabel>
              <textarea
                value={draft.description}
                onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value, classificationConfirmed: false }))}
                rows={3}
                className="w-full resize-y rounded-xl border-0 bg-white px-3 py-2 text-[12px] text-slate-700 ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500"
                placeholder="Cole a descrição do produto fornecida pelo fabricante ou fornecedor."
              />
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">
                Não há tamanho mínimo para simular. Para conferir a NCM, complemente com dados que diferenciam o produto, como função, material da caixa e tipo de movimento.
              </p>
            </div>

            <FieldLabel hint={loadingNcm ? "carregando…" : entry ? entry.code : "busque por código ou descrição"}>NCM</FieldLabel>
            <NcmPicker value={draft.ncm} onSelect={handleNcm} placeholder="Ex.: 8517.13.00 ou smartphone" />

            {entry ? (
              <div className="mt-2 rounded-xl bg-slate-50 p-2.5 ring-1 ring-inset ring-slate-200/60">
                <p className="line-clamp-2 text-[10.5px] leading-relaxed text-slate-500">{entry.description}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-white px-1.5 py-0.5 text-[9.5px] font-medium text-slate-600 ring-1 ring-slate-200">
                  II {formatPercent(entry.tributos?.ii ?? 0, 2)}
                  </span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[9.5px] font-medium text-slate-600 ring-1 ring-slate-200">
                    IPI {formatPercent(entry.tributos?.ipi ?? 0, 2)}
                  </span>
                  {entry.excecoes?.length ? <Badge tone="amber">{entry.excecoes.length} exceção(ões)</Badge> : null}
                  {entry.tributos?.bk ? <Badge tone="blue">BK</Badge> : null}
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-amber-700">
                  A tabela confirma o código e as alíquotas. Ela não confirma que a NCM corresponde ao seu produto: compare descrição, composição e função com a mercadoria e a documentação técnica.
                </p>
                <label className="mt-2 flex items-start gap-2 text-[10.5px] leading-relaxed text-slate-600">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-emerald-600"
                    checked={Boolean(draft.classificationConfirmed)}
                    onChange={(e) => set("classificationConfirmed", e.target.checked)}
                  />
                  Conferi a NCM com as características reais do produto ou com meu despachante.
                </label>
                {watchCaseMayConflict ? (
                  <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-2.5 py-2 text-[10px] leading-relaxed text-rose-700">
                    Possível incompatibilidade: a posição 9101 é para relógios com caixa de metal precioso ou folheada/chapeada com metal precioso. A descrição menciona aço. Confirme o material da caixa (não apenas da pulseira) e reveja a NCM com a ficha técnica ou o despachante.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Quantidade</FieldLabel>
                <Input type="number" min="1" step="1" value={draft.quantity} onChange={(e) => set("quantity", Number(e.target.value))} />
              </div>
              <div>
                <FieldLabel>Unidade</FieldLabel>
                <Select value={draft.unit} onChange={(e) => set("unit", e.target.value)}>
                  {UNITS.map((unit) => (
                    <option key={unit.code} value={unit.code}>
                      {unit.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel hint={draft.currency}>Valor unitário da mercadoria</FieldLabel>
                <Input type="number" min="0" step="0.01" value={draft.unitValue} onChange={(e) => set("unitValue", Number(e.target.value))} />
              </div>
              <div>
                <FieldLabel>Câmbio (R$)</FieldLabel>
                <Input type="number" min="0" step="0.01" value={draft.exchange} onChange={(e) => set("exchange", Number(e.target.value))} />
              </div>
              <div>
                <FieldLabel hint={draft.currency}>Frete internacional até o Brasil</FieldLabel>
                <Input type="number" min="0" step="0.01" value={draft.freight} onChange={(e) => set("freight", Number(e.target.value))} />
              </div>
              <div>
                <FieldLabel hint={draft.currency}>Seguro</FieldLabel>
                <Input type="number" min="0" step="0.01" value={draft.insurance} onChange={(e) => set("insurance", Number(e.target.value))} />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <FieldLabel hint="país onde o produto foi produzido">País de origem</FieldLabel>
                <Select value={draft.originIso} onChange={(e) => handleOrigin(e.target.value)}>
                  <option value="">Selecione o país</option>
                  {COUNTRIES.map((item) => (
                    <option key={item.iso} value={item.iso}>
                      {item.nome}
                      {item.acordo ? ` · ${item.acordo}` : ""}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Incoterm</FieldLabel>
                <Select value={draft.incoterm} onChange={(e) => set("incoterm", e.target.value)}>
                  {INCOTERMS.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              Informe o preço da mercadoria separado do frete e do seguro. Se a fatura já inclui alguma dessas parcelas (por exemplo, CIF), separe os valores para não contá-los duas vezes. Confira o Incoterm e os custos na proforma/fatura.
            </p>
          </Card>

          <Card className="p-5">
            <div className="mb-3">
              <h2 className="text-[13px] font-semibold text-slate-900">Detalhes do despacho</h2>
              <p className="mt-0.5 text-[10.5px] text-slate-500">Essas escolhas dependem da rota, do destino e da declaração usada.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Modal de transporte</FieldLabel>
                <Select value={draft.transportMode} onChange={(e) => handleTransport(e.target.value)}>
                  <option value="">Selecione o modal</option>
                  <option value="maritime_long_haul">Marítimo internacional (longo curso)</option>
                  <option value="cabotage">Cabotagem</option>
                  <option value="other_waterway">Fluvial/lacustre — confirmar alíquota</option>
                  <option value="air">Aéreo</option>
                  <option value="road_rail">Rodoviário/ferroviário</option>
                  <option value="courier">Remessa expressa/postal</option>
                </Select>
              </div>
              <div>
                <FieldLabel>UF de destino da mercadoria</FieldLabel>
                <Select value={draft.destinationUf || settings.uf} onChange={(e) => handleDestination(e.target.value)}>
                  {UFS.map((item) => <option key={item.uf} value={item.uf}>{item.uf} — {item.nome}</option>)}
                </Select>
              </div>
              <div className="col-span-2">
                <FieldLabel>Declaração aduaneira</FieldLabel>
                <Select value={draft.declarationProcess} onChange={(e) => set("declarationProcess", e.target.value)}>
                  <option value="">Selecione o processo usado</option>
                  <option value="DI">DI — declaração de importação</option>
                  <option value="DUIMP">DUIMP — declaração única de importação</option>
                  <option disabled>DSI/remessa postal ou expressa — fora do escopo</option>
                </Select>
              </div>
              <div>
                <FieldLabel>Declarações no despacho</FieldLabel>
                <Input type="number" min="1" step="1" disabled={!['DI', 'DUIMP'].includes(draft.declarationProcess)} value={draft.siscomexDeclarations} onChange={(e) => set("siscomexDeclarations", Math.max(1, Number(e.target.value)))} />
              </div>
              <div>
                <FieldLabel>Adições/agrupamentos para taxa</FieldLabel>
                <Input type="number" min="1" step="1" disabled={!['DI', 'DUIMP'].includes(draft.declarationProcess)} value={draft.siscomexAdditions} onChange={(e) => set("siscomexAdditions", Math.max(1, Number(e.target.value)))} />
              </div>
              <div className="col-span-2">
                <FieldLabel>Outras despesas que entram na base do ICMS (R$)</FieldLabel>
                <Input type="number" min="0" step="0.01" value={draft.customsExpenses} onChange={(e) => set("customsExpenses", Number(e.target.value))} />
              </div>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              A taxa Siscomex só é calculada para DI/DUIMP. DSI e remessas postais/expressas (DIR/RTS) seguem outro processo e não estão modeladas nesta estimativa. O AFRMM só é aplicado a frete aquaviário.
            </p>
            {draft.transportMode === "other_waterway" ? (
              <label className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
                <input type="checkbox" className="mt-0.5 accent-amber-600" checked={Boolean(draft.afrmmConfirmed)} onChange={(e) => set("afrmmConfirmed", e.target.checked)} />
                Conferi a alíquota ou a isenção de AFRMM aplicável a esta rota e carga.
              </label>
            ) : null}
            <p className="mt-1 text-[10px] font-medium text-slate-500">
              {['DI', 'DUIMP'].includes(draft.declarationProcess)
                ? `Siscomex estimado: R$ 185,00 por declaração + R$ 29,50 por adição/agrupamento = ${formatBRL(tax.siscomex)}.`
                : "Selecione DI ou DUIMP para estimar a taxa Siscomex desta operação."}
            </p>
            {countryHasPreference ? (
              <p className="mt-2 rounded-lg bg-blue-50 px-2.5 py-2 text-[10px] leading-relaxed text-blue-700">
                O país selecionado tem um acordo comercial associado. O simulador ainda usa a alíquota geral de II; só aplique preferência depois de confirmar regra de origem, produto elegível e certificado/documentação.
              </p>
            ) : null}
            <label className="mt-3 flex items-start gap-2 border-t border-slate-100 pt-3 text-[10.5px] leading-relaxed text-slate-600">
              <input type="checkbox" className="mt-0.5 accent-emerald-600" checked={Boolean(draft.valuesConfirmed)} onChange={(e) => set("valuesConfirmed", e.target.checked)} />
              Conferi moeda, preço, câmbio, frete, seguro, Incoterm, UF de destino, processo e quantidades de declarações/adições nos documentos e com quem prepara o despacho.
            </label>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Calculator className="size-4" />
                </span>
                <div>
              <h2 className="text-[13px] font-semibold text-slate-900">Alíquotas aplicadas</h2>
                  <p className="text-[10.5px] text-slate-500">II e IPI da NCM selecionada; confira as exceções e os dados do produto.</p>
                </div>
              </div>
              <button onClick={restore} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium text-slate-500 transition hover:bg-slate-100">
                <RotateCcw className="size-3" /> Restaurar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { key: "ii", label: "II (%)" },
                { key: "ipi", label: "IPI (%)" },
                { key: "icms", label: "ICMS (%)" },
                { key: "pis", label: "PIS (%)" },
                { key: "cofins", label: "COFINS (%)" },
              ].map((field) => (
                <div key={field.key}>
                  <FieldLabel>{field.label}</FieldLabel>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.rates[field.key]}
                    onChange={(e) => setRate(field.key, Number(e.target.value))}
                    className={cn(
                      "h-9 text-[12px]",
                      (field.key === "ii" || field.key === "ipi") && changedRates && "ring-amber-300",
                    )}
                  />
                </div>
              ))}
              <div>
                <FieldLabel>AFRMM aplicado (%)</FieldLabel>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  disabled={!['maritime_long_haul', 'cabotage', 'other_waterway'].includes(draft.transportMode)}
                  value={draft.rates.afrmm}
                  onChange={(e) => setRate("afrmm", Number(e.target.value))}
                  className="h-9 text-[12px]"
                />
              </div>
            </div>

            {changedRates ? (
              <p className="mt-2 flex items-center gap-1 text-[10px] text-amber-600">
                <Sparkles className="size-3" /> II/IPI divergem da TEC/TIPI oficial para esta NCM.
              </p>
            ) : (
              <p className="mt-2 text-[10px] text-slate-400">
                {official ? "II e IPI da tabela selecionada; confirme tratamento, exceções e preferência por origem." : "Selecione uma NCM para carregar II e IPI da tabela."}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span className="text-[10px] text-slate-400">
                ICMS de referência: {formatPercent(draft.rates.icms, 1)} · UF {draft.destinationUf || settings.uf}
              </span>
              <button onClick={() => navigate("config")} className="text-[10px] font-medium text-brand-700 hover:text-brand-600">
                Ajustar padrões
              </button>
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-5 text-white ring-1 ring-ink-900">
            <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" />
            <div className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-brand-500/20 blur-3xl" />
            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.15em] text-slate-400">Custo estimado da operação</span>
                <Badge tone={pendingAccuracy.length ? "amber" : tax.burden > 70 ? "rose" : tax.burden > 45 ? "amber" : "emerald"}>
                  {pendingAccuracy.length ? `${pendingAccuracy.length} dados pendentes` : `${formatPercent(tax.burden, 1)} de encargos/VA`}
                </Badge>
              </div>
              <p className="tnum mt-1.5 text-[30px] font-semibold leading-none tracking-tight text-white">{formatBRL(tax.total)}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-slate-400">
                <span>
                  VA <span className="tnum text-slate-200">{formatBRL(tax.va)}</span>
                </span>
                <span>
                  Tributos e taxas <span className="tnum text-slate-200">{formatBRL(tax.taxes)}</span>
                </span>
                <span>
                  {formatNumber(draft.quantity)} {draft.unit}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
                <div>
                  <p className="text-[9px] uppercase tracking-wide text-slate-500">Custo unitário</p>
                  <p className="tnum mt-0.5 text-[12px] font-semibold text-white">{formatBRL(tax.unitCost, { digits: 3 })}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wide text-slate-500">Encargos/un.</p>
                  <p className="tnum mt-0.5 text-[12px] font-semibold text-white">{formatBRL(tax.unitTaxes, { digits: 3 })}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wide text-slate-500">Score</p>
                  <p className="tnum mt-0.5 text-[12px] font-semibold text-white">{result.score}/100</p>
                </div>
              </div>
            </div>
          </div>

          <Card className={cn("p-4", pendingAccuracy.length ? "bg-amber-50/70 ring-amber-200" : "bg-emerald-50/70 ring-emerald-200")}>
            <div className="flex items-start gap-2">
              {pendingAccuracy.length ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> : <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />}
              <div>
                <p className="text-[11.5px] font-semibold text-slate-800">{pendingAccuracy.length ? "Revise estes dados para melhorar a estimativa" : "Dados informados e conferidos"}</p>
                {pendingAccuracy.length ? (
                  <ul className="mt-1 list-inside list-disc text-[10px] leading-relaxed text-amber-800">
                    {pendingAccuracy.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                ) : (
                  <p className="mt-1 text-[10px] leading-relaxed text-emerald-800">Confira também exceções tarifárias, anuências e despesas do seu despacho.</p>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[12.5px] font-semibold text-slate-900">Composição dos tributos e taxas</h2>
              <span className="text-[10px] text-slate-400">ICMS por dentro</span>
            </div>
            <TaxComposition tax={tax} legend />
            <div className="mt-3 border-t border-slate-100 pt-1">
              <TaxBreakdown tax={tax} dense showComposition={false} />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 text-[12.5px] font-semibold text-slate-900">Base do cálculo</h2>
            <div className="divide-y divide-slate-100">
              <SummaryRow label={`Mercadoria (${draft.currency})`} value={`${formatNumber(draft.quantity)} × ${formatNumber(draft.unitValue, 2)}`} muted />
              <SummaryRow label="Total da mercadoria" value={`${draft.currency} ${formatNumber(tax.goodsForeign, 2)}`} />
              <SummaryRow label="Frete + seguro" value={`${draft.currency} ${formatNumber(draft.freight + draft.insurance, 2)}`} />
              <SummaryRow label="Câmbio aplicado" value={`R$ ${formatNumber(draft.exchange, 4)}`} />
              <SummaryRow label="Taxa Siscomex estimada" value={formatBRL(tax.siscomex)} />
              <SummaryRow label="Outras despesas aduaneiras" value={formatBRL(tax.customsExpenses)} />
              <SummaryRow label="Valor aduaneiro" value={formatBRL(tax.va)} strong />
            </div>
            <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                {country ? flag(country.iso) : "—"} {country?.nome ?? "Origem não informada"}
              </span>
              <span>{draft.incoterm}</span>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={cn("flex size-8 items-center justify-center rounded-xl", TONES[result.risk.tone].soft)}>
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <p className="text-[11.5px] font-semibold text-slate-800">Conformidade do rascunho</p>
                  <p className="text-[10px] text-slate-400">
                    {result.counts.fail} a corrigir · {result.counts.warn} em atenção
                  </p>
                </div>
              </div>
              <Badge tone={result.risk.tone}>{result.score}/100</Badge>
            </div>
            {agencies.length ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-slate-400">
                  <Landmark className="size-3" /> Anuência:
                </span>
                {agencies.map((agency) => (
                  <span key={agency.sigla} className="rounded bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-medium text-amber-700">
                    {agency.sigla}
                  </span>
                ))}
              </div>
            ) : null}
            <button
              onClick={() => navigate("conformidade")}
              className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-brand-700 hover:text-brand-600"
            >
              Ver checklist completo <ArrowRight className="size-3" />
            </button>
          </Card>

          <p className="px-1 text-[9.5px] leading-relaxed text-slate-400">
            Estimativa gerencial, não é declaração aduaneira. O custo final também pode incluir armazenagem, capatazia, despacho, juros, multas, regimes especiais, benefícios estaduais e tratamentos específicos. Siscomex é estimado pelos números de declarações/adições informados; confirme a classificação, alíquotas e despesas com o despachante antes da compra.
          </p>
        </div>
      </div>
    </div>
  );
}
