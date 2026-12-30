#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
swiftc -frontend -parse MasterVision/*.swift
swiftc -module-cache-path "$tmp/cache" MasterVision/HealthExport.swift MasterVision/HealthAccess.swift Tests/Authorization.swift -o "$tmp/access"
"$tmp/access"
swiftc -module-cache-path "$tmp/cache" MasterVision/HealthExport.swift Tests/main.swift -o "$tmp/check"
"$tmp/check" > "$tmp/test.xml"
plutil -lint MasterVision/MasterVision.entitlements MasterVision.xcodeproj/project.pbxproj
if [ -f ../src/appleHealth.ts ]; then
  node --input-type=module - "$tmp/test.xml" <<'JS'
import { scan } from '../src/appleHealth.ts';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const rows = [];
const counts = await scan(new Blob([readFileSync(process.argv[2])]), async batch => rows.push(...batch));
assert.equal(counts.quantity,3);
assert.equal(counts.skipped,0);
assert.equal(counts.workout,1);
const workout=rows.pop();
assert.equal(workout.label,'Running');
assert.equal(workout.source,'Watch & Co');
assert.equal(workout.duration_seconds,1650);
assert.equal(workout.energy_kcal,180);
assert.equal(workout.distance_m,3100);
assert.deepEqual(rows.map(x=>x.label),['steps','active_energy','walking_running_distance']);
assert.ok(rows.every(x=>x.amount===42 && x.utc_offset_minutes===-300 && x.source==='Watch & "Test" <Demo>'));
console.log('Swift to dashboard XML round trip passed');
JS
fi
