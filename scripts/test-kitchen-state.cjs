// PowerShell, with @electric-sql/pglite 0.3.14 installed outside the project:
// $env:NODE_PATH="$env:LOCALAPPDATA/TableBookResearch/kitchen-51/node_modules"; node scripts/test-kitchen-state.cjs
// One disposable in-memory PostgreSQL instance. No Supabase credentials or network.
const { PGlite } = require('@electric-sql/pglite')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { randomUUID } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

test('Kitchen RPC', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
  `)
  const migration = readFileSync(join(__dirname, '..', 'supabase_kitchen.sql'), 'utf8')
  await db.exec(migration)

  // Only test setup runs as owner. Each client request has a fresh role and identity.
  const request = (uid, sql, args = [], anonymous = false) => db.transaction(async tx => {
    await tx.exec(anonymous ? 'set local role anon' : 'set local role authenticated')
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid || ''])
    return (await tx.query(sql, args)).rows
  })
  const rpc = 'select public.kitchen_action($1, $2, $3, $4, $5) as response'
  async function client(prefix = '', uid) {
    if (!uid) {
      uid = randomUUID()
      await db.query('insert into auth.users values ($1)', [uid])
    }
    let last
    function checkProjection(response) {
      const current = prefix === 'v4:'
      if (current) assert.equal(response.decorSlots, 4)
      else assert.equal('decorSlots' in response, false)
      assert.equal(response.state.table.length, current ? 4 : 2)
      if (current || prefix === 'v3:') {
        assert.deepEqual(response.expansionCosts, [40, 60])
        assert.ok([2, 3, 4].includes(response.state.pots.length))
      } else {
        assert.equal('expansionCosts' in response, false)
        assert.equal(response.state.pots.length, 2)
      }
    }
    async function act(action = 'read', item = 0, slot = 0, rev = last?.revision ?? 0, account = uid) {
      const [{ response }] = await request(uid, rpc, [prefix + action, item, slot, rev, account])
      checkProjection(response)
      assert.equal(response.status, 'ok', action)
      if (last && action !== 'read') {
        assert.equal(response.revision, last.revision + 1, action)
        assert.equal(response.state.coins, last.state.coins + response.delta, action)
      }
      return last = response
    }
    async function unchanged(status, action, ...args) {
      const [{ response }] = await request(uid, rpc, [prefix + action, ...args, uid])
      checkProjection(response)
      assert.equal(response.status, status)
      assert.equal(response.delta, 0)
      assert.equal(response.revision, last.revision)
      assert.deepEqual(response.state, last.state)
    }
    async function reject(message, ...args) {
      await assert.rejects(act(...args), { message, code: message === 'kitchen_account' ? '42501' : 'P0001' })
      if (last) await unchanged('ok', 'read', 0, 0, 0)
    }
    return { uid, act, unchanged, reject }
  }

  // Owner-only fixture. The public RPC has no operation to set the balance.
  async function fundedV2(coins) {
    const a = await client('v2:')
    await a.act()
    await db.query(`update tb_kitchen.profiles set room = jsonb_set(room, '{coins}', to_jsonb($1::int))
      where owner=$2`, [coins, a.uid])
    await a.act()
    return a
  }

  await t.test('account binding, table access and one initial grant', async () => {
    const a = await client(), b = await client()
    const args = ['read', 0, 0, 0, a.uid]
    await assert.rejects(request(null, rpc, args, true), { code: '42501' })
    await assert.rejects(request(null, rpc, args), { message: 'kitchen_account', code: '42501' })
    await a.reject('kitchen_reopen', 'style', 1)
    await b.reject('kitchen_account', 'read', 0, 0, 0, a.uid)
    const start = await a.act()
    assert.equal(start.revision, 0)
    assert.equal(start.state.coins, 120)
    assert.equal(start.state.purchased, false)
    await a.unchanged('ok', 'read', 0, 0, 0)
    await assert.rejects(request(a.uid, 'select * from tb_kitchen.profiles'), { code: '42501' })
    await assert.rejects(request(a.uid, "update tb_kitchen.profiles set room = '{}'"), { code: '42501' })
    await b.reject('kitchen_account', 'style', 2, 0, 0, a.uid)
    assert.deepEqual((await db.query('select owner from tb_kitchen.profiles')).rows, [{ owner: a.uid }])
    await a.unchanged('ok', 'read', 0, 0, 0)
  })

  await t.test('upgrade keeps existing profiles, permissions and v2 features in v3', async () => {
    const old = await client('v2:')
    await old.act()
    await old.act('furnish', 1, 0)
    const before = await old.act('put', 9, 0)
    const profile = async () => (await db.query('select * from tb_kitchen.profiles where owner=$1', [old.uid])).rows
    const saved = await profile()
    await db.exec(migration)
    assert.deepEqual(await profile(), saved)
    await assert.rejects(request(old.uid, 'select * from tb_kitchen.profiles'), { code:'42501' })
    await assert.rejects(request(old.uid, "update tb_kitchen.profiles set room = '{}'"), { code:'42501' })
    await assert.rejects(request(null, rpc, ['v3:read', -1, -1, -1, old.uid], true), { code:'42501' })
    const a = await client('v3:', old.uid)
    const current = await a.act()
    assert.equal(current.revision, before.revision)
    assert.deepEqual(current.state, before.state)
    assert.deepEqual((await a.act('furnish', 2, 4)).state.finishes, [1, 10])
    assert.equal((await a.act('expand', -1, 2)).state.coins, 20)
    const expanded = await profile()
    await db.exec(migration)
    assert.deepEqual(await profile(), expanded)
    await a.unchanged('ok', 'read', -1, -1, -1)
  })

  await t.test('v3 expands by exactly one slot at the server price and cannot double-charge', async () => {
    const a = await client('v3:'), b = await client('v3:')
    const start = await a.act()
    assert.equal(start.state.pots.length, 2)
    await b.reject('kitchen_account', 'expand', -1, 2, start.revision, a.uid)
    await b.reject('kitchen_reopen', 'expand', -1, 2)
    for (const [item, slot] of [[0, 2], [40, 2], [-1, -1], [-1, 1], [-1, 3], [-1, 4], [-1, 2147483647]]) {
      await a.reject('kitchen_invalid', 'expand', item, slot)
    }
    await a.reject('kitchen_invalid', 'plant', 4, 2)
    await a.reject('kitchen_invalid', 'swap', 0, 2)
    await a.unchanged('stale', 'expand', -1, 2, start.revision + 1)
    const three = await a.act('expand', -1, 2)
    assert.equal(three.delta, -40)
    assert.equal(three.state.purchased, true)
    assert.equal(three.state.coins, 80)
    assert.deepEqual(three.state.pots, [...start.state.pots, null])
    await a.unchanged('stale', 'expand', -1, 2, start.revision)
    await a.unchanged('stale', 'expand', -1, 3, start.revision)
    await a.reject('kitchen_invalid', 'expand', -1, 2)
    await a.reject('kitchen_invalid', 'plant', 4, 3)
    const four = await a.act('expand', -1, 3)
    assert.equal(four.delta, -60)
    assert.equal(four.state.coins, 20)
    assert.deepEqual(four.state.pots, [...three.state.pots, null])
    await a.unchanged('stale', 'expand', -1, 3, three.revision)
    await a.reject('kitchen_invalid', 'expand', -1, 3)
    await a.reject('kitchen_invalid', 'expand', -1, 4)
    await a.reject('kitchen_invalid', 'plant', 4, 4)
    for (const [from, to] of [[-1, 0], [1, -1], [1, 4], [4, 1], [3, 3], [2147483647, 0]]) {
      await a.reject('kitchen_invalid', 'swap', from, to)
    }
    await b.act()
    await b.act('style', 1)
    await b.reject('kitchen_funds', 'expand', -1, 2)
    await b.act('pick', 0)
    assert.equal((await b.act('expand', -1, 2)).state.coins, 0)
    await b.reject('kitchen_funds', 'expand', -1, 3)
    assert.equal((await b.act()).state.pots.length, 3)
  })

  await t.test('v3 can move, grow, harvest and store plants on both additional spots', async () => {
    const a = await client('v3:')
    const start = await a.act()
    await a.act('expand', -1, 2)
    await a.act('expand', -1, 3)
    const moved = await a.act('swap', 0, 3)
    assert.deepEqual(moved.state.pots, [null, start.state.pots[1], null, start.state.pots[0]])
    assert.equal((await a.act('keep', 3)).state.pots[3].kept, true)
    assert.equal((await a.act('stow', 3)).state.owned[1], 1)
    assert.equal((await a.act('return', 1, 2)).state.pots[2].kept, true)
    await a.reject('kitchen_invalid', 'return', 1, 3)
    await a.reject('kitchen_invalid', 'pick', 2)
    await a.act('stow', 2)
    const planted = await a.act('plant', 0, 2)
    assert.equal(planted.state.pots[2].start, planted.now)
    await a.reject('kitchen_invalid', 'plant', 4, 2)
    const watered = await a.act('water', 2)
    assert.equal(watered.state.pots[2].bonus, 1)
    const swapped = await a.act('swap', 2, 3)
    assert.deepEqual(swapped.state.pots[3], watered.state.pots[2])
    await a.unchanged('stale', 'swap', 2, 3, watered.revision)
    await a.reject('kitchen_invalid', 'water', 3)
    await a.reject('kitchen_early', 'pick', 3)
    await a.act('clear', 3)
    await a.act('swap', 1, 2)
    await a.act('water', 2)
    const picked = await a.act('pick', 2)
    assert.equal(picked.delta, 15)
    assert.deepEqual(picked.state.pots, [null, null, null, null])
    await a.unchanged('stale', 'pick', 2, -1, picked.revision - 1)
    await a.reject('kitchen_invalid', 'pick', 2)
  })

  await t.test('v1/v2 see and swap only the original two spots and preserve extra plants', async () => {
    const a = await client('v3:')
    await a.act()
    await a.act('expand', -1, 2)
    await a.act('expand', -1, 3)
    await a.act('plant', 0, 2)
    const full = await a.act('plant', 4, 3)
    for (const prefix of ['', 'v2:']) {
      const old = await client(prefix, a.uid)
      const before = await old.act()
      await old.reject('kitchen_invalid', 'expand', -1, 2)
      for (const action of ['clear', 'pick', 'water', 'keep', 'stow']) {
        await old.reject('kitchen_invalid', action, 2)
      }
      const swapped = await old.act('swap', 2, 3)
      assert.deepEqual(swapped.state.pots, [...before.state.pots].reverse())
      await old.unchanged('stale', 'swap', -1, -1, before.revision)
      await old.act('recipe', prefix ? 1 : 0, -1, -1)
      const actual = await a.act()
      assert.deepEqual(actual.state.pots, [...swapped.state.pots, ...full.state.pots.slice(2)])
      assert.equal(actual.state.coins, full.state.coins)
    }
    await a.act('clear', 2)
    for (const prefix of ['', 'v2:']) {
      const old = await client(prefix, a.uid)
      await old.act()
      await old.reject('kitchen_invalid', 'plant', 4, 2)
      await old.reject('kitchen_invalid', 'return', 1, 2)
    }
    await a.unchanged('ok', 'read', -1, -1, -1)
  })

  await t.test('style purchase, old device retries, insufficient funds and persistence', async () => {
    const a = await client()
    await a.act()
    const bought = await a.act('style', 1)
    assert.equal(bought.delta, -100)
    assert.equal(bought.state.coins, 20)
    assert.equal(bought.state.style, 1)
    assert.equal(bought.state.purchased, true)
    await a.unchanged('stale', 'style', 1, 0, 0)
    await a.unchanged('stale', 'buy', 0, 0, 0)
    await a.reject('kitchen_funds', 'style', 2)
    await a.reject('kitchen_funds', 'put', 4)
    await a.act('style', 0)
    const again = await a.act('style', 1)
    assert.equal(again.delta, 0)
    assert.deepEqual(again.state.styles, [0, 1])
    assert.equal((await a.act('cat', 2)).state.cat, 2)
    await a.unchanged('ok', 'read', 0, 0, 0)
  })

  await t.test('furnishing prices, distinct ownership and free switching at zero balance', async () => {
    const a = await fundedV2(250)
    const start = await a.act()
    assert.deepEqual(start.state.furnishing, [0, 0, 0, 0, 0])
    assert.deepEqual(start.state.finishes, [])
    await a.unchanged('ok', 'furnish', 0, 0, start.revision)
    const selected = [0, 0, 0, 0, 0], owned = []
    for (const [slot, price] of [25, 30, 20, 35, 15].entries()) {
      for (const item of [1, 2]) {
        const bought = await a.act('furnish', item, slot)
        selected[slot] = item
        owned.push(slot * 2 + item)
        assert.equal(bought.delta, -price)
        assert.equal(bought.state.purchased, true)
        assert.deepEqual(bought.state.furnishing, selected)
        assert.deepEqual(bought.state.finishes, owned)
        await a.unchanged('stale', 'furnish', item, slot, bought.revision - 1)
        await a.unchanged('ok', 'furnish', item, slot, bought.revision)
      }
    }
    assert.equal((await a.act()).state.coins, 0)
    for (let slot = 0; slot < 5; slot++) {
      assert.equal((await a.act('furnish', 0, slot)).delta, 0)
      assert.equal((await a.act('furnish', 1, slot)).delta, 0)
    }
    const next = await a.act()
    assert.deepEqual(next.state.furnishing, [1, 1, 1, 1, 1])
    assert.deepEqual(next.state.finishes, owned)
    assert.equal(next.state.coins, 0)
    assert.deepEqual(next.state.table, start.state.table)
    assert.deepEqual(next.state.decor, start.state.decor)
  })

  await t.test('furnishing is shared across backgrounds and protected from invalid purchases', async () => {
    const a = await fundedV2(220), b = await client('v2:')
    await b.reject('kitchen_account', 'furnish', 1, 0, 0, a.uid)
    for (const [item, slot] of [[-1, 0], [3, 0], [1, -1], [1, 5], [0, 5], [2, 2147483647]]) {
      await a.reject('kitchen_invalid', 'furnish', item, slot)
    }
    const kettle = await a.act('furnish', 2, 2)
    assert.deepEqual(kettle.state.finishes, [6])
    assert.deepEqual((await a.act('style', 1)).state.furnishing, [0, 0, 2, 0, 0])
    assert.equal((await a.act('style', 2)).state.coins, 0)
    await a.reject('kitchen_funds', 'furnish', 1, 2)
    await a.reject('kitchen_funds', 'furnish', 2, 1)
    const original = await a.act('furnish', 0, 2)
    assert.deepEqual(original.state.furnishing, [0, 0, 0, 0, 0])
    assert.equal(original.state.style, 2)
    assert.equal((await a.act('furnish', 2, 2)).delta, 0)
    const again = await a.act('style', 0)
    assert.deepEqual(again.state.furnishing, kettle.state.furnishing)
    assert.deepEqual(again.state.finishes, [6])
  })

  await t.test('old profiles get defaults without a write and v1 cannot buy or reset finishes', async () => {
    const old = await client()
    await old.act()
    const before = await old.act('put', 4, 1)
    await db.query("update tb_kitchen.profiles set room = room - 'finishes' - 'furnishing' where owner=$1", [old.uid])
    const stored = async () => (await db.query('select room, revision from tb_kitchen.profiles where owner=$1', [old.uid])).rows[0]
    const initial = await stored()
    const a = await client('v2:', old.uid)
    const defaults = await a.act()
    assert.deepEqual(defaults.state, {...before.state, furnishing:[0, 0, 0, 0, 0], finishes:[]})
    assert.equal(defaults.revision, before.revision)
    await a.unchanged('stale', 'furnish', 1, 0, 0)
    assert.deepEqual(await stored(), initial)
    await old.reject('kitchen_invalid', 'furnish', 1, 0)
    const gift = await a.act('recipe', 1, -1, -1)
    assert.deepEqual(gift.state.furnishing, defaults.state.furnishing)
    assert.deepEqual(gift.state.finishes, [])
    const changed = await a.act('furnish', 1, 3)
    assert.deepEqual(changed.state.finishes, [7])
    assert.equal(changed.state.coins, 50)
    const legacy = await old.act()
    assert.equal('finishes' in legacy.state, false)
    assert.equal('furnishing' in legacy.state, false)
    await old.reject('kitchen_invalid', 'furnish', 0, 3)
    await old.act('cat', 1)
    const restored = await a.act()
    assert.deepEqual(restored.state, {...changed.state, cat:1})
    assert.deepEqual((await stored()).room, restored.state)
  })

  await t.test('decor slots, archive, restore and free reuse', async () => {
    const a = await client()
    await a.act()
    await a.reject('kitchen_invalid', 'archive', 4)
    const bought = await a.act('put', 4, 1)
    assert.equal(bought.state.coins, 85)
    assert.deepEqual(bought.state.table, [3, 4])
    await a.reject('kitchen_invalid', 'put', 4, 0)
    assert.deepEqual((await a.act('shift')).state.table, [4, 3])
    const archived = await a.act('archive', 4)
    assert.deepEqual(archived.state.table, [null, 3])
    assert.deepEqual(archived.state.hidden, [4])
    await a.reject('kitchen_invalid', 'put', 4, 0)
    await a.reject('kitchen_invalid', 'archive', 4)
    assert.deepEqual((await a.act('restore', 4)).state.hidden, [])
    await a.reject('kitchen_invalid', 'restore', 4)
    assert.equal((await a.act('put', 4, 0)).delta, 0)
    const cleared = await a.act('untable', 4)
    assert.deepEqual(cleared.state.table, [null, 3])
    assert.deepEqual(cleared.state.decor, [3, 8, 4])
    assert.equal(cleared.state.coins, 85)
    await a.unchanged('ok', 'read', 0, 0, 0)
  })

  await t.test('v4 upgrades without rewriting old rooms and bills each new style once', async () => {
    const old = await fundedV2(225)
    const before = await old.act('furnish', 1, 0)
    const read = async () => (await db.query('select * from tb_kitchen.profiles where owner=$1', [old.uid])).rows[0]
    const saved = await read()
    const a = await client('v4:', old.uid), b = await client('v4:')
    const start = await a.act()
    assert.deepEqual(start.state, {...before.state, table:[3, 8, null, null]})
    assert.equal(start.revision, before.revision)
    assert.deepEqual(await read(), saved)
    await b.reject('kitchen_account', 'style', 3, -1, start.revision, old.uid)
    for (const id of [-1, 5, 2147483647]) await a.reject('kitchen_invalid', 'style', id)
    for (const id of [3, 4]) {
      const purchase = await a.act('style', id)
      assert.equal(purchase.state.style, id)
      assert.equal(purchase.delta, -100)
      assert.deepEqual(purchase.state.furnishing, before.state.furnishing)
      await a.unchanged('stale', 'style', id, -1, purchase.revision - 1)
    }
    await a.reject('kitchen_funds', 'style', 1)
    assert.equal((await a.act('style', 3)).delta, 0)
    const again = await a.act('style', 4)
    assert.deepEqual(again.state.styles, [0, 3, 4])
    assert.equal(again.state.coins, 0)
    await db.exec(migration)
    assert.deepEqual((await read()).room, again.state)
    await a.unchanged('ok', 'read', 0, 0, -1)
  })

  await t.test('v4 charges once per decoration, moves and swaps across all four slots', async () => {
    const old = await fundedV2(180)
    const a = await client('v4:', old.uid)
    const start = await a.act()
    for (const [id, slot] of [[2, 0], [24, 0], [18, -1], [18, 4], [18, 2147483647]]) {
      await a.reject('kitchen_invalid', 'put', id, slot)
    }
    for (const [from, to] of [[-1, 0], [4, 0], [1, -1], [1, 4], [1, 1], [2, 3], [3, 0], [2147483647, 0]]) {
      await a.reject('kitchen_invalid', 'shift', from, to)
    }
    assert.deepEqual((await a.act('shift', 1, 3)).state.table, [3, null, null, 8])
    await a.unchanged('stale', 'shift', 1, 3, start.revision)
    assert.deepEqual((await a.act('shift', 0, 3)).state.table, [8, null, null, 3])
    assert.deepEqual((await a.act('shift', 3, 1)).state.table, [8, 3, null, null])
    for (const [n, price] of [25, 30, 35, 25, 30, 35].entries()) {
      const id = 18 + n, slot = 2 + n % 2
      const purchase = await a.act('put', id, slot)
      assert.equal(purchase.delta, -price)
      assert.equal(purchase.state.table[slot], id)
      assert.equal(purchase.state.decor.filter(v => v === id).length, 1)
      await a.unchanged('stale', 'put', id, slot, purchase.revision - 1)
      await a.reject('kitchen_invalid', 'put', id, 0)
    }
    await a.reject('kitchen_funds', 'put', 4, 2)
    assert.deepEqual((await a.act('shift', 2, 3)).state.table, [8, 3, 23, 22])
    assert.deepEqual((await a.act('archive', 22)).state.table, [8, 3, 23, null])
    await a.reject('kitchen_invalid', 'put', 22, 1)
    await a.act('restore', 22)
    assert.deepEqual((await a.act('untable', 23)).state.table, [8, 3, null, null])
    assert.equal((await a.act('put', 22, 2)).delta, 0)
    const placed = await a.act('put', 23, 0)
    assert.equal(placed.state.coins, 0)
    const reload = await client('v4:', a.uid)
    assert.deepEqual((await reload.act()).state.table, [23, 3, 22, null])
  })

  await t.test('older clients protect invisible purchases and cannot clear the worktop', async () => {
    const base = await fundedV2(440)
    const a = await client('v4:', base.uid)
    await a.act()
    await a.act('style', 3)
    await a.act('style', 4)
    await a.act('expand', -1, 2)
    await a.act('put', 19, 3)
    await a.act('archive', 19)
    await a.act('put', 18, 0)
    await a.act('put', 3, 2)
    const full = await a.act('put', 23, 3)
    assert.deepEqual(full.state.table, [18, 8, 3, 23])
    for (const prefix of ['', 'v2:', 'v3:']) {
      const legacy = await client(prefix, a.uid)
      const view = await legacy.act()
      assert.equal(view.state.style, 0)
      assert.deepEqual(view.state.styles, [0])
      assert.deepEqual(view.state.decor, [3, 8])
      assert.deepEqual(view.state.hidden, [])
      assert.deepEqual(view.state.table, [null, 8])
      assert.equal(view.state.pots.length, prefix === 'v3:' ? 3 : 2)
      await legacy.reject('kitchen_invalid', 'style', 3)
      await legacy.reject('kitchen_invalid', 'put', 18, 1)
      await legacy.reject('kitchen_invalid', 'put', 4, 2)
      await legacy.reject('kitchen_invalid', 'archive', 23)
      await legacy.reject('kitchen_invalid', 'restore', 19)
      await legacy.unchanged('stale', 'put', 4, 0, view.revision)
      await legacy.unchanged('stale', 'shift', -1, -1, view.revision)
      for (const op of ['put', 'untable', 'archive']) {
        await legacy.unchanged('stale', op, 3, 1, view.revision)
      }
      await a.unchanged('ok', 'read', 0, 0, -1)
    }
    const placed = await a.act('put', 4, 0)
    for (const prefix of ['', 'v2:', 'v3:']) {
      const legacy = await client(prefix, a.uid)
      const visible = await legacy.act()
      const swapped = await legacy.act('shift', -1, -1)
      assert.deepEqual(swapped.state.table, visible.state.table.slice().reverse())
      const updated = await a.act()
      assert.deepEqual(updated.state, {...placed.state, table:[...swapped.state.table, 3, 23]})
    }
  })

  await t.test('v2 decor prices, bounds and unique purchases', async () => {
    const a = await fundedV2(330)
    await a.reject('kitchen_invalid', 'put', 2, 0)
    await a.reject('kitchen_invalid', 'put', 18, 0)
    await a.reject('kitchen_invalid', 'put', 9, 2)
    await a.reject('kitchen_invalid', 'v2:put', 9, 0)
    const prices = [20, 25, 30, 35, 45, 45, 25, 40, 65]
    for (const [offset, price] of prices.entries()) {
      const id = 9 + offset
      const bought = await a.act('put', id, 0)
      assert.equal(bought.delta, -price)
      assert.equal(bought.state.decor.filter(item => item === id).length, 1)
      await a.unchanged('stale', 'put', id, 0, bought.revision - 1)
      await a.reject('kitchen_invalid', 'put', id, 1)
    }
    const final = await a.act()
    assert.equal(final.state.coins, 0)
    assert.deepEqual(final.state.decor, [3, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17])
    assert.deepEqual((await a.act('shift')).state.table, [8, 17])
    assert.deepEqual((await a.act('untable', 17)).state.table, [8, null])
    assert.equal((await a.act('put', 17, 1)).delta, 0)
  })

  await t.test('bundle is atomic, account-bound and safe to retry', async () => {
    const a = await fundedV2(160), b = await fundedV2(159)
    await b.reject('kitchen_account', 'bundle', -1, -1, 0, a.uid)
    await b.reject('kitchen_funds', 'bundle', -1, -1)
    await a.reject('kitchen_invalid', 'bundle', 13, -1)
    await a.reject('kitchen_invalid', 'bundle', -1, 0)
    const before = await a.act()
    const bought = await a.act('bundle', -1, -1)
    assert.equal(bought.delta, -160)
    assert.equal(bought.state.coins, 0)
    assert.equal(bought.state.purchased, true)
    assert.deepEqual(bought.state.table, before.state.table)
    assert.deepEqual(bought.state.decor, [3, 8, 13, 14, 15, 16, 17])
    await a.unchanged('stale', 'bundle', -1, -1, before.revision)
    await a.unchanged('ok', 'bundle', -1, -1, bought.revision)
    assert.equal((await a.act('put', 13, 1)).delta, 0)
  })

  await t.test('bundle credits archived items once and never refunds excess', async () => {
    const a = await fundedV2(180)
    await a.act('put', 9, 0)  // Outside the set.
    await a.act('put', 17, 1)
    await a.act('archive', 17)
    await a.act('put', 13, 1)
    const bought = await a.act('bundle', -1, -1)
    assert.equal(bought.delta, -50)
    assert.equal(bought.state.coins, 0)
    assert.deepEqual(bought.state.table, [9, 13])
    assert.deepEqual(bought.state.hidden, [17])
    assert.deepEqual(bought.state.decor, [3, 8, 9, 17, 13, 14, 15, 16])
    await a.unchanged('ok', 'bundle', -1, -1, bought.revision)
    await a.reject('kitchen_invalid', 'put', 17, 0)
    await a.act('restore', 17)
    assert.equal((await a.act('put', 17, 0)).delta, 0)

    const b = await fundedV2(195)
    for (const id of [13, 14, 16, 17]) await b.act('put', id, 0)
    const free = await b.act('bundle', -1, -1)
    assert.equal(free.delta, 0)
    assert.equal(free.state.coins, 0)
    assert.deepEqual(free.state.decor, [3, 8, 13, 14, 16, 17, 15])
    await b.unchanged('ok', 'bundle', -1, -1, free.revision)
  })

  await t.test('v1 sees a projection and cannot overwrite invisible slots or inventory', async () => {
    const a = await fundedV2(300), old = await client('', a.uid)
    const start = await old.act()
    await a.act('put', 4, 0)
    await a.act('archive', 4)
    await a.act('bundle', -1, -1)
    await a.act('archive', 15)
    await a.act('put', 17, 0)
    const full = await a.act('put', 14, 1)
    const legacy = await old.act()
    const {furnishing, finishes, ...shared} = full.state
    assert.deepEqual(legacy.state, {...shared, table:[null, null], decor:[3, 8, 4], hidden:[4]})
    assert.equal(legacy.revision, full.revision)
    await old.unchanged('stale', 'style', 1, 0, start.revision)
    await old.unchanged('stale', 'put', 5, 0, legacy.revision)
    await old.unchanged('stale', 'shift', -1, -1, legacy.revision)
    await old.reject('kitchen_invalid', 'put', 9, 0)
    await old.reject('kitchen_invalid', 'archive', 14)
    await old.reject('kitchen_invalid', 'bundle', -1, -1)
    await a.unchanged('ok', 'read', 0, 0, 0)
    const reward = await old.act('recipe', 1, -1, -1)
    assert.deepEqual(reward.state.decor, [3, 8, 4])
    assert.deepEqual(reward.state.table, [null, null])
    assert.deepEqual((await old.act('restore', 4)).state.hidden, [])
    const actual = await a.act()
    assert.deepEqual(actual.state.decor, full.state.decor)
    assert.deepEqual(actual.state.table, [17, 14])
    assert.deepEqual(actual.state.hidden, [15])
    assert.deepEqual(actual.state.claims, [1])
    await a.unchanged('claimed', 'recipe', 1, -1, -1)
    await a.act('untable', 14)
    await old.act()
    assert.deepEqual((await old.act('put', 4, 1)).state.table, [null, 4])
    assert.deepEqual((await a.act()).state.table, [17, 4])
  })

  await t.test('harvest cannot be replayed and one seed cannot fill two pots', async () => {
    const a = await client()
    await a.act()
    const harvest = await a.act('pick', 0)
    assert.equal(harvest.delta, 20)
    assert.equal(harvest.state.pots[0], null)
    await a.unchanged('stale', 'pick', 0, 0, 0)
    await a.reject('kitchen_invalid', 'pick', 0)
    await a.reject('kitchen_invalid', 'plant', 7, 0)
    const packet = await a.act('buy', 7)
    assert.equal(packet.delta, -14)
    assert.equal(packet.state.seeds[7], 1)
    await a.reject('kitchen_invalid', 'plant', 7, 1)
    const planted = await a.act('plant', 7, 0)
    assert.equal(planted.state.pots[0].start, planted.now)
    assert.equal(planted.state.seeds[7], 0)
    await a.act('clear', 1)
    await a.reject('kitchen_invalid', 'plant', 7, 1)
    await a.reject('kitchen_invalid', 'minus', 7)
    assert.equal((await a.act('minus', 0)).state.seeds[0], 2)
    await a.reject('kitchen_invalid', 'buy', 4)
    await a.reject('kitchen_invalid', 'minus', 4)
    assert.equal((await a.act('plant', 4, 1)).state.seeds[4], -1)
    assert.deepEqual((await a.act('swap')).state.pots.map(p => p.id), [4, 7])
  })

  await t.test('server clock, one watering and maturity', async () => {
    const a = await client()
    await a.act()
    await a.reject('kitchen_invalid', 'water', 0)
    await a.act('clear', 0)
    await a.act('plant', 0, 0)
    await a.reject('kitchen_early', 'pick', 0, 2147483647)
    assert.equal((await a.act('water', 0)).state.pots[0].bonus, 1)
    await a.reject('kitchen_invalid', 'water', 0)
    await a.reject('kitchen_early', 'keep', 0)
    // Move only the test plant's start time. A watered basil needs two full days.
    async function setAge(seconds) {
      await db.query(`update tb_kitchen.profiles set room = jsonb_set(room, '{pots,0,start}',
        to_jsonb(floor(extract(epoch from statement_timestamp()))::bigint - $1::bigint))
        where owner=$2`, [seconds, a.uid])
      await a.act()
    }
    await setAge(2 * 86400 - 60)
    await a.reject('kitchen_early', 'pick', 0)
    await setAge(2 * 86400)
    assert.equal((await a.act('pick', 0)).delta, 15)
  })

  await t.test('kept plants are display-only and do not duplicate on return', async () => {
    const a = await client()
    await a.act()
    await a.reject('kitchen_invalid', 'stow', 0)
    assert.equal((await a.act('keep', 0)).state.pots[0].kept, true)
    await a.reject('kitchen_invalid', 'pick', 0)
    assert.equal((await a.act('stow', 0)).state.owned[1], 1)
    await a.reject('kitchen_invalid', 'stow', 0)
    const returned = await a.act('return', 1, 0)
    assert.equal(returned.state.owned[1], 0)
    assert.equal(returned.state.pots[0].kept, true)
    assert.equal(returned.state.coins, 120)
    await a.act('clear', 1)
    await a.reject('kitchen_invalid', 'return', 1, 1)
    await a.reject('kitchen_invalid', 'pick', 0)
    await a.unchanged('ok', 'read', 0, 0, 0)
  })

  await t.test('recipe before first visit, one reward per recipe and account', async () => {
    const a = await client(), b = await client()
    const first = await a.act('recipe', 0)
    assert.equal(first.revision, 1)
    assert.equal(first.state.seeds[0], 4)
    await a.unchanged('claimed', 'recipe', 0, 0, 0)
    await a.act('recipe', 1, 0, 0)
    const last = await a.act('recipe', 2)
    assert.deepEqual(last.state.claims, [0, 1, 2])
    assert.deepEqual(last.state.seeds, [4, 2, 2, 2, -1, 2, 1, 0])
    assert.equal(last.state.coins, 120)
    await a.unchanged('claimed', 'recipe', 2, 0, last.revision)
    await a.reject('kitchen_invalid', 'recipe', 3)
    assert.deepEqual((await b.act('recipe', 0)).state.claims, [0])
    await a.unchanged('ok', 'read', 0, 0, 0)
  })
})
