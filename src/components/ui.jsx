import { createPortal } from "react-dom";
import { useEffect, useId, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Info,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import { cn } from "../lib/utils.js";

export const TONES = {
  emerald: {
    soft: "bg-emerald-50 text-emerald-700",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    dot: "bg-emerald-500",
    text: "text-emerald-600",
    ring: "ring-emerald-500/30",
    solid: "bg-emerald-600",
    stroke: "#0e9f6e",
  },
  amber: {
    soft: "bg-amber-50 text-amber-700",
    badge: "bg-amber-50 text-amber-700 ring-amber-600/15",
    dot: "bg-amber-500",
    text: "text-amber-600",
    ring: "ring-amber-500/30",
    solid: "bg-amber-500",
    stroke: "#d97706",
  },
  rose: {
    soft: "bg-rose-50 text-rose-700",
    badge: "bg-rose-50 text-rose-700 ring-rose-600/15",
    dot: "bg-rose-500",
    text: "text-rose-600",
    ring: "ring-rose-500/30",
    solid: "bg-rose-600",
    stroke: "#e11d48",
  },
  slate: {
    soft: "bg-slate-100 text-slate-600",
    badge: "bg-slate-100 text-slate-600 ring-slate-500/15",
    dot: "bg-slate-400",
    text: "text-slate-600",
    ring: "ring-slate-400/30",
    solid: "bg-slate-600",
    stroke: "#64748b",
  },
  blue: {
    soft: "bg-blue-50 text-blue-700",
    badge: "bg-blue-50 text-blue-700 ring-blue-600/15",
    dot: "bg-blue-500",
    text: "text-blue-600",
    ring: "ring-blue-500/30",
    solid: "bg-blue-600",
    stroke: "#2563eb",
  },
  indigo: {
    soft: "bg-indigo-50 text-indigo-700",
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-600/15",
    dot: "bg-indigo-500",
    text: "text-indigo-600",
    ring: "ring-indigo-500/30",
    solid: "bg-indigo-600",
    stroke: "#4f46e5",
  },
  violet: {
    soft: "bg-violet-50 text-violet-700",
    badge: "bg-violet-50 text-violet-700 ring-violet-600/15",
    dot: "bg-violet-500",
    text: "text-violet-600",
    ring: "ring-violet-500/30",
    solid: "bg-violet-600",
    stroke: "#7c3aed",
  },
  cyan: {
    soft: "bg-cyan-50 text-cyan-700",
    badge: "bg-cyan-50 text-cyan-700 ring-cyan-600/15",
    dot: "bg-cyan-500",
    text: "text-cyan-600",
    ring: "ring-cyan-500/30",
    solid: "bg-cyan-600",
    stroke: "#0891b2",
  },
};

const SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-11 px-5 text-sm gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-xl",
};

const VARIANTS = {
  primary:
    "bg-brand-600 text-white shadow-sm shadow-brand-900/10 hover:bg-brand-500 active:bg-brand-700 disabled:bg-brand-300",
  secondary:
    "bg-white text-slate-700 ring-1 ring-slate-200 shadow-sm shadow-slate-900/[0.02] hover:bg-slate-50 hover:ring-slate-300",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  dark: "bg-ink-900 text-white hover:bg-ink-800 shadow-sm",
  danger: "bg-rose-600 text-white hover:bg-rose-500 shadow-sm shadow-rose-900/10",
  quiet: "bg-slate-100 text-slate-700 hover:bg-slate-200",
};

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  className,
  children,
  disabled,
  ...props
}) {
  return (
    <button
      className={cn(
        "inline-flex select-none items-center justify-center font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-60",
        SIZES[size],
        VARIANTS[variant],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="size-4 shrink-0 animate-spin" /> : Icon ? <Icon className={cn("shrink-0", size === "sm" ? "size-3.5" : "size-4")} /> : null}
      {children}
      {IconRight ? <IconRight className="size-4 shrink-0" /> : null}
    </button>
  );
}

export function IconButton({ label, icon: Icon, variant = "ghost", className, ...props }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      <Icon className="size-4" />
    </button>
  );
}

