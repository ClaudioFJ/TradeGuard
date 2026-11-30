import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Boxes,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Compass,
  Database,
  ExternalLink,
  FileCheck2,
  FileText,
  Gauge,
  HelpCircle,
  Info,
  Landmark,
  Lightbulb,
  ListChecks,
  Lock,
  Package,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ScanBarcode,
  Search,
  ShieldCheck,
  Ship,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Badge, Button, Card, PageHeader, Progress, TONES } from "../components/ui.jsx";
import { useLocalStorage } from "../hooks/index.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useApp } from "../context/AppContext.jsx";
import { cn } from "../lib/utils.js";

// ---------------------------------------------------------------------------
// Conteúdo das trilhas
// ---------------------------------------------------------------------------

const ACCENT_TEXT = {
  emerald: "text-emerald-700",
  amber: "text-amber-700",
  rose: "text-rose-700",
  slate: "text-slate-600",
  blue: "text-blue-700",
  indigo: "text-indigo-700",
  violet: "text-violet-700",
  cyan: "text-cyan-700",
};

const accentText = (tone) => ACCENT_TEXT[tone] ?? TONES[tone]?.text ?? "text-slate-600";

const PASSOS_OPORTUNIDADE = [
  {
    id: "identidade",
    icon: Search,
    title: "Reúna a identidade do produto",
    tag: "5 min",
    description:
      "Antes de comparar preço, junte as informações que a alfândega usa para reconhecer o item. Quanto mais completa a descrição, melhor a sugestão de classificação.",
    bullets: [
      "Nome comercial, marca e modelo.",
      "Link da página do fornecedor (Alibaba, AliExpress, site do fabricante).",
      "Foto da embalagem e código de barras (GTIN/EAN), se existir.",
      "Para que serve, de que material é feito e como é usado.",
    ],
    tip: "Sem código de barras? Tudo bem. Nome, descrição e link já permitem começar.",
    actions: [
      { label: "Fazer nova análise", path: "analise", icon: Sparkles },
      { label: "Abrir classificador GS1", path: "gs1", icon: ScanBarcode, variant: "secondary" },
    ],
  },
  {
    id: "ncm",
    icon: BookOpen,
    title: "Descubra a NCM provável",
    tag: "10 min",
    description:
      "A NCM é o código de 8 dígitos que diz o que o produto é para a Receita. Ela define os impostos federais e as exigências dos órgãos reguladores.",
    bullets: [
      "Use a Nova análise para nome, descrição ou link do produto.",
      "Leia a descrição oficial e confirme se ela corresponde ao seu produto.",
      "Se já tem uma NCM, valide na Consulta NCM antes de usar.",
      "Em dúvida, compare as alternativas sugeridas — nunca escolha só pela alíquota menor.",
    ],
    tip: "NCM errada contamina todo o resto: imposto, nota, anuência e margem.",
    actions: [
      { label: "Nova análise", path: "analise", icon: Sparkles },
      { label: "Consultar NCM", path: "ncm", icon: BookOpen, variant: "secondary" },
    ],
  },
  {
    id: "tributos",
    icon: Calculator,
    title: "Veja os tributos que incidem",
    tag: "5 min",
    description:
      "Cada NCM traz II e IPI oficiais. PIS e COFINS entram na conta da importação; o ICMS depende da UF de destino e o AFRMM, do transporte marítimo.",
    bullets: [
      "II e IPI vêm da TEC/TIPI e aparecem automaticamente na análise.",
      "PIS (2,1%) e COFINS (9,65%) são estimados sobre o valor aduaneiro.",
      "ICMS é estadual, calculado “por dentro”, com a alíquota da UF de destino.",
      "AFRMM é 8% sobre o frete quando o modal é aquaviário de longo curso.",
    ],
    tip: "II ou IPI diferente do oficial? O sistema sinaliza divergência para você conferir.",
    actions: [{ label: "Abrir simulador", path: "simulador", icon: Calculator }],
  },
  {
    id: "custo",
    icon: Wallet,
    title: "Monte o custo real da operação",
    tag: "10 min",
    description:
      "Preencha os números da negociação. O sistema converte para reais e soma mercadoria, frete, seguro, tributos e taxas.",
    bullets: [
      "Quantidade e valor unitário na moeda do fornecedor.",
      "Câmbio, frete internacional e seguro.",
      "Incoterm (FOB, CIF, EXW…) e modal de transporte.",
      "UF de destino, quantidade de declarações e adições.",
    ],
    tip: "Use o câmbio do dia da compra e um frete realmente cotado. Chute muda a decisão.",
    actions: [{ label: "Simular custo", path: "simulador", icon: Calculator }],
  },
  {
    id: "unitario",
    icon: CircleDollarSign,
    title: "Leia o custo unitário no destino",
    tag: "2 min",
    description:
      "É o preço final de cada unidade depois de impostos, frete e taxas. É esse número — não o preço do fornecedor — que você compara com o preço de venda.",
    bullets: [
      "O simulador mostra o custo total e o custo unitário no mesmo painel.",
      "A memória de cálculo abre linha a linha, com a base de cada tributo.",
      "O valor considera a quantidade total da operação.",
      "Custo unitário alto demais? Revise frete, Incoterm ou fornecedor.",
    ],
    tip: "Se o custo unitário chega perto do preço de venda, a operação provavelmente não fecha.",
    actions: [
      { label: "Ver simulador", path: "simulador", icon: Calculator },
      { label: "Abrir carteira", path: "produtos", icon: Package, variant: "secondary" },
    ],
  },
  {
    id: "risco",
    icon: ShieldCheck,
    title: "Feche a conta com risco e margem",
    tag: "5 min",
    description:
      "Antes de comprar, veja o score de conformidade e as anuências prováveis. Compare o custo unitário com o preço de venda e a margem que você quer ter.",
    bullets: [
      "Compare custo unitário, preço de venda e margem alvo.",
      "Confirme se existe demanda e qual preço o mercado pratica.",
      "Verifique anuências: Anvisa, Anatel, Inmetro, Ibama, DECEX e outras.",
      "Salve na carteira para manter o histórico e comparar com outros produtos.",
      "Leve a simulação para contador ou despachante antes de fechar o pedido.",
    ],
    tip: "O TradeGuard organiza a decisão. A responsabilidade fiscal continua sendo sua e do seu despachante.",
    actions: [
      { label: "Abrir conformidade", path: "conformidade", icon: ShieldCheck },
      { label: "Ver produtos", path: "produtos", icon: Package, variant: "secondary" },
    ],
  },
];

