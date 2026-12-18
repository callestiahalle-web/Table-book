// In-memory PostgreSQL with the production table policies and a mock auth.uid().
// Requires @electric-sql/pglite and Playwright installed outside the project.
const { PGlite } = require('@electric-sql/pglite')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const date = '2026-12-18'
const alice = randomUUID(), bob = randomUUID()

async function fixture(t) {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
  `)
  const source = fs.readFileSync(path.join(root, 'supabase_setup.sql'), 'utf8')
  const start = source.indexOf('create table if not exists public.user_meal_days')
  const end = source.indexOf('-- One-time, idempotent migration',start)
  assert.ok(start !== -1 && end > start)
  await db.exec(source.slice(start,end))
  const migration = fs.readFileSync(path.join(root, 'supabase_meal_sync.sql'), 'utf8')
  await db.exec(migration)
  await db.exec(migration)
  await db.query('insert into auth.users values ($1), ($2)', [alice, bob])
  const run = (user, sql, args=[]) => db.transaction(async tx => {
    await tx.exec(user == null ? 'set local role anon' : 'set local role authenticated')
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user || ''])
    return (await tx.query(sql, args)).rows
  })
  const save = async (user, body) => (await run(user,
    'select public.save_meal_day($1, $2, $3, $4) as result',
    [body.p_account, body.p_date, body.p_expected_updated_at, body.p_day]))[0].result
  const read = async user => (await run(user, 'select to_jsonb(d) as item from public.user_meal_days d')).map(r => r.item)
  return { run, save, read }
}

test('menu RPC enforces owner, RLS, version checks, retry and deletion', async t => {
  const {run,save,read} = await fixture(t)
  const first = {breakfast:[{id:'one'}]}, second = {lunch:[{id:'two'}]}
  const write = (user, day, stamp=null, account=user) => save(user, {
    p_account:account, p_date:date, p_expected_updated_at:stamp, p_day:day
  })
  await assert.rejects(write(null,first,null,alice), {code:'42501'})
  await assert.rejects(write('',first,null,alice), {code:'42501'})
  await assert.rejects(write(alice,first,null,bob), {code:'42501'})
  await assert.rejects(write(alice,[],null), {code:'22023'})
  const a = await write(alice,first)
  assert.equal(a.status,'saved')
  assert.ok(Date.parse(a.updated_at))
  assert.deepEqual(await write(alice,first),a)
  assert.deepEqual(await write(alice,second),{...a,status:'conflict'})
  assert.deepEqual(await read(bob),[])
  await assert.rejects(write(bob,null,a.updated_at,alice), {code:'42501'})
  const b = await write(bob,second)
  assert.equal(b.status,'saved')
  assert.equal((await read(alice)).length,1)
  const c = await write(alice,second,a.updated_at)
  assert.equal(c.status,'saved')
  assert.notEqual(c.updated_at,a.updated_at)
  assert.deepEqual(await write(alice,second,a.updated_at),c)
  assert.deepEqual(await write(alice,null,a.updated_at),{...c,status:'conflict'})
  assert.deepEqual(await write(alice,first,a.updated_at),{...c,status:'conflict'})
  const deleted = await write(alice,null,c.updated_at)
  assert.deepEqual(deleted, {status:'saved',meal_day:null,updated_at:null})
  assert.deepEqual(await write(alice,null,c.updated_at),deleted)
  assert.deepEqual(await write(alice,first,c.updated_at),{...deleted,status:'conflict'})
  assert.deepEqual(await read(alice),[])
  assert.deepEqual((await read(bob))[0].meal_day,second)
  // An old APK editing its own calendar is still covered by row policies.
  await run(alice,'delete from public.user_meal_days where user_id=$1',[bob])
  assert.equal((await read(bob)).length,1)
})

test('two independent clients merge meals and resolve concurrent edits explicitly', async t => {
  const { chromium } = require('playwright')
  const browser = await chromium.launch({channel:'chrome'})
  t.after(() => browser.close())
  const {save, read} = await fixture(t)
  const errors = []
  async function device() {
    const p = await browser.newPage({viewport:{width:320,height:700},serviceWorkers:'block'})
    p.setDefaultTimeout(5500)
    p.on('pageerror', e => errors.push(e.message))
    await p.route('**/*', route => {
      const uri = new URL(route.request().url())
      if(uri.host!=='test.local') return route.abort()
      const file = path.join(root, uri.pathname==='/'?'index.html':uri.pathname)
      return fs.existsSync(file)?route.fulfill({path:file}):route.abort()
    })
    await p.exposeFunction('testSave', body => save(alice,body))
    await p.exposeFunction('testRead', () => read(alice))
    await p.goto('http://test.local/')
    await p.waitForSelector('#countryGrid [data-country]')
    await p.evaluate(async ({alice,date}) => {
      setCloudUser({id:alice})
      cloud.rpc=async(name,args)=>{
        if(name!=='save_meal_day') throw Error('unexpected RPC '+name)
        if(window.failSave) return {error:{message:'unavailable'}}
        const data=await window.testSave(args)
        if(window.loseResponse) return {error:{message:'lost response'}}
        return {data}
      }
      cloud.from=table=>{
        if(table!==CLOUD_MEAL_TABLE) throw Error('unexpected table '+table)
        return {
          select(){return this},eq(){return this},gte(){return this},lt(){return this},
          async order(){return {data:await window.testRead()}},
          upsert(){throw Error('direct overwrite')},delete(){throw Error('direct deletion')}
        }
      }
      window.testDay=date
      window.refreshDay=async()=>{
        state.route='mealview'
        state.mealMonth=date.slice(0,7)
        document.querySelectorAll('.view').forEach(el => el.classList.toggle('active',el.id==='mealview'))
        if(!await loadMealMonth(date.slice(0,7),{force:true})) throw Error('read failed')
        openMealDay(date,{scroll:false})
      }
      await window.refreshDay()
    },{alice,date})
    return p
  }
  const a=await device(),b=await device()
  const edit=(p,slot,servings)=>p.evaluate(async ({slot,servings})=>{
    const day=normalizeMealDay(state.mealPlan[testDay])
    day[slot]=[{id:'test-'+slot,title:'Блюдо',source:'custom',servings}]
    commitMealDay(testDay,day,false)
    return await flushDirtyMealDays()
  },{slot,servings})
  const refresh=p=>p.evaluate(()=>refreshDay())
  const day=async()=> (await read(alice))[0]?.meal_day
  const clear=p=>p.evaluate(async()=>{
    commitMealDay(testDay,{},false)
    return await flushDirtyMealDays()
  })
  const resolve=async(p,which)=>{
    const button=p.locator('#mealConflict button').nth(which)
    assert.ok(await button.isVisible())
    await button.click()
    await p.waitForFunction(()=>!state.mealDirtyDays.includes(testDay))
    assert.equal(await p.locator('#mealConflict').count(),0)
  }

  assert.equal(await edit(a,'breakfast',1),true)
  assert.equal(await edit(b,'dinner',2),true)
  assert.equal((await day()).breakfast[0].servings,1)
  assert.equal((await day()).dinner[0].servings,2)
  assert.equal(await edit(a,'breakfast',3),true)
  assert.equal((await day()).dinner[0].servings,2)
  assert.equal(await edit(b,'breakfast',4),false)
  assert.equal((await day()).breakfast[0].servings,3)
  assert.match(await b.locator('#mealConflict').innerText(),/Завтрак/)
  await resolve(b,1)
  assert.equal(await b.evaluate(()=>state.mealPlan[testDay].breakfast[0].servings),3)

  await refresh(a)
  assert.equal(await edit(b,'lunch',2),true)
  assert.equal(await clear(a),false)
  assert.equal((await day()).lunch[0].servings,2)
  await resolve(a,0)
  assert.equal(await day(),undefined)
  assert.equal(await edit(b,'lunch',5),false)
  assert.equal(await day(),undefined)
  await resolve(b,1)
  assert.equal(await day(),undefined)

  // An offline change survives sign-out, then merges without losing a later edit.
  await b.evaluate(()=>{window.failSave=true})
  assert.equal(await edit(b,'snack',1),false)
  assert.ok(await b.locator('#mealDayStatus button').isVisible())
  assert.equal(await edit(a,'lunch',2),true)
  const replay=await b.evaluate(async id=>{
    setCloudUser(null)
    resetLocalPersonalDataAfterLogout({silent:true})
    setCloudUser({id})
    window.failSave=false
    return flushDirtyMealDays()
  },alice)
  assert.equal(replay,true)
  assert.equal((await day()).lunch[0].servings,2)
  assert.equal((await day()).snack[0].servings,1)

  await b.evaluate(()=>{window.loseResponse=true})
  assert.equal(await edit(b,'lunch',3),false)
  const stamp=(await read(alice))[0].updated_at
  assert.equal(await b.evaluate(()=>{window.loseResponse=false;return flushDirtyMealDays()}),true)
  assert.equal((await read(alice))[0].updated_at,stamp)
  await refresh(a)
  await a.evaluate(()=>{window.failSave=true})
  assert.equal(await edit(a,'breakfast',5),false)
  await a.evaluate(()=>{window.failSave=false})
  await a.locator('#mealDayStatus button').click()
  await a.waitForFunction(()=>!state.mealDirtyDays.includes(testDay))
  assert.equal((await day()).breakfast[0].servings,5)

  // A conflict must not discard other slots, and a second remote change while
  // the user is comparing versions must not be overwritten by a stale choice.
  await refresh(b)
  assert.equal(await edit(a,'lunch',4),true)
  assert.equal(await edit(b,'lunch',5),false)
  assert.equal(await edit(a,'lunch',6),true)
  await b.locator('#mealConflict button').first().click()
  await b.waitForFunction(()=>document.querySelector('#mealConflict')?.textContent.includes('6 порц.'))
  assert.equal((await day()).lunch[0].servings,6)
  await resolve(b,0)
  assert.equal((await day()).lunch[0].servings,5)
  assert.equal((await day()).breakfast[0].servings,5)
  assert.equal((await day()).snack[0].servings,1)
  assert.deepEqual(errors,[])
})
