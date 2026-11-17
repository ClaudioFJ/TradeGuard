// Fontes, datas e estados de cada informação do produto (RF-08 e RF-13).
// Lê GET /api/produtos/:id/historico, montado a partir das tabelas
// ANALISE, CLASSIFICACAO, EVIDENCIA, FONTE e INFORMACAO_RELACIONADA.
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Clock, Database, History, RefreshCw } from "lucide-react";
import { Badge, Spinner } from "../ui.jsx";
import { produtosApi } from "../../services/api.js";
import { SEGMENTS } from "../../lib/constants.js";
import { cn, formatDateTime } from "../../lib/utils.js";
import { externalEvidenceByCampo } from "../../lib/ficha.js";

const SEGMENT_LABEL = Object.fromEntries(SEGMENTS.map((s) => [s.id, s.label]));

export const STATUS_INFO = {
  PRONTO: { tone: "emerald", label: "Pronto" },
  REVISAR: { tone: "amber", label: "Revisar" },
  NAO_ENCONTRADO: { tone: "slate", label: "Não encontrado" },
  DIVERGENTE: { tone: "rose", label: "Divergente" },
};

export const CLASSIFICACAO_INFO = {
  SUGERIDA: { tone: "emerald", label: "NCM sugerida e conferida" },
  REVISAR: { tone: "amber", label: "NCM a revisar" },
  BLOQUEADA: { tone: "rose", label: "NCM não vigente" },
};

const CAMPOS = [
  ["nome", "Nome"],
  ["descricao", "Descrição"],
  ["marca", "Marca"],
  ["modelo", "Modelo"],
  ["ean", "EAN / GTIN"],
  ["unidade", "Unidade"],
  ["categoria", "Categoria"],
  ["ncm", "NCM"],
];

function StatusBadge({ status }) {
  const info = STATUS_INFO[status] ?? { tone: "slate", label: status };
  return (
    <Badge tone={info.tone} dot className="text-[10px]">
      {info.label}
    </Badge>
  );
}

const displayValue = (campo, valor) => {
  if (!valor) return null;
  if (campo === "categoria") return SEGMENT_LABEL[valor] ?? valor;
  return valor;
};

