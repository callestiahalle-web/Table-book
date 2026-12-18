// Node + PGlite and Playwright installed outside the project. No external
// services: the form, local queue and all identities are disposable fixtures.
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')

test('only an active owner may queue and withdraw a pending request', async t => {
  const { PGlite } = require('@electric-sql/pglite')
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create table auth.sessions(id uuid primary key, user_id uuid references auth.users, not_after timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$
      select current_setting('request.jwt.claims', true)::jsonb
    $$;
    create function auth.uid() returns uuid language sql stable as $$
      select (auth.jwt()->>'sub')::uuid
    $$;
  `)
  await db.exec(fs.readFileSync(path.join(root, 'supabase_account_deletion.sql'), 'utf8'))
  const a = {sub: randomUUID(), session_id: randomUUID()}
  const b = {sub: randomUUID(), session_id: randomUUID()}
  for (const user of [a, b]) {
    await db.query('insert into auth.users values ($1)', [user.sub])
    await db.query('insert into auth.sessions values ($1, $2, null)', [user.session_id, user.sub])
  }
  const run = (user, sql, args = []) => db.transaction(async tx => {
    await tx.exec(user ? 'set local role authenticated' : 'set local role anon')
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user)])
    return (await tx.query(sql, args)).rows[0]
  })
  const rpc = async (user, action = 'status', id = null, word = null, owner = user?.sub || a.sub) =>
    (await run(user, 'select public.account_deletion($1, $2, $3, $4) as ticket', [action, owner, id, word])).ticket
  for (const user of [null, {sub:a.sub}, {...a, session_id:b.session_id}, {...a, is_anonymous:true}]) {
    await assert.rejects(rpc(user), {code:'42501'})
  }
  await assert.rejects(run(a, 'select * from tb_account.deletion_requests'), {code:'42501'})
  await assert.rejects(run(a, 'update tb_account.deletion_requests set processing_at=now()'), {code:'42501'})
  await assert.rejects(rpc(a, 'request', null, 'УДАЛИТЬ', b.sub), {code:'42501'})
  await assert.rejects(rpc(a, 'request'), {message:'account_confirmation_required'})
  await assert.rejects(rpc(a, 'remove'), {message:'account_action_invalid'})
  assert.equal((await rpc(a)).status, 'none')
  const first = await rpc(a, 'request', null, 'УДАЛИТЬ')
  assert.equal(first.status, 'pending')
  assert.ok(first.request_id && Date.parse(first.requested_at))
  assert.deepEqual(await rpc(a, 'request', null, 'УДАЛИТЬ'), first)
  assert.equal((await rpc(b, 'cancel', first.request_id)).status, 'none')
  assert.deepEqual(await rpc(a), first)
  assert.equal((await rpc(a, 'cancel', first.request_id)).status, 'none')
  const next = await rpc(a, 'request', null, 'УДАЛИТЬ')
  assert.notEqual(next.request_id, first.request_id)
  assert.deepEqual(await rpc(a, 'cancel', first.request_id), next)
  await db.query('update tb_account.deletion_requests set processing_at=now() where owner=$1', [a.sub])
  assert.equal((await rpc(a, 'cancel', next.request_id)).status, 'processing')
  await db.query('update auth.sessions set not_after=now() where id=$1', [a.session_id])
  await assert.rejects(rpc(a), {code:'42501'})
  assert.equal((await db.query('select * from auth.users')).rows.length, 2)
})

test('profile, confirmation, network failure and owner-specific cleanup', async t => {
  const { chromium } = require('playwright')
  const browser = await chromium.launch({channel:'chrome'})
  t.after(() => browser.close())
  const p = await browser.newPage({viewport:{width:320,height:690},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  const errors = []
  const webRoot=process.env.MOBILE_WEB?path.resolve(process.env.MOBILE_WEB):root
  if(process.env.MOBILE_WEB) await p.addInitScript(()=>{
    window.Capacitor={isNativePlatform:()=>true,Plugins:{SessionVault:{read:async()=>({})}}}
  })
  p.on('pageerror', e => errors.push(e.message))
  p.setDefaultTimeout(5000)
  await p.route('**/*', route => {
    const url = new URL(route.request().url())
    const file = path.resolve(webRoot, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
    if (url.origin !== 'https://test.local' || !file.startsWith(webRoot + path.sep) || !fs.existsSync(file)) return route.abort()
    return route.fulfill({path:file})
  })
  await p.goto('https://test.local/')
  await p.waitForSelector('#countryGrid button')
  await p.evaluate(() => {
    window.testAccount = {id:'owner-a',email:'owner@example.test'}
    setCloudUser(testAccount)
    renderCloudUi()
    window.calls = []
    window.mode = 'ok'
    let ticket = null
    cloud.rpc = async (name, args) => {
      if (name !== 'account_deletion') throw Error('unexpected RPC')
      calls.push(args)
      if (mode === 'offline') throw TypeError('Failed to fetch')
      if (mode === 'wait') await new Promise(resolve => {window.finish = resolve})
      if (args.p_action === 'request') ticket = {status:'pending',request_id:'abc',requested_at:new Date().toISOString()}
      if (args.p_action === 'cancel' && args.p_request === ticket?.request_id) ticket = null
      return {data:ticket || {status:'none'}}
    }
    localStorage.setItem('tablebook:kitchen:v2:owner-a', 'cached')
    localStorage.setItem('tablebook:kitchen:owner-a', 'old')
    localStorage.setItem('tablebook:kitchen:v2:owner-b', 'other')
    localStorage.setItem('tableBookCloudLastSync:owner-a', '123')
  })
  const click = selector => p.locator(selector).click()
  const choose = name => click('#accountDeletion [data-choice="' + name + '"]')
  const confirm = async () => {
    await choose('continue')
    assert.ok(await p.locator('#accountDeletion [data-choice=request]').isDisabled())
    await p.fill('#accountDeletionWord', 'Удалить')
    await choose('request')
  }
  await click('#topAuthStatus')
  await click('#cabinetSettingsBtn')
  await click('#accountDeleteBtn')
  assert.equal(await p.locator('#accountDeletion').evaluate(el => el.scrollWidth <= el.clientWidth), true)
  await choose('continue')
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('#accountDeletion').isVisible(), false)
  assert.deepEqual(await p.evaluate(() => calls.map(c => c.p_action)), ['status'])
  await p.evaluate(() => tableBookAccountDeletion.open())
  await p.evaluate(() => {mode='offline'})
  await confirm()
  assert.ok(await p.locator('#accountDeletion [data-step=error]').isVisible())
  assert.deepEqual(await p.evaluate(() => [cloudUser.id,localStorage.getItem('tablebook:kitchen:v2:owner-a')]), ['owner-a','cached'])
  await p.evaluate(() => {mode='ok'})
  await choose('status')
  await confirm()
  assert.ok(await p.locator('#accountDeletion [data-step=pending]').isVisible())
  await choose('cancel')
  assert.equal(await p.evaluate(() => calls.at(-1).p_request), 'abc')
  assert.ok(await p.evaluate(() => calls.every(c => c.p_account === 'owner-a')))
  await p.evaluate(() => {goBackPage(); mode='wait'; window.inFlight=tableBookAccountDeletion.open()})
  await p.evaluate(async () => {setCloudUser({id:'owner-b'}); finish(); await inFlight})
  assert.equal(await p.locator('#accountDeletion').isVisible(), false)
  assert.equal(await p.locator('#accountDeletion .account-owner').textContent(), '')
  assert.equal(await p.evaluate(() => localStorage.getItem('tablebook:kitchen:v2:owner-b')), 'other')

  const stored = await p.evaluate(async () => {
    setCloudUser(testAccount)
    cloud.auth.updateUser = async () => ({error:{message:'Offline'}})
    cloud.rpc = async () => ({error:{message:'Offline'}})
    cloud.from = () => ({upsert:async () => ({error:{message:'Offline'}})})
    document.getElementById('settingsNickname').value='Pending name'
    await saveNickname()
    toggleRecipeLike('it-bruschetta')
    localStorage.setItem('tablebook:kitchen:v2:owner-a', 'snapshot')
    localStorage.setItem('tablebook:kitchen:v3:owner-a', 'expanded')
    localStorage.setItem('tablebook:kitchen:v4:owner-a', 'worktops')
    localStorage.setItem('tablebook:kitchen:owner-a', 'legacy')
    localStorage.setItem('tableBookCloudLastSync:owner-a', '123')
    localStorage.setItem('tablebook:draft:owner-a:new', '{"fields":{"myTitle":"draft"}}')
    state.mealDirtyDays = ['2026-12-19']
    myRecipes = [{id:'sent',title:'saved'},{id:'local',title:'pending'}]
    confirmedRecipeStamps.set('sent', recipeStamp(myRecipes[0]))
    queuePersonalCacheSave()
    cloud.auth.signOut = async () => ({error:null})
    await cloudSignOut()
    const keys = ['tableBookCloudProfile:', 'tableBookCloudLastSync:', 'tablebook:kitchen:', 'tablebook:kitchen:v2:', 'tablebook:kitchen:v3:', 'tablebook:kitchen:v4:']
    const cleaned = keys.every(prefix => localStorage.getItem(prefix + 'owner-a') === null)
    const pending = JSON.parse(localStorage.getItem('tableBookPersonalState:owner-a'))
    const draft = localStorage.getItem('tablebook:draft:owner-a:new')
    setCloudUser({id:'owner-b'})
    const other = [myRecipes.length, state.likedRecipes.length, userNickname()]
    setCloudUser(testAccount)
    const restored = myRecipes.map(r => r.id)
    const name = userNickname(), likes = state.likedRecipes.map(r => r.id)
    cloud.from = () => ({upsert:async () => ({error:null})})
    cloud.rpc = async name => {
      if(!['save_book_recipe','patch_book_settings'].includes(name))throw Error(name)
      return {data:{status:'saved',updated_at:new Date().toISOString()},error:null}
    }
    await saveCloudData({silent:true})
    await saveUserRecipeToCloud(myRecipes[0], {silent:true})
    state.mealDirtyDays = []
    await cloudSignOut()
    return {cleaned, pending, draft, other, restored, name, likes,
      syncedCache:localStorage.getItem('tableBookPersonalState:owner-a')}
  })
  assert.equal(stored.cleaned, true)
  assert.deepEqual(stored.pending.mealDirtyDays, ['2026-12-19'])
  assert.deepEqual(stored.pending.myRecipes.map(r=>r.id), ['local'])
  assert.ok(stored.draft)
  assert.deepEqual(stored.other, [0, 0, ''])
  assert.deepEqual(stored.restored, ['local'])
  assert.equal(stored.name, 'Pending name')
  assert.deepEqual(stored.likes, ['it-bruschetta'])
  assert.equal(stored.syncedCache, null)
  assert.deepEqual(errors, [])
})
