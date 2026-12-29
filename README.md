# Master Vision OS · v0.1

Personal operating system for Tanesha. The first release is a local-first React + TypeScript prototype: Command Center, four 12-week cycles, weekly tactics and reviews, daily habits, journal, side quests, calendar, and settings/backup.

## Run locally

Install Node.js 22 or newer, then in this folder run `npm ci` and `npm run dev`. Open the local URL printed by Vite. `npm run build` creates the deployable `dist/` folder and a standalone HTML copy in its parent directory; `npm run preview` serves the build. A standalone HTML preview is delivered separately. The included smoke test was run on Linux using Playwright and `@sparticuz/chromium` (optional test-only packages, not part of the application dependencies); run a preview server on port 4173 before executing it.

## Data and installation

Personal records are stored in browser localStorage, with JSON export and validated restore. They are **not encrypted, cloud-synced, or backed up automatically**. Data is scoped to the browser and origin; export/import to transfer between deployments. Keep backups private. The static app can be hosted on HTTPS (or localhost) with its manifest and service worker to support offline operation and installation in compatible browsers. Hosting and native packaging are not configured.

## Planning decisions

Cycle 1 starts January 4, 2027 (editable); each 12-week cycle is separated by one review week. Execution score = completed planned tactic units, capped at each weekly target, divided by total planned units. It is not a measure of self-worth. Starter habits and Q1 goals are editable via addition/removal; the side quests are seeded from the user's 2027 plan. Daily tracker completion and goal tactic logging are separate in v0.1. No academic grades, financial balances, medical details, or private diary entries are preloaded.

## Next increments

Academic grading and early warning, richer edit flows, linked tactic/habit completion, health and recipe modules, career/service/project pipeline, finance ledger, secure sync/authentication and optional calendar/Notion integration. No live services or credentials are connected.
# Personal-Dashboard
