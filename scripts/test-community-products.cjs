// Isolated fixture. No personal data, network requests or real camera needed.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const dir=process.env.MOBILE_WEB||'.',shots=process.env.SCREEN_DIR
 try{
  const p=await browser.newPage({viewport:{width:390,height:850},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)})
  p.setDefaultTimeout(5200)
  if(process.env.MOBILE_WEB)await p.addInitScript(()=>window.Capacitor={isNativePlatform:()=>true})
  await p.route('**/*',r=>{
    const url=new URL(r.request().url()),file=(url.pathname.startsWith('/catalog/')?'.':dir)+(url.pathname==='/'?'/index.html':url.pathname)
    const local=url.host==='test.local'||(url.host==='www.table-book.ru'&&url.pathname.startsWith('/catalog/'))
    return local&&fs.existsSync(file)?r.fulfill({path:file,headers:{'Access-Control-Allow-Origin':'*'}}):r.abort()
  })
  await p.goto('https://test.local/')
  await p.waitForSelector('#countryGrid button')
  const click=async s=>{
    await p.locator(s).first().click()
    if(await p.isVisible('#scanDisclosure[open]'))await p.click('#allowScan')
  }
  const shot=async(name,sel)=>{if(shots)await p.locator(sel).first().screenshot({path:shots+'/'+name+'.png'})}

  const approved={barcode:'4006381333931',title:'Тестовая вода',pack:500,unit:'ml',kcal:0,protein:0,fat:0,carbs:0}
  const published={...approved,id:'v1'}
  let queue=[{...approved,id:'v2',pack:600}],saved=[],reviews=[]
  await p.route('**/rest/v1/**',r=>{
    const req=r.request(),url=new URL(req.url()),table=url.pathname.split('/').pop()
    const reply=(data,status=200)=>r.fulfill({status,json:data,headers:{'Access-Control-Allow-Origin':'*'}})
    if(table==='barcode_reviewers')return reply([{user_id:'fixture'}])
    if(table==='review_barcode'){
      reviews.push(req.postDataJSON());queue=[];return reply(null)
    }
    if(table!=='barcode_products')return reply([])
    if(req.method()==='POST'){
      saved.push(req.postDataJSON())
      return saved.length===1?reply(null,201):reply({code:'23505'},409)
    }
    if(url.searchParams.get('state')==='eq.pending')return reply(queue)
    return reply([published])
  })
  await p.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw Error('test denial')}
    cloudUser={id:'fixture'}
    cloudLibraryLoadedForUser=cloudUser.id
  })
  await click('#homeScan')
  await p.fill('#barcodeInput',approved.barcode)
  await click('#lookupCode')
  await p.waitForFunction(()=>document.querySelector('[name=packageSize]').value==='500')
  assert.equal(await p.inputValue('#labelUnit'),'ml')
  assert.equal(await p.inputValue('[name=kcal]'),'0')
  assert(await p.isVisible('#shareProduct'))
  assert(!await p.isChecked('#shareProduct'))
  await click('#labelVerified');await click('#labelForm [type=submit]')
  assert(await p.isHidden('#planDate'))
  assert.equal(saved.length,0)
  await click('#homeScan')
  await p.fill('#barcodeInput',approved.barcode);await click('#lookupCode');await click('#codeChoices button')
  assert(!await p.isChecked('#shareProduct'))
  await click('#shareProduct')
  assert(await p.isVisible('#shareNote'))
  await click('#labelForm [type=submit]')
  await p.waitForFunction(()=>document.querySelector('#scanNotice').innerText.includes('на проверку'))
  assert.deepEqual(saved,[approved])
  await p.evaluate(()=>{showView('myview');switchLibrary(true)})
  await click('#openCatalog')
  await p.waitForSelector('#catalogBody article')
  await shot('catalog45','#barcodeCatalog')
  assert.equal(await p.locator('#catalogBody label').count(),1)
  await click('#catalogBody label input')
  await click('#catalogBody>button')
  await p.waitForFunction(()=>document.querySelector('#catalogBody [role=status]').innerText.includes('Уже есть — 1'))
  assert.deepEqual(saved,[approved,approved])
  await click('#catalogBody article button')
  await p.waitForFunction(()=>document.querySelector('#catalogBody section').innerText.includes('Новых предложений'))
  assert.deepEqual(reviews,[{proposal:'v2',current_version:'v1',accept_product:true}])
  await p.evaluate(()=>window.productCatalog.reset())
  assert.equal(await p.locator('#catalogBody label').count(),0)
  console.log('OK: consent, public fields, zero macros, bulk duplicates, version check, private reset')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
