import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenCheck,
  ChevronRight,
  Database,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Badge, Button, Card, PageHeader, Select } from "../components/ui.jsx";
import { NcmDetail } from "../components/ncm/NcmDetail.jsx";
import { NcmResultCard } from "../components/ncm/NcmResultCard.jsx";
import { useApp } from "../context/AppContext.jsx";
import { useNcmSearch } from "../hooks/index.js";
import { POPULAR_NCMS, QUICK_SEARCHES, segmentForNcm } from "../lib/constants.js";
import { ratesFromTributos } from "../lib/tax.js";
import { cn, formatNumber, truncate } from "../lib/utils.js";
import { getChapterOptions, getNcm, resolveMany } from "../services/siscomex.js";

export function NcmPage({ navigate, param }) {
  const { catalogStats, catalogMeta, settings, openForm, syncNow, syncStatus, catalogVersion } = useApp();
  const [query, setQuery] = useState("");
  const [chapter, setChapter] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [popular, setPopular] = useState([]);
  const loadSeq = useRef(0);

  const enabled = query.trim().length > 0 || Boolean(chapter);
  const { results, loading } = useNcmSearch(query, { limit: 40, chapter: chapter || null, enabled });

  useEffect(() => {
    getChapterOptions().then(setChapters).catch(() => setChapters([]));
  }, []);

  useEffect(() => {
    resolveMany(POPULAR_NCMS.slice(0, 8)).then(setPopular).catch(() => setPopular([]));
  }, [catalogVersion]);

  const loadEntry = async (code) => {
    const seq = ++loadSeq.current;
    setDetailLoading(true);
    const entry = await getNcm(code);
    if (seq !== loadSeq.current) return;
    setSelected(entry);
    setDetailLoading(false);
  };

  useEffect(() => {
    if (!param) return;
    loadEntry(decodeURIComponent(param));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);

  useEffect(() => {
    if (!results.length) return;
    if (selected && results.some((item) => item.code === selected.code)) return;
    loadEntry(results[0].code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

  const handleCreate = (entry) => {
    openForm({
      ncm: entry.code,
      ncmDescription: entry.description,
      category: segmentForNcm(entry.code)?.id ?? "",
      rates: ratesFromTributos(entry.tributos, settings),
    });
  };

  const clearSearch = () => {
    setQuery("");
    setChapter("");
  };

  const stat = useMemo(
    () => [
      { label: "NCMs de 8 dígitos", value: catalogStats ? formatNumber(catalogStats.leaves) : "—", icon: BookOpenCheck },
      { label: "Capítulos", value: catalogStats ? formatNumber(catalogStats.chapters) : "—", icon: Layers },
      { label: "Com II e IPI", value: catalogStats ? `${Math.round((catalogStats.withRates / catalogStats.leaves) * 100)}%` : "—", icon: Database },
      { label: "Exceções tarifárias", value: catalogStats ? formatNumber(catalogStats.excecoes) : "—", icon: Sparkles },
    ],
    [catalogStats],
  );

  return (
    <div>
      <PageHeader
        eyebrow="Classificação fiscal"
        title="Consulta NCM"
        subtitle="Busque a posição oficial no Siscomex, confira II e IPI da TEC/TIPI e leve a classificação direto para o cadastro."
        actions={
          <>
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => syncNow()}
              loading={syncStatus.state === "loading"}
              className={syncStatus.state === "loading" ? "[&>svg]:animate-spin" : ""}
            >
              Sincronizar
            </Button>
            <Button icon={Plus} onClick={() => openForm()} disabled={!selected}>
              Criar produto
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stat.map((item) => (
          <div key={item.label} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200/70">
            <span className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <item.icon className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="tnum text-[13px] font-semibold leading-none text-slate-800">{item.value}</p>
              <p className="mt-1 truncate text-[9.5px] uppercase tracking-wide text-slate-400">{item.label}</p>
            </div>
          </div>
        ))}
      </div>

      <Card className="mt-4 p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && results[0] && loadEntry(results[0].code)}
              placeholder="Código NCM, descrição ou palavra-chave — ex.: 8517.13.00, smartphone, bateria de lítio"
              className="h-12 w-full rounded-xl bg-slate-50/80 pl-10 pr-24 text-[13.5px] text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {loading ? <Loader2 className="size-4 animate-spin text-slate-400" /> : null}
              {query || chapter ? (
                <button
                  onClick={clearSearch}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Limpar busca"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>
          </div>
          <Select value={chapter} onChange={(e) => setChapter(e.target.value)} className="h-12 lg:w-64">
            <option value="">Todos os capítulos</option>
            {chapters.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code} — {truncate(item.label, 44)}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">Buscas rápidas</span>
          {QUICK_SEARCHES.map((search) => (
            <button
              key={search.label}
              onClick={() => {
                setQuery(search.query);
                setChapter("");
              }}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-medium text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"
            >
              {search.label}
            </button>
          ))}
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[12.5px] font-semibold text-slate-800">
                  {enabled ? "Resultados da busca" : "NCMs populares"}
                </h2>
                {enabled ? (
                  <Badge tone={results.length ? "emerald" : "slate"}>{results.length}{loading ? "…" : ""}</Badge>
                ) : null}
              </div>
              <span className="text-[10px] text-slate-400">{catalogMeta?.ato ?? "Tabela oficial"}</span>
            </div>

            <div className={cn("space-y-1.5 p-2.5", enabled && "max-h-[68vh] overflow-y-auto scrollbar-slim")}>
              {enabled ? (
                loading && !results.length ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
                    <Loader2 className="size-5 animate-spin" />
                    <p className="text-[11px]">Consultando a base oficial…</p>
                  </div>
                ) : results.length ? (
                  results.map((item) => (
                    <NcmResultCard
                      key={item.code}
                      item={item}
                      selected={selected?.code === item.code}
                      onClick={() => loadEntry(item.code)}
                    />
                  ))
                ) : (
                  <div className="flex flex-col items-center px-5 py-12 text-center">
                    <BookOpenCheck className="mb-2 size-6 text-slate-300" />
                    <p className="text-[12px] font-medium text-slate-600">Nenhuma NCM encontrada</p>
                    <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-slate-400">
                      Tente o código com 4 a 8 dígitos ou uma descrição mais ampla. A busca ignora acentos.
                    </p>
                  </div>
                )
              ) : popular.length ? (
                popular.map((item) => (
                  <NcmResultCard
                    key={item.code}
                    item={item}
                    selected={selected?.code === item.code}
                    onClick={() => loadEntry(item.code)}
                  />
                ))
              ) : (
                <div className="space-y-1.5">
                  {POPULAR_NCMS.slice(0, 6).map((code) => (
                    <div key={code} className="h-[58px] rounded-xl skeleton" />
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="size-3 text-brand-500" /> Clique para abrir a ficha completa
              </span>
              <a
                href="https://portalunico.siscomex.gov.br/classif/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-600"
              >
                Portal Único <ChevronRight className="size-3" />
              </a>
            </div>
          </Card>
        </div>

        <div className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <NcmDetail
            entry={selected}
            loading={detailLoading}
            onCreate={handleCreate}
            onSimulate={(entry) => navigate(`simulador/${entry.code}`)}
          />
        </div>
      </div>
    </div>
  );
}
