// Run after "node scripts/prepare-mobile.mjs" with Playwright and PGlite 0.3.14.
// No cloud requests or real accounts. Exercise both APK documents against the actual SQL.
const { chromium } = require('playwright');
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');

test('Authenticated mobile kitchen, purchases, inventory and garden', async (t) => {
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
  const base = path.resolve(process.env.MOBILE_WEB || 'www');
  const shots = process.env.SCREEN_DIR;
  const shot = async (n) => {
    if (shots) {
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(shots, n + '.png') });
    }
  };
  await p.route('**/*', (r) => {
    const url = new URL(r.request().url()),
      f = path.resolve(base, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.host !== 'test.local' || !f.startsWith(base + path.sep) || !fs.existsSync(f)) return r.abort();
    return r.fulfill({ path: f });
  });
  await p.addInitScript(() => (window.Capacitor = { isNativePlatform: () => true }));
  let offline = false,
    session = uid;
  await p.exposeFunction('rpcTest', async (args) => {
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
  });
  const login = async (id) => {
    session = id;
    await p.evaluate((id) => {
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
  for (const width of [320, 360, 390, 430]) {
    await p.setViewportSize({ width, height: 800 });
    for (const action of ['go:0', 'go:1', 'go:2', 'type:1']) {
      await click(action);
      assert(await f.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    }
  }
  await shot('dark');
  assert.deepEqual(errs, []);
  assert.equal(calls.filter((a) => a === 'recipe').length, 1);
});
