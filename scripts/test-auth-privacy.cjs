// Isolated browser. Only local assets and in-memory Auth responses are used.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const origin='https://localhost'
const account={id:'owner-a',email:'signup@example.invalid'}
const fixture={user:account,access_token:'test-issued',refresh_token:'test-renew',expires_in:3600}
const sessionKey='tableBookSupabaseSession',proofKey='tablebook:signup:pkce'

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']})
  try{
    const root=path.resolve(__dirname,'..')
    const p=await browser.newPage({serviceWorkers:'block',viewport:{width:320,height:680},hasTouch:true,isMobile:true})
    p.setDefaultTimeout(5000)
    const errors=[],calls=[]
    p.on('pageerror',err=>errors.push(err.message))
    await p.exposeFunction('policyIssue',directive=>errors.push(directive))
    await p.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>policyIssue(e.effectiveDirective)))
    let mobile=false,foreign=false,malformed=false
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url())
      if(url.origin===origin){
        const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
        if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort()
        if(mobile&&url.pathname==='/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace('<head>','<head><meta name="tablebook-native" content="android">')})
        return r.fulfill({path:file})
      }
      if(!url.host.endsWith('.supabase.co'))return r.abort()
      if(url.pathname.startsWith('/auth/')){
        const action=url.searchParams.get('grant_type')||url.pathname.split('/').pop()
        const data=req.postDataJSON()
        calls.push({action,data,redirect:url.searchParams.get('redirect_to')})
        if(action==='signup')return r.fulfill({json:{...account,identities:[{}]}})
        if(action==='password'&&malformed)return r.fulfill({json:{}})
        if(action==='user')return r.fulfill({json:account})
        if(action==='logout')return r.fulfill({json:{}})
        if(action==='refresh_token'&&foreign)return r.fulfill({json:{...fixture,user:{...account,id:'owner-b'}}})
        return r.fulfill({json:fixture})
      }
      return r.fulfill({json:[]})
    })
    const load=async suffix=>{
      await p.goto(origin+'/'+suffix)
      await p.waitForSelector('#countryGrid button')
    }
    const stored=key=>p.evaluate(k=>localStorage.getItem(k),key)
    const login=async(register,password)=>{
      await p.evaluate(({register,email,password})=>{
        openTopAuth(register?'register':'login')
        document.getElementById('topCloudEmail').value=email
        document.getElementById('topCloudPassword').value=password
        return register?cloudSignUp():cloudSignIn()
      },{register,email:account.email,password})
    }
    await load('?access_token=ignored&refresh_token=ignored&expires_in=10&keep=yes#privacy')
    assert.equal(p.url(),origin+'/?keep=yes#privacy')
    assert.equal(await stored(sessionKey),null)
    assert.equal(calls.length,0)
    await load('?code=other-browser')
    await p.waitForSelector('#topAuthMessage:not([hidden])')
    assert.equal(calls.length,0)
    assert.equal(p.url(),origin+'/')
    await login(true,'short7')
    assert.match(await p.innerText('#topAuthMessage'),/12/)
    assert.equal(calls.length,0)
    await login(true,'new-password-for-test')
    const registration=calls.at(-1)
    assert.equal(registration.action,'signup')
    assert.equal(registration.data.code_challenge_method,'s256')
    assert.equal(registration.data.code_verifier,undefined)
    const {verifier}=JSON.parse(await stored(proofKey))
    assert.equal(createHash('sha256').update(verifier).digest('base64url'),registration.data.code_challenge)
    await load('?code=test-email')
    await p.waitForFunction(()=>cloudUser?.id==='owner-a')
    assert.equal(p.url(),origin+'/')
    assert.equal(await stored(proofKey),null)
    assert.deepEqual(calls.at(-1).data,{code_verifier:verifier,auth_code:'test-email'})
    assert.equal(calls.at(-1).action,'pkce')
    const extras=['tablebook:draft:owner-a:new','tablebook:bought:owner-a:week','tablebook:draft:owner-b:new','tablebook:bought:guest:week']
    await p.evaluate(keys=>{
      for(const key of keys)localStorage.setItem(key,'{}')
      state.mealDirtyDays=['2026-12-19']
      queuePersonalCacheSave()
    },extras)
    await p.click('#topAuthStatus')
    await p.click('#cabinetSignOut')
    assert.equal(await p.isChecked('#clearSignOutExtras'),false)
    await p.check('#clearSignOutExtras')
    assert(await p.isVisible('#signOutWarning'))
    assert(await p.evaluate(()=>{const el=document.querySelector('#signOutOptions');return el.scrollWidth<=el.clientWidth+1}))
    await p.click('#cancelSignOut')
    assert.ok(await stored(sessionKey))
    assert.equal(await stored(extras[0]),'{}')
    await p.click('#cabinetSignOut')
    assert.equal(await p.isChecked('#clearSignOutExtras'),false)
    await p.check('#clearSignOutExtras')
    await p.click('#confirmSignOut')
    await p.waitForFunction(k=>localStorage.getItem(k)===null,extras[0])
    assert.equal(await stored(sessionKey),null)
    assert.equal(await stored(extras[1]),null)
    for(const key of extras.slice(2))assert.equal(await stored(key),'{}')
    assert.deepEqual(JSON.parse(await stored('tableBookPersonalState:owner-a')).mealDirtyDays,['2026-12-19'])
    malformed=true
    await login(false,'short7')
    assert.equal(await stored(sessionKey),null)
    malformed=false
    await login(false,'short7')
    assert.equal(calls.at(-1).action,'password')
    await p.evaluate(()=>cloudSignOut())
    foreign=true
    p.on('dialog',d=>d.accept())
    const legacy='#access_token=test-old&refresh_token=test-older&type=signup'
    await load('?via=first'+legacy)
    await p.waitForSelector('#topAuthMessage:not([hidden])')
    assert.equal(p.url(),origin+'/?via=first')
    assert.equal(await stored(sessionKey),null)
    foreign=false
    await p.evaluate(hash=>{location.hash=hash},legacy)
    await p.waitForFunction(()=>cloudUser?.id==='owner-a')
    assert.equal(p.url(),origin+'/?via=first')
    assert.equal(JSON.parse(await stored(sessionKey)).access_token,'test-issued')
    assert.deepEqual(calls.slice(-2).map(c=>c.action),['user','refresh_token'])
    await p.evaluate(()=>cloudSignOut())
    mobile=true
    await p.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true,Plugins:{SessionVault:{read:async()=>({}),write:async()=>{},clear:async()=>{}}}}})
    await load('')
    await login(true,'new-password-for-test')
    assert.equal(calls.at(-1).action,'signup')
    assert.equal(calls.at(-1).redirect,'https://www.table-book.ru/')
    assert.equal(calls.at(-1).data.code_challenge,undefined)
    assert.equal(await stored(proofKey),null)
    assert.deepEqual(errors,[])
    console.log('OK: web PKCE, old confirmation links, preserved account, Android browser handoff, scoped cleanup, password policy and CSP')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
