// Casos obrigatórios da especificação §17.1 e §17.2 (dados fictícios).
import { bmi, bodyComposition, relativeFatMass, waistToHeight, waistToHip } from '../src/domain/anthropometry';
import { dailyEnergy, restingEnergy } from '../src/domain/energy';
import { gramsFromSplit, kcalFromGrams, proteinReference, waterReference } from '../src/domain/nutrition';
import { formatMinSec, paceAndSpeed, parseDuration } from '../src/domain/activity';
import { cmToIn, fmt, inToCm, kgToLb, lbToKg, parseNumber, ftInToCm, cmToFtIn } from '../src/domain/units';

describe('§17.1 fórmulas', () => {
  it('IMC 70 kg / 170 cm = 24,221… → "24,2"', () => {
    const r = bmi(70, 170);
    expect(r.status).toBe('ok');
    expect(r.value).toBeCloseTo(24.2214533, 6);
    expect(fmt(r.value!, 1)).toBe('24,2');
    expect(r.band).toBe('Dentro da faixa de referência');
  });
  it('cintura/altura 85/170 = 0,50', () => {
    const r = waistToHeight(85, 170);
    expect(r.value).toBe(0.5);
    expect(fmt(r.value!, 2)).toBe('0,50');
  });
  it('cintura/quadril 85/100 = 0,85', () => {
    expect(waistToHip(85, 100).value).toBeCloseTo(0.85, 10);
  });
  it('RFM masculino 170/85 ≈ 24%', () => {
    expect(relativeFatMass(170, 85, 'male').value).toBeCloseTo(24, 10);
  });
  it('RFM feminino 170/85 ≈ 36%', () => {
    expect(relativeFatMass(170, 85, 'female').value).toBeCloseTo(36, 10);
  });
  it('repouso masculino 70/170/30 = 1617,5', () => {
    expect(restingEnergy(70, 170, 30, 'male').value).toBe(1617.5);
  });
  it('repouso feminino 70/170/30 = 1451,5', () => {
    expect(restingEnergy(70, 170, 30, 'female').value).toBe(1451.5);
  });
  it('energia diária 1617,5 × 1,55 = 2507,125', () => {
    expect(dailyEnergy(1617.5, 'moderatelyActive').value).toBeCloseTo(2507.125, 9);
  });
  it('massa livre de gordura 70 kg / 20% = 56 kg', () => {
    const r = bodyComposition(70, 20, 'bia');
    expect(r.fatFreeMass.value).toBeCloseTo(56, 10);
    expect(r.fatMass.value).toBeCloseTo(14, 10);
    expect(r.fatFreeMass.resultType).toBe('reported');
  });
  it('calorias 4/4/9: 100 g P, 200 g C, 60 g G = 1740 kcal', () => {
    expect(kcalFromGrams(100, 200, 60).totalKcal).toBe(1740);
  });
  it('ritmo 5 km em 30 min = 6:00 min/km e 10 km/h', () => {
    const r = paceAndSpeed(5, 30);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(formatMinSec(r.paceMinPerKm)).toBe('6:00');
      expect(r.speedKmH).toBe(10);
    }
  });
  it('conversão 2,54 cm = 1 in', () => {
    expect(cmToIn(2.54)).toBe(1);
  });
  it('proteína: 70 kg → 56 g (geral) e 98–140 g (treino)', () => {
    expect(proteinReference(70, 'general').value).toBeCloseTo(56, 10);
    const t = proteinReference(70, 'training');
    expect(t.extra!.min).toBeCloseTo(98, 10);
    expect(t.extra!.max).toBeCloseTo(140, 10);
  });
  it('água: referências por sexo (IOM 3,7/2,7; EFSA 2,5/2,0)', () => {
    const m = waterReference('male').map((r) => r.value);
    const f = waterReference('female').map((r) => r.value);
    expect(m).toEqual([3.7, 2.5]);
    expect(f).toEqual([2.7, 2.0]);
  });
  it('macros por proporção: 2000 kcal 30/40/30', () => {
    const r = gramsFromSplit(2000, { proteinPercent: 30, carbsPercent: 40, fatPercent: 30 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.proteinG).toBe(150);
      expect(r.carbsG).toBe(200);
      expect(r.fatG).toBeCloseTo(66.6667, 4);
    }
  });
});

describe('§17.2 casos de erro', () => {
  it('altura zero, negativa e ausente', () => {
    expect(bmi(70, 0).status).toBe('invalid-input');
    expect(bmi(70, -170).status).toBe('invalid-input');
    expect(bmi(70, undefined).status).toBe('missing-data');
    expect(bmi(NaN, 170).status).toBe('invalid-input');
    expect(bmi(Infinity, 170).status).toBe('invalid-input');
  });
  it('idade fora de escopo', () => {
    expect(restingEnergy(70, 170, 17, 'male').status).toBe('not-applicable');
    expect(relativeFatMass(170, 85, 'male', 15).status).toBe('not-applicable');
    expect(bmi(60, 160, 15).band).toBeUndefined();
    expect(restingEnergy(70, 170, undefined, 'male').status).toBe('missing-data');
  });
  it('sem sexo de referência não calcula fórmulas que o exigem', () => {
    expect(relativeFatMass(170, 85, 'not-provided').status).toBe('missing-data');
    expect(restingEnergy(70, 170, 30, undefined).status).toBe('missing-data');
    expect(waterReference('not-provided').every((r) => r.status === 'missing-data')).toBe(true);
  });
  it('RFM nunca devolve valor impossível', () => {
    expect(relativeFatMass(170, 20, 'male').status).toBe('invalid-input'); // daria negativo
    expect(relativeFatMass(170, 1000, 'female').status).toBe('invalid-input'); // daria > 75%
  });
  it('macros que não somam 100% são rejeitados', () => {
    const r = gramsFromSplit(2000, { proteinPercent: 30, carbsPercent: 40, fatPercent: 20 });
    expect(r.ok).toBe(false);
  });
  it('% de gordura impossível é rejeitado', () => {
    expect(bodyComposition(70, 0).fatMass.status).toBe('invalid-input');
    expect(bodyComposition(70, 120).fatMass.status).toBe('invalid-input');
  });
  it('decimais com vírgula e ponto; rejeita ambíguos e texto', () => {
    expect(parseNumber('70,5')).toEqual({ ok: true, value: 70.5 });
    expect(parseNumber('70.5')).toEqual({ ok: true, value: 70.5 });
    expect(parseNumber('1.234,5').ok).toBe(false);
    expect(parseNumber('70kg').ok).toBe(false);
    expect(parseNumber('').ok).toBe(false);
    expect(parseNumber('1e3').ok).toBe(false);
    expect(parseNumber('7,0,1').ok).toBe(false);
  });
  it('ida e volta de unidades sem perda material', () => {
    expect(inToCm(cmToIn(173.4))).toBeCloseTo(173.4, 9);
    expect(lbToKg(kgToLb(81.3))).toBeCloseTo(81.3, 9);
    const fi = cmToFtIn(180);
    expect(ftInToCm(fi.ft, fi.in)).toBeCloseTo(180, 9);
  });
  it('duração aceita minutos, mm:ss e h:mm:ss', () => {
    expect(parseDuration('30')).toBe(30);
    expect(parseDuration('25:30')).toBe(25.5);
    expect(parseDuration('1:05:00')).toBe(65);
    expect(parseDuration('10:75')).toBeNull();
    expect(parseDuration('abc')).toBeNull();
  });
  it('ritmo rejeita zero', () => {
    expect(paceAndSpeed(0, 30).ok).toBe(false);
  });
});
