// Browser + isolated Postgres instance. All application network requests intercepted.
const {PGlite}=require('@electric-sql/pglite')
const {chromium}=require('playwright')
const {readFileSync,existsSync}=require('node:fs')
const path=require('node:path')
const {test}=require('node:test')
const {randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),site=process.env.MOBILE_WEB||root
const file=n=>readFileSync(path.join(root,n),'utf8')
test('offline recipe retries, changes, late update, conflicts and account separation',async t=>{
 const db=new PGlite(),browser=await chromium.launch({channel:'chrome'})
 t.after(async()=>{await browser.close();await db.close()})
 const one=async(s,params=[])=> (await db.query(s,params)).rows[0]
 await db.exec(`create role authenticated; create role anon; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
 grant usage on schema auth to authenticated,anon;
 create schema extensions;
 create function extensions.gen_random_uuid() returns uuid language sql as $$select pg_catalog.gen_random_uuid()$$;`)
 await db.exec(file('supabase_setup.sql').split('create schema if not exists private;')[0])
 for(const f of ['supabase_barcodes.sql','supabase_kitchen.sql','supabase_book_sync.sql'])await db.exec(file(f))
 const id=randomUUID(), other=randomUUID()
 await db.query('insert into auth.users values ($1),($2)',[id,other])
 await db.exec("set role authenticated")
 await one("select set_config('app.uid',$1,false)",[id])
 let errors=[]
 async function device(){
   const p=await browser.newPage({viewport:{width:360,height:800},serviceWorkers:'block'})
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',r=>{
     const u=new URL(r.request().url()),f=path.resolve(site,'.'+(u.pathname==='/'?'/index.html':u.pathname))
     if(u.host!=='test.local'||!f.startsWith(site+path.sep)||!existsSync(f))return r.abort()
     return r.fulfill({path:f})
   })
   await p.exposeFunction('rpcTest',async(name,a)=>{
     assert.equal(a.p_account,id)
     if(name==='book_recipe_changes')return (await one('select public.book_recipe_changes($1,$2,$3) as r',[id,a.p_known,a.p_after])).r
     if(name==='save_book_recipe')return (await one('select public.save_book_recipe($1,$2,$3,$4) as r',[id,a.p_id,a.p_expected,a.p_recipe])).r
     if(name==='patch_book_settings')return (await one('select public.patch_book_settings($1,$2) as r',[id,a.p_changes])).r
     throw Error(name)
   })
   await p.goto('https://test.local/')
   await p.waitForSelector('#countryGrid [data-country]')
   await p.evaluate(id=>{
     setCloudUser({id});window.counts=[]
     cloud.rpc=async(name,args)=>{
       if(window.offline)return {error:{message:'unavailable'}}
       const data=await window.rpcTest(name,args)
       if(Array.isArray(data))counts.push(data.length)
       if(window.loseResponse)return {error:{message:'lost response'}}
       return {data}
     }
     cloud.from=()=>({select(cols){if(cols.includes('my_recipes'))throw Error('legacy download');return this},eq(){return this},maybeSingle:async()=>({data:{app_state:{mealStorageVersion:2}}})})
     window.edit=(title,stamp)=>{
       const rec={id:'r',title,updatedAt:stamp,category:'Салаты',steps:['Смешать'],ingredients:['Огурцы — 100 г'],servings:1}
       myRecipes=[rec,...myRecipes.filter(r=>r.id!=='r')];saveMyRecipes()
       return saveUserRecipeToCloud(rec,{silent:true})
     }
   },id)
   return p
 }
 const a=await device(),b=await device()
 const stamp=n=>new Date(Date.UTC(2026,1,n)).toISOString()
 assert.equal(await a.evaluate(s=>edit('First',s),stamp(1)),true)
 assert.equal(await b.evaluate(()=>{window.offline=true;return ensureCloudLibraryLoaded()}),false)
 assert.equal(await b.evaluate(()=>{window.offline=false;return ensureCloudLibraryLoaded()}),true)
 assert.equal(await b.evaluate(()=>myRecipes[0].title),'First')
 assert.equal(await b.evaluate(()=>syncCloudDataAfterLogin()),true)
 assert.deepEqual(await b.evaluate(()=>counts),[1,0])
 assert.equal(await a.evaluate(s=>edit('Newer cloud',s),stamp(3)),true)
 assert.equal(await b.evaluate(s=>{window.offline=true;return edit('Edited offline',s)},stamp(2)),false)
 assert.equal(await b.evaluate(({id,other})=>{
   setCloudUser({id:other});if(myRecipes.length)throw Error('other user')
   setCloudUser({id});window.offline=false;return syncCloudDataAfterLogin()
 },{id,other}),true)
 const titles=await b.evaluate(()=>myRecipes.map(r=>r.title))
 assert.equal(titles.length,2)
 assert.ok(titles.includes('Newer cloud'))
 assert.ok(titles.some(t=>t.startsWith('Edited offline · Моя правка')))
 assert.equal(await a.evaluate(()=>syncCloudDataAfterLogin()),true)
 assert.equal(await a.evaluate(()=>myRecipes.length),2)
 assert.equal(await a.evaluate(s=>{window.loseResponse=true;return edit('Lost response',s)},stamp(4)),false)
 assert.equal(await a.evaluate(()=>{window.loseResponse=false;return syncCloudDataAfterLogin()}),true)
 assert.equal(await a.evaluate(()=>myRecipes.length),2)
 assert.equal(await a.evaluate(()=>deleteUserRecipeFromCloud('r')),true)
 assert.equal(await b.evaluate(()=>syncCloudDataAfterLogin()),true)
 assert.equal(await b.evaluate(()=>myRecipes.some(r=>r.id==='r')),false)
 const c=await device()
 await c.evaluate(()=>{
   myRecipes=[{id:'one',title:'Tea',steps:['offline'],updatedAt:'2026-03-01T10:00:00Z'}]
   pendingFromDisk.add('one')
   cloud.rpc=async()=>({data:[{recipe_id:'two',updated_at:'2026-03-02T10:00:00Z',
     recipe_data:{id:'two',title:'Tea',steps:['other device'],updatedAt:'2026-03-02T10:00:00Z'}}]})
 })
 assert.deepEqual(await c.evaluate(async()=> (await loadUserRecipesFromCloud()).map(r=>r.steps[0]).sort()),['offline','other device'])
 assert.deepEqual(errors,[])
})
