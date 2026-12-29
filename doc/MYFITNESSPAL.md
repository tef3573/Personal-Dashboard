# #61 · MyFitnessPal through Apple Health

The supported dashboard route is MyFitnessPal → Apple Health → Apple Health export.xml → dashboard preview → optional Supabase import. The activity-only companion XML does not contain nutrition. This flow requires a fresh file for new data.

## Verification

The synthetic fixture originally exposed four skipped measurements. After adding nutrient mappings, the parser retained energy, protein, carbohydrates, total fat, sodium and weight for MyFitnessPal. It kept an equal calorie reading from a second producer separate. An isolated PostgreSQL check using both health migrations and a simulated Supabase transport stored seven records and skipped all seven on retry. The same source, time, label, unit and normalized value are treated as duplicates. Matching food entries with identical data can therefore collapse. Different producers can still overlap. These checks do not verify phone permissions or a live sync.

## Check a real device

1. Review HealthKit Sharing under MyFitnessPal settings, Sharing & Privacy. For existing connections, check MyFitnessPal in Health data access settings. Enable only the categories you want.
2. Pick a recent meal logged after connecting. In Apple Health, inspect Dietary Energy and the relevant nutrients for the MyFitnessPal source. Compare amounts with the meal summary. Exact meal times are not reliable for this comparison.
3. Export from Apple Health and unzip locally. Keep the archive outside the repository. From the app directory with dependencies installed and Node 22.18+, run the following command.

    node tests/check-myfitnesspal.mjs "/local/path/to/export.xml"

The checker reads the export locally and reports MyFitnessPal record counts by supported metric. It neither writes to Supabase nor displays measurement values. Only top-level records are imported. Nested records are counted separately. Counts alone cannot establish accuracy of an individual meal. A missing source can also reflect a different app name or an old export.

The dashboard import button saves supported records from all sources in the file. Do not use it for a read-only check.

[MyFitnessPal connection and sync directions](https://support.myfitnesspal.com/hc/en-us/articles/360032271092-Apple-Health-connection-and-syncing)

Apple Health dietary energy can use Cal. The importer preserves the source unit and treats one Cal as one kcal. The synthetic regression test covers both spellings.
