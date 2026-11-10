import { onlyDigits } from "./utils.js";

/** Faixas de prefixo GS1 (3 primeiros dígitos). Fonte: GS1 Global Prefix List. */
const PREFIX_RANGES = [
  [0, 139, "Estados Unidos / Canadá", "US"],
  [300, 379, "França / Mônaco", "FR"],
  [380, 380, "Bulgária", "BG"],
  [383, 383, "Eslovênia", "SI"],
  [385, 385, "Croácia", "HR"],
  [387, 387, "Bósnia e Herzegovina", "BA"],
  [389, 389, "Montenegro", "ME"],
  [400, 440, "Alemanha", "DE"],
  [450, 459, "Japão", "JP"],
  [460, 469, "Rússia", "RU"],
  [470, 470, "Quirguistão", "KG"],
  [471, 471, "Taiwan", "TW"],
  [474, 474, "Estônia", "EE"],
  [475, 475, "Letônia", "LV"],
  [476, 476, "Azerbaijão", "AZ"],
  [477, 477, "Lituânia", "LT"],
  [478, 478, "Uzbequistão", "UZ"],
  [479, 479, "Sri Lanka", "LK"],
  [480, 480, "Filipinas", "PH"],
  [481, 481, "Bielorrússia", "BY"],
  [482, 482, "Ucrânia", "UA"],
  [483, 483, "Turcomenistão", "TM"],
  [484, 484, "Moldávia", "MD"],
  [485, 485, "Armênia", "AM"],
  [486, 486, "Geórgia", "GE"],
  [487, 487, "Cazaquistão", "KZ"],
  [488, 488, "Tajiquistão", "TJ"],
  [489, 489, "Hong Kong", "HK"],
  [490, 499, "Japão", "JP"],
  [500, 509, "Reino Unido", "GB"],
  [520, 520, "Grécia", "GR"],
  [521, 521, "Chipre", "CY"],
  [528, 528, "Líbano", "LB"],
  [529, 529, "Chipre", "CY"],
  [530, 530, "Albânia", "AL"],
  [531, 531, "Macedônia do Norte", "MK"],
  [535, 535, "Malta", "MT"],
  [539, 539, "Irlanda", "IE"],
  [540, 549, "Bélgica / Luxemburgo", "BE"],
  [560, 560, "Portugal", "PT"],
  [569, 569, "Islândia", "IS"],
  [570, 579, "Dinamarca", "DK"],
  [590, 590, "Polônia", "PL"],
  [594, 594, "Romênia", "RO"],
  [599, 599, "Hungria", "HU"],
  [600, 601, "África do Sul", "ZA"],
  [603, 603, "Gana", "GH"],
  [604, 604, "Senegal", "SN"],
  [608, 608, "Bahrein", "BH"],
  [609, 609, "Maurício", "MU"],
  [611, 611, "Marrocos", "MA"],
  [613, 613, "Argélia", "DZ"],
  [615, 615, "Nigéria", "NG"],
  [616, 616, "Quênia", "KE"],
  [617, 617, "Camarões", "CM"],
  [618, 618, "Costa do Marfim", "CI"],
  [619, 619, "Tunísia", "TN"],
  [620, 620, "Tanzânia", "TZ"],
  [621, 621, "Síria", "SY"],
  [622, 622, "Egito", "EG"],
  [623, 623, "Brunei", "BN"],
  [624, 624, "Líbia", "LY"],
  [625, 625, "Jordânia", "JO"],
  [626, 626, "Irã", "IR"],
  [627, 627, "Kuwait", "KW"],
  [628, 628, "Arábia Saudita", "SA"],
  [629, 629, "Emirados Árabes Unidos", "AE"],
  [630, 630, "Catar", "QA"],
  [631, 631, "Namíbia", "NA"],
  [632, 632, "Ruanda", "RW"],
  [640, 649, "Finlândia", "FI"],
  [690, 699, "China", "CN"],
  [700, 709, "Noruega", "NO"],
  [729, 729, "Israel", "IL"],
  [730, 739, "Suécia", "SE"],
  [740, 740, "Guatemala", "GT"],
  [741, 741, "El Salvador", "SV"],
  [742, 742, "Honduras", "HN"],
  [743, 743, "Nicarágua", "NI"],
  [744, 744, "Costa Rica", "CR"],
  [745, 745, "Panamá", "PA"],
  [746, 746, "República Dominicana", "DO"],
  [750, 750, "México", "MX"],
  [754, 755, "Canadá", "CA"],
  [759, 759, "Venezuela", "VE"],
  [760, 769, "Suíça", "CH"],
  [770, 770, "Colômbia", "CO"],
  [773, 773, "Uruguai", "UY"],
  [775, 775, "Peru", "PE"],
  [777, 777, "Bolívia", "BO"],
  [778, 779, "Argentina", "AR"],
  [780, 780, "Chile", "CL"],
  [784, 784, "Paraguai", "PY"],
  [786, 786, "Equador", "EC"],
  [789, 790, "Brasil", "BR"],
  [800, 839, "Itália", "IT"],
  [840, 849, "Espanha", "ES"],
  [850, 850, "Cuba", "CU"],
  [858, 858, "Eslováquia", "SK"],
  [859, 859, "República Tcheca", "CZ"],
  [860, 860, "Sérvia", "RS"],
  [865, 865, "Mongólia", "MN"],
  [867, 867, "Coreia do Norte", "KP"],
  [868, 869, "Turquia", "TR"],
  [870, 879, "Países Baixos", "NL"],
  [880, 881, "Coreia do Sul", "KR"],
  [883, 883, "Mianmar", "MM"],
  [884, 884, "Camboja", "KH"],
  [885, 885, "Tailândia", "TH"],
  [888, 888, "Singapura", "SG"],
  [890, 890, "Índia", "IN"],
  [893, 893, "Vietnã", "VN"],
  [896, 896, "Paquistão", "PK"],
  [899, 899, "Indonésia", "ID"],
  [900, 919, "Áustria", "AT"],
  [930, 939, "Austrália", "AU"],
  [940, 949, "Nova Zelândia", "NZ"],
  [950, 951, "GS1 Global Office", ""],
  [955, 955, "Malásia", "MY"],
  [958, 958, "Macau", "MO"],
  [977, 977, "Publicações seriadas (ISSN)", ""],
  [978, 979, "Livros (ISBN)", ""],
  [980, 980, "Recibos de devolução", ""],
  [981, 984, "Cupons GS1", ""],
  [990, 999, "Cupons", ""],
];

