import { agenciesFor, segmentForNcm } from "./constants.js";
import { calculateImport } from "./tax.js";
import { validateGtin } from "./gs1.js";
import { formatPercent } from "./utils.js";

export const CHECKS = {
  gtin: {
    id: "gtin",
    label: "GTIN válido",
    weight: 10,
    description: "O código GS1 deve ter 8, 12, 13 ou 14 dígitos e dígito verificador correto.",
  },
  gtinNcm: {
    id: "gtinNcm",
    label: "GTIN coerente com a NCM",
    weight: 8,
    description: "O segmento do produto identificado pelo GTIN deve conversar com o capítulo da NCM.",
  },
  ncm: {
    id: "ncm",
    label: "NCM conferida",
    weight: 14,
    description: "A NCM deve existir na tabela e corresponder às características reais da mercadoria.",
  },
  rates: {
    id: "rates",
    label: "Alíquotas oficiais",
    weight: 8,
    description: "II e IPI devem coincidir com o tratamento vigente para a NCM e a operação.",
  },
  descricao: {
    id: "descricao",
    label: "Descrição do fabricante informada",
    weight: 10,
    description: "Use a descrição do fabricante e complemente com material, função, modelo e uso quando esses dados estiverem disponíveis.",
  },
  especifico: {
    id: "especifico",
    label: "NCM específica",
    weight: 6,
    description: "Evite classificações residuais (Outros, Outras, Partes) sem justificativa técnica.",
  },
  valores: {
    id: "valores",
    label: "Valor aduaneiro coerente",
    weight: 8,
    description: "Quantidade, preço da mercadoria, câmbio, frete e seguro devem corresponder aos documentos.",
  },
  origem: {
    id: "origem",
    label: "Origem identificada",
    weight: 4,
    description: "País de origem e fornecedor são necessários para regras de origem e preferências.",
  },
  declaracao: {
    id: "declaracao",
    label: "Processo aduaneiro informado",
    weight: 5,
    description: "O simulador cobre importação comum por DI/DUIMP; DSI e remessas têm tratamento próprio.",
  },
  afrmm: {
    id: "afrmm",
    label: "AFRMM verificado quando aplicável",
    weight: 2,
    description: "O AFRMM depende do modal, da rota, da carga e de possíveis hipóteses de isenção.",
  },
  anuencia: {
    id: "anuencia",
    label: "Anuências verificadas",
    weight: 10,
    description: "Produtos regulados exigem anuência de ANVISA, INMETRO, MAPA, ANATEL, IBAMA ou DECEX.",
  },
  carga: {
    id: "carga",
    label: "Encargos estimados sob controle",
    weight: 6,
    description: "A razão de tributos e taxas sobre o valor aduaneiro é estimada; valores altos pedem revisão.",
  },
  duplicidade: {
    id: "duplicidade",
    label: "Sem duplicidade de GTIN",
    weight: 5,
    description: "O mesmo GTIN não deve estar cadastrado em dois produtos diferentes.",
  },
  acordo: {
    id: "acordo",
    label: "Acordo comercial",
    weight: 0,
    description: "Há acordo comercial com o país de origem; verifique certificado e regra de origem.",
  },
  excecao: {
    id: "excecao",
    label: "Exceção tarifária",
    weight: 0,
    description: "A NCM possui redução, ex-tarifário ou regime especial que pode reduzir o II.",
  },
};

const has = (value) => value != null && String(value).trim() !== "";
const txt = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function riskFromScore(score) {
  if (score >= 85) return { level: "baixo", label: "Baixo risco", tone: "emerald" };
  if (score >= 65) return { level: "medio", label: "Atenção", tone: "amber" };
  return { level: "alto", label: "Risco elevado", tone: "rose" };
}

