import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  Compass,
  CornerDownLeft,
  Package,
  Plus,
  ScanBarcode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Modal } from "../ui.jsx";
import { cn, normalize } from "../../lib/utils.js";
import { useApp } from "../../context/AppContext.jsx";
import { useNcmSearch } from "../../hooks/index.js";
import { NAV_GROUPS } from "./Sidebar.jsx";

const QUICK_ACTIONS = [
  { id: "guia", label: "Guia do iniciante", hint: "Do zero ao cadastro certo", icon: Compass, path: "guia" },
  { id: "new", label: "Cadastrar novo produto", hint: "Ficha completa com NCM e GTIN", icon: Plus, path: "novo" },
  { id: "ncm", label: "Consultar NCM", hint: "Tabela oficial do Siscomex", icon: BookOpenCheck, path: "ncm" },
  { id: "gs1", label: "Classificar por GS1", hint: "GTIN, Digital Link e prefixos", icon: ScanBarcode, path: "gs1" },
  { id: "sim", label: "Simulador tributário", hint: "II, IPI, PIS, COFINS e ICMS", icon: Calculator, path: "simulador" },
  { id: "conf", label: "Conformidade", hint: "Alertas e score da carteira", icon: ShieldCheck, path: "conformidade" },
  { id: "cfg", label: "Configurações", hint: "Empresa, UF e alíquotas padrão", icon: Settings, path: "config" },
];

export function CommandPalette({ open, onClose, navigate }) {
  const { products, openForm } = useApp();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const trimmed = query.trim();
  const { results: ncmResults, loading } = useNcmSearch(query, { limit: 7, enabled: open && trimmed.length >= 2 });

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [open]);

  const items = useMemo(() => {
    const out = [];
    const q = normalize(trimmed);

    if (!q) {
      for (const action of QUICK_ACTIONS) out.push({ ...action, group: "Ações rápidas", run: () => runAction(action) });
      for (const product of products.slice(0, 3)) {
        out.push({
          id: `p-${product.id}`,
          group: "Últimos produtos",
          label: product.name,
          hint: `NCM ${product.ncm} · ${product.brand || "sem marca"}`,
          icon: Package,
          run: () => go(`produtos/${product.id}`),
        });
      }
      return out;
    }

    const pageHits = NAV_GROUPS.flatMap((g) => g.items)
      .filter((item) => normalize(item.label).includes(q))
      .slice(0, 2)
      .map((item) => ({
        id: `nav-${item.path}`,
        group: "Páginas",
        label: item.label,
        hint: "Ir para a página",
        icon: item.icon,
        run: () => go(item.path),
      }));
    out.push(...pageHits);

    const productHits = products
      .filter((p) => normalize(`${p.name} ${p.brand} ${p.gtin} ${p.ncm}`).includes(q))
      .slice(0, 4)
      .map((p) => ({
        id: `p-${p.id}`,
        group: "Produtos",
        label: p.name,
        hint: `NCM ${p.ncm} · ${p.gtin || "sem GTIN"}`,
        icon: Package,
        run: () => go(`produtos/${p.id}`),
      }));
    out.push(...productHits);

    for (const item of ncmResults) {
      out.push({
        id: `ncm-${item.code}`,
        group: "NCM",
        label: `${item.code} · ${item.description}`,
        hint: item.tributos ? `II ${item.tributos.ii}% · IPI ${item.tributos.ipi}%` : "Sem alíquota carregada",
        icon: BookOpenCheck,
        run: () => go(`ncm/${item.code}`),
      });
    }

    if (!out.length && trimmed) {
      out.push({
        id: "new-query",
        group: "Sem resultados",
        label: `Cadastrar produto com “${trimmed}”`,
        hint: "Abrir a ficha de cadastro",
        icon: Plus,
        run: () => {
          const digits = trimmed.replace(/\D/g, "");
          openForm(digits.length === 13 || digits.length === 8 || digits.length === 12 || digits.length === 14 ? { gtin: digits } : { name: trimmed });
          onClose();
        },
      });
    }
    return out;
  }, [trimmed, products, ncmResults, openForm, onClose]);

  function go(path) {
    navigate(path);
    onClose();
  }

  function runAction(action) {
    if (action.path === "novo") openForm();
    else navigate(action.path);
    onClose();
  }

  useEffect(() => {
    setActive((current) => Math.min(current, Math.max(0, items.length - 1)));
  }, [items.length]);

  useEffect(() => {
    const node = listRef.current?.querySelector(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((v) => (items.length ? (v + 1) % items.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((v) => (items.length ? (v - 1 + items.length) % items.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      items[active]?.run();
    } else if (event.key === "Escape") {
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="md" bodyClassName="p-0" hideClose>
      <div className="flex items-center gap-3 border-b border-slate-100 px-4">
        <Search className="size-[18px] shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Buscar NCM, produto, GTIN ou página…"
          className="h-14 min-w-0 flex-1 bg-transparent text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
          aria-label="Busca global"
        />
        {loading ? <span className="size-3.5 animate-spin rounded-full border-2 border-slate-200 border-t-brand-500" /> : null}
        <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">ESC</kbd>
      </div>

      <div ref={listRef} className="max-h-[56vh] overflow-y-auto p-2 scrollbar-slim">
        {items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <Sparkles className="mb-3 size-5 text-slate-300" />
            <p className="text-[13px] font-medium text-slate-700">Nada encontrado</p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
              Tente o código NCM (4 a 8 dígitos), a descrição da mercadoria ou o nome de um produto cadastrado.
            </p>
          </div>
        ) : (
          items.map((item, index) => {
            const previous = items[index - 1];
            const showGroup = !previous || previous.group !== item.group;
            const isActive = index === active;
            return (
              <div key={item.id}>
                {showGroup ? (
                  <p className="px-3 pb-1 pt-3 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">{item.group}</p>
                ) : null}
                <button
                  data-index={index}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => item.run()}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
                    isActive ? "bg-slate-100/90" : "hover:bg-slate-50",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg",
                      isActive ? "bg-white text-brand-600 ring-1 ring-slate-200" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    <item.icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-slate-800">{item.label}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-400">{item.hint}</span>
                  </span>
                  {isActive ? <CornerDownLeft className="size-3.5 shrink-0 text-slate-400" /> : <ArrowRight className="size-3.5 shrink-0 text-slate-200" />}
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded bg-white px-1 py-0.5 ring-1 ring-slate-200">↑</kbd>
            <kbd className="rounded bg-white px-1 py-0.5 ring-1 ring-slate-200">↓</kbd> navegar
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">Enter</kbd> abrir
          </span>
        </div>
        <span className="hidden sm:inline">Base NCM oficial · TEC/TIPI 2026</span>
      </div>
    </Modal>
  );
}
