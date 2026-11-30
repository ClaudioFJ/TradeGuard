import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AppProvider, useApp } from "./context/AppContext.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { CheckingScreen, LoginPage, OfflineScreen } from "./pages/LoginPage.jsx";
import { useHashRoute } from "./hooks/index.js";
import { Sidebar, PAGE_META } from "./components/layout/Sidebar.jsx";
import { Topbar } from "./components/layout/Topbar.jsx";
import { CommandPalette } from "./components/layout/CommandPalette.jsx";
import { ProductForm } from "./components/products/ProductForm.jsx";
import { Toasts } from "./components/ui.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { GuidePage } from "./pages/GuidePage.jsx";
import { NcmPage } from "./pages/NcmPage.jsx";
import { NovaAnalisePage } from "./pages/NovaAnalisePage.jsx";
import { Gs1Page } from "./pages/Gs1Page.jsx";
import { ProductsPage } from "./pages/ProductsPage.jsx";
import { CalculatorPage } from "./pages/CalculatorPage.jsx";
import { CompliancePage } from "./pages/CompliancePage.jsx";
import { SettingsPage } from "./pages/SettingsPage.jsx";

function Shell() {
  const { toasts, dismissToast, settings } = useApp();
  const route = useHashRoute();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const meta = PAGE_META[route.path] ?? PAGE_META.dashboard;
    document.title = `${meta.title} · TradeGuard`;
  }, [route.path]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [route.path]);

  let page;
  if (route.path === "guia") page = <GuidePage navigate={route.navigate} />;
  else if (route.path === "analise") page = <NovaAnalisePage navigate={route.navigate} />;
  else if (route.path === "ncm") page = <NcmPage navigate={route.navigate} param={route.param} />;
  else if (route.path === "gs1") page = <Gs1Page navigate={route.navigate} />;
  else if (route.path === "produtos") page = <ProductsPage navigate={route.navigate} param={route.param} />;
  else if (route.path === "simulador") page = <CalculatorPage navigate={route.navigate} param={route.param} />;
  else if (route.path === "conformidade") page = <CompliancePage navigate={route.navigate} />;
  else if (route.path === "config") page = <SettingsPage />;
  else page = <Dashboard navigate={route.navigate} />;

  return (
    <div className="min-h-screen">
      <Sidebar
        route={route}
        navigate={route.navigate}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="lg:pl-[262px]">
        <Topbar
          route={route}
          navigate={route.navigate}
          onOpenSearch={() => setPaletteOpen(true)}
          onOpenMenu={() => setMobileOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1480px] px-4 pb-8 pt-6 sm:px-6 lg:px-8">{page}</main>

        <footer className="mx-auto flex w-full max-w-[1480px] flex-col items-center justify-between gap-2 border-t border-slate-200/70 px-6 py-4 text-[10px] text-slate-400 sm:flex-row lg:px-10">
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-brand-500" />
            TradeGuard · {settings.company || "Minha importadora"}
          </p>
          <p className="text-center sm:text-right">
            NCM e alíquotas oficiais · PIS/COFINS/ICMS/AFRMM/Siscomex estimados · não substitui despachante ou parecer fiscal.
          </p>
        </footer>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} navigate={route.navigate} />
      <ProductForm />
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function Gate() {
  const { status, usuario } = useAuth();
  if (status === "checking") return <CheckingScreen />;
  if (status === "offline") return <OfflineScreen />;
  if (status !== "authenticated") return <LoginPage />;
  return (
    <AppProvider key={usuario.id}>
      <Shell />
    </AppProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
