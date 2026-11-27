import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { KNOWN_SERVICES, SERVICE_BASELINES } from './domain/config';
import type { OpportunityKind, OpportunityStage, Schema } from './model';

function monthIsoOffset(now: Date, monthsBack: number): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1));
  return d.toISOString().slice(0, 10);
}

function dayIsoOffset(now: Date, daysBack: number): string {
  const d = new Date(now.getTime() - daysBack * 86_400_000);
  return d.toISOString().slice(0, 10);
}

interface SeedOpp {
  title: string;
  service: string;
  kind: OpportunityKind;
  estMonthlyUsd: number;
  effortHours: number;
  confidencePct: number;
  stage: OpportunityStage;
  approvedDaysAgo?: number;
  implementedMonthsAgo?: number;
  verifiedMonthlyUsd?: number;
  ownerSub: string;
  ownerName: string;
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const now = ctx.now;
  const target = await store.repo('SavingsTarget').create({
    fy: now.getUTCFullYear(),
    label: `FY${String(now.getUTCFullYear()).slice(-2)} Cloud 20% Target`,
    annualTargetUsd: 480_000,
    baselineMonthlyUsd: 210_000,
    baselineUsage: 6000,
    leadSub: 'demo-lead',
  });

    // 26 opportunities across all five stages:
    // - 6 verified (including 2 that will leak in the latest months)
    // - 5 implemented (including 1 blocked at 1 month, 4 ready to verify)
    // - 6 approved (including 2 stalled > 30 days)
    // - 8 identified
    // - 1 reverted
    const opps: SeedOpp[] = [
      // Verified (6)
      {
        title: 'Rightsize Compute-Core batch nodes',
        service: 'Compute-Core',
        kind: 'rightsize',
        estMonthlyUsd: 6800,
        effortHours: 18,
        confidencePct: 90,
        stage: 'verified',
        approvedDaysAgo: 180,
        implementedMonthsAgo: 6,
        verifiedMonthlyUsd: 6400,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: '1-year compute savings commitment',
        service: 'Compute-Core',
        kind: 'commitment',
        estMonthlyUsd: 5400,
        effortHours: 8,
        confidencePct: 95,
        stage: 'verified',
        approvedDaysAgo: 210,
        implementedMonthsAgo: 7,
        verifiedMonthlyUsd: 5200,
        ownerSub: 'demo-lead',
        ownerName: 'Clara Vance',
      },
      {
        title: 'Auto-pause Data-Warehouse dev pools',
        service: 'Data-Warehouse',
        kind: 'schedule_pause',
        estMonthlyUsd: 5200,
        effortHours: 14,
        confidencePct: 85,
        stage: 'verified',
        approvedDaysAgo: 165,
        implementedMonthsAgo: 5,
        verifiedMonthlyUsd: 5000, // Leak #1: Data-Warehouse latest 2 months eroded
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Cold-tier Object-Storage telemetry logs',
        service: 'Object-Storage',
        kind: 'tier_storage',
        estMonthlyUsd: 4100,
        effortHours: 12,
        confidencePct: 90,
        stage: 'verified',
        approvedDaysAgo: 150,
        implementedMonthsAgo: 5,
        verifiedMonthlyUsd: 3900,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Spot node pool for Kubernetes-Pool workers',
        service: 'Kubernetes-Pool',
        kind: 'architecture',
        estMonthlyUsd: 4600,
        effortHours: 24,
        confidencePct: 80,
        stage: 'verified',
        approvedDaysAgo: 140,
        implementedMonthsAgo: 4,
        verifiedMonthlyUsd: 4400, // Leak #2: Kubernetes-Pool latest month eroded
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Delete idle Search-Index staging replicas',
        service: 'Search-Index',
        kind: 'delete_idle',
        estMonthlyUsd: 2600,
        effortHours: 6,
        confidencePct: 95,
        stage: 'verified',
        approvedDaysAgo: 130,
        implementedMonthsAgo: 4,
        verifiedMonthlyUsd: 2500,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },

      // Implemented (5) — 1 blocked at 1 month, 4 ready to verify
      {
        title: 'Dynamic executor scaling on Analytics-Spark',
        service: 'Analytics-Spark',
        kind: 'rightsize',
        estMonthlyUsd: 3800,
        effortHours: 20,
        confidencePct: 85,
        stage: 'implemented',
        approvedDaysAgo: 55,
        implementedMonthsAgo: 1, // Blocked at 1 month (AC2)
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Compress Object-Storage parquet archives',
        service: 'Object-Storage',
        kind: 'tier_storage',
        estMonthlyUsd: 2400,
        effortHours: 10,
        confidencePct: 80,
        stage: 'implemented',
        approvedDaysAgo: 110,
        implementedMonthsAgo: 3, // Ready to verify (and will demonstrate cap if >125%)
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Nightly pause for Analytics-Spark notebooks',
        service: 'Analytics-Spark',
        kind: 'schedule_pause',
        estMonthlyUsd: 2900,
        effortHours: 12,
        confidencePct: 85,
        stage: 'implemented',
        approvedDaysAgo: 105,
        implementedMonthsAgo: 3,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Prune orphaned Compute-Core snapshots',
        service: 'Compute-Core',
        kind: 'delete_idle',
        estMonthlyUsd: 2200,
        effortHours: 8,
        confidencePct: 90,
        stage: 'implemented',
        approvedDaysAgo: 95,
        implementedMonthsAgo: 2,
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Consolidate Search-Index warm shards',
        service: 'Search-Index',
        kind: 'rightsize',
        estMonthlyUsd: 1800,
        effortHours: 14,
        confidencePct: 75,
        stage: 'implemented',
        approvedDaysAgo: 90,
        implementedMonthsAgo: 2,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },

      // Approved (6) — 2 stalled > 30 days
      {
        title: 'ARM64 migration for Compute-Core APIs',
        service: 'Compute-Core',
        kind: 'architecture',
        estMonthlyUsd: 5600,
        effortHours: 40,
        confidencePct: 75,
        stage: 'approved',
        approvedDaysAgo: 44, // Stalled > 30 days
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Materialised views on Data-Warehouse BI',
        service: 'Data-Warehouse',
        kind: 'architecture',
        estMonthlyUsd: 4200,
        effortHours: 28,
        confidencePct: 70,
        stage: 'approved',
        approvedDaysAgo: 37, // Stalled > 30 days
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Reserved capacity for Kubernetes-Pool prod',
        service: 'Kubernetes-Pool',
        kind: 'commitment',
        estMonthlyUsd: 3400,
        effortHours: 6,
        confidencePct: 90,
        stage: 'approved',
        approvedDaysAgo: 14,
        ownerSub: 'demo-lead',
        ownerName: 'Clara Vance',
      },
      {
        title: 'Lifecycle expiry for Object-Storage staging',
        service: 'Object-Storage',
        kind: 'delete_idle',
        estMonthlyUsd: 1900,
        effortHours: 8,
        confidencePct: 85,
        stage: 'approved',
        approvedDaysAgo: 12,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Rightsize Data-Warehouse ETL warehouse',
        service: 'Data-Warehouse',
        kind: 'rightsize',
        estMonthlyUsd: 3100,
        effortHours: 16,
        confidencePct: 80,
        stage: 'approved',
        approvedDaysAgo: 9,
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Weekend shutdown for Search-Index QA',
        service: 'Search-Index',
        kind: 'schedule_pause',
        estMonthlyUsd: 1200,
        effortHours: 6,
        confidencePct: 90,
        stage: 'approved',
        approvedDaysAgo: 5,
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },

      // Identified (8)
      {
        title: 'Serverless tier for low-traffic Compute-Core',
        service: 'Compute-Core',
        kind: 'architecture',
        estMonthlyUsd: 4400,
        effortHours: 36,
        confidencePct: 60,
        stage: 'identified',
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Partition pruning on Data-Warehouse events',
        service: 'Data-Warehouse',
        kind: 'architecture',
        estMonthlyUsd: 3600,
        effortHours: 24,
        confidencePct: 65,
        stage: 'identified',
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Deduplicate Object-Storage ML checkpoints',
        service: 'Object-Storage',
        kind: 'delete_idle',
        estMonthlyUsd: 2300,
        effortHours: 14,
        confidencePct: 70,
        stage: 'identified',
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Bin-pack Kubernetes-Pool ingress pods',
        service: 'Kubernetes-Pool',
        kind: 'rightsize',
        estMonthlyUsd: 2100,
        effortHours: 18,
        confidencePct: 70,
        stage: 'identified',
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: 'Cache frequent Analytics-Spark lookups',
        service: 'Analytics-Spark',
        kind: 'architecture',
        estMonthlyUsd: 2500,
        effortHours: 22,
        confidencePct: 55,
        stage: 'identified',
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },
      {
        title: 'Archive cold Search-Index audit logs',
        service: 'Search-Index',
        kind: 'tier_storage',
        estMonthlyUsd: 1400,
        effortHours: 10,
        confidencePct: 80,
        stage: 'identified',
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
      {
        title: '3-year commitment on Object-Storage core',
        service: 'Object-Storage',
        kind: 'commitment',
        estMonthlyUsd: 2800,
        effortHours: 8,
        confidencePct: 75,
        stage: 'identified',
        ownerSub: 'demo-lead',
        ownerName: 'Clara Vance',
      },
      {
        title: 'Off-peak batch window for Analytics-Spark',
        service: 'Analytics-Spark',
        kind: 'schedule_pause',
        estMonthlyUsd: 1700,
        effortHours: 12,
        confidencePct: 75,
        stage: 'identified',
        ownerSub: 'demo-owner',
        ownerName: 'Devon Park',
      },

      // Reverted (1)
      {
        title: 'Aggressive Kubernetes-Pool memory limit',
        service: 'Kubernetes-Pool',
        kind: 'rightsize',
        estMonthlyUsd: 2700,
        effortHours: 14,
        confidencePct: 80,
        stage: 'reverted',
        approvedDaysAgo: 120,
        implementedMonthsAgo: 3,
        ownerSub: 'demo-owner2',
        ownerName: 'Nadia Okafor',
      },
    ];

    const oppRepo = store.repo('Opportunity');
    for (const o of opps) {
      await oppRepo.create({
        targetId: target.id,
        title: o.title,
        service: o.service,
        kind: o.kind,
        estMonthlyUsd: o.estMonthlyUsd,
        effortHours: o.effortHours,
        confidencePct: o.confidencePct,
        stage: o.stage,
        approvedOn: o.approvedDaysAgo != null ? dayIsoOffset(now, o.approvedDaysAgo) : null,
        implementedOn: o.implementedMonthsAgo != null ? monthIsoOffset(now, o.implementedMonthsAgo) : null,
        verifiedMonthlyUsd: o.verifiedMonthlyUsd ?? null,
        ownerSub: o.ownerSub,
        ownerName: o.ownerName,
      });
    }

    // 12 months of cost readings with 3% monthly usage growth
    const readingRepo = store.repo('CostReading');
    for (let m = 11; m >= 0; m--) {
      const month = monthIsoOffset(now, m);
      const step = 11 - m; // 0..11
      const growthFactor = Math.pow(1.03, step);

      for (const service of KNOWN_SERVICES) {
        const base = SERVICE_BASELINES[service];
        const usage = Math.round(base.baselineUsage * growthFactor);
        const expected = base.baselineMonthlyUsd * growthFactor;
        let saving = 0;

        if (service === 'Compute-Core') {
          if (m <= 7) saving += 5300;
          if (m <= 6) saving += 6500;
          if (m <= 2) saving += 2300;
        } else if (service === 'Data-Warehouse') {
          if (m <= 5 && m >= 2) saving += 5100;
          else if (m <= 1) saving += 1900; // Leak #1: 2 consecutive months < 70% of 5000
        } else if (service === 'Object-Storage') {
          if (m <= 5) saving += 4100;
          if (m <= 3) saving += 5600; // High saving so Compress parquet (est 2400) hits 125% cap on verify
        } else if (service === 'Kubernetes-Pool') {
          if (m <= 4 && m >= 1) saving += 4500;
          else if (m === 0) saving += 1800; // Leak #2: latest month < 70% of 4400
        } else if (service === 'Analytics-Spark') {
          if (m <= 3) saving += 3100;
          if (m <= 1) saving += 3900;
        } else if (service === 'Search-Index') {
          if (m <= 4) saving += 2600;
          if (m <= 2) saving += 1900;
        }

        const actualUsd = Math.round(Math.max(base.baselineMonthlyUsd * 0.4, expected - saving));
        await readingRepo.create({
          targetId: target.id,
          month,
          service,
          actualUsd,
          usage,
        });
      }
    }
}
