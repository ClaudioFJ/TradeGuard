import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi, getToken, setToken, setUnauthorizedHandler } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [status, setStatus] = useState(() => (getToken() ? "checking" : "anonymous"));
  const [sessionMessage, setSessionMessage] = useState(null);

  const sair = useCallback((message = null) => {
    setToken(null);
    setUsuario(null);
    setSessionMessage(message);
    setStatus("anonymous");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => sair("Sua sessão expirou. Entre novamente."));
    return () => setUnauthorizedHandler(null);
  }, [sair]);

  // Valida o token salvo ao abrir o app
  useEffect(() => {
    if (status !== "checking") return;
    let active = true;
    authApi
      .eu()
      .then(({ usuario: u }) => {
        if (!active) return;
        setUsuario(u);
        setStatus("authenticated");
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) sair();
        else {
          setSessionMessage(error.message);
          setStatus("offline");
        }
      });
    return () => {
      active = false;
    };
  }, [status, sair]);

  const finish = useCallback(({ token, usuario: u }) => {
    setToken(token);
    setUsuario(u);
    setSessionMessage(null);
    setStatus("authenticated");
  }, []);

  const entrar = useCallback(async (email, senha) => finish(await authApi.entrar(email, senha)), [finish]);
  const registrar = useCallback(async (nome, email, senha) => finish(await authApi.registrar(nome, email, senha)), [finish]);
  const tentarNovamente = useCallback(() => setStatus("checking"), []);

  const value = useMemo(
    () => ({ usuario, status, sessionMessage, entrar, registrar, sair, tentarNovamente }),
    [usuario, status, sessionMessage, entrar, registrar, sair, tentarNovamente],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
