import { useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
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

import { evaluateVerification } from '../domain/rules';
import { loadSnapshot, verifyOpportunity } from '../domain/store';
import type { CostReading, Opportunity, SavingsTarget, Schema } from '../model';

export function SightGlassPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [errMessage, setErrMessage] = useState<string | null>(null);
  const nowIso = useMemo(() => new Date().toISOString(), []);

  const handleVerify = async (
    opp: Opportunity,
    allOpps: Opportunity[],
    readings: CostReading[],
    target: SavingsTarget,
  ) => {
    setMessage(null);
    setErrMessage(null);
    setBusyId(opp.id);
    try {
      const { verification } = await verifyOpportunity(store, me, opp, allOpps, readings, target, nowIso);
      setMessage(
        `Verified "${opp.title}" at $${verification.verifiedMonthlyUsd.toLocaleString()}/mo.${
          verification.wasCapped && verification.capReason ? ` ${verification.capReason}.` : ''
        }`,
      );
      await snapshot.reload();
    } catch (err) {
      setErrMessage(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Sight glass"
          subtitle="Growth-adjusted verification after 2 full months, capped at 125% of estimate."
        />

        {message && <Callout tone="ok">{message}</Callout>}
        {errMessage && <InlineError error={errMessage} />}

        <DataState
          state={snapshot}
          isEmpty={(d) => d.opportunities.filter((o) => o.stage === 'implemented').length === 0}
          empty={
            <EmptyState title="Nothing awaiting verification">
              Move an approved opportunity to Implemented in Draw-off valve first.
            </EmptyState>
          }
        >
          {(data) => {
            const implemented = data.opportunities.filter((o) => o.stage === 'implemented');
            return (
              <Section title="Implemented savings awaiting verification">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Opportunity</Th>
                        <Th>Service</Th>
                        <Th>Implemented</Th>
                        <Th numeric>Est $/mo</Th>
                        <Th numeric>Raw adjusted</Th>
                        <Th numeric>Verified $/mo</Th>
                        <Th>Status</Th>
                        <Th>Action</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {implemented.map((o) => {
                        const check = evaluateVerification(o, data.opportunities, data.readings, nowIso, data.target);
                        return (
                          <Tr key={o.id}>
                            <Td className="font-medium">
                              {o.title}
                              {check.wasCapped && check.capReason && (
                                <div className="mt-0.5 text-xs text-accent-11">{check.capReason}</div>
                              )}
                            </Td>
                            <Td>{o.service}</Td>
                            <Td>{o.implementedOn?.slice(0, 10) ?? '—'}</Td>
                            <Td numeric>${o.estMonthlyUsd.toLocaleString()}</Td>
                            <Td numeric>${check.rawMeanUsd.toLocaleString()}</Td>
                            <Td numeric>${check.verifiedMonthlyUsd.toLocaleString()}</Td>
                            <Td>
                              {check.eligible ? (
                                <Badge tone="ok">Eligible ({check.fullMonthsElapsed}mo)</Badge>
                              ) : (
                                <Badge tone="warn">Eligible {check.eligibleOn}</Badge>
                              )}
                            </Td>
                            <Td>
                              <Button
                                size="sm"
                                disabled={!me.isAdmin || busyId === o.id}
                                onClick={() => void handleVerify(o, data.opportunities, data.readings, data.target)}
                              >
                                Verify
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
