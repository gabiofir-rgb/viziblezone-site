// Serve dist locally before running. VZ_CHROME can select an installed browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const origin = process.argv[2] || 'http://127.0.0.1:8766';
const output = 'docs/review/site-fix-screens';
const pages = fs.readdirSync('dist', { recursive: true }).filter(file => file.endsWith('.html')).sort();
const navLabels = ['VZ PTT', 'How it works', 'Field measurements', 'Company', 'Request a pilot'];

async function checkScene(page) {
  assert.equal(await page.locator('#sim').getAttribute('data-state'), 'rest');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  await page.getByLabel('Without VZ', { exact: true }).check();
  assert.equal(await page.locator('#sim').getAttribute('data-vz'), 'without');
  await page.getByLabel('With VZ', { exact: true }).check();
  assert.equal(await page.locator('#sim').getAttribute('data-vz'), 'with');
}

async function checkPage(page, file, width, height) {
  await page.goto(new URL(file, origin).href);
  await page.evaluate(() => document.fonts.ready);
  const scene = file === 'demos.html' || file === 'sims/demos-team/index.html';
  if (scene) await page.waitForFunction(() => window.VZSim);
  const nav = page.locator('#site-nav a');
  assert.deepEqual(await nav.allTextContents(), navLabels);
  assert.equal(await page.locator('h1').count(), 1);
  assert(await page.title());
  for (const selector of ['[name="description"]', '[property="og:title"]', '[property="og:description"]', '[property="og:image"]']) {
    assert(await page.locator(selector).getAttribute('content'));
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  const name = file.includes('/') ? 'group-ptt' : path.basename(file, '.html');
  if (name === 'index' || name === 'public-safety') {
    const box = await page.locator('.hero-actions .button').boundingBox();
    assert(box.y + box.height <= height);
  }
  if (name === 'index') {
    const direction = await page.locator('#direction .lead').boundingBox();
    assert(direction.y + direction.height <= height);
  }
  await page.screenshot({ path: path.join(output, name + '-' + width + 'x' + height + '.png') });

  if (scene) await checkScene(page);
  else assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('/simkit/'))), false);

  if (width === 390) {
    const menu = page.getByRole('button', { name: 'Menu' });
    await menu.click();
    assert(await nav.last().isVisible());
    await page.keyboard.press('Escape');
    assert(await menu.evaluate(el => el === document.activeElement));
  }
}

async function checkContactPath(page) {
  await page.goto(origin);
  await page.getByRole('link', { name: 'See how push-to-talk works' }).click();
  assert(page.url().endsWith('demos.html#group-ptt'));
  await page.goto(origin);
  const pilot = page.locator('.hero-actions .button');
  await page.keyboard.press('Tab');
  await pilot.focus();
  assert.equal(await pilot.evaluate(el => getComputedStyle(el).outlineColor), 'rgb(255, 255, 255)');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/contact.html');
  const email = page.getByRole('link', { name: 'Email the VZ PTT team' });
  const url = new URL(await email.getAttribute('href'));
  assert.equal(url.protocol, 'mailto:');
  assert.equal(url.pathname, 'info@vizible.zone');
  assert.equal(url.searchParams.get('subject'), 'Request a VZ PTT pilot');
  assert.deepEqual(url.searchParams.get('body').trim().split(/:\s*/).filter(Boolean),
    ['Organisation', 'Operating setting', 'Where your team loses contact', 'Phones in use']);
  assert(await page.locator('.hero').getByText('info@vizible.zone', { exact: true }).isVisible());
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.VZ_CHROME });
  try {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('requestfailed', req => errors.push(req.url()));
      page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()); });
      for (const file of pages) await checkPage(page, file, width, height);
      await checkContactPath(page);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(pages.length + ' pages at two sizes. Screenshots, navigation, scene controls and pilot handoff passed.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
