import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scan} from '../src/appleHealth.ts';

const sample = readFileSync(new URL('./fixtures/myfitnesspal.xml', import.meta.url),'utf8');
test('MyFitnessPal nutrition, weight, local date and source separation', async()=>{
  const rows=[];
  const counts=await scan(new Blob([sample]),async batch=>rows.push(...batch));
  assert.equal(counts.skipped,0);
  const source=rows.filter(row=>row.source==='MyFitnessPal');
  assert.equal(source.length,6);
  assert.ok(source.every(row=>row.local_day==='2027-01-04'));
  assert.deepEqual(source.slice(0,5).map(r=>[r.label,r.amount,r.unit]),[
    ['dietary_energy',430,'kcal'],['dietary_protein',30,'g'],
    ['dietary_carbohydrates',55,'g'],['dietary_fat_total',10,'g'],['dietary_sodium',250,'mg']
  ]);
  assert.equal(source[5].label,'body_mass');
  assert.ok(Math.abs(source[5].amount-68.0388555)<1e-6);
  assert.equal(rows.filter(r=>r.source==='Another App').length,1);
});

test('reject unsupported nutrient units and retain original measurement',async()=>{
  const rows=[];
  const counts=await scan(new Blob([sample.replace('unit="g" value="30"','unit="oz" value="30"')]),async batch=>rows.push(...batch));
  assert.equal(counts.skipped,1);
  assert.ok(!rows.some(row=>row.label==='dietary_protein'));
  const sodium=rows.find(row=>row.label==='dietary_sodium');
  assert.deepEqual([sodium.raw_value,sodium.raw_unit],[0.25,'g']);
});

test('Apple Health Cal uses the same dietary energy scale as kcal',async()=>{
  const rows=[];
  const xml=sample.replace('unit="kcal"', 'unit="Cal"');
  await scan(new Blob([xml]),async batch=>rows.push(...batch));
  const energy=rows.find(r=>r.source==='MyFitnessPal' && r.label==='dietary_energy');
  assert.deepEqual([energy.raw_unit,energy.amount,energy.unit],['Cal',430,'kcal']);
});
