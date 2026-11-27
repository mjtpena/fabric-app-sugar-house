import { RuleError } from '@x10/shared/data';

import type { CostReading, Opportunity, OpportunityStage, SavingsTarget } from '../model';
import {
  CONSECUTIVE_LEAKS_FOR_REVERT,
  KNOWN_SERVICES,
  LEAK_THRESHOLD,
  MIN_MONTHS_AFTER,
  SERVICE_BASELINES,
  STAGE_PROB,
  STALE_APPROVED_DAYS,
  VERIFY_CAP,
} from './config';

export interface MonthlySavingCalc {
  month: string;
  service: string;
  actualUsd: number;
  usage: number;
  expectedUsd: number;
  nominalSavingUsd: number;
  adjustedSavingUsd: number;
}

export interface VerificationResult {
  eligible: boolean;
  eligibleOn: string;
  fullMonthsElapsed: number;
  rawMeanUsd: number;
  verifiedMonthlyUsd: number;
  wasCapped: boolean;
  capReason: string | null;
  monthsUsed: MonthlySavingCalc[];
}

export interface LeakStatus {
  opportunityId: string;
  isLeaking: boolean;
  leakUsd: number;
  latestAttributedUsd: number;
  verifiedMonthlyUsd: number;
  ratio: number;
  consecutiveLeakMonths: number;
  proposeRevert: boolean;
}

export interface TargetSummary {
  annualTargetUsd: number;
  runRateUsd: number;
  riskWeightedPipelineMonthlyUsd: number;
  riskWeightedPipelineAnnualUsd: number;
  cashInFyUsd: number;
  coveragePct: number;
  gapUsd: number;
  stageTotalsMonthly: Record<OpportunityStage, number>;
  totalLeakMonthlyUsd: number;
}

export interface TodayItem {
  id: string;
  opportunityId?: string;
  title: string;
  detail: string;
  severity: 'bad' | 'warn' | 'info';
  kind: 'leak' | 'stale_approved' | 'awaiting_verification' | 'target_gap';
}

export interface CsvRowError {
  line: number;
  raw: string;
  reason: string;
}

export interface CsvParseResult {
  valid: Array<{ month: string; service: string; actualUsd: number; usage: number }>;
  errors: CsvRowError[];
}

/** Rule 1: Risk-weighted monthly pipeline value for a single opportunity. */
export function riskWeightedMonthly(opp: Opportunity): number {
  if (opp.stage === 'verified') return Math.max(0, opp.verifiedMonthlyUsd ?? 0);
  if (opp.stage === 'reverted') return 0;
  return round2(opp.estMonthlyUsd * (opp.confidencePct / 100) * STAGE_PROB[opp.stage]);
}

/** Baseline monthly spend & usage for a service, falling back to proportional share of target. */
export function getServiceBaseline(
  service: string,
  target?: SavingsTarget,
): { baselineMonthlyUsd: number; baselineUsage: number } {
  const known = SERVICE_BASELINES[service];
  if (known) return { baselineMonthlyUsd: known.baselineMonthlyUsd, baselineUsage: known.baselineUsage };
  const count = Math.max(1, KNOWN_SERVICES.length);
  return {
    baselineMonthlyUsd: target ? target.baselineMonthlyUsd / count : 35_000,
    baselineUsage: target ? target.baselineUsage / count : 1000,
  };
}

/**
 * Rule 2: Growth-adjusted saving for a single monthly reading.
 * expected = baselineMonthly(service) * (usage / baselineUsage)
 * adjustedSaving = expected - actual (avoidance + reduction)
 * nominalSaving = baselineMonthly(service) - actual (nominal reduction)
 */
export function computeMonthlySaving(
  reading: Pick<CostReading, 'month' | 'service' | 'actualUsd' | 'usage'>,
  baselineMonthlyUsd: number,
  baselineUsage: number,
): MonthlySavingCalc {
  const safeBaseUsage = baselineUsage > 0 ? baselineUsage : 1;
  const expectedUsd = round2(baselineMonthlyUsd * (reading.usage / safeBaseUsage));
  const nominalSavingUsd = round2(baselineMonthlyUsd - reading.actualUsd);
  const adjustedSavingUsd = round2(expectedUsd - reading.actualUsd);
  return {
    month: reading.month,
    service: reading.service,
    actualUsd: reading.actualUsd,
    usage: reading.usage,
    expectedUsd,
    nominalSavingUsd,
    adjustedSavingUsd,
  };
}

