import { useId } from "react";
import { cn } from "../lib/utils.js";

export function Sparkline({ data = [], width = 120, height = 34, stroke = "#0e9f6e", className, fill = true }) {
  const id = useId().replace(/:/g, "");
  const values = data.length ? data : [0, 0];
  const max = Math.max(...values);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const step = width / Math.max(1, values.length - 1);
  const points = values.map((value, index) => {
    const x = index * step;
    const y = height - 3 - ((value - min) / range) * (height - 8);
    return [x, y];
  });
  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill ? <path d={area} fill={`url(#spark-${id})`} /> : null}
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Donut({ segments = [], size = 150, thickness = 16, children, className }) {
  const total = segments.reduce((acc, s) => acc + (Number(s.value) || 0), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f1f5f9" strokeWidth={thickness} />
        {total > 0 &&
          segments.map((segment, index) => {
            const value = Number(segment.value) || 0;
            const length = (value / total) * circumference;
            const circle = (
              <circle
                key={`${segment.label}-${index}`}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={thickness}
                strokeDasharray={`${Math.max(0, length - 1.5)} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += length;
            return circle;
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function StackedBar({ segments = [], height = 8, className, rounded = "rounded-full" }) {
  const total = segments.reduce((acc, s) => acc + (Number(s.value) || 0), 0) || 1;
  return (
    <div className={cn("flex w-full overflow-hidden bg-slate-100", rounded, className)} style={{ height }}>
      {segments.map((segment, index) => (
        <div
          key={`${segment.label}-${index}`}
          style={{ width: `${((Number(segment.value) || 0) / total) * 100}%`, backgroundColor: segment.color }}
          title={`${segment.label}: ${segment.value}`}
        />
      ))}
    </div>
  );
}

export function BarPair({ left, right, leftColor = "#0e9f6e", rightColor = "#e2e8f0", height = 6 }) {
  const max = Math.max(left, right, 1);
  return (
    <div className="space-y-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${(left / max) * 100}%`, backgroundColor: leftColor }} />
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${(right / max) * 100}%`, backgroundColor: rightColor }} />
      </div>
    </div>
  );
}
