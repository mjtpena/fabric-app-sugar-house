import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Opportunity {
  @uuid() id!: string;
  @uuid() targetId!: string;
  @text({ min: 3, max: 100 }) title!: string;
  @text({ min: 1, max: 40 }) service!: string;
  @set('rightsize', 'schedule_pause', 'commitment', 'delete_idle', 'architecture', 'tier_storage')
  kind!: 'rightsize' | 'schedule_pause' | 'commitment' | 'delete_idle' | 'architecture' | 'tier_storage';
  @decimal() estMonthlyUsd!: number;
  @decimal() effortHours!: number;
  @int() confidencePct!: number;
  @set('identified', 'approved', 'implemented', 'verified', 'reverted')
  stage!: 'identified' | 'approved' | 'implemented' | 'verified' | 'reverted';
  @date({ optional: true }) approvedOn?: Date;
  @date({ optional: true }) implementedOn?: Date;
  @decimal({ optional: true }) verifiedMonthlyUsd?: number;
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @text({ min: 1, max: 100 }) ownerName!: string;
}
