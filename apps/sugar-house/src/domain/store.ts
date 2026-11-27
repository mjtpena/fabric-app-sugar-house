import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  type CostReading,
  type Opportunity,
  type OpportunityKind,
  type OpportunityStage,
  type SavingsTarget,
  type Schema,
} from '../model';
import { KNOWN_SERVICES } from './config';
import { evaluateVerification, parseCostReadingsCsv, type CsvParseResult, type VerificationResult } from './rules';

export interface SugarHouseSnapshot {
  target: SavingsTarget;
  opportunities: Opportunity[];
  readings: CostReading[];
}

export async function loadSnapshot(store: DataStore<Schema>): Promise<SugarHouseSnapshot> {
  const [targets, opportunities, readings] = await Promise.all([
    store.repo('SavingsTarget').list(),
    store.repo('Opportunity').list(),
    store.repo('CostReading').list(),
  ]);
  const target = targets[0] ?? {
    id: 'fallback-target',
    fy: 2026,
    label: 'FY26 Cloud 20% Target',
    annualTargetUsd: 480_000,
    baselineMonthlyUsd: 210_000,
    baselineUsage: 6000,
    leadSub: 'demo-lead',
  };
  return {
    target,
    opportunities: [...opportunities].sort((a, b) => b.estMonthlyUsd - a.estMonthlyUsd),
    readings: [...readings].sort((a, b) => a.month.localeCompare(b.month) || a.service.localeCompare(b.service)),
  };
}

export interface CreateOpportunityInput {
  targetId: string;
  title: string;
  service: string;
  kind: OpportunityKind;
  estMonthlyUsd: number;
  effortHours: number;
  confidencePct: number;
}

export async function createOpportunity(
  store: DataStore<Schema>,
  user: Person,
  input: CreateOpportunityInput,
): Promise<Opportunity> {
  const title = input.title.trim();
  if (title.length < limits.titleMin || title.length > limits.titleMax) {
    throw new RuleError(`Title must be ${limits.titleMin}–${limits.titleMax} characters.`);
  }
  if (!KNOWN_SERVICES.includes(input.service)) {
    throw new RuleError(`Unknown service "${input.service}".`);
  }
  if (!Number.isFinite(input.estMonthlyUsd) || input.estMonthlyUsd <= 0) {
    throw new RuleError('Estimated monthly saving must be greater than 0.');
  }
  if (!Number.isFinite(input.effortHours) || input.effortHours <= 0) {
    throw new RuleError('Effort hours must be greater than 0.');
  }
  if (input.confidencePct < limits.confidenceMin || input.confidencePct > limits.confidenceMax) {
    throw new RuleError(`Confidence must be ${limits.confidenceMin}–${limits.confidenceMax}%.`);
  }

  return store.repo('Opportunity').create({
    targetId: input.targetId,
    title,
    service: input.service,
    kind: input.kind,
    estMonthlyUsd: input.estMonthlyUsd,
    effortHours: input.effortHours,
    confidencePct: Math.round(input.confidencePct),
    stage: 'identified',
    approvedOn: null,
    implementedOn: null,
    verifiedMonthlyUsd: null,
    ownerSub: user.sub,
    ownerName: user.displayName,
  });
}

export async function advanceOpportunityStage(
  store: DataStore<Schema>,
  user: Person,
  opp: Opportunity,
  nextStage: OpportunityStage,
  nowIso: string,
): Promise<Opportunity> {
  if (!user.isAdmin && opp.ownerSub !== user.sub) {
    throw new PermissionError('Only the opportunity owner or FinOps lead can change stage.');
  }
  if (nextStage === 'verified') {
    throw new RuleError('Use Sight glass to verify an implemented saving.');
  }
  const patch: Partial<Opportunity> = { stage: nextStage };
  if (nextStage === 'approved' && !opp.approvedOn) {
    patch.approvedOn = nowIso.slice(0, 10);
  }
  if (nextStage === 'implemented' && !opp.implementedOn) {
    patch.implementedOn = nowIso.slice(0, 10);
  }
  if (nextStage === 'reverted') {
    patch.verifiedMonthlyUsd = null;
  }
  return store.repo('Opportunity').update(opp.id, patch);
}

export async function verifyOpportunity(
  store: DataStore<Schema>,
  user: Person,
  opp: Opportunity,
  allOpps: Opportunity[],
  readings: CostReading[],
  target: SavingsTarget,
  nowIso: string,
): Promise<{ opportunity: Opportunity; verification: VerificationResult }> {
  if (!user.isAdmin) {
    throw new PermissionError('Only the FinOps lead can verify savings.');
  }
  if (opp.stage !== 'implemented') {
    throw new RuleError('Only implemented opportunities can be verified.');
  }
  const verification = evaluateVerification(opp, allOpps, readings, nowIso, target);
  if (!verification.eligible) {
    throw new RuleError(
      `Verification requires 2 full months after implementation. Eligible on ${verification.eligibleOn}.`,
    );
  }
  const updated = await store.repo('Opportunity').update(opp.id, {
    stage: 'verified',
    verifiedMonthlyUsd: verification.verifiedMonthlyUsd,
  });
  return { opportunity: updated, verification };
}

export async function importCostReadingsCsv(
  store: DataStore<Schema>,
  user: Person,
  targetId: string,
  csvText: string,
): Promise<{ imported: number; parsed: CsvParseResult }> {
  if (!user.isAdmin) {
    throw new PermissionError('Only the FinOps lead can import cost readings.');
  }
  const parsed = parseCostReadingsCsv(csvText, KNOWN_SERVICES);
  const repo = store.repo('CostReading');
  let imported = 0;
  for (const row of parsed.valid) {
    await repo.create({
      targetId,
      month: row.month,
      service: row.service,
      actualUsd: row.actualUsd,
      usage: row.usage,
    });
    imported += 1;
  }
  return { imported, parsed };
}
