import { BookOpenCheck, Calculator, ExternalLink, Landmark, Layers, Plus, ShieldAlert, Sparkles } from "lucide-react";
import { Badge, Button, Card, CopyButton, EmptyState, TONES } from "../ui.jsx";
import { agenciesFor } from "../../lib/constants.js";
import { cn, formatDate, formatPercent } from "../../lib/utils.js";
import { rateTone } from "./rates.jsx";

function RateBlock({ label, value, hint, tone }) {
  const t = TONES[tone];
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-medium uppercase tracking-wide text-slate-400">{label}</span>
        <span className={cn("size-1.5 rounded-full", t.dot)} />
      </div>
      <p className="tnum mt-1 text-xl font-semibold tracking-tight text-slate-900">{formatPercent(value, 2)}</p>
      <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">{hint}</p>
    </div>
  );
}

export function NcmDetail({ entry, loading = false, onCreate, onSimulate }) {
  if (loading) {
    return (
      <Card className="p-6">
        <div className="space-y-3">
          <div className="h-4 w-28 rounded skeleton" />
          <div className="h-7 w-2/3 rounded skeleton" />
          <div className="h-3 w-full rounded skeleton" />
          <div className="h-3 w-5/6 rounded skeleton" />
          <div className="grid grid-cols-2 gap-3 pt-3">
            <div className="h-24 rounded-xl skeleton" />
            <div className="h-24 rounded-xl skeleton" />
          </div>
        </div>
      </Card>
    );
  }

  if (!entry) {
    return (
      <Card className="overflow-hidden">
        <EmptyState
          icon={BookOpenCheck}
          title="Selecione uma NCM"
          description="Busque pelo código ou pela descrição da mercadoria. A ficha mostra a posição oficial, alíquotas da TEC/TIPI, exceções e órgãos anuentes."
        />
      </Card>
    );
  }

  const tributos = entry.tributos ?? {};
  const excecoes = entry.excecoes ?? [];
  const agencies = agenciesFor(entry.code, entry.description);
  const ancestry = (entry.ancestors ?? []).slice(-3);

  return (
    <Card className="overflow-hidden">
      <div className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-white px-5 py-4">
        <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-brand-100/50 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Posição NCM</span>
              <Badge tone="emerald" dot>
                Vigente
              </Badge>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <h2 className="font-mono text-[22px] font-semibold tracking-tight text-slate-900">{entry.code}</h2>
              <CopyButton value={entry.code} label="Copiar" />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <a
              href={`https://portalunico.siscomex.gov.br/classif/#/sumario?perfil=publico&ncm=${entry.code.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200 transition hover:bg-white hover:text-slate-800"
            >
              Portal Único <ExternalLink className="size-3" />
            </a>
          </div>
        </div>
        <p className="relative mt-3 text-[13.5px] font-medium leading-relaxed text-slate-800">{entry.description}</p>
      </div>

      <div className="space-y-5 p-5">
        {ancestry.length ? (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">
              <Layers className="size-3" /> Hierarquia
            </p>
            <div className="space-y-1 border-l border-slate-200 pl-3">
              {ancestry.map((node) => (
                <div key={node.code} className="flex items-baseline gap-2 text-[11px]">
                  <span className="shrink-0 font-mono text-[10px] font-medium text-slate-400">{node.code}</span>
                  <span className="line-clamp-1 text-slate-500">{node.description}</span>
                </div>
              ))}
              <div className="flex items-baseline gap-2 text-[11px]">
                <span className="shrink-0 font-mono text-[10px] font-semibold text-brand-700">{entry.code}</span>
                <span className="line-clamp-1 font-medium text-slate-700">{entry.description}</span>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <RateBlock label="II · TEC" value={tributos.ii ?? 0} hint="Imposto de Importação" tone={rateTone(tributos.ii)} />
          <RateBlock label="IPI · TIPI" value={tributos.ipi ?? 0} hint="Sobre valor aduaneiro + II" tone={rateTone(tributos.ipi)} />
        </div>

        {tributos.fund || tributos.bk || tributos.exIpi ? (
          <div className="flex flex-wrap gap-1.5">
            {tributos.bk ? <Badge tone="blue">Regime BK</Badge> : null}
            {tributos.exIpi ? <Badge tone="violet">Exceção de IPI</Badge> : null}
            {tributos.fund ? <Badge tone="slate">Fundamento: {tributos.fund}</Badge> : null}
          </div>
        ) : null}

        {excecoes.length ? (
          <div className="rounded-xl bg-amber-50/70 p-3 ring-1 ring-inset ring-amber-200/60">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
              <Sparkles className="size-3.5" /> Exceção tarifária identificada
            </p>
            <div className="mt-2 space-y-2">
              {excecoes.slice(0, 3).map((ex, index) => (
                <div key={`${ex.ato}-${index}`} className="text-[11px] leading-relaxed text-amber-900/80">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold">{ex.a}</span>
                    <span className="rounded bg-amber-100 px-1 py-px font-mono text-[10px] font-semibold text-amber-800">
                      {formatPercent(ex.r, 2)}
                    </span>
                  </div>
                  <p className="mt-0.5">{ex.d}</p>
                  <p className="text-[10px] text-amber-700/70">
                    {ex.ato} · {formatDate(ex.ini)} a {formatDate(ex.fim)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {agencies.length ? (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">
              <ShieldAlert className="size-3" /> Órgãos anuentes prováveis
            </p>
            <div className="flex flex-wrap gap-1.5">
              {agencies.map((agency) => (
                <span
                  key={agency.sigla}
                  title={`${agency.nome} — ${agency.motivo}`}
                  className="inline-flex cursor-help items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10.5px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/70"
                >
                  <Landmark className="size-3 text-slate-400" /> {agency.sigla}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-slate-400">
              Mapeamento indicativo por capítulo e palavras-chave. Confirme a exigência no Portal Único antes de embarcar.
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
          <Button icon={Plus} onClick={() => onCreate?.(entry)} className="flex-1">
            Cadastrar produto
          </Button>
          <Button icon={Calculator} variant="secondary" onClick={() => onSimulate?.(entry)} className="flex-1">
            Simular tributos
          </Button>
        </div>
        <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
          <BookOpenCheck className="mt-px size-3 shrink-0" />
          Alíquotas extraídas da TEC (Gecex 272/2021, consolidada) e da TIPI (ADE RFB 1/2026). Exceções exigem validação do
          enquadramento.
        </p>
      </div>
    </Card>
  );
}
