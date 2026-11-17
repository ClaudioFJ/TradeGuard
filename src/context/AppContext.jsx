import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SETTINGS, TRADE_AGREEMENTS, countryByIso } from "../lib/constants.js";
import { uid } from "../lib/utils.js";
import { EMPTY_PRODUCT, SEED_PRODUCTS } from "../data/seed.js";
import { ensureCatalog, getStats, getState, syncLive } from "../services/siscomex.js";
import { useLocalStorage } from "../hooks/index.js";
import { buildAlerts, evaluateProduct } from "../lib/compliance.js";
import { validateGtin } from "../lib/gs1.js";
import { produtosApi } from "../services/api.js";
import { compararFontesExternas } from "../lib/divergencia.js";
import { useAuth } from "./AuthContext.jsx";

const LEGACY_PRODUCTS_KEY = "tg.products.v1";
const LEGACY_MIGRATED_KEY = "tg.products.v1.migrated";

/** Produtos salvos pela versão antiga (somente navegador), se ainda não importados. */
function readLegacyProducts() {
  try {
    if (window.localStorage.getItem(LEGACY_MIGRATED_KEY)) return [];
    const raw = window.localStorage.getItem(LEGACY_PRODUCTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function markLegacyMigrated() {
  try {
    window.localStorage.setItem(LEGACY_MIGRATED_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

/** Remove campos de controle antes de enviar como novo produto. */
const asNewProduct = ({ id: _id, createdAt: _c, updatedAt: _u, analise: _a, ...rest }) => rest;

const AppContext = createContext(null);

const clone = (value) => JSON.parse(JSON.stringify(value));

function normalizeProduct(product, settings) {
  const transportMode = product.transportMode ?? "";
  const isWaterway = ["maritime_long_haul", "cabotage", "other_waterway"].includes(transportMode);
  const destinationUf = product.destinationUf || settings.uf;
  return {
    ...clone(EMPTY_PRODUCT),
    ...product,
    destinationUf,
    transportMode,
    siscomexDeclarations: product.siscomexDeclarations ?? 1,
    siscomexAdditions: product.siscomexAdditions ?? 1,
    rates: {
      ...EMPTY_PRODUCT.rates,
      ...(product.rates ?? {}),
      icms: product.destinationUf ? (product.rates?.icms ?? settings.icms) : settings.icms,
      siscomex: 0,
      afrmm: isWaterway ? (product.rates?.afrmm ?? settings.afrmm) : 0,
    },
  };
}

export function AppProvider({ children }) {
  const { usuario } = useAuth();
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [settings, setSettings] = useLocalStorage("tg.settings.v1", DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState([]);
  const [form, setForm] = useState({ open: false, product: null });
  const [catalogReady, setCatalogReady] = useState(false);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [catalogStats, setCatalogStats] = useState(null);
  const [syncStatus, setSyncStatus] = useState({ state: "idle", source: null, lastSync: null, count: null, error: null });
  const idleRef = useRef(null);

  const toast = useCallback((payload) => {
    const item = {
      id: uid("toast"),
      type: payload.type ?? "success",
      title: payload.title ?? "",
      message: payload.message ?? "",
    };
    setToasts((prev) => [...prev.slice(-3), item]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== item.id)), 5200);
  }, []);

  const dismissToast = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        await ensureCatalog();
        const stats = await getStats();
        if (!mounted) return;
        setCatalogReady(true);
        setCatalogStats(stats);
        setCatalogVersion((v) => v + 1);
      } catch (error) {
        if (mounted) {
          toast({ type: "error", title: "Falha ao carregar a NCM", message: error.message });
        }
      }
    };
    if (typeof requestIdleCallback === "function") {
      idleRef.current = requestIdleCallback(load, { timeout: 1800 });
    } else {
      idleRef.current = setTimeout(load, 250);
    }
    return () => {
      mounted = false;
      if (typeof cancelIdleCallback === "function" && idleRef.current) cancelIdleCallback(idleRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const duplicateGtin = useCallback(
    (gtin, exceptId = null) => {
      const clean = String(gtin ?? "").replace(/\D/g, "");
      if (!clean) return false;
      return products.some((p) => p.id !== exceptId && String(p.gtin ?? "").replace(/\D/g, "") === clean);
    },
    [products],
  );

  const openForm = useCallback(
    (payload = null) => {
      const draft = payload && payload.id ? payload : { ...EMPTY_PRODUCT, ...(payload ?? {}) };
      setForm({
        open: true,
        product: normalizeProduct(
          {
            ...draft,
            exchange: draft.exchange || settings.exchange,
            currency: draft.currency || settings.currency,
          },
          settings,
        ),
      });
    },
    [settings],
  );

  const closeForm = useCallback(() => setForm({ open: false, product: null }), []);

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [setSettings],
  );

  const syncNow = useCallback(async () => {
    setSyncStatus((prev) => ({ ...prev, state: "loading", error: null }));
    const result = await syncLive();
    if (result.ok) {
      const stats = await getStats();
      setCatalogStats(stats);
      setCatalogVersion((v) => v + 1);
      setCatalogReady(true);
      setSyncStatus({ state: "ok", source: result.source, lastSync: new Date().toISOString(), count: result.count, error: null });
      toast({
        type: "success",
        title: "Base NCM sincronizada",
        message: `${result.count.toLocaleString("pt-BR")} nós atualizados via ${result.source === "siscomex" ? "Siscomex" : "BrasilAPI"}.`,
      });
    } else {
      setSyncStatus({ state: "error", source: null, lastSync: null, count: null, error: result.reason });
      toast({ type: "warning", title: "Sincronização indisponível", message: "Mantivemos o snapshot oficial embutido. Tente novamente mais tarde." });
    }
    return result;
  }, [toast]);

  const legacy = useMemo(
    () => ({
      catalogMeta: catalogStats?.meta ?? null,
      catalogSource: getState().source,
      tributos: getState().tributos,
      excecoes: getState().excecoes,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogVersion],
  );

  const evaluate = useCallback(
    (product) => {
      const tributos = legacy.tributos?.[product.ncm] ?? null;
      const country = countryByIso(product.originIso);
      const agreement = country?.acordo ? TRADE_AGREEMENTS[country.acordo] ?? null : null;
      return evaluateProduct(product, {
        tributos,
        ncmExists: Boolean(tributos),
        duplicateGtin: duplicateGtin(product.gtin, product.id),
        catalogLoaded: catalogReady,
        excecoes: legacy.excecoes?.[product.ncm] ?? [],
        agreement,
      });
    },
    [legacy, duplicateGtin, catalogReady],
  );

  const alerts = useMemo(() => buildAlerts(products, evaluate), [products, evaluate]);

  // ---------------------------------------------------------------------------
  // Produtos — persistidos no PostgreSQL via API
  // ---------------------------------------------------------------------------

  /** Dados da análise enviados junto com o produto (classificação, confiança, alíquotas oficiais). */
  const analiseMeta = useCallback(
    (product) => {
      const tributos = legacy.tributos?.[product.ncm] ?? null;
      let confianca = null;
      try {
        confianca = evaluate(product).score;
      } catch {
        /* avaliação indisponível */
      }
      return {
        vigente: catalogReady ? Boolean(tributos) : undefined,
        descricaoOficial: product.ncmDescription,
        confianca,
        oficial: tributos ? { ii: tributos.ii, ipi: tributos.ipi } : undefined,
        gtinValido: product.gtin ? validateGtin(product.gtin).valid : undefined,
      };
    },
    [legacy, catalogReady, evaluate],
  );

  const toImportItem = useCallback(
    (product) => {
      const normalized = normalizeProduct(asNewProduct(product), settings);
      return { produto: normalized, analise: analiseMeta(normalized) };
    },
    [settings, analiseMeta],
  );

  // Carrega os produtos do usuário (e importa os do navegador, na primeira vez)
  useEffect(() => {
    if (!usuario) {
      setProducts([]);
      return;
    }
    let active = true;
    setProductsLoading(true);
    (async () => {
      try {
        let list = await produtosApi.listar();
        const legacyList = readLegacyProducts();
        if (!list.length && legacyList.length) {
          list = await produtosApi.importar(legacyList.map(toImportItem));
          markLegacyMigrated();
          if (active) {
            toast({
              type: "success",
              title: "Produtos importados",
              message: `${list.length} produto(s) deste navegador foram salvos na sua conta.`,
            });
          }
        }
        if (active) setProducts(list);
      } catch (error) {
        if (active) toast({ type: "error", title: "Não foi possível carregar os produtos", message: error.message });
      } finally {
        if (active) setProductsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // toImportItem muda quando o catálogo carrega; só recarregamos ao trocar de usuário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.id]);

  const saveProduct = useCallback(
    /**
     * @param {object} data produto
     * @param {object} [opcoes]
     * @param {Array}  [opcoes.externas] evidências de outras fontes já obtidas (ex.: página do link)
     */
    async (data, { externas: externasExtras = [] } = {}) => {
      const normalized = normalizeProduct(data, settings);
      const existing = normalized.id ? products.find((p) => p.id === normalized.id) : null;
      const meta = analiseMeta(normalized);
      try {
        // Compara com as bases abertas GS1 (null = não foi possível consultar agora)
        const gs1 = await compararFontesExternas(normalized);
        // null = GS1 indisponível agora; a API mantém a comparação anterior dessa fonte
        meta.externas = externasExtras.length ? [...(gs1 ?? []), ...externasExtras] : gs1;
        const saved = existing
          ? await produtosApi.atualizar(existing.id, normalized, meta)
          : await produtosApi.criar(asNewProduct(normalized), meta);
        setProducts((prev) => (existing ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]));
        const divergentes = (meta.externas ?? []).filter((e) => e.status === "DIVERGENTE").length;
        toast({
          type: divergentes ? "info" : "success",
          title: existing ? "Produto atualizado" : "Produto cadastrado",
          message: divergentes
            ? `${saved.name} · ${divergentes} campo(s) divergente(s) da base GS1. Veja em Fontes e histórico.`
            : `${saved.name} · NCM ${saved.ncm}`,
        });
        return saved;
      } catch (error) {
        toast({ type: "error", title: "Não foi possível salvar", message: error.message });
        throw error;
      }
    },
    [products, settings, analiseMeta, toast],
  );

  const deleteProduct = useCallback(
    async (id) => {
      const target = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      try {
        await produtosApi.excluir(id);
        toast({ type: "info", title: "Produto removido", message: target?.name ?? "Cadastro excluído." });
      } catch (error) {
        if (target) setProducts((prev) => [target, ...prev.filter((p) => p.id !== id)]);
        toast({ type: "error", title: "Não foi possível excluir", message: error.message });
      }
    },
    [products, toast],
  );

  const resetDemo = useCallback(async () => {
    try {
      const list = await produtosApi.importar(SEED_PRODUCTS.map(toImportItem), true);
      setProducts(list);
      toast({ type: "success", title: "Dados de exemplo restaurados", message: "Seis produtos de demonstração foram salvos na sua conta." });
    } catch (error) {
      toast({ type: "error", title: "Não foi possível restaurar", message: error.message });
    }
  }, [toImportItem, toast]);

  const clearAll = useCallback(async () => {
    try {
      await produtosApi.excluirTodos();
      setProducts([]);
      toast({ type: "info", title: "Base limpa", message: "Todos os produtos foram removidos da sua conta." });
    } catch (error) {
      toast({ type: "error", title: "Não foi possível limpar", message: error.message });
    }
  }, [toast]);

  const value = useMemo(
    () => ({
      products,
      productsLoading,
      settings,
      toasts,
      toast,
      dismissToast,
      form,
      openForm,
      closeForm,
      saveProduct,
      deleteProduct,
      duplicateGtin,
      updateSettings,
      resetDemo,
      clearAll,
      syncNow,
      syncStatus,
      catalogReady,
      catalogVersion,
      catalogStats,
      evaluate,
      alerts,
      ...legacy,
    }),
    [
      products,
      productsLoading,
      settings,
      toasts,
      toast,
      dismissToast,
      form,
      openForm,
      closeForm,
      saveProduct,
      deleteProduct,
      duplicateGtin,
      updateSettings,
      resetDemo,
      clearAll,
      syncNow,
      syncStatus,
      catalogReady,
      catalogVersion,
      catalogStats,
      evaluate,
      alerts,
      legacy,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp deve ser usado dentro de AppProvider");
  return ctx;
}
