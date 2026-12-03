import { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Calculator,
  Compass,
  Database,
  Package,
  RefreshCw,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Progress, TONES } from "../components/ui.jsx";
import { Donut } from "../components/charts.jsx";
import { TaxComposition } from "../components/tax/TaxBreakdown.jsx";
import { useApp } from "../context/AppContext.jsx";
import { cn, formatBRL, formatNumber, formatPercent, relativeTime } from "../lib/utils.js";

function Metric({ icon: Icon, label, value, sub, tone = "slate", progress, footer }) {
  const t = TONES[tone];
  return (
    <Card className="relative overflow-hidden p-4" hover>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p>
          <p className="tnum mt-1.5 text-[22px] font-semibold leading-none tracking-tight text-slate-900">{value}</p>
          {sub ? <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500">{sub}</p> : null}
        </div>
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-xl", t.soft)}>
          <Icon className="size-4" />
        </span>
      </div>
      {progress != null ? <Progress value={progress} tone={tone} className="mt-3" /> : null}
      {footer ? <div className="mt-3 border-t border-slate-100 pt-2.5 text-[10px] text-slate-400">{footer}</div> : null}
    </Card>
  );
}

export function Dashboard({ navigate }) {
  const { products, settings, catalogStats, catalogMeta, evaluate, alerts, catalogReady, syncNow, syncStatus, openForm } = useApp();

  const data = useMemo(() => {
    const evaluated = products.map((product) => {
      const result = evaluate(product);
      return { product, result };
    });
    const total = evaluated.reduce((acc, item) => acc + item.result.tax.total, 0);
    const taxes = evaluated.reduce((acc, item) => acc + item.result.tax.taxes, 0);
    const va = evaluated.reduce((acc, item) => acc + item.result.tax.va, 0);
    const avgScore = evaluated.length ? Math.round(evaluated.reduce((acc, item) => acc + item.result.score, 0) / evaluated.length) : 0;
    const low = evaluated.filter((item) => item.result.risk.level === "baixo").length;
    const medium = evaluated.filter((item) => item.result.risk.level === "medio").length;
    const high = evaluated.filter((item) => item.result.risk.level === "alto").length;
    const sorted = [...evaluated].sort((a, b) => b.result.tax.total - a.result.tax.total);
    return { evaluated, total, taxes, va, avgScore, low, medium, high, sorted };
  }, [products, evaluate]);

  const today = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long" }).format(new Date());
  const recent = [...products].sort((a, b) => new Date(b.updatedAt ?? 0) - new Date(a.updatedAt ?? 0)).slice(0, 4);
  const topAlerts = alerts.slice(0, 4);
  const critical = alerts.filter((a) => a.severity === "fail").length;

  const riskSegments = [
    { label: "Baixo", value: data.low, color: "#0e9f6e" },
    { label: "Atenção", value: data.medium, color: "#d97706" },
    { label: "Alto", value: data.high, color: "#e11d48" },
  ].filter((s) => s.value > 0);

  return (
    <div>
      <PageHeader
        eyebrow={`Operação · ${today}`}
        title="Visão geral"
        subtitle="Classificação fiscal, custo real de importação e conformidade da sua carteira em um só painel."
        actions={
          <>
            <Button variant="secondary" icon={Compass} onClick={() => navigate("guia")}>
              Guia do iniciante
            </Button>
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => syncNow()}
              loading={syncStatus.state === "loading"}
              className={syncStatus.state === "loading" ? "[&>svg]:animate-spin" : ""}
            >
              Sincronizar base
            </Button>
            <Button variant="secondary" icon={Package} onClick={() => openForm()}>
              Cadastro completo
            </Button>
            <Button icon={Sparkles} onClick={() => navigate("analise")}>
              Nova análise
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          icon={Package}
          label="Produtos"
          value={formatNumber(products.length)}
          sub="salvos na sua conta"
          tone="blue"
          footer={
            <span className="inline-flex items-center gap-1">
              <Sparkles className="size-3 text-brand-500" /> {data.low} com score ≥ 85
            </span>
          }
        />
        <Metric
          icon={Wallet}
          label="Valor desembarcado"
          value={formatBRL(data.total, { compact: true })}
          sub="valor aduaneiro + tributos"
          tone="emerald"
          progress={data.total > 0 ? 100 : 0}
          footer={
            <span className="inline-flex items-center gap-1">
              <TrendingUp className="size-3 text-emerald-500" /> {formatBRL(data.taxes, { compact: true })} em tributos
            </span>
          }
        />
        <Metric
          icon={Calculator}
          label="Carga média"
          value={formatPercent(data.va > 0 ? (data.taxes / data.va) * 100 : 0, 1)}
          sub="tributos sobre o valor aduaneiro"
          tone="amber"
          progress={Math.min(100, data.va > 0 ? (data.taxes / data.va) * 100 : 0)}
          footer={
            <span className="inline-flex items-center gap-1">
              <TrendingDown className="size-3 text-slate-400" /> ICMS “por dentro” incluído
            </span>
          }
        />
        <Metric
          icon={ShieldCheck}
          label="Score médio"
          value={`${data.avgScore}`}
          sub={data.avgScore >= 85 ? "carteira saudável" : data.avgScore >= 65 ? "atenção em alguns itens" : "risco elevado"}
          tone={data.avgScore >= 85 ? "emerald" : data.avgScore >= 65 ? "amber" : "rose"}
          progress={data.avgScore}
          footer={
            <span className="inline-flex items-center gap-1">
              {critical > 0 ? <span className="size-1.5 rounded-full bg-rose-500" /> : <span className="size-1.5 rounded-full bg-emerald-500" />}
              {alerts.length} alerta{alerts.length === 1 ? "" : "s"} aberto{alerts.length === 1 ? "" : "s"}
            </span>
          }
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Custo por produto"
            subtitle="Maior desembolso estimado na carteira"
            icon={Wallet}
            tone="emerald"
            action={
              <Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => navigate("produtos")}>
                Ver todos
              </Button>
            }
          />
          <div className="space-y-3 p-5 pt-4">
            {data.sorted.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">Cadastre o primeiro produto para ver o custo.</p>
            ) : (
              data.sorted.slice(0, 5).map(({ product, result }) => {
                const max = data.sorted[0]?.result.tax.total || 1;
                return (
                  <button
                    key={product.id}
                    onClick={() => navigate(`produtos/${product.id}`)}
                    className="group block w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={cn("size-1.5 shrink-0 rounded-full", TONES[result.risk.tone].dot)} />
                        <span className="truncate text-[11.5px] font-medium text-slate-700 group-hover:text-slate-900">{product.name}</span>
                        <span className="hidden shrink-0 font-mono text-[9.5px] text-slate-400 sm:inline">{product.ncm}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tnum text-[11px] font-semibold text-slate-800">{formatBRL(result.tax.total, { compact: true })}</span>
                        <ArrowUpRight className="size-3 text-slate-300 transition group-hover:text-slate-500" />
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn("h-full rounded-full transition-all duration-500", TONES[result.risk.tone].solid)}
                          style={{ width: `${Math.max(4, (result.tax.total / max) * 100)}%` }}
                        />
                      </div>
                      <span className={cn("tnum w-10 text-right text-[9.5px] font-medium", TONES[result.risk.tone].text)}>
                        {formatPercent(result.tax.burden, 0)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          {data.sorted[0] ? (
            <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
              <TaxComposition tax={data.sorted[0].result.tax} legend />
            </div>
          ) : null}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Conformidade"
            subtitle="Distribuição de risco da carteira"
            icon={ShieldCheck}
            tone="amber"
            action={<Badge tone={data.avgScore >= 85 ? "emerald" : data.avgScore >= 65 ? "amber" : "rose"}>{data.avgScore}/100</Badge>}
          />
          <div className="flex flex-col items-center gap-5 px-5 py-5 sm:flex-row">
            <Donut segments={riskSegments} size={136} thickness={14}>
              <span className="tnum text-[26px] font-semibold leading-none text-slate-900">{data.avgScore}</span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-400">score médio</span>
            </Donut>
            <div className="w-full flex-1 space-y-2.5">
              {[
                { label: "Baixo risco", value: data.low, tone: "emerald" },
                { label: "Atenção", value: data.medium, tone: "amber" },
                { label: "Risco elevado", value: data.high, tone: "rose" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <span className={cn("size-1.5 rounded-full", TONES[item.tone].dot)} />
                  <span className="flex-1 text-[11px] text-slate-500">{item.label}</span>
                  <span className="tnum text-[11px] font-semibold text-slate-800">{item.value}</span>
                  <span className="tnum w-9 text-right text-[9.5px] text-slate-400">
                    {products.length ? formatPercent((item.value / products.length) * 100, 0) : "0%"}
                  </span>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-2.5">
                <button onClick={() => navigate("conformidade")} className="inline-flex items-center gap-1 text-[10.5px] font-medium text-brand-700 hover:text-brand-600">
                  Abrir central de conformidade <ArrowRight className="size-3" />
                </button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Alertas prioritários"
            subtitle={`${critical} crítico${critical === 1 ? "" : "s"} · ${alerts.length} no total`}
            icon={ShieldCheck}
            tone="rose"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate("conformidade")} iconRight={ArrowRight}>
                Ver todos
              </Button>
            }
          />
          <div className="divide-y divide-slate-100 px-5 pb-2">
            {topAlerts.length === 0 ? (
              <div className="flex items-center gap-2 py-6 text-[11.5px] text-slate-500">
                <ShieldCheck className="size-4 text-emerald-500" /> Nenhum alerta aberto. Carteira em dia.
              </div>
            ) : (
              topAlerts.map((alert) => (
                <button
                  key={alert.id}
                  onClick={() => navigate(`produtos/${alert.productId}`)}
                  className="flex w-full items-start gap-2.5 py-2.5 text-left transition hover:opacity-80"
                >
                  <span
                    className={cn(
                      "mt-1 size-1.5 shrink-0 rounded-full",
                      alert.severity === "fail" ? "bg-rose-500" : "bg-amber-500",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-medium text-slate-700">{alert.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-relaxed text-slate-400">
                      {alert.productName} · {alert.detail}
                    </p>
                  </div>
                  <Badge tone={alert.severity === "fail" ? "rose" : "amber"}>{alert.severity === "fail" ? "corrigir" : "atenção"}</Badge>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Produtos recentes"
            subtitle="Últimas fichas atualizadas"
            icon={Package}
            tone="blue"
            action={
              <Button variant="ghost" size="sm" onClick={() => openForm()} icon={Package}>
                Novo
              </Button>
            }
          />
          <div className="divide-y divide-slate-100 px-5 pb-2">
            {recent.length === 0 ? (
              <p className="py-6 text-[11.5px] text-slate-400">Nenhum produto cadastrado ainda.</p>
            ) : (
              recent.map((product) => {
                const result = evaluate(product);
                return (
                  <button
                    key={product.id}
                    onClick={() => navigate(`produtos/${product.id}`)}
                    className="flex w-full items-center gap-3 py-2.5 text-left"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-semibold text-slate-500">
                      {(product.brand || product.name).slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-medium text-slate-700">{product.name}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {product.ncm} · {relativeTime(product.updatedAt)} atrás
                      </p>
                    </div>
                    <span className={cn("tnum rounded-md px-1.5 py-0.5 text-[10px] font-semibold", TONES[result.risk.tone].soft)}>{result.score}</span>
                  </button>
                );
              })
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="relative overflow-hidden bg-ink-950 p-5 text-white">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" />
          <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-brand-400" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Base NCM oficial</span>
              <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-brand-300">
                <span className="size-1.5 rounded-full bg-brand-400" /> {syncStatus.state === "ok" ? "ao vivo" : "snapshot"}
              </span>
            </div>
            <p className="mt-2 text-[13px] font-medium text-white">{catalogMeta?.vigencia ?? "Tabela NCM vigente"}</p>
            <p className="text-[10.5px] text-slate-400">{catalogMeta?.ato ?? "Resolução Gecex"}</p>
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-3">
              <div>
                <p className="tnum text-[17px] font-semibold text-white">{catalogStats ? formatNumber(catalogStats.leaves) : "—"}</p>
                <p className="mt-0.5 text-[9px] uppercase tracking-wide text-slate-500">NCMs de 8 dígitos</p>
              </div>
              <div>
                <p className="tnum text-[17px] font-semibold text-white">{catalogStats ? formatNumber(catalogStats.excecoes) : "—"}</p>
                <p className="mt-0.5 text-[9px] uppercase tracking-wide text-slate-500">com exceção</p>
              </div>
              <div>
                <p className="tnum text-[17px] font-semibold text-white">{catalogStats ? `${Math.round((catalogStats.withRates / catalogStats.leaves) * 100)}%` : "—"}</p>
                <p className="mt-0.5 text-[9px] uppercase tracking-wide text-slate-500">com II e IPI</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="emerald">TEC 2026</Badge>
              <Badge tone="blue">TIPI 2026</Badge>
              <Badge tone="slate">{catalogReady ? "Base carregada" : "Carregando"}</Badge>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Atalhos da operação" subtitle="Do código ao custo em poucos cliques" icon={Sparkles} tone="violet" />
          <div className="grid grid-cols-1 gap-2 p-5 pt-4 sm:grid-cols-3">
            {[
              { icon: BookOpenCheck, title: "Consultar NCM", desc: "TEC, TIPI e exceções", path: "ncm", tone: "emerald" },
              { icon: ScanBarcode, title: "Classificar GS1", desc: "GTIN e Digital Link", path: "gs1", tone: "blue" },
              { icon: Calculator, title: "Simular tributos", desc: "Custo real da operação", path: "simulador", tone: "violet" },
            ].map((shortcut) => (
              <button
                key={shortcut.path}
                onClick={() => navigate(shortcut.path)}
                className="group flex flex-col items-start gap-2 rounded-xl bg-slate-50/80 p-3 text-left ring-1 ring-inset ring-slate-200/60 transition hover:bg-white hover:shadow-card"
              >
                <span className={cn("flex size-8 items-center justify-center rounded-lg", TONES[shortcut.tone].soft)}>
                  <shortcut.icon className="size-4" />
                </span>
                <div>
                  <p className="text-[11.5px] font-medium text-slate-700">{shortcut.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{shortcut.desc}</p>
                </div>
                <ArrowRight className="mt-auto size-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </button>
            ))}
          </div>
          <div className="mx-5 mb-5 flex items-center gap-2 rounded-xl bg-brand-50/70 px-3 py-2.5 text-[10.5px] leading-relaxed text-brand-800 ring-1 ring-inset ring-brand-200/60">
            <Sparkles className="size-3.5 shrink-0 text-brand-600" />
            Os dados de II e IPI são oficiais. PIS, COFINS, ICMS e AFRMM são parâmetros da operação e podem ser ajustados em Configurações.
          </div>
        </Card>
      </div>
    </div>
  );
}
