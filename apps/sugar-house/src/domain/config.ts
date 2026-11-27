import type { OpportunityKind, OpportunityStage } from '../model';

export const STAGE_PROB: Record<OpportunityStage, number> = {
  identified: 0.25,
  approved: 0.6,
  implemented: 0.9,
  verified: 1,
  reverted: 0,
};

export const STAGE_ORDER: OpportunityStage[] = [
  'identified',
  'approved',
  'implemented',
  'verified',
  'reverted',
];

export const STAGE_LABELS: Record<OpportunityStage, string> = {
  identified: 'Sap tank (Identified)',
  approved: 'Flue pan (Approved)',
  implemented: 'Syrup pan (Implemented)',
  verified: 'Finishing pan (Verified)',
  reverted: 'Reverted',
};

export const STAGE_SHORT: Record<OpportunityStage, string> = {
  identified: 'Identified',
  approved: 'Approved',
  implemented: 'Implemented',
  verified: 'Verified',
  reverted: 'Reverted',
};

export const KIND_LABELS: Record<OpportunityKind, string> = {
  rightsize: 'Rightsize',
  schedule_pause: 'Schedule pause',
  commitment: 'Commitment',
  delete_idle: 'Delete idle',
  architecture: 'Architecture',
  tier_storage: 'Tier storage',
};

/** Minimum full calendar months after implementation before verification is allowed. */
export const MIN_MONTHS_AFTER = 2;

/** Maximum verified monthly saving as a multiple of the original estimate. */
export const VERIFY_CAP = 1.25;

/** Latest month adjusted saving below this share of verified monthly triggers a leak. */
export const LEAK_THRESHOLD = 0.7;

/** Consecutive leak months before proposing a revert. */
export const CONSECUTIVE_LEAKS_FOR_REVERT = 2;

/** Days an approved opportunity can sit unimplemented before surfacing in Today. */
export const STALE_APPROVED_DAYS = 30;

/** Known cloud services and their baseline share of the $210,000/mo baseline spend. */
export const SERVICE_BASELINES: Record<string, { baselineMonthlyUsd: number; baselineUsage: number; unit: string }> = {
  'Compute-Core': { baselineMonthlyUsd: 68_000, baselineUsage: 1000, unit: 'vCPU-kh' },
  'Data-Warehouse': { baselineMonthlyUsd: 48_000, baselineUsage: 1000, unit: 'DWU-kh' },
  'Object-Storage': { baselineMonthlyUsd: 32_000, baselineUsage: 1000, unit: 'TB-mo' },
  'Kubernetes-Pool': { baselineMonthlyUsd: 28_000, baselineUsage: 1000, unit: 'node-kh' },
  'Analytics-Spark': { baselineMonthlyUsd: 20_000, baselineUsage: 1000, unit: 'exec-kh' },
  'Search-Index': { baselineMonthlyUsd: 14_000, baselineUsage: 1000, unit: 'shard-kh' },
};

export const KNOWN_SERVICES = Object.keys(SERVICE_BASELINES);