/** Calendar months elapsed between two ISO dates (full months). */
export function fullMonthsBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso);
  const b = new Date(toIso);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

/** ISO date string (YYYY-MM-DD) when verification becomes possible. */
export function verificationEligibleDate(implementedOnIso: string): string {
  const d = new Date(implementedOnIso);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + MIN_MONTHS_AFTER, d.getUTCDate()));
  return target.toISOString().slice(0, 10);
}

/**
 * Attribute a service's monthly adjusted saving across active (implemented/verified) opportunities
 * on that service in proportion to their estimated monthly savings.
 */
export function attributeServiceSavingForMonth(
  opp: Opportunity,
  allOpps: Opportunity[],
  serviceAdjustedSavingUsd: number,
  monthIso: string,
): number {
  const monthStart = monthIso.slice(0, 7);
  const active = allOpps.filter(
    (o) =>
      o.service === opp.service &&
      (o.stage === 'implemented' || o.stage === 'verified') &&
      o.implementedOn &&
      o.implementedOn.slice(0, 7) <= monthStart,
  );
  if (!active.some((o) => o.id === opp.id)) return 0;
  const totalEst = active.reduce((s, o) => s + Math.max(1, o.estMonthlyUsd), 0);
  if (totalEst <= 0) return 0;
  return round2(serviceAdjustedSavingUsd * (Math.max(1, opp.estMonthlyUsd) / totalEst));
}

/**
 * Rule 3: Evaluate verification eligibility and compute capped verified monthly saving.
 */
export function evaluateVerification(
  opp: Opportunity,
  allOpps: Opportunity[],
  readings: CostReading[],
  nowIso: string,
  target?: SavingsTarget,
): VerificationResult {
  if (!opp.implementedOn) {
    throw new RuleError('Opportunity must be implemented before it can be verified.');
  }
  const fullMonthsElapsed = fullMonthsBetween(opp.implementedOn, nowIso);
  const eligibleOn = verificationEligibleDate(opp.implementedOn);
  const eligible = fullMonthsElapsed >= MIN_MONTHS_AFTER;

  const base = getServiceBaseline(opp.service, target);
  const implYm = opp.implementedOn.slice(0, 7);
  const serviceReadings = readings
    .filter((r) => r.service === opp.service && r.month.slice(0, 7) >= implYm)
    .sort((a, b) => a.month.localeCompare(b.month));

  const monthsUsed = serviceReadings.map((r) => computeMonthlySaving(r, base.baselineMonthlyUsd, base.baselineUsage));
  const attributed = monthsUsed.map((m) =>
    attributeServiceSavingForMonth(opp, allOpps, m.adjustedSavingUsd, m.month),
  );
  const rawMeanUsd =
    attributed.length > 0 ? round2(attributed.reduce((s, v) => s + v, 0) / attributed.length) : 0;

  const estCap = round2(opp.estMonthlyUsd * VERIFY_CAP);
  const serviceCap = round2(base.baselineMonthlyUsd);
  let verifiedMonthlyUsd = Math.max(0, rawMeanUsd);
  let wasCapped = false;
  let capReason: string | null = null;

  if (verifiedMonthlyUsd > estCap) {
    verifiedMonthlyUsd = estCap;
    wasCapped = true;
    capReason = `Capped at ${Math.round(VERIFY_CAP * 100)}% of estimate ($${estCap.toLocaleString()}/mo)`;
  }
  if (verifiedMonthlyUsd > serviceCap) {
    verifiedMonthlyUsd = serviceCap;
    wasCapped = true;
    capReason = `Capped at ${opp.service} baseline spend ($${serviceCap.toLocaleString()}/mo)`;
  }

  return {
    eligible,
    eligibleOn,
    fullMonthsElapsed,
    rawMeanUsd,
    verifiedMonthlyUsd,
    wasCapped,
    capReason,
    monthsUsed,
  };
}

