// "Nova análise" — fluxo principal do MVP Ficha Certa (Atividades #5 e #8).
// Informar (RF-01) → Perguntas (RF-02) → Resultado (RF-03 a RF-07, RF-15) → Salvar (RF-09).
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  HelpCircle,
  Info,
  Link2,
  ListChecks,
  RotateCcw,
  Save,
  Sparkles,
  Type,
} from "lucide-react";
import { Badge, Button, Card, Input, PageHeader, Spinner, Textarea } from "../components/ui.jsx";
import { STATUS_INFO } from "../components/products/ProductHistory.jsx";
import { useApp } from "../context/AppContext.jsx";
import { ensureCatalog } from "../services/siscomex.js";
import { lookupGtin } from "../services/gs1.js";
import { linkApi } from "../services/api.js";
import {
  NAO_SEI,
  extrairGtin,
  iniciarAnalise,
  isUrl,
  montarResultado,
  responder,
  resultadoParaProduto,
} from "../lib/analise.js";
import { cn } from "../lib/utils.js";

const EXEMPLOS = ["Fone de ouvido bluetooth", "Shampoo hidratante 400 ml", "Panela de pressão 4,5 L", "Café torrado e moído 500 g"];

const ETAPAS = [
  { id: "entrada", rotulo: "Informar" },
  { id: "perguntas", rotulo: "Perguntas" },
  { id: "resultado", rotulo: "Resultado" },
];

const comTempoLimite = (promessa, ms) => Promise.race([promessa, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);

function StatusBadge({ status }) {
  const info = STATUS_INFO[status] ?? { tone: "slate", label: status };
  return (
    <Badge tone={info.tone} dot className="shrink-0 text-[10px]">
      {info.label}
    </Badge>
  );
}

function Etapas({ atual }) {
  const indice = ETAPAS.findIndex((e) => e.id === atual);
  return (
    <ol className="mb-5 flex items-center gap-2 text-[11.5px]" aria-label="Etapas da análise">
      {ETAPAS.map((etapa, i) => (
        <li key={etapa.id} className="flex items-center gap-2">
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-full text-[10px] font-semibold",
              i < indice ? "bg-brand-600 text-white" : i === indice ? "bg-ink-950 text-white" : "bg-slate-200 text-slate-500",
            )}
          >
            {i < indice ? <CheckCircle2 className="size-3.5" /> : i + 1}
          </span>
          <span className={cn("font-medium", i === indice ? "text-slate-900" : "text-slate-400")}>{etapa.rotulo}</span>
          {i < ETAPAS.length - 1 ? <ChevronRight className="size-3.5 text-slate-300" /> : null}
        </li>
      ))}
    </ol>
  );
}

/** Legenda dos estados em linguagem simples (RF-15). */
function LegendaEstados() {
  const itens = [
    ["PRONTO", "pode usar no cadastro."],
    ["REVISAR", "confira antes de usar."],
    ["NAO_ENCONTRADO", "não achamos nas fontes; não quer dizer que não se aplica."],
    ["DIVERGENTE", "as fontes discordam; resolva antes de usar."],
  ];
  return (
    <ul className="space-y-1.5">
      {itens.map(([status, texto]) => (
        <li key={status} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
          <StatusBadge status={status} />
          <span className="pt-0.5">{texto}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Etapa 1 — Informar
// ---------------------------------------------------------------------------

function EtapaEntrada({ texto, setTexto, onAnalisar, carregando, erro }) {
  const ehLink = isUrl(texto);
  return (
    <Card className="p-5 sm:p-6">
      <label htmlFor="entrada-produto" className="text-[15px] font-semibold tracking-tight text-slate-900">
        Qual é o produto?
      </label>
      <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
        Digite o nome, descreva com suas palavras ou cole o link da página do produto. Se tiver o código de barras, pode incluir.
      </p>
      <Textarea
        id="entrada-produto"
        rows={3}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && texto.trim() && !carregando) {
            e.preventDefault();
            onAnalisar();
          }
        }}
        placeholder="Ex.: Leite condensado Moça 395 g  ·  https://loja.com/produto  ·  7891000100103"
        className="mt-3 text-[14px]"
        autoFocus
      />
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-400">
        {texto.trim() ? (
          <Badge tone={ehLink ? "blue" : "slate"} icon={ehLink ? Link2 : Type} className="text-[10px]">
            {ehLink ? "Link: vamos ler a página do produto" : extrairGtin(texto) ? "Nome com código de barras" : "Nome ou descrição"}
          </Badge>
        ) : (
          <>
            <span>Exemplos:</span>
            {EXEMPLOS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setTexto(ex)}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-medium text-slate-600 transition hover:bg-slate-200"
              >
                {ex}
              </button>
            ))}
          </>
        )}
      </div>

      {erro ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-900 ring-1 ring-inset ring-amber-100">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <span>{erro}</span>
        </div>
      ) : null}

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="hidden text-[10.5px] text-slate-400 sm:block">Até 3 perguntas rápidas, só se forem necessárias.</p>
        <Button icon={carregando ? null : Sparkles} loading={carregando} onClick={onAnalisar} disabled={!texto.trim()}>
          {carregando ? "Analisando…" : "Analisar"}
        </Button>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Etapa 2 — Perguntas
