import { Info, Receipt } from "lucide-react";
import { cn, formatBRL, formatPercent } from "../../lib/utils.js";
import { StackedBar } from "../charts.jsx";

const COLORS = {
  ii: "#0e9f6e",
  ipi: "#2563eb",
  pis: "#7c3aed",
  cofins: "#0891b2",
  icms: "#d97706",
  afrmm: "#64748b",
  siscomex: "#94a3b8",
};

export function TaxComposition({ tax, height = 10, className, legend = false }) {
  const segments = tax.rows.map((row) => ({ label: row.short, value: row.value, color: COLORS[row.key] }));
  return (
    <div className={className}>
      <StackedBar segments={segments} height={height} />
      {legend ? (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {tax.rows.map((row) => (
            <span key={row.key} className="inline-flex items-center gap-1 text-[10px] text-slate-500">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: COLORS[row.key] }} />
              {row.short} <span className="text-slate-400">{formatPercent(tax.taxes > 0 ? (row.value / tax.taxes) * 100 : 0, 1)}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function TaxBreakdown({ tax, dense = false, className, showComposition = true }) {
  return (
    <div className={cn("space-y-4", className)}>
      {showComposition ? <TaxComposition tax={tax} height={dense ? 7 : 10} /> : null}

      <div className="divide-y divide-slate-100">
        <div className="flex items-center justify-between py-2">
          <span className="text-[11.5px] font-medium text-slate-500">Valor aduaneiro (VA)</span>
          <span className="tnum text-[12px] font-semibold text-slate-900">{formatBRL(tax.va)}</span>
        </div>
        {tax.rows.map((row) => (
          <div key={row.key} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11.5px] font-medium text-slate-700">{row.short}</span>
                {row.rate != null ? (
                  <span className="rounded bg-slate-100 px-1 py-px font-mono text-[9.5px] font-medium text-slate-500">
                    {formatPercent(row.rate, 2)}
                  </span>
                ) : (
                  <span className="rounded bg-slate-100 px-1 py-px font-mono text-[9.5px] font-medium text-slate-500">taxa fixa</span>
                )}
              </div>
              {!dense && row.base != null ? (
                <p className="mt-0.5 text-[10px] text-slate-400">Base de cálculo {formatBRL(row.base)}</p>
              ) : null}
            </div>
            <span className="tnum shrink-0 text-[12px] font-medium text-slate-800">{formatBRL(row.value)}</span>
          </div>
        ))}
        {tax.customsExpenses > 0 ? (
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-[11.5px] font-medium text-slate-700">Outras despesas informadas</span>
            <span className="tnum shrink-0 text-[12px] font-medium text-slate-800">{formatBRL(tax.customsExpenses)}</span>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-inset ring-slate-200/60">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-600">
            <Receipt className="size-3.5 text-slate-400" /> Tributos e taxas estimados
          </span>
          <span className="tnum text-[13px] font-semibold text-slate-900">{formatBRL(tax.taxes)}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">Custo total desembarcado</span>
          <span className="tnum text-[13px] font-semibold text-slate-900">{formatBRL(tax.total)}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">Encargos incluídos ÷ VA</span>
          <span className="tnum text-[11px] font-semibold text-amber-700">{formatPercent(tax.burden, 1)}</span>
        </div>
        <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/70 pt-2">
          <span className="text-[11px] text-slate-500">Custo unitário</span>
          <span className="tnum text-[12px] font-semibold text-slate-900">{formatBRL(tax.unitCost, { digits: 4 })}</span>
        </div>
      </div>

      <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
        <Info className="mt-px size-3 shrink-0" />
        ICMS estimado “por dentro”, incluindo despesas informadas pelo usuário. A composição mostra a participação de cada tributo/taxa no total estimado; não substitui a memória oficial do despacho.
      </p>
    </div>
  );
}
