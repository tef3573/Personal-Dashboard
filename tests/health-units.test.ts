import { standardizeMeasurement, convertStandardUnit } from '../src/health/units.ts';

const mass = standardizeMeasurement(165, 'lb', 'BodyMass');
if (mass.unit !== 'kg' || Math.abs(mass.amount - 74.843) > 0.01) {
  throw new Error(`Mass standardization failed: ${JSON.stringify(mass)}`);
}

const height = standardizeMeasurement(5.5, 'ft', 'Height');
if (height.unit !== 'cm' || height.amount !== 167.64) {
  throw new Error(`Height standardization failed: ${JSON.stringify(height)}`);
}

const energy = standardizeMeasurement(420, 'Cal', 'ActiveEnergyBurned');
if (energy.unit !== 'kcal' || energy.amount !== 420) {
  throw new Error(`Energy standardization failed: ${JSON.stringify(energy)}`);
}

const bmi = standardizeMeasurement(24.2, 'count', 'BodyMassIndex');
if (bmi.unit !== 'count' || bmi.amount !== 24.2) {
  throw new Error(`BMI standardization failed: ${JSON.stringify(bmi)}`);
}

const fat = standardizeMeasurement(28.4, '%', 'BodyFatPercentage');
if (fat.unit !== 'pct' || fat.amount !== 28.4) {
  throw new Error(`Body fat standardization failed: ${JSON.stringify(fat)}`);
}

if (convertStandardUnit(mass.amount, 'kg', 'lb') !== 165) {
  throw new Error('kg -> lb roundtrip failed');
}

console.log('PASS: unit standardization and roundtrip conversions verified.');
