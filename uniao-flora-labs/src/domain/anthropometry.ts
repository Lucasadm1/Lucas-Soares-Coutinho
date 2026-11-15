// Antropometria: IMC, cintura/altura, cintura/quadril, RFM e composição a partir de % informado.
import { ADULT_MIN_AGE, FormulaSex, isPos, notOk, ok, ScientificResult } from './types';

const ageWarning = (age?: number): string | null =>
  age === undefined ? `Faixas para adultos de ${ADULT_MIN_AGE} anos ou mais.` : null;

function outOfAdultScope(age?: number) {
  return age !== undefined && (!Number.isFinite(age) || age < ADULT_MIN_AGE);
}

// A01 — IMC
export function bmi(weightKg?: number, heightCm?: number, ageYears?: number): ScientificResult {
  const base = {
    key: 'bmi', unit: 'kg/m²', label: 'IMC (índice de massa corporal)', resultType: 'estimated' as const,
    method: 'IMC = peso (kg) ÷ altura (m)²', formulaVersion: 'bmi-1', sourceIds: ['nice-ng246'],
  };
  if (weightKg === undefined || heightCm === undefined) return notOk(base, 'missing-data', 'Informe peso e altura para calcular o IMC.');
  if (!isPos(weightKg) || !isPos(heightCm)) return notOk(base, 'invalid-input', 'Peso e altura precisam ser números maiores que zero.');
  const value = weightKg / Math.pow(heightCm / 100, 2);
  if (outOfAdultScope(ageYears)) {
    return { ...ok(base, value), band: undefined, warnings: ['As faixas de IMC de adultos não se aplicam a menores de 20 anos. Crianças e adolescentes usam curvas por idade e sexo.'] };
  }
  const band = value < 18.5 ? 'Abaixo da faixa de referência'
    : value < 25 ? 'Dentro da faixa de referência'
    : value < 30 ? 'Acima da faixa de referência'
    : 'IMC elevado';
  const warnings = ['O IMC não mede gordura diretamente e pode não refletir bem pessoas muito musculosas, idosos ou gestantes.',
    'Para algumas origens étnicas (sul-asiática, chinesa, outras asiáticas, Oriente Médio, africana negra ou afro-caribenha) a diretriz NICE usa limites menores (23 e 27,5).'];
  const w = ageWarning(ageYears); if (w) warnings.unshift(w);
  return ok(base, value, { band, warnings });
}

// A02 — Relação cintura/altura
export function waistToHeight(waistCm?: number, heightCm?: number, ageYears?: number): ScientificResult {
  const base = {
    key: 'whtr', unit: '', label: 'Relação cintura/altura', resultType: 'estimated' as const,
    method: 'RCA = cintura (cm) ÷ altura (cm)', formulaVersion: 'whtr-1', sourceIds: ['nice-ng246'],
  };
  if (waistCm === undefined || heightCm === undefined) return notOk(base, 'missing-data', 'Informe cintura e altura para calcular a relação cintura/altura.');
  if (!isPos(waistCm) || !isPos(heightCm)) return notOk(base, 'invalid-input', 'Cintura e altura precisam ser números maiores que zero.');
  const value = waistCm / heightCm;
  if (outOfAdultScope(ageYears)) return { ...ok(base, value), warnings: ['As faixas de adultos não se aplicam a menores de 20 anos.'] };
  const band = value < 0.4 ? 'Abaixo de 0,40: a diretriz não define faixa; não significa “ideal”'
    : value < 0.5 ? 'Faixa de 0,40 a 0,49 (cintura menor que metade da altura)'
    : value < 0.6 ? 'Faixa de 0,50 a 0,59 (adiposidade central aumentada, segundo a NICE)'
    : 'Faixa de 0,60 ou mais (adiposidade central alta, segundo a NICE)';
  const warnings = ['A NICE recomenda essas faixas para adultos com IMC abaixo de 35. Não é diagnóstico.'];
  const w = ageWarning(ageYears); if (w) warnings.unshift(w);
  return ok(base, value, { band, warnings });
}

// A03 — Relação cintura/quadril (sem limiares de risco: §5.3)
export function waistToHip(waistCm?: number, hipCm?: number): ScientificResult {
  const base = {
    key: 'whr', unit: '', label: 'Relação cintura/quadril', resultType: 'estimated' as const,
    method: 'RCQ = cintura (cm) ÷ quadril (cm)', formulaVersion: 'whr-1', sourceIds: ['nice-ng246'],
  };
  if (waistCm === undefined || hipCm === undefined) return notOk(base, 'missing-data', 'Informe cintura e quadril para calcular a relação cintura/quadril.');
  if (!isPos(waistCm) || !isPos(hipCm)) return notOk(base, 'invalid-input', 'Cintura e quadril precisam ser números maiores que zero.');
  return ok(base, waistCm / hipCm, {
    warnings: ['Mostramos apenas o valor e a evolução. Limiares de risco variam por população e protocolo de medida, por isso não classificamos este número.'],
  });
}

