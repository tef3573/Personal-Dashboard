import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan, saveHealth } from '../src/appleHealth.ts';
import { createClient } from '@supabase/supabase-js';

const dates='sourceName="Watch &amp; Phone" startDate="2027-01-04 20:00:00 -0500" endDate="2027-01-04 20:30:00 -0500"';
const point='<Record '+dates+' type="HKQuantityTypeIdentifierBodyMass" value="100" unit="lb"/>';
const xml=body=>new Blob(['<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE HealthData [<!ELEMENT HealthData ANY>]><HealthData>',body,'</HealthData>']);
const sample=xml(point+'<Workout '+dates+' workoutActivityType="HKWorkoutActivityTypeRunning"><MetadataEntry key="test" value="private"/></Workout>'+
 '<Record '+dates+' type="HKCategoryTypeIdentifierSleepAnalysis" value="HKCategoryValueSleepAnalysisAsleepREM"/>'+
 point.replace('lb','bad')+point.replace('01-04','02-31')+point.replace('BodyMass','Unrecognized'));

test('Apple DTD, offsets, weight, sleep and workout summaries',async()=>{
  const rows=[];
  assert.deepEqual(await scan(sample,async batch=>rows.push(...batch)),{quantity:1,sleep:1,workout:1,skipped:3});
  assert.equal(rows[0].starts_at,'2027-01-05T01:00:00.000Z');
  assert.equal(rows[0].local_day,'2027-01-04');
  assert.equal(rows[0].source,'Watch & Phone');
  assert.equal(rows[0].raw_unit,'lb');
  assert.ok(Math.abs(rows[0].amount-45.359237)<1e-8);
  assert.equal(rows[1].label,'Running');
  assert.equal(rows[2].label,'asleep_rem');
  assert.ok(!JSON.stringify(rows).includes('private'));
});
test('invalid roots, truncation and external entities fail preview',async()=>{
  for(const value of ['<root/>','<HealthData>'+point,'<!DOCTYPE HealthData [<!ENTITY x SYSTEM "file:///test">]><HealthData/>'])
    await assert.rejects(scan(new Blob([value])));
});
test('bounded batches across XML chunks',async()=>{
  const sizes=[];
  await scan(xml(point.repeat(1201)),async batch=>sizes.push(batch.length));
  assert.deepEqual(sizes,[500,500,201]);
});

test('Supabase client requests are scoped, retryable and report partial failures',async()=>{
  const events=new Set(), statuses=[];
  let fail=false, exists=false;
  const db=createClient('https://example.invalid','test',{auth:{persistSession:false},global:{fetch:async(url,options)=>{
    const u=new URL(url), table=u.pathname.split('/').pop();
    const body=options.body && JSON.parse(options.body);
    const reply=value=>Response.json(value);
    if(table==='health_imports'){
      if(options.method==='PATCH'){
        assert.equal(u.searchParams.get('user_id'),'eq.owner');
        statuses.push(body.status);
      }
      return reply({id:'batch'});
    }
    if(table==='health_sources'){
      if(options.method==='GET') return reply({id:'producer'});
      const response=exists?[]:[{id:'producer'}];
      exists=true;
      return reply(response);
    }
    assert.equal(table,'health_events');
    assert.equal(u.searchParams.get('on_conflict'),'user_id,source_id,record_key');
    assert.match(new Headers(options.headers).get('prefer'),/ignore-duplicates/);
    if(fail) return new Response('failed',{status:400});
    const before=events.size;
    for(const row of body){
      assert.equal(row.user_id,'owner');
      assert.equal(row.source_id,'producer');
      assert.equal(row.import_id,'batch');
      events.add(row.record_key);
    }
    return new Response(null,{status:201,headers:{'content-range':'*/'+(events.size-before)}});
  }}});
  assert.deepEqual(await saveHealth(db,'owner',sample),{inserted:3,duplicates:0});
  assert.deepEqual(await saveHealth(db,'owner',sample),{inserted:0,duplicates:3});
  fail=true;
  await assert.rejects(saveHealth(db,'owner',sample));
  assert.deepEqual(statuses,['complete','complete','failed']);
});

test('workout statistics, duration conversion and legacy total precedence', async()=>{
  const rows=[];
  const body='<Workout '+dates+' workoutActivityType="HKWorkoutActivityTypeCycling" duration="25" durationUnit="min" totalEnergyBurned="80" totalEnergyBurnedUnit="kcal">'+
    '<WorkoutStatistics type="HKQuantityTypeIdentifierDistanceCycling" sum="2.5" unit="km"/>'+
    '<WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="100" unit="kcal"/></Workout>';
  await scan(xml(body+body.replace('totalEnergyBurned="80"','totalEnergyBurned="bad"').replace('unit="km"','unit="unknown"')),async b=>rows.push(...b));
  assert.deepEqual(rows.map(r=>[r.duration_seconds,r.distance_m,r.energy_kcal]),[[1500,2500,80],[1500,null,100]]);
});
