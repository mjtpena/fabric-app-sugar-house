import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  CONSECUTIVE_LEAKS_FOR_REVERT,
  LEAK_THRESHOLD,
  MIN_MONTHS_AFTER,
  STAGE_PROB,
  STALE_APPROVED_DAYS,
  VERIFY_CAP,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="About Sugar House"
          subtitle="Cloud savings pipeline with growth-adjusted verification and leak detection."
        />

        <Section title="What it solves">
          <p className="text-sm leading-relaxed text-muted">
            Finance sets a 20% cloud cost target, engineering logs savings opportunities, some stall after approval, a
            few revert after incidents, and organic usage growth quietly absorbs the rest. Sugar House reconciles every
            stage of the savings pipeline — from sap tank (identified) to finishing pan (verified) — and separates
            in-year cash banked from annualised run-rate.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Threshold</Th>
                  <Th>Effect</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td>Stage probabilities</Td>
                  <Td className="font-mono">
                    {STAGE_PROB.identified * 100}% / {STAGE_PROB.approved * 100}% / {STAGE_PROB.implemented * 100}%
                  </Td>
                  <Td>Risk-weights Identified, Approved, and Implemented pipeline.</Td>
                </Tr>
                <Tr>
                  <Td>Verification window</Td>
                  <Td className="font-mono">{MIN_MONTHS_AFTER} full months</Td>
                  <Td>Refuses verification until 2 full months after implementation.</Td>
                </Tr>
                <Tr>
                  <Td>Verification cap</Td>
                  <Td className="font-mono">{Math.round(VERIFY_CAP * 100)}% of estimate</Td>
                  <Td>Caps verified monthly saving at 125% of estimate and service baseline.</Td>
                </Tr>
                <Tr>
                  <Td>Leak detection</Td>
                  <Td className="font-mono">&lt; {Math.round(LEAK_THRESHOLD * 100)}% of verified</Td>
                  <Td>
                    Draws steam plume; {CONSECUTIVE_LEAKS_FOR_REVERT} consecutive months propose reverting stage.
                  </Td>
                </Tr>
                <Tr>
                  <Td>Stale approval</Td>
                  <Td className="font-mono">{STALE_APPROVED_DAYS} days</Td>
                  <Td>Surfaces approved opportunities not yet implemented in Today.</Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="neutral">
          Supports FinOps cost-avoidance and rate-optimisation governance; not financial or accounting advice.
        </Callout>
      </div>
    </AppShell>
  );
}
