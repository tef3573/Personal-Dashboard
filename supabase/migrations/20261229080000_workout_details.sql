-- #60. Optional summary fields for workouts. Preserve #56 owner policies.
begin;
alter table public.health_events
  add column duration_seconds numeric,
  add column distance_m numeric,
  add column energy_kcal numeric,
  add constraint workout_fields_only check (
    kind = 'workout' or (duration_seconds is null and distance_m is null and energy_kcal is null)
  ),
  add constraint valid_workout_duration check (duration_seconds > 0 and duration_seconds < 'Infinity'::numeric),
  add constraint valid_workout_distance check (distance_m >= 0 and distance_m < 'Infinity'::numeric),
  add constraint valid_workout_energy check (energy_kcal >= 0 and energy_kcal < 'Infinity'::numeric);
commit;
