import { standardizeMeasurement } from "./units.ts";
import { buildDedupKey, deduplicateHealthEvents, normalizeHealthSource } from "./dedup.ts";
import { SaxesParser } from 'saxes';
import type { SupabaseClient } from '@supabase/supabase-js';

type Metric = [string, string, Record<string, number>];
const grams = {g:1, mg:0.001};
const milligrams = {mg:1, g:1000};
const calories = {kcal:1,kJ:1/4.184,Cal:1};
const metrics = new Map<string, Metric>([
  ['StepCount', ['steps', 'count', {count:1}]],
  ['BodyMass', ['body_mass', 'kg', {kg:1, lb:0.45359237, g:0.001}]],
  ['BodyFatPercentage', ['body_fat', '%', {'%':1}]],
  ['HeartRate', ['heart_rate', 'beats/min', {'count/min':1}]],
  ['RestingHeartRate', ['resting_heart_rate', 'beats/min', {'count/min':1}]],
  ['HeartRateVariabilitySDNN', ['hrv_sdnn', 'ms', {ms:1}]],
  ['ActiveEnergyBurned', ['active_energy', 'kcal', calories]],
  ['DietaryEnergyConsumed', ['dietary_energy', 'kcal', calories]],
  ['DietaryProtein', ['dietary_protein', 'g', grams]],
  ['DietaryCarbohydrates', ['dietary_carbohydrates', 'g', grams]],
  ['DietaryFatTotal', ['dietary_fat_total', 'g', grams]],
  ['DietaryFatSaturated', ['dietary_fat_saturated', 'g', grams]],
  ['DietaryFatMonounsaturated', ['dietary_fat_monounsaturated', 'g', grams]],
  ['DietaryFatPolyunsaturated', ['dietary_fat_polyunsaturated', 'g', grams]],
  ['DietarySugar', ['dietary_sugar', 'g', grams]],
  ['DietaryFiber', ['dietary_fiber', 'g', grams]],
  ['DietarySodium', ['dietary_sodium', 'mg', milligrams]],
  ['DietaryPotassium', ['dietary_potassium', 'mg', milligrams]],
  ['DietaryCholesterol', ['dietary_cholesterol', 'mg', milligrams]],
  ['DietaryCalcium', ['dietary_calcium', 'mg', milligrams]],
  ['DietaryIron', ['dietary_iron', 'mg', milligrams]],
  ['DietaryVitaminC', ['dietary_vitamin_c', 'mg', milligrams]],
  ['DietaryWater', ['water', 'mL', {mL:1,L:1000,'fl_oz_us':29.5735295625}]],
  ['DistanceWalkingRunning', ['walking_running_distance','m',{m:1,km:1000,mi:1609.344}]],
  ['AppleExerciseTime', ['exercise_time','min',{min:1,s:1/60}]],
]);
const stages = new Map(['InBed','Asleep','Awake','AsleepCore','AsleepDeep','AsleepREM','AsleepUnspecified']
  .map(s => ['HKCategoryValueSleepAnalysis'+s, s.replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase()] as const));

function timestamp(input: string) {
  const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) ([+-])(\d\d)(\d\d)$/.exec(input);
  if (!m || +m[5]>59 || +m[4]>14) return;
  const offset = (+m[4]*60 + +m[5]) * (m[3]==='-'?-1:1);
  const wall = m[1]+'T'+m[2];
  const date = new Date(wall+'Z');
  if (Math.abs(offset)>840 || !Number.isFinite(+date) || date.toISOString().slice(0,19)!==wall) return;
  return {day:m[1], offset, iso:new Date(+date-offset*60000).toISOString()};
}

function converted(value: string, unit: string, factors: Record<string,number>) {
  if (!Object.hasOwn(factors,unit) || !/^\d+(\.\d+)?([Ee][+-]?\d+)?$/.test(value)) return null;
  const result = Number(value)*factors[unit];
  return Number.isFinite(result) ? result : null;
}

const distances = {m:1,km:1000,mi:1609.344,yd:0.9144,ft:0.3048};

