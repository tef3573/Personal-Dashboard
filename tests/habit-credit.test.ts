import assert from 'node:assert/strict';
import { summarizeHabits, completed, toggleDay, type Reading } from '../src/health/habitCredit.ts';

const day = '2027-01-04';
const sleep:Reading = { kind:'sleep', label:'asleep_core', local_day:'2027-01-03', source_id:'watch',
  starts_at:'2027-01-04T04:00Z', ends_at:'2027-01-04T10:00Z', utc_offset_minutes:-300,
  record_key:'hk:sleep',amount:null,duration_seconds:null };
const steps = {...sleep,kind:'quantity',label:'steps',local_day:day,amount:500,record_key:'hk:a'};
const rows = [sleep,{...sleep,record_key:'hk:rem',label:'asleep_rem',starts_at:'2027-01-04T09:00Z',ends_at:'2027-01-04T11:00Z'},
  {...sleep,record_key:'hk:awake',label:'awake',ends_at:'2027-01-04T12:00Z'},
  steps,steps,{...steps,record_key:'hk:b',amount:600},{...steps,source_id:'phone',record_key:'hk:c',amount:950},
  {...steps,record_key:'hk:future',ends_at:'2027-01-10T00:00Z'}, {...steps,record_key:'xml:a'}];
const now = Date.parse('2027-01-05T01:00Z');
assert.deepEqual(summarizeHabits(rows,[day],now).get(day),{sleepMinutes:420,steps:1100,workout:false});
assert.equal(summarizeHabits([{...steps,kind:'workout'}],[day],now).get(day)?.workout,true);
assert.equal(summarizeHabits([sleep],['2027-01-03'],now).get('2027-01-03')?.sleepMinutes,0);
const empty = {days:[] as string[]};
const manual = toggleDay(empty,day,false);
assert(completed(manual,day,true) && completed(manual,day,false));
const skipped = toggleDay(empty,day,true);
assert(!completed(skipped,day,true));
const restored = toggleDay(skipped,day,true);
assert(completed(restored,day,true) && !completed(restored,day,false));

import { withHealthHabits } from '../src/health/habitCredit.ts';
const original = [
  {id:'move', text:'Movement (walk, stretch, or workout)', area:'Physical Health', days:[]},
  {id:'combined', text:'Prioritize sleep & protein/veggies', area:'Physical Health', days:[day]},
];
const migrated = withHealthHabits(original);
assert.equal(migrated.habits.length, 3);
assert.equal(migrated.healthHabits.movement, 'move');
assert.equal(migrated.healthHabits.sleep, migrated.habits[2].id);
assert.deepEqual(migrated.habits[1], original[1]);
assert.deepEqual(withHealthHabits(migrated.habits, migrated.healthHabits), migrated);
assert.equal(withHealthHabits(original, {...migrated.healthHabits,sleep:''}).habits.length, 2);
assert.equal(withHealthHabits(migrated.habits).habits.length, 3);
