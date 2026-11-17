// Leitura da página de um produto a partir de um link (RF-01).
//
// Extrai título, descrição, marca, modelo, GTIN e categoria de:
//   1) JSON-LD schema.org "Product" (usado por muitas lojas e marketplaces)
//   2) metadados Open Graph / product:*
//   3) <title> e <meta name="description">
//
// Segurança (o servidor busca endereços informados por usuários):
//   - só http/https nas portas padrão;
//   - bloqueia endereços internos (localhost, redes privadas, link-local, metadados de nuvem),
//     verificando o IP resolvido e cada redirecionamento;
//   - tempo máximo e tamanho máximo da resposta; só HTML.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { HttpError } from "./auth.js";

const TIMEOUT_MS = 8000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const USER_AGENT = "Mozilla/5.0 (compatible; TradeGuard/1.0; leitura de ficha de produto)";

// ---------------------------------------------------------------------------
// Proteção contra acesso à rede interna
// ---------------------------------------------------------------------------

function ipv4Privado(ip) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local / metadados de nuvem
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast e reservados
  );
}

function ipPrivado(ip) {
  if (isIP(ip) === 4) return ipv4Privado(ip);
  const v6 = ip.toLowerCase();
  if (v6 === "::" || v6 === "::1") return true;
  const mapeado = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapeado) return ipv4Privado(mapeado[1]);
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v6); // ULA, link-local, multicast
}

const permitirPrivado = () => process.env.LINK_ALLOW_PRIVATE === "true"; // só para testes automáticos

async function validarDestino(url) {
  let alvo;
  try {
    alvo = new URL(url);
  } catch {
    throw new HttpError(400, "Link inválido.");
  }
  if (!["http:", "https:"].includes(alvo.protocol)) throw new HttpError(400, "Use um link que comece com http:// ou https://.");
  if (alvo.username || alvo.password) throw new HttpError(400, "Link inválido.");
  if (alvo.port && !["80", "443"].includes(alvo.port) && !permitirPrivado()) {
    throw new HttpError(400, "Link com porta não permitida.");
  }
  const host = alvo.hostname.replace(/^\[|\]$/g, "");
  if (!permitirPrivado()) {
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) throw new HttpError(400, "Este endereço não pode ser lido.");
    const ips = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
    if (!ips.length) throw new HttpError(422, "Não encontramos este site. Confira o link.");
    if (ips.some(({ address }) => ipPrivado(address))) throw new HttpError(400, "Este endereço não pode ser lido.");
  }
  return alvo;
}

/** Busca a página seguindo redirecionamentos manualmente (cada destino é validado). */
async function buscarHtml(url) {
  let atual = await validarDestino(url);
  for (let salto = 0; salto <= MAX_REDIRECTS; salto += 1) {
    let res;
    try {
      res = await fetch(atual, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml", "accept-language": "pt-BR,pt;q=0.9" },
      });
    } catch (error) {
      if (error.name === "TimeoutError") throw new HttpError(504, "O site demorou demais para responder.");
      throw new HttpError(502, "Não conseguimos acessar o site.");
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      atual = await validarDestino(new URL(res.headers.get("location"), atual).toString());
      continue;
    }
    if ([401, 403, 429, 503].includes(res.status)) {
      throw new HttpError(422, "O site não permitiu a leitura automática da página. Digite o nome do produto.");
    }
    if (!res.ok) throw new HttpError(422, `O site respondeu com erro (${res.status}). Confira o link.`);
    const tipo = res.headers.get("content-type") ?? "";
    if (!/html|xml/i.test(tipo)) throw new HttpError(422, "O link não aponta para uma página de produto.");

    // lê no máximo MAX_BYTES
    const reader = res.body.getReader();
    const partes = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) {
        await reader.cancel();
        break;
      }
      partes.push(value);
    }
    return { html: new TextDecoder("utf-8").decode(Buffer.concat(partes)), url: atual };
  }
  throw new HttpError(422, "O link redireciona vezes demais.");
}

// ---------------------------------------------------------------------------
// Extração
// ---------------------------------------------------------------------------

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodificar = (texto) =>
  String(texto ?? "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, nome) => ENTIDADES[nome.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();

const limpar = (v, max = 300) => {
  const t = decodificar(typeof v === "string" ? v : "").replace(/<[^>]+>/g, "");
  return t ? t.slice(0, max) : null;
};

function meta(html, chave) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name|itemprop)=["']${chave.replace(/[.:]/g, "\\$&")}["'][^>]*>`,
    "i",
  );
  const tag = html.match(re)?.[0];
  return tag?.match(/content=["']([^"']*)["']/i)?.[1] ?? null;
}

/** Procura um objeto schema.org Product nos blocos JSON-LD. */
function produtoJsonLd(html) {
  const blocos = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const visitar = (no) => {
    if (!no || typeof no !== "object") return null;
    if (Array.isArray(no)) {
      for (const item of no) {
        const achado = visitar(item);
        if (achado) return achado;
      }
      return null;
    }
    const tipo = [].concat(no["@type"] ?? []).map(String);
    if (tipo.some((t) => /^(Product|ProductModel|IndividualProduct)$/i.test(t))) return no;
    return visitar(no["@graph"]) ?? visitar(no.mainEntity) ?? null;
  };
  for (const [, conteudo] of blocos) {
    try {
      const achado = visitar(JSON.parse(conteudo.trim()));
      if (achado) return achado;
    } catch {
      /* JSON-LD malformado: ignora */
    }
  }
  return null;
}

const nomeDe = (v) => (typeof v === "string" ? v : Array.isArray(v) ? nomeDe(v[0]) : v?.name ?? null);

export function extrairDadosProduto(html, url) {
  const p = produtoJsonLd(html) ?? {};
  const gtin = [p.gtin13, p.gtin, p.gtin14, p.gtin12, p.gtin8, meta(html, "product:ean"), meta(html, "gtin13")]
    .map((v) => String(v ?? "").replace(/\D/g, ""))
    .find((v) => [8, 12, 13, 14].includes(v.length));
  const titulo =
    limpar(p.name, 200) ?? limpar(meta(html, "og:title"), 200) ?? limpar(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 200);

  return {
    titulo,
    descricao: limpar(p.description, 600) ?? limpar(meta(html, "og:description"), 600) ?? limpar(meta(html, "description"), 600),
    marca: limpar(nomeDe(p.brand), 120) ?? limpar(meta(html, "product:brand"), 120) ?? limpar(meta(html, "og:brand"), 120),
    modelo: limpar(nomeDe(p.model), 120) ?? limpar(p.mpn, 120) ?? null,
    gtin: gtin ?? null,
    categoria: limpar(nomeDe(p.category), 200) ?? limpar(meta(html, "product:category"), 200),
    fonte: new URL(url).hostname.replace(/^www\./, ""),
    url: String(url),
    estruturado: Boolean(p.name), // true quando a página tinha dados de produto (JSON-LD)
  };
}

export async function lerLink(url) {
  const { html, url: final } = await buscarHtml(String(url ?? "").trim());
  const dados = extrairDadosProduto(html, final);
  if (!dados.titulo) throw new HttpError(422, "Não encontramos dados de produto nesta página. Digite o nome do produto.");
  return dados;
}
