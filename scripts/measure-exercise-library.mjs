/**
 * Lab measurement of /exercises: cold load, warm reload and typing latency.
 *
 * Usage:
 *   npm run build && npx vite preview --port 4302 &
 *   node scripts/measure-exercise-library.mjs http://localhost:4302 my-label
 *
 * The preview server has no /api, so the wger proxy is stubbed with 885 fake
 * records over 9 pages and 150 ms of latency per page. CPU is throttled 4x on
 * a phone-sized viewport. With MEASURE_REAL_CATALOG=1 the live sync is blocked, so typing is
 * measured on the real catalog (885 exercises) instead of the stub's look-alike names. Set CHROMIUM_PATH to use a specific Chromium binary. These are lab numbers, not real-device numbers: use
 * them to compare two builds on the same machine, not as absolute figures.
 */
import { chromium } from '@playwright/test';

const [baseUrl, label = 'run'] = process.argv.slice(2);
if (!baseUrl) {
  console.error('Usage: node scripts/measure-exercise-library.mjs <baseUrl> [label]');
  process.exit(1);
}
const TOTAL = 885;
const PAGE_LIMIT = 100;
const API_LATENCY_MS = 150;

function wgerRecord(id) {
  return {
    id, uuid: `uuid-${id}`, created: '2025-01-01T00:00:00.000Z',
    last_update: '2025-01-01T00:00:00.000Z', last_update_global: '2025-01-01T00:00:00.000Z',
    category: { id: 10, name: 'Strength' }, muscles: [], muscles_secondary: [], equipment: [],
    license: null, license_author: null, images: [],
    translations: [{
      id, uuid: `t-${id}`, name: `Bench Press Variation ${id}`, exercise: id,
      description: '<p>Lab exercise.</p>', created: '2025-01-01T00:00:00.000Z', language: 2,
      aliases: [], notes: [], license: null, license_title: '', license_object_url: '',
      license_author: null, license_author_url: '', license_derivative_source_url: '',
      author_history: [],
    }],
    variations: null, videos: [], author_history: [], total_authors_history: [],
  };
}

function wgerPage(offset) {
  const results = [];
  for (let i = offset; i < Math.min(offset + PAGE_LIMIT, TOTAL); i += 1) results.push(wgerRecord(i + 1));
  const nextOffset = offset + PAGE_LIMIT;
  return {
    count: TOTAL,
    next: nextOffset < TOTAL ? `https://wger.de/api/v2/exerciseinfo/?limit=${PAGE_LIMIT}&offset=${nextOffset}` : null,
    previous: null,
    results,
  };
}

async function newMeasuredPage(context) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.localStorage.setItem('fitwizard-onboarding', JSON.stringify({ state: { isComplete: true, hasStarted: true, userData: { displayName: 'Lab', avatarEmoji: '💪', role: 'user', interestedGoals: ['strength'] } }, version: 0 }));
    window.localStorage.setItem('fitwizard_consent_v1', new Date().toISOString());
    window.localStorage.setItem('fitwizard_analytics_consent', 'false');
  });
  const stats = { lastProxyAt: 0, snapshot: 0, legacy: 0, proxy: 0, bytes: 0, snapshotBytes: 0, legacyBytes: 0, proxyBytes: 0 };
  await page.route('**/api/proxy-wger**', async (route) => {
    // MEASURE_REAL_CATALOG=1: no live sync, so typing runs against the real shipped catalog.
    if (process.env.MEASURE_REAL_CATALOG === '1') {
      await route.abort();
      return;
    }
    const inner = new URL(route.request().url()).searchParams.get('url') || '';
    const offset = Number(new URL(inner).searchParams.get('offset') || 0);
    await new Promise((resolve) => setTimeout(resolve, API_LATENCY_MS));
    const body = JSON.stringify(wgerPage(offset));
    stats.proxy += 1;
    stats.lastProxyAt = Date.now();
    stats.proxyBytes += Buffer.byteLength(body);
    await route.fulfill({ status: 200, contentType: 'application/json', body });
  });
  page.on('response', async (response) => {
    const url = response.url();
    try {
      if (url.includes('wger-snapshot')) {
        const size = (await response.body()).length;
        stats.snapshot += 1; stats.snapshotBytes += size;
      } else if (url.includes('legacy-exercises')) {
        const size = (await response.body()).length;
        stats.legacy += 1; stats.legacyBytes += size;
      }
    } catch { /* body unavailable (e.g. served from cache) */ }
  });
  return { page, stats };
}

async function firstCard(page) {
  const start = Date.now();
  await page.waitForSelector('article[role="button"]', { timeout: 30000 });
  return Date.now() - start;
}

async function settle(page, stats) {
  let last = -1; let stable = 0;
  for (let i = 0; i < 60 && stable < 6; i += 1) {
    await page.waitForTimeout(250);
    if (stats.proxy === last) stable += 1; else { stable = 0; last = stats.proxy; }
  }
}

async function typingLatency(page) {
  return page.evaluate(async () => {
    const input = document.querySelector('input[aria-label="Search exercise library"]');
    if (!input) return null;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const samples = [];
    let value = '';
    for (const ch of 'bench press 12') {
      value += ch;
      const t0 = performance.now();
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await frame();
      samples.push(performance.now() - t0);
    }
    const first = samples[0];
    samples.sort((a, b) => a - b);
    const avg = samples.reduce((s, v) => s + v, 0) / samples.length;
    // `first` is the very first keystroke, which pays any one-time setup (such as building a search index).
    return { avg: Math.round(avg), first: Math.round(first), p90: Math.round(samples[Math.floor(samples.length * 0.9)]), max: Math.round(samples[samples.length - 1]) };
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const result = { label };

  // Cold
  let { page, stats } = await newMeasuredPage(context);
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const coldStart = Date.now();
  await page.goto(`${baseUrl}/exercises`, { waitUntil: 'domcontentloaded' });
  result.coldFirstCardMs = await firstCard(page);
  await settle(page, stats);
  // From navigation to the last catalog page answered: how long the full sync takes.
  result.coldSyncMs = stats.lastProxyAt ? stats.lastProxyAt - coldStart : null;
  result.cold = { ...stats };
  result.typing = await typingLatency(page);
  await page.close();

  // Warm reload in the same context (storage kept)
  ({ page, stats } = await newMeasuredPage(context));
  const client2 = await context.newCDPSession(page);
  await client2.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${baseUrl}/exercises`, { waitUntil: 'domcontentloaded' });
  result.warmFirstCardMs = await firstCard(page);
  await settle(page, stats);
  result.warm = { ...stats };

  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})().catch((error) => { console.error('MEASURE FAILED', error); process.exit(1); });
