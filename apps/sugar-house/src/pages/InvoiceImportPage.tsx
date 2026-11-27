import { useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  EmptyState,
  Field,
  InlineError,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { CsvRowError } from '../domain/rules';
import { importCostReadingsCsv, loadSnapshot } from '../domain/store';
import type { Schema } from '../model';

const SAMPLE_CSV = `month,service,actualUsd,usage
2026-12-01,Compute-Core,71200,1380
2026-12-01,Unknown-Cloud,15000,900
2026-12-01,Object-Storage,33400,1380`;

export function InvoiceImportPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);

  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [submitting, setSubmitting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [rowErrors, setRowErrors] = useState<CsvRowError[]>([]);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleImport = async (e: React.FormEvent, targetId: string) => {
    e.preventDefault();
    setErrMsg(null);
    setImportedCount(null);
    setRowErrors([]);
    setSubmitting(true);
    try {
      const res = await importCostReadingsCsv(store, me, targetId, csv);
      setImportedCount(res.imported);
      setRowErrors(res.parsed.errors);
      await snapshot.reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="Invoice import"
          subtitle="Import monthly cloud cost readings (month,service,actualUsd,usage). Invalid rows are reported while valid rows import."
        />

        <DataState state={snapshot} empty={<EmptyState title="No savings target" />}>
          {(data) => (
            <Section title="Paste CSV readings">
              <form onSubmit={(e) => void handleImport(e, data.target.id)} className="space-y-4">
                <Field label="CSV payload (month,service,actualUsd,usage)" htmlFor="csv-input">
                  <TextArea
                    id="csv-input"
                    rows={6}
                    value={csv}
                    onChange={(e) => setCsv(e.target.value)}
                    className="font-mono text-xs"
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={!me.isAdmin || submitting}>
                    {submitting ? 'Importing…' : 'Import readings'}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setCsv(SAMPLE_CSV)}>
                    Load sample with bad row
                  </Button>
                </div>
                {!me.isAdmin && (
                  <Callout tone="warn">Only the FinOps lead can import monthly cost readings.</Callout>
                )}
                {errMsg && <InlineError error={errMsg} />}
                {importedCount !== null && (
                  <Callout tone="ok">
                    Imported {importedCount} valid reading{importedCount === 1 ? '' : 's'}.
                    {rowErrors.length > 0 ? ` ${rowErrors.length} row(s) skipped with errors.` : ''}
                  </Callout>
                )}
                {rowErrors.length > 0 && (
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Line</Th>
                          <Th>Row</Th>
                          <Th>Error</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {rowErrors.map((re) => (
                          <Tr key={re.line}>
                            <Td className="font-mono">{re.line}</Td>
                            <Td className="font-mono text-xs">{re.raw}</Td>
                            <Td>
                              <Badge tone="bad">{re.reason}</Badge>
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                )}
              </form>
            </Section>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
