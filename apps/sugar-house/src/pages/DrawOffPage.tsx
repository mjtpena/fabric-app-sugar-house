import { useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  InlineError,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { STAGE_SHORT } from '../domain/config';
import { detectLeak, riskWeightedMonthly } from '../domain/rules';
import { advanceOpportunityStage, loadSnapshot } from '../domain/store';
import type { Opportunity, OpportunityStage, Schema } from '../model';

const NEXT_STAGE: Partial<Record<OpportunityStage, { next: OpportunityStage; label: string }>> = {
  identified: { next: 'approved', label: 'Approve' },
  approved: { next: 'implemented', label: 'Mark implemented' },
};

export function DrawOffPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleMove = async (opp: Opportunity, nextStage: OpportunityStage) => {
    setActionError(null);
    setBusyId(opp.id);
    try {
      await advanceOpportunityStage(store, me, opp, nextStage, new Date().toISOString());
      await snapshot.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update stage.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Draw-off valve"
          subtitle="Advance opportunities through the evaporator or revert leaking savings."
        />

        {actionError && <InlineError error={actionError} />}

        <DataState state={snapshot} empty={<EmptyState title="No opportunities" />}>
          {(data) => (
            <Section title="Active valves">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Opportunity</Th>
                      <Th>Service</Th>
                      <Th>Stage</Th>
                      <Th>Owner</Th>
                      <Th numeric>Weighted $/mo</Th>
                      <Th>Action</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.opportunities.map((o) => {
                      const next = NEXT_STAGE[o.stage];
                      const leak = detectLeak(o, data.opportunities, data.readings, data.target);
                      const canEdit = me.isAdmin || o.ownerSub === me.sub;
                      return (
                        <Tr key={o.id}>
                          <Td className="font-medium">
                            {o.title}
                            {leak.proposeRevert && (
                              <span className="ml-2">
                                <Badge tone="bad">2mo leak — revert proposed</Badge>
                              </span>
                            )}
                          </Td>
                          <Td>{o.service}</Td>
                          <Td>
                            <Badge
                              tone={
                                o.stage === 'verified'
                                  ? 'ok'
                                  : o.stage === 'reverted'
                                    ? 'bad'
                                    : o.stage === 'implemented'
                                      ? 'info'
                                      : 'neutral'
                              }
                            >
                              {STAGE_SHORT[o.stage]}
                            </Badge>
                          </Td>
                          <Td>{o.ownerName}</Td>
                          <Td numeric>${riskWeightedMonthly(o).toLocaleString()}</Td>
                          <Td>
                            <div className="flex flex-wrap gap-2">
                              {next && (
                                <Button
                                  size="sm"
                                  disabled={!canEdit || busyId === o.id}
                                  onClick={() => void handleMove(o, next.next)}
                                >
                                  {next.label}
                                </Button>
                              )}
                              {o.stage === 'verified' && leak.isLeaking && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={!canEdit || busyId === o.id}
                                  onClick={() => void handleMove(o, 'reverted')}
                                >
                                  Revert
                                </Button>
                              )}
                              {o.stage === 'implemented' && (
                                <span className="text-xs text-muted">Verify in Sight glass</span>
                              )}
                            </div>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
