import { expect, test } from '@playwright/test';

// Unique serial per run so repeated E2E runs don't clash on the unique constraint.
function uniqueSerial(): string {
  const b36 = (n: number) => n.toString(36).toUpperCase().padStart(4, '0').slice(-4);
  const now = Date.now();
  return `SKY-${b36(now % 1_000_000)}-${b36((now / 7) % 1_000_000 | 0)}`;
}

// datetime-local wants "YYYY-MM-DDTHH:mm" in local time.
function localInput(daysAhead: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

test('full flow: register drone → schedule → transition → verify', async ({ page }) => {
  const serial = uniqueSerial();

  // 1. Register a drone.
  await page.goto('/drones');
  await page.getByTestId('drone-serial-input').fill(serial);
  await page.getByTestId('drone-model-select').selectOption('MATRICE_300');
  await page.getByTestId('create-drone-submit').click();
  await expect(page.getByTestId('drones-table')).toContainText(serial);

  // 2. Schedule a mission for that drone.
  await page.goto('/missions');
  await page.getByTestId('mission-name').fill('E2E turbine sweep');
  await page.getByTestId('mission-drone').selectOption({ label: serial });
  await page.getByTestId('mission-pilot').fill('E2E Pilot');
  await page.getByTestId('mission-site').fill('E2E Site');
  // Far-future so the new mission sorts to the top of the (planned_start DESC) list.
  await page.getByTestId('mission-start').fill(localInput(400, 9));
  await page.getByTestId('mission-end').fill(localInput(400, 11));
  await page.getByTestId('schedule-submit').click();
  await expect(page.getByTestId('missions-table')).toContainText('E2E turbine sweep');

  // 3. Transition PLANNED → PRE_FLIGHT → IN_PROGRESS → COMPLETED.
  const row = page.getByTestId('missions-table').locator('tr', { hasText: 'E2E turbine sweep' });
  await row.getByTestId('mission-action-pre-flight-check').click();
  await expect(row).toContainText('PRE FLIGHT CHECK');
  await row.getByTestId('mission-action-start').click();
  await expect(row).toContainText('IN PROGRESS');

  // Completing prompts for flight hours — accept the dialog with a value.
  page.once('dialog', (dialog) => dialog.accept('2.5'));
  await row.getByTestId('mission-action-complete').click();
  await expect(row).toContainText('COMPLETED');

  // 4. Verify the drone reflects the logged hours and is AVAILABLE again.
  await page.goto('/drones');
  await page.getByTestId('drones-table').getByText(serial).click();
  await expect(page.getByTestId('drone-detail-serial')).toContainText('AVAILABLE');
  await expect(page.getByTestId('detail-flight-hours')).toHaveText('2.5');
  await expect(page.getByTestId('mission-history')).toContainText('E2E turbine sweep');
});
