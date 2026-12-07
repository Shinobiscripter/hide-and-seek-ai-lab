import { test, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
const consoleErrors = new WeakMap<object, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  consoleErrors.set(page, errors);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await expect(page.locator('canvas')).toBeVisible();
});
test('loads, pauses, single-steps, changes cameras, and resets', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const before = await page.getByTestId('sim-time').innerText();
  await page.waitForTimeout(350);
  expect(await page.getByTestId('sim-time').innerText()).toBe(before);
  await page.getByRole('button', { name: 'Single step', exact: true }).click();
  await expect(page.getByTestId('sim-time')).not.toHaveText(before);
  for (const mode of ['top', 'free', 'follow', 'orbit']) {
    await page.getByLabel('Camera', { exact: true }).selectOption(mode);
    await expect(page.getByLabel('Camera', { exact: true })).toHaveValue(mode);
  }
  await page.getByLabel('Simulation speed').selectOption('2');
  await page.getByRole('button', { name: 'Reset round' }).click();
  await expect(page.getByTestId('sim-time')).toHaveText('0.000s');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  if (info.project.name === 'desktop') {
    await page.screenshot({ path: 'evidence/desktop.png', fullPage: true });
  } else {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: 'evidence/mobile.png', fullPage: true });
  }
  expect(errors).toEqual([]);
});
test('editor adds, transforms, duplicates, undoes, saves, exports, reloads and deletes', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('button', { name: 'Edit arena', exact: true }).click();
  const rows = page.locator('.hierarchy button'),
    before = await rows.count();
  await page.getByRole('button', { name: 'Add box', exact: true }).click();
  await expect(rows).toHaveCount(before + 1);
  await page.getByLabel('Position X', { exact: true }).fill('-10.5');
  await page.getByLabel('Position X', { exact: true }).press('Enter');
  await page.getByLabel('Rotation °', { exact: true }).fill('15');
  await page.getByLabel('Rotation °', { exact: true }).press('Enter');
  await page.getByLabel('Size X', { exact: true }).fill('2.5');
  await page.getByLabel('Size X', { exact: true }).press('Enter');
  await page.getByLabel('Mass (kg)', { exact: true }).fill('7');
  await page.getByLabel('Mass (kg)', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Duplicate object' }).click();
  await expect(rows).toHaveCount(before + 2);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(rows).toHaveCount(before + 1);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(rows).toHaveCount(before + 2);
  await page.getByRole('button', { name: 'Delete object', exact: true }).click();
  await expect(rows).toHaveCount(before + 1);
  await page.getByLabel('Map name', { exact: true }).fill('Browser test arena');
  await page.getByRole('button', { name: 'Save map', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('Map saved');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('browser-test-arena.json');
  const path = await download.path();
  const map = JSON.parse(readFileSync(path!, 'utf8'));
  expect(map.objects.length).toBe(before + 1);
  expect(map.objects.at(-1).mass).toBe(7);
  expect(map.objects.at(-1).position.x).toBe(-10.5);
  expect(map.objects.at(-1).size.x).toBe(2.5);
  expect(map.objects.at(-1).rotation).toBeCloseTo(Math.PI / 12);
  await page.screenshot({ path: `evidence/editor-${info.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'Apply map & return' }).click();
  await expect(page.getByTestId('sim-time')).toHaveText('0.000s');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Edit arena', exact: true }).click();
  await page
    .getByLabel('Saved maps', { exact: true })
    .selectOption({ label: 'Browser test arena' });
  await expect(page.getByLabel('Map name', { exact: true })).toHaveValue('Browser test arena');
  await expect(rows).toHaveCount(before + 1);
  expect(errors).toEqual([]);
});
test('loads each arena and rejects a malformed import', async ({ page }) => {
  for (const map of ['barricade', 'ramps', 'basic']) {
    await page.getByLabel('Arena map', { exact: true }).selectOption(map);
    await expect(page.getByTestId('sim-time')).toHaveText('0.000s');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  }
  await page.getByRole('button', { name: 'Edit arena', exact: true }).click();
  await page.getByLabel('Import map file').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":9}'),
  });
  await expect(page.locator('.toast')).toContainText('Import rejected');
});
test('agent inspection, overlays and settings apply without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Agents', exact: true }).click();
  await expect(page.getByText('Rule-based decisions · no trained model')).toBeVisible();
  for (const label of [
    'Navigation',
    'Vision cones',
    'Detection rays',
    'Colliders',
    'Velocity',
    'Targets',
  ])
    await page.getByLabel(label, { exact: true }).check();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Visual quality').selectOption('low');
  await page.getByLabel('Preparation (s)', { exact: true }).fill('0');
  await page.getByLabel('Preparation (s)', { exact: true }).press('Enter');
  await page.getByLabel('Seeking duration (s)', { exact: true }).fill('1');
  await page.getByLabel('Seeking duration (s)', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Apply settings & reset', exact: true }).click();
  await expect(page.getByTestId('sim-time')).toHaveText('0.000s');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByText('ROUND COMPLETE', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.stat').nth(1).locator('strong')).toHaveText('1');
  expect(errors).toEqual([]);
});
test('runs real ONNX inference with a clearly labeled test fixture', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Agents', exact: true }).click();
  await page.getByText('Controller & ONNX policy', { exact: true }).click();
  await page
    .getByLabel('ONNX model', { exact: true })
    .setInputFiles('tests/fixtures/constant-action.onnx');
  await page
    .getByLabel('Model metadata', { exact: true })
    .setInputFiles('tests/fixtures/constant-action.json');
  await page.getByRole('button', { name: 'Load policy for this agent', exact: true }).click();
  await expect(page.locator('.controller-banner strong')).toHaveText('ONNX Policy', {
    timeout: 30000,
  });
  await expect(page.locator('.toast')).toContainText('inference validated');
  for (let i = 0; i < 6; i++)
    await page.getByRole('button', { name: 'Single step', exact: true }).click();
  await expect(page.locator('.telemetry dd').filter({ hasText: '0.25 / 0.00' })).toHaveCount(1);
  await expect(page.getByText('test-fixture (unverified claim)', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test.afterEach(async ({ page }) => {
  expect(consoleErrors.get(page) ?? []).toEqual([]);
});

test('measures a short render cadence sample', async ({ page }, info) => {
  await page.getByLabel('Arena map', { exact: true }).selectOption('ramps');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const timing = await page.evaluate(async () => {
    const intervals: number[] = [];
    let last = performance.now();
    const start = last;
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        intervals.push(now - last);
        last = now;
        if (now - start >= 3000) resolve();
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    intervals.sort((a, b) => a - b);
    return {
      samples: intervals.length,
      wallMs: last - start,
      meanFps: (intervals.length * 1000) / (last - start),
      p95FrameMs: intervals[Math.floor(intervals.length * 0.95)],
    };
  });
  writeFileSync(
    `evidence/performance-${info.project.name}.json`,
    JSON.stringify(
      {
        ...timing,
        viewport: page.viewportSize(),
        renderer: 'Chromium headless SwiftShader',
        map: 'Ramp Arena',
        quality: 'high',
        note: '3-second smoke measurement, not a target-device benchmark',
      },
      null,
      2,
    ),
  );
  expect(timing.samples).toBeGreaterThan(0);
});
