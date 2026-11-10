import { useCallback, useEffect, useRef, useState } from "react";
import { searchNcm } from "../services/siscomex.js";

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw == null) return typeof initialValue === "function" ? initialValue() : initialValue;
      return JSON.parse(raw);
    } catch {
      return typeof initialValue === "function" ? initialValue() : initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* quota cheia — mantém em memória */
    }
  }, [key, value]);

  return [value, setValue];
}

export function useDebouncedValue(value, delay = 200) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useHashRoute() {
  const parse = useCallback(() => {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const [path, ...rest] = raw.split("/");
    return { path: path || "dashboard", param: rest.join("/") };
  }, []);

  const [route, setRoute] = useState(parse);

  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, [parse]);

  const navigate = useCallback((target) => {
    const clean = String(target).replace(/^#\/?/, "");
    window.location.hash = `#/${clean}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return { ...route, navigate };
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => (typeof window !== "undefined" ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const media = window.matchMedia(query);
    const handler = () => setMatches(media.matches);
    handler();
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [query]);
  return matches;
}

/**
 * Busca NCM com debounce e cancelamento lógico.
 * `enabled: false` mantém os últimos resultados sem disparar consultas.
 */
export function useNcmSearch(query, { limit = 20, chapter = null, enabled = true } = {}) {
  const debounced = useDebouncedValue(query, 220);
  const [state, setState] = useState({ results: [], loading: false, error: null });

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    setState({ results: [], loading: true, error: null });
    searchNcm(debounced, { limit, chapter })
      .then((results) => {
        if (active) setState({ results, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setState({ results: [], loading: false, error: error.message ?? "Falha na busca." });
      });
    return () => {
      active = false;
    };
  }, [debounced, limit, chapter, enabled]);

  return state;
}

export function useKeyDown(key, handler, deps = []) {
  const saved = useRef(handler);
  useEffect(() => {
    saved.current = handler;
  }, [handler]);

  useEffect(() => {
    const listener = (event) => {
      const target = event.target;
      const isTyping = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (isTyping && key !== "Escape") return;
      if (key === "Escape" || (event.key === key && !isTyping)) saved.current(event);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ...deps]);
}
