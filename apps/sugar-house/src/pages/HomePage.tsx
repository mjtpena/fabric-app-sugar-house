import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  EmptyState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
} from '@x10/shared/ui';

import { KIND_LABELS, STAGE_SHORT } from '../domain/config';
import {
  buildTodayItems,
  computeTargetSummary,
  detectLeak,
  riskWeightedMonthly,
  type LeakStatus,
} from '../domain/rules';
import { loadSnapshot } from '../domain/store';
import { EvaporatorStage } from '../evaporator/EvaporatorStage';
import type { EvaporatorLens } from '../evaporator/EvaporatorSvg';
import type { OpportunityStage, Schema } from '../model';

const LENSES: Array<{ value: EvaporatorLens; label: string; key: string }> = [
  { value: 'stage', label: 'Stage', key: '1' },
  { value: 'service', label: 'Service', key: '2' },
  { value: 'kind', label: 'Kind', key: '3' },
  { value: 'owner', label: 'Owner', key: '4' },
  { value: 'confidence', label: 'Confidence', key: '5' },
];

const ROLES = [
  { value: 'lead', label: 'FinOps lead' },
  { value: 'owner', label: 'Owner' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<EvaporatorLens>('stage');
  const [roleView, setRoleView] = useState<string>(me.isAdmin ? 'lead' : 'owner');
  const [focusedOppId, setFocusedOppId] = useState<string | null>(null);
  const [focusedStage, setFocusedStage] = useState<OpportunityStage | null>(null);

  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  usePolling(snapshot.reload, 5000);

  useHotkeys({
    '1': () => setLens('stage'),
    '2': () => setLens('service'),
    '3': () => setLens('kind'),
    '4': () => setLens('owner'),
    '5': () => setLens('confidence'),
    v: () => setRoleView((r) => (r === 'lead' ? 'owner' : 'lead')),
    Escape: () => {
      setFocusedOppId(null);
      setFocusedStage(null);
    },
  });

  const nowIso = useMemo(() => new Date().toISOString(), []);

  const legendItems = [
    { label: 'Copper pan = stage risk-weighted $/mo', color: '#c86d24' },
    { label: 'Steam plume = leak (<70% verified)', color: '#c9563c' },
    { label: 'Bottles = FY cash banked', color: '#b85c1b' },
    { label: 'Sight glass = run-rate vs target', color: '#e2a03f' },
  ];

  return (
    <AppShell immersive>
      <DataState state={snapshot} empty={<EmptyState title="No savings target" />}>
        {(data) => {
          const visibleOpps =
            roleView === 'owner' && !me.isAdmin
              ? data.opportunities.filter((o) => o.ownerSub === me.sub)
              : data.opportunities;
          const summary = computeTargetSummary(data.target, visibleOpps, data.readings);
          const leaks = new Map<string, LeakStatus>();
          for (const o of visibleOpps) {
            leaks.set(o.id, detectLeak(o, data.opportunities, data.readings, data.target));
          }
          const todayRaw = buildTodayItems(data.target, visibleOpps, data.readings, nowIso);
          const todayItems = todayRaw.map((item) => ({
            id: item.id,
            title: item.title,
            meta: item.detail,
            severity: item.severity === 'bad' ? ('bad' as const) : item.severity === 'warn' ? ('warn' as const) : ('info' as const),
          }));

          const handleSelectToday = (item: { id: string }) => {
            const found = todayRaw.find((t) => t.id === item.id);
            if (found?.opportunityId) {
              setFocusedOppId(found.opportunityId);
              setFocusedStage(null);
            } else {
              setFocusedOppId(null);
              setFocusedStage('verified');
            }
          };

          return (
            <StagePage
              label="Sugar House evaporator"
              view={view}
              title={data.target.label}
              meta={`Run-rate $${Math.round(summary.runRateUsd).toLocaleString()}/yr · ${summary.coveragePct}% of $${data.target.annualTargetUsd.toLocaleString()} target`}
              breadcrumb={[
                {
                  label: 'Evaporator',
                  onClick: () => {
                    setFocusedOppId(null);
                    setFocusedStage(null);
                  },
                },
                ...(focusedStage ? [{ label: STAGE_SHORT[focusedStage] }] : []),
              ]}
              topRight={
                <ViewToggle value={view} onChange={setView} stageLabel="Evaporator" glass={view === 'stage'} />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as EvaporatorLens)} />}
              legend={<Legend title="Evaporator key" items={legendItems} collapsible />}
              bottomRight={<ViewAsSwitch options={ROLES} value={roleView} onChange={setRoleView} />}
              side={
                <TodayPanel
                  bare
                  items={todayItems}
                  activeId={focusedOppId ? `leak-${focusedOppId}` : undefined}
                  onSelect={handleSelectToday}
                />
              }
              sideCount={todayItems.length}
              stage={
                <EvaporatorStage
                  target={data.target}
                  opportunities={visibleOpps}
                  summary={summary}
                  leaks={leaks}
                  lens={lens}
                  focusedOppId={focusedOppId}
                  focusedStage={focusedStage}
                  onSelectStage={setFocusedStage}
                  onSelectOpp={setFocusedOppId}
                />
              }
              list={
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted">
                      Showing {visibleOpps.length} opportunities ·{' '}
                      <Link to="/sap-book" className="text-accent-11 underline">
                        Log new in Sap book
                      </Link>
                    </p>
                  </div>
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Opportunity</Th>
                          <Th>Service</Th>
                          <Th>Kind</Th>
                          <Th>Stage</Th>
                          <Th>Owner</Th>
                          <Th numeric>Est $/mo</Th>
                          <Th numeric>Weighted $/mo</Th>
                          <Th>Leak</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {visibleOpps.map((o) => {
                          const leak = leaks.get(o.id);
                          return (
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
                              <Td numeric>${riskWeightedMonthly(o).toLocaleString()}</Td>
                              <Td>
                                {leak?.isLeaking ? (
                                  <Badge tone="bad">-${leak.leakUsd.toLocaleString()}/mo</Badge>
                                ) : (
                                  <span className="text-muted">—</span>
                                )}
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />
          );
        }}
      </DataState>
    </AppShell>
  );
}
