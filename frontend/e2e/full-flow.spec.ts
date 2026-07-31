import { expect, test, type Page } from '@playwright/test';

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

// Register a drone on the /drones page and wait for it to land in the table.
async function registerDrone(page: Page, serial: string): Promise<void> {
  await page.goto('/drones');
  await page.getByTestId('drone-serial-input').fill(serial);
  await page.getByTestId('drone-model-select').selectOption('MATRICE_300');
  await page.getByTestId('create-drone-submit').click();
  await expect(page.getByTestId('drones-table')).toContainText(serial);
}

// Fill + submit the schedule form for a given drone. Caller must already be on
// /missions. Far-future by default so the new mission sorts to the top of the
// (planned_start DESC) list and stays on page 1.
async function fillScheduleForm(
  page: Page,
  opts: { name: string; serial: string; daysAhead?: number },
): Promise<void> {
  const days = opts.daysAhead ?? 400;
  await page.getByTestId('mission-name').fill(opts.name);
  await page.getByTestId('mission-drone').selectOption({ label: opts.serial });
  await page.getByTestId('mission-pilot').fill('E2E Pilot');
  await page.getByTestId('mission-site').fill('E2E Site');
  await page.getByTestId('mission-start').fill(localInput(days, 9));
  await page.getByTestId('mission-end').fill(localInput(days, 11));
  await page.getByTestId('schedule-submit').click();
}

// 1. The happy path across every layer: registry → scheduling → lifecycle → drone rollup.
test('full flow: register drone → schedule → transition → verify', async ({ page }) => {
  const serial = uniqueSerial();
  // Unique per run too — a hardcoded name collides with COMPLETED missions left
  // by earlier runs, making the row locator match multiple rows (strict-mode fail).
  const missionName = `E2E turbine sweep ${serial}`;

  await registerDrone(page, serial);

  // Schedule a mission for that drone.
  await page.goto('/missions');
  await fillScheduleForm(page, { name: missionName, serial });
  await expect(page.getByTestId('missions-table')).toContainText(missionName);

  // Transition PLANNED → PRE_FLIGHT → IN_PROGRESS → COMPLETED.
  const row = page.getByTestId('missions-table').locator('tr', { hasText: missionName });
  await row.getByTestId('mission-action-pre-flight-check').click();
  await expect(row).toContainText('PRE FLIGHT CHECK');
  await row.getByTestId('mission-action-start').click();
  await expect(row).toContainText('IN PROGRESS');

  // Completing prompts for flight hours — accept the dialog with a value.
  page.once('dialog', (dialog) => dialog.accept('2.5'));
  await row.getByTestId('mission-action-complete').click();
  await expect(row).toContainText('COMPLETED');

  // The drone reflects the logged hours and is AVAILABLE again.
  await page.goto('/drones');
  await page.getByTestId('drones-table').getByText(serial).click();
  await expect(page.getByTestId('drone-detail-serial')).toContainText('AVAILABLE');
  await expect(page.getByTestId('detail-flight-hours')).toHaveText('2.5');
  await expect(page.getByTestId('mission-history')).toContainText(missionName);
});

// 2. Serial format `SKY-XXXX-XXXX` is enforced — a bad serial is rejected, not registered.
test('rejects a malformed serial number', async ({ page }) => {
  await page.goto('/drones');
  await page.getByTestId('drone-serial-input').fill('NOT-A-SERIAL');
  await page.getByTestId('drone-model-select').selectOption('PHANTOM_4');
  await page.getByTestId('create-drone-submit').click();

  await expect(page.getByTestId('create-drone-error')).toBeVisible();
  await expect(page.getByTestId('drones-table')).not.toContainText('NOT-A-SERIAL');
});

// 3. No two missions may overlap on the same drone — the second is rejected (409 → friendly message).
test('rejects a mission overlapping the same drone', async ({ page }) => {
  const serial = uniqueSerial();
  const first = `E2E overlap A ${serial}`;
  const second = `E2E overlap B ${serial}`;

  await registerDrone(page, serial);
  await page.goto('/missions');

  // First mission books the window.
  await fillScheduleForm(page, { name: first, serial, daysAhead: 420 });
  await expect(page.getByTestId('missions-table')).toContainText(first);
  await expect(page.getByTestId('schedule-error')).toBeHidden();

  // Second mission for the same drone in the SAME window is refused.
  await fillScheduleForm(page, { name: second, serial, daysAhead: 420 });
  await expect(page.getByTestId('schedule-error')).toContainText('overlap');
  await expect(page.getByTestId('missions-table')).not.toContainText(second);
});

// 4. Aborting is a valid transition from PLANNED and requires a reason.
test('aborts a planned mission with a reason', async ({ page }) => {
  const serial = uniqueSerial();
  const missionName = `E2E abort ${serial}`;

  await registerDrone(page, serial);
  await page.goto('/missions');
  await fillScheduleForm(page, { name: missionName, serial, daysAhead: 440 });
  await expect(page.getByTestId('missions-table')).toContainText(missionName);

  const row = page.getByTestId('missions-table').locator('tr', { hasText: missionName });
  // Abort prompts for a reason — accept the dialog with one.
  page.once('dialog', (dialog) => dialog.accept('Weather hold'));
  await row.getByTestId('mission-action-abort').click();
  await expect(row).toContainText('ABORTED');
});

// 5. A drone with an upcoming mission cannot be retired — the guard surfaces as an error.
test('blocks retiring a drone that has an upcoming mission', async ({ page }) => {
  const serial = uniqueSerial();
  const missionName = `E2E retire-guard ${serial}`;

  await registerDrone(page, serial);
  await page.goto('/missions');
  await fillScheduleForm(page, { name: missionName, serial, daysAhead: 460 });
  await expect(page.getByTestId('missions-table')).toContainText(missionName);

  // Open the drone's detail page and try to retire it.
  await page.goto('/drones');
  await page.getByTestId('drones-table').getByText(serial).click();
  await page.getByTestId('retire-button').click();

  await expect(page.getByTestId('action-error')).toBeVisible();
  // Still not retired.
  await expect(page.getByTestId('drone-detail-serial')).not.toContainText('RETIRED');
});
