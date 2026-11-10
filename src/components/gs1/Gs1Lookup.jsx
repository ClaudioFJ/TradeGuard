import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Barcode,
  ExternalLink,
  ImageOff,
  Link2,
  Loader2,
  Search,
  Sparkles,
  TriangleAlert,
  Type,
} from "lucide-react";
import { Badge, Button, Tabs } from "../ui.jsx";
import { cn, onlyDigits, formatNumber } from "../../lib/utils.js";
import { parseGs1DigitalLink, validateGtin } from "../../lib/gs1.js";
import { lookupGtin } from "../../services/gs1.js";
import { searchNcm, getNcm } from "../../services/siscomex.js";
import { suggestNcm } from "../../lib/gs1-ncm.js";
import { useApp } from "../../context/AppContext.jsx";

const EXAMPLES = [
  { label: "Leite condensado", gtin: "7891000100103" },
  { label: "Nutella", gtin: "3017620422003" },
  { label: "Coca-Cola", gtin: "7894900011517" },
];

const MODES = [
  { value: "gtin", label: "GTIN", icon: Barcode },
  { value: "digital", label: "Digital Link", icon: Link2 },
  { value: "alibaba", label: "URL do Alibaba", icon: ExternalLink },
  { value: "termo", label: "Buscar por nome", icon: Type },
];

