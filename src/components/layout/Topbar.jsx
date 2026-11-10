import { Bell, ChevronRight, Database, LogOut, Menu, Search } from "lucide-react";
import { cn, initials } from "../../lib/utils.js";
import { useApp } from "../../context/AppContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { PAGE_META } from "./Sidebar.jsx";

export function Topbar({ route, navigate, onOpenSearch, onOpenMenu }) {
  const { alerts, settings, catalogMeta, syncStatus } = useApp();
  const { usuario, sair } = useAuth();
  const meta = PAGE_META[route.path] ?? PAGE_META.dashboard;
  const critical = alerts.filter((a) => a.severity === "fail").length;
  const attention = alerts.length;
  const live = syncStatus.state === "ok";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-canvas/85 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          onClick={onOpenMenu}
          className="inline-flex size-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white hover:text-slate-900 lg:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </button>

        <div className="hidden min-w-0 items-center gap-2 text-[13px] sm:flex">
          <span className="text-slate-400">{meta.section}</span>
          <ChevronRight className="size-3.5 text-slate-300" />
          <span className="truncate font-medium text-slate-700">{meta.title}</span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onOpenSearch}
            className="group hidden h-9 w-[clamp(220px,28vw,360px)] items-center gap-2 rounded-xl bg-white px-3 text-left ring-1 ring-slate-200 transition hover:ring-slate-300 md:flex"
          >
            <Search className="size-4 text-slate-400 transition group-hover:text-slate-500" />
            <span className="flex-1 truncate text-[12.5px] text-slate-400">Buscar NCM, produto ou GTIN…</span>
            <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-500">Ctrl K</kbd>
          </button>

          <button
            onClick={onOpenSearch}
            className="inline-flex size-9 items-center justify-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-200 transition hover:text-slate-900 md:hidden"
            aria-label="Buscar"
          >
            <Search className="size-4" />
          </button>

          <div className="hidden items-center gap-2 rounded-full bg-white px-2.5 py-1.5 ring-1 ring-slate-200 xl:flex">
            <span className="relative flex size-1.5">
              <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", live ? "bg-brand-400" : "bg-amber-400")} />
              <span className={cn("relative inline-flex size-1.5 rounded-full", live ? "bg-brand-500" : "bg-amber-500")} />
            </span>
            <Database className="size-3 text-slate-400" />
            <span className="text-[11px] font-medium text-slate-600">{live ? "Base sincronizada" : "Snapshot oficial"}</span>
            {catalogMeta?.vigencia ? (
              <span className="border-l border-slate-200 pl-2 text-[10.5px] text-slate-400">{catalogMeta.vigencia.replace("Vigente em ", "")}</span>
            ) : null}
          </div>

          <button
            onClick={() => navigate("conformidade")}
            className="relative inline-flex size-9 items-center justify-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-200 transition hover:text-slate-900"
            aria-label={`${attention} alertas de conformidade`}
            title="Alertas de conformidade"
          >
            <Bell className="size-4" />
            {attention > 0 ? (
              <span
                className={cn(
                  "absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full px-1 py-px text-[9px] font-semibold text-white ring-2 ring-canvas",
                  critical > 0 ? "bg-rose-500" : "bg-amber-500",
                )}
              >
                {attention > 9 ? "9+" : attention}
              </span>
            ) : null}
          </button>

          <button
            onClick={() => navigate("config")}
            className="ml-0.5 flex items-center gap-2 rounded-xl py-1 pl-1 pr-1 transition hover:bg-white sm:pr-2"
            aria-label="Abrir configurações"
            title={usuario?.email}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-ink-800 to-ink-950 text-[11px] font-semibold text-white ring-2 ring-white">
              {initials(usuario?.nome || settings.company || "TG")}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-[130px] truncate text-[11.5px] font-medium leading-tight text-slate-700">
                {usuario?.nome ?? "Usuário"}
              </span>
              <span className="block max-w-[130px] truncate text-[10px] leading-tight text-slate-400">
                {settings.company || "Minha importadora"}
              </span>
            </span>
          </button>

          <button
            onClick={() => sair()}
            className="inline-flex size-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white hover:text-rose-600"
            aria-label="Sair da conta"
            title="Sair"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