/**
 * Rule 4: Leak detection for a verified opportunity.
 * If latest month attributed adjusted saving < LEAK_THRESHOLD (70%) of verifiedMonthlyUsd,
 * difference is the leak; two consecutive leaks propose reverting the stage.
 */
export function detectLeak(
  opp: Opportunity,
  allOpps: Opportunity[],
  readings: CostReading[],
  target?: SavingsTarget,
): LeakStatus {
  const verified = opp.verifiedMonthlyUsd ?? 0;
  if (opp.stage !== 'verified' || verified <= 0) {
    return {
      opportunityId: opp.id,
      isLeaking: false,
      leakUsd: 0,
      latestAttributedUsd: 0,
      verifiedMonthlyUsd: verified,
      ratio: 1,
      consecutiveLeakMonths: 0,
      proposeRevert: false,
    };
  }
  const base = getServiceBaseline(opp.service, target);
  const serviceReadings = readings
    .filter((r) => r.service === opp.service)
    .sort((a, b) => a.month.localeCompare(b.month));

  if (serviceReadings.length === 0) {
    return {
      opportunityId: opp.id,
      isLeaking: false,
      leakUsd: 0,
      latestAttributedUsd: verified,
      verifiedMonthlyUsd: verified,
      ratio: 1,
      consecutiveLeakMonths: 0,
      proposeRevert: false,
    };
  }

  const threshold = verified * LEAK_THRESHOLD;
  let consecutive = 0;
  let latestAttributedUsd = 0;

  for (let i = serviceReadings.length - 1; i >= 0; i--) {
    const r = serviceReadings[i];
    const calc = computeMonthlySaving(r, base.baselineMonthlyUsd, base.baselineUsage);
    const attr = attributeServiceSavingForMonth(opp, allOpps, calc.adjustedSavingUsd, r.month);
    if (i === serviceReadings.length - 1) latestAttributedUsd = attr;
    if (attr < threshold) {
      consecutive += 1;
    } else {
      break;
    }
  }

  const isLeaking = latestAttributedUsd < threshold;
  const leakUsd = isLeaking ? round2(Math.max(0, verified - Math.max(0, latestAttributedUsd))) : 0;
  const ratio = verified > 0 ? round2(latestAttributedUsd / verified) : 1;

  return {
    opportunityId: opp.id,
    isLeaking,
    leakUsd,
    latestAttributedUsd,
    verifiedMonthlyUsd: verified,
    ratio,
    consecutiveLeakMonths: consecutive,
    proposeRevert: consecutive >= CONSECUTIVE_LEAKS_FOR_REVERT,
  };
}

/**
 * Rule 5: Target maths — run-rate, cash in FY, coverage, gap, and per-stage monthly totals.
 */
