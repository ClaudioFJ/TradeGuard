import {
  BookOpenCheck,
  Calculator,
  ChevronRight,
  Compass,
  Database,
  ExternalLink,
  LayoutDashboard,
  Package,
  ScanBarcode,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { cn, initials } from "../../lib/utils.js";
import { useApp } from "../../context/AppContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export const NAV_GROUPS = [
  {
    label: "Comece aqui",
    items: [{ path: "guia", label: "Guia do iniciante", icon: Compass }],
  },
  {
    label: "Operação",
    items: [
      { path: "dashboard", label: "Visão geral", icon: LayoutDashboard },
      { path: "analise", label: "Nova análise", icon: Sparkles },
      { path: "ncm", label: "Consulta NCM", icon: BookOpenCheck },
      { path: "gs1", label: "Classificador GS1", icon: ScanBarcode },
      { path: "produtos", label: "Produtos", icon: Package },
    ],
  },
  {
    label: "Inteligência",
    items: [
      { path: "simulador", label: "Simulador tributário", icon: Calculator },
      { path: "conformidade", label: "Conformidade", icon: ShieldCheck },
    ],
  },
  {
    label: "Sistema",
    items: [{ path: "config", label: "Configurações", icon: Settings }],
  },
];

export const PAGE_META = {
  guia: { title: "Guia do iniciante", section: "Comece aqui" },
  dashboard: { title: "Visão geral", section: "Operação" },
  analise: { title: "Nova análise", section: "Operação" },
  ncm: { title: "Consulta NCM", section: "Operação" },
  gs1: { title: "Classificador GS1", icon: ScanBarcode, section: "Operação" },
  produtos: { title: "Produtos", section: "Operação" },
  simulador: { title: "Simulador tributário", section: "Inteligência" },
  conformidade: { title: "Conformidade", section: "Inteligência" },
  config: { title: "Configurações", section: "Sistema" },
};

function SidebarContent({ route, navigate, onClose }) {
  const { catalogMeta, catalogStats, settings } = useApp();
  const { usuario } = useAuth();
  const go = (path) => {
    navigate(path);
    onClose?.();
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-ink-950 text-slate-300">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
      <div className="pointer-events-none absolute -left-24 -top-24 size-64 rounded-full bg-brand-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-1/3 size-56 rounded-full bg-blue-500/[0.07] blur-3xl" />

      <div className="relative flex h-16 items-center justify-between px-5">
        <button onClick={() => go("dashboard")} className="flex items-center gap-2.5 text-left">
          <div className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-lg shadow-brand-950/50">
            <ShieldCheck className="size-[19px] text-ink-950" strokeWidth={2.6} />
          </div>
          <div>
            <div className="text-[15px] font-semibold leading-none tracking-tight text-white">TradeGuard</div>
            <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-slate-500">Siscomex · NCM · GS1</div>
          </div>
        </button>
        {onClose ? (
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden">
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      <nav className="relative mt-2 flex-1 space-y-6 overflow-y-auto px-3 pb-4 scrollbar-slim">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = route.path === item.path;
                return (
                  <button
                    key={item.path}
                    onClick={() => go(item.path)}
                    className={cn(
                      "group relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150",
                      active
                        ? "bg-white/[0.07] text-white ring-1 ring-inset ring-white/10"
                        : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100",
                    )}
                  >
                    {active ? <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full bg-brand-400" /> : null}
                    <item.icon className={cn("size-[17px] shrink-0", active ? "text-brand-400" : "text-slate-500 group-hover:text-slate-300")} />
                    <span className="flex-1 text-left">{item.label}</span>
                    {active ? <ChevronRight className="size-3.5 text-slate-500" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="relative px-3 pb-3">
        <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/10">
          <div className="flex items-center gap-2">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-brand-400" />
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-300">Base oficial</span>
            <Database className="ml-auto size-3 text-slate-500" />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
            {catalogMeta?.vigencia ?? "Tabela NCM vigente"}
            {catalogMeta?.ato ? <span className="block truncate text-slate-500">{catalogMeta.ato}</span> : null}
          </p>
          <div className="mt-2 flex items-center justify-between border-t border-white/[0.07] pt-2 text-[10px] text-slate-500">
            <span>{catalogStats ? `${catalogStats.leaves.toLocaleString("pt-BR")} NCMs` : "Carregando…"}</span>
            <a
              href="https://portalunico.siscomex.gov.br/classif/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-brand-300 transition hover:text-brand-200"
            >
              Portal <ExternalLink className="size-2.5" />
            </a>
          </div>
        </div>

        <button
          onClick={() => go("config")}
          className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-white/[0.04]"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-800 text-[11px] font-semibold text-white ring-1 ring-white/10">
            {initials(settings.company || "TradeGuard")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium text-slate-200">{settings.company || "Minha importadora"}</p>
            <p className="truncate text-[10px] text-slate-500">{usuario?.email ?? "Conta TradeGuard"}</p>
          </div>
          <Settings className="size-3.5 text-slate-500" />
        </button>
      </div>

      <div className="relative flex items-center gap-1.5 border-t border-white/[0.06] px-5 py-2.5 text-[9.5px] text-slate-600">
        <Sparkles className="size-3 text-brand-500/70" />
        TEC 2026 · TIPI 2026 · NCM vigente
      </div>
    </div>
  );
}

export function Sidebar({ route, navigate, mobileOpen, onClose }) {
  if (mobileOpen) {
    return (
      <div className="fixed inset-0 z-50 lg:hidden">
        <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative h-full w-[278px] shadow-pop animate-slide-in">
          <SidebarContent route={route} navigate={navigate} onClose={onClose} />
        </div>
      </div>
    );
  }
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[262px] lg:block">
      <SidebarContent route={route} navigate={navigate} />
    </aside>
  );
}
