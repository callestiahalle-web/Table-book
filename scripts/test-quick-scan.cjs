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
  const click=s=>p.locator(s).first().click()
  const shot=async(name,sel)=>{if(shots)await p.locator(sel).first().screenshot({path:shots+'/'+name+'.png'})}
  await p.evaluate(()=>{
    window.requests=0
    navigator.mediaDevices.getUserMedia=async()=>{requests++;throw new Error('test denial')}
    myRecipes=[{id:'sample',title:'Гречневые спагетти с тушёным кабачком',category:'Гарниры',country:'Домашняя кухня',source:'custom',servings:1,ingredients:['Кабачок — 60 г'],steps:['Шаг'],nutrition:{kcal:239.6,protein:7,carbs:37,fat:7}}]
  })
  await shot('home','.book-search')
  await p.setViewportSize({width:320,height:820})
  await shot('search320','.book-search')
  await p.setViewportSize({width:390,height:850})
  await click('#homeScan')
  await p.waitForSelector('#quickScan[open]')
  await p.waitForFunction(()=>document.querySelector('#codeMessage').innerText.includes('недоступна'))
  await shot('quick','#quickScan')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#quickScan',{state:'hidden'})
  assert.equal(await p.locator('#myLibrary #labelForm').count(),1)
  await click('#homeMealCalendarCard')
  await p.waitForSelector('[data-scan-meal]')
  await p.evaluate(()=>{
    const date=localDateKey(addCalendarDays(new Date(),3))
    window.testDate=date
    state.mealPlan[date]={breakfast:[{source:'custom',id:'sample',servings:1}]}
    openMealDay(date,{scroll:false})
  })
  await p.waitForSelector('[data-remove-meal]')
  await p.evaluate(()=>document.fonts.ready)
  const dims=async(width,dark)=>{
    await p.setViewportSize({width,height:820})
    await p.evaluate(d=>{document.body.classList.toggle('dark',d);document.documentElement.classList.toggle('dark',d)},dark)
    const layout=await p.evaluate(()=>{
      const pos=sel=>document.querySelector(sel).getBoundingClientRect()
      const a=pos('.meal-dish-open'),b=pos('[data-meal-servings]'),c=pos('.meal-remove')
      const overflow=Array.from(document.querySelectorAll('.meal-slot,.meal-slot-head,.meal-slot-title,.meal-dish-row,.meal-dish-open,.meal-serving-control,.meal-remove,.scan-shortcut')).filter(e=>e.offsetWidth&&(e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1)).map(e=>[e.className,e.scrollWidth,e.clientWidth])
      return {overflow,aligned:Math.abs(b.y+b.height/2-c.y-c.height/2)<2,stacked:a.bottom<=b.top}
    })
    await shot('meal'+width,'.meal-slot')
    assert.deepEqual(layout.overflow,[],String(width)+JSON.stringify(layout))
    assert.ok(layout.aligned)
    if(width<=430)assert.ok(layout.stacked)
  }
  for(const w of [390,320,430,768,1280,360])await dims(w,w===360||w===768)
  await p.selectOption('[data-meal-servings]','2')
  await click('[data-scan-meal=lunch]')
  assert.equal(await p.evaluate(()=>requests),2)
  await p.fill('#barcodeInput','4607001850038')
  await click('#lookupCode')
  await p.waitForFunction(()=>document.querySelector('[name=kcal]').value==='350')
  await click('#labelVerified');await click('#labelForm [type=submit]')
  await p.waitForSelector('#planDate')
  assert.equal(await p.inputValue('#planDate'),await p.evaluate(()=>testDate))
  assert.equal(await p.inputValue('#planSlot'),'lunch')
  assert.equal(await p.evaluate(()=>mealDraft.lunch.length),0)
  await p.selectOption('#planServings','3');await click('#planSubmit')
  await p.waitForSelector('[data-meal-servings="lunch:0"]')
  assert.deepEqual(await p.evaluate(()=>[mealDraft.breakfast[0].servings,mealDraft.lunch[0].servings,mealRecipeCalories(mealDraft.lunch[0])]),[2,3,1050])
  await click('[data-scan-meal=breakfast]')
  await p.fill('#barcodeInput','4607001850038');await click('#lookupCode');await click('#codeChoices button')
  assert.equal(await p.inputValue('#planSlot'),'breakfast')
  await click('#cancelPlan')
  assert.deepEqual(await p.evaluate(()=>[myRecipes.length,mealDraft.breakfast.length]),[2,1])
  await click('[data-scan-meal=snack]');await click('#cancelLabel')
  assert.equal(await p.locator('#quickScan[open]').count(),0)
  await click('[data-remove-meal="lunch:0"]')
  assert.equal(await p.evaluate(()=>mealDraft.lunch.length),0)
  await p.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const c=document.createElement('canvas');c.width=640;c.height=480
      const stream=window.testStream=c.captureStream(10)
      const t=setInterval(()=>{c.getContext('2d').fillRect(0,0,40,40);if(!stream.active)clearInterval(t)},100)
      return stream
    }
  })
  await click('[data-scan-meal=extraSnack]')
  await p.waitForFunction(()=>document.querySelector('#cameraPreview').readyState>=2)
  await shot('withcamera','#quickScan')
  await click('#quickScan header button')
  assert(await p.evaluate(()=>window.testStream.getTracks().every(t=>t.readyState==='ended')))
  await p.evaluate(()=>{showView('home');navigator.mediaDevices.getUserMedia=async()=>{throw Error('denied')}})
  await click('#homeScan')
  await p.fill('#barcodeInput','4607001850038');await click('#lookupCode');await click('#codeChoices button')
  await p.waitForSelector('#planRecipe')
  assert((await p.innerText('#modalTitle')).includes('Спагетти'))
  assert.deepEqual(errors,[])
  console.log('OK: home + meal camera, date, slot, confirmation, cancel, portions, delete, 6 widths')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