export function computeTargetSummary(
  target: SavingsTarget,
  opps: Opportunity[],
  readings: CostReading[],
): TargetSummary {
  const stageTotalsMonthly: Record<OpportunityStage, number> = {
    identified: 0,
    approved: 0,
    implemented: 0,
    verified: 0,
    reverted: 0,
  };

  for (const o of opps) {
    stageTotalsMonthly[o.stage] = round2(stageTotalsMonthly[o.stage] + riskWeightedMonthly(o));
  }

  const runRateUsd = round2(12 * stageTotalsMonthly.verified);
  const riskWeightedPipelineMonthlyUsd = round2(
    stageTotalsMonthly.identified + stageTotalsMonthly.approved + stageTotalsMonthly.implemented,
  );
  const riskWeightedPipelineAnnualUsd = round2(12 * riskWeightedPipelineMonthlyUsd);

  // Cash in FY = sum of monthly adjusted savings since implementation across active items
  let cashInFyUsd = 0;
  const months = Array.from(new Set(readings.map((r) => r.month))).sort();
  for (const m of months) {
    const monthReadings = readings.filter((r) => r.month === m);
    for (const r of monthReadings) {
      const base = getServiceBaseline(r.service, target);
      const calc = computeMonthlySaving(r, base.baselineMonthlyUsd, base.baselineUsage);
      const activeForService = opps.filter(
        (o) =>
          o.service === r.service &&
          (o.stage === 'implemented' || o.stage === 'verified') &&
          o.implementedOn &&
          o.implementedOn.slice(0, 7) <= m.slice(0, 7),
      );
      if (activeForService.length > 0 && calc.adjustedSavingUsd > 0) {
        cashInFyUsd += calc.adjustedSavingUsd;
      }
    }
  }
  cashInFyUsd = round2(cashInFyUsd);

  const totalProjected = runRateUsd + riskWeightedPipelineAnnualUsd;
  const coveragePct = target.annualTargetUsd > 0 ? round2((totalProjected / target.annualTargetUsd) * 100) : 0;
  const gapUsd = round2(Math.max(0, target.annualTargetUsd - totalProjected));

  const totalLeakMonthlyUsd = round2(
    opps.reduce((sum, o) => sum + detectLeak(o, opps, readings, target).leakUsd, 0),
  );

  return {
    annualTargetUsd: target.annualTargetUsd,
    runRateUsd,
    riskWeightedPipelineMonthlyUsd,
    riskWeightedPipelineAnnualUsd,
    cashInFyUsd,
    coveragePct,
    gapUsd,
    stageTotalsMonthly,
    totalLeakMonthlyUsd,
  };
}

/** Build monthly cash vs run-rate series for Syrup Ledger. */
export function buildMonthlyLedger(
  target: SavingsTarget,
  opps: Opportunity[],
  readings: CostReading[],
): Array<{
  month: string;
  label: string;
  nominalSavingUsd: number;
  adjustedSavingUsd: number;
  cumulativeCashUsd: number;
  runRateMonthlyUsd: number;
  targetMonthlyUsd: number;
}> {
  const months = Array.from(new Set(readings.map((r) => r.month))).sort();
  const targetMonthlyUsd = round2(target.annualTargetUsd / 12);
  let cumulativeCashUsd = 0;

  return months.map((m) => {
    const monthReadings = readings.filter((r) => r.month === m);
    let nominalSavingUsd = 0;
    let adjustedSavingUsd = 0;

    for (const r of monthReadings) {
      const base = getServiceBaseline(r.service, target);
      const calc = computeMonthlySaving(r, base.baselineMonthlyUsd, base.baselineUsage);
      nominalSavingUsd += calc.nominalSavingUsd;
      adjustedSavingUsd += calc.adjustedSavingUsd;
    }
    nominalSavingUsd = round2(nominalSavingUsd);
    adjustedSavingUsd = round2(adjustedSavingUsd);
    if (adjustedSavingUsd > 0) cumulativeCashUsd = round2(cumulativeCashUsd + adjustedSavingUsd);

    const verifiedAtMonth = opps
      .filter((o) => o.stage === 'verified' && (!o.implementedOn || o.implementedOn.slice(0, 7) <= m.slice(0, 7)))
      .reduce((s, o) => s + (o.verifiedMonthlyUsd ?? 0), 0);

    return {
      month: m,
      label: m.slice(0, 7),
      nominalSavingUsd,
      adjustedSavingUsd,
      cumulativeCashUsd,
      runRateMonthlyUsd: round2(verifiedAtMonth),
      targetMonthlyUsd,
    };
  });
}

