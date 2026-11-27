import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type OpportunityKind =
  | 'rightsize'
  | 'schedule_pause'
  | 'commitment'
  | 'delete_idle'
  | 'architecture'
  | 'tier_storage';

export type OpportunityStage = 'identified' | 'approved' | 'implemented' | 'verified' | 'reverted';

export interface SavingsTarget {
  id: string;
  fy: number;
  label: string;
  annualTargetUsd: number;
  baselineMonthlyUsd: number;
  baselineUsage: number;
  leadSub: string;
}

export interface Opportunity {
  id: string;
  targetId: string;
  title: string;
  service: string;
  kind: OpportunityKind;
  estMonthlyUsd: number;
  effortHours: number;
  confidencePct: number;
  stage: OpportunityStage;
  approvedOn: string | null;
  implementedOn: string | null;
  verifiedMonthlyUsd: number | null;
  ownerSub: string;
  ownerName: string;
}

export interface CostReading {
  id: string;
  targetId: string;
  month: string;
  service: string;
  actualUsd: number;
  usage: number;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  SavingsTarget: SavingsTarget;
  Opportunity: Opportunity;
  CostReading: CostReading;
};

export const limits = {
  targetLabelMax: 40,
  titleMin: 3,
  titleMax: 100,
  serviceMax: 40,
  ownerSubMax: 60,
  ownerNameMax: 100,
  confidenceMin: 10,
  confidenceMax: 100,
} as const;

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  SavingsTarget: {
    name: 'SavingsTarget',
    fields: {
      id: 'uuid',
      fy: 'int',
      label: 'text',
      annualTargetUsd: 'decimal',
      baselineMonthlyUsd: 'decimal',
      baselineUsage: 'decimal',
      leadSub: 'text',
    },
  },
  Opportunity: {
    name: 'Opportunity',
    fields: {
      id: 'uuid',
      targetId: 'uuid',
      title: 'text',
      service: 'text',
      kind: 'set',
      estMonthlyUsd: 'decimal',
      effortHours: 'decimal',
      confidencePct: 'int',
      stage: 'set',
      approvedOn: 'date',
      implementedOn: 'date',
      verifiedMonthlyUsd: 'decimal',
      ownerSub: 'text',
      ownerName: 'text',
    },
  },
  CostReading: {
    name: 'CostReading',
    fields: {
      id: 'uuid',
      targetId: 'uuid',
      month: 'date',
      service: 'text',
      actualUsd: 'decimal',
      usage: 'decimal',
    },
  },
};
