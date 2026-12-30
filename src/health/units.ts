export type StandardUnit = 'kg' | 'cm' | 'm' | 'in' | 'kcal' | 'pct' | 'count';

export interface StandardizedMeasurement {
  amount: number;
  unit: StandardUnit;
  rawValue: number;
  rawUnit: string;
}

const LB_TO_KG = 0.45359237;
const FT_TO_CM = 30.48;
const IN_TO_CM = 2.54;
const M_TO_CM = 100;

function round(n: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

export function standardizeMeasurement(
  value: number,
  rawUnit: string | null | undefined,
  metricKindOrLabel?: string
): StandardizedMeasurement {
  const unitStr = (rawUnit ?? '').trim();
  const u = unitStr.toLowerCase();
  const kind = (metricKindOrLabel ?? '').toLowerCase();

  if (!Number.isFinite(value)) {
    throw new Error(`Invalid measurement value: ${value}`);
  }

  // Mass -> kg
  if (u === 'kg' || u === 'kilogram' || u === 'kilograms') {
    return { amount: round(value, 3), unit: 'kg', rawValue: value, rawUnit: unitStr || 'kg' };
  }
  if (u === 'lb' || u === 'lbs' || u === 'pound' || u === 'pounds') {
    return { amount: round(value * LB_TO_KG, 3), unit: 'kg', rawValue: value, rawUnit: unitStr || 'lb' };
  }

  // Height / length -> cm (with explicit 'in' / 'm' support if requested)
  if (u === 'cm' || u === 'centimeter' || u === 'centimeters') {
    return { amount: round(value, 2), unit: 'cm', rawValue: value, rawUnit: unitStr || 'cm' };
  }
  if (u === 'm' || u === 'meter' || u === 'meters') {
    return { amount: round(value * M_TO_CM, 2), unit: 'cm', rawValue: value, rawUnit: unitStr || 'm' };
  }
  if (u === 'ft' || u === 'foot' || u === 'feet') {
    return { amount: round(value * FT_TO_CM, 2), unit: 'cm', rawValue: value, rawUnit: unitStr || 'ft' };
  }
  if (u === 'in' || u === 'inch' || u === 'inches') {
    return { amount: round(value * IN_TO_CM, 2), unit: 'cm', rawValue: value, rawUnit: unitStr || 'in' };
  }

  // Energy -> kcal (fixes Apple Health 'Cal' vs 'kcal')
  if (u === 'kcal' || u === 'cal' || u === 'calorie' || u === 'calories') {
    return { amount: round(value, 2), unit: 'kcal', rawValue: value, rawUnit: unitStr || 'kcal' };
  }
  if (u === 'kj' || u === 'kilojoule' || u === 'kilojoules') {
    return { amount: round(value / 4.184, 2), unit: 'kcal', rawValue: value, rawUnit: unitStr || 'kJ' };
  }

  // Percentage (e.g. Body Fat %)
  if (u === '%' || u === 'percent' || u === 'pct') {
    const normalizedPct = value <= 1 && kind.includes('fat') ? round(value * 100, 2) : round(value, 2);
    return { amount: normalizedPct, unit: 'pct', rawValue: value, rawUnit: unitStr || '%' };
  }

  // Counts / dimensionless (e.g. BMI, steps)
  if (u === 'count' || u === '' || u === 'bmi') {
    return { amount: round(value, 3), unit: 'count', rawValue: value, rawUnit: unitStr || 'count' };
  }

  throw new Error(`Unsupported measurement unit "${rawUnit}" for ${metricKindOrLabel ?? 'metric'}`);
}

export function convertStandardUnit(
  amount: number,
  from: StandardUnit,
  to: 'kg' | 'lb' | 'cm' | 'in' | 'kcal' | 'pct' | 'count'
): number {
  if (from === to) return amount;
  if (from === 'kg' && to === 'lb') return round(amount / LB_TO_KG, 2);
  if (from === 'cm' && to === 'in') return round(amount / IN_TO_CM, 2);
  throw new Error(`Cannot convert from ${from} to ${to}`);
}
