// Atividade: ritmo e velocidade de caminhada/corrida (C06) e conversões esportivas (C08).
import { isPos } from './types';
import { KM_PER_MI } from './units';

export type PaceResult =
  | { ok: true; paceMinPerKm: number; speedKmH: number; paceMinPerMi: number; speedMph: number }
  | { ok: false; error: string };

export function paceAndSpeed(distanceKm: number, durationMinutes: number): PaceResult {
  if (!isPos(distanceKm) || !isPos(durationMinutes)) return { ok: false, error: 'Distância e duração precisam ser maiores que zero.' };
  const paceMinPerKm = durationMinutes / distanceKm;
  const speedKmH = distanceKm / (durationMinutes / 60);
  return { ok: true, paceMinPerKm, speedKmH, paceMinPerMi: paceMinPerKm * KM_PER_MI, speedMph: speedKmH / KM_PER_MI };
}

/** Converte minutos decimais em "m:ss" (arredonda segundos só na apresentação). */
export function formatMinSec(minutes: number): string {
  let m = Math.floor(minutes);
  let s = Math.round((minutes - m) * 60);
  if (s === 60) { m += 1; s = 0; }
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Lê "h:mm:ss", "mm:ss" ou minutos ("30" / "30,5"). Retorna minutos ou null. */
export function parseDuration(raw: string): number | null {
  const s = raw.trim();
  if (/^\d+([.,]\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  const parts = s.split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  const [a, b, c] = nums as [number, number, number?];
  if (parts.length === 2) return b < 60 ? a + b / 60 : null;
  return b < 60 && (c ?? 0) < 60 ? a * 60 + b + (c ?? 0) / 60 : null;
}
