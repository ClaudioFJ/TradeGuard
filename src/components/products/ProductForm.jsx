import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Barcode,
  BookOpenCheck,
  Check,
  Landmark,
  Loader2,
  Package,
  RotateCcw,
  ScanBarcode,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Badge, Button, Drawer, Field, Input, Select, Textarea, TONES } from "../ui.jsx";
import { ComplianceChecklist, ComplianceSummary } from "../compliance/ComplianceChecklist.jsx";
import { TaxBreakdown } from "../tax/TaxBreakdown.jsx";
import { NcmPicker } from "../ncm/NcmPicker.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { EMPTY_PRODUCT } from "../../data/seed.js";
import {
  CURRENCIES,
  COUNTRIES,
  INCOTERMS,
  UFS,
  SEGMENTS,
  UNITS,
  agenciesFor,
  countryByIso,
  segmentForNcm,
} from "../../lib/constants.js";
import { cn, formatBRL, formatNumber, formatPercent } from "../../lib/utils.js";
import { validateGtin } from "../../lib/gs1.js";
import { getNcm } from "../../services/siscomex.js";
import { lookupGtin } from "../../services/gs1.js";
import { suggestNcm } from "../../lib/gs1-ncm.js";
import { AFRMM_LONG_HAUL_RATE, calculateImport } from "../../lib/tax.js";
import { validateProductForSave } from "../../lib/compliance.js";

function FormSection({ icon: Icon, title, subtitle, action, tone = "slate", children }) {
  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-xl", TONES[tone].soft)}>
            <Icon className="size-4" />
          </span>
          <div>
            <h3 className="text-[13px] font-semibold tracking-tight text-slate-900">{title}</h3>
            {subtitle ? <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{subtitle}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-3 space-y-3.5 sm:pl-[42px]">{children}</div>
    </section>
  );
}

