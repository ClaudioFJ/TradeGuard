import { AlertTriangle, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { Badge, ScoreRing, StatusIcon, TONES, statusTone } from "../ui.jsx";
import { cn } from "../../lib/utils.js";

export function ComplianceSummary({ result, compact = false, className }) {
  if (!result) return null;
  const { score, risk, counts } = result;
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <ScoreRing score={score} size={compact ? 76 : 96} stroke={compact ? 7 : 8} label="score" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={risk.tone} dot>
            {risk.label}
          </Badge>
          <span className="text-[10.5px] text-slate-400">conformidade tributária</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px]">
          <span className="inline-flex items-center gap-1 text-emerald-600">
            <CheckCircle2 className="size-3" /> {counts.pass} ok
          </span>
          <span className="inline-flex items-center gap-1 text-amber-600">
            <AlertTriangle className="size-3" /> {counts.warn} atenção
          </span>
          <span className="inline-flex items-center gap-1 text-rose-600">
            <XCircle className="size-3" /> {counts.fail} a corrigir
          </span>
        </div>
        {!compact ? (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={cn("h-full rounded-full transition-all duration-500", TONES[risk.tone].solid)}
              style={{ width: `${score}%` }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ComplianceChecklist({ checks = [], onlyIssues = false, dense = false, className }) {
  const list = onlyIssues ? checks.filter((c) => c.status === "fail" || c.status === "warn") : checks;
  if (!list.length) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-3 text-[12px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200/60">
        <ShieldCheck className="size-4" /> Nenhum ponto crítico identificado.
      </div>
    );
  }

  const order = { fail: 0, warn: 1, info: 2, pass: 3 };
  const sorted = [...list].sort((a, b) => order[a.status] - order[b.status]);

  return (
    <div className={cn("space-y-1", className)}>
      {sorted.map((check) => (
        <div
          key={check.id}
          className={cn(
            "flex items-start gap-2.5 rounded-xl px-2.5 transition",
            dense ? "py-2" : "py-2.5",
            check.status === "fail" ? "bg-rose-50/50" : check.status === "warn" ? "bg-amber-50/40" : "",
          )}
        >
          <StatusIcon status={check.status} className="mt-px" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-[12px] font-medium text-slate-800">{check.label}</p>
              {check.weight > 0 ? (
                <span className="rounded bg-slate-100 px-1 py-px text-[9px] font-medium text-slate-400">peso {check.weight}</span>
              ) : (
                <span className="rounded bg-blue-50 px-1 py-px text-[9px] font-medium text-blue-500">informativo</span>
              )}
            </div>
            {check.detail ? <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{check.detail}</p> : null}
          </div>
          <span className={cn("mt-0.5 hidden shrink-0 text-[9.5px] font-medium uppercase tracking-wide sm:block", TONES[statusTone(check.status)].text)}>
            {check.status === "pass" ? "ok" : check.status === "fail" ? "corrigir" : check.status === "warn" ? "atenção" : "info"}
          </span>
        </div>
      ))}
    </div>
  );
}
