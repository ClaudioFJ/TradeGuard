import { ArrowUpRight, CornerDownRight } from "lucide-react";
import { cn, formatPercent } from "../../lib/utils.js";
import { rateTone } from "./rates.jsx";
import { TONES } from "../ui.jsx";

export function NcmResultCard({ item, selected = false, onClick, actionLabel, onAction, className }) {
  const tone = TONES[rateTone(item.tributos?.ii)];

  return (
    <div
      className={cn(
        "group relative w-full rounded-xl bg-white p-3 text-left ring-1 transition-all duration-150",
        selected ? "ring-2 ring-brand-500/70 shadow-card" : "ring-slate-200/80 hover:ring-slate-300 hover:shadow-card",
        className,
      )}
    >
      <button type="button" onClick={onClick} className="block w-full text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className={cn("flex size-7 items-center justify-center rounded-lg", tone.soft)}>
              <CornerDownRight className="size-3.5" />
            </span>
            <span className="font-mono text-[12.5px] font-semibold tracking-tight text-slate-900">{item.code}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", TONES[rateTone(item.tributos?.ii)].soft)}>
              II {formatPercent(item.tributos?.ii ?? 0, 1)}
            </span>
            <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", TONES[rateTone(item.tributos?.ipi)].soft)}>
              IPI {formatPercent(item.tributos?.ipi ?? 0, 1)}
            </span>
          </div>
        </div>
        <p className="mt-1.5 line-clamp-2 pl-9 text-[11.5px] leading-snug text-slate-500">{item.description}</p>
      </button>
      {onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 ml-9 inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 transition hover:text-brand-600"
        >
          {actionLabel ?? "Selecionar"} <ArrowUpRight className="size-3" />
        </button>
      ) : null}
      {selected ? <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-brand-500" /> : null}
    </div>
  );
}