const PASSOS_CADASTRO = [
  {
    id: "padrao",
    icon: ListChecks,
    title: "Defina o padrão do cadastro",
    tag: "10 min",
    description:
      "Um cadastro bom é o que qualquer pessoa entende sem perguntar. Separe o nome comercial da descrição fiscal e padronize os campos que o seu ERP usa.",
    bullets: [
      "Nome curto para o dia a dia (ex.: “Fone Bluetooth X10”).",
      "Descrição fiscal com material, função e uso — não é slogan.",
      "Marca, modelo, GTIN, unidade e origem sempre nos mesmos campos.",
      "Categoria e fornecedor para relatórios e compras.",
    ],
    tip: "Se o ERP não tem um campo, use o campo de observações com o mesmo rótulo e formato.",
    actions: [
      { label: "Nova análise", path: "analise", icon: Sparkles },
      { label: "Ver produtos", path: "produtos", icon: Package, variant: "secondary" },
    ],
  },
  {
    id: "ncm-fiscal",
    icon: BadgeCheck,
    title: "Confirme NCM e descrição fiscal",
    tag: "5 min",
    description:
      "A NCM precisa ter 8 dígitos, estar vigente e combinar com a descrição oficial. Na análise, marque “Conferi” somente depois de ler a descrição.",
    bullets: [
      "NCM vigente na base oficial do Siscomex.",
      "Descrição fiscal com composição, função e uso do produto.",
      "Nada de nome de marketing na descrição fiscal.",
      "Em dúvida, peça validação ao despachante ou contador.",
    ],
    tip: "NCM desatualizada gera nota rejeitada, ST errada e autuação. Vale conferir sempre.",
    actions: [{ label: "Consultar NCM", path: "ncm", icon: BookOpen }],
  },
  {
    id: "gtin-unidade",
    icon: ScanBarcode,
    title: "Valide GTIN, unidade e origem",
    tag: "5 min",
    description:
      "Esses três campos são campeões de divergência entre pedido, DI, estoque e nota fiscal. Confira antes de salvar.",
    bullets: [
      "GTIN/EAN igual ao da embalagem — o sistema valida o dígito.",
      "Unidade igual à da negociação e da DI (UN, KG, L, M²…).",
      "Origem da mercadoria é o país de fabricação, não o do fornecedor.",
      "Preço em moeda estrangeira e câmbio registrados no cadastro do produto.",
    ],
    tip: "Vender em “caixa” e cadastrar em “unidade” é uma das causas mais comuns de estoque errado.",
    actions: [{ label: "Classificador GS1", path: "gs1", icon: ScanBarcode }],
  },
  {
    id: "ficha-erp",
    icon: ClipboardList,
    title: "Transfira a ficha para o ERP",
    tag: "10 min",
    description:
      "Abra o produto, clique em “Ficha” e copie campo a campo para o seu sistema. A ficha mostra o status de cada campo e as fontes externas consultadas.",
    bullets: [
      "Produtos → selecione o produto → Ficha → Copiar ficha.",
      "Cole cada campo no campo correspondente do ERP.",
      "Dados “Revisar” ou “Divergente” não devem ir como definitivos.",
      "Guarde a ficha no dossiê do produto (ERP ou pasta de auditoria).",
    ],
    tip: "Não cole a ficha inteira em “observações”. Isso não padroniza nada.",
    actions: [{ label: "Abrir carteira de produtos", path: "produtos", icon: Package }],
  },
  {
    id: "tributacao-erp",
    icon: Landmark,
    title: "Configure a tributação no ERP",
    tag: "com o contador",
    description:
      "O ERP precisa das regras fiscais da sua empresa: CST/CSOSN, CFOP, origem, ST/DIFAL e alíquotas. O TradeGuard estima; o ERP oficializa.",
    bullets: [
      "CST/CSOSN e CFOP definidos pelo contador.",
      "Origem da mercadoria (0 a 8) e regime (Simples, presumido ou real).",
      "ICMS-ST, DIFAL e benefícios conforme UF e produto.",
      "II e IPI conferidos na TEC/TIPI; PIS/COFINS e ICMS revisados com o contador.",
    ],
    tip: "A simulação é gerencial. A configuração fiscal do ERP deve ser validada por contador.",
    actions: [{ label: "Ver memória de cálculo", path: "simulador", icon: Calculator, variant: "secondary" }],
  },
  {
    id: "fornecedor-custo",
    icon: Boxes,
    title: "Vincule fornecedor, custo e estoque",
    tag: "5 min",
    description:
      "Produto sem fornecedor e custo é produto sem controle. Amarre as pontas no ERP para o estoque e a margem ficarem corretos.",
    bullets: [
      "No ERP, fornecedor, Incoterm, moeda e condição de pagamento.",
      "Custo unitário no destino atualizado na ficha do ERP.",
      "Estoque mínimo e ponto de pedido definidos.",
      "Tabela de preços e margem por canal de venda.",
    ],
    tip: "Atualize o custo quando câmbio, frete ou alíquota mudarem.",
    actions: [{ label: "Ver produtos", path: "produtos", icon: Package }],
  },
  {
    id: "rotina",
    icon: RefreshCw,
    title: "Mantenha e audite a carteira",
    tag: "mensal",
    description:
      "Cadastro é vivo: NCM muda, fornecedor muda, câmbio muda. Crie uma rotina de revisão e registre o que foi alterado.",
    bullets: [
      "Revise os alertas em Conformidade todos os meses.",
      "Refaça a análise quando a NCM ou a TEC/TIPI mudar.",
      "Exporte o CSV da carteira para conferência e auditoria.",
      "Mantenha o histórico de análises e registre as mudanças no controle de auditoria.",
    ],
    tip: "Uma revisão mensal de 15 minutos evita um retrabalho de horas na nota.",
    actions: [
      { label: "Abrir conformidade", path: "conformidade", icon: ShieldCheck },
      { label: "Configurações", path: "config", icon: Compass, variant: "secondary" },
    ],
  },
];

