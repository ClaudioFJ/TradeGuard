import { cn, formatPercent } from "../../lib/utils.js";
import { TONES } from "../ui.jsx";

/** Tom visual coerente com a alíquota de II/IPI. */
export function rateTone(rate) {
  const value = Number(rate) || 0;
  if (value <= 0) return "slate";
  if (value <= 8) return "emerald";
  if (value <= 16) return "amber";
  return "rose";
}

export function RateChip({ label, value, className, muted = false }) {
  const tone = muted ? "slate" : rateTone(value);
  const t = TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset",
        t.badge,
        className,
      )}
      title={`${label}: ${formatPercent(value)}`}
    >
      <span className="opacity-60">{label}</span>
      <span className="tnum font-semibold">{formatPercent(value)}</span>
    </span>
  );
}
