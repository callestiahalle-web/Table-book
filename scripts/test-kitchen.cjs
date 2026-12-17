// Run after "node scripts/prepare-mobile.mjs" with Playwright and PGlite 0.3.14.
// Set KITCHEN_WEB=1 to test the web edition. No cloud requests or real accounts.
// Optional KITCHEN_MOBILE_DIR = assets/public extracted from the legacy 1.0.51 APK.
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
  const phoneOptions = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    offline: true, serviceWorkers: 'block' };
  const p = await browser.newPage(phoneOptions);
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
  // The old APK has separate browser storage, but uses the same server-side account.
  const withLegacyPhone = async (account, check) => {
    const phone = await browser.newPage(phoneOptions);
    const events = [];
    try {
      phone.setDefaultTimeout(4600);
      phone.on('pageerror', e => errs.push(e.message));
      await phone.route('**/*', serveLocal(path.resolve(process.env.KITCHEN_MOBILE_DIR)));
      await phone.addInitScript(() => (window.Capacitor = {isNativePlatform: () => true}));
      await phone.exposeFunction('rpcTest', async args => {
        const reply = await rpcTest(args);
        events.push({ action: args.p_action, ...reply.data });
        return reply;
      });
      await phone.goto('https://test.local/');
      await phone.locator('#countryGrid button').first().waitFor();
      await login(account, phone);
      await phone.locator('#kitchenOpen').tap();
      const room = phone.frameLocator('#kitchenFrame');
      await room.locator('.balance').waitFor();
      assert.equal(events[0].action, 'read', 'expected the original unprefixed 1.0.51 RPC');
      await check(room, events);
    } finally {
      await phone.close();
    }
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
    await withLegacyPhone(uid, async room => {
      assert.equal((await room.locator('.balance').innerText()).trim(), '20');
      await room.locator('[data-do="go:2"]').tap();
      assert.equal(await room.locator('[data-do="style:1"]').getAttribute('aria-pressed'), 'true');
    });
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
  assert.equal(calls.filter((a) => a === 'v2:recipe').length, 1);

  await t.test('Holiday decor, archived ownership and bundle discount', async () => {
    // Only the second synthetic profile receives extra funds in this in-memory database.
    await db.query(`update tb_kitchen.profiles set room=jsonb_set(room,'{coins}','220'::jsonb),
      revision=revision+1 where owner=$1`, [other]);
    const saved = async () => (await db.query('select room from tb_kitchen.profiles where owner=$1', [other])).rows[0].room;
    await login(other);
    await open();
    await balance(220);
    await click('go:2');
    await click('type:1');
    const prices = [20, 25, 30, 35, 45, 45, 25, 40, 65];
    for (const [index, price] of prices.entries()) {
      const item = f.locator('[data-do="thing:' + (index + 9) + '"]:visible');
      assert.match(await item.innerText(), new RegExp('\\b' + price + '\\b'));
    }
    await click('holiday');
    await f.locator('[data-do="bundle"]').waitFor();
    assert.match(await f.locator('.scrim').innerText(), /\b160\b/);
    await click('close');
    assert.equal((await saved()).coins, 220);

    await click('thing:17');
    await click('offer:17:0');
    await click('put:17:0');
    await balance(155);
    assert.deepEqual((await saved()).table, [17, 8]);
    await click('thing:13');
    await click('offer:13:1');
    await click('put:13:1');
    await balance(110);
    await click('thing:17');
    await click('archive:17');
    assert.deepEqual((await saved()).hidden, [17]);
    assert.deepEqual((await saved()).table, [null, 13]);

    // 160 minus 65 for the archived tree and 45 for the item still on the table.
    await click('holiday');
    assert.match(await f.locator('.scrim').innerText(), /\b50\b/);
    await click('bundle');
    await balance(60);
    const purchased = await saved();
    assert.deepEqual([...purchased.decor].sort((a,b) => a-b), [3, 8, 13, 14, 15, 16, 17]);
    assert.deepEqual(purchased.hidden, [17]);
    assert.deepEqual(purchased.table, [null, 13]);
    assert.equal(calls.filter(a => a === 'v2:bundle').length, 1);

    if (process.env.KITCHEN_MOBILE_DIR) {
      await withLegacyPhone(other, async (room, events) => {
        assert.deepEqual(events[0].state.decor, [3, 8]);
        assert.deepEqual(events[0].state.hidden, []);
        assert.deepEqual(events[0].state.table, [null, null]);
        const tap = async action => {
          await room.locator('[data-do="' + action + '"]:visible').last().tap();
          await room.locator('.tb-app:not([aria-busy])').waitFor();
        };
        // The legacy UI sees an empty right slot. Writing there must not erase item 13.
        await tap('table:1');
        await tap('thing:3');
        await tap('put:3:1');
        assert.equal(events.find(e => e.action === 'put')?.status, 'stale');
        assert.deepEqual(await saved(), purchased);
        await tap('go:1');
        await tap('bin:3');
        assert.equal(await room.locator('[data-do="restore:17"]').count(), 0);
        await tap('go:2');
        await tap('type:2');
        await tap('cat:2');
        assert.deepEqual(await saved(), { ...purchased, cat: 2 });
      });
    }

    // Reopen from the server and restore the tree without buying it twice.
    await login(uid);
    await open();
    await balance(6);
    await login(other);
    await open();
    await click('go:1');
    await click('bin:3');
    await click('restore:17');
    await click('thing:17');
    await click('put:17:0');
    await balance(60);
    assert.deepEqual((await saved()).hidden, []);
    assert.deepEqual((await saved()).table, [17, 13]);
  });

  await t.test('Preview, purchase and reuse five kitchen fittings', async () => {
    // Independent local profile, enough coins to buy each of the ten finishes exactly once.
    const owner = randomUUID();
    const prices = [25, 30, 20, 35, 15];
    let coins = 2 * prices.reduce((sum, n) => sum + n, 0);
    await db.query('insert into auth.users(id) values($1)', [owner]);
    await p.setViewportSize(web ? { width: 1280, height: 900 } : { width: 390, height: 844 });
    await login(owner);
    const created = await rpcTest({ p_account: owner, p_action: 'v2:read', p_item: -1, p_slot: -1, p_revision: -1 });
    assert.equal(created.data.status, 'ok');
    await db.query(`update tb_kitchen.profiles set room=jsonb_set(room,'{coins}',to_jsonb($1::int)),
      revision=revision+1 where owner=$2`, [coins, owner]);
    const saved = async () => (await db.query('select revision, room from tb_kitchen.profiles where owner=$1', [owner])).rows[0];
    const original = await saved();
    const expected = [0, 0, 0, 0, 0], owned = new Set();
    const panel = f.locator('.panel'), scene = f.locator('.tb-scene');
    const control = (parent, action) => parent.locator('[data-do="' + action + '"]:visible');
    const checkScene = async (slot = -1, item = 0) => {
      // Multiple curtain/towel regions must show the same finish for their shared slot.
      const painted = await scene.locator('[data-do^="fitting:"]:visible').evaluateAll(nodes =>
        [...new Set(nodes.map(el => el.dataset.do + ':' + el.dataset.finish))].sort());
      assert.deepEqual(painted, expected.map((choice, i) => 'fitting:' + i + ':' + (i === slot ? item : choice)));
    };
    const mutations = () => calls.filter(action => action === 'v2:furnish').length;
    const initialCalls = mutations();
    let confirmed = 0;
    const checkState = async (previewSlot, previewItem) => {
      const { room, revision } = await saved();
      assert.equal(Number(revision), Number(original.revision) + confirmed);
      assert.equal(mutations(), initialCalls + confirmed);
      assert.equal(room.coins, coins);
      assert.deepEqual(room.furnishing, expected);
      assert.deepEqual([...room.finishes].sort((a,b) => a-b), [...owned].sort((a,b) => a-b));
      await balance(coins);
      await checkScene(previewSlot, previewItem);
    };
    const fitting = async (slot, from = panel) => {
      // The scene and the panel intentionally have controls with identical data-do values.
      const buttons = control(from, 'fitting:' + slot);
      await (from === scene ? buttons.first() : buttons.last()).tap();
      await control(panel, 'try:1').waitFor();
      assert.equal(await scene.isVisible(), true);
      assert.equal(await f.locator('.scrim').isVisible(), false);
    };
    const change = async (slot, item) => {
      await control(panel, 'try:' + item).tap();
      const action = 'furnish:' + item + ':' + slot;
      const confirm = control(panel, action);
      await confirm.waitFor();
      await checkState(slot, item); // Only the scene changes before confirmation.
      const id = slot * 2 + item;
      if (item && !owned.has(id)) {
        assert.match(await confirm.innerText(), new RegExp('\\b' + prices[slot] + '\\b'));
        coins -= prices[slot];
        owned.add(id);
      }
      await click(action);
      expected[slot] = item;
      confirmed++;
      await control(panel, 'try:0').waitFor();
      await checkState();
    };

    await open();
    await checkState();
    await click('go:2');
    await click('type:3');
    await fitting(0);
    await click('try:1');
    await checkState(0, 1);
    await fitting(3);
    await checkState();
    await fitting(0);
    await click('try:2');
    await checkState(0, 2);
    await click('go:0');
    await checkState();
    assert.deepEqual(await saved(), original);

    await click('go:2');
    await click('type:3');
    for (const slot of [3, 1, 4, 0, 2]) {
      await fitting(slot);
      await change(slot, 1);
      await change(slot, 2);
    }
    assert.equal(coins, 0);
    assert.equal(owned.size, 10);
    // Direct taps on the room must reopen the right editor. Both switches below are free.
    for (const slot of [0, 1, 2, 3, 4]) {
      await click('go:0');
      await fitting(slot, scene);
      await change(slot, 0);
      await change(slot, 1);
    }
    await click('go:0');
    await back();
    await p.locator('#kitchenFrame').waitFor({ state: 'detached' });
    await open();
    await checkState();
  });
  assert.deepEqual(errs, []);
});