export function Gs1Lookup({ onResult, className }) {
  const { toast } = useApp();
  const [mode, setMode] = useState("gtin");
  const [gtin, setGtin] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [link, setLink] = useState("");
  const [parsed, setParsed] = useState(null);
  const [term, setTerm] = useState("");
  const [alibabaUrl, setAlibabaUrl] = useState("");
  const [ncmResults, setNcmResults] = useState([]);
  const [searchLabel, setSearchLabel] = useState("");

  const validation = useMemo(() => (gtin ? validateGtin(gtin) : null), [gtin]);

  const runLookup = async (value = gtin) => {
    const check = validateGtin(value);
    if (!check.valid) {
      toast({ type: "warning", title: "GTIN inválido", message: check.reason });
      return;
    }
    setLoading(true);
    const result = await lookupGtin(value);
    setLoading(false);
    setResponse(result);
    if (result.found) {
      onResult?.(result.product);
      toast({ type: "success", title: "Produto localizado", message: `${result.product.name} · ${result.product.source}` });
    } else {
      onResult?.(null);
      toast({
        type: "info",
        title: "GTIN válido, produto não encontrado",
        message: "As bases abertas não têm este código. Tente buscar por nome abaixo ou preencha manualmente.",
      });
    }
  };

  const parseLink = () => {
    const result = parseGs1DigitalLink(link);
    setParsed(result);
    if (!result.ok) toast({ type: "warning", title: "Não foi possível interpretar", message: result.reason });
    if (result.gtin) {
      const digits = onlyDigits(result.gtin);
      setGtin(digits);
      setResponse(null);
    }
  };

  const searchProductTerms = async (query, label = query, inference = null) => {
    const q = String(query ?? "").trim();
    if (!q || q.length < 3) {
      toast({ type: "warning", title: "Termo muito curto", message: "Informe ao menos 3 caracteres (ex.: bicicleta elétrica)." });
      return;
    }
    setLoading(true);
    try {
      const [catalogResults, rules] = await Promise.all([
        searchNcm(q, { limit: 24, leavesOnly: true }),
        Promise.resolve(suggestNcm({ text: q, limit: 12 })),
      ]);
      const merged = new Map();
      for (const item of catalogResults) {
        merged.set(item.code, {
          ...item,
          matchScore: item.score,
          matchSource: inference ? `Siscomex · ${inference}` : "Siscomex",
        });
      }
      for (const rule of rules) {
        const code = rule.ncm;
        const official = await getNcm(code);
        if (!official) continue;
        const previous = merged.get(code);
        merged.set(code, {
          ...official,
          matchScore: Math.max(previous?.matchScore ?? 0, rule.score + 160),
          matchSource: previous
            ? `Siscomex + termos do produto${inference ? ` · ${inference}` : ""}`
            : `Termos do produto${inference ? ` · ${inference}` : ""}`,
          matchReason: rule.reason,
        });
      }
      const results = [...merged.values()].sort((a, b) => b.matchScore - a.matchScore).slice(0, 8);
      setNcmResults(results);
      setSearchLabel(label);
      setResponse(null);
      toast({
        type: "success",
        title: "Bases cruzadas",
        message: `${results.length} correspondência(s) entre Siscomex e termos do produto.`,
      });
    } catch (error) {
      toast({ type: "error", title: "Falha na busca", message: error.message ?? "Tente novamente." });
    } finally {
      setLoading(false);
    }
  };

  const searchByTerm = () => searchProductTerms(term);

  const searchAlibaba = async () => {
    let url;
    try {
      url = new URL(alibabaUrl.trim());
    } catch {
      toast({ type: "warning", title: "URL inválida", message: "Cole o endereço completo do produto no Alibaba." });
      return;
    }
    if (!/(^|\.)alibaba\.com$/i.test(url.hostname)) {
      toast({ type: "warning", title: "Endereço não reconhecido", message: "Informe um link de produto do alibaba.com." });
      return;
    }
    const slug = decodeURIComponent(url.pathname.split("/").filter(Boolean).join(" "))
      .replace(/\.(html?|htm)$/i, "")
      .replace(/(?:product|item|offer|detail|\d{8,})/gi, " ")
      .replace(/[-_+]+/g, " ")
      .replace(/\b\d+(?:\.\d+)?\s*(?:pcs|piece|pieces|set|sets|lot|lots)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (slug.length < 3) {
      toast({ type: "warning", title: "Descrição não encontrada", message: "O link não contém um nome de produto legível. Use a busca por nome." });
      return;
    }
    setTerm(slug);
    const normalizedSlug = slug.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const roadBikeListing = /\b(road|racing)\b/.test(normalizedSlug) && /(disc\s*brake|\d+\s*speed)/.test(normalizedSlug);
    const productTerms = roadBikeListing ? "bicicleta" : slug;
    await searchProductTerms(
      productTerms,
      `Alibaba: ${slug}`,
      roadBikeListing ? "tipo inferido: bicicleta de estrada" : null,
    );
  };

  const applyNcmResult = async (ncm) => {
    setLoading(true);
    try {
      const entry = await getNcm(ncm);
      if (!entry) {
        toast({ type: "error", title: "NCM não encontrada", message: "Não foi possível carregar os detalhes desta NCM." });
        return;
      }
      const product = {
        gtin: "",
        name: term.trim(),
        brand: "",
        category: "",
        description: entry.description,
        ncm: entry.code,
        ncmDescription: entry.description,
        source: "Siscomex (busca por termo)",
        sourceId: "siscomex",
      };
      await onResult?.(product, true);
      toast({ type: "success", title: "NCM aplicada", message: `${entry.code} — ${entry.description}` });
    } catch (error) {
      toast({ type: "error", title: "Erro ao aplicar NCM", message: error.message ?? "Tente novamente." });
    } finally {
      setLoading(false);
    }
  };

  const product = response?.found ? response.product : null;

  return (
    <div className={className}>
      <Tabs
        items={MODES}
        value={mode}
        onChange={(nextMode) => {
          setMode(nextMode);
          setNcmResults([]);
          setSearchLabel("");
        }}
        className="w-full sm:w-auto"
      />

      {mode === "gtin" ? (
        <div className="mt-4">
          <label htmlFor="gs1-gtin" className="text-[11px] font-medium text-slate-600">
            Código GTIN (8, 12, 13 ou 14 dígitos)
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Barcode className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="gs1-gtin"
                value={gtin}
                onChange={(e) => {
                  setGtin(e.target.value.replace(/\D/g, "").slice(0, 14));
                  setResponse(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && runLookup()}
                inputMode="numeric"
                placeholder="Ex.: 7891000100103"
                className={cn(
                  "h-11 w-full rounded-xl bg-white pl-9 pr-3 font-mono text-[15px] tracking-wide text-slate-900 ring-1 ring-slate-200 transition placeholder:font-sans placeholder:text-[13px] placeholder:tracking-normal placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none",
                  validation && !validation.valid && "ring-rose-300 focus:ring-rose-500",
                  validation?.valid && "ring-emerald-300",
                )}
              />
            </div>
            <Button size="lg" icon={loading ? Loader2 : Search} onClick={() => runLookup()} disabled={loading || !gtin} className={loading ? "[&>svg]:animate-spin" : ""}>
              {loading ? "Consultando bases…" : "Consultar GTIN"}
            </Button>
          </div>

          <div className="mt-2 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px]">
            {validation?.valid ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <BadgeCheck className="size-3.5" /> {validation.type} válido · prefixo {validation.prefix?.prefix} · {validation.prefix?.country}
              </span>
            ) : validation ? (
              <span className="inline-flex items-center gap-1.5 text-rose-600">
                <TriangleAlert className="size-3.5" /> {validation.reason}
              </span>
            ) : (
              <span className="text-slate-400">O dígito verificador é conferido localmente antes de qualquer consulta.</span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-slate-400">Testar:</span>
            {EXAMPLES.map((example) => (
              <button
                key={example.gtin}
                type="button"
                onClick={() => {
                  setGtin(example.gtin);
                  setResponse(null);
                  setMode("gtin");
                }}
                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition hover:bg-slate-200"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "digital" ? (
        <div className="mt-4">
          <label htmlFor="gs1-link" className="text-[11px] font-medium text-slate-600">
            URL do GS1 Digital Link
          </label>
          <textarea
            id="gs1-link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            rows={3}
            placeholder="https://id.gs1.org/01/07891000100103/10/LOTE123?17=271231"
            className="mt-1.5 w-full resize-none rounded-xl bg-white px-3 py-2.5 font-mono text-[11px] leading-relaxed text-slate-800 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[10px] text-slate-400">Lê pares AI/valor na URL, na query string e no formato (01)…</p>
            <Button size="sm" variant="secondary" onClick={parseLink}>
              Interpretar
            </Button>
          </div>
        </div>
      ) : null}

      {mode === "alibaba" ? (
        <div className="mt-4">
          <label htmlFor="alibaba-url" className="text-[11px] font-medium text-slate-600">
            Link do produto no Alibaba
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="alibaba-url"
              type="url"
              value={alibabaUrl}
              onChange={(e) => {
                setAlibabaUrl(e.target.value);
                setNcmResults([]);
                setSearchLabel("");
              }}
              onKeyDown={(e) => e.key === "Enter" && searchAlibaba()}
              placeholder="https://www.alibaba.com/product-detail/...html"
              className="h-11 min-w-0 flex-1 rounded-xl bg-white px-3 text-sm text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
            <Button size="lg" icon={loading ? Loader2 : Search} onClick={searchAlibaba} disabled={loading || !alibabaUrl.trim()} className={loading ? "[&>svg]:animate-spin" : ""}>
              {loading ? "Cruzando bases…" : "Identificar produto"}
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
            O nome do produto é extraído do link e cruzado com as descrições oficiais do Siscomex e regras de identificação por termos. Confira a correspondência antes de aplicar.
          </p>
        </div>
      ) : null}

      {mode === "termo" ? (
        <div className="mt-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-100/60 mb-3">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-medium text-amber-800">Buscar NCM por descrição</p>
              <p className="mt-0.5 text-[9.5px] text-amber-700 leading-relaxed">
                Use quando o produto não tem GTIN ou não aparece nas bases abertas (ex.: bicicleta elétrica, smartphone,
                componente eletrônico). A busca consulta diretamente a tabela oficial do Siscomex.
              </p>
            </div>
          </div>
          <label htmlFor="gs1-termo" className="text-[11px] font-medium text-slate-600">
            Nome, marca ou descrição do produto
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="gs1-termo"
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setNcmResults([]);
                  setSearchLabel("");
                }}
                onKeyDown={(e) => e.key === "Enter" && searchByTerm()}
                placeholder="Ex.: bicicleta elétrica, smartphone, peça automotiva"
                className="h-11 w-full rounded-xl bg-white pl-9 pr-3 text-sm text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>
            <Button size="lg" icon={loading ? Loader2 : Search} onClick={searchByTerm} disabled={loading || term.trim().length < 3} className={loading ? "[&>svg]:animate-spin" : ""}>
              {loading ? "Buscando…" : "Buscar NCM"}
            </Button>
          </div>

          {response && !response.found && response.ok ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-200/60">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>
                GTIN válido, mas não encontrado em {formatNumber(response.checked ?? 4)} base(s) aberta(s). Isso não invalida o
                código: produtos B2B e marcas regionais raramente aparecem nesses catálogos.
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {ncmResults.length > 0 ? (
        <div className="mt-3 space-y-1.5">
          <p className="mb-1 text-[9.5px] uppercase tracking-wide text-slate-400">
            Correspondências para “{searchLabel}” · confirme a classificação fiscal
          </p>
          {ncmResults.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => applyNcmResult(item.code)}
              className="flex w-full min-w-0 items-start justify-between gap-2 rounded-xl bg-white p-2.5 text-left ring-1 ring-slate-100 transition hover:bg-brand-50/50 hover:ring-brand-200"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-mono font-semibold text-slate-800">{item.code}</p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-600">{item.description}</p>
                <p className="mt-1 text-[9.5px] text-brand-700">
                  {item.matchSource}{item.matchReason ? ` · ${item.matchReason}` : ""}
                </p>
                {item.tributos && (
                  <p className="mt-1 text-[9.5px] text-slate-400">
                    II {formatNumber(item.tributos?.ii ?? 0, 1)}% · IPI {formatNumber(item.tributos?.ipi ?? 0, 1)}%
                  </p>
                )}
              </div>
              <span className="tnum text-[10px] font-semibold text-brand-700">Aplicar</span>
            </button>
          ))}
        </div>
      ) : null}

      {searchLabel && ncmResults.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-slate-500">
          Não encontrei descrições suficientemente próximas para “{searchLabel}”. Tente incluir material, função ou tipo de produto.
        </p>
      ) : null}

      {parsed ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <Link2 className="size-3.5 text-slate-400" /> {parsed.ais.length} Application Identifier(s)
            </span>
            {parsed.gtin ? (
              <button
                type="button"
                onClick={() => {
                  setGtin(onlyDigits(parsed.gtin));
                  setMode("gtin");
                  setResponse(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10.5px] font-medium text-brand-700 ring-1 ring-slate-200 transition hover:ring-brand-300"
              >
                Consultar GTIN {parsed.gtin} <ArrowRight className="size-3" />
              </button>
            ) : null}
          </div>
          {parsed.ais.length ? (
            <div className="mt-2 divide-y divide-slate-200/70">
              {parsed.ais.map((ai, index) => (
                <div key={`${ai.ai}-${index}`} className="flex items-center justify-between gap-3 py-1.5">
                  <div className="min-w-0">
                    <span className="mr-1.5 rounded bg-white px-1 py-px font-mono text-[9.5px] font-semibold text-slate-500 ring-1 ring-slate-200">
                      {ai.ai}
                    </span>
                    <span className="text-[11px] font-medium text-slate-700">{ai.title}</span>
                    <p className="text-[9.5px] text-slate-400">{ai.desc}</p>
                  </div>
                  <span className="max-w-[45%] truncate font-mono text-[10.5px] font-medium text-slate-600">{ai.value}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-slate-500">{parsed.reason}</p>
          )}
        </div>
      ) : null}

      {product ? (
        <div className="mt-4 overflow-hidden rounded-xl border border-emerald-200/70 bg-white animate-fade-up">
          <div className="flex items-start gap-3 p-3.5">
            {product.image ? (
              <img
                src={product.image}
                alt=""
                referrerPolicy="no-referrer"
                className="size-16 shrink-0 rounded-lg bg-slate-50 object-contain ring-1 ring-slate-100"
              />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-100">
                <ImageOff className="size-5 text-slate-300" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-900">{product.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {product.brand || "Sem marca"}
                    {product.quantity ? ` · ${product.quantity}` : ""}
                  </p>
                </div>
                <Badge tone="emerald">GS1</Badge>
              </div>
              {product.categories.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {product.categories.slice(0, 4).map((category) => (
                    <span key={category} className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] text-slate-500">
                      {category}
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] text-slate-400">
                  Fonte: {product.source} · {product.countries.slice(0, 2).join(", ") || "país não informado"}
                </p>
                <a
                  href={product.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-slate-700"
                >
                  Ver ficha <ExternalLink className="size-2.5" />
                </a>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] text-slate-400">
              <Sparkles className="size-3 text-brand-500" /> Sugestões de NCM ao lado
            </p>
            <Button size="sm" icon={ArrowRight} onClick={() => onResult?.(product, true)}>
              Usar no cadastro
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