/** Build ranked Today panel items (3–5 clickable items). */
export function buildTodayItems(
  target: SavingsTarget,
  opps: Opportunity[],
  readings: CostReading[],
  nowIso: string,
): TodayItem[] {
  const items: TodayItem[] = [];
  const nowMs = new Date(nowIso).getTime();

  // 1. Leaks (highest priority)
  for (const o of opps) {
    const leak = detectLeak(o, opps, readings, target);
    if (leak.isLeaking) {
      items.push({
        id: `leak-${o.id}`,
        opportunityId: o.id,
        title: `Leak: ${o.title}`,
        detail: `-$${leak.leakUsd.toLocaleString()}/mo steam (${Math.round(leak.ratio * 100)}% of verified)${
          leak.proposeRevert ? ' · 2 months — revert proposed' : ''
        }`,
        severity: 'bad',
        kind: 'leak',
      });
    }
  }

  // 2. Implemented & awaiting verification
  for (const o of opps) {
    if (o.stage === 'implemented' && o.implementedOn) {
      const check = evaluateVerification(o, opps, readings, nowIso, target);
      items.push({
        id: `verify-${o.id}`,
        opportunityId: o.id,
        title: check.eligible ? `Ready to verify: ${o.title}` : `Awaiting 2mo: ${o.title}`,
        detail: check.eligible
          ? `Est $${o.estMonthlyUsd.toLocaleString()}/mo · ${check.fullMonthsElapsed}mo elapsed`
          : `Eligible ${check.eligibleOn} (${check.fullMonthsElapsed}/${MIN_MONTHS_AFTER} mo)`,
        severity: check.eligible ? 'warn' : 'info',
        kind: 'awaiting_verification',
      });
    }
  }

  // 3. Approved > 30 days not implemented
  for (const o of opps) {
    if (o.stage === 'approved' && o.approvedOn) {
      const days = Math.floor((nowMs - new Date(o.approvedOn).getTime()) / 86_400_000);
      if (days >= STALE_APPROVED_DAYS) {
        items.push({
          id: `stale-${o.id}`,
          opportunityId: o.id,
          title: `Stalled ${days}d: ${o.title}`,
          detail: `Approved ${o.approvedOn.slice(0, 10)} · $${o.estMonthlyUsd.toLocaleString()}/mo`,
          severity: 'warn',
          kind: 'stale_approved',
        });
      }
    }
  }

  // 4. Target gap
  const summary = computeTargetSummary(target, opps, readings);
  if (summary.gapUsd > 0) {
    items.push({
      id: 'target-gap',
      title: `Target gap: $${summary.gapUsd.toLocaleString()}/yr`,
      detail: `${summary.coveragePct}% covered ($${summary.runRateUsd.toLocaleString()} run-rate + $${summary.riskWeightedPipelineAnnualUsd.toLocaleString()} weighted)`,
      severity: 'warn',
      kind: 'target_gap',
    });
  }

  return items.slice(0, 5);
}

/** Parse monthly cost readings CSV (`month,service,actualUsd,usage`) with row-level error reporting. */
export function parseCostReadingsCsv(csvText: string, knownServices: string[] = KNOWN_SERVICES): CsvParseResult {
  const valid: CsvParseResult['valid'] = [];
  const errors: CsvRowError[] = [];
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return { valid, errors };

  const startIndex = lines[0].toLowerCase().startsWith('month,') ? 1 : 0;
  for (let i = startIndex; i < lines.length; i++) {
    const raw = lines[i];
    const lineNum = i + 1;
    const parts = raw.split(',').map((p) => p.trim());
    if (parts.length !== 4) {
      errors.push({ line: lineNum, raw, reason: 'Expected 4 columns: month,service,actualUsd,usage' });
      continue;
    }
    const [monthRaw, service, actualRaw, usageRaw] = parts;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(monthRaw)) {
      errors.push({ line: lineNum, raw, reason: `Invalid month "${monthRaw}" (use YYYY-MM-DD)` });
      continue;
    }
    if (!knownServices.includes(service)) {
      errors.push({ line: lineNum, raw, reason: `Unknown service "${service}"` });
      continue;
    }
    const actualUsd = Number(actualRaw);
    const usage = Number(usageRaw);
    if (!Number.isFinite(actualUsd) || actualUsd < 0) {
      errors.push({ line: lineNum, raw, reason: `Invalid actualUsd "${actualRaw}"` });
      continue;
    }
    if (!Number.isFinite(usage) || usage <= 0) {
      errors.push({ line: lineNum, raw, reason: `Invalid usage "${usageRaw}"` });
      continue;
    }
    valid.push({ month: monthRaw, service, actualUsd, usage });
  }

  return { valid, errors };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
