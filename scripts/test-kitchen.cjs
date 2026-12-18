// Run after "node scripts/prepare-mobile.mjs" with Playwright and PGlite 0.3.14.
// Web: $env:KITCHEN_WEB='1'; node --test scripts/test-kitchen.cjs
// Mobile: $env:KITCHEN_WEB='0'; $env:MOBILE_WEB='www'; node --test scripts/test-kitchen.cjs
// No cloud requests or real accounts.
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
    calls = [],
    latestRead = new Map();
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
    v3Server = false,
    session = uid;
  const rpcTest = async (args) => {
    if (offline) return { status: 0, error: { message: 'Failed to fetch' } };
    calls.push(args.p_action);
    if (v3Server && args.p_action.startsWith('v4:')) return { error: { message: 'kitchen_invalid' } };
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
      if (args.p_action === 'v4:read') latestRead.set(args.p_account, data);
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
  const menu = p.locator('#extraLinks #kitchenMenu');
  const more = p.locator('#navMore');
  const enterKitchen = async () => {
    if (!await menu.isVisible()) await more.tap();
    await menu.tap();
    assert.equal(await more.getAttribute('aria-expanded'), 'false');
  };
  const open = async () => {
    await enterKitchen();
    await f.locator('.balance').waitFor();
  };
  const back = async () => p.evaluate(() => goBackPage());
  await p.goto('https://test.local/');
  await p.locator('#countryGrid button').first().waitFor();
  assert.equal(await p.locator('#kitchenFrame').count(), 0);
  assert.equal(await p.locator('button[aria-controls="kitchenDialog"]').count(), 1);
  assert.equal(await p.locator('#home #kitchenOpen').count(), 0);
  await enterKitchen();
  await p.locator('#topAuthPanel').waitFor();
  assert.equal(calls.length, 0);
  await login(uid);
  await t.test('Kitchen has one entry and returns to the current page', async () => {
    await more.tap();
    await p.locator('#likedRecipesCard').tap();
    await p.locator('#likedview').waitFor();
    for (const [width, height] of [[320, 640], [740, 280], [960, 540], [961, 700], [1280, 800]]) {
      await p.setViewportSize({width, height});
      assert.equal(await more.isVisible(), width <= 960);
      assert.equal(await menu.isVisible(), width > 960);
      await open();
      await back();
      await p.locator('#kitchenFrame').waitFor({state: 'detached'});
      assert(await p.locator('#likedview').isVisible());
      assert.equal(await more.getAttribute('aria-expanded'), 'false');
    }
    await p.setViewportSize({width: 390, height: 844});
    await p.locator('#navHome').tap();
    await p.locator('#home').waitFor();
  });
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
  const checkOvenTowel = async (style) => {
    const scene = f.locator('.tb-scene');
    const towel = scene.locator('[data-do="fitting:4"]').first();
    const swatches = f.locator('.fit-choices[aria-label="Полотенца"]');
    const tapPainting = async (x, y) => {
      const { width, height } = await scene.boundingBox();
      await scene.tap({ position: { x: width * x / 1080, y: height * y / 810 } });
    };
    for (const width of web ? [320, 1280] : [320, 390]) {
      await p.setViewportSize({ width, height: 844 });
      await click('go:0');
      await tapPainting(982, 555);
      await swatches.waitFor();
      // Each swatch must crop the oven hit area from its own room and finish.
      const oven = await towel.evaluate(el => {
        const box = el.getBoundingClientRect(), room = el.closest('.tb-scene').getBoundingClientRect();
        return [(box.left - room.left) * 1080 / room.width, (box.top - room.top) * 810 / room.height,
          box.width * 1080 / room.width, box.height * 810 / room.height].map(Math.round);
      });
      const previews = await swatches.locator('.fit-picture').evaluateAll(nodes => nodes.map(svg => ({
        crop: svg.getAttribute('viewBox').split(/\s+/).map(Number),
        images: [...svg.querySelectorAll('image')].map(img =>
          new URL(img.getAttribute('href'), document.baseURI).pathname.split('/').pop()),
      })));
      assert.deepEqual(previews, ['', '-1', '-2'].map(suffix =>
        ({ crop: oven, images: ['room' + style + suffix + '.webp'] })));
      await click('try:2');
      assert.equal(await towel.getAttribute('data-finish'), '2');
      await tapPainting(946, 610); // The lower hem next to the sleeping cat.
      await swatches.locator('[data-do="try:0"][aria-pressed="true"]').waitFor();
      await tapPainting(804, 694);
      await f.locator('.panel [data-do="cat:1"]').waitFor();
      await tapPainting(706, 514); // The freed drawer now opens the style picker.
      await f.locator('.panel [data-do="style:' + style + '"][aria-pressed="true"]').waitFor();
      await balance(20);
    }
    await p.setViewportSize({ width: 390, height: 844 });
  };
  await t.test('Provence oven towel, swatches, drawer and cat', () => checkOvenTowel(1));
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
  await t.test('Italy oven towel, swatches, drawer and cat', async () => {
    await click('go:2');
    await click('style:2');
    await click('apply:2');
    await checkOvenTowel(2);
    await click('style:0');
  });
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
  assert.equal(calls.filter((a) => a === 'v4:recipe').length, 1);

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
    assert.deepEqual((await saved()).table, [17, 8, null, null]);
    await click('thing:13');
    await click('offer:13:1');
    await click('put:13:1');
    await balance(110);
    await click('thing:17');
    await click('archive:17');
    assert.deepEqual((await saved()).hidden, [17]);
    assert.deepEqual((await saved()).table, [null, 13, null, null]);

    // 160 minus 65 for the archived tree and 45 for the item still on the table.
    await click('holiday');
    assert.match(await f.locator('.scrim').innerText(), /\b50\b/);
    await click('bundle');
    await balance(60);
    const purchased = await saved();
    assert.deepEqual([...purchased.decor].sort((a,b) => a-b), [3, 8, 13, 14, 15, 16, 17]);
    assert.deepEqual(purchased.hidden, [17]);
    assert.deepEqual(purchased.table, [null, 13, null, null]);
    assert.equal(calls.filter(a => a === 'v4:bundle').length, 1);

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
    assert.deepEqual((await saved()).table, [17, 13, null, null]);
  });

  await t.test('Preview, purchase and reuse five kitchen fittings', async () => {
    // Independent local profile, enough coins to buy each of the ten finishes exactly once.
    const owner = randomUUID();
    const prices = [25, 30, 20, 35, 15];
    let coins = 2 * prices.reduce((sum, n) => sum + n, 0);
    await db.query('insert into auth.users(id) values($1)', [owner]);
    await p.setViewportSize(web ? { width: 1280, height: 900 } : { width: 390, height: 844 });
    await login(owner);
    const created = await rpcTest({ p_account: owner, p_action: 'v4:read', p_item: -1, p_slot: -1, p_revision: -1 });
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
    const mutations = () => calls.filter(action => action === 'v4:furnish').length;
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
  await t.test('Expand the windowsill, plant, water and move without losing progress', async () => {
    // A new synthetic account uses only its initial coins and seed packets.
    const owner = randomUUID();
    await db.query('insert into auth.users(id) values($1)', [owner]);
    const saved = async () => (await db.query('select revision, room from tb_kitchen.profiles where owner=$1', [owner])).rows[0];
    const scene = f.locator('.tb-scene');
    const spot = index => scene.locator('.piece[data-do="plot:' + index + '"]');
    const tapSpot = async index => {
      await spot(index).tap();
      await f.locator('.scrim:visible').waitFor();
    };
    const checkLayout = async count => {
      for (const width of web ? [320, 360, 390, 768, 1280] : [320, 360, 390, 430]) {
        await p.setViewportSize({ width, height: 844 });
        const { bounds, places } = await scene.evaluate(el => {
          const box = node => {
            const { left, right, top, bottom } = node.getBoundingClientRect();
            return { left, right, top, bottom };
          };
          const buttons = [...el.querySelectorAll('.piece[data-do^="plot:"]')];
          return { bounds: box(el), places: buttons.map(b => ({ action: b.dataset.do, ...box(b) })) };
        });
        const label = count + ' places at ' + width + 'px';
        assert.deepEqual(places.map(b => b.action).sort(), Array.from({length: count}, (_, i) => 'plot:' + i), label);
        for (const [i, a] of places.entries()) {
          assert(a.right > a.left && a.bottom > a.top, label + ': invisible ' + a.action);
          assert(a.left >= bounds.left - 0.5 && a.right <= bounds.right + 0.5 &&
            a.top >= bounds.top - 0.5 && a.bottom <= bounds.bottom + 0.5, label + ': outside scene ' + a.action);
          for (const b of places.slice(i + 1)) {
            const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            assert(dx <= 0.5 || dy <= 0.5, label + ': overlap ' + a.action + ' / ' + b.action);
          }
        }
      }
      await p.setViewportSize({ width: 320, height: 844 });
    };
    await p.setViewportSize({ width: 320, height: 844 });
    await login(owner);
    await open();
    await balance(120);
    const initial = latestRead.get(owner);
    assert.deepEqual(initial?.expansionCosts, [40, 60], 'v4:read must return the two prices outside state');
    assert.equal(initial.state.pots.length, 2);
    await checkLayout(2);
    const purchaseCount = () => calls.filter(a => a === 'v4:expand').length;
    const buyPlace = async index => {
      const before = await saved(), previousCalls = purchaseCount();
      const price = initial.expansionCosts[index - 2];
      const action = 'expand:-1:' + index;
      assert.equal(before.room.pots.length, index);
      await click('askexpand');
      await f.locator('.scrim [data-do="' + action + '"]').waitFor();
      assert.match(await f.locator('.scrim').innerText(), new RegExp('\\b' + price + '\\b'));
      await click('close');
      assert.deepEqual(await saved(), before);
      assert.equal(purchaseCount(), previousCalls);
      await click('askexpand');
      await click(action);
      assert.equal(purchaseCount(), previousCalls + 1);
      assert.equal(await f.locator('.scrim:visible').count(), 0, 'purchase must not open the seed chooser');
      await balance(before.room.coins - price);
      const after = await saved();
      assert.equal(Number(after.revision), Number(before.revision) + 1);
      assert.equal(after.room.coins, before.room.coins - price);
      assert.deepEqual(after.room.pots, [...before.room.pots, null]);
      assert.deepEqual(after.room.seeds, before.room.seeds);
      await checkLayout(index + 1);
      await shot('garden-' + (index + 1) + '-places-320');
      await tapSpot(index);
      await f.locator('.scrim [data-do="from:2"]').waitFor();
    };
    await buyPlace(2);
    await click('from:2');
    await click('plant:2:2');
    const planted = (await saved()).room;
    assert.equal(planted.pots[2].id, 2);
    assert.equal(planted.seeds[2], initial.state.seeds[2] - 1);
    await click('water:2');
    const watered = (await saved()).room;
    assert.deepEqual(watered.pots[2], { ...planted.pots[2], bonus: 1 });
    assert.equal(await f.locator('[data-do="water:2"]').count(), 0);
    await buyPlace(3);
    await click('close');
    assert.equal(await f.locator('[data-do="askexpand"]:visible').count(), 0);
    await tapSpot(2);
    await click('move:2');
    await click('swap:2:3');
    const moved = (await saved()).room;
    assert.deepEqual(moved.pots, [...initial.state.pots, null, watered.pots[2]]);
    assert.deepEqual(moved.seeds, planted.seeds);
    assert.equal(moved.coins, 20);
    await balance(20);
    await back();
    await p.locator('#kitchenFrame').waitFor({ state: 'detached' });

    // Both earlier RPC formats project two pots only. Old clients cannot discard the others.
    for (const action of ['read', 'v2:read']) {
      const { data } = await rpcTest({ p_action: action, p_account: owner, p_item: -1, p_slot: -1, p_revision: -1 });
      assert.deepEqual(data.state.pots, initial.state.pots);
      assert.equal(Object.hasOwn(data, 'expansionCosts'), false);
    }
    if (process.env.KITCHEN_MOBILE_DIR) {
      await withLegacyPhone(owner, async (room, events) => {
        assert.deepEqual(events[0].state.pots, initial.state.pots);
        await room.locator('[data-do="water:1"]').tap();
        await room.locator('.tb-app:not([aria-busy])').waitFor();
        assert.equal(events.find(e => e.action === 'water')?.status, 'ok');
        assert.deepEqual((await saved()).room.pots.slice(2), [null, watered.pots[2]]);
      });
    }
    latestRead.delete(owner);
    await open();
    await balance(20);
    const reopened = latestRead.get(owner);
    assert.deepEqual(reopened?.state, (await saved()).room);
    assert.deepEqual(reopened.state.pots.slice(2), [null, watered.pots[2]]);
    await checkLayout(4);
    await tapSpot(3);
    assert.equal(await f.locator('.scrim [data-do="water:3"]').count(), 0);
    await f.locator('.scrim [data-do="move:3"]').waitFor();
    await click('close');
    await shot('garden-moved-320');

    // Two empty spots must not cause a kept plant to jump to the first free one.
    await click('collect:0');
    await click('keep:0');
    await click('stow:0');
    await tapSpot(2);
    await click('choose-kept:2');
    await click('kept:1:2');
    await click('return:1:2');
    const restored = await saved();
    assert.equal(restored.room.pots[0], null);
    assert.equal(restored.room.pots[2].id, 1);
    assert.equal(restored.room.pots[2].kept, true);
    assert.deepEqual(restored.room.pots[3], watered.pots[2]);
    await back();
    await p.locator('#kitchenFrame').waitFor({ state: 'detached' });
    offline = true;
    await open();
    await f.locator('.sync').waitFor();
    await balance(20);
    assert.equal(await scene.locator('.piece[data-do^="plot:"]').count(), 4);
    assert.equal(await f.locator('[data-do="askexpand"]').count(), 0);
    offline = false;
    await click('refresh');
    await f.locator('.sync').waitFor({ state: 'hidden' });
    assert.deepEqual(await saved(), restored);
    assert.equal(purchaseCount(), 2);
  });
  await t.test('Modern kitchen, tavern, local lighting and two worktop spots', async () => {
    const owner = randomUUID();
    await db.query('insert into auth.users(id) values($1)', [owner]);
    await p.setViewportSize({ width: 320, height: 800 });
    await p.evaluate(() => document.body.classList.add('dark'));
    await login(owner);
    await rpcTest({ p_account: owner, p_action: 'v4:read', p_item: -1, p_slot: -1, p_revision: -1 });
    // Exactly enough for both backgrounds, peonies and the coffee pot.
    await db.query(`update tb_kitchen.profiles set room=jsonb_set(room,'{coins}','255'::jsonb),
      revision=revision+1 where owner=$1`, [owner]);
    const saved = async () => (await db.query('select room from tb_kitchen.profiles where owner=$1', [owner])).rows[0].room;
    const scene = f.locator('.tb-scene');
    const spots = scene.locator('[data-do^="table:"]');
    const mood = async (night, style) => {
      assert.equal(await scene.evaluate(el => el.classList.contains('moonlit')), night);
      const file = await scene.locator('.wash image').first().evaluate(async el => {
        const image = new Image();
        image.src = el.getAttribute('href');
        await image.decode();
        return new URL(image.src).pathname.split('/').pop();
      });
      assert.equal(file, (night ? 'night' : 'room') + style + '.webp');
    };
    await open();
    assert.equal(latestRead.get(owner).decorSlots, 4);
    assert.deepEqual(latestRead.get(owner).state.table, [3, 8, null, null]);
    await mood(true, 0);
    const startCalls = calls.length;
    await click('lighting');
    await click('light:day');
    await mood(false, 0);
    await click('go:2');
    assert.equal(await f.locator('.panel [data-do^="style:"]').count(), 5);
    await click('style:3');
    await shot('modern-preview');
    await click('close');
    assert.equal(calls.length, startCalls, 'Lighting and preview are local');
    await balance(255);
    for (const style of [3, 4]) {
      await click('style:' + style);
      await click('apply:' + style);
      await balance(style === 3 ? 155 : 55);
      assert.equal((await saved()).style, style);
      await mood(false, style);
      await shot('room-' + style + '-day');
      await click('light:night');
      await mood(true, style);
      await shot('room-' + style + '-night');
      await click('light:day');
    }
    // The kettle sits on the stone arch. The towel hangs on the cupboard
    // next to the sink. Neither should use the old cooker hit targets.
    for (const [x, y, label] of [[950, 340, 'Чайник'], [610, 565, 'Полотенца']]) {
      const { width, height } = await scene.boundingBox();
      await scene.tap({ position: { x: width * x / 1080, y: height * y / 810 } });
      await f.locator('.fit-choices[aria-label="' + label + '"]').waitFor();
      await click('try:1');
      await shot('hearth-' + x);
      await click('cancel-fit');
    }
    await click('type:1');
    assert.equal(await spots.count(), 4);
    // Moving the same book to the worktop switches to its lower viewing angle.
    const bookRatio = async index => scene.locator('[data-do="table:' + index + '"] .book').evaluate(el => {
      const {width, height} = el.getBoundingClientRect();
      return width / height;
    });
    const near = await bookRatio(0);
    assert(near > 3 && near < 5);
    await scene.locator('[data-do="table:0"]').tap();
    await click('shift:0:3');
    assert((await bookRatio(3)) > near * 1.5);
    assert.deepEqual((await saved()).table, [null, 8, null, 3]);
    await scene.locator('[data-do="table:3"]').tap();
    await click('shift:3:0');
    assert.deepEqual((await saved()).table, [3, 8, null, null]);
    await balance(55);
    for (const [offset, cost] of [25, 30, 35, 25, 30, 35].entries()) {
      const tile = f.locator('.panel [data-do="thing:' + (18 + offset) + '"]');
      assert.match(await tile.innerText(), new RegExp('\\b' + cost + '\\b'));
    }
    for (const [id, index] of [[18, 2], [19, 3]]) {
      await scene.locator('[data-do="table:' + index + '"]').tap();
      await click('thing:' + id);
      await click('offer:' + id + ':' + index);
      await click('put:' + id + ':' + index);
    }
    await balance(0);
    assert.deepEqual((await saved()).table, [3, 8, 18, 19]);
    await click('go:0');
    await scene.locator('[data-do="table:2"]').tap();
    await click('shift:2:3');
    assert.deepEqual((await saved()).table, [3, 8, 19, 18]);
    await click('go:2');
    await click('style:3');
    await shot('modern-decor');
    await click('type:1');
    await click('thing:18');
    await click('archive:18');
    assert.deepEqual((await saved()).table, [3, 8, 19, null]);
    await click('go:1:3');
    await click('restore:18');
    await click('thing:18');
    await click('put:18:3');
    await balance(0);
    await back();
    await p.locator('#kitchenFrame').waitFor({ state: 'detached' });
    await p.setViewportSize({width: web ? 1280 : 390, height: 860});
    offline = true;
    await open();
    await f.locator('.sync').waitFor();
    await mood(false, 3);
    assert.equal(await spots.count(), 4);
    await click('lighting');
    await click('light:auto');
    await mood(true, 3);
    offline = false;
    await click('refresh');
    await f.locator('.sync').waitFor({state: 'hidden'});
    assert.equal(latestRead.get(owner).state.style, 3);
    assert.deepEqual(latestRead.get(owner).state.table, [3, 8, 19, 18]);
    await balance(0);
  });
  await t.test('Previous server negotiates v3 on read and keeps its two-slot inventory', async () => {
    const owner = randomUUID();
    await db.query('insert into auth.users(id) values($1)', [owner]);
    await login(owner);
    const start = calls.length;
    v3Server = true;
    try {
      await open();
      assert.deepEqual(calls.slice(start), ['v4:read', 'v3:read']);
      await click('go:2');
      assert.equal(await f.locator('.panel [data-do^="style:"]').count(), 3);
      await click('type:1');
      assert.equal(await f.locator('.tb-scene [data-do^="table:"]').count(), 2);
      assert.equal(await f.locator('[data-do="thing:18"]').count(), 0);
      await click('type:2');
      await click('cat:1');
      assert.deepEqual(calls.slice(start + 2), ['v3:cat']);
    } finally {
      v3Server = false;
    }
  });
  assert.deepEqual(errs, []);
});