export function ProductForm() {
  const { form, closeForm, saveProduct, evaluate, toast, catalogReady, settings } = useApp();
  const [draft, setDraft] = useState(EMPTY_PRODUCT);
  const [errors, setErrors] = useState({});
  const [ncmEntry, setNcmEntry] = useState(null);
  const [ncmLoading, setNcmLoading] = useState(false);
  const [gs1Loading, setGs1Loading] = useState(false);
  const [gs1Product, setGs1Product] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [showChecks, setShowChecks] = useState(false);

  useEffect(() => {
    if (!form.open) return undefined;
    const next = form.product ?? EMPTY_PRODUCT;
    setDraft(next);
    setErrors({});
    setNcmEntry(null);
    setGs1Product(null);
    setSuggestions([]);
    setShowChecks(false);
    if (!next.ncm) return undefined;

    let active = true;
    setNcmLoading(true);
    getNcm(next.ncm)
      .then((entry) => {
        if (active) setNcmEntry(entry);
      })
      .finally(() => {
        if (active) setNcmLoading(false);
      });
    return () => {
      active = false;
    };
  }, [form.open, form.product]);

  const setField = (key, value) => {
    setDraft((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "description" ? { classificationConfirmed: false } : {}),
      ...(["quantity", "unitValue", "currency", "exchange", "freight", "insurance", "originIso", "incoterm", "siscomexDeclarations", "siscomexAdditions", "declarationProcess"].includes(key) ? { valuesConfirmed: false } : {}),
    }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const setRate = (key, value) => {
    setDraft((prev) => ({ ...prev, rates: { ...prev.rates, [key]: value }, ...(key === "afrmm" ? { afrmmConfirmed: false } : {}) }));
  };

  const gtinResult = useMemo(() => (draft.gtin ? validateGtin(draft.gtin) : null), [draft.gtin]);
  const gtinPrefix = gtinResult?.prefix ?? null;
  const tax = useMemo(() => calculateImport(draft), [draft]);
  const result = useMemo(() => evaluate(draft), [draft, evaluate]);
  const agencies = useMemo(
    () => agenciesFor(draft.ncm, `${draft.name} ${draft.description}`),
    [draft.ncm, draft.name, draft.description],
  );
  const selectedCountry = countryByIso(draft.originIso);

  const handleNcm = async (item) => {
    setNcmLoading(true);
    setNcmEntry(null);
    try {
      const entry = item.description && item.tributos !== undefined && item.ancestors ? item : await getNcm(item.code);
      if (!entry) return;
      setNcmEntry(entry);
      setDraft((prev) => ({
        ...prev,
        ncm: entry.code,
        ncmDescription: entry.description,
        classificationConfirmed: prev.ncm === entry.code ? prev.classificationConfirmed : false,
        category: prev.category || segmentForNcm(entry.code)?.id || "",
        rates: {
          ...prev.rates,
          ii: entry.tributos?.ii ?? prev.rates.ii,
          ipi: entry.tributos?.ipi ?? prev.rates.ipi,
        },
      }));
      setErrors((prev) => ({ ...prev, ncm: undefined }));
    } finally {
      setNcmLoading(false);
    }
  };

  const handleLookup = async () => {
    if (!gtinResult?.valid) {
      setErrors((prev) => ({ ...prev, gtin: "Informe um GTIN válido antes de consultar." }));
      return;
    }
    setGs1Loading(true);
    const response = await lookupGtin(draft.gtin);
    setGs1Loading(false);
    if (!response.found) {
      toast({ type: "warning", title: "GTIN não encontrado", message: response.reason ?? "Tente outra base ou preencha manualmente." });
      return;
    }
    const product = response.product;
    setGs1Product(product);
    setDraft((prev) => ({
      ...prev,
      name: prev.name || product.name,
      brand: prev.brand || product.brand || "",
      category: prev.category || product.segmentHint || "",
      description:
        prev.description ||
        [product.name, product.brand ? `marca ${product.brand}` : null, product.categories.join(", ")].filter(Boolean).join(". "),
    }));
    setSuggestions(
      suggestNcm({
        text: `${product.name} ${product.brand ?? ""} ${product.categories.join(" ")}`,
        segment: product.segmentHint,
        source: product.sourceId,
      }),
    );
    toast({ type: "success", title: "Produto encontrado", message: `${product.name} · ${product.source}` });
  };

  const handleOrigin = (iso) => {
    const country = countryByIso(iso);
    setDraft((prev) => ({ ...prev, originIso: iso, origin: country?.nome ?? "", valuesConfirmed: false }));
    setErrors((prev) => ({ ...prev, origin: undefined }));
  };

  const handleTransport = (transportMode) => {
    const afrmm = ["maritime_long_haul", "cabotage"].includes(transportMode) ? AFRMM_LONG_HAUL_RATE : 0;
    setDraft((prev) => ({ ...prev, transportMode, valuesConfirmed: false, afrmmConfirmed: false, rates: { ...prev.rates, afrmm } }));
  };

  const handleDestination = (uf) => {
    const destination = UFS.find((item) => item.uf === uf);
    setDraft((prev) => ({ ...prev, destinationUf: uf, valuesConfirmed: false, rates: { ...prev.rates, icms: destination?.icms ?? prev.rates.icms } }));
  };

  const handleCurrency = (code) => {
    const currency = CURRENCIES.find((c) => c.code === code);
    setDraft((prev) => ({ ...prev, currency: code, exchange: currency?.rate ?? prev.exchange, valuesConfirmed: false }));
  };

  const restoreRates = () => {
    if (!ncmEntry?.tributos) return;
    setDraft((prev) => ({
      ...prev,
      rates: { ...prev.rates, ii: ncmEntry.tributos.ii, ipi: ncmEntry.tributos.ipi },
    }));
    toast({ type: "info", title: "Alíquotas oficiais restauradas", message: `II ${ncmEntry.tributos.ii}% · IPI ${ncmEntry.tributos.ipi}%` });
  };

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const found = validateProductForSave(draft);
    if (draft.gtin && !gtinResult?.valid) found.gtin = gtinResult?.reason ?? "GTIN inválido.";
    if (Object.keys(found).length) {
      setErrors(found);
      toast({ type: "warning", title: "Revise o cadastro", message: "Há campos obrigatórios ou inconsistentes antes de salvar." });
      return;
    }
    setSaving(true);
    try {
      await saveProduct({ ...draft, name: draft.name.trim(), description: draft.description.trim() });
      closeForm();
    } catch {
      /* erro já exibido em toast; mantém o formulário aberto */
    } finally {
      setSaving(false);
    }
  };

  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <Drawer
      open={form.open}
      onClose={closeForm}
      title={draft.id ? "Editar produto" : "Novo produto"}
      subtitle="Classificação fiscal, identidade GS1 e custo real de importação"
      width="max-w-3xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <span className={cn("inline-flex size-7 items-center justify-center rounded-lg text-[10px] font-semibold", TONES[result.risk.tone].soft)}>
              {result.score}
            </span>
            <div>
              <p className="text-[10.5px] font-medium text-slate-700">{result.risk.label}</p>
              <p className="text-[9.5px] text-slate-400">score de conformidade</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" onClick={closeForm}>
              Cancelar
            </Button>
            <Button icon={Check} onClick={handleSave} loading={saving}>
              {draft.id ? "Salvar alterações" : "Cadastrar produto"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-7 p-5">
        <ComplianceSummary
          result={result}
          compact
          className="rounded-2xl bg-slate-50/80 p-3.5 ring-1 ring-inset ring-slate-200/60"
        />

        {errorCount > 0 ? (
          <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] leading-relaxed text-rose-700 ring-1 ring-inset ring-rose-200/70">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {errorCount} campo{errorCount === 1 ? "" : "s"} precisa{errorCount === 1 ? "" : "m"} de ajuste. Os erros estão marcados abaixo.
            </span>
          </div>
        ) : null}

        <FormSection
          icon={Package}
          title="Identificação do produto"
          subtitle="Use o GTIN para puxar dados abertos e manter a identidade GS1 consistente."
          tone="blue"
        >
          <Field label="Nome do produto" required error={errors.name}>
            <Input value={draft.name} onChange={(e) => setField("name", e.target.value)} placeholder="Ex.: Smartphone Galaxy A56 5G 128 GB" />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Marca">
              <Input value={draft.brand} onChange={(e) => setField("brand", e.target.value)} placeholder="Ex.: Samsung" />
            </Field>
            <Field label="Categoria GS1" hint="Ajuda a cruzar o segmento com o capítulo da NCM.">
              <Select value={draft.category} onChange={(e) => setField("category", e.target.value)}>
                <option value="">Selecione o segmento</option>
                {SEGMENTS.map((segment) => (
                  <option key={segment.id} value={segment.id}>
                    {segment.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field
            label="GTIN / código de barras"
            error={errors.gtin}
            hint="8, 12, 13 ou 14 dígitos. O dígito verificador é conferido automaticamente."
          >
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Barcode className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={draft.gtin}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 14);
                    setField("gtin", digits);
                    setGs1Product(null);
                  }}
                  inputMode="numeric"
                  placeholder="7891000100103"
                  className={cn(
                    "h-10 w-full rounded-xl bg-white pl-9 pr-3 font-mono text-sm text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none",
                    gtinResult && !gtinResult.valid && "ring-rose-300 focus:ring-rose-500",
                    gtinResult?.valid && "ring-emerald-300",
                  )}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                icon={gs1Loading ? Loader2 : ScanBarcode}
                disabled={!gtinResult?.valid || gs1Loading}
                onClick={handleLookup}
                className={gs1Loading ? "[&>svg]:animate-spin" : ""}
              >
                {gs1Loading ? "Consultando" : "Buscar GS1"}
              </Button>
            </div>
          </Field>

          {draft.gtin ? (
            <div
              className={cn(
                "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2.5 py-2 text-[10.5px] ring-1 ring-inset",
                gtinResult?.valid ? "bg-emerald-50/70 text-emerald-700 ring-emerald-200/60" : "bg-rose-50/70 text-rose-700 ring-rose-200/60",
              )}
            >
              {gtinResult?.valid ? <BadgeCheck className="size-3.5" /> : <TriangleAlert className="size-3.5" />}
              {gtinResult?.valid ? (
                <>
                  <span className="font-medium">{gtinResult.type} válido</span>
                  <span className="text-emerald-600/60">·</span>
                  <span>Prefixo {gtinPrefix?.prefix}</span>
                  <span className="text-emerald-600/60">·</span>
                  <span>{gtinPrefix?.country}</span>
                </>
              ) : (
                <span>{gtinResult?.reason ?? "Confira o código informado."}</span>
              )}
            </div>
          ) : null}

          {gs1Product ? (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
              {gs1Product.image ? (
                <img src={gs1Product.image} alt="" className="size-10 rounded-lg object-contain ring-1 ring-slate-100" />
              ) : (
                <span className="flex size-10 items-center justify-center rounded-lg bg-slate-100">
                  <Package className="size-4 text-slate-400" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-slate-800">{gs1Product.name}</p>
                <p className="truncate text-[10.5px] text-slate-400">
                  {gs1Product.brand || "Sem marca"} · {gs1Product.source}
                </p>
              </div>
              <Badge tone="emerald">GS1</Badge>
            </div>
          ) : null}

          {suggestions.length ? (
            <div className="rounded-xl bg-brand-50/60 p-2.5 ring-1 ring-inset ring-brand-200/60">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold text-brand-800">
                <Sparkles className="size-3.5" /> Sugestões de NCM a partir do GS1
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.ncm}
                    type="button"
                    onClick={() => handleNcm({ code: suggestion.ncm })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-[10.5px] font-medium text-slate-700 ring-1 ring-slate-200 transition hover:ring-brand-300"
                    title={suggestion.reason}
                  >
                    <span className="font-mono">{suggestion.ncm}</span>
                    <span className="text-slate-400">{suggestion.label}</span>
                    <span className="text-[9px] text-brand-600">{suggestion.score}%</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <Field
            label="Descrição fiscal"
            required
            error={errors.description}
            hint={`${String(draft.description ?? "").length} caracteres · recomendado 60+ com matéria, função, modelo e uso.`}
          >
            <Textarea
              value={draft.description}
              onChange={(e) => setField("description", e.target.value)}
              rows={4}
              placeholder="Descreva a mercadoria como ela será declarada: matéria constitutiva, função, modelo, capacidade e uso."
            />
          </Field>
        </FormSection>

        <FormSection
          icon={BookOpenCheck}
          title="Classificação fiscal"
          subtitle="A tabela informa código e alíquotas; confira se a descrição corresponde às características reais do produto."
          tone="emerald"
          action={
            ncmEntry?.tributos ? (
              <button
                type="button"
                onClick={restoreRates}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <RotateCcw className="size-3" /> Alíquotas oficiais
              </button>
            ) : null
          }
        >
          <Field label="NCM (8 dígitos)" required error={errors.ncm}>
            <NcmPicker value={draft.ncm} onSelect={handleNcm} />
          </Field>

          {ncmLoading ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500">
              <Loader2 className="size-3.5 animate-spin" /> Carregando a posição e as alíquotas oficiais…
            </div>
          ) : null}

          {ncmEntry && !ncmLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">{ncmEntry.code}</span>
                  <Badge tone="emerald" dot>
                    NCM vigente
                  </Badge>
                  {ncmEntry.excecoes?.length ? <Badge tone="amber">{ncmEntry.excecoes.length} exceção(ões)</Badge> : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400">II {formatPercent(ncmEntry.tributos?.ii ?? 0, 1)}</span>
                  <span className="text-[10px] text-slate-400">·</span>
                  <span className="text-[10px] text-slate-400">IPI {formatPercent(ncmEntry.tributos?.ipi ?? 0, 1)}</span>
                </div>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600">{ncmEntry.description}</p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-amber-700">A existência de uma NCM na tabela oficial não confirma que ela corresponde ao seu produto. Compare matéria, função e características técnicas.</p>
              <label className="mt-2 flex items-start gap-2 text-[10.5px] leading-relaxed text-slate-600">
                <input type="checkbox" className="mt-0.5 accent-emerald-600" checked={Boolean(draft.classificationConfirmed)} onChange={(e) => setField("classificationConfirmed", e.target.checked)} />
                Confirmei que a NCM corresponde à mercadoria ou validei com meu despachante.
              </label>
              {ncmEntry.excecoes?.[0] ? (
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-amber-700">
                  {ncmEntry.excecoes[0].a} · {formatPercent(ncmEntry.excecoes[0].r, 2)} — {ncmEntry.excecoes[0].d}
                </p>
              ) : null}
            </div>
          ) : null}

          {!ncmEntry && draft.ncm && catalogReady && !ncmLoading ? (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] text-amber-700 ring-1 ring-inset ring-amber-200/60">
              <TriangleAlert className="size-3.5 shrink-0" /> NCM não localizada na base vigente. Confirme o código antes de salvar.
            </div>
          ) : null}

          {agencies.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                <Landmark className="size-3" /> Anuência provável:
              </span>
              {agencies.map((agency) => (
                <span
                  key={agency.sigla}
                  title={`${agency.nome} — ${agency.motivo}`}
                  className="cursor-help rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200/60"
                >
                  {agency.sigla}
                </span>
              ))}
            </div>
          ) : null}
        </FormSection>

        <FormSection
          icon={Barcode}
          title="Valores da operação"
          subtitle="Estes valores formam o valor aduaneiro e o custo unitário desembarcado."
          tone="violet"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantidade" required error={errors.quantity}>
              <Input type="number" min="1" step="1" value={draft.quantity} onChange={(e) => setField("quantity", Number(e.target.value))} />
            </Field>
            <Field label="Unidade">
              <Select value={draft.unit} onChange={(e) => setField("unit", e.target.value)}>
                {UNITS.map((unit) => (
                  <option key={unit.code} value={unit.code}>
                    {unit.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor unitário da mercadoria" required error={errors.unitValue}>
              <Input type="number" min="0" step="0.01" value={draft.unitValue} onChange={(e) => setField("unitValue", Number(e.target.value))} />
            </Field>
            <Field label="Moeda">
              <Select value={draft.currency} onChange={(e) => handleCurrency(e.target.value)}>
                {CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} — {currency.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Câmbio (R$)" required error={errors.exchange}>
              <Input type="number" min="0" step="0.01" value={draft.exchange} onChange={(e) => setField("exchange", Number(e.target.value))} />
            </Field>
            <Field label={`Frete (${draft.currency})`}>
              <Input type="number" min="0" step="0.01" value={draft.freight} onChange={(e) => setField("freight", Number(e.target.value))} />
            </Field>
            <Field label={`Seguro (${draft.currency})`}>
              <Input type="number" min="0" step="0.01" value={draft.insurance} onChange={(e) => setField("insurance", Number(e.target.value))} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="País de origem" required error={errors.origin} hint={selectedCountry?.acordo ? `Acordo: ${selectedCountry.acordo}` : "país de fabricação/origem"}>
              <Select value={draft.originIso} onChange={(e) => handleOrigin(e.target.value)}>
                <option value="">Selecione o país</option>
                {COUNTRIES.map((country) => (
                  <option key={country.iso} value={country.iso}>
                    {country.nome}
                    {country.acordo ? ` · ${country.acordo}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fornecedor">
              <Input value={draft.supplier} onChange={(e) => setField("supplier", e.target.value)} placeholder="Razão social do exportador" />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Incoterm">
              <Select value={draft.incoterm} onChange={(e) => setField("incoterm", e.target.value)}>
                {INCOTERMS.map((incoterm) => (
                  <option key={incoterm.code} value={incoterm.code}>
                    {incoterm.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Observações internas">
              <Input value={draft.notes} onChange={(e) => setField("notes", e.target.value)} placeholder="Ex.: anexar certificado de origem" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Declaração aduaneira">
              <Select value={draft.declarationProcess} onChange={(e) => setField("declarationProcess", e.target.value)}>
                <option value="">Selecione o processo usado</option>
                <option value="DI">DI — declaração de importação</option>
                <option value="DUIMP">DUIMP — declaração única de importação</option>
                <option disabled>DSI/remessa postal ou expressa — fora do escopo</option>
              </Select>
            </Field>
            <Field label="Modal de transporte">
              <Select value={draft.transportMode} onChange={(e) => handleTransport(e.target.value)}>
                <option value="">Selecione o modal</option>
                <option value="maritime_long_haul">Marítimo internacional (longo curso)</option>
                <option value="cabotage">Cabotagem</option>
                <option value="other_waterway">Fluvial/lacustre — confirmar alíquota</option>
                <option value="air">Aéreo</option>
                <option value="road_rail">Rodoviário/ferroviário</option>
                <option value="courier">Remessa expressa/postal</option>
              </Select>
            </Field>
            <Field label="UF de destino">
              <Select value={draft.destinationUf || settings.uf} onChange={(e) => handleDestination(e.target.value)}>
                {UFS.map((item) => <option key={item.uf} value={item.uf}>{item.uf} — {item.nome}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Declarações no despacho">
              <Input type="number" min="1" step="1" disabled={!['DI', 'DUIMP'].includes(draft.declarationProcess)} value={draft.siscomexDeclarations} onChange={(e) => setField("siscomexDeclarations", Math.max(1, Number(e.target.value)))} />
            </Field>
            <Field label="Adições/agrupamentos da taxa">
              <Input type="number" min="1" step="1" disabled={!['DI', 'DUIMP'].includes(draft.declarationProcess)} value={draft.siscomexAdditions} onChange={(e) => setField("siscomexAdditions", Math.max(1, Number(e.target.value)))} />
            </Field>
          </div>
          <p className="text-[10px] leading-relaxed text-slate-400">DSI e remessas postais/expressas (DIR/RTS) usam outro tratamento e estão fora desta estimativa. Confirme o Incoterm, o câmbio e o número de adições/agrupamentos com base nos documentos e com o despachante. País de origem é onde a mercadoria foi produzida, não necessariamente de onde será embarcada.</p>
          {draft.transportMode === "other_waterway" ? (
            <label className="flex items-start gap-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
              <input type="checkbox" className="mt-0.5 accent-amber-600" checked={Boolean(draft.afrmmConfirmed)} onChange={(e) => setField("afrmmConfirmed", e.target.checked)} />
              Conferi a alíquota ou a isenção de AFRMM aplicável a esta rota e carga.
            </label>
          ) : null}
          <label className="flex items-start gap-2 text-[10.5px] leading-relaxed text-slate-600">
            <input type="checkbox" className="mt-0.5 accent-emerald-600" checked={Boolean(draft.valuesConfirmed)} onChange={(e) => setField("valuesConfirmed", e.target.checked)} />
            Conferi moeda, preço, câmbio, frete, seguro, Incoterm, UF de destino e quantidades de declarações/adições nos documentos e com quem prepara o despacho.
          </label>
        </FormSection>

        <FormSection
          icon={Sparkles}
          title="Tributos aplicados"
          subtitle="II e IPI vêm da tabela; a correspondência com o produto precisa ser conferida. AFRMM depende do modal e Siscomex é calculado por declaração/adição."
          tone="amber"
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="II (%)">
              <Input type="number" min="0" max="100" step="0.01" value={draft.rates.ii} onChange={(e) => setRate("ii", Number(e.target.value))} />
            </Field>
            <Field label="IPI (%)">
              <Input type="number" min="0" max="100" step="0.01" value={draft.rates.ipi} onChange={(e) => setRate("ipi", Number(e.target.value))} />
            </Field>
            <Field label="ICMS (%)">
              <Input type="number" min="0" max="100" step="0.01" value={draft.rates.icms} onChange={(e) => setRate("icms", Number(e.target.value))} />
            </Field>
            <Field label="PIS (%)">
              <Input type="number" min="0" max="100" step="0.01" value={draft.rates.pis} onChange={(e) => setRate("pis", Number(e.target.value))} />
            </Field>
            <Field label="COFINS (%)">
              <Input type="number" min="0" max="100" step="0.01" value={draft.rates.cofins} onChange={(e) => setRate("cofins", Number(e.target.value))} />
            </Field>
            <Field label="AFRMM (%)" hint="apenas modal aquaviário">
              <Input type="number" min="0" max="100" step="0.01" disabled={!['maritime_long_haul', 'cabotage', 'other_waterway'].includes(draft.transportMode)} value={draft.rates.afrmm} onChange={(e) => setRate("afrmm", Number(e.target.value))} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200/60 sm:grid-cols-4">
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Valor aduaneiro</p>
              <p className="tnum mt-0.5 text-[12px] font-semibold text-slate-800">{formatBRL(tax.va)}</p>
            </div>
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Tributos e taxas</p>
              <p className="tnum mt-0.5 text-[12px] font-semibold text-rose-600">{formatBRL(tax.taxes)}</p>
            </div>
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Total</p>
              <p className="tnum mt-0.5 text-[12px] font-semibold text-slate-900">{formatBRL(tax.total)}</p>
            </div>
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Custo unitário</p>
              <p className="tnum mt-0.5 text-[12px] font-semibold text-slate-900">{formatBRL(tax.unitCost, { digits: 3 })}</p>
            </div>
          </div>

          <details className="group rounded-xl border border-slate-200">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-[11px] font-medium text-slate-600">
              Memória de cálculo completa
              <span className="text-[10px] text-slate-400 transition group-open:rotate-180">▾</span>
            </summary>
            <div className="border-t border-slate-100 p-3.5">
              <TaxBreakdown tax={tax} dense />
            </div>
          </details>
        </FormSection>

        <section>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-[12px] font-semibold text-slate-800">Checklist de conformidade</h3>
              <p className="mt-0.5 text-[10.5px] text-slate-400">
                {result.counts.fail} a corrigir · {result.counts.warn} em atenção · {result.counts.pass} ok
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowChecks((v) => !v)}>
              {showChecks ? "Ocultar" : "Ver checklist"}
            </Button>
          </div>
          {showChecks ? <ComplianceChecklist checks={result.checks} dense className="mt-2" /> : null}
        </section>
      </div>
    </Drawer>
  );
}
