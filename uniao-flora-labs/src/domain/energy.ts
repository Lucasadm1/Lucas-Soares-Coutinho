// Energia: gasto em repouso (Mifflin–St Jeor) e gasto diário estimado por fator de atividade.
import { ADULT_MIN_AGE, FormulaSex, isPos, notOk, ok, ScientificResult } from './types';

export const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  lightlyActive: 1.375,
  moderatelyActive: 1.55,
  veryActive: 1.725,
  exceptionallyActive: 1.9,
} as const;
export type ActivityLevel = keyof typeof ACTIVITY_FACTORS;

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentário (pouco ou nenhum exercício)',
  lightlyActive: 'Levemente ativo (exercício leve 1–3 dias/semana)',
  moderatelyActive: 'Moderadamente ativo (3–5 dias/semana)',
  veryActive: 'Muito ativo (6–7 dias/semana)',
  exceptionallyActive: 'Extremamente ativo (treino intenso diário ou trabalho físico pesado)',
};

// B01 — Mifflin–St Jeor
export function restingEnergy(weightKg?: number, heightCm?: number, ageYears?: number, sex?: FormulaSex): ScientificResult {
  const base = {
    key: 'ree', unit: 'kcal/dia', label: 'Gasto energético de repouso estimado', resultType: 'estimated' as const,
    method: 'Mifflin–St Jeor: 10 × peso + 6,25 × altura − 5 × idade + 5 (masc.) ou − 161 (fem.)',
    formulaVersion: 'mifflin-1990', sourceIds: ['mifflin-1990'],
  };
  if (weightKg === undefined || heightCm === undefined || ageYears === undefined) {
    return notOk(base, 'missing-data', 'Informe peso, altura e idade para estimar o gasto em repouso.');
  }
  if (sex === undefined || sex === 'not-provided') return notOk(base, 'missing-data', 'A equação exige escolher o sexo de referência da fórmula.');
  if (!isPos(weightKg) || !isPos(heightCm) || !isPos(ageYears)) return notOk(base, 'invalid-input', 'Peso, altura e idade precisam ser números maiores que zero.');
  if (ageYears < ADULT_MIN_AGE) return notOk(base, 'not-applicable', 'A equação de Mifflin–St Jeor foi desenvolvida para adultos (20 anos ou mais).');
  const value = 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === 'male' ? 5 : -161);
  if (!(value > 0)) return notOk(base, 'invalid-input', 'As medidas levam a um valor não plausível. Confira os dados.');
  return ok(base, value, {
    warnings: ['É uma estimativa, não uma medida por calorimetria. Não use na gravidez, lactação ou em condições clínicas sem avaliação profissional.'],
  });
}

// B02 — Gasto diário estimado
export function dailyEnergy(restingKcal: number | null, level?: ActivityLevel): ScientificResult {
  const base = {
    key: 'tdee', unit: 'kcal/dia', label: 'Gasto energético diário estimado', resultType: 'estimated' as const,
    method: 'gasto em repouso × fator de atividade', formulaVersion: 'activity-factors-1', sourceIds: ['mifflin-1990', 'niddk-energy'],
  };
  if (restingKcal === null || !isPos(restingKcal)) return notOk(base, 'missing-data', 'Calcule primeiro o gasto em repouso (peso, altura, idade e sexo de referência).');
  if (level === undefined) return notOk(base, 'missing-data', 'Escolha o nível de atividade.');
  const factor = ACTIVITY_FACTORS[level];
  return ok(base, restingKcal * factor, {
    extra: { factor },
    assumptions: [`Fator de atividade ${String(factor).replace('.', ',')} (${ACTIVITY_LABELS[level]}).`],
    warnings: ['Os fatores de atividade são convenções aproximadas e podem errar bastante para uma pessoa específica. O treino já está incluído no fator: não some o gasto de exercícios por cima.',
      'Não usamos este número para prever quantos quilos alguém vai perder ou ganhar.'],
  });
}
