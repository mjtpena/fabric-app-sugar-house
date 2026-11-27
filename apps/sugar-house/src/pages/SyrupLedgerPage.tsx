import { SimpleBarChart } from '@x10/shared/charts';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Button,
  DataState,
  EmptyState,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { buildMonthlyLedger, computeTargetSummary } from '../domain/rules';
import { loadSnapshot } from '../domain/store';
import type { Schema } from '../model';

export function SyrupLedgerPage() {
  const { store } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);

  const exportCsv = (ledger: ReturnType<typeof buildMonthlyLedger>) => {
    const header = 'month,nominalSavingUsd,adjustedSavingUsd,cumulativeCashUsd,runRateMonthlyUsd,targetMonthlyUsd';
    const rows = ledger.map(
      (r) =>
        `${r.label},${r.nominalSavingUsd},${r.adjustedSavingUsd},${r.cumulativeCashUsd},${r.runRateMonthlyUsd},${r.targetMonthlyUsd}`,
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sugar-house-syrup-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <DataState state={snapshot} empty={<EmptyState title="No readings yet" />}>
          {(data) => {
            const summary = computeTargetSummary(data.target, data.opportunities, data.readings);
            const ledger = buildMonthlyLedger(data.target, data.opportunities, data.readings);
            return (
              <>
                <PageHeader
                  title="Syrup ledger"
                  subtitle="Cash banked this fiscal year versus annualised verified run-rate."
                  actions={
                    <Button variant="secondary" onClick={() => exportCsv(ledger)} disabled={ledger.length === 0}>
                      Export CSV
                    </Button>
                  }
                />

                <StatStrip>
                  <Stat label="Cash banked (FY)" value={`$${Math.round(summary.cashInFyUsd).toLocaleString()}`} />
                  <Stat label="Annualised run-rate" value={`$${Math.round(summary.runRateUsd).toLocaleString()}`} />
                  <Stat label="Annual target" value={`$${Math.round(summary.annualTargetUsd).toLocaleString()}`} />
                  <Stat label="Target gap" value={`$${Math.round(summary.gapUsd).toLocaleString()}`} />
                </StatStrip>

                <Section title="Monthly growth-adjusted saving vs verified run-rate">
                  <SimpleBarChart
                    title="Adjusted saving ($/mo)"
                    summary="Monthly growth-adjusted savings compared with verified run-rate."
                    height={260}
                    data={ledger}
                    xKey="label"
                    series={[
                      { key: 'adjustedSavingUsd', label: 'Growth-adjusted ($/mo)' },
                      { key: 'runRateMonthlyUsd', label: 'Verified run-rate ($/mo)' },
                    ]}
                  />
                </Section>

                <Section title="Monthly reconciliation">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Month</Th>
                          <Th numeric>Nominal ($/mo)</Th>
                          <Th numeric>Growth-adjusted ($/mo)</Th>
                          <Th numeric>Cumulative cash</Th>
                          <Th numeric>Verified run-rate ($/mo)</Th>
                          <Th numeric>Target ($/mo)</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {ledger.map((r) => (
                          <Tr key={r.month}>
                            <Td className="font-mono">{r.label}</Td>
                            <Td numeric>${r.nominalSavingUsd.toLocaleString()}</Td>
                            <Td numeric>${r.adjustedSavingUsd.toLocaleString()}</Td>
                            <Td numeric>${r.cumulativeCashUsd.toLocaleString()}</Td>
                            <Td numeric>${r.runRateMonthlyUsd.toLocaleString()}</Td>
                            <Td numeric>${r.targetMonthlyUsd.toLocaleString()}</Td>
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
