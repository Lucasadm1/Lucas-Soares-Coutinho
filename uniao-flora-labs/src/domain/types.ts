// Contrato de resultado (especificação §10.1). Todo cálculo devolve valor + metadados.
export type CalculationStatus = 'ok' | 'missing-data' | 'invalid-input' | 'not-applicable';
export type ResultType = 'measured' | 'reported' | 'estimated' | 'population-reference';
export type FormulaSex = 'male' | 'female' | 'not-provided';

export type ScientificResult = {
  key: string;
  value: number | null;
  unit: string;
  status: CalculationStatus;
  label: string;
  resultType: ResultType;
  method: string;
  formulaVersion: string;
  sourceIds: string[];
  assumptions: string[];
  warnings: string[];
  calculatedAt: string;
  /** Faixa educativa (texto neutro), quando houver. */
  band?: string;
  /** Valores secundários (ex.: limites mínimo/máximo de um intervalo). */
  extra?: Record<string, number>;
  /** Mensagem para status diferente de 'ok'. */
  message?: string;
};

export const ADULT_MIN_AGE = 20;

type Base = Pick<ScientificResult, 'key' | 'unit' | 'label' | 'resultType' | 'method' | 'formulaVersion' | 'sourceIds'>;

export function ok(base: Base, value: number, rest: Partial<ScientificResult> = {}): ScientificResult {
  return { ...base, value, status: 'ok', assumptions: [], warnings: [], calculatedAt: new Date().toISOString(), ...rest };
}

export function notOk(base: Base, status: Exclude<CalculationStatus, 'ok'>, message: string): ScientificResult {
  return { ...base, value: null, status, assumptions: [], warnings: [], calculatedAt: new Date().toISOString(), message };
}

/** Número finito e estritamente positivo. */
export const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