function decode(name:string, a:Record<string,string>) {
  const start = timestamp(a.startDate), end = timestamp(a.endDate);
  const source = a.sourceName?.trim();
  if (!start || !end || end.iso<start.iso || !source || source.length>256) return;
  const common = {duration_seconds:null, distance_m:null, energy_kcal:null, source, starts_at:start.iso, ends_at:end.iso, local_day:start.day, utc_offset_minutes:start.offset};
  const empty = {amount:null, unit:null, raw_value:null, raw_unit:null};
  if (name==='Workout') {
    const label = /^HKWorkoutActivityType([A-Za-z0-9]+)$/.exec(a.workoutActivityType)?.[1];
    if (label && end.iso>start.iso) {
      const duration = converted(a.duration,a.durationUnit,{s:1,sec:1,min:60,h:3600,hr:3600});
      return {...common,...empty,kind:'workout',label,
        duration_seconds:duration || null,
        distance_m:converted(a.totalDistance,a.totalDistanceUnit,distances),
        energy_kcal:converted(a.totalEnergyBurned,a.totalEnergyBurnedUnit,calories)};
    }
    return;
  }
  if (a.type==='HKCategoryTypeIdentifierSleepAnalysis') {
    const label = stages.get(a.value);
    if (label && end.iso>start.iso) return {...common,...empty,kind:'sleep',label};
    return;
  }
  if (!a.type?.startsWith('HKQuantityTypeIdentifier')) return;
  const metric = metrics.get(a.type.slice('HKQuantityTypeIdentifier'.length));
  if (!metric || !Object.hasOwn(metric[2],a.unit) || !/^\d+(\.\d+)?([Ee][+-]?\d+)?$/.test(a.value)) return;
  const raw = Number(a.value), amount = raw * metric[2][a.unit];
  if (!Number.isFinite(amount)) return;
  return {...common,kind:'quantity',label:metric[0],amount,unit:metric[1],raw_value:raw,raw_unit:a.unit};
}