export function Card({ className, children, hover = false, ...props }) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-white ring-1 ring-slate-200/70 shadow-card",
        hover && "transition-shadow duration-200 hover:shadow-lift hover:ring-slate-300/70",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon, className, tone = "slate" }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pt-5", className)}>
      <div className="flex items-start gap-3">
        {Icon ? (
          <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", TONES[tone]?.soft ?? TONES.slate.soft)}>
            <Icon className="size-[18px]" />
          </div>
        ) : null}
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 lg:mb-7 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-slate-900 sm:text-[28px]">{title}</h1>
        {subtitle ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">{subtitle}</p> : null}
        {children}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Badge({ tone = "slate", dot = false, children, className, icon: Icon }) {
  const t = TONES[tone] ?? TONES.slate;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap",
        t.badge,
        className,
      )}
    >
      {dot ? <span className={cn("size-1.5 rounded-full", t.dot)} /> : null}
      {Icon ? <Icon className="size-3" /> : null}
      {children}
    </span>
  );
}

export function Field({ label, hint, error, required, children, className, htmlFor }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? (
        <label htmlFor={htmlFor} className="flex items-center gap-1 text-[12px] font-medium text-slate-700">
          {label}
          {required ? <span className="text-rose-500">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-[11px] font-medium text-rose-600">
          <AlertCircle className="size-3" /> {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] leading-relaxed text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  "w-full rounded-xl bg-white text-sm text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400";

export function Input({ className, icon: Icon, suffix, error, ...props }) {
  return (
    <div className="relative">
      {Icon ? <Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /> : null}
      <input
        className={cn(inputBase, "h-10 px-3", Icon && "pl-9", suffix && "pr-12", error && "ring-rose-300 focus:ring-rose-500", className)}
        {...props}
      />
      {suffix ? <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">{suffix}</div> : null}
    </div>
  );
}

export function Textarea({ className, error, rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      className={cn(inputBase, "resize-none px-3 py-2.5 leading-relaxed", error && "ring-rose-300 focus:ring-rose-500", className)}
      {...props}
    />
  );
}

export function Select({ className, children, error, ...props }) {
  return (
    <div className="relative">
      <select
        className={cn(
          inputBase,
          "h-10 appearance-none pl-3 pr-9",
          error && "ring-rose-300 focus:ring-rose-500",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={cn("flex cursor-pointer items-start justify-between gap-4", disabled && "cursor-not-allowed opacity-60")}>
      <span>
        <span className="block text-[13px] font-medium text-slate-700">{label}</span>
        {hint ? <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{hint}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
          checked ? "bg-brand-600" : "bg-slate-200",
        )}
      >
        <span
          className={cn(
            "inline-block size-4 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        />
      </button>
    </label>
  );
}

function useLock(open) {
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);
}

const MODAL_SIZES = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
  full: "max-w-[96vw]",
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
  bodyClassName,
  headerActions,
  hideClose = false,
}) {
  useLock(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 sm:p-6">
      <div className="fixed inset-0 bg-ink-950/45 backdrop-blur-[3px] animate-fade-in" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative z-10 my-auto flex max-h-[calc(100vh-2rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-pop ring-1 ring-slate-900/5 animate-fade-up",
          MODAL_SIZES[size],
        )}
      >
        {title ? (
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-slate-900">{title}</h2>
              {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
            </div>
            <div className="flex items-center gap-1">
              {headerActions}
              {!hideClose ? <IconButton label="Fechar" icon={X} onClick={onClose} /> : null}
            </div>
          </div>
        ) : null}
        <div className={cn("min-h-0 flex-1 overflow-y-auto scrollbar-slim", bodyClassName ?? "p-5")}>{children}</div>
        {footer ? <div className="shrink-0 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, subtitle, children, footer, width = "max-w-xl" }) {
  useLock(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px] animate-fade-in" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn("relative flex h-full w-full flex-col bg-white shadow-pop animate-slide-in", width)}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p> : null}
          </div>
          <IconButton label="Fechar" icon={X} onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-slim">{children}</div>
        {footer ? <div className="shrink-0 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">{footer}</div> : null}
      </aside>
    </div>,
    document.body,
  );
}

export function Tabs({ items, value, onChange, className }) {
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
              active ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/60" : "text-slate-500 hover:text-slate-700",
            )}
          >
            {item.icon ? <item.icon className="size-3.5" /> : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {Icon ? (
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Icon className="size-6" />
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn("rounded-lg skeleton", className)} />;
}

export function Spinner({ className }) {
  return <Loader2 className={cn("size-4 animate-spin text-slate-400", className)} />;
}

export function ScoreRing({ score = 0, size = 116, stroke = 9, label, sublabel, tone }) {
  const id = useId().replace(/:/g, "");
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, Number(score) || 0));
  const color = tone ?? (safe >= 85 ? "#0e9f6e" : safe >= 65 ? "#d97706" : "#e11d48");
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.75" />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eef2f7" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#g-${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(circumference * safe) / 100} ${circumference}`}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum text-[26px] font-semibold leading-none tracking-tight text-slate-900">{Math.round(safe)}</span>
        {label ? <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</span> : null}
        {sublabel ? <span className="mt-0.5 text-[10px] text-slate-400">{sublabel}</span> : null}
      </div>
    </div>
  );
}

export function Progress({ value = 0, tone = "emerald", className, height = "h-1.5" }) {
  const t = TONES[tone] ?? TONES.slate;
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-slate-100", height, className)}>
      <div
        className={cn("h-full rounded-full transition-all duration-500", t.solid)}
        style={{ width: `${Math.max(0, Math.min(100, Number(value) || 0))}%` }}
      />
    </div>
  );
}

export function CopyButton({ value, label = "Copiar", className }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copyValue = async () => {
    let success = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(value ?? ""));
        success = true;
      }
    } catch {
      // Try the browser's selection based fallback below.
    }

    if (!success) {
      const field = document.createElement("textarea");
      field.value = String(value ?? "");
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try {
        success = document.execCommand("copy");
      } catch {
        success = false;
      } finally {
        field.remove();
      }
    }

    setCopied(success);
    setCopyFailed(!success);
    setTimeout(() => {
      setCopied(false);
      setCopyFailed(false);
    }, 1600);
  };

  return (
    <button
      type="button"
      onClick={copyValue}
      className={cn(
        "inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-600",
        className,
      )}
      title={copyFailed ? "Não foi possível copiar" : label}
    >
      {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className={cn("size-3", copyFailed && "text-rose-500")} />}
      {copied ? "Copiado" : copyFailed ? "Falha ao copiar" : label}
    </button>
  );
}

