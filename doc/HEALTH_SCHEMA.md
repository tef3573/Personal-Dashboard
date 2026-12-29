# Health and wellness storage (#56)

Proposed migration in `supabase/migrations/20261229070000_health.sql`. Health records live outside the dashboard JSON snapshot, so a stale browser save cannot replace imported history. The existing dashboard export and restore do not cover these tables.

## Data flow

1. Parse an export locally or stream authorized samples. Create a health_imports row per attempt. Set status and finished_at together. Keep original files and credentials out of these tables.
2. Resolve health_sources by stable producer key per user. Apple XML and HealthKit are channels. A producer such as VeSync may appear through both. Use a dedicated manual source with a fresh record key for each manual entry and no import ID.
3. Write health_events with an upstream ID when shared across channels. Otherwise derive a stable record key from producer, metric, normalized timestamps, value, unit and available distinguishing metadata. Never use batch ID as identity. On conflict with (user_id, source_id, record_key), ignore exact retries and review conflicting payloads. Preserve first import provenance. Cross-source overlap resolution belongs to #63.
4. Query by kind and local_day. Supply the UTC offset at the start of each event, including daylight saving changes. For sleep crossing midnight use ends_at and the reporting timezone to compute wake day. Resolve overlapping sleep intervals before summing duration.

| Event kind | Meaning of label | Fields |
|---|---|---|
| quantity | Stable metric code such as steps, body_mass, dietary_energy, resting_heart_rate | Canonical amount and unit, optional original value and unit |
| sleep | Stage such as asleep_core or awake | Start and end |
| workout | Activity code | Start and end, ordered health_sets for strength |
| symptom | Symptom code | Optional 0–10 severity and notes |
| appointment | Visit title | Start, optional end and notes |
| victory | Non-scale achievement | Timestamp and optional notes |

Use count, kg, kcal and beats/min respectively for the examples above. The importer must enforce the metric dictionary and conversions (#64). Until then group by both label and unit. No raw XML or aggregate totals are required. Keep independent meal plans in health_meals with optional health_recipes references. A null eaten_at means planned. Do not double count dietary quantities already imported from a food tracker.

## Integration and privacy

Each workout can credit a given tactic once. Resolve tactic_id against the owner's current goals in master_vision_state.data, verify eligibility and derive week_start using the configured cycle before inserting a link (#73). The JSON IDs have no relational foreign key. Reconcile removed tactics and count links separately from manual logs to avoid crediting a retry. Deleting a workout removes its sets and credits.

Owner policies apply to signed-in clients. Use the user's session for reads and writes. Never expose privileged keys in clients. Account deletion cascades to owned data. Removing a referenced source, import or recipe requires first resolving dependents. Plan explicit health export, retention and deletion controls before collecting real data.

## Validation and rollout

Run `psql -X -v ON_ERROR_STOP=1 -d EMPTY_DISPOSABLE_DATABASE -f supabase/tests/health.sql` from the app directory with role creation privileges. The fixture creates mock auth roles, includes the migration and uses synthetic records. Never run the fixture on Supabase.

Apply only the migration to staging first. Verify with two real test sessions and the anonymous client before production. If staging is abandoned, discard the disposable database. After collecting data, prefer a forward migration to dropping tables.
