import { useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileJson,
  Landmark,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  ShieldCheck,
  Trash2,
  Wifi,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, TONES } from "../components/ui.jsx";
import { useApp } from "../context/AppContext.jsx";
import { CURRENCIES, UFS } from "../lib/constants.js";
import { checkLive } from "../services/siscomex.js";
import { checkBrasilApiHealth, checkComexStatHealth, checkGs1Health } from "../services/gs1.js";
import { downloadFile, formatBRL, formatDateTime, formatNumber, toCsv } from "../lib/utils.js";

const INTEGRATIONS = [
  {
    id: "siscomex",
    label: "Siscomex · Classif",
    detail: "Proxy local para a API pública de nomenclatura",
    run: checkLive,
    note: "Usado para sincronizar a NCM ao vivo.",
  },
  {
    id: "gs1",
    label: "Open Food Facts",
    detail: "Consulta aberta de produtos por GTIN",
    run: checkGs1Health,
    note: "Também cobre Beauty, Products e Pet Food.",
  },
  {
    id: "brasilapi",
    label: "BrasilAPI · NCM",
    detail: "Fallback público quando o proxy não responde",
    run: checkBrasilApiHealth,
    note: "CORS aberto, sem chave.",
  },
  {
    id: "comexstat",
    label: "Comex Stat · MDIC",
    detail: "Estatísticas de importação por NCM",
    run: checkComexStatHealth,
    note: "Sinal de disponibilidade dos dados abertos.",
  },
];

function SectionCard({ icon: Icon, title, subtitle, tone = "slate", children, footer }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-2.5 border-b border-slate-100 px-5 py-4">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${TONES[tone].soft}`}>
          <Icon className="size-4" />
        </span>
        <div>
          <h2 className="text-[13px] font-semibold tracking-tight text-slate-900">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      <div className="p-5">{children}</div>
      {footer ? <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5">{footer}</div> : null}
    </Card>
  );
}

