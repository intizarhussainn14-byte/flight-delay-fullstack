import { readFileSync } from 'node:fs';
import { expect, Page, test } from '@playwright/test';

const MODELS = [
  { id: 'model_a_baseline', name: 'Model A baseline', minutes: 15 },
  { id: 'model_a_severity_weighted', name: 'Model A severity-weighted', minutes: 15 },
  { id: 'model_b_baseline', name: 'Model B baseline', minutes: 45 },
  { id: 'model_b_severity_weighted', name: 'Model B severity-weighted', minutes: 45 },
];
const NOT_IN_RESEARCH_CONTRACT = [
  'Airline',
  'Operating_Airline',
  'Operated_or_Branded_Code_Share_Partners',
  'IATA_Code_Operating_Airline',
  'DOT_ID_Operating_Airline',
  'Flight_Number_Operating_Airline',
  'Tail_Number',
];

const sample = JSON.parse(
  readFileSync(new URL('../../backend/test_payload.json', import.meta.url), 'utf8'),
);
const features = Object.fromEntries(
  Object.entries(sample).filter(([name]) => !NOT_IN_RESEARCH_CONTRACT.includes(name)),
);

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const research = (page: Page) => page.locator('app-research-prediction');

// The application under test: this machine, or the server in E2E_BASE_URL.
const allowedHosts = ['localhost', '127.0.0.1'];
if (process.env.E2E_BASE_URL) allowedHosts.push(new URL(process.env.E2E_BASE_URL).hostname);

let externalRequests: string[];

test.beforeEach(async ({ page }) => {
  // The page may only call the application under test, never the hosted API.
  externalRequests = [];
  await page.route(
    (url) => !allowedHosts.includes(url.hostname),
    (route) => {
      externalRequests.push(route.request().url());
      return route.abort();
    },
  );
});

test.afterEach(() => expect(externalRequests).toEqual([]));

test('health reaches Flask through Angular and PHP', async ({ request }) => {
  const response = await request.get('/research/health');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.features).toBe(34);
  expect(body.models.map((model: { id: string }) => model.id)).toEqual(MODELS.map(({ id }) => id));
});

for (const { id, name, minutes } of MODELS) {
  test(`${name} predicts through the complete application`, async ({ page }) => {
    await page.goto('/');
    const section = research(page);
    await section.getByRole('combobox', { name: 'Model' }).selectOption(id);
    await section.getByRole('button', { name: 'Load sample' }).click();

    const responsePromise = page.waitForResponse('**/research/predict');
    await section.getByRole('button', { name: 'Predict delay' }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.model).toBe(id);
    expect(body.delay_threshold_minutes).toBe(minutes);
    expect(body.prediction).toBe(body.delay_probability >= body.decision_threshold ? 1 : 0);

    const card = section.locator('.prediction-card');
    await expect(card).toContainText(body.label);
    await expect(card).toContainText(name);
    await expect(card.locator('.probability')).toHaveText(percent(body.delay_probability));
    await expect(card).toContainText(percent(body.decision_threshold));
  });
}

test('an incomplete form is not sent', async ({ page }) => {
  let sent = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/research/predict')) sent++;
  });
  await page.goto('/');
  const section = research(page);
  await section.getByRole('button', { name: 'Load sample' }).click();
  await section.getByLabel('Month', { exact: true }).fill('');
  await section.getByRole('button', { name: 'Predict delay' }).click();
  await expect(section).toContainText('1 of 34 fields need a valid value');
  expect(sent).toBe(0);
});

const { Month, ...withoutMonth } = features;
const INVALID = [
  { name: 'unknown model', data: { model: 'nope', features }, error: 'available models' },
  { name: 'missing feature', data: { model: MODELS[0].id, features: withoutMonth }, error: 'schema' },
  {
    name: 'ArrDelay as a feature',
    data: { model: MODELS[0].id, features: { ...features, ArrDelay: 60 } },
    error: 'schema',
  },
  {
    name: 'wrong value type',
    data: { model: MODELS[0].id, features: { ...features, Month: 'April' } },
    error: 'Month must be a finite number',
  },
  { name: 'missing features', data: { model: MODELS[0].id }, error: 'features must be' },
];
for (const { name, data, error } of INVALID) {
  test(`API rejects ${name}`, async ({ request }) => {
    const response = await request.post('/research/predict', { data });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toContain(error);
  });
}

test('Flask being down turns predictions off until it is back', async ({ page }) => {
  test.skip(!!process.env.E2E_BASE_URL, 'Needs the gateway without Flask that this suite starts');
  // Send the browser's research requests to the gateway that has no Flask service.
  await page.route('**/research/**', (route) =>
    route.continue({ url: route.request().url().replace('localhost:4200', '127.0.0.1:8001') }),
  );
  const health = page.waitForResponse('**/research/health');
  await page.goto('/');
  expect((await health).status()).toBe(503);

  const section = research(page);
  await expect(section.getByRole('alert')).toContainText('Research models are unavailable');
  await expect(section.getByRole('button', { name: 'Predict delay' })).toBeDisabled();

  await page.unroute('**/research/**');
  await section.getByRole('button', { name: 'Try again' }).click();
  await expect(section.getByRole('button', { name: 'Predict delay' })).toBeEnabled();
});

test('Flask going down during use shows an error', async ({ page }) => {
  test.skip(!!process.env.E2E_BASE_URL, 'Needs the gateway without Flask that this suite starts');
  await page.goto('/');
  const section = research(page);
  await section.getByRole('button', { name: 'Load sample' }).click();
  await expect(section.getByRole('button', { name: 'Predict delay' })).toBeEnabled();
  await page.route('**/research/predict', (route) =>
    route.continue({ url: 'http://127.0.0.1:8001/research/predict' }),
  );
  await section.getByRole('button', { name: 'Predict delay' }).click();
  await expect(section.getByRole('alert')).toContainText('Prediction service is unavailable');
});

test('the original prediction form still works', async ({ page }) => {
  await page.goto('/');
  const form = page.locator('main > .workspace');
  await form.getByRole('button', { name: 'Load sample' }).click();
  await form.getByRole('button', { name: 'Analyze flight' }).click();
  await expect(form.locator('.probability')).toHaveText('39.5%');
});