// ---------------------------------------------------------------------------

function EtapaPergunta({ estado, onResponder, onRecomecar }) {
  const p = estado.pergunta;
  const [escolha, setEscolha] = useState(null);
  const [livre, setLivre] = useState("");
  const numero = estado.perguntas.length + 1;
  const pode = p.livre ? livre.trim() || escolha === NAO_SEI : escolha;

  const confirmar = () => {
    if (!pode) return;
    if (p.livre) onResponder(escolha === NAO_SEI ? NAO_SEI : livre.trim(), livre.trim());
    else onResponder(escolha);
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <Badge tone="slate" icon={HelpCircle} className="text-[10px]">
          Pergunta {numero} de até 3
        </Badge>
        <span className="truncate text-[11px] text-slate-400">{estado.identidade.nome}</span>
      </div>
      <h2 className="mt-3 text-[16px] font-semibold tracking-tight text-slate-900">{p.texto}</h2>
      {p.ajuda ? <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{p.ajuda}</p> : null}

      <div className="mt-4 space-y-2" role="radiogroup" aria-label={p.texto}>
        {p.livre ? (
          <Input
            value={livre}
            onChange={(e) => {
              setLivre(e.target.value);
              setEscolha(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && confirmar()}
            placeholder="Ex.: capa de celular de plástico"
            autoFocus
          />
        ) : null}
        {p.opcoes.map((o) => {
          const ativo = escolha === o.valor;
          return (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => {
                setEscolha(o.valor);
                if (p.livre) setLivre("");
              }}
              className={cn(
                "flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-left ring-1 ring-inset transition",
                ativo ? "bg-brand-50 ring-brand-400" : "bg-white ring-slate-200 hover:bg-slate-50",
                o.valor === NAO_SEI && !ativo ? "bg-slate-50/60" : null,
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ring-1 ring-inset",
                  ativo ? "bg-brand-600 ring-brand-600" : "ring-slate-300",
                )}
              >
                {ativo ? <span className="size-1.5 rounded-full bg-white" /> : null}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-slate-800">{o.rotulo}</span>
                {o.detalhe ? <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{o.detalhe}</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button variant="ghost" icon={RotateCcw} onClick={onRecomecar}>
          Recomeçar
        </Button>
        <Button iconRight={ArrowRight} onClick={confirmar} disabled={!pode}>
          Continuar
        </Button>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Etapa 3 — Resultado
// ---------------------------------------------------------------------------

function EtapaResultado({ estado, resultado, ncmEscolhida, setNcmEscolhida, conferida, setConferida, onSalvar, salvando, onAjustar, onRecomecar }) {
  const r = resultado;
  const tomConfianca = { alta: "emerald", média: "amber", baixa: "rose" }[r.nivelConfianca] ?? "slate";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        {/* NCM sugerida (RF-04, RF-05) */}
        <Card className="p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Classificação fiscal sugerida</p>
          {r.ncm ? (
            <>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[22px] font-semibold tracking-tight text-slate-900">{r.ncm.codigo}</span>
                <Badge tone={r.ncm.vigente ? "emerald" : "rose"} dot>
                  {r.ncm.vigente ? "Vigente na base oficial" : "Não vigente"}
                </Badge>
                <Badge tone={tomConfianca}>Confiança {r.nivelConfianca} · {r.confianca}/100</Badge>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-700">{r.ncm.descricaoLegivel}</p>
              {r.ncm.caminho?.length ? (
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">{r.ncm.caminho.join(" › ")}</p>
              ) : null}
              <p className="mt-2 text-[10.5px] text-slate-400">
                Fonte: Portal Único Siscomex (base oficial) · {r.ncm.motivo}. É uma sugestão, não uma decisão fiscal oficial.
              </p>
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200/70">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[#0e9f6e]"
                  checked={conferida}
                  onChange={(e) => setConferida(e.target.checked)}
                />
                <span className="text-[12px] leading-relaxed text-slate-700">
                  <strong className="font-semibold">Conferi:</strong> a descrição oficial corresponde ao meu produto.
                  <span className="block text-[10.5px] text-slate-500">Sem essa confirmação, a NCM fica como “Revisar” na ficha.</span>
                </span>
              </label>
            </>
          ) : (
            <div className="mt-2 flex items-start gap-2 text-[12.5px] leading-relaxed text-slate-600">
              <Info className="mt-0.5 size-4 shrink-0 text-slate-400" />
              <span>Não sugerimos uma NCM: não reconhecemos o produto com segurança.</span>
            </div>
          )}

          {r.alternativas.length ? (
            <div className="mt-4">
              <p className="mb-1.5 text-[11px] font-medium text-slate-500">{r.ncm ? "Não é isso? Outras possibilidades:" : "Possibilidades (escolha se alguma corresponder):"}</p>
              <ul className="space-y-1">
                {r.alternativas.map((a) => (
                  <li key={a.ncm}>
                    <button
                      type="button"
                      onClick={() => {
                        setNcmEscolhida(a.ncm);
                        setConferida(false);
                      }}
                      className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-slate-600 transition hover:bg-slate-50"
                    >
                      <span className="font-mono text-slate-800">{a.ncm}</span>
                      <span className="line-clamp-1">{a.oficial}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {ncmEscolhida ? (
                <button type="button" onClick={() => setNcmEscolhida(null)} className="mt-1 px-2 text-[11px] font-medium text-brand-700">
                  Voltar para a sugestão original
                </button>
              ) : null}
            </div>
          ) : null}
        </Card>

        {/* Identidade e estados (RF-03, RF-07, RF-08) */}
        <Card className="p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Dados do produto</p>
          <ul className="mt-2 divide-y divide-slate-100">
            {r.campos.map((c) => (
              <li key={c.chave} className="flex items-start gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">{c.rotulo}</p>
                  <p className={cn("mt-0.5 break-words text-[12.5px]", c.valor ? "font-medium text-slate-800" : "italic text-slate-400")}>
                    {c.valor ?? "Não encontrado"}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">
                    {c.fonte ? <span className="text-slate-400">{c.fonte} · </span> : null}
                    {c.chave === "ncm" && conferida ? "Conferida por você (continua sendo uma sugestão)." : c.observacao}
                  </p>
                </div>
                <StatusBadge status={c.chave === "ncm" && conferida ? "PRONTO" : c.status} />
              </li>
            ))}
          </ul>
        </Card>

        {/* Informações relacionadas (RF-06) */}
        {r.relacionadas.length ? (
          <Card className="p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Informações relacionadas à NCM</p>
            <ul className="mt-2 divide-y divide-slate-100">
              {r.relacionadas.map((i) => (
                <li key={i.nome} className="flex items-start gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-slate-800">
                      {i.nome}
                      {i.valor && i.categoria === "TRIBUTO" ? <span className="tnum ml-1.5 text-slate-500">{i.valor}</span> : null}
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">
                      <span className="text-slate-400">{i.fonte} · </span>
                      {i.categoria === "EXIGENCIA" ? `${i.valor}. ${i.observacao}` : i.observacao}
                    </p>
                  </div>
                  <StatusBadge status={i.status} />
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>

      {/* Coluna lateral: orientação (RF-15), respostas e ações */}
      <div className="space-y-4">
        <Card className="p-5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            <ListChecks className="size-3.5" /> O que fazer agora
          </p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12px] leading-relaxed text-slate-600">
            {r.orientacoes.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ol>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="mb-2 text-[10.5px] font-medium text-slate-500">O que significa cada estado</p>
            <LegendaEstados />
          </div>
        </Card>

        {r.perguntas.length ? (
          <Card className="p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Suas respostas</p>
            <ul className="mt-2 space-y-2">
              {r.perguntas.map((p) => (
                <li key={p.id} className="text-[11.5px] leading-snug">
                  <span className="text-slate-500">{p.texto}</span>
                  <span className="mt-0.5 block font-medium text-slate-800">{p.rotuloResposta}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <Card className="space-y-2 p-5">
          <Button icon={Save} onClick={onSalvar} loading={salvando} className="w-full">
            Salvar e abrir a ficha
          </Button>
          <Button variant="secondary" icon={ClipboardList} onClick={onAjustar} className="w-full">
            Ajustar dados antes de salvar
          </Button>
          <Button variant="ghost" icon={RotateCcw} onClick={onRecomecar} className="w-full">
            Nova análise
          </Button>
          <p className="pt-1 text-[10.5px] leading-relaxed text-slate-400">
            Entrada original: <span className="text-slate-500">“{estado.entrada.texto}”</span>
          </p>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

export function NovaAnalisePage({ navigate }) {
  const { saveProduct, openForm } = useApp();
  const [texto, setTexto] = useState("");
  const [fase, setFase] = useState("entrada");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [base, setBase] = useState(null);
  const [estado, setEstado] = useState(null);
  const [link, setLink] = useState(null);
  const [ncmEscolhida, setNcmEscolhida] = useState(null);
  const [conferida, setConferida] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const resultado = useMemo(
    () => (base && estado && !estado.pergunta ? montarResultado(base, estado, ncmEscolhida) : null),
    [base, estado, ncmEscolhida],
  );

  const recomecar = () => {
    setFase("entrada");
    setEstado(null);
    setLink(null);
    setNcmEscolhida(null);
    setConferida(false);
    setErro(null);
  };

  const analisar = async () => {
    const entrada = texto.trim();
    if (!entrada) return;
    setCarregando(true);
    setErro(null);
    try {
      const catalogo = await ensureCatalog();
      let dadosLink = null;
      if (isUrl(entrada)) {
        try {
          dadosLink = await linkApi.ler(entrada);
        } catch (e) {
          setErro(`${e.message} Você também pode apagar o link e digitar o nome do produto.`);
          return;
        }
      }
      // Código de barras (do link ou do texto) → consulta as bases abertas GS1 (até 5 s)
      const gtin = dadosLink?.gtin || extrairGtin(entrada);
      const consulta = gtin ? await comTempoLimite(lookupGtin(gtin).catch(() => null), 5000) : null;
      const gs1 = consulta?.found ? consulta.product : null;

      const novo = iniciarAnalise(catalogo, { texto: entrada, link: dadosLink, gs1 });
      setBase(catalogo);
      setLink(dadosLink);
      setEstado(novo);
      setNcmEscolhida(null);
      setConferida(false);
      setFase(novo.pergunta ? "perguntas" : "resultado");
    } catch (e) {
      setErro(e.message || "Não foi possível analisar agora.");
    } finally {
      setCarregando(false);
    }
  };

  const onResponder = (valor, textoLivre) => {
    const novo = responder(base, estado, valor, textoLivre);
    setEstado(novo);
    if (!novo.pergunta) setFase("resultado");
  };

  /** Evidências da página do link, para o histórico registrar a fonte (RF-08). */
  const externasDoLink = () => {
    if (!link) return [];
    const obs = `Lido da página do produto (${link.fonte}).`;
    const campos = [
      ["nome", link.titulo],
      ["descricao", link.descricao],
      ["marca", link.marca],
      ["modelo", link.modelo],
      ["ean", link.gtin],
    ];
    return campos
      .filter(([, v]) => v)
      .map(([campo, valor]) => ({ fonte: "link", campo, valor: String(valor).slice(0, 500), status: "PRONTO", observacao: obs }));
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      const produto = resultadoParaProduto(estado, resultado, { ncmConferida: conferida });
      const salvo = await saveProduct(produto, { externas: externasDoLink() });
      navigate(`produtos/${salvo.id}`);
    } catch {
      /* erro já mostrado em aviso */
    } finally {
      setSalvando(false);
    }
  };

  const ajustar = () => openForm(resultadoParaProduto(estado, resultado, { ncmConferida: conferida }));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Ficha Certa"
        title="Nova análise"
        subtitle="Do produto à informação certa para cadastrar. Informe o produto e receba a classificação sugerida, os dados organizados e o que conferir."
        actions={
          fase !== "entrada" ? (
            <Button variant="secondary" icon={ArrowLeft} onClick={recomecar}>
              Recomeçar
            </Button>
          ) : null
        }
      />
      <Etapas atual={fase} />

      {fase === "entrada" ? (
        <div className="max-w-2xl">
          <EtapaEntrada texto={texto} setTexto={setTexto} onAnalisar={analisar} carregando={carregando} erro={erro} />
        </div>
      ) : null}

      {fase === "perguntas" && estado?.pergunta ? (
        <div className="max-w-2xl">
          <EtapaPergunta key={estado.pergunta.id} estado={estado} onResponder={onResponder} onRecomecar={recomecar} />
        </div>
      ) : null}

      {fase === "resultado" && resultado ? (
        <EtapaResultado
          estado={estado}
          resultado={resultado}
          ncmEscolhida={ncmEscolhida}
          setNcmEscolhida={setNcmEscolhida}
          conferida={conferida}
          setConferida={setConferida}
          onSalvar={salvar}
          salvando={salvando}
          onAjustar={ajustar}
          onRecomecar={recomecar}
        />
      ) : null}

      {fase === "resultado" && !resultado ? (
        <div className="flex items-center gap-2 text-[12px] text-slate-400">
          <Spinner className="size-4" /> Montando o resultado…
        </div>
      ) : null}
    </div>
  );
}
