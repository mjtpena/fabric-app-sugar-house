import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const LEAD = 'Clara Vance';

test('smoke: loads evaporator, switches lens and list view, logs opportunity with no console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await openApp(page, '/', LEAD);
  await expect(page.getByTestId('evaporator-stage')).toBeVisible();

  // Switch lens
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Service/ }).click();
  // Switch to list view
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByRole('table')).toBeVisible();

  // Log an opportunity in Sap book
  await openApp(page, '/sap-book', LEAD);
  await page.getByLabel('Opportunity title').fill('Rightsize Compute-Core nightly workers');
  await page.getByRole('button', { name: 'Log opportunity' }).click();
  await expect(page.getByText('Rightsize Compute-Core nightly workers')).toBeVisible();

  expect(errors).toEqual([]);
});

test('AC2 & AC3: Sight glass blocks verification before 2 months and caps verified saving at 125%', async ({ page }) => {
  await openApp(page, '/sight-glass', LEAD);

  // Blocked at 1 month: Dynamic executor scaling on Analytics-Spark
  const blockedRow = page.getByRole('row', { name: /Dynamic executor scaling on Analytics-Spark/ });
  await expect(blockedRow).toBeVisible();
  await blockedRow.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText(/Verification requires 2 full months/)).toBeVisible();

  // Capped at 125%: Compress Object-Storage parquet archives
  const cappedRow = page.getByRole('row', { name: /Compress Object-Storage parquet archives/ });
  await expect(cappedRow).toBeVisible();
  await expect(cappedRow.getByText(/Capped at 125%/)).toBeVisible();
  await cappedRow.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText(/Verified "Compress Object-Storage parquet archives"/)).toBeVisible();
});

test('AC4 & ?nowebgl fallback: leak draws steam plume in SVG fallback and appears in Today', async ({ page }, info) => {
  await openApp(page, '/?nowebgl=1', LEAD);
  const stage = page.getByTestId('evaporator-stage');
  await expect(stage).toHaveAttribute('data-renderer', 'svg');
  await expect(page.getByTestId('evaporator-steam-plumes')).toBeVisible();

  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await expect(page.getByRole('button', { name: /Leak:/ }).first()).toBeVisible();
});

test('AC5: Invoice import flags unknown service row error and imports valid rows', async ({ page }) => {
  await openApp(page, '/invoice-import', LEAD);
  await page.getByRole('button', { name: 'Import readings' }).click();
  await expect(page.getByText(/Imported 2 valid readings/)).toBeVisible();
  await expect(page.getByText(/Unknown service "Unknown-Cloud"/)).toBeVisible();
});