const CHECKLIST_OPORTUNIDADE = [
  { id: "opp-produto", label: "Tenho nome, marca, modelo e link ou GTIN do produto." },
  { id: "opp-ncm", label: "Conferi a descrição oficial da NCM e ela corresponde ao produto." },
  { id: "opp-tributos", label: "Revisei II e IPI oficiais e entendi PIS, COFINS e ICMS." },
  { id: "opp-custos", label: "Preenchi quantidade, valor, câmbio, frete, seguro e Incoterm." },
  { id: "opp-unitario", label: "Li o custo unitário no destino, não só o preço do fornecedor." },
  { id: "opp-demanda", label: "Confirmei demanda e preço de venda antes de comparar a margem." },
  { id: "opp-risco", label: "Verifiquei anuências, score de conformidade e margem." },
  { id: "opp-salvo", label: "Salvei o produto na carteira para manter o histórico e comparar." },
];

const CHECKLIST_CADASTRO = [
  { id: "cad-padrao", label: "Nome comercial e descrição fiscal padronizados, sem slogan." },
  { id: "cad-ncm", label: "NCM com 8 dígitos, vigente e conferida na base oficial." },
  { id: "cad-gtin", label: "GTIN/EAN confere com a embalagem (quando existe)." },
  { id: "cad-unidade", label: "Unidade do ERP é a mesma da negociação e da DI." },
  { id: "cad-origem", label: "Origem, regime e CST/CFOP definidos com o contador." },
  { id: "cad-aliquotas", label: "II/IPI conferidos na TEC/TIPI; PIS/COFINS/ICMS revisados." },
  { id: "cad-anuencias", label: "Anuências mapeadas (Anvisa, Anatel, Inmetro, Ibama, DECEX…)." },
  { id: "cad-fornecedor", label: "Fornecedor, Incoterm, moeda e custo unitário vinculados." },
  { id: "cad-ficha", label: "Ficha revisada por contador/despachante antes da 1ª nota." },
  { id: "cad-rotina", label: "Rotina de revisão mensal e exportação para auditoria definidas." },
];

const CONCEITOS = [
  {
    icon: BookOpen,
    tone: "emerald",
    term: "NCM",
    text: "O “CEP fiscal” do produto. São 8 dígitos que definem o tratamento tributário e as exigências para importar.",
  },
  {
    icon: ScanBarcode,
    tone: "blue",
    term: "GTIN / EAN",
    text: "O código de barras da embalagem. Ajuda a identificar o produto e a puxar dados de bases abertas.",
  },
  {
    icon: Wallet,
    tone: "indigo",
    term: "Valor aduaneiro",
    text: "Mercadoria + frete internacional + seguro, convertidos para reais. É a base de vários tributos.",
  },
  {
    icon: Landmark,
    tone: "amber",
    term: "II",
    text: "Imposto de Importação. A alíquota vem da TEC e depende da NCM e da origem da mercadoria.",
  },
  {
    icon: FileCheck2,
    tone: "violet",
    term: "IPI",
    text: "Imposto sobre Produto Industrializado. Na importação, é calculado sobre o valor aduaneiro mais o II.",
  },
  {
    icon: ReceiptText,
    tone: "cyan",
    term: "PIS / COFINS",
    text: "Contribuições federais. No regime geral, 2,1% e 9,65% sobre o valor aduaneiro.",
  },
  {
    icon: Building2,
    tone: "rose",
    term: "ICMS",
    text: "Imposto estadual. É calculado “por dentro”, com a alíquota da UF de destino, e entra na própria base.",
  },
  {
    icon: Ship,
    tone: "blue",
    term: "AFRMM",
    text: "Adicional ao frete para renovação da marinha mercante. 8% sobre o frete no modal aquaviário.",
  },
  {
    icon: CircleDollarSign,
    tone: "emerald",
    term: "Custo unitário",
    text: "Custo total da operação dividido pela quantidade. É o número que você compara com o preço de venda.",
  },
  {
    icon: ShieldCheck,
    tone: "amber",
    term: "Anuência",
    text: "Autorização de outro órgão antes de importar, como Anvisa, Anatel, Inmetro, Ibama ou DECEX.",
  },
  {
    icon: FileText,
    tone: "slate",
    term: "DI / DUIMP",
    text: "Declaração de importação. É o documento que oficializa a entrada da mercadoria no país.",
  },
  {
    icon: Compass,
    tone: "indigo",
    term: "Incoterm",
    text: "Regra que diz quem paga frete, seguro e risco na negociação internacional. Ex.: FOB, CIF, EXW.",
  },
];

