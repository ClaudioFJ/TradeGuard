import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  Filter,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Select } from "../components/ui.jsx";
import { ProductDrawer } from "../components/products/ProductDrawer.jsx";
import { ProductTable } from "../components/products/ProductTable.jsx";
import { useApp } from "../context/AppContext.jsx";
import { SEGMENTS } from "../lib/constants.js";
import { downloadFile, formatBRL, formatNumber, formatPercent, normalize, toCsv } from "../lib/utils.js";

export function ProductsPage({ navigate, param }) {
  const { products, evaluate, openForm, deleteProduct, alerts } = useApp();
  const [search, setSearch] = useState("");
  const [risk, setRisk] = useState("");
  const [segment, setSegment] = useState("");
  const [origin, setOrigin] = useState("");
  const [drawerId, setDrawerId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (!param) {
      setDrawerId(null);
      return;
    }
    const found = products.find((product) => product.id === param);
    if (found) setDrawerId(found.id);
  }, [param, products]);

  const evaluated = useMemo(
    () => products.map((product) => ({ product, result: evaluate(product) })),
    [products, evaluate],
  );

  const origins = useMemo(() => {
    const map = new Map();
    for (const product of products) {
      if (product.origin) map.set(product.origin, product.originIso);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  }, [products]);

  const filtered = useMemo(() => {
    const q = normalize(search);
    return evaluated
      .filter(({ product, result }) => {
        if (q && !normalize(`${product.name} ${product.brand} ${product.gtin} ${product.ncm} ${product.supplier}`).includes(q)) return false;
        if (risk && result.risk.level !== risk) return false;
        if (segment && product.category !== segment) return false;
        if (origin && product.origin !== origin) return false;
        return true;
      })
      .map(({ product }) => product);
  }, [evaluated, search, risk, segment, origin]);

  const totals = useMemo(() => {
    const totalValue = evaluated.reduce((acc, item) => acc + item.result.tax.total, 0);
    const taxes = evaluated.reduce((acc, item) => acc + item.result.tax.taxes, 0);
    const avgScore = evaluated.length ? Math.round(evaluated.reduce((acc, item) => acc + item.result.score, 0) / evaluated.length) : 0;
    const critical = evaluated.reduce((acc, item) => acc + item.result.counts.fail, 0);
    return { totalValue, taxes, avgScore, critical };
  }, [evaluated]);

  const activeFilters = [search, risk, segment, origin].filter(Boolean).length;
  const drawerProduct = products.find((product) => product.id === drawerId) ?? null;

  const closeDrawer = () => {
    setDrawerId(null);
    if (param) navigate("produtos");
  };

  const exportCsv = () => {
    const rows = evaluated.map(({ product, result }) => ({
      ...product,
      score: result.score,
      risk: result.risk.label,
      va: result.tax.va,
      taxes: result.tax.taxes,
      total: result.tax.total,
      burden: result.tax.burden,
    }));
    downloadFile(
      `tradeguard-produtos-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(rows, [
        { label: "Produto", value: (row) => row.name },
        { label: "Marca", value: (row) => row.brand },
        { label: "GTIN", value: (row) => row.gtin },
        { label: "NCM", value: (row) => row.ncm },
        { label: "Origem", value: (row) => row.origin },
        { label: "Quantidade", value: (row) => row.quantity },
        { label: "Valor unitário", value: (row) => row.unitValue },
        { label: "Moeda", value: (row) => row.currency },
        { label: "Câmbio", value: (row) => row.exchange },
        { label: "Valor aduaneiro (R$)", value: (row) => row.va.toFixed(2).replace(".", ",") },
        { label: "Tributos e taxas (R$)", value: (row) => row.taxes.toFixed(2).replace(".", ",") },
        { label: "Total (R$)", value: (row) => row.total.toFixed(2).replace(".", ",") },
        { label: "Carga (%)", value: (row) => row.burden.toFixed(2).replace(".", ",") },
        { label: "Score", value: (row) => row.score },
        { label: "Risco", value: (row) => row.risk },
      ]),
      "text/csv;charset=utf-8",
    );
  };

  const clearFilters = () => {
    setSearch("");
    setRisk("");
    setSegment("");
    setOrigin("");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Carteira de importação"
        title="Produtos"
        subtitle="Cada ficha cruza GTIN, NCM, alíquotas oficiais e valores da operação para calcular o custo real e o risco fiscal."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!products.length}>
              Exportar CSV
            </Button>
            <Button variant="secondary" icon={Plus} onClick={() => openForm()}>
              Cadastro completo
            </Button>
            <Button icon={Sparkles} onClick={() => navigate("analise")}>
              Nova análise
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { icon: Package, label: "Produtos", value: formatNumber(products.length), sub: "na carteira", tone: "text-blue-600 bg-blue-50" },
          { icon: Wallet, label: "Custo total", value: formatBRL(totals.totalValue, { compact: true }), sub: "desembarcado", tone: "text-emerald-600 bg-emerald-50" },
          { icon: ShieldCheck, label: "Score médio", value: `${totals.avgScore}`, sub: totals.avgScore >= 85 ? "baixo risco" : totals.avgScore >= 65 ? "atenção" : "risco alto", tone: "text-amber-600 bg-amber-50" },
          { icon: AlertTriangle, label: "A corrigir", value: formatNumber(totals.critical), sub: "pontos críticos", tone: "text-rose-600 bg-rose-50" },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-3 ring-1 ring-slate-200/70">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${item.tone}`}>
              <item.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="tnum text-[15px] font-semibold leading-none text-slate-900">{item.value}</p>
              <p className="mt-1 truncate text-[9.5px] uppercase tracking-wide text-slate-400">
                {item.label} · {item.sub}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto, marca, GTIN ou NCM…"
              className="h-9 pl-9 text-[12px]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:w-auto">
            <Select value={risk} onChange={(e) => setRisk(e.target.value)} className="h-9 text-[11px] sm:w-32">
              <option value="">Risco</option>
              <option value="baixo">Baixo</option>
              <option value="medio">Atenção</option>
              <option value="alto">Alto</option>
            </Select>
            <Select value={segment} onChange={(e) => setSegment(e.target.value)} className="h-9 text-[11px] sm:w-40">
              <option value="">Segmento</option>
              {SEGMENTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
            <Select value={origin} onChange={(e) => setOrigin(e.target.value)} className="h-9 text-[11px] sm:w-36">
              <option value="">Origem</option>
              {origins.map(([name]) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </div>
          {activeFilters ? (
            <button
              onClick={clearFilters}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-[10.5px] font-medium text-slate-500 transition hover:bg-slate-100"
            >
              <X className="size-3" /> Limpar ({activeFilters})
            </button>
          ) : null}
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Nenhum produto cadastrado"
            description="Comece pela consulta de NCM ou classifique um produto pelo código GS1. Depois, informe quantidade, frete, seguro e câmbio."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button icon={Plus} onClick={() => openForm()}>
                  Cadastrar produto
                </Button>
                <Button variant="secondary" onClick={() => navigate("ncm")}>
                  Consultar NCM
                </Button>
              </div>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Filter}
            title="Nenhum produto com esses filtros"
            description="Ajuste a busca ou limpe os filtros para ver a carteira inteira."
            action={<Button variant="secondary" onClick={clearFilters}>Limpar filtros</Button>}
          />
        ) : (
          <ProductTable
            products={filtered}
            evaluate={evaluate}
            onOpen={(product) => setDrawerId(product.id)}
            onEdit={(product) => {
              setDrawerId(null);
              openForm(product);
            }}
            onDelete={(product) => setDeleteTarget(product)}
            onCreate={() => openForm()}
          />
        )}
      </Card>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="size-3 text-emerald-500" /> {alerts.length} alerta(s) em {products.length} produto(s)
        </span>
        <span>
          Valores em BRL · câmbio e tributos estimados · {formatPercent(totals.totalValue > 0 ? (totals.taxes / (totals.totalValue - totals.taxes)) * 100 : 0, 1)} de carga
          média
        </span>
      </div>

      <ProductDrawer
        product={drawerProduct}
        open={Boolean(drawerProduct)}
        onClose={closeDrawer}
        onEdit={(product) => {
          setDrawerId(null);
          openForm(product);
        }}
        onDelete={(product) => setDeleteTarget(product)}
        onSimulate={(product) => {
          setDrawerId(null);
          navigate(`simulador/${product.id}`);
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir produto"
        subtitle="Esta ação não pode ser desfeita."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => {
                if (!deleteTarget) return;
                deleteProduct(deleteTarget.id);
                if (drawerId === deleteTarget.id) setDrawerId(null);
                if (param === deleteTarget.id) navigate("produtos");
                setDeleteTarget(null);
              }}
            >
              Excluir
            </Button>
          </div>
        }
      >
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Tem certeza que deseja excluir <span className="font-semibold text-slate-900">{deleteTarget?.name}</span>? O histórico de
          cálculo e o checklist de conformidade serão removidos da sua conta.
        </p>
      </Modal>
    </div>
  );
}
