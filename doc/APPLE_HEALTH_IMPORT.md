# Apple Health XML import (#57)

## Setup

Install dependencies with npm ci. Apply the reviewed #56 migration (supabase/migrations/20261229070000_health.sql) in staging, followed by supabase/migrations/20261229080000_workout_details.sql (#60) before enabling saves. Use the existing Supabase URL and publishable client key. No service key is needed. The local-only build can preview files without database access.

## Using the importer

1. Unzip the Apple Health archive and choose export.xml in Habits & Wellness → Apple Health. ZIP and export_cda.xml are unsupported.
2. Review the local counts. Only direct Record and Workout children are considered. Other top-level elements, nested metadata, route files and clinical documents are ignored. Invalid or unsupported Record and Workout entries count as skipped.
3. Sign in and choose Import to Supabase to save the supported data. Stay on this page until the saved count appears. The raw file is never sent. The browser reads the file twice, first to check the entire document and then to write batches of up to 500 events. Use a trusted device and HTTPS.
4. If a save fails, earlier batches may remain. Retry the same export. An abruptly closed tab can leave a running job. Dashboard backup and restore do not cover the health tables.

## Scope

The importer handles steps, body mass, body fat percentage, heart rate, resting heart rate, HRV SDNN, active energy, dietary energy, dietary water, walking/running distance and exercise time. Unit mappings live in src/appleHealth.ts. Raw numeric values and units are retained. Sleep includes in-bed, awake and asleep stages. Workout summaries store activity, source, start and end. Optional duration_seconds, distance_m and energy_kcal fields use the source duration and normalized totals. Missing or unsupported values remain null. A valid top-level total takes precedence over nested WorkoutStatistics, otherwise the first recognized distance and active energy sums are used. The importer does not add segments, infer active time from elapsed time or add workout totals to daily measurements. No GPS tracks or tactic credits are imported.

For a companion export, enable Workouts in the iPhone app and save a selected day as XML. Import that file just like an Apple Health export. Record identity remains compatible with #57. Retrying skips matching existing records, including older records missing summary details. There is no automatic backfill. Different source names, activity labels or timestamps can produce separate rows. See ios/README.md for the device checklist.

Each producer is identified by its displayed source name. The XML record key combines kind, label, UTC start/end, canonical value and unit. Identical samples from the same named producer collapse. Renamed producers and overlapping sources may still duplicate activity. This is retry protection only. Cross-source reconciliation and source identity improvements belong to #63–65.

## Checks

Use Node 22.18+ and run node --test tests/appleHealth.test.mjs. Tests use synthetic XML and a mock Supabase transport. Run npm run build to type-check and bundle. Before deploying, use synthetic data to confirm real Supabase authorization, insertion, retry counts and isolation between test accounts. Test a representative export size on the intended device.
