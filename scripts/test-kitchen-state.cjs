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
  await db.exec(readFileSync(join(__dirname, '..', 'supabase_kitchen.sql'), 'utf8'))

  // Only test setup runs as owner. Each client request has a fresh role and identity.
  const request = (uid, sql, args = [], anonymous = false) => db.transaction(async tx => {
    await tx.exec(anonymous ? 'set local role anon' : 'set local role authenticated')
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid || ''])
    return (await tx.query(sql, args)).rows
  })
  const rpc = 'select public.kitchen_action($1, $2, $3, $4, $5) as response'
  async function client() {
    const uid = randomUUID()
    await db.query('insert into auth.users values ($1)', [uid])
    let last
    async function act(action = 'read', item = 0, slot = 0, rev = last?.revision ?? 0, account = uid) {
      const [{ response }] = await request(uid, rpc, [action, item, slot, rev, account])
      assert.equal(response.status, 'ok', action)
      if (last && action !== 'read') {
        assert.equal(response.revision, last.revision + 1, action)
        assert.equal(response.state.coins, last.state.coins + response.delta, action)
      }
      return last = response
    }
    async function unchanged(status, ...args) {
      const [{ response }] = await request(uid, rpc, [...args, uid])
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
