import { useState } from "react";
import { ArrowRight, Lock, Mail, RefreshCw, ShieldCheck, User, WifiOff } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { Button, Field, Input, Spinner } from "../components/ui.jsx";
import { cn } from "../lib/utils.js";

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-lg shadow-brand-950/50">
        <ShieldCheck className="size-5 text-ink-950" strokeWidth={2.6} />
      </div>
      <div>
        <div className="text-[17px] font-semibold leading-none tracking-tight text-white">TradeGuard</div>
        <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-slate-500">Siscomex · NCM · GS1</div>
      </div>
    </div>
  );
}

function Shell({ children }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 px-4 py-10">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
      <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-brand-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 size-80 rounded-full bg-blue-500/[0.07] blur-3xl" />
      <div className="relative w-full max-w-[400px] animate-fade-up">{children}</div>
    </div>
  );
}

export function CheckingScreen() {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-4">
        <Brand />
        <Spinner className="size-5 text-brand-400" />
      </div>
    </Shell>
  );
}

export function OfflineScreen() {
  const { sessionMessage, tentarNovamente, sair } = useAuth();
  return (
    <Shell>
      <Brand />
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-pop">
        <WifiOff className="size-6 text-amber-500" />
        <h1 className="mt-3 text-[15px] font-semibold text-slate-900">API indisponível</h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
          {sessionMessage ?? "Não foi possível falar com o servidor."} Confira se a API (pasta <code>server/</code>) está rodando.
        </p>
        <div className="mt-5 flex gap-2">
          <Button icon={RefreshCw} onClick={tentarNovamente} className="flex-1">
            Tentar novamente
          </Button>
          <Button variant="secondary" onClick={() => sair()}>
            Sair
          </Button>
        </div>
      </div>
    </Shell>
  );
}

export function LoginPage() {
  const { entrar, registrar, sessionMessage } = useAuth();
  const [mode, setMode] = useState("entrar");
  const [form, setForm] = useState({ nome: "", email: "", senha: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "registrar";

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    if (isRegister && form.senha.length < 6) {
      setError("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    setLoading(true);
    try {
      if (isRegister) await registrar(form.nome, form.email, form.senha);
      else await entrar(form.email, form.senha);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError(null);
  };

  return (
    <Shell>
      <Brand />
      <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
        Classificação fiscal, custo de importação e conformidade dos seus produtos — salvos na sua conta.
      </p>

      <form onSubmit={submit} className="mt-6 rounded-2xl bg-white p-6 shadow-pop">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {[
            ["entrar", "Entrar"],
            ["registrar", "Criar conta"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => switchMode(key)}
              className={cn(
                "h-8 rounded-lg text-[12.5px] font-medium transition",
                mode === key ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-700",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-3.5">
          {isRegister ? (
            <Field label="Nome" htmlFor="nome">
              <Input id="nome" icon={User} value={form.nome} onChange={set("nome")} autoComplete="name" required />
            </Field>
          ) : null}
          <Field label="E-mail" htmlFor="email">
            <Input id="email" type="email" icon={Mail} value={form.email} onChange={set("email")} autoComplete="email" required />
          </Field>
          <Field label="Senha" htmlFor="senha" hint={isRegister ? "Mínimo de 6 caracteres." : null}>
            <Input
              id="senha"
              type="password"
              icon={Lock}
              value={form.senha}
              onChange={set("senha")}
              autoComplete={isRegister ? "new-password" : "current-password"}
              required
            />
          </Field>
        </div>

        {error || sessionMessage ? (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700 ring-1 ring-rose-100">
            {error ?? sessionMessage}
          </p>
        ) : null}

        <Button type="submit" loading={loading} iconRight={loading ? null : ArrowRight} className="mt-5 w-full">
          {isRegister ? "Criar conta" : "Entrar"}
        </Button>
      </form>

      <p className="mt-4 text-center text-[10.5px] text-slate-500">
        Simulação gerencial · não substitui despachante ou parecer fiscal.
      </p>
    </Shell>
  );
}
