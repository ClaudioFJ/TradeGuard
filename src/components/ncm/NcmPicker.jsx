import { useEffect, useRef, useState } from "react";
import { BookOpenCheck, Loader2, Search, X } from "lucide-react";
import { cn } from "../../lib/utils.js";
import { POPULAR_NCMS } from "../../lib/constants.js";
import { resolveMany, searchNcm } from "../../services/siscomex.js";
import { useDebouncedValue } from "../../hooks/index.js";
import { RateChip } from "./rates.jsx";

/**
 * Seletor de NCM com busca por código/descrição, navegação por teclado
 * e resultados com alíquotas oficiais da TEC/TIPI.
 */
export function NcmPicker({
  value,
  onSelect,
  placeholder = "Busque por código ou descrição (ex.: 8517.13.00, smartphone)",
  disabled = false,
  autoFocus = false,
  chapter = null,
  inputClassName,
  className,
  id,
}) {
  const [query, setQuery] = useState(value ?? "");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const debounced = useDebouncedValue(query, 220);

  useEffect(() => {
    if (!open) {
      setQuery(value ?? "");
    }
  }, [value, open]);

  useEffect(() => {
    if (!open) return undefined;
    let mounted = true;
    setLoading(true);

    const run = async () => {
      try {
        if (!debounced.trim()) {
          const popular = await resolveMany(POPULAR_NCMS.slice(0, 6));
          if (mounted) {
            setResults(popular.map((entry) => ({ ...entry, tributos: entry.tributos })));
            setActive(0);
          }
        } else {
          const found = await searchNcm(debounced, { limit: 9, chapter });
          if (mounted) {
            setResults(found);
            setActive(0);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    run();
    return () => {
      mounted = false;
    };
  }, [debounced, open, chapter]);

  useEffect(() => {
    const onClick = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const select = (item) => {
    onSelect?.(item);
    setQuery(item.code);
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((v) => (results.length ? (v + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((v) => (results.length ? (v - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter" && open && results[active]) {
      event.preventDefault();
      select(results[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className={cn("relative", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          id={id}
          value={query}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          className={cn(
            "h-11 w-full rounded-xl bg-white pl-9 pr-9 text-sm text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400",
            open && "ring-2 ring-brand-500",
            inputClassName,
          )}
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {loading ? <Loader2 className="size-4 animate-spin text-slate-400" /> : null}
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setOpen(true);
                inputRef.current?.focus();
              }}
              className="rounded-md p-1 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500"
              aria-label="Limpar busca"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {open ? (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-full min-w-[300px] overflow-hidden rounded-xl bg-white shadow-pop ring-1 ring-slate-900/10 animate-fade-up">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
            <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              {debounced.trim() ? `${results.length} resultado${results.length === 1 ? "" : "s"}` : "NCMs populares"}
            </span>
            <span className="text-[10px] text-slate-400">TEC · TIPI 2026</span>
          </div>
          <div className="max-h-[320px] overflow-y-auto p-1.5 scrollbar-slim">
            {results.length === 0 && !loading ? (
              <div className="flex flex-col items-center px-4 py-8 text-center">
                <BookOpenCheck className="mb-2 size-5 text-slate-300" />
                <p className="text-xs font-medium text-slate-600">Nenhuma NCM encontrada</p>
                <p className="mt-1 text-[11px] text-slate-400">Tente um código com 4 a 8 dígitos ou outro termo.</p>
              </div>
            ) : (
              results.map((item, index) => (
                <button
                  type="button"
                  key={item.code}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => select(item)}
                  className={cn(
                    "flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left transition",
                    index === active ? "bg-slate-100" : "hover:bg-slate-50",
                  )}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="font-mono text-[11.5px] font-semibold tracking-tight text-slate-800">{item.code}</span>
                    <span className="flex items-center gap-1">
                      <RateChip label="II" value={item.tributos?.ii ?? 0} />
                      <RateChip label="IPI" value={item.tributos?.ipi ?? 0} />
                    </span>
                  </span>
                  <span className="line-clamp-2 text-[11.5px] leading-snug text-slate-500">{item.description}</span>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[10px] text-slate-400">
            ↑ ↓ navegar · Enter selecionar · Esc fechar
          </div>
        </div>
      ) : null}
    </div>
  );
}
