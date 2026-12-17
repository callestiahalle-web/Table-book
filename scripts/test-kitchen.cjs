// Run after "node scripts/prepare-mobile.mjs" with Playwright and PGlite 0.3.14.
// Set KITCHEN_WEB=1 to test the web edition. No cloud requests or real accounts.
const { chromium } = require('playwright');
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');

const web = process.env.KITCHEN_WEB === '1';
test('Authenticated ' + (web ? 'web' : 'mobile') + ' kitchen, purchases, inventory and garden', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const uid = randomUUID(),
    other = randomUUID();
  await db.exec(`
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
 $$;`);
  await db.exec(fs.readFileSync('supabase_kitchen.sql', 'utf8'));
  await db.query('insert into auth.users(id) values($1), ($2)', [uid, other]);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errs = [],
    calls = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.setDefaultTimeout(4600);
  const base = path.resolve(process.env.MOBILE_WEB || (web ? '.' : 'www'));
  const shots = process.env.SCREEN_DIR;
  const shot = async (n) => {
    if (shots) {
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(shots, n + '.png') });
    }
  };
  const serveLocal = (root) => (r) => {
    const url = new URL(r.request().url()),
      f = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.host !== 'test.local' || !f.startsWith(root + path.sep) || !fs.existsSync(f)) return r.abort();
    return r.fulfill({ path: f });
  };
  await p.route('**/*', serveLocal(base));
  if (!web) await p.addInitScript(() => (window.Capacitor = { isNativePlatform: () => true }));
  let offline = false,
    session = uid;
  const rpcTest = async (args) => {
    if (offline) return { status: 0, error: { message: 'Failed to fetch' } };
    calls.push(args.p_action);
    try {
      const data = await db.transaction(async (tx) => {
        await tx.exec('set local role authenticated');
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [session]);
        return (
          await tx.query('select public.kitchen_action($1,$2,$3,$4,$5) as r', [
            args.p_action,
            args.p_item,
            args.p_slot,
            args.p_revision,
            args.p_account,
          ])
        ).rows[0].r;
      });
      return { data };
    } catch (e) {
      errs.push(e.message);
      return { error: { message: e.message } };
    }
  };
  await p.exposeFunction('rpcTest', rpcTest);
  const login = async (id, page = p) => {
    session = id;
    await page.evaluate((id) => {
      cloud.rpc = (name, args) =>
        name === 'kitchen_action' ? window.rpcTest(args) : Promise.resolve({ data: null });
      setCloudUser({ id });
      renderCloudUi();
      closeTopAuth();
    }, id);
  };
  const f = p.frameLocator('#kitchenFrame');
  const click = async (a) => {
    await f
      .locator('[data-do="' + a + '"]:visible')
      .last()
      .tap();
    await f.locator('.tb-app:not([aria-busy])').waitFor();
  };
  const balance = async (n) => assert.equal((await f.locator('.balance').innerText()).trim(), String(n));
  const open = async () => {
    await p.locator('#kitchenOpen').tap();
    await f.locator('.balance').waitFor();
  };
  const back = async () => p.evaluate(() => goBackPage());
  await p.goto('https://test.local/');
  await p.locator('#countryGrid button').first().waitFor();
  assert.equal(await p.locator('#kitchenFrame').count(), 0);
  await p.locator('#kitchenOpen').tap();
  await p.locator('#topAuthPanel').waitFor();
  assert.equal(calls.length, 0);
  await login(uid);
  if (web) {
    assert.equal(await p.locator('script[src*="android-updates"]').count(), 0);
    for (const width of [961, 1024, 1121, 1131, 1280, 1440, 1920]) {
      await p.setViewportSize({width, height: 900});
      await p.locator('#kitchenMenu').waitFor();
      const right = await p.locator('.reader-tools').evaluate(el => el.getBoundingClientRect().right);
      assert(right <= width + 1, 'Header width ' + width + ' overflows to ' + right);
    }
    await p.locator('#kitchenMenu').click();
    await balance(120);
    await click('tasks');
    await p.goBack();
    await f.locator('.scrim').waitFor({state: 'hidden'});
    await balance(120);
    await p.goBack();
    await p.locator('#kitchenFrame').waitFor({state: 'detached'});
    await p.setViewportSize({width: 390, height: 844});
  }
  await p.locator('#navMore').tap();
  await p.locator('#kitchenMenu').waitFor();
  await shot('menu');
  await p.locator('#kitchenMenu').tap();
  await f.locator('.balance').waitFor();
  await balance(120);
  await shot('garden');
  await click('go:2');
  await click('style:1');
  await shot('purchase');
  await back();
  await balance(120);
  await click('style:1');
  await click('apply:1');
  await balance(20);
  if (web && process.env.KITCHEN_MOBILE_DIR) {
    // A separate browser context cannot see this tab's cache or localStorage.
    const phone = await browser.newPage({ viewport: {width: 390, height: 844}, isMobile: true });
    phone.on('pageerror', e => errs.push(e.message));
    await phone.route('**/*', serveLocal(path.resolve(process.env.KITCHEN_MOBILE_DIR)));
    await phone.addInitScript(() => (window.Capacitor = {isNativePlatform: () => true}));
    await phone.exposeFunction('rpcTest', rpcTest);
    await phone.goto('https://test.local/');
    await phone.locator('#countryGrid button').first().waitFor();
    await login(uid, phone);
    await phone.locator('#kitchenOpen').click();
    const room = phone.frameLocator('#kitchenFrame');
    assert.equal((await room.locator('.balance').innerText()).trim(), '20');
    await room.locator('[data-do="go:2"]').click();
    assert.equal(await room.locator('[data-do="style:1"]').getAttribute('aria-pressed'), 'true');
    await phone.close();
  }
  await click('style:2');
  assert.equal(await f.locator('[data-do="apply:2"]').count(), 0);
  await click('close');
  await click('style:0');
  await click('style:1');
  await balance(20);
  await click('go:0');
  await click('collect:0');
  await click('pick:0');
  await balance(40);
  await click('plot:0');
  await click('from:7');
  await click('askbuy:7:0');
  await click('buy:7:0');
  await balance(26);
  await click('plant:7:0');
  await click('water:0');
  assert.equal(await f.locator('[data-do="water:0"]').count(), 0);
  await click('water:1');
  await click('collect:1');
  await click('pick:1');
  await balance(41);
  await click('go:2');
  await click('type:1');
  await click('thing:4');
  await click('offer:4:0');
  await click('put:4:0');
  await balance(6);
  await click('thing:4');
  await click('archive:4');
  await click('go:1:3');
  await click('restore:4');
  await click('thing:4');
  await click('put:4:0');
  await click('go:2');
  await click('type:2');
  await click('cat:1');
  await balance(6);
  await click('go:1');
  await shot('pantry');
  await click('tasks');
  await f.locator('[data-do="dish:0"]').tap();
  await p.locator('#modal.open #recipeSteps [data-check]').first().waitFor({ state: 'attached' });
  await p.locator('#modal [aria-controls="recipeSteps"]').first().click();
  assert.equal(await p.locator('#kitchenReward').isVisible(), false);
  await p.locator('#recipeSteps [data-check]').evaluateAll((list) => list.forEach((c) => c.click()));
  await p.locator('#kitchenReward').click();
  await p.locator('#kitchenReward').filter({ hasText: 'Награда получена' }).waitFor();
  await p.evaluate(() => closeModalInstant());
  await open();
  await balance(6);
  await click('tasks');
  assert.match(await f.locator('[data-do="dish:0"]').innerText(), /Получено/);
  await back();
  await back();
  offline = true;
  await open();
  await f.locator('.sync').waitFor();
  await balance(6);
  offline = false;
  await click('refresh');
  await f.locator('.sync').waitFor({ state: 'hidden' });
  await login(other);
  assert.equal(await p.locator('#kitchenFrame').count(), 0);
  await open();
  await balance(120);
  await login(uid);
  await open();
  await balance(6);
  await p.evaluate(() => document.body.classList.add('dark'));
  await back();
  await open();
  await f.locator('.tb-app.night').waitFor();
  for (const width of web ? [320, 360, 390, 430, 768, 960, 1024, 1366] : [320, 360, 390, 430]) {
    await p.setViewportSize({ width, height: 800 });
    for (const action of ['go:0', 'go:1', 'go:2', 'type:1']) {
      await click(action);
      assert(await f.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    }
  }
  await shot('dark');
  if (web) {
    await click('go:0');
    await click('tasks');
    await p.keyboard.press('Escape');
    await f.locator('.scrim').waitFor({state:'hidden'});
    await balance(6);
    await p.keyboard.press('Escape');
    await p.locator('#kitchenFrame').waitFor({state: 'detached'});
  }
  assert.deepEqual(errs, []);
  assert.equal(calls.filter((a) => a === 'recipe').length, 1);
});
