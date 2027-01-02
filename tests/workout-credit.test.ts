import assert from 'node:assert/strict';
import { eligibleWorkouts, weeklyCount, type HealthWorkout } from '../src/health/workoutCredit.ts';

const week = '2027-01-04';
const walk: HealthWorkout = {
  record_key: 'hk:one', label: 'Walking', duration_seconds: 900,
  local_day: week, starts_at: '2027-01-04T14:00Z', ends_at: '2027-01-04T14:15Z',
};
const late = { ...walk, record_key: 'hk:two', local_day: '2027-01-10',
  starts_at: '2027-01-11T03:45Z', ends_at: '2027-01-11T04:00Z' };
const eligible = (rows: HealthWorkout[]) =>
  eligibleWorkouts(rows, week, '2027-01-11', Date.parse('2027-01-11T05:00Z'));
const rows = [walk, walk, late,
  {...walk, record_key:'hk:before', local_day:'2027-01-03'},
  {...walk, record_key:'hk:after', local_day:'2027-01-11'},
  {...walk, record_key:'xml:one'},
  {...walk, record_key:'hk:future', ends_at:'2027-01-11T06:00Z'},
  {...walk, record_key:'hk:invalid', ends_at:walk.starts_at},
  {...walk, record_key:'hk:empty', duration_seconds:0}];
assert.deepEqual(eligible(rows), [walk, late]);
const tactic = {id:'move', logs:{[week]:1}};
for (let poll = 0; poll < 2; poll++) {
  assert.equal(weeklyCount(tactic, week, 'move', eligible(rows).length), 3);
}
assert.equal(weeklyCount(tactic, week, 'move', eligible([walk]).length), 2);
assert.equal(weeklyCount(tactic, week, 'other', 2), 1);
assert.equal(weeklyCount(tactic, week, '', 2), 1);
assert.equal(tactic.logs[week], 1);
