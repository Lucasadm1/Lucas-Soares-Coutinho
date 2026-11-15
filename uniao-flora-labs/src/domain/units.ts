// Conversões exatas (NIST SP 811) e leitura segura de números digitados em pt-BR.
export const CM_PER_IN = 2.54;
export const KG_PER_LB = 0.45359237;
export const IN_PER_FT = 12;
export const KM_PER_MI = 1.609344;

export const inToCm = (inches: number) => inches * CM_PER_IN;
export const cmToIn = (cm: number) => cm / CM_PER_IN;
export const lbToKg = (lb: number) => lb * KG_PER_LB;
export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const ftInToCm = (ft: number, inches: number) => (ft * IN_PER_FT + inches) * CM_PER_IN;
export const cmToFtIn = (cm: number) => {
  const totalIn = cmToIn(cm);
  const ft = Math.floor(totalIn / IN_PER_FT);
  return { ft, in: totalIn - ft * IN_PER_FT };
};
export const kmToMi = (km: number) => km / KM_PER_MI;
export const miToKm = (mi: number) => mi * KM_PER_MI;
export const kcalToKj = (kcal: number) => kcal * 4.184;
export const kjToKcal = (kj: number) => kj / 4.184;

export type ParseResult = { ok: true; value: number } | { ok: false; error: 'empty' | 'invalid' | 'ambiguous' };

/**
 * Lê "70,5" ou "70.5". Rejeita texto, valores com ponto e vírgula juntos (ex.: "1.234,5"),
 * mais de um separador e números não finitos. Não aceita separador de milhar.
 */
export function parseNumber(raw: string): ParseResult {
  const s = raw.trim();
  if (s === '') return { ok: false, error: 'empty' };
  if (s.includes(',') && s.includes('.')) return { ok: false, error: 'ambiguous' };
  if (!/^-?\d+([.,]\d+)?$/.test(s)) return { ok: false, error: 'invalid' };
  const v = Number(s.replace(',', '.'));
  return Number.isFinite(v) ? { ok: true, value: v } : { ok: false, error: 'invalid' };
}

const cache = new Map<string, Intl.NumberFormat>();
/** Formata em pt-BR com casas decimais fixas (apresentação apenas; cálculo nunca arredonda). */
export function fmt(value: number, decimals: number): string {
  const k = String(decimals);
  let f = cache.get(k);
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    cache.set(k, f);
  }
  return f.format(value);
}
