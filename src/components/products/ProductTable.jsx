import { useMemo, useState } from "react";
import { ArrowUpDown, Eye, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, EmptyState, IconButton, TONES } from "../ui.jsx";
import { SEGMENTS } from "../../lib/constants.js";
import { cn, flag, formatBRL, formatNumber, formatPercent, initials, relativeTime } from "../../lib/utils.js";

const SEGMENT_LABEL = Object.fromEntries(SEGMENTS.map((s) => [s.id, s.label]));

const SORTS = [
  { id: "recent", label: "Mais recentes" },
  { id: "score", label: "Menor score" },
  { id: "value", label: "Maior valor" },
  { id: "name", label: "Nome A–Z" },
];

export function ProductTable({ products, evaluate, onOpen, onEdit, onDelete, onCreate, className }) {
  const [sort, setSort] = useState("recent");

  const rows = useMemo(() => {
    const prepared = products.map((product) => ({ product, result: evaluate(product) }));
    const sorted = [...prepared];
    if (sort === "recent") sorted.sort((a, b) => new Date(b.product.updatedAt ?? 0) - new Date(a.product.updatedAt ?? 0));
    if (sort === "score") sorted.sort((a, b) => a.result.score - b.result.score);
    if (sort === "value") sorted.sort((a, b) => b.result.tax.total - a.result.tax.total);
    if (sort === "name") sorted.sort((a, b) => a.product.name.localeCompare(b.product.name, "pt-BR"));
    return sorted;
  }, [products, evaluate, sort]);

  if (!products.length) {
    return (
      <EmptyState
        icon={Package}
        title="Nenhum produto cadastrado"
        description="Cadastre um produto com GTIN, NCM e valores da operação para ver o score de conformidade e a carga tributária."
        action={onCreate ? <Button icon={Plus} onClick={onCreate}>Cadastrar produto</Button> : null}
        className={className}
      />
    );
  }

  return (
    <div className={cn("overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
        <p className="text-[11px] text-slate-400">
          {formatNumber(products.length)} {products.length === 1 ? "produto" : "produtos"} na carteira
        </p>
        <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <ArrowUpDown className="size-3" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="cursor-pointer rounded-md border-0 bg-transparent py-0.5 pl-0 pr-5 text-[11px] font-medium text-slate-600 focus:outline-none focus:ring-0"
            aria-label="Ordenar produtos"
          >
            {SORTS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto scrollbar-slim">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60">
              <th className="px-4 py-2.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Produto</th>
              <th className="px-3 py-2.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">NCM</th>
              <th className="px-3 py-2.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Origem</th>
              <th className="px-3 py-2.5 text-right text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Valor aduaneiro</th>
              <th className="px-3 py-2.5 text-right text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Carga</th>
              <th className="px-3 py-2.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Conformidade</th>
              <th className="w-20 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ product, result }) => {
              const tone = result.risk.tone;
              return (
                <tr
                  key={product.id}
                  onClick={() => onOpen?.(product)}
                  className="group cursor-pointer border-b border-slate-100/80 transition-colors last:border-0 hover:bg-slate-50/70"
                >
                  <td className="max-w-[280px] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-100 to-slate-200/70 text-[10.5px] font-semibold text-slate-500 ring-1 ring-inset ring-white">
                        {initials(product.brand || product.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium text-slate-800">{product.name}</p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-400">
                          {product.brand || "Sem marca"}
                          {product.gtin ? ` · ${product.gtin}` : ""}
                          {product.category ? ` · ${SEGMENT_LABEL[product.category] ?? product.category}` : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-mono text-[11px] font-semibold text-slate-700">{product.ncm || "—"}</p>
                    <p className="mt-0.5 text-[9.5px] text-slate-400">
                      II {formatPercent(product.rates?.ii ?? 0, 1)} · IPI {formatPercent(product.rates?.ipi ?? 0, 1)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                      <span className="text-[13px] leading-none">{flag(product.originIso)}</span>
                      {product.origin || "—"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <p className="tnum text-[11.5px] font-medium text-slate-800">{formatBRL(result.tax.va)}</p>
                    <p className="mt-0.5 tnum text-[9.5px] text-slate-400">total {formatBRL(result.tax.total, { compact: true })}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <span className={cn("tnum text-[11.5px] font-semibold", result.tax.burden > 70 ? "text-rose-600" : result.tax.burden > 45 ? "text-amber-600" : "text-slate-700")}>
                      {formatPercent(result.tax.burden, 1)}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className={cn("inline-flex min-w-8 items-center justify-center rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset", TONES[tone].badge)}>
                        {result.score}
                      </span>
                      <span className="hidden text-[10px] text-slate-400 2xl:inline">{result.risk.label}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <IconButton
                        label="Ver detalhes"
                        icon={Eye}
                        className="size-7"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen?.(product);
                        }}
                      />
                      <IconButton
                        label="Editar produto"
                        icon={Pencil}
                        className="size-7"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit?.(product);
                        }}
                      />
                      {onDelete ? (
                        <IconButton
                          label="Excluir produto"
                          icon={Trash2}
                          className="size-7 hover:bg-rose-50 hover:text-rose-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(product);
                          }}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[10px] text-slate-400">
        <span>Clique em uma linha para abrir a ficha completa.</span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          <Badge tone="emerald">≥ 85 baixo</Badge>
          <Badge tone="amber">65–84 atenção</Badge>
          <Badge tone="rose">&lt; 65 alto</Badge>
        </span>
      </div>
    </div>
  );
}
