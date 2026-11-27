# Sugar House

A cloud savings pipeline from opportunity to verified saving, with growth-adjusted verification, leak detection when a saving erodes, and a clear separation between cash banked this fiscal year and annualised run-rate.

![Screenshot](apps/sugar-house/docs/screenshot.png)


## This repository

```text
apps/sugar-house/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem and FinOps standard

Finance announces a 20% cloud cost target. Engineering logs savings opportunities, some stall after approval, a few revert after incidents, and organic usage growth quietly eats the rest. Sugar House implements FinOps Foundation cost-avoidance and rate-optimisation reconciliation:

- **Risk-weighted pipeline**: Identified (25%), Approved (60%), Implemented (90%), Verified (100% verified value), Reverted (0%).
- **Growth-adjusted saving**: `expected − actual`, where `expected = baselineMonthly × usage / baselineUsage`. Both nominal reduction and growth-adjusted avoidance are reported.
- **Verification gate**: Requires 2 full calendar months after implementation; verified monthly saving is capped at 125% of estimate and service baseline.
- **Leak detection**: Latest month below 70% of verified draws steam; two consecutive leak months propose reverting the stage.

## What it looks like

The centrepiece is a warm-lamplight maple-sugar-house evaporator with four copper pans (Sap tank, Flue pan, Syrup pan, Finishing pan), glowing connecting pipes, rising steam plumes for leaks, draw-off bottles for FY cash banked, and a sight glass tracking run-rate against the annual target. Lenses switch between Stage, Service, Kind, Owner, and Confidence; ViewToggle opens an accessible table; `?nowebgl` and `prefers-reduced-motion` render a complete static SVG fallback. Tools: **Sap book**, **Draw-off valve**, **Sight glass**, **Syrup ledger**, and **Invoice import**.

## Prerequisites

- Microsoft Fabric workspace on a capacity with the Fabric Apps workload enabled
- Workspace Edit permission
- Node.js 20+

## Run locally

```bash
# From repo root
npm install

# Demo mode (in-memory store, deterministic seed, persona switcher)
cd apps/sugar-house
npm run dev

# Connected to Fabric
npm run dev:fabric
```

## Deploy

```bash
cd apps/sugar-house
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/sugar-house
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Clara Vance`, FinOps lead) is the admin role in demo mode; in Fabric, assign the FinOps lead admin status via the `Person` table.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `SavingsTarget` | FY annual target, baseline spend & usage | Read all authenticated; write restricted to `claims.sub.eq(item.leadSub)` |
| `Opportunity` | Savings opportunity across 5 stages | Read all authenticated; write restricted to `claims.sub.eq(item.ownerSub)` |
| `CostReading` | Monthly service actual spend & usage | Read all authenticated; admin-gated in domain functions |

Pure rules live in `src/domain/rules.ts` with thresholds in `src/domain/config.ts`. All store access goes through `src/domain/store.ts`.

## Known limits

- Verification and CSV import admin checks are enforced in `src/domain/store.ts` (GraphQL row policies cannot express cross-owner admin verification without a lead role claim).
- Service baselines are configured in `src/domain/config.ts`.

## Later

- Automated cloud billing export connector (FOCUS CSV)
- Slack/Teams webhook notifications for two-month leak streaks

## Gallery

- **Title:** 12 Days of Fabric Apps: Day 11.5 – Sugar House
- **Blurb:** Finance sets a 20% cloud savings target, yet nobody can reconcile identified ideas to what actually left the bill. Sugar House models your FinOps pipeline as a maple-sugar-house evaporator: four copper pans track risk-weighted savings from sap tank to finishing pan, steam plumes expose eroded savings, draw-off bottles count cash banked this year, and a sight glass measures run-rate against target. Built on Microsoft Fabric Apps with growth-adjusted verification, CSV invoice import, and leak detection for AI at Work.
- **Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
