// Nutrição: proteínas (referências), macronutrientes (4/4/9) e referências de água total.
import { ADULT_MIN_AGE, FormulaSex, isPos, notOk, ok, ScientificResult } from './types';

export type ProteinContext = 'general' | 'training';

/** Fatores com fonte: RDA 0,8 g/kg (IOM 2005); 1,4–2,0 g/kg para quem treina (ISSN 2017). */
export const PROTEIN_FACTORS: Record<ProteinContext, { min: number; max: number; source: string }> = {
  general: { min: 0.8, max: 0.8, source: 'iom-macro-2005' },
  training: { min: 1.4, max: 2.0, source: 'issn-protein-2017' },
};

// B03 — Proteínas por peso
export function proteinReference(weightKg?: number, context: ProteinContext = 'general', ageYears?: number): ScientificResult {
  const f = PROTEIN_FACTORS[context];
  const base = {
    key: 'protein', unit: 'g/dia', label: context === 'general' ? 'Proteína — referência geral para adultos' : 'Proteína — faixa educativa para quem treina',
    resultType: 'population-reference' as const,
    method: context === 'general' ? 'peso × 0,8 g/kg' : 'peso × 1,4 a 2,0 g/kg', formulaVersion: 'protein-1', sourceIds: [f.source],
  };
  if (weightKg === undefined) return notOk(base, 'missing-data', 'Informe o peso para ver as referências de proteína.');
  if (!isPos(weightKg)) return notOk(base, 'invalid-input', 'O peso precisa ser maior que zero.');
  if (ageYears !== undefined && ageYears < ADULT_MIN_AGE) return notOk(base, 'not-applicable', 'Estas referências são para adultos de 20 anos ou mais.');
  const min = weightKg * f.min;
  const max = weightKg * f.max;
  return ok(base, min, {
    extra: { min, max },
    warnings: ['É uma referência populacional educativa, não uma prescrição. Pessoas com doença renal ou outras condições clínicas precisam de orientação profissional.'],
  });
}

export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

// B04 — gramas → kcal
export function kcalFromGrams(proteinG: number, carbsG: number, fatG: number) {
  const p = proteinG * KCAL_PER_G.protein;
  const c = carbsG * KCAL_PER_G.carbs;
  const f = fatG * KCAL_PER_G.fat;
  return { proteinKcal: p, carbsKcal: c, fatKcal: f, totalKcal: p + c + f };
}

export type MacroSplit = { proteinPercent: number; carbsPercent: number; fatPercent: number };
export type MacroGrams =
  | { ok: true; proteinG: number; carbsG: number; fatG: number; proteinKcal: number; carbsKcal: number; fatKcal: number }
  | { ok: false; error: string };

// B04 — kcal + proporções → gramas
export function gramsFromSplit(targetKcal: number, split: MacroSplit): MacroGrams {
  const { proteinPercent: p, carbsPercent: c, fatPercent: f } = split;
  if (!isPos(targetKcal)) return { ok: false, error: 'Informe as calorias (maior que zero).' };
  if (![p, c, f].every((x) => Number.isFinite(x) && x >= 0 && x <= 100)) return { ok: false, error: 'Cada porcentagem deve estar entre 0 e 100.' };
  if (Math.abs(p + c + f - 100) > 1e-9) return { ok: false, error: `As porcentagens precisam somar 100% (agora somam ${p + c + f}%).` };
  const proteinKcal = targetKcal * (p / 100);
  const carbsKcal = targetKcal * (c / 100);
  const fatKcal = targetKcal * (f / 100);
  return { ok: true, proteinKcal, carbsKcal, fatKcal, proteinG: proteinKcal / 4, carbsG: carbsKcal / 4, fatG: fatKcal / 9 };
}

// C01 — Água total de referência (inclui alimentos). Não é prescrição de água pura.
export const WATER_REFERENCES = {
  'iom-water-2004': { male: 3.7, female: 2.7, label: 'IOM/NASEM (EUA, 2004), adultos de 19 anos ou mais' },
  'efsa-water-2010': { male: 2.5, female: 2.0, label: 'EFSA (Europa, 2010), adultos' },
} as const;

export function waterReference(sex?: FormulaSex, ageYears?: number): ScientificResult[] {
  return (Object.keys(WATER_REFERENCES) as (keyof typeof WATER_REFERENCES)[]).map((id) => {
    const ref = WATER_REFERENCES[id];
    const base = {
      key: `water-${id}`, unit: 'L/dia', label: `Água total de referência — ${ref.label}`, resultType: 'population-reference' as const,
      method: 'Ingestão adequada (AI) populacional de água total: bebidas + água dos alimentos', formulaVersion: 'water-1', sourceIds: [id],
    };
    if (sex === undefined || sex === 'not-provided') return notOk(base, 'missing-data', 'As referências são publicadas por sexo; escolha o sexo de referência para vê-las.');
    if (ageYears !== undefined && ageYears < 19) return notOk(base, 'not-applicable', 'Mostramos apenas as referências de adultos.');
    return ok(base, ref[sex], {
      warnings: ['Inclui a água dos alimentos (cerca de 20% do total em dietas comuns): não é uma meta de água pura para beber.',
        'Calor, suor, alimentação, doenças, medicamentos e restrições médicas mudam a necessidade individual.'],
    });
  });
}