/** Valores de outras fontes (ex.: base GS1) para um campo. */
export function ExternalSources({ campo, externas }) {
  if (!externas?.length) return null;
  return (
    <ul className="mt-1.5 space-y-1">
      {externas.map((ev, i) => {
        const info = STATUS_INFO[ev.status] ?? { tone: "slate", label: ev.status };
        const highlight = ev.status === "DIVERGENTE" || ev.status === "REVISAR";
        return (
          <li
            key={i}
            className={cn(
              "rounded-lg px-2 py-1.5 text-[10.5px] leading-relaxed ring-1 ring-inset",
              ev.status === "DIVERGENTE"
                ? "bg-rose-50/70 text-rose-800 ring-rose-100"
                : highlight
                  ? "bg-amber-50/70 text-amber-800 ring-amber-100"
                  : "bg-slate-50 text-slate-500 ring-slate-200/60",
            )}
          >
            <span className="font-semibold">{ev.fonte}</span>
            {ev.valor && campo !== "ean" ? (
              <>
                {": "}
                <span className={campo === "ncm" ? "font-mono" : null}>{displayValue(campo, ev.valor)}</span>
              </>
            ) : null}
            <span className="opacity-70"> · {info.label.toLowerCase()} · {formatDateTime(ev.consultadoEm)}</span>
            {ev.observacao && highlight ? <span className="block opacity-80">{ev.observacao}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

function FieldRow({ campo, label, atual, anteriores, externas }) {
  const [open, setOpen] = useState(false);
  const valor = displayValue(campo, atual?.valor);
  return (
    <li className="py-2.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p>
          <p
            className={cn(
              "mt-0.5 break-words text-[12px] font-medium",
              valor ? "text-slate-700" : "italic text-slate-400",
              campo === "ncm" || campo === "ean" ? "font-mono text-[11.5px]" : null,
              campo === "descricao" ? "line-clamp-2" : null,
            )}
          >
            {valor ?? "Não informado"}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[10px] text-slate-400">
            <Database className="size-2.5" />
            {atual?.fonte ?? "—"}
            <span aria-hidden>·</span>
            <Clock className="size-2.5" />
            {formatDateTime(atual?.consultadoEm)}
          </p>
          {atual?.observacao && atual.status !== "PRONTO" && !externas?.some((e) => e.observacao === atual.observacao) ? (
            <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{atual.observacao}</p>
          ) : null}
          <ExternalSources campo={campo} externas={externas} />
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {atual ? <StatusBadge status={atual.status} /> : null}
          {anteriores.length ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-brand-700 hover:text-brand-600"
            >
              {anteriores.length} valor(es) anterior(es)
              <ChevronDown className={cn("size-3 transition", open && "rotate-180")} />
            </button>
          ) : null}
        </div>
      </div>
      {open ? (
        <ul className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3">
          {anteriores.map((ev, i) => (
            <li key={i} className="text-[10.5px] text-slate-500">
              <span className="text-slate-400">{formatDateTime(ev.consultadoEm)}:</span>{" "}
              <span className="text-slate-600 line-through decoration-slate-300">
                {displayValue(campo, ev.valor) ?? "vazio"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function ProductHistory({ product }) {
  const [analises, setAnalises] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!product?.id) return;
    let active = true;
    setError(null);
    produtosApi
      .historico(product.id)
      .then((data) => active && setAnalises(data))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [product?.id, product?.updatedAt, reload]);

  // Evidências em ordem cronológica, agrupadas por campo
  const porCampo = useMemo(() => {
    const map = new Map();
    if (!analises) return map;
    const todas = [...analises]
      .reverse()
      .flatMap((a) => a.evidencias)
      .filter((ev) => !ev.fonteTipo || ev.fonteTipo === "USUARIO");
    for (const ev of todas) {
      if (!map.has(ev.campo)) map.set(ev.campo, []);
      map.get(ev.campo).push(ev);
    }
    return map;
  }, [analises]);

  const ultima = analises?.[0] ?? null;
  const externasPorCampo = useMemo(() => externalEvidenceByCampo(analises ?? []), [analises]);

  if (error) {
    return (
      <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700 ring-1 ring-inset ring-rose-100">
        <span>Não foi possível carregar o histórico: {error}</span>
        <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex items-center gap-1 font-medium">
          <RefreshCw className="size-3" /> Tentar de novo
        </button>
      </div>
    );
  }

  if (!analises) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-[11px] text-slate-400">
        <Spinner className="size-3.5" /> Carregando fontes e histórico…
      </div>
    );
  }

  if (!ultima) {
    return <p className="text-[11px] text-slate-400">Nenhuma análise registrada para este produto.</p>;
  }

  const classif = ultima.classificacao;
  const classifInfo = classif ? CLASSIFICACAO_INFO[classif.status] : null;
  const contagem = {};
  for (const [campo] of CAMPOS) {
    const atual = porCampo.get(campo)?.at(-1);
    if (atual) contagem[atual.status] = (contagem[atual.status] ?? 0) + 1;
  }
  for (const info of ultima.informacoes) contagem[info.status] = (contagem[info.status] ?? 0) + 1;

  return (
    <div className="space-y-4">
      {/* Classificação da última análise */}
      {classif ? (
        <div className="rounded-xl bg-slate-50/80 p-3 ring-1 ring-inset ring-slate-200/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[13px] font-semibold text-slate-800">{classif.ncm}</span>
              <Badge tone={classifInfo?.tone ?? "slate"} dot className="text-[10px]">
                {classifInfo?.label ?? classif.status}
              </Badge>
            </div>
            {ultima.confianca != null ? (
              <span className="text-[10.5px] text-slate-500">
                Confiança <strong className="tnum text-slate-700">{Math.round(ultima.confianca)}</strong>/100
              </span>
            ) : null}
          </div>
          {classif.descricaoOficial ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{classif.descricaoOficial}</p>
          ) : null}
          <p className="mt-1.5 text-[10px] text-slate-400">
            {classif.vigente ? "Código vigente na base oficial" : "Código não localizado na base oficial"} · consultado em{" "}
            {formatDateTime(classif.consultadoEm)} · sugestão, não decisão fiscal oficial
          </p>
        </div>
      ) : null}

      {/* Resumo dos estados */}
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(STATUS_INFO).map(([key, info]) =>
          contagem[key] ? (
            <Badge key={key} tone={info.tone} className="text-[10px]">
              {contagem[key]} {info.label.toLowerCase()}
            </Badge>
          ) : null,
        )}
      </div>

      {/* Campos com fonte, data e valores anteriores */}
      <ul className="divide-y divide-slate-100 rounded-xl px-3 ring-1 ring-inset ring-slate-200/60">
        {CAMPOS.map(([campo, label]) => {
          const lista = porCampo.get(campo) ?? [];
          const atual = lista.at(-1);
          // valores anteriores distintos (o mais recente primeiro)
          const anteriores = lista
            .slice(0, -1)
            .filter((ev, i, arr) => ev.valor !== atual?.valor && ev.valor !== arr[i + 1]?.valor)
            .reverse();
          return (
            <FieldRow
              key={campo}
              campo={campo}
              label={label}
              atual={atual}
              anteriores={anteriores}
              externas={externasPorCampo.get(campo)}
            />
          );
        })}
      </ul>

      {/* Informações relacionadas (tributos) */}
      {ultima.informacoes.length ? (
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Informações relacionadas à NCM
          </p>
          <ul className="divide-y divide-slate-100 rounded-xl px-3 ring-1 ring-inset ring-slate-200/60">
            {ultima.informacoes.map((info) => (
              <li key={info.nome} className="flex items-start gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-medium text-slate-700">
                    {info.nome}
                    {info.valor != null ? (
                      <span className="tnum ml-1.5 text-slate-500">
                        {info.valor.replace(".", ",")}
                        {info.unidade}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {info.fonte} · {formatDateTime(info.consultadoEm)}
                  </p>
                  {info.condicao ? <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{info.condicao}</p> : null}
                </div>
                <StatusBadge status={info.status} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Linha do tempo das análises */}
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          <History className="size-3" /> Análises realizadas ({analises.length})
        </p>
        <ol className="space-y-1">
          {analises.map((a, i) => (
            <li key={a.id} className="flex items-center gap-2 text-[10.5px] text-slate-500">
              <span className={cn("size-1.5 rounded-full", i === 0 ? "bg-brand-500" : "bg-slate-300")} />
              <span className="tnum">{formatDateTime(a.iniciadoEm)}</span>
              <span aria-hidden>·</span>
              <span className="font-mono">{a.classificacao?.ncm ?? "sem NCM"}</span>
              {a.classificacao ? (
                <span className="text-slate-400">({CLASSIFICACAO_INFO[a.classificacao.status]?.label ?? a.classificacao.status})</span>
              ) : null}
              {i === 0 ? <span className="font-medium text-brand-700">atual</span> : null}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
