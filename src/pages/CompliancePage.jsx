import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Filter,
  Package,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, Input, PageHeader, Progress, Tabs, TONES } from "../components/ui.jsx";
import { ComplianceSummary } from "../components/compliance/ComplianceChecklist.jsx";
import { useApp } from "../context/AppContext.jsx";
import { CHECKS } from "../lib/compliance.js";
import { downloadFile, formatNumber, normalize, toCsv } from "../lib/utils.js";

const TABS = [
  { value: "alertas", label: "Alertas", icon: AlertTriangle },
  { value: "produtos", label: "Por produto", icon: Package },
];

export function CompliancePage({ navigate }) {
  const { products, evaluate, alerts, openForm } = useApp();
  const [tab, setTab] = useState("alertas");
  const [severity, setSeverity] = useState("");
  const [search, setSearch] = useState("");

  const evaluated = useMemo(
    () =>
      products
        .map((product) => ({ product, result: evaluate(product) }))
        .sort((a, b) => a.result.score - b.result.score),
    [products, evaluate],
  );

  const totals = useMemo(() => {
    const critical = alerts.filter((a) => a.severity === "fail").length;
    const warnings = alerts.filter((a) => a.severity === "warn").length;
    const avg = evaluated.length ? Math.round(evaluated.reduce((acc, item) => acc + item.result.score, 0) / evaluated.length) : 0;
    const agencies = evaluated.reduce((acc, item) => acc + item.result.agencies.length, 0);
    return { critical, warnings, avg, agencies };
  }, [alerts, evaluated]);

  const filteredAlerts = useMemo(() => {
    const q = normalize(search);
    return alerts.filter((alert) => {
      if (severity && alert.severity !== severity) return false;
      if (q && !normalize(`${alert.productName} ${alert.title} ${alert.detail} ${alert.ncm}`).includes(q)) return false;
      return true;
    });
  }, [alerts, severity, search]);

  const exportReport = () => {
    downloadFile(
      `tradeguard-conformidade-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(evaluated, [
        { label: "Produto", value: (row) => row.product.name },
        { label: "NCM", value: (row) => row.product.ncm },
        { label: "GTIN", value: (row) => row.product.gtin },
        { label: "Origem", value: (row) => row.product.origin },
        { label: "Score", value: (row) => row.result.score },
        { label: "Risco", value: (row) => row.result.risk.label },
        { label: "A corrigir", value: (row) => row.result.counts.fail },
        { label: "Atenção", value: (row) => row.result.counts.warn },
        { label: "OK", value: (row) => row.result.counts.pass },
        { label: "Carga (%)", value: (row) => row.result.tax.burden.toFixed(2).replace(".", ",") },
      ]),
      "text/csv;charset=utf-8",
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow="Inteligência tributária"
        title="Conformidade"
        subtitle="Um score único para cada produto, com os pontos que sustentam — ou comprometem — a classificação fiscal."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportReport} disabled={!products.length}>
              Exportar relatório
            </Button>
            <Button icon={Package} onClick={() => openForm()}>
              Novo produto
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { icon: ShieldCheck, label: "Score médio", value: `${totals.avg}`, sub: "da carteira", tone: totals.avg >= 85 ? "emerald" : totals.avg >= 65 ? "amber" : "rose" },
          { icon: XCircle, label: "Pontos críticos", value: formatNumber(totals.critical), sub: "exigem correção", tone: "rose" },
          { icon: AlertTriangle, label: "Em atenção", value: formatNumber(totals.warnings), sub: "revisar em breve", tone: "amber" },
          { icon: Sparkles, label: "Anuências", value: formatNumber(totals.agencies), sub: "provavelmente exigidas", tone: "blue" },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-3 ring-1 ring-slate-200/70">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${TONES[item.tone].soft}`}>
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

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-slate-100 p-3.5 sm:flex-row sm:items-center">
            <Tabs items={TABS} value={tab} onChange={setTab} />
            <div className="relative flex-1 sm:ml-auto sm:max-w-xs">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar por produto ou alerta…"
                className="h-9 text-[11.5px]"
              />
            </div>
            {tab === "alertas" ? (
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="h-9 rounded-lg bg-white px-2 text-[11px] text-slate-600 ring-1 ring-slate-200 focus:outline-none"
              >
                <option value="">Todos</option>
                <option value="fail">Críticos</option>
                <option value="warn">Atenção</option>
              </select>
            ) : null}
          </div>

          {tab === "alertas" ? (
            filteredAlerts.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title={alerts.length ? "Nenhum alerta com esse filtro" : "Nenhum alerta aberto"}
                description={alerts.length ? "Ajuste a busca ou o filtro de severidade." : "A carteira está em dia com os critérios avaliados."}
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredAlerts.map((alert) => {
                  const product = products.find((item) => item.id === alert.productId);
                  return (
                    <div key={alert.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start">
                      <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${alert.severity === "fail" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"}`}>
                        {alert.severity === "fail" ? <XCircle className="size-4" /> : <AlertTriangle className="size-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[12px] font-medium text-slate-800">{alert.title}</p>
                          <Badge tone={alert.severity === "fail" ? "rose" : "amber"}>{alert.severity === "fail" ? "corrigir" : "atenção"}</Badge>
                        </div>
                        <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{alert.detail}</p>
                        <button
                          onClick={() => navigate(`produtos/${alert.productId}`)}
                          className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 transition hover:text-slate-700"
                        >
                          {alert.productName} · NCM {alert.ncm} <ArrowRight className="size-2.5" />
                        </button>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="secondary" size="sm" onClick={() => product && openForm(product)}>
                          Corrigir
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            evaluated.length === 0 ? (
              <EmptyState
                icon={Package}
                title="Nenhum produto para avaliar"
                description="Cadastre um produto com NCM, GTIN e valores para calcular o score de conformidade."
                action={<Button onClick={() => openForm()}>Cadastrar produto</Button>}
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {evaluated
                  .filter(({ product }) => !search || normalize(`${product.name} ${product.ncm} ${product.brand}`).includes(normalize(search)))
                  .map(({ product, result }) => (
                    <div key={product.id} className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-100">
                          <span className="tnum text-[12px] font-semibold text-slate-700">{result.score}</span>
                          <span className="text-[8px] uppercase text-slate-400">score</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-[12px] font-medium text-slate-800">{product.name}</p>
                            <Badge tone={result.risk.tone}>{result.risk.label}</Badge>
                          </div>
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            NCM {product.ncm} · {formatNumber(result.counts.pass)} ok · {result.counts.warn} atenção · {result.counts.fail} a corrigir
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <Progress value={result.score} tone={result.risk.tone} className="max-w-[220px]" />
                            <span className="text-[9px] text-slate-400">{result.tax ? `${formatNumber(result.tax.burden, 1)}% de carga` : ""}</span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                          <Button variant="ghost" size="sm" onClick={() => navigate(`produtos/${product.id}`)}>
                            Ficha
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => openForm(product)}>
                            Corrigir
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )
          )}

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="size-3 text-emerald-500" /> Score calculado com {CHECKS.length} critérios
            </span>
            <span>{filteredAlerts.length} alerta(s) listado(s)</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <ShieldCheck className="size-4" />
              </span>
              <div>
                <h2 className="text-[12.5px] font-semibold text-slate-900">Como o score funciona</h2>
                <p className="text-[10px] text-slate-400">100 pontos, penalidades por peso</p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {Object.values(CHECKS)
                .filter((check) => check.weight > 0)
                .map((check) => (
                  <div key={check.id} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10.5px] font-medium text-slate-700">{check.label}</p>
                      <p className="mt-0.5 text-[9.5px] leading-relaxed text-slate-400">{check.description}</p>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1 py-0.5 text-[9px] font-medium text-slate-500">{check.weight}</span>
                  </div>
                ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[10px]">
              <span className="text-slate-400">Faixas</span>
              <span className="flex gap-1">
                <Badge tone="emerald">≥ 85</Badge>
                <Badge tone="amber">65–84</Badge>
                <Badge tone="rose">&lt; 65</Badge>
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Filter className="size-3.5" />
              </span>
              <h3 className="text-[11.5px] font-semibold text-slate-800">Como corrigir</h3>
            </div>
            <ol className="mt-2.5 space-y-2 text-[10.5px] leading-relaxed text-slate-500">
              <li className="flex gap-2">
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-semibold text-slate-500">1</span>
                Resolva primeiro os pontos críticos (descrição, NCM, GTIN e valores).
              </li>
              <li className="flex gap-2">
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-semibold text-slate-500">2</span>
                Descreva matéria, função, modelo e uso — mínimo de 60 caracteres.
              </li>
              <li className="flex gap-2">
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-semibold text-slate-500">3</span>
                Confirme anuências e exceções no Portal Único antes de embarcar.
              </li>
            </ol>
            <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => navigate("ncm")} iconRight={ArrowRight}>
              Consultar NCM
            </Button>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Carteira avaliada</p>
                <p className="tnum mt-1 text-[20px] font-semibold text-slate-900">{products.length}</p>
              </div>
              <ComplianceSummary result={{ score: totals.avg, risk: { tone: totals.avg >= 85 ? "emerald" : totals.avg >= 65 ? "amber" : "rose", label: "média" }, counts: { pass: 0, warn: totals.warnings, fail: totals.critical } }} compact />
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              O score médio pondera os critérios de todos os produtos cadastrados. Alertas informativos não descontam pontos.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