function HealthRow({ item, status, onTest }) {
  const state = status?.state ?? "idle";
  const tone = state === "ok" ? "emerald" : state === "error" ? "rose" : state === "loading" ? "blue" : "slate";
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${TONES[tone].soft}`}>
        {state === "loading" ? <Loader2 className="size-3.5 animate-spin" /> : state === "ok" ? <CheckCircle2 className="size-3.5" /> : state === "error" ? <XCircle className="size-3.5" /> : <Server className="size-3.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-medium text-slate-700">{item.label}</p>
        <p className="truncate text-[10px] text-slate-400">{item.detail}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {state === "ok" ? <span className="text-[9.5px] font-medium text-emerald-600">{status.latency} ms</span> : null}
        {state === "error" ? <span className="hidden text-[9.5px] text-rose-500 sm:inline">offline</span> : null}
        <button
          onClick={() => onTest(item)}
          disabled={state === "loading"}
          className="rounded-lg px-2 py-1 text-[10px] font-medium text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
        >
          Testar
        </button>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    toast,
    products,
    resetDemo,
    clearAll,
    catalogMeta,
    catalogStats,
    syncNow,
    syncStatus,
    catalogReady,
  } = useApp();

  const [company, setCompany] = useState({ company: settings.company, analyst: settings.analyst });
  const [tax, setTax] = useState({
    uf: settings.uf,
    icms: settings.icms,
    currency: settings.currency,
    exchange: settings.exchange,
    afrmm: settings.afrmm,
  });
  const [health, setHealth] = useState({});
  const [confirm, setConfirm] = useState(null);

  const totalValue = useMemo(() => products.reduce((acc, product) => acc + Number(product.unitValue) * Number(product.quantity) * Number(product.exchange || 1), 0), [products]);
  const lastUpdate = useMemo(() => {
    const dates = products.map((p) => new Date(p.updatedAt ?? p.createdAt ?? 0).getTime()).filter((n) => Number.isFinite(n));
    return dates.length ? new Date(Math.max(...dates)).toISOString() : null;
  }, [products]);

  const saveCompany = () => {
    if (!company.company.trim()) {
      toast({ type: "warning", title: "Informe a empresa", message: "O nome aparece no menu e nos relatórios." });
      return;
    }
    updateSettings({ company: company.company.trim(), analyst: company.analyst.trim() });
    toast({ type: "success", title: "Empresa atualizada" });
  };

  const saveTax = () => {
    if (!(Number(tax.exchange) > 0)) {
      toast({ type: "warning", title: "Câmbio inválido", message: "O câmbio precisa ser maior que zero." });
      return;
    }
    if (Number(tax.icms) < 0 || Number(tax.icms) > 35 || Number(tax.afrmm) < 0 || Number(tax.afrmm) > 20) {
      toast({ type: "warning", title: "Alíquota fora da faixa", message: "Revise ICMS (0–35%) e AFRMM (0–20%)." });
      return;
    }
    updateSettings({
      uf: tax.uf,
      icms: Number(tax.icms),
      currency: tax.currency,
      exchange: Number(tax.exchange),
      afrmm: Number(tax.afrmm),
    });
    toast({ type: "success", title: "Padrões tributários salvos", message: "Novos produtos e simulações usam estes valores." });
  };

  const handleUf = (uf) => {
    const found = UFS.find((item) => item.uf === uf);
    setTax((prev) => ({ ...prev, uf, icms: found?.icms ?? prev.icms }));
  };

  const handleCurrency = (code) => {
    const found = CURRENCIES.find((item) => item.code === code);
    setTax((prev) => ({ ...prev, currency: code, exchange: found?.rate ?? prev.exchange }));
  };

  const testOne = async (item) => {
    setHealth((prev) => ({ ...prev, [item.id]: { state: "loading" } }));
    const result = await item.run();
    setHealth((prev) => ({ ...prev, [item.id]: result.ok ? { state: "ok", latency: result.latency } : { state: "error", reason: result.reason } }));
    return result;
  };

  const testAll = async () => {
    await Promise.all(INTEGRATIONS.map((item) => testOne(item)));
    toast({ type: "info", title: "Testes concluídos", message: "O resultado de cada integração está na lista." });
  };

  const exportBackup = () => {
    downloadFile(
      `tradeguard-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), settings, products }, null, 2),
      "application/json",
    );
    toast({ type: "success", title: "Backup exportado", message: `${products.length} produto(s) e configurações.` });
  };

  const exportProducts = () => {
    downloadFile(
      `tradeguard-produtos-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(products, [
        { label: "Produto", value: (row) => row.name },
        { label: "GTIN", value: (row) => row.gtin },
        { label: "NCM", value: (row) => row.ncm },
        { label: "Descrição da NCM", value: (row) => row.ncmDescription },
        { label: "Origem", value: (row) => row.origin },
        { label: "Quantidade", value: (row) => row.quantity },
        { label: "Valor unitário", value: (row) => row.unitValue },
        { label: "Moeda", value: (row) => row.currency },
        { label: "Câmbio", value: (row) => row.exchange },
        { label: "II (%)", value: (row) => row.rates?.ii },
        { label: "IPI (%)", value: (row) => row.rates?.ipi },
      ]),
      "text/csv;charset=utf-8",
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow="Sistema"
        title="Configurações"
        subtitle="Parâmetros padrão da operação, integrações oficiais e gestão dos dados da sua conta."
        actions={
          <Button variant="secondary" icon={Wifi} onClick={testAll}>
            Testar conexões
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <SectionCard icon={Building2} title="Empresa" subtitle="Aparece no menu lateral e nos relatórios exportados." tone="blue">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Nome da empresa">
                <Input value={company.company} onChange={(e) => setCompany((prev) => ({ ...prev, company: e.target.value }))} />
              </Field>
              <Field label="Responsável">
                <Input value={company.analyst} onChange={(e) => setCompany((prev) => ({ ...prev, analyst: e.target.value }))} />
              </Field>
            </div>
            <div className="mt-3 flex justify-end">
              <Button size="sm" icon={Save} onClick={saveCompany}>
                Salvar empresa
              </Button>
            </div>
          </SectionCard>

          <SectionCard
            icon={Landmark}
            title="Padrões tributários"
            subtitle="Aplicados a novos cadastros e ao simulador. Produtos existentes mantêm suas alíquotas."
            tone="amber"
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label="UF de destino" hint="ICMS interestadual de referência">
                <Select value={tax.uf} onChange={(e) => handleUf(e.target.value)}>
                  {UFS.map((uf) => (
                    <option key={uf.uf} value={uf.uf}>
                      {uf.uf} — {uf.nome}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="ICMS (%)">
                <Input type="number" min="0" max="35" step="0.1" value={tax.icms} onChange={(e) => setTax((prev) => ({ ...prev, icms: Number(e.target.value) }))} />
              </Field>
              <Field label="Moeda padrão">
                <Select value={tax.currency} onChange={(e) => handleCurrency(e.target.value)}>
                  {CURRENCIES.map((currency) => (
                    <option key={currency.code} value={currency.code}>
                      {currency.code}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Câmbio (R$)" hint="Confira na operação">
                <Input type="number" min="0" step="0.01" value={tax.exchange} onChange={(e) => setTax((prev) => ({ ...prev, exchange: Number(e.target.value) }))} />
              </Field>
              <Field label="AFRMM longo curso (%)" hint="Aplicado só ao modal aquaviário">
                <Input type="number" min="0" max="20" step="0.1" value={tax.afrmm} onChange={(e) => setTax((prev) => ({ ...prev, afrmm: Number(e.target.value) }))} />
              </Field>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <p className="text-[10px] text-slate-400">
                Siscomex é calculado por declaração/adição no simulador. Câmbio, ICMS e tratamento fiscal devem ser conferidos para cada operação.
              </p>
              <Button size="sm" icon={Save} onClick={saveTax}>
                Salvar padrões
              </Button>
            </div>
          </SectionCard>

          <SectionCard
            icon={Database}
            title="Dados da conta"
            subtitle="Produtos e análises ficam salvos no banco PostgreSQL da sua conta. Os parâmetros padrão desta página continuam neste navegador."
            tone="violet"
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9.5px] text-slate-400">
                  {formatNumber(products.length)} produto(s) · mercadorias estimadas {formatBRL(totalValue)}
                </span>
                <span className="text-[9.5px] text-slate-400">Última atualização: {lastUpdate ? formatDateTime(lastUpdate) : "—"}</span>
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="secondary" icon={FileJson} onClick={exportBackup}>
                Exportar backup JSON
              </Button>
              <Button variant="secondary" icon={Download} onClick={exportProducts} disabled={!products.length}>
                Exportar produtos CSV
              </Button>
              <Button
                variant="secondary"
                icon={RotateCcw}
                onClick={() => setConfirm("reset")}
                className="justify-start text-slate-600"
              >
                Restaurar dados de exemplo
              </Button>
              <Button
                variant="secondary"
                icon={Trash2}
                onClick={() => setConfirm("clear")}
                className="justify-start text-rose-600 hover:bg-rose-50 hover:ring-rose-200"
              >
                Limpar todos os produtos
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="slate">PostgreSQL · produto / análise</Badge>
              <Badge tone="slate">tg.settings.v1</Badge>
              <Badge tone="emerald">paper · local</Badge>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard
            icon={Database}
            title="Base NCM oficial"
            subtitle={catalogMeta?.fonte ?? "Snapshot do Portal Único Siscomex"}
            tone="emerald"
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9.5px] text-slate-400">
                  {syncStatus.state === "error" ? "Última sincronização falhou — snapshot preservado." : "Sincroniza via proxy local ou BrasilAPI."}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={RefreshCw}
                  onClick={() => syncNow()}
                  loading={syncStatus.state === "loading"}
                  className={syncStatus.state === "loading" ? "[&>svg]:animate-spin" : ""}
                >
                  Sincronizar agora
                </Button>
              </div>
            }
          >
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "NCMs 8 dígitos", value: catalogStats ? formatNumber(catalogStats.leaves) : "—" },
                { label: "Com II e IPI", value: catalogStats ? `${Math.round((catalogStats.withRates / catalogStats.leaves) * 100)}%` : "—" },
                { label: "Exceções", value: catalogStats ? formatNumber(catalogStats.excecoes) : "—" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-50 p-2.5">
                  <p className="tnum text-[15px] font-semibold text-slate-900">{item.value}</p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-wide text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[10.5px]">
              {[
                ["Ato", catalogMeta?.ato],
                ["Vigência", catalogMeta?.vigencia],
                ["TEC", catalogMeta?.tecFonte],
                ["TIPI", catalogMeta?.ipiFonte],
                ["Gerado em", catalogMeta?.geradoEm ? formatDateTime(catalogMeta.geradoEm) : null],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4">
                  <span className="shrink-0 text-slate-400">{label}</span>
                  <span className="text-right font-medium text-slate-600">{value ?? "—"}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone={syncStatus.state === "ok" ? "emerald" : "slate"} dot>
                {syncStatus.state === "ok" ? "sincronizada ao vivo" : "snapshot embutido"}
              </Badge>
              {catalogReady ? <Badge tone="blue">carregada</Badge> : <Badge tone="amber">carregando</Badge>}
              {syncStatus.count ? <Badge tone="slate">{formatNumber(syncStatus.count)} nós</Badge> : null}
            </div>
          </SectionCard>

          <SectionCard icon={Wifi} title="Integrações" subtitle="Testes reais de disponibilidade a partir deste navegador." tone="cyan">
            <div className="divide-y divide-slate-100">
              {INTEGRATIONS.map((item) => (
                <HealthRow key={item.id} item={item} status={health[item.id]} onTest={testOne} />
              ))}
            </div>
            <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[9.5px] leading-relaxed text-slate-400">
              O Siscomex exige o proxy do Vite em desenvolvimento/preview. Em produção estática, o app cai no snapshot e na
              BrasilAPI.
            </div>
          </SectionCard>

          <SectionCard icon={ShieldCheck} title="Sobre o TradeGuard" subtitle="Fontes oficiais e limites da estimativa." tone="blue">
            <p className="text-[10.5px] leading-relaxed text-slate-500">
              A tabela NCM informa descrição e alíquotas, mas não valida a classificação do produto. O simulador calcula a taxa Siscomex por declaração/adição e aplica AFRMM conforme o modal informado. Câmbio, ICMS, exceções e custos dependem da operação. O resultado não substitui despachante, parecer fiscal ou a legislação vigente.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-1.5">
              {[
                { label: "Siscomex · Classif", url: "https://portalunico.siscomex.gov.br/classif/" },
                { label: "MDIC · TEC consolidada", url: "https://www.gov.br/mdic/pt-br/assuntos/camaras-de-comercio-exterior" },
                { label: "Receita Federal · TIPI", url: "https://www.gov.br/receitafederal/pt-br" },
                { label: "GS1 Brasil", url: "https://www.gs1br.org/" },
                { label: "Open Food Facts", url: "https://world.openfoodfacts.org/" },
              ].map((source) => (
                <a
                  key={source.label}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-between rounded-lg px-2 py-1.5 text-[10.5px] font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {source.label} <ExternalLink className="size-3 text-slate-300" />
                </a>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm === "clear" ? "Limpar todos os produtos" : "Restaurar dados de exemplo"}
        subtitle={confirm === "clear" ? "Ação irreversível: remove os produtos da sua conta." : "Os produtos atuais serão substituídos pelos seis exemplos."}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant={confirm === "clear" ? "danger" : "primary"}
              icon={confirm === "clear" ? Trash2 : RotateCcw}
              onClick={() => {
                if (confirm === "clear") clearAll();
                else resetDemo();
                setConfirm(null);
              }}
            >
              {confirm === "clear" ? "Limpar produtos" : "Restaurar exemplos"}
            </Button>
          </div>
        }
      >
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          {confirm === "clear"
            ? "Todos os produtos cadastrados serão removidos. As configurações da empresa e os padrões tributários serão mantidos."
            : "Isso substitui a carteira atual por seis produtos de demonstração com valores e alíquotas reais de referência."}
        </p>
      </Modal>
    </div>
  );
}
