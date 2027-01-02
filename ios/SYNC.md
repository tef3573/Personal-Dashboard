# Apple Health → Master Vision

The iPhone reads authorized Apple Health samples, including data written by MyFitnessPal, VeSync and other producers. The signed-in companion sends them to the dashboard's Supabase project. No HealthKit data is written back to the phone. No vendor passwords are needed.

## Set up once

1. Confirm that the dashboard uses Supabase project vgfqkphxmvivqnujvhpz. If the project has changed, update the fixed HTTPS URL in CloudSync.swift before building. Use a staging project for tests.
2. Check migration history. Apply only missing migrations in order: 20261229070000_health.sql, 20261229080000_workout_details.sql, 20270102000000_healthkit.sql and 20270102010000_healthkit_sessions.sql. Deploy the database changes before updating the app. Never run the test fixture on a hosted project. Deploy the updated dashboard to the same environment.
3. Open MasterVision.xcodeproj in full Xcode. Resolve the Supabase Swift package. Select a signing team, unique bundle ID, and HealthKit with Background Delivery. Under the MasterVision target's Build Settings, add the user-defined setting MV_SUPABASE_PUBLISHABLE_KEY for Debug and Release. Use the matching sb_publishable_ key only. Never use a secret or service role key.
4. Run on an iPhone. In Apple Health, check that the source apps can write the categories you want and that new entries appear there. The phone needs network access for cloud updates.
5. Open Automatic Apple Health sync. Sign in with the same dashboard account, opt in, then allow the desired read categories in Health. This is independent of the manual activity preview. Stop uploads using Stop cloud sync and sign out. Revoke read permissions separately in Health. Stopping does not erase cloud history.
6. Use Check now. Health Center shows the last successful batch and recent readings. Food & Nutrition shows calories and macros by producer and date. These views refresh every minute while visible and when returning to the tab. A successful check with no readable changes does not update the upload time.

## Boundaries and testing

The initial window starts seven days before first connection. Per-account, per-type cursors resume after each acknowledged page. Reconnection resumes the prior cursor, including changes while paused. HealthKit background delivery is requested hourly. iOS schedules it and locked devices can delay reads. Opening the companion retries pending changes. Test after phone unlock and again with the app in the background. Compare a new meal and weight with their sources, refresh twice and verify no duplicate. Remove a disposable test reading from Health and check it disappears. Test partial permission and sign-out.

Supported types are listed in CloudSync.swift. These include food energy and nutrients, water, weight, BMI, body fat, lean mass, steps, active energy and walking/running distance. Sleep stages, HRV (SDNN), resting heart rate, respiratory rate and workout sessions are included. Routes and vendor-only readings are excluded. Values reflect individual samples, not Apple's merged daily totals. Stable sample IDs prevent repeat delivery. Separate app copies and overlapping XML imports can still duplicate readings. Avoid XML imports for overlapping dates. Sample times use the recorded time zone when available, otherwise the phone's current zone.

For a disposable PostgreSQL test only, run supabase/tests/health.sql followed by supabase/tests/sync.sql in an empty database. The latter tests replay, local dates, account isolation and deletion. No live HealthKit transfer was tested on the command-line-only development Mac.


## Sleep, recovery and workouts

Re-enable automatic sync after upgrading. The expanded scope requires a new opt-in. Allow the desired types in the system Health dialog. Existing accounts retain their original start date and per-type cursors. The new types backfill from that start date where HealthKit permits.

Health Center shows the latest recovery readings and the 10 most recent automatic workout summaries. Time asleep is the union of actual asleep stages during the rolling past 24 hours, including naps. It excludes awake, in-bed and unknown labels. It can differ from an overnight total in Health. A dash means no readable result. Workouts show duration, source, distance and active energy when available. In 12 Week Year, the built-in Physical Health movement tactic receives one credit per completed HealthKit workout in its recorded local week. Pick one tactic per cycle or choose Off. Review lets you exclude duplicate or manually credited sessions. Scores cap at the target. Credit is derived from current records, so deleting a synced workout removes its credit after sync and refresh. Manual counts are independent. Automatic sync sends no GPS routes.

On a test phone, compare an overnight session and a paused workout against Health. Check separate HRV, resting pulse and respiratory values. Verify that a second refresh does not duplicate a session and that deleting a disposable sample removes it on the next successful upload. Check the same after backgrounding, unlocking and reconnecting the phone.