const BENEFICIOS = [
  {
    icon: FileCheck2,
    tone: "emerald",
    title: "Nota mais confiável",
    text: "NCM, unidade e origem coerentes reduzem rejeição, retrabalho e risco de autuação.",
  },
  {
    icon: Gauge,
    tone: "blue",
    title: "Margem real",
    text: "O custo unitário no destino mostra se o preço de venda cobre mesmo a operação.",
  },
  {
    icon: Database,
    tone: "indigo",
    title: "Um dado, um lugar",
    text: "A ficha vira a fonte da verdade para compras, estoque, fiscal e atendimento.",
  },
  {
    icon: ShieldCheck,
    tone: "violet",
    title: "Rastro para auditar",
    text: "Histórico de análise, fontes consultadas e status de cada campo, do jeito que o auditor gosta.",
  },
  {
    icon: Users,
    tone: "cyan",
    title: "Time alinhado",
    text: "O mesmo padrão para todos que cadastram. Menos dúvida, menos planilha paralela.",
  },
  {
    icon: RefreshCw,
    tone: "amber",
    title: "Menos surpresa",
    text: "Alertas quando alíquota, NCM ou cadastro saem do padrão antes de virarem problema.",
  },
];

const SEGURANCA = [
  {
    icon: Database,
    tone: "emerald",
    title: "Fontes oficiais",
    text: "NCM do Portal Único Siscomex, TEC/MDIC e TIPI/Receita Federal. GTIN em bases abertas de produtos. A base é sincronizada e tem snapshot local de segurança.",
  },
  {
    icon: Calculator,
    tone: "amber",
    title: "Cálculo gerencial",
    text: "As alíquotas e o custo são estimativas para decisão. Ex-tarifários, regimes especiais, acordos e ST/DIFAL podem mudar a conta. Valide com seu contador ou despachante.",
  },
  {
    icon: Lock,
    tone: "blue",
    title: "Sua conta, seus dados",
    text: "Os produtos ficam vinculados ao seu usuário. Não compartilhe sua senha e desconfie de qualquer pedido de dados de cartão. O TradeGuard nunca pede senha por e-mail ou telefone.",
  },
];

const NAO_FAZ = [
  "Não emite nota fiscal.",
  "Não transmite DI ou DUIMP.",
  "Não substitui despachante, contador ou parecer fiscal.",
  "Não garante benefício fiscal ou classificação definitiva.",
];

const FAQ = [
  {
    q: "Preciso entender de impostos para usar o TradeGuard?",
    a: "Não. A Nova análise conduz você em linguagem simples e mostra de onde vem cada informação e o que conferir. O guia existe justamente para quem está começando. Ainda assim, a decisão fiscal deve ser validada por um profissional.",
  },
  {
    q: "A NCM sugerida é definitiva?",
    a: "Não. Ela é uma sugestão baseada em descrições oficiais e regras de identificação. A classificação final considera composição, função, uso e a RGI, e deve ser conferida por um despachante ou contador.",
  },
  {
    q: "O sistema emite nota fiscal ou transmite a DI?",
    a: "Não. Ele organiza os dados e gera a ficha para cadastro. A nota é emitida no seu ERP e a DI/DUIMP é transmitida no sistema oficial, pelo responsável habilitado.",
  },
  {
    q: "Meus produtos ficam salvos?",
    a: "Sim. A carteira fica vinculada à sua conta, com histórico de análise. Você pode exportar um CSV para backup e auditoria. A leitura de links passa pela API do TradeGuard com limites de uso.",
  },
  {
    q: "Por que o custo muda tanto de um mês para outro?",
    a: "Câmbio, frete, seguro, alíquotas e regime tributário mudam. Por isso o custo é uma fotografia do momento da simulação. Atualize os valores antes de fechar o pedido.",
  },
];

// ---------------------------------------------------------------------------
// Componentes internos
// ---------------------------------------------------------------------------

function SectionHeading({ id, icon: Icon, eyebrow, title, description, tone = "emerald", children }) {
  const t = TONES[tone];
  return (
    <div id={id} className="scroll-mt-24">
      <div className="flex items-start gap-3">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", t.soft)}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", accentText(tone))}>{eyebrow}</p>
          <h2 className="mt-0.5 text-[20px] font-semibold tracking-tight text-slate-900 sm:text-[22px]">{title}</h2>
          <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function PersonaCard({ active, tone, icon: Icon, eyebrow, title, description, items, cta, onClick }) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-2xl bg-white p-5 text-left shadow-card transition hover:shadow-lift",
        active ? (tone === "blue" ? "ring-2 ring-blue-400/70" : "ring-2 ring-emerald-400/70") : "ring-1 ring-slate-200/70",
      )}
    >
      <span
        className={cn(
          "pointer-events-none absolute -right-10 -top-10 size-32 rounded-full blur-2xl",
          tone === "blue" ? "bg-blue-100/70" : "bg-emerald-100/70",
        )}
      />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("flex size-10 items-center justify-center rounded-xl", t.soft)}>
            <Icon className="size-5" />
          </span>
          <Badge tone={tone}>{eyebrow}</Badge>
        </div>
        <h3 className="mt-3 text-[16px] font-semibold tracking-tight text-slate-900">{title}</h3>
        <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{description}</p>
        <ul className="mt-3 space-y-1.5">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11.5px] leading-snug text-slate-600">
              <CheckCircle2 className={cn("mt-0.5 size-3.5 shrink-0", t.text)} />
              {item}
            </li>
          ))}
        </ul>
        <span className={cn("mt-4 inline-flex items-center gap-1 text-[11.5px] font-semibold", accentText(tone))}>
          {cta}
          <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function Step({ number, step, last, onGo, tone }) {
  const t = TONES[tone];
  return (
    <li className="relative flex gap-3">
      <div className="flex flex-col items-center">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ring-1 ring-inset", t.soft, t.ring, accentText(tone))}>
          {number}
        </span>
        {!last ? <span className="mt-1 w-px flex-1 bg-slate-200" /> : null}
      </div>

      <Card className="mb-3 min-w-0 flex-1 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", t.soft)}>
              <step.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[14px] font-semibold tracking-tight text-slate-900">{step.title}</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-600">{step.description}</p>
            </div>
          </div>
          <Badge tone={tone} className="shrink-0">
            {step.tag}
          </Badge>
        </div>

        <ul className="mt-3 space-y-1.5 pl-0.5">
          {step.bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-600">
              <Check className={cn("mt-0.5 size-3.5 shrink-0", t.text)} />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>

        {step.tip ? (
          <div className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50/80 p-2.5 text-[10.5px] leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-100/70">
            <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
            <span>{step.tip}</span>
          </div>
        ) : null}

        {step.actions?.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
            {step.actions.map((action) => (
              <Button
                key={action.label}
                size="sm"
                variant={action.variant ?? "primary"}
                icon={action.icon}
                onClick={() => onGo(action.path)}
              >
                {action.label}
              </Button>
            ))}
          </div>
        ) : null}
      </Card>
    </li>
  );
}

