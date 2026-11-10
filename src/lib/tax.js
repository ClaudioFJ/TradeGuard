export const DEFAULT_RATES = {
  ii: 0,
  ipi: 0,
  pis: 2.1,
  cofins: 9.65,
  icms: 18,
  siscomex: 0,
  afrmm: 0,
};

export const SISCOMEX_DECLARATION_FEE = 185;
export const SISCOMEX_ADDITION_FEE = 29.5;
export const AFRMM_LONG_HAUL_RATE = 8;

const n = (value) => {
  const parsed = typeof value === "number" ? value : Number(String(value ?? 0).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Cálculo de tributos na importação (base simplificada):
 * VA = (mercadoria + frete internacional + seguro) × câmbio
 * II = VA × II
 * IPI = (VA + II) × IPI
 * PIS/COFINS = VA × alíquota
 * AFRMM = frete aquaviário × alíquota, somente para modal aquaviário
 * Siscomex = R$ 185 por declaração + R$ 29,50 por adição/agrupamento
 * ICMS = base "por dentro" × alíquota
 */
export function calculateImport(input = {}) {
  const quantity = n(input.quantity);
  const unitValue = n(input.unitValue);
  const freight = n(input.freight);
  const insurance = n(input.insurance);
  const exchange = n(input.exchange);
  const rates = { ...DEFAULT_RATES, ...(input.rates ?? {}) };

  const goodsForeign = quantity * unitValue;
  const vaForeign = goodsForeign + freight + insurance;
  const va = vaForeign * exchange;

  const ii = (va * n(rates.ii)) / 100;
  const ipi = ((va + ii) * n(rates.ipi)) / 100;
  const pis = (va * n(rates.pis)) / 100;
  const cofins = (va * n(rates.cofins)) / 100;
  const waterway = ["maritime_long_haul", "cabotage", "other_waterway"].includes(input.transportMode);
  const afrmmRate = waterway ? n(rates.afrmm) : 0;
  const afrmm = ((freight * exchange) * afrmmRate) / 100;
  const declarationCount = Math.max(0, n(input.siscomexDeclarations ?? 1));
  const additionCount = Math.max(0, n(input.siscomexAdditions ?? 1));
  const standardDeclaration = ["DI", "DUIMP"].includes(input.declarationProcess);
  const siscomex = standardDeclaration
    ? (input.siscomexFee != null
      ? n(input.siscomexFee)
      : declarationCount * SISCOMEX_DECLARATION_FEE + additionCount * SISCOMEX_ADDITION_FEE)
    : 0;
  const customsExpenses = n(input.customsExpenses);

  const icmsBaseGross =
    (va + ii + ipi + pis + cofins + afrmm + siscomex + customsExpenses) / (1 - n(rates.icms) / 100);
  const icms = (icmsBaseGross * n(rates.icms)) / 100;

  const taxes = ii + ipi + pis + cofins + icms + afrmm + siscomex;
  const total = va + taxes + customsExpenses;
  const unitCost = quantity > 0 ? total / quantity : 0;
  const unitTaxes = quantity > 0 ? taxes / quantity : 0;
  const burden = va > 0 ? (taxes / va) * 100 : 0;

  const rows = [
    { key: "ii", label: "Imposto de Importação", short: "II", rate: n(rates.ii), base: va, value: ii },
    { key: "ipi", label: "IPI", short: "IPI", rate: n(rates.ipi), base: va + ii, value: ipi },
    { key: "pis", label: "PIS-Importação", short: "PIS", rate: n(rates.pis), base: va, value: pis },
    { key: "cofins", label: "COFINS-Importação", short: "COFINS", rate: n(rates.cofins), base: va, value: cofins },
    { key: "icms", label: "ICMS", short: "ICMS", rate: n(rates.icms), base: icmsBaseGross, value: icms },
    { key: "afrmm", label: "AFRMM", short: "AFRMM", rate: afrmmRate, base: freight * exchange, value: afrmm },
    { key: "siscomex", label: "Taxa Siscomex", short: "Siscomex", rate: null, base: null, value: siscomex },
  ].filter((row) => row.value > 0 || row.key === "ii" || row.key === "icms");

  return {
    quantity,
    unitValue,
    freight,
    insurance,
    exchange,
    goodsForeign,
    vaForeign,
    va,
    ii,
    ipi,
    pis,
    cofins,
    icms,
    icmsBase: icmsBaseGross,
    afrmm,
    siscomex,
    customsExpenses,
    taxes,
    total,
    unitCost,
    unitTaxes,
    burden,
    effectiveRate: va > 0 ? (taxes / va) * 100 : 0,
    rows,
    rates,
  };
}

export function ratesFromTributos(tributos = {}, settings = {}) {
  return {
    ii: tributos.ii ?? 0,
    ipi: tributos.ipi ?? 0,
    pis: 2.1,
    cofins: 9.65,
    icms: settings.icms ?? 18,
    siscomex: 0,
    afrmm: settings.afrmm ?? 0,
  };
}

export function taxDelta(previous, next) {
  if (!previous) return null;
  const diff = next - previous;
  return { diff, pct: previous !== 0 ? (diff / previous) * 100 : null };
}