export function gs1PrefixInfo(gtin) {
  const digits = onlyDigits(gtin);
  if (digits.length < 3) return null;
  const prefix = Number(digits.slice(0, 3));
  const range = PREFIX_RANGES.find(([start, end]) => prefix >= start && prefix <= end);
  if (!range) return { prefix, country: "Não atribuído", iso: "", range: null };
  return { prefix, country: range[2], iso: range[3], range: `${String(range[0]).padStart(3, "0")}–${String(range[1]).padStart(3, "0")}` };
}

export const GTIN_TYPES = {
  8: "GTIN-8",
  12: "GTIN-12 (UPC-A)",
  13: "GTIN-13 (EAN-13)",
  14: "GTIN-14 (caixa/logística)",
};

function checkDigit(body) {
  let sum = 0;
  let weight = 3;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function validateGtin(value) {
  const cleaned = onlyDigits(value);
  const result = {
    cleaned,
    valid: false,
    length: cleaned.length,
    type: GTIN_TYPES[cleaned.length] ?? null,
    expectedDv: null,
    dv: null,
    prefix: gs1PrefixInfo(cleaned),
    reason: null,
  };

  if (!cleaned) return { ...result, reason: "Informe um código numérico." };
  if (![8, 12, 13, 14].includes(cleaned.length)) {
    return {
      ...result,
      reason: `São aceitos GTIN com 8, 12, 13 ou 14 dígitos (recebido: ${cleaned.length}). O código interno da GS1 Brasil usa 12 dígitos além do DV? Confira.`,
    };
  }

  const body = cleaned.slice(0, -1);
  const dv = Number(cleaned.slice(-1));
  const expectedDv = checkDigit(body);
  result.expectedDv = expectedDv;
  result.dv = dv;
  result.valid = dv === expectedDv;
  if (!result.valid) {
    result.reason = `Dígito verificador inválido: o correto para este código é ${expectedDv}.`;
  }
  return result;
}

export function formatGtin(value) {
  const d = onlyDigits(value);
  if (d.length === 13) return `${d.slice(0, 1)} ${d.slice(1, 7)} ${d.slice(7, 12)} ${d.slice(12)}`;
  if (d.length === 14) return `${d.slice(0, 1)} ${d.slice(1, 3)} ${d.slice(3, 9)} ${d.slice(9, 13)} ${d.slice(13)}`;
  if (d.length === 12) return `${d.slice(0, 1)} ${d.slice(1, 6)} ${d.slice(6, 11)} ${d.slice(11)}`;
  if (d.length === 8) return `${d.slice(0, 4)} ${d.slice(4)}`;
  return d;
}

/** Catálogo de Application Identifiers (GS1) usado no Digital Link. */
export const AI_TABLE = {
  "00": { title: "SSCC", desc: "Número de série de unidade logística", fixed: 18, key: "sscc" },
  "01": { title: "GTIN", desc: "Código global de item comercial", fixed: 14, key: "gtin" },
  "02": { title: "GTIN de conteúdo", desc: "GTIN dos itens contidos", fixed: 14, key: "content" },
  "10": { title: "Lote", desc: "Número do lote de produção", fixed: 0, key: "lot" },
  "11": { title: "Data de fabricação", desc: "YYMMDD", fixed: 6, key: "productionDate", date: true },
  "12": { title: "Data de vencimento", desc: "YYMMDD", fixed: 6, key: "dueDate", date: true },
  "13": { title: "Data de embalagem", desc: "YYMMDD", fixed: 6, key: "packDate", date: true },
  "15": { title: "Consumir de preferência antes de", desc: "YYMMDD", fixed: 6, key: "bestBefore", date: true },
  "16": { title: "Vender até", desc: "YYMMDD", fixed: 6, key: "sellBy", date: true },
  "17": { title: "Validade", desc: "Data de vencimento (YYMMDD)", fixed: 6, key: "expiry", date: true },
  "20": { title: "Variante", desc: "Variante do produto", fixed: 2, key: "variant" },
  "21": { title: "Número de série", desc: "Serial do item", fixed: 0, key: "serial" },
  "22": { title: "CPV", desc: "Código do produto consumidor", fixed: 0, key: "cpv" },
  "30": { title: "Quantidade", desc: "Contagem de unidades", fixed: 0, key: "count" },
  "37": { title: "Contagem", desc: "Quantidade de unidades logísticas", fixed: 0, key: "count" },
  "400": { title: "Pedido", desc: "Número do pedido de compra", fixed: 0, key: "order" },
  "410": { title: "GLN de destino", desc: "Local de entrega", fixed: 13, key: "shipTo" },
  "414": { title: "GLN", desc: "Identificação de local", fixed: 13, key: "gln" },
  "417": { title: "GLN da parte", desc: "Parte envolvida", fixed: 13, key: "party" },
  "420": { title: "CEP", desc: "Código postal", fixed: 0, key: "postal" },
  "422": { title: "País de origem", desc: "Código ISO 3166 numérico", fixed: 3, key: "origin" },
  "7001": { title: "NSN", desc: "Número de estoque da OTAN", fixed: 13, key: "nsn" },
  "7003": { title: "Validade (hora)", desc: "YYMMDDHHmm", fixed: 10, key: "expiryTime", date: true },
  "8003": { title: "GRAI", desc: "Identificador global de ativo retornável", fixed: 0, key: "grai" },
  "8004": { title: "GIAI", desc: "Identificador global de ativo individual", fixed: 0, key: "giai" },
  "8005": { title: "Preço por unidade", desc: "Preço unitário", fixed: 6, key: "price" },
  "8006": { title: "ITIP", desc: "GTIN + peça + total", fixed: 18, key: "itip" },
  "8010": { title: "CPID", desc: "Identificador de componente", fixed: 0, key: "cpid" },
  "8011": { title: "CPID serial", desc: "Serial do componente", fixed: 12, key: "cpidSerial" },
  "8012": { title: "Versão", desc: "Versão do software/hardware", fixed: 0, key: "version" },
  "8013": { title: "GMN", desc: "Número global de modelo", fixed: 0, key: "gmn" },
  "8017": { title: "GSRN provedor", desc: "Serviço de saúde", fixed: 18, key: "gsrnProvider" },
  "8018": { title: "GSRN receptor", desc: "Serviço de saúde", fixed: 18, key: "gsrnRecipient" },
  "8026": { title: "ITIP", desc: "Identificador de peça", fixed: 18, key: "itip" },
};

const AI_KEYS = Object.keys(AI_TABLE).sort((a, b) => b.length - a.length);

function parseDate6(value) {
  if (!/^\d{6}$/.test(value)) return value;
  const yy = Number(value.slice(0, 2));
  const mm = value.slice(2, 4);
  const dd = value.slice(4, 6);
  const year = 2000 + yy;
  return `${year}-${mm}-${dd}`;
}

function describeAi(ai, value) {
  const meta = AI_TABLE[ai];
  if (!meta) return { ai, title: "AI não catalogado", desc: "Application Identifier não mapeado", value };
  return {
    ai,
    title: meta.title,
    desc: meta.desc,
    value: meta.date ? parseDate6(value) : value,
    raw: value,
  };
}

/** Lê um GS1 Digital Link em URL, formato (AI)valor ou string contínua. */
export function parseGs1DigitalLink(input) {
  const text = String(input ?? "").trim();
  if (!text) return { ok: false, reason: "Informe um Digital Link, GTIN ou string de AIs.", ais: [] };

  // URL
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      const segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      const ais = [];
      let gtin = null;
      let i = 0;
      while (i < segments.length) {
        const seg = segments[i];
        if (AI_TABLE[seg] && i + 1 < segments.length) {
          const value = segments[i + 1];
          ais.push(describeAi(seg, value));
          if (seg === "01") gtin = value;
          i += 2;
        } else {
          if (!gtin && /^\d{14}$/.test(seg)) gtin = seg;
          i += 1;
        }
      }
      for (const [key, value] of url.searchParams.entries()) {
        if (AI_TABLE[key]) {
          ais.push(describeAi(key, value));
          if (key === "01") gtin = value;
        }
      }
      gtin = gtin ?? ais.find((a) => a.ai === "01")?.value ?? null;
      return {
        ok: ais.length > 0,
        gtin,
        ais,
        kind: "digital-link",
        reason: ais.length ? null : "Nenhum Application Identifier reconhecido na URL.",
      };
    } catch {
      return { ok: false, reason: "URL inválida.", ais: [] };
    }
  }

  // (01)789... (17)261231
  if (/\(\d{2,4}\)/.test(text)) {
    const ais = [];
    let gtin = null;
    for (const match of text.matchAll(/\((\d{2,4})\)([^()]*)/g)) {
      const ai = match[1];
      const value = match[2].trim();
      if (!AI_TABLE[ai]) continue;
      ais.push(describeAi(ai, value));
      if (ai === "01") gtin = onlyDigits(value);
    }
    return {
      ok: ais.length > 0,
      gtin,
      ais,
      kind: "ai-string",
      reason: ais.length ? null : "Nenhum AI conhecido encontrado.",
    };
  }

  // string contínua
  let position = 0;
  const ais = [];
  let gtin = null;
  while (position < text.length) {
    const ai = AI_KEYS.find((candidate) => text.startsWith(candidate, position));
    if (!ai) break;
    position += ai.length;
    const meta = AI_TABLE[ai];
    let value = "";
    if (meta.fixed > 0) {
      value = text.slice(position, position + meta.fixed);
      position += meta.fixed;
    } else {
      const next = AI_KEYS.map((candidate) => text.indexOf(candidate, position)).filter((idx) => idx > position);
      const end = next.length ? Math.min(...next) : text.length;
      value = text.slice(position, end);
      position = end;
    }
    if (!value) break;
    ais.push(describeAi(ai, value));
    if (ai === "01") gtin = value;
  }

  return {
    ok: ais.length > 0,
    gtin,
    ais,
    kind: "raw",
    reason: ais.length ? null : "Não foi possível interpretar a string de AIs.",
  };
}
