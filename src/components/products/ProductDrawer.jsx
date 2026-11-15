import { useMemo, useState } from "react";
import { Calculator, ClipboardList, ExternalLink, Landmark, Pencil, ShoppingCart, Trash2 } from "lucide-react";
import { Badge, Button, Drawer, IconButton, TONES } from "../ui.jsx";
import { ComplianceChecklist, ComplianceSummary } from "../compliance/ComplianceChecklist.jsx";
import { TaxBreakdown } from "../tax/TaxBreakdown.jsx";
import { CLASSIFICACAO_INFO, ProductHistory } from "./ProductHistory.jsx";
import { FichaModal } from "./FichaModal.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { SEGMENTS, countryByIso } from "../../lib/constants.js";
import { cn, flag, formatBRL, formatDateTime, formatNumber, formatPercent } from "../../lib/utils.js";

const SEGMENT_LABEL = Object.fromEntries(SEGMENTS.map((s) => [s.id, s.label]));

function DataItem({ label, value, mono = false, className }) {
  return (
    <div className={className}>
      <dt className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</dt>
      <dd className={cn("mt-1 break-words text-[12px] font-medium text-slate-700", mono && "font-mono text-[11px]")}>{value || "—"}</dd>
    </div>
  );
}

export function ProductDrawer({ product, open, onClose, onEdit, onDelete, onSimulate }) {
  const { evaluate } = useApp();
  const result = useMemo(() => (product ? evaluate(product) : null), [product, evaluate]);
  const [fichaOpen, setFichaOpen] = useState(false);
  if (!product || !result) return null;

  const country = countryByIso(product.originIso);
  const tone = result.risk.tone;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={product.name}
      subtitle={`${product.brand || "Sem marca"} ${product.gtin ? `· GTIN ${product.gtin}` : ""}`}
      width="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          {onDelete ? (
            <IconButton
              label="Excluir produto"
              icon={Trash2}
              onClick={() => onDelete(product)}
              className="hover:bg-rose-50 hover:text-rose-600"
            />
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={ClipboardList} onClick={() => setFichaOpen(true)}>
              Ficha
            </Button>
            <Button variant="secondary" icon={Calculator} onClick={() => onSimulate?.(product)}>
              Simular
            </Button>
            <Button icon={Pencil} onClick={() => onEdit?.(product)}>
              Editar produto
            </Button>
          </div>
        </div>
      }
    >
      <FichaModal product={product} open={open && fichaOpen} onClose={() => setFichaOpen(false)} />
      <div className="space-y-6 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone} dot>
            {result.risk.label}
          </Badge>
          {product.analise?.classificacao ? (
            <Badge tone={CLASSIFICACAO_INFO[product.analise.classificacao.status]?.tone ?? "slate"}>
              {CLASSIFICACAO_INFO[product.analise.classificacao.status]?.label ?? "NCM"}
            </Badge>
          ) : null}
          {product.category ? <Badge tone="blue">{SEGMENT_LABEL[product.category] ?? product.category}</Badge> : null}
          <Badge tone="slate">
            {flag(product.originIso)} {product.origin || "Origem não informada"}
          </Badge>
          {result.agencies.length ? <Badge tone="amber">{result.agencies.length} anuência(s)</Badge> : null}
        </div>

        <div className="rounded-2xl bg-slate-50/80 p-4 ring-1 ring-inset ring-slate-200/60">
          <ComplianceSummary result={result} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-3">
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Valor aduaneiro</p>
              <p className="tnum mt-0.5 text-[12.5px] font-semibold text-slate-800">{formatBRL(result.tax.va)}</p>
            </div>
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Tributos e taxas</p>
              <p className="tnum mt-0.5 text-[12.5px] font-semibold text-slate-800">{formatBRL(result.tax.taxes)}</p>
            </div>
            <div>
              <p className="text-[9.5px] uppercase tracking-wide text-slate-400">Carga</p>
              <p className={cn("tnum mt-0.5 text-[12.5px] font-semibold", TONES[tone].text)}>{formatPercent(result.tax.burden, 1)}</p>
            </div>
          </div>
        </div>

        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Dados da operação</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
            <DataItem label="NCM" value={product.ncm} mono />
            <DataItem label="GTIN" value={product.gtin} mono />
            <DataItem label="Unidade" value={product.unit} />
            <DataItem label="Quantidade" value={formatNumber(product.quantity)} />
            <DataItem label="Valor unitário" value={formatBRL(product.unitValue)} />
            <DataItem label="Câmbio" value={`R$ ${formatNumber(product.exchange, 2)}`} />
            <DataItem label="Frete" value={formatBRL(product.freight)} />
            <DataItem label="Seguro" value={formatBRL(product.insurance)} />
            <DataItem label="Incoterm" value={product.incoterm} />
            <DataItem label="Fornecedor" value={product.supplier} className="col-span-2" />
            <DataItem label="Origem" value={country ? `${country.nome}${country.acordo ? ` · ${country.acordo}` : ""}` : product.origin} />
            <DataItem label="Atualizado" value={formatDateTime(product.updatedAt)} className="col-span-2 sm:col-span-3" />
          </dl>
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Descrição fiscal</h3>
          <p className="rounded-xl bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200/50">
            {product.description || "Sem descrição cadastrada."}
          </p>
          {product.notes ? (
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
              <ShoppingCart className="mt-0.5 size-3 shrink-0 text-slate-400" />
              {product.notes}
            </p>
          ) : null}
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Fontes e histórico</h3>
          <ProductHistory product={product} />
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Memória de cálculo</h3>
            <span className="text-[10px] text-slate-400">
              {formatNumber(product.quantity)} {product.unit} · {product.incoterm}
            </span>
          </div>
          <TaxBreakdown tax={result.tax} dense />
        </section>

        {result.agencies.length ? (
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Landmark className="size-3" /> Anuências prováveis
            </h3>
            <div className="space-y-1.5">
              {result.agencies.map((agency) => (
                <div key={agency.sigla} className="flex items-start gap-2 rounded-xl bg-amber-50/60 p-2.5 ring-1 ring-inset ring-amber-200/50">
                  <span className="mt-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800">{agency.sigla}</span>
                  <div>
                    <p className="text-[11px] font-medium text-amber-900">{agency.nome}</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-amber-800/70">{agency.motivo}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Checklist de conformidade</h3>
          <ComplianceChecklist checks={result.checks} dense />
        </section>

        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[10.5px] text-slate-400">
          <span>Dados salvos na sua conta (PostgreSQL).</span>
          <a
            href={`https://portalunico.siscomex.gov.br/classif/#/sumario?perfil=publico&ncm=${String(product.ncm).replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-600"
          >
            Conferir no Siscomex <ExternalLink className="size-2.5" />
          </a>
        </div>
      </div>
    </Drawer>
  );
}