const STATUS_META = {
  pass: { icon: CheckCircle2, tone: "emerald", label: "OK" },
  warn: { icon: AlertTriangle, tone: "amber", label: "Atenção" },
  fail: { icon: XCircle, tone: "rose", label: "Corrigir" },
  info: { icon: Info, tone: "blue", label: "Info" },
};

export function StatusIcon({ status, className }) {
  const meta = STATUS_META[status] ?? STATUS_META.info;
  const Icon = meta.icon;
  const t = TONES[meta.tone];
  return (
    <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-full", t.soft, className)}>
      <Icon className="size-3.5" />
    </span>
  );
}

export function statusTone(status) {
  return STATUS_META[status]?.tone ?? "blue";
}

export function statusLabel(status) {
  return STATUS_META[status]?.label ?? "Info";
}

export function Toasts({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return createPortal(
    <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const tone = toast.type === "error" ? "rose" : toast.type === "warning" ? "amber" : toast.type === "info" ? "blue" : "emerald";
        const Icon = toast.type === "error" ? XCircle : toast.type === "warning" ? AlertTriangle : toast.type === "info" ? Info : CheckCircle2;
        const t = TONES[tone];
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl bg-white p-3.5 shadow-pop ring-1 ring-slate-900/5 animate-fade-up"
          >
            <div className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", t.soft)}>
              <Icon className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-slate-900">{toast.title}</p>
              {toast.message ? <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{toast.message}</p> : null}
            </div>
            <button onClick={() => onDismiss(toast.id)} className="rounded-md p-1 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500">
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
