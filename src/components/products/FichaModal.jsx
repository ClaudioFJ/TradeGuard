// Janela "Ficha para cadastro": mostra a ficha montada a partir da última
// análise, com cópia campo a campo ou da ficha inteira.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, ClipboardCopy, RefreshCw } from "lucide-react";
import { Badge, Button, CopyButton, Modal, Spinner, Toggle } from "../ui.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { produtosApi } from "../../services/api.js";
import { buildFicha, copyText, fichaToText } from "../../lib/ficha.js";
import { cn } from "../../lib/utils.js";
import { ExternalSources, STATUS_INFO } from "./ProductHistory.jsx";

function StatusBadge({ status }) {
  const info = STATUS_INFO[status] ?? { tone: "slate", label: status };
  return (
    <Badge tone={info.tone} dot className="text-[10px]">
      {info.label}
    </Badge>
  );
}

export function FichaModal({ product, open, onClose }) {
  const { toast } = useApp();
  const [analises, setAnalises] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [incluirTributos, setIncluirTributos] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !product?.id) return;
    let active = true;
    setAnalises(null);
    setError(null);
    produtosApi
      .historico(product.id)
      .then((data) => active && setAnalises(data))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [open, product?.id, product?.updatedAt, reload]);

  const ficha = useMemo(() => (analises && product ? buildFicha(product, analises) : null), [analises, product]);
  const texto = useMemo(() => (ficha ? fichaToText(ficha, { incluirTributos }) : ""), [ficha, incluirTributos]);

  const copiarTudo = async () => {
    const ok = await copyText(texto);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      toast({
        type: ficha.pronta ? "success" : "info",
        title: "Ficha copiada",
        message: ficha.pronta
          ? "Cole no cadastro do seu sistema."
          : `Copiada com ${ficha.bloqueantes} item(ns) marcado(s) para conferir.`,
      });
    } else {
      toast({ type: "error", title: "Não foi possível copiar", message: "Selecione o texto da prévia e copie manualmente." });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ficha para cadastro"
      subtitle={product?.name}
      size="md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-[10.5px] leading-snug text-slate-400 md:block">A NCM é uma sugestão, não decisão fiscal.</p>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              Fechar
            </Button>
            <Button icon={copied ? Check : ClipboardCopy} onClick={copiarTudo} disabled={!ficha} className="whitespace-nowrap">
              {copied ? "Copiada" : ficha && !ficha.pronta ? "Copiar com pendências" : "Copiar ficha"}
            </Button>
          </div>
        </div>
      }
    >
      {error ? (
        <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2.5 text-[11.5px] text-rose-700 ring-1 ring-inset ring-rose-100">
          <span>Não foi possível montar a ficha: {error}</span>
          <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex items-center gap-1 font-medium">
            <RefreshCw className="size-3" /> Tentar de novo
          </button>
        </div>
      ) : !ficha ? (
        <div className="flex items-center gap-2 py-6 text-[12px] text-slate-400">
          <Spinner className="size-4" /> Montando a ficha…
        </div>
      ) : (
        <div className="space-y-5">
          {/* Situação geral */}
          {ficha.pronta ? (
            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3 ring-1 ring-inset ring-emerald-100">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              <div>
                <p className="text-[12.5px] font-semibold text-emerald-900">Pronta para cadastrar</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-800/80">
                  Nenhum campo marcado para revisar ou divergente.
                  {ficha.pendencias.length ? " Há campos não encontrados; eles saem em branco." : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-100">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <div>
                <p className="text-[12.5px] font-semibold text-amber-900">
                  {ficha.bloqueantes} item(ns) para conferir antes de cadastrar
                </p>
                <ul className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-amber-800/90">
                  {ficha.pendencias
                    .filter((p) => p.status === "REVISAR" || p.status === "DIVERGENTE")
                    .map((p) => (
                      <li key={p.origem}>
                        <strong className="font-semibold">{p.origem}:</strong> {p.mensagem}
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          )}

          {/* Campos, um a um */}
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Campos · copie um a um ou a ficha inteira
            </p>
            <ul className="divide-y divide-slate-100 rounded-xl px-3 ring-1 ring-inset ring-slate-200/60">
              {ficha.campos.map((campo) => (
                <li key={campo.key} className="flex items-start gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">{campo.label}</p>
                    <p
                      className={cn(
                        "mt-0.5 break-words text-[12px] font-medium",
                        campo.valor ? "text-slate-700" : "italic text-slate-400",
                        (campo.key === "ncm" || campo.key === "ean") && campo.valor ? "font-mono text-[11.5px]" : null,
                      )}
                    >
                      {campo.valor ?? "Em branco"}
                    </p>
                    {campo.complemento ? <p className="mt-0.5 text-[10.5px] text-slate-500">{campo.complemento}</p> : null}
                    <ExternalSources campo={campo.key} externas={campo.externas} />
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <StatusBadge status={campo.status} />
                    {campo.valor ? <CopyButton value={campo.valor} label="Copiar" /> : <span className="w-[58px]" />}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <Toggle
            checked={incluirTributos}
            onChange={setIncluirTributos}
            label="Incluir tributos de referência"
            hint="Alíquotas de II, IPI, PIS, COFINS e ICMS com a fonte de cada uma."
          />

          {/* Prévia do texto */}
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Prévia do texto copiado</p>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono text-[10.5px] leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200/60 scrollbar-slim">
              {texto}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
}