export function evaluateProduct(product, context = {}) {
  const { tributos = null, ncmExists = false, duplicateGtin = false, catalogLoaded = false } = context;
  const checks = [];
  const push = (id, status, detail) => {
    const base = CHECKS[id];
    checks.push({ ...base, status, detail });
  };

  const gtinResult = product.gtin ? validateGtin(product.gtin) : null;
  if (!product.gtin) {
    push("gtin", "warn", "GTIN não informado. Sem ele não é possível validar a identidade GS1 do produto.");
  } else if (!gtinResult.valid) {
    push("gtin", "fail", gtinResult.reason ?? "GTIN inválido.");
  } else {
    push("gtin", "pass", `${gtinResult.type} válido · prefixo ${gtinResult.prefix?.prefix ?? "—"} (${gtinResult.prefix?.country ?? "—"}).`);
  }

  const ncmSegment = segmentForNcm(product.ncm);
  if (!product.ncm) {
    push("ncm", "fail", "NCM não informada.");
  } else if (!/^\d{4}\.\d{2}\.\d{2}$/.test(product.ncm)) {
    push("ncm", "fail", "A NCM deve estar no formato 0000.00.00 (8 dígitos).");
  } else if (catalogLoaded && !ncmExists) {
    push("ncm", "fail", "Código não localizado na tabela NCM vigente do Siscomex.");
  } else if (!product.classificationConfirmed) {
    push("ncm", "warn", "O código existe na tabela oficial, mas ainda não foi confirmado para as características deste produto.");
  } else {
    push("ncm", "pass", "Código localizado na tabela e marcado como conferido para este produto.");
  }

  if (gtinResult?.valid && product.category && ncmSegment) {
    if (product.category === ncmSegment.id) {
      push("gtinNcm", "pass", `Segmento GS1 "${ncmSegment.label}" compatível com o capítulo ${product.ncm.slice(0, 2)}.`);
    } else {
      push(
        "gtinNcm",
        "warn",
        `O segmento declarado não coincide com o capítulo ${product.ncm.slice(0, 2)} (${ncmSegment.label}). Revise a classificação.`,
      );
    }
  } else if (!product.category) {
    push("gtinNcm", "warn", "Categoria do produto não informada — não foi possível cruzar GS1 e NCM.");
  } else {
    push("gtinNcm", "pass", "Sem divergência aparente entre GTIN e NCM.");
  }

  if (!product.ncm) {
    push("rates", "warn", "Sem NCM não há alíquotas oficiais para aplicar.");
  } else if (tributos && tributos.ii != null) {
    const matches = Number(product.rates?.ii) === Number(tributos.ii) && Number(product.rates?.ipi) === Number(tributos.ipi ?? 0);
    push(
      "rates",
      matches ? "pass" : "warn",
      matches
        ? `II ${formatPercent(tributos.ii)} e IPI ${formatPercent(tributos.ipi ?? 0)} coincidem com a tabela selecionada.`
        : `As alíquotas informadas diferem da tabela para esta NCM (II ${formatPercent(tributos.ii)} · IPI ${formatPercent(tributos.ipi ?? 0)}). Revise exceções e restaure os valores corretos.`,
    );
  } else {
    push("rates", "warn", "Alíquotas não encontradas para esta NCM. Informe manualmente e valide no Portal Único.");
  }

  const description = String(product.description ?? "").trim();
  if (!description) {
    push("descricao", "fail", "Informe a descrição do fabricante para identificar o produto.");
  } else {
    push("descricao", "pass", "Descrição informada. Para conferir a NCM, valide material, função, modelo e outros detalhes aplicáveis.");
  }

  const ncmDescription = txt(product.ncmDescription);
  const residual = /\b(outros|outras|partes|semelhantes|diversos)\b/.test(ncmDescription);
  if (!product.ncmDescription) {
    push("especifico", "warn", "Descrição oficial da NCM não carregada.");
  } else if (residual) {
    push("especifico", "warn", `A NCM selecionada é residual ("${product.ncmDescription}"). Reforce a justificativa técnica.`);
  } else {
    push("especifico", "pass", "A NCM escolhida é específica para a mercadoria.");
  }

  const hasQty = Number(product.quantity) > 0;
  const hasUnit = Number(product.unitValue) > 0;
  const hasExchange = Number(product.exchange) > 0;
  const hasFreight = Number(product.freight) > 0 || Number(product.insurance) > 0;
  if (!hasQty || !hasUnit || !hasExchange) {
    push("valores", "fail", "Quantidade, preço da mercadoria e câmbio precisam ser maiores que zero.");
  } else if (!hasFreight) {
    push("valores", "warn", "Frete e seguro zerados. Confirme se o Incoterm já inclui esses valores.");
  } else {
    push("valores", "pass", "Valor aduaneiro apurável com frete e seguro informados.");
  }

  if (has(product.origin)) {
    push("origem", "pass", `Origem: ${product.origin}.`);
  } else {
    push("origem", "fail", "País de origem não informado.");
  }

  if (["DI", "DUIMP"].includes(product.declarationProcess)) {
    push("declaracao", "pass", `Processo ${product.declarationProcess} selecionado; a taxa Siscomex é estimada por declaração e adições/agrupamentos.`);
  } else {
    push("declaracao", "warn", "Processo não informado ou fora do escopo. A estimativa de tributos comuns e a taxa Siscomex podem não se aplicar a DSI/remessas postais ou expressas.");
  }

  if (!product.transportMode) {
    push("afrmm", "warn", "Modal de transporte ausente; confirme a rota antes de incluir ou excluir AFRMM.");
  } else if (product.transportMode === "other_waterway" && !product.afrmmConfirmed) {
    push("afrmm", "warn", "Confirme a alíquota ou a isenção de AFRMM aplicável à navegação fluvial/lacustre e à carga.");
  } else {
    push("afrmm", "pass", "AFRMM não exige ajuste de modal especial ou foi informado conforme a rota selecionada.");
  }

  const agencies = agenciesFor(product.ncm, `${product.name} ${product.description}`);
  if (agencies.length === 0) {
    push("anuencia", "pass", "Nenhum órgão anuente mapeado para esta NCM/descrição.");
  } else {
    push(
      "anuencia",
      "warn",
      `Verifique anuência: ${agencies.map((a) => a.sigla).join(", ")}. ${agencies[0].motivo}`,
    );
  }

  const tax = calculateImport(product);
  if (tax.burden > 70) {
    push("carga", "warn", `Tributos e taxas estimados equivalem a ${formatPercent(tax.burden, 1)} do valor aduaneiro.`);
  } else {
    push("carga", "pass", `Tributos e taxas estimados equivalem a ${formatPercent(tax.burden, 1)} do valor aduaneiro.`);
  }

  if (duplicateGtin && product.gtin) {
    push("duplicidade", "warn", "Este GTIN já aparece em outro produto cadastrado.");
  } else {
    push("duplicidade", "pass", "Nenhum outro produto usa este GTIN.");
  }

  const agreement = context.agreement;
  if (agreement) {
    push("acordo", "info", agreement);
  }

  const excecoes = context.excecoes ?? [];
  if (excecoes.length || tributos?.bk) {
    const labels = [...new Set(excecoes.map((e) => e.a))];
    const detail = [
      tributos?.bk ? `Regime ${tributos.bk} (bens de capital / informática e telecomunicações)` : null,
      labels.length ? `Anexos: ${labels.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    push("excecao", "info", `${detail}. Confirme o enquadramento antes de declarar.`);
  }

  const scored = checks.filter((c) => c.weight > 0);
  const totalWeight = scored.reduce((acc, c) => acc + c.weight, 0);
  let penalty = 0;
  for (const check of scored) {
    if (check.status === "fail") penalty += check.weight;
    else if (check.status === "warn") penalty += check.weight * 0.45;
    else if (check.status === "info") penalty += 0;
  }
  const score = Math.max(0, Math.round(100 - (penalty / totalWeight) * 100));
  const risk = riskFromScore(score);
  const counts = {
    pass: checks.filter((c) => c.status === "pass").length,
    warn: checks.filter((c) => c.status === "warn").length,
    fail: checks.filter((c) => c.status === "fail").length,
    info: checks.filter((c) => c.status === "info").length,
  };

  return { checks, score, risk, counts, agencies, tax, totalWeight };
}

export function buildAlerts(products, resolver) {
  const alerts = [];
  for (const product of products) {
    const { checks } = resolver(product);
    for (const check of checks) {
      if (check.status !== "fail" && check.status !== "warn") continue;
      alerts.push({
        id: `${product.id}:${check.id}`,
        productId: product.id,
        productName: product.name,
        severity: check.status,
        title: check.label,
        detail: check.detail,
        ncm: product.ncm,
      });
    }
  }
  const order = { fail: 0, warn: 1 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function validateProductForSave(product) {
  const errors = {};
  if (!has(product.name)) errors.name = "Informe o nome do produto.";
  if (!has(product.ncm) || !/^\d{4}\.\d{2}\.\d{2}$/.test(product.ncm)) errors.ncm = "Selecione uma NCM de 8 dígitos.";
  if (!has(product.description) || String(product.description).trim().length < 20) {
    errors.description = "Descreva o produto com pelo menos 20 caracteres.";
  }
  if (!(Number(product.quantity) > 0)) errors.quantity = "Quantidade deve ser maior que zero.";
  if (!(Number(product.unitValue) > 0)) errors.unitValue = "Valor unitário da mercadoria deve ser maior que zero.";
  if (!(Number(product.exchange) > 0)) errors.exchange = "Câmbio deve ser maior que zero.";
  if (!has(product.origin)) errors.origin = "Selecione o país de origem.";
  return errors;
}