type Sample = NonNullable<ReturnType<typeof decode>>;
export type Preview = {quantity:number; sleep:number; workout:number; skipped:number};
export async function scan(file:Blob, consume?: (rows:Sample[])=>Promise<void>, progress?:(percent:number)=>void) {
  const counts:Preview = {quantity:0,sleep:0,workout:0,skipped:0};
  const xml = new SaxesParser({xmlns:false});
  let depth=0, batch:Sample[]=[];
  xml.on('doctype', d => {
    if (/<!ENTITY|\b(SYSTEM|PUBLIC)\s+["']/i.test(d)) throw Error('Unsafe DTD');
  });
  let workout: Record<string,string> | undefined;
  function accept(name:string, attributes:Record<string,string>) {
    const row=decode(name,attributes);
    if (!row) { counts.skipped++; return; }
    counts[row.kind as keyof Preview]++;
    if (consume) batch.push(row);
  }
  xml.on('opentag', tag=>{
    if (++depth===1 && tag.name!=='HealthData') throw Error('Expected HealthData');
    if (depth===2 && tag.name==='Record') accept(tag.name,tag.attributes);
    if (depth===2 && tag.name==='Workout') workout={...tag.attributes};
    if (depth!==3 || !workout || tag.name!=='WorkoutStatistics') return;
    const {type,sum,unit}=tag.attributes;
    // Prefer a valid top-level total. Never add it to the nested summary.
    if (type==='HKQuantityTypeIdentifierActiveEnergyBurned' &&
        converted(workout.totalEnergyBurned,workout.totalEnergyBurnedUnit,calories)===null) {
      workout.totalEnergyBurned=sum;
      workout.totalEnergyBurnedUnit=unit;
    }
    if (/^HKQuantityTypeIdentifierDistance(WalkingRunning|Cycling|Swimming|Wheelchair|DownhillSnowSports|Rowing|PaddleSports|SkatingSports|CrossCountrySkiing)$/.test(type) &&
        converted(workout.totalDistance,workout.totalDistanceUnit,distances)===null) {
      workout.totalDistance=sum;
      workout.totalDistanceUnit=unit;
    }
  });
  xml.on('closetag',()=>{
    if (depth===2 && workout) {
      accept('Workout',workout);
      workout=undefined;
    }
    depth--;
  });
  const decoder=new TextDecoder('utf-8',{fatal:true});
  const size=65536;
  for(let i=0;i<file.size;i+=size){
    xml.write(decoder.decode(await file.slice(i,i+size).arrayBuffer(),{stream:true}));
    while(consume && batch.length>=500) await consume(batch.splice(0,500));
    progress?.(Math.floor(Math.min(i+size,file.size)*100/file.size));
  }
  xml.write(decoder.decode()).close();
  if(consume && batch.length) await consume(batch);
  return counts;
}

export async function saveHealth(db:SupabaseClient,user_id:string,file:Blob,progress?:(p:number)=>void) {
  const started_at=new Date().toISOString();
  const {data:job,error}=await db.from('health_imports').insert({user_id,channel:'apple_xml',started_at}).select('id').single();
  if(error || !job) throw Error('start');
  const sources=new Map<string,string>();
  let inserted=0, duplicates=0;
  const finish=async(status:string)=>{
    const result=await db.from('health_imports').update({status,finished_at:new Date().toISOString()})
      .eq('user_id',user_id).eq('id',job.id).select('id').single();
    if(result.error) throw Error('finish');
  };
  try {
    await scan(file,async batch=>{
      for(const source of new Set(batch.map(x=>x.source))){
        if(sources.has(source)) continue;
        const source_key='apple:'+source;
        const {data,error}=await db.from('health_sources').upsert({user_id,source_key,display_name:source},
          {onConflict:'user_id,source_key',ignoreDuplicates:true}).select('id');
        if(error) throw error;
        const id=data?.[0]?.id ?? (await db.from('health_sources').select('id').eq('user_id',user_id).eq('source_key',source_key).single()).data?.id;
        if(!id) throw Error('source');
        sources.set(source,id);
      }
      const prepared=await Promise.all(batch.map(async({source,...sample})=>{
        const identity=JSON.stringify([sample.kind,sample.label,sample.starts_at,sample.ends_at,sample.amount,sample.unit]);
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
        const record_key='xml1:'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
        const rawNumericVal=typeof sample.amount==='number'?sample.amount:Number(sample.amount??0);
        const standardized=sample.unit?standardizeMeasurement(rawNumericVal,String(sample.unit),String(sample.label??sample.kind)):null;
        const numericVal=standardized?standardized.amount:rawNumericVal;
        if(standardized){sample.amount=standardized.amount;sample.unit=standardized.unit;}
        const candidate={
          userId:user_id,
          metricType:String(sample.label??sample.kind),
          source:normalizeHealthSource(source),
          recordedAt:String(sample.starts_at),
          value:Number.isFinite(numericVal)?numericVal:0,
          bucketMinutes:sample.kind==='workout'?5:1440,
        };
        const dedup_key=buildDedupKey(candidate);
        return {candidate,row:{...sample,user_id,import_id:job.id,source_id:sources.get(source),record_key,dedup_key}};
      }));
      const deduped=deduplicateHealthEvents(prepared.map(p=>p.candidate));
      const alternatesByKey=new Map<string,Set<string>>();
      for(const dup of deduped.duplicates){
        const k=buildDedupKey(dup.kept);
        const s=alternatesByKey.get(k)??new Set<string>();
        s.add(dup.dropped.source);
        alternatesByKey.set(k,s);
      }
      const winnerByKey=new Map<string,string>();
      for(const win of deduped.unique){
        winnerByKey.set(buildDedupKey(win),win.source);
      }
      const rowsByKey=new Map<string,(typeof prepared)[number]["row"]&{alternate_sources:string[]}>();
      for(const item of prepared){
        const k=item.row.dedup_key;
        const winnerSource=winnerByKey.get(k);
        if(winnerSource && normalizeHealthSource(item.source)!==winnerSource) continue;
        if(!rowsByKey.has(k)){
          rowsByKey.set(k,{...item.row,alternate_sources:Array.from(alternatesByKey.get(k)??[])});
        }
      }
      const rows=Array.from(rowsByKey.values());
      const batchDupCount=prepared.length-rows.length;
      const result=await db.from('health_events').upsert(rows,{onConflict:'user_id,dedup_key',ignoreDuplicates:false,count:'exact'});
      if(result.error || result.count===null) throw Error('events');
      inserted+=result.count;
      duplicates+=batchDupCount;
    },progress);
    await finish('complete');
    return {inserted,duplicates};
  } catch(e) {
    await finish('failed').catch(()=>{});
    throw e;
  }
}