function Checklist({ title, items, done, onToggle, onReset, tone }) {
  const checked = items.filter((item) => done[item.id]).length;
  const percent = Math.round((checked / items.length) * 100);
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          <ListChecks className="size-3.5" /> {title}
        </p>
        <span className="tnum text-[11px] font-semibold text-slate-500">
          {checked}/{items.length}
        </span>
      </div>
      <Progress value={percent} tone={tone} className="mt-2" />
      <ul className="mt-3 space-y-2">
        {items.map((item) => {
          const isDone = Boolean(done[item.id]);
          return (
            <li key={item.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={isDone}
                onClick={() => onToggle(item.id)}
                className="flex w-full items-start gap-2 text-left"
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[5px] transition",
                    isDone ? "bg-brand-600 text-white" : "bg-white ring-1 ring-slate-300",
                  )}
                >
                  {isDone ? <Check className="size-3" /> : null}
                </span>
                <span className={cn("text-[11px] leading-relaxed", isDone ? "text-slate-400 line-through" : "text-slate-600")}>
                  {item.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {checked > 0 ? (
        <button type="button" onClick={onReset} className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 transition hover:text-slate-700">
          <RotateCcw className="size-3" /> Limpar checklist
        </button>
      ) : null}
    </Card>
  );
}

function FormulaBox({ index, label, value, hint, tone }) {
  const t = TONES[tone];
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
      <div className="flex items-center justify-between gap-2">
        <span className={cn("flex size-5 items-center justify-center rounded-md text-[10px] font-semibold", t.soft)}>{index}</span>
        <Badge tone={tone} className="text-[9.5px]">
          {label}
        </Badge>
      </div>
      <p className="tnum mt-2 text-[12px] font-semibold leading-snug text-slate-800">{value}</p>
      <p className="mt-1 text-[9.5px] leading-relaxed text-slate-500">{hint}</p>
    </div>
  );
}

function GlossaryItem({ term, text }) {
  return (
    <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
      <p className="text-[12px] font-semibold text-slate-800">{term}</p>
      <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{text}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

export function GuidePage({ navigate }) {
  const { usuario } = useAuth();
  const { openForm } = useApp();
  const storageKey = `tg.guia.v1.${usuario?.id ?? "anon"}`;
  const [checklist, setChecklist] = useLocalStorage(storageKey, {});
  const [activeRole, setActiveRole] = useState("oportunidade");

  const go = (path) => navigate(path);
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const toggle = (id) => setChecklist((prev) => ({ ...prev, [id]: !prev?.[id] }));

  const reset = (items) =>
    setChecklist((prev) => {
      const next = { ...prev };
      for (const item of items) delete next[item.id];
      return next;
    });

  const openRole = (role) => {
    setActiveRole(role);
    jump(role === "oportunidade" ? "trilha-oportunidade" : "trilha-cadastro");
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Comece aqui · Guia do iniciante"
        title="Do zero ao cadastro certo"
        subtitle="Um guia para quem nunca importou ou nunca usou um sistema de classificação fiscal. Escolha o seu papel, siga a trilha e volte aqui sempre que tiver dúvida."
        actions={
          <>
            <Button variant="secondary" icon={ArrowUpRight} onClick={() => jump("glossario")}>
              Ir ao glossário
            </Button>
            <Button icon={Sparkles} onClick={() => go("analise")}>
              Fazer primeira análise
            </Button>
          </>
        }
      />

      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-5 text-white ring-1 ring-ink-900 sm:p-6">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" />
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 size-56 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-400/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-300">
              <Compass className="size-3.5" /> Guia do iniciante
            </span>
            <h2 className="mt-3 max-w-xl text-[22px] font-semibold leading-tight tracking-tight text-white sm:text-[26px]">
              Você não precisa saber NCM para começar. Precisa saber o que quer descobrir.
            </h2>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-slate-400">
              O guia tem duas trilhas: uma para quem quer encontrar oportunidades e prever o custo de importação; outra para
              quem vai cadastrar o produto no ERP e precisa de informação padronizada para a nota fiscal.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" icon={TrendingUp} onClick={() => openRole("oportunidade")}>
                Quero importar
              </Button>
              <Button size="sm" variant="secondary" icon={ClipboardList} onClick={() => openRole("cadastro")}>
                Quero cadastrar
              </Button>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-500">
              <Info className="size-3" /> Leitura de ~10 minutos. A primeira análise completa leva ~30 minutos.
            </p>
          </div>

          <div className="grid gap-2">
            {[
              { n: "1", icon: Search, title: "Identifique", text: "produto, NCM e exigências", target: "trilha-oportunidade" },
              { n: "2", icon: Calculator, title: "Simule", text: "tributos e custo unitário", target: "numeros" },
              { n: "3", icon: ClipboardList, title: "Cadastre", text: "ficha padronizada no ERP", target: "trilha-cadastro" },
            ].map((item) => (
              <button
                key={item.n}
                type="button"
                onClick={() => jump(item.target)}
                className="group flex w-full items-center gap-3 rounded-xl bg-white/[0.05] p-3 text-left ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.08] hover:ring-white/15"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-400/15 text-brand-300">
                  <item.icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-semibold text-white">
                    {item.n}. {item.title}
                  </span>
                  <span className="block text-[10px] text-slate-400">{item.text}</span>
                </span>
                <ChevronRight className="size-3.5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Navegação rápida */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {[
          { id: "trilha-oportunidade", label: "Trilha 1 · Oportunidade", icon: TrendingUp },
          { id: "trilha-cadastro", label: "Trilha 2 · Cadastro", icon: ClipboardList },
          { id: "numeros", label: "Entenda os números", icon: Calculator },
          { id: "seguranca", label: "Segurança e limites", icon: ShieldCheck },
          { id: "glossario", label: "Glossário", icon: BookOpen },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => jump(item.id)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[10.5px] font-medium text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <item.icon className="size-3.5 text-slate-400" />
            {item.label}
            <ArrowDown className="size-3 text-slate-300" />
          </button>
        ))}
      </div>

      {/* Personas */}
      <div className="mt-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Escolha o seu papel</p>
            <h2 className="mt-0.5 text-[17px] font-semibold tracking-tight text-slate-900">Duas trilhas, o mesmo produto</h2>
          </div>
          <p className="hidden text-[10.5px] text-slate-500 sm:block">Você pode fazer as duas, na ordem que fizer sentido.</p>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <PersonaCard
            active={activeRole === "oportunidade"}
            tone="emerald"
            icon={TrendingUp}
            eyebrow="Para quem vai importar"
            title="Quero identificar oportunidades e prever custos"
            description="Para quem pesquisa fornecedores, compara preços e precisa decidir se a operação fecha antes de comprar."
            items={[
              "Descobrir a NCM provável do produto",
              "Entender os tributos que incidem",
              "Chegar ao custo unitário no destino",
            ]}
            cta="Começar pela trilha 1"
            onClick={() => openRole("oportunidade")}
          />
          <PersonaCard
            active={activeRole === "cadastro"}
            tone="blue"
            icon={ClipboardList}
            eyebrow="Para quem cadastra"
            title="Quero cadastrar certo no ERP e emitir nota"
            description="Para quem mantém o cadastro, o estoque e a nota fiscal funcionando, e precisa de informação padronizada."
            items={[
              "Padronizar nome, descrição e campos do ERP",
              "Transferir a ficha sem retrabalho",
              "Reduzir rejeição de nota e divergência fiscal",
            ]}
            cta="Começar pela trilha 2"
            onClick={() => openRole("cadastro")}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-[10.5px] text-slate-500 ring-1 ring-slate-200/70">
          <span className="inline-flex items-center gap-1 font-medium text-brand-700">
            <Search className="size-3.5" /> Oportunidade
          </span>
          <ArrowRight className="size-3 text-slate-300" />
          <span className="inline-flex items-center gap-1 font-medium text-blue-700">
            <ClipboardList className="size-3.5" /> Ficha
          </span>
          <ArrowRight className="size-3 text-slate-300" />
          <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
            <Building2 className="size-3.5" /> ERP
          </span>
          <ArrowRight className="size-3 text-slate-300" />
          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
            <ReceiptText className="size-3.5" /> Nota fiscal
          </span>
        </div>
      </div>

      {/* Trilha 1 */}
      <section className="mt-8">
        <SectionHeading
          id="trilha-oportunidade"
          icon={TrendingUp}
          eyebrow="Trilha 1 · Oportunidade e custo"
          title="Descobrir se a importação fecha"
          description="Ao final desta trilha você terá uma NCM provável, os tributos estimados, o custo total, o custo unitário no destino e os principais riscos da operação."
          tone="emerald"
        >
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["link ou nome do produto", "quantidade", "frete e seguro", "câmbio", "UF de destino"].map((item) => (
              <span key={item} className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/10">
                {item}
              </span>
            ))}
          </div>
        </SectionHeading>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <ol className="space-y-0">
            {PASSOS_OPORTUNIDADE.map((step, index) => (
              <Step
                key={step.id}
                number={index + 1}
                step={step}
                last={index === PASSOS_OPORTUNIDADE.length - 1}
                onGo={go}
                tone="emerald"
              />
            ))}
          </ol>

          <aside className="space-y-3">
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <Target className="size-3.5" /> Atalho de 5 minutos
                </p>
              </div>
              <div className="p-4">
                <ol className="space-y-2 text-[11px] leading-relaxed text-slate-600">
                  <li className="flex gap-2">
                    <span className="tnum font-semibold text-emerald-700">1.</span>
                    Cole o link ou o nome do produto em <strong className="font-semibold text-slate-800">Nova análise</strong>.
                  </li>
                  <li className="flex gap-2">
                    <span className="tnum font-semibold text-emerald-700">2.</span>
                    Responda até 3 perguntas e veja a NCM sugerida.
                  </li>
                  <li className="flex gap-2">
                    <span className="tnum font-semibold text-emerald-700">3.</span>
                    Abra o simulador e preencha frete, câmbio e UF.
                  </li>
                  <li className="flex gap-2">
                    <span className="tnum font-semibold text-emerald-700">4.</span>
                    Leia o custo unitário e leve a simulação ao cadastro.
                  </li>
                </ol>
                <Button size="sm" icon={Sparkles} className="mt-3 w-full" onClick={() => go("analise")}>
                  Abrir Nova análise
                </Button>
              </div>
            </Card>

            <Checklist
              title="Checklist da oportunidade"
              items={CHECKLIST_OPORTUNIDADE}
              done={checklist}
              onToggle={toggle}
              onReset={() => reset(CHECKLIST_OPORTUNIDADE)}
              tone="emerald"
            />

            <Card className="p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                <AlertTriangle className="size-3.5 text-amber-500" /> Antes de fechar
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                Custo baixo não é sinal verde sozinho. Confira anuências, prazo de importação, frete real e a margem depois
                de todos os impostos. Se a conta apertar, negocie ou troque de fornecedor — não “ajuste” a NCM.
              </p>
            </Card>
          </aside>
        </div>
      </section>

      {/* Trilha 2 */}
      <section className="mt-10">
        <SectionHeading
          id="trilha-cadastro"
          icon={ClipboardList}
          eyebrow="Trilha 2 · Cadastro, ERP e nota"
          title="Padronizar o cadastro para emitir nota com segurança"
          description="Ao final desta trilha você terá uma ficha padronizada, campos conferidos e uma rotina para manter a carteira atualizada. O objetivo é simples: o mesmo produto, os mesmos dados, em todos os sistemas."
          tone="blue"
        >
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["ficha do produto", "NCM vigente", "GTIN e unidade", "regras do contador", "rotina de revisão"].map((item) => (
              <span key={item} className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-medium text-blue-700 ring-1 ring-inset ring-blue-600/10">
                {item}
              </span>
            ))}
          </div>
        </SectionHeading>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <ol className="space-y-0">
            {PASSOS_CADASTRO.map((step, index) => (
              <Step
                key={step.id}
                number={index + 1}
                step={step}
                last={index === PASSOS_CADASTRO.length - 1}
                onGo={go}
                tone="blue"
              />
            ))}
          </ol>

          <aside className="space-y-3">
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <FileText className="size-3.5" /> Ficha modelo
                </p>
              </div>
              <dl className="divide-y divide-slate-100 px-4">
                {[
                  ["Nome", "Fone Bluetooth X10"],
                  ["Descrição", "Fone de ouvido sem fio, plástico e alumínio, uso pessoal"],
                  ["GTIN / EAN", "7891234567895"],
                  ["NCM", "8518.30.00"],
                  ["Unidade", "UN"],
                  ["Origem", "China"],
                ].map(([label, value]) => (
                  <div key={label} className="py-2">
                    <dt className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</dt>
                    <dd className="mt-0.5 break-words text-[10.5px] font-medium text-slate-700">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => go("produtos")}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700 hover:text-blue-600"
                >
                  Abrir a ficha real <ArrowUpRight className="size-3" />
                </button>
              </div>
            </Card>

            <Checklist
              title="Checklist do cadastro"
              items={CHECKLIST_CADASTRO}
              done={checklist}
              onToggle={toggle}
              onReset={() => reset(CHECKLIST_CADASTRO)}
              tone="blue"
            />

            <Card className="p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                <Lightbulb className="size-3.5 text-amber-500" /> Regra de ouro
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                Se o dado não está na ficha, ele não deve ser inventado no ERP. Deixe em branco, marque como pendente e
                volte à fonte. Cadastro padronizado é cadastro rastreável.
              </p>
            </Card>
          </aside>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFICIOS.map((item) => {
            const t = TONES[item.tone];
            return (
              <div key={item.title} className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
                <span className={cn("flex size-8 items-center justify-center rounded-lg", t.soft)}>
                  <item.icon className="size-4" />
                </span>
                <p className="mt-2 text-[11.5px] font-semibold text-slate-800">{item.title}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Números */}
      <section className="mt-10">
        <SectionHeading
          id="numeros"
          icon={Calculator}
          eyebrow="Entenda os números"
          title="De onde vem o custo de importação"
          description="O simulador segue a lógica da legislação: forma o valor aduaneiro, aplica os tributos e taxa, soma as despesas e divide pela quantidade. Cada linha tem base e alíquota visíveis."
          tone="indigo"
        />

        <div className="mt-4 grid gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-stretch">
          <FormulaBox index="1" label="Valor aduaneiro" value="(mercadoria + frete + seguro) × câmbio" hint="Base de cálculo" tone="indigo" />
          <ArrowRight className="mx-auto hidden size-4 self-center text-slate-300 md:block" />
          <FormulaBox index="2" label="Tributos e taxas" value="+ II, IPI, PIS, COFINS, ICMS, AFRMM e Siscomex" hint="Cada um com sua base" tone="amber" />
          <ArrowRight className="mx-auto hidden size-4 self-center text-slate-300 md:block" />
          <FormulaBox index="3" label="Custo total" value="= valor aduaneiro + tributos + despesas" hint="Quanto sai do caixa" tone="blue" />
          <ArrowRight className="mx-auto hidden size-4 self-center text-slate-300 md:block" />
          <FormulaBox index="4" label="Custo unitário" value="custo total ÷ quantidade" hint="Preço por unidade no destino" tone="emerald" />
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {CONCEITOS.map((item) => {
            const t = TONES[item.tone];
            return (
              <div key={item.term} className="flex items-start gap-3 rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
                <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", t.soft)}>
                  <item.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-slate-800">{item.term}</p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[10.5px] leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-100">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
          <span>
            <strong className="font-semibold">Simulação gerencial:</strong> alíquotas podem mudar por Gecex/TIPI, ex-tarifário,
            acordo comercial, regime especial ou benefício estadual. O simulador não substitui a apuração oficial nem o
            parecer de um profissional.
          </span>
        </div>
      </section>

      {/* Segurança */}
      <section className="mt-10">
        <SectionHeading
          id="seguranca"
          icon={ShieldCheck}
          eyebrow="Segurança e limites"
          title="Informação confiável exige fonte e responsabilidade"
          description="O TradeGuard foi desenhado para organizar a decisão com dados oficiais e deixar claro o que é estimativa. Use com espírito crítico e mantenha seu contador e despachante por perto."
          tone="violet"
        />

        <div className="mt-4 grid gap-2.5 lg:grid-cols-3">
          {SEGURANCA.map((item) => {
            const t = TONES[item.tone];
            return (
              <Card key={item.title} className="p-4">
                <span className={cn("flex size-8 items-center justify-center rounded-lg", t.soft)}>
                  <item.icon className="size-4" />
                </span>
                <p className="mt-2.5 text-[12px] font-semibold text-slate-800">{item.title}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{item.text}</p>
              </Card>
            );
          })}
        </div>

        <div className="mt-3 grid gap-2.5 lg:grid-cols-2">
          <Card className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
              <CheckCircle2 className="size-4 text-emerald-600" /> O que o TradeGuard faz
            </p>
            <ul className="mt-2 space-y-1.5">
              {[
                "Organiza NCM, GTIN, tributos e custo em um só produto.",
                "Mostra o status de cada campo e as fontes consultadas.",
                "Guarda histórico de análise e alertas de divergência.",
                "Exporta a carteira para conferência e auditoria.",
              ].map((text) => (
                <li key={text} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-600">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" /> {text}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-800">
              <X className="size-4 text-rose-500" /> O que ele não faz
            </p>
            <ul className="mt-2 space-y-1.5">
              {NAO_FAZ.map((text) => (
                <li key={text} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-600">
                  <X className="mt-0.5 size-3.5 shrink-0 text-rose-500" /> {text}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card className="mt-3 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
            <HelpCircle className="size-4 text-slate-400" /> Dúvidas rápidas
          </p>
          <div className="mt-1 divide-y divide-slate-100">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[12px] font-medium text-slate-700 marker:content-none [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="size-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>
                <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">{item.a}</p>
              </details>
            ))}
          </div>
        </Card>
      </section>

      {/* Glossário */}
      <section className="mt-10">
        <SectionHeading
          id="glossario"
          icon={BookOpen}
          eyebrow="Glossário"
          title="O dicionário do importador iniciante"
          description="Termos que aparecem no sistema e nas conversas com fornecedor, contador e despachante — em uma frase, sem juridiquês."
          tone="amber"
        />

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {[
            ...CONCEITOS.map((item) => ({ term: item.term, text: item.text })),
            {
              term: "TEC",
              text: "Tarifa Externa Comum do Mercosul. É a tabela de alíquotas de Imposto de Importação por NCM.",
            },
            {
              term: "TIPI",
              text: "Tabela de Incidência do IPI. Define a alíquota de IPI por NCM, publicada pela Receita Federal.",
            },
            {
              term: "ERP",
              text: "Sistema da empresa que controla cadastro, compras, estoque, preços e nota fiscal.",
            },
            {
              term: "Siscomex / Portal Único",
              text: "Sistema oficial do comércio exterior brasileiro, usado para NCM, DI/DUIMP e anuências.",
            },
            {
              term: "RGI",
              text: "Regras Gerais de Interpretação. Critérios oficiais usados para classificar a mercadoria na NCM.",
            },
            {
              term: "CST / CSOSN",
              text: "Código que define a situação tributária do produto na nota. O contador escolhe conforme o regime da empresa.",
            },
            {
              term: "CFOP",
              text: "Código fiscal da operação. Indica à Receita qual é a natureza da entrada ou saída da mercadoria.",
            },
            {
              term: "ST / DIFAL",
              text: "Substituição tributária e diferencial de alíquota do ICMS. Regras estaduais que podem mudar o custo final.",
            },
          ].map((item) => (
            <GlossaryItem key={item.term} term={item.term} text={item.text} />
          ))}
        </div>
      </section>

      {/* CTA final */}
      <div className="relative mt-10 overflow-hidden rounded-2xl bg-ink-950 p-6 text-white ring-1 ring-ink-900">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" />
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-300">Primeiro produto</p>
            <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-white">Pronto para fazer a primeira análise?</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-400">
              Comece com um produto que você já conhece. Veja a NCM sugerida, simule o custo e compare com o preço de venda.
              Depois, repita o processo com o fornecedor real.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={Sparkles} onClick={() => go("analise")}>
              Fazer nova análise
            </Button>
            <Button variant="secondary" icon={Package} onClick={() => openForm()}>
              Cadastrar produto
            </Button>
          </div>
        </div>
      </div>

      <p className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-center text-[10px] text-slate-500">
        <ShieldCheck className="size-3 text-brand-500" />
        Guia educativo do TradeGuard. NCM e alíquotas de II/IPI oficiais; custos e demais tributos estimados. Não substitui
        despachante, contador ou parecer fiscal.
        <a
          href="https://portalunico.siscomex.gov.br/classif/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-600"
        >
          Portal Siscomex <ExternalLink className="size-2.5" />
        </a>
      </p>
    </div>
  );
}
