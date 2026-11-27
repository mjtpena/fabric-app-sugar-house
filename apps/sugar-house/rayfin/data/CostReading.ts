import { date, decimal, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class CostReading {
  @uuid() id!: string;
  @uuid() targetId!: string;
  @date() month!: Date;
  @text({ min: 1, max: 40 }) service!: string;
  @decimal() actualUsd!: number;
  @decimal() usage!: number;
}