// A04 — RFM (Woolcott & Bergman 2018)
export function relativeFatMass(heightCm?: number, waistCm?: number, sex?: FormulaSex, ageYears?: number): ScientificResult {
  const base = {
    key: 'rfm', unit: '%', label: 'Estimativa de gordura corporal (RFM)', resultType: 'estimated' as const,
    method: 'RFM = 64 − 20 × (altura ÷ cintura) + 12 × (1 se sexo de referência feminino)', formulaVersion: 'rfm-2018', sourceIds: ['woolcott-2018'],
  };
  if (heightCm === undefined || waistCm === undefined) return notOk(base, 'missing-data', 'Informe altura e cintura para estimar a gordura corporal (RFM).');
  if (sex === undefined || sex === 'not-provided') return notOk(base, 'missing-data', 'A fórmula RFM exige escolher o sexo de referência da equação.');
  if (!isPos(heightCm) || !isPos(waistCm)) return notOk(base, 'invalid-input', 'Altura e cintura precisam ser números maiores que zero.');
  if (outOfAdultScope(ageYears)) return notOk(base, 'not-applicable', 'A fórmula RFM foi desenvolvida para adultos de 20 anos ou mais.');
  if (heightCm < 100 || heightCm > 250 || waistCm < 40 || waistCm > 250) {
    return notOk(base, 'invalid-input', 'Altura ou cintura fora do intervalo plausível para a fórmula. Confira as medidas e a unidade.');
  }
  const value = 64 - 20 * (heightCm / waistCm) + 12 * (sex === 'female' ? 1 : 0);
  if (!Number.isFinite(value) || value <= 0 || value >= 75) {
    return notOk(base, 'invalid-input', 'As medidas informadas levam a um valor fora do intervalo plausível da fórmula. Confira altura e cintura.');
  }
  return ok(base, value, {
    warnings: ['É uma estimativa estatística, não uma medida real do seu percentual de gordura.',
      'Desenvolvida e validada em adultos dos EUA (NHANES); o erro individual pode ser de vários pontos percentuais.'],
    assumptions: ['Cintura medida conforme o protocolo do estudo (NHANES: logo acima da crista ilíaca, ao final de uma expiração normal).'],
  });
}

export type BodyFatMethod = 'dexa' | 'bia' | 'caliper' | 'rfm' | 'navy' | 'other';

// A06 — Massa de gordura e massa livre de gordura a partir de % com origem registrada
export function bodyComposition(weightKg?: number, bodyFatPercent?: number, method?: BodyFatMethod) {
  const estimated = method === 'rfm' || method === 'navy' || method === undefined;
  const common = { resultType: estimated ? ('estimated' as const) : ('reported' as const), formulaVersion: 'composition-1', sourceIds: ['woolcott-2018'] };
  const fmBase = { ...common, key: 'fatMass', unit: 'kg', label: 'Massa de gordura', method: 'peso × (% gordura ÷ 100)' };
  const ffmBase = { ...common, key: 'fatFreeMass', unit: 'kg', label: 'Massa livre de gordura', method: 'peso − massa de gordura' };
  if (weightKg === undefined || bodyFatPercent === undefined) {
    const m = 'Informe peso e um percentual de gordura (de exame ou estimado) para calcular.';
    return { fatMass: notOk(fmBase, 'missing-data', m), fatFreeMass: notOk(ffmBase, 'missing-data', m) };
  }
  if (!isPos(weightKg) || !(Number.isFinite(bodyFatPercent) && bodyFatPercent > 0 && bodyFatPercent < 75)) {
    const m = 'O peso precisa ser maior que zero e o percentual de gordura entre 0 e 75%.';
    return { fatMass: notOk(fmBase, 'invalid-input', m), fatFreeMass: notOk(ffmBase, 'invalid-input', m) };
  }
  const fatMassKg = weightKg * (bodyFatPercent / 100);
  const warnings = ['Massa livre de gordura não é sinônimo de massa muscular.'];
  if (estimated) warnings.push('Como o percentual de gordura é estimado, as massas derivadas também são estimativas.');
  return {
    fatMass: ok(fmBase, fatMassKg, { warnings }),
    fatFreeMass: ok(ffmBase, weightKg - fatMassKg, { warnings }),
  };
}
