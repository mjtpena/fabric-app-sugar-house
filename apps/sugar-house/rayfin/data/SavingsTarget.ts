import { decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.leadSub),
  exclude: ['leadSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
export class SavingsTarget {
  @uuid() id!: string;
  @int() fy!: number;
  @text({ min: 1, max: 40 }) label!: string;
  @decimal() annualTargetUsd!: number;
  @decimal() baselineMonthlyUsd!: number;
  @decimal() baselineUsage!: number;
  @text({ min: 1, max: 60 }) leadSub!: string;
}
