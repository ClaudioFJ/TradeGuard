import { ArrowUpRight, Info, Lightbulb, Sparkles } from "lucide-react";
import { Badge, Card, EmptyState } from "../ui.jsx";
import { cn, formatPercent } from "../../lib/utils.js";
import { rateTone } from "../ncm/rates.jsx";
import { TONES } from "../ui.jsx";

export function SuggestionPanel({ suggestions = [], onApply, onOpenNcm, className }) {
  return (
    <Card className={className}>
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Sparkles className="size-4" />
          </span>
          <div>
            <h3 className="text-[13px] font-semibold tracking-tight text-slate-900">Sugestões de NCM</h3>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">Heurística GS1 + descrição. Sempre valide a classificação.</p>
          </div>
        </div>
        {suggestions.length ? <Badge tone="blue">{suggestions.length}</Badge> : null}
      </div>

      {suggestions.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="Nenhum produto analisado"
          description="Consulte um GTIN para sugestões GS1 ou pesquise o produto por nome ou URL do Alibaba."
          className="py-10"
        />
      ) : (
        <div className="divide-y divide-slate-100">
          {suggestions.map((suggestion, index) => {
            const tributos = suggestion.tributos;
            return (
              <div key={suggestion.ncm} className="group px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-md bg-slate-100 text-[9px] font-semibold text-slate-500">
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenNcm?.(suggestion.ncm)}
                      className="font-mono text-[11.5px] font-semibold text-slate-800 underline-offset-2 hover:text-brand-700 hover:underline"
                    >
                      {suggestion.ncm}
                    </button>
                    <span className="text-[10.5px] text-slate-400">{suggestion.label}</span>
                  </div>
                  <span className="tnum text-[10px] font-semibold text-brand-700">{suggestion.score}%</span>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-500/80 transition-all" style={{ width: `${suggestion.score}%` }} />
                </div>
                <p className="mt-1.5 flex items-start gap-1 text-[10px] leading-relaxed text-slate-400">
                  <Info className="mt-px size-2.5 shrink-0" /> {suggestion.reason}
                </p>
                {tributos ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className={cn("rounded px-1.5 py-0.5 text-[9.5px] font-medium", TONES[rateTone(tributos.ii)].soft)}>
                      II {formatPercent(tributos.ii, 1)}
                    </span>
                    <span className={cn("rounded px-1.5 py-0.5 text-[9.5px] font-medium", TONES[rateTone(tributos.ipi)].soft)}>
                      IPI {formatPercent(tributos.ipi, 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApply?.(suggestion)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-medium text-brand-700 transition hover:bg-brand-50"
                    >
                      Usar no cadastro <ArrowUpRight className="size-3" />
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] leading-relaxed text-slate-400">
        Regras heurísticas de GS1 → NCM. Não substituem parecer fiscal nem consulta formal à Receita.
      </div>
    </Card>
  );
}
