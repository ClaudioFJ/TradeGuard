// Cliente da API do TradeGuard (server/).
// Em desenvolvimento o Vite redireciona /api para http://localhost:3001.
// Em produção, defina VITE_API_URL se a API estiver em outro domínio.

const BASE = (import.meta.env.VITE_API_URL ?? "/api").replace(/\/$/, "");
const TOKEN_KEY = "tg.token";

export const getToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* navegador sem storage — sessão só em memória */
  }
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized = null;
/** Registrado pelo AuthContext para deslogar quando o token expira. */
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function api(path, { method = "GET", body, auth = true } = {}) {
  const headers = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, "Não foi possível conectar à API. Verifique se o servidor está em execução.");
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && auth && onUnauthorized) onUnauthorized();
    const fallback = res.status >= 500 ? "Servidor indisponível no momento." : `Erro ${res.status}.`;
    throw new ApiError(res.status, data?.erro ?? fallback);
  }
  return data;
}

// --- Autenticação --------------------------------------------------------
export const authApi = {
  entrar: (email, senha) => api("/auth/entrar", { method: "POST", body: { email, senha }, auth: false }),
  registrar: (nome, email, senha) => api("/auth/registrar", { method: "POST", body: { nome, email, senha }, auth: false }),
  eu: () => api("/auth/eu"),
};

// --- Produtos ------------------------------------------------------------
export const produtosApi = {
  listar: (q = "") => api(`/produtos${q ? `?q=${encodeURIComponent(q)}` : ""}`).then((d) => d.produtos),
  obter: (id) => api(`/produtos/${id}`).then((d) => d.produto),
  historico: (id) => api(`/produtos/${id}/historico`).then((d) => d.analises),
  criar: (produto, analise) => api("/produtos", { method: "POST", body: { produto, analise } }).then((d) => d.produto),
  atualizar: (id, produto, analise) =>
    api(`/produtos/${id}`, { method: "PUT", body: { produto, analise } }).then((d) => d.produto),
  excluir: (id) => api(`/produtos/${id}`, { method: "DELETE" }),
  excluirTodos: () => api("/produtos", { method: "DELETE" }),
  importar: (itens, substituir = false) =>
    api("/produtos/importar", { method: "POST", body: { produtos: itens, substituir } }).then((d) => d.produtos),
};

// --- Leitura de link (RF-01) ---------------------------------------------
export const linkApi = {
  ler: (url) => api("/link", { method: "POST", body: { url } }).then((d) => d.produto),
};
