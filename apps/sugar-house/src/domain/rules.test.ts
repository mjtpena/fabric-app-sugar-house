import { describe, expect, it } from 'vitest';

import type { CostReading, Opportunity, SavingsTarget } from '../model';
import {
  buildTodayItems,
  computeMonthlySaving,
  computeTargetSummary,
  detectLeak,
  evaluateVerification,
  parseCostReadingsCsv,
  riskWeightedMonthly,
} from './rules';

const TARGET: SavingsTarget = {
  id: 't1',
  fy: 2026,
  label: 'FY26 Cloud 20% Target',
  annualTargetUsd: 480_000,
  baselineMonthlyUsd: 210_000,
  baselineUsage: 6000,
  leadSub: 'demo-lead',
};

function makeOpp(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'o1',
    targetId: 't1',
    title: 'Rightsize Compute-Core',
    service: 'Compute-Core',
    kind: 'rightsize',
    estMonthlyUsd: 8000,
    effortHours: 16,
    confidencePct: 80,
    stage: 'identified',
    approvedOn: null,
    implementedOn: null,
    verifiedMonthlyUsd: null,
    ownerSub: 'demo-owner',
    ownerName: 'Devon Park',
    ...overrides,
  };
}

describe('Sugar House domain rules', () => {
  it('Rule 1: computes risk-weighted monthly pipeline by stage', () => {
    expect(riskWeightedMonthly(makeOpp({ stage: 'identified', estMonthlyUsd: 10_000, confidencePct: 80 }))).toBe(2000);
    expect(riskWeightedMonthly(makeOpp({ stage: 'approved', estMonthlyUsd: 10_000, confidencePct: 80 }))).toBe(4800);
    expect(riskWeightedMonthly(makeOpp({ stage: 'implemented', estMonthlyUsd: 10_000, confidencePct: 80 }))).toBe(7200);
    expect(riskWeightedMonthly(makeOpp({ stage: 'verified', verifiedMonthlyUsd: 6500 }))).toBe(6500);
    expect(riskWeightedMonthly(makeOpp({ stage: 'reverted', estMonthlyUsd: 10_000 }))).toBe(0);
  });

  it('Rule 2 (AC1): growth-adjusted saving counts baseline*growth gap; nominal drop smaller than growth is <= 0', () => {
    // Baseline 68,000 at usage 1000. Usage grows 10% to 1100 => expected = 74,800.
    // Actual is 68,000 => nominal saving = 0, adjusted saving = +6,800 (full gap).
    const fullGap = computeMonthlySaving(
      { month: '2026-05-01', service: 'Compute-Core', actualUsd: 68_000, usage: 1100 },
      68_000,
      1000,
    );
    expect(fullGap.expectedUsd).toBe(74_800);
    expect(fullGap.nominalSavingUsd).toBe(0);
    expect(fullGap.adjustedSavingUsd).toBe(6800);

    // Usage shrinks 10% to 900 => expected = 61,200. Actual drops nominally to 64,000 (+4,000 nominal),
    // but adjusted saving is 61,200 - 64,000 = -2,800 (<= 0).
    const smallerThanGrowth = computeMonthlySaving(
      { month: '2026-05-01', service: 'Compute-Core', actualUsd: 64_000, usage: 900 },
      68_000,
      1000,
    );
    expect(smallerThanGrowth.nominalSavingUsd).toBe(4000);
    expect(smallerThanGrowth.adjustedSavingUsd).toBeLessThanOrEqual(0);
  });

  it('Rule 3 (AC2): refuses verification before 2 full months and returns eligible date', () => {
    const opp = makeOpp({ stage: 'implemented', implementedOn: '2026-04-15' });
    const readings: CostReading[] = [
      { id: 'r1', targetId: 't1', month: '2026-05-01', service: 'Compute-Core', actualUsd: 60_000, usage: 1000 },
    ];
    const res = evaluateVerification(opp, [opp], readings, '2026-05-20', TARGET);
    expect(res.eligible).toBe(false);
    expect(res.fullMonthsElapsed).toBe(1);
    expect(res.eligibleOn).toBe('2026-06-15');
  });

  it('Rule 3 (AC3): caps verified monthly saving at 125% of estimate and reports cap reason', () => {
    const opp = makeOpp({ stage: 'implemented', estMonthlyUsd: 5000, implementedOn: '2026-02-01' });
    // Expected = 68,000, actual = 58,000 => adjusted = 10,000/mo, which is > 1.25 * 5000 (6,250)
    const readings: CostReading[] = [
      { id: 'r1', targetId: 't1', month: '2026-03-01', service: 'Compute-Core', actualUsd: 58_000, usage: 1000 },
      { id: 'r2', targetId: 't1', month: '2026-04-01', service: 'Compute-Core', actualUsd: 58_000, usage: 1000 },
    ];
    const res = evaluateVerification(opp, [opp], readings, '2026-05-01', TARGET);
    expect(res.eligible).toBe(true);
    expect(res.rawMeanUsd).toBe(10_000);
    expect(res.verifiedMonthlyUsd).toBe(6250);
    expect(res.wasCapped).toBe(true);
    expect(res.capReason).toContain('125%');
  });

  it('Rule 4 (AC4): detects leak when latest month < 70% of verified and proposes revert after 2 leaks', () => {
    const opp = makeOpp({
      stage: 'verified',
      implementedOn: '2026-01-01',
      verifiedMonthlyUsd: 10_000,
      estMonthlyUsd: 10_000,
    });
    // Baseline 68,000 @ 1000. Actual 63,000 => saving 5,000 (< 7,000 threshold) for 2 consecutive months
    const readings: CostReading[] = [
      { id: 'r1', targetId: 't1', month: '2026-03-01', service: 'Compute-Core', actualUsd: 63_000, usage: 1000 },
      { id: 'r2', targetId: 't1', month: '2026-04-01', service: 'Compute-Core', actualUsd: 63_000, usage: 1000 },
    ];
    const leak = detectLeak(opp, [opp], readings, TARGET);
    expect(leak.isLeaking).toBe(true);
    expect(leak.leakUsd).toBe(5000);
    expect(leak.consecutiveLeakMonths).toBe(2);
    expect(leak.proposeRevert).toBe(true);

    const today = buildTodayItems(TARGET, [opp], readings, '2026-05-01');
    expect(today.some((t) => t.kind === 'leak' && t.opportunityId === opp.id)).toBe(true);
  });

  it('Rule 5: computes run-rate, weighted pipeline, coverage, and gap', () => {
    const opps: Opportunity[] = [
      makeOpp({ id: 'o1', stage: 'verified', verifiedMonthlyUsd: 20_000, implementedOn: '2026-01-01' }),
      makeOpp({ id: 'o2', stage: 'approved', estMonthlyUsd: 10_000, confidencePct: 100 }),
    ];
    const readings: CostReading[] = [
      { id: 'r1', targetId: 't1', month: '2026-02-01', service: 'Compute-Core', actualUsd: 48_000, usage: 1000 },
    ];
    const summary = computeTargetSummary(TARGET, opps, readings);
    expect(summary.runRateUsd).toBe(240_000);
    expect(summary.riskWeightedPipelineAnnualUsd).toBe(72_000);
    expect(summary.coveragePct).toBe(65);
    expect(summary.gapUsd).toBe(168_000);
    expect(summary.cashInFyUsd).toBe(20_000);
  });

  it('AC5: CSV parser rejects unknown service with row error and keeps valid rows', () => {
    const csv = [
      'month,service,actualUsd,usage',
      '2026-05-01,Compute-Core,62000,1150',
      '2026-05-01,Mystery-Cloud,12000,500',
      '2026-05-01,Object-Storage,29000,1120',
    ].join('\n');
    const result = parseCostReadingsCsv(csv);
    expect(result.valid).toHaveLength(2);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(3);
    expect(result.errors[0].reason).toContain('Unknown service');
  });
});
