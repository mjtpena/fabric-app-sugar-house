import { useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { KIND_LABELS, KNOWN_SERVICES, STAGE_SHORT } from '../domain/config';
import { computeTargetSummary, riskWeightedMonthly } from '../domain/rules';
import { createOpportunity, loadSnapshot } from '../domain/store';
import type { OpportunityKind, Schema } from '../model';

export function SapBookPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);

  const [title, setTitle] = useState('');
  const [service, setService] = useState(KNOWN_SERVICES[0]);
  const [kind, setKind] = useState<OpportunityKind>('rightsize');
  const [estMonthlyUsd, setEstMonthlyUsd] = useState('3500');
  const [effortHours, setEffortHours] = useState('16');
  const [confidencePct, setConfidencePct] = useState('80');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent, targetId: string) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await createOpportunity(store, me, {
        targetId,
        title,
        service,
        kind,
        estMonthlyUsd: Number(estMonthlyUsd),
        effortHours: Number(effortHours),
        confidencePct: Number(confidencePct),
      });
      setTitle('');
      await snapshot.reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not log opportunity.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader title="Sap book" subtitle="Log cloud savings opportunities into the evaporator pipeline." />

        <DataState state={snapshot} empty={<EmptyState title="No savings target" />}>
          {(data) => {
            const summary = computeTargetSummary(data.target, data.opportunities, data.readings);
            return (
              <>
                <StatStrip>
                  <Stat label="Opportunities" value={String(data.opportunities.length)} />
                  <Stat
                    label="Weighted pipeline / mo"
                    value={`$${Math.round(summary.riskWeightedPipelineMonthlyUsd).toLocaleString()}`}
                  />
                  <Stat label="Verified run-rate / yr" value={`$${Math.round(summary.runRateUsd).toLocaleString()}`} />
                  <Stat label="Target coverage" value={`${summary.coveragePct}%`} />
                </StatStrip>

                <Section title="Log an opportunity">
                  <form
                    onSubmit={(e) => void handleSubmit(e, data.target.id)}
                    className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <Field label="Opportunity title" htmlFor="opp-title" className="sm:col-span-2 lg:col-span-3">
                      <Input
                        id="opp-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Rightsize Compute-Core staging fleet"
                        required
                      />
                    </Field>
                    <Field label="Service" htmlFor="opp-service">
                      <Select id="opp-service" value={service} onChange={(e) => setService(e.target.value)}>
                        {KNOWN_SERVICES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Kind" htmlFor="opp-kind">
                      <Select id="opp-kind" value={kind} onChange={(e) => setKind(e.target.value as OpportunityKind)}>
                        {(Object.keys(KIND_LABELS) as OpportunityKind[]).map((k) => (
                          <option key={k} value={k}>
                            {KIND_LABELS[k]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Est. monthly saving ($)" htmlFor="opp-est">
                      <Input
                        id="opp-est"
                        type="number"
                        min="1"
                        value={estMonthlyUsd}
                        onChange={(e) => setEstMonthlyUsd(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Effort (hours)" htmlFor="opp-effort">
                      <Input
                        id="opp-effort"
                        type="number"
                        min="1"
                        value={effortHours}
                        onChange={(e) => setEffortHours(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Confidence (%)" htmlFor="opp-conf">
                      <Input
                        id="opp-conf"
                        type="number"
                        min="10"
                        max="100"
                        value={confidencePct}
                        onChange={(e) => setConfidencePct(e.target.value)}
                        required
                      />
                    </Field>
                    <div className="flex items-end">
                      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                        {submitting ? 'Logging…' : 'Log opportunity'}
                      </Button>
                    </div>
                    {formError && (
                      <div className="sm:col-span-2 lg:col-span-3">
                        <InlineError error={formError} />
                      </div>
                    )}
                  </form>
                </Section>

                <Section title="Pipeline ledger">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Title</Th>
                          <Th>Service</Th>
                          <Th>Kind</Th>
                          <Th>Stage</Th>
                          <Th>Owner</Th>
                          <Th numeric>Est $/mo</Th>
                          <Th numeric>Conf</Th>
                          <Th numeric>Weighted $/mo</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {data.opportunities.map((o) => (
                          <Tr key={o.id}>
                            <Td className="font-medium">{o.title}</Td>
                            <Td>{o.service}</Td>
                            <Td>{KIND_LABELS[o.kind]}</Td>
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
                            <Td numeric>${o.estMonthlyUsd.toLocaleString()}</Td>
                            <Td numeric>{o.confidencePct}%</Td>
                            <Td numeric>${riskWeightedMonthly(o).toLocaleString()}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
