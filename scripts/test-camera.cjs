// Local camera tests. An optional private sample stays outside the repository.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const dir=process.env.MOBILE_WEB||'.',shots=process.env.SCREEN_DIR
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.setDefaultTimeout(9000)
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
  const msg=()=>p.innerText('#codeMessage')
  const shot=async n=>{if(shots)await p.locator('#labelForm').screenshot({path:shots+'/'+n+'.png'})}
  await p.evaluate(()=>{
    window.mockCamera=true;window.requests=[]
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
      canvas.width=960;canvas.height=720
      const stream=window.testStream=canvas.captureStream(12),track=stream.getVideoTracks()[0]
      if(mockCamera){
        let zoom=1
        track.getCapabilities=()=>({zoom:{min:1,max:2},torch:true,focusMode:['single-shot','continuous'],pointsOfInterest:true})
        track.getSettings=()=>({zoom})
        track.applyConstraints=async arg=>{const s=arg.advanced[0];requests.push(s);if(s.zoom)zoom=s.zoom}
      }
      const draw=()=>{
        ctx.fillStyle='#eee9da';ctx.fillRect(0,0,960,720)
        ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.fillStyle='#172c41';ctx.font='52px Arial'
        ctx.fillText('4 607093 920107',480,360)
      }
      draw()
      const interval=setInterval(()=>{if(!stream.active)clearInterval(interval);else draw()},70)
      return stream
    }
  })
  await click('#homeScan');await p.waitForSelector('#snapCode:enabled')
  assert(await p.isHidden('#labelForm .amount-box'))
  await click('#cancelLabel')
  // The home scanner saves packages only. Test portion controls in the full editor.
  await click('#myRecipesCard');await click('#showProducts')
  const start=async()=>{await click('#startBarcode');await p.waitForSelector('#snapCode:enabled')}
  await start()
  await shot('camera39')
  await click('#cameraLight')
  assert.equal(await p.getAttribute('#cameraLight','aria-pressed'),'true')
  assert(await p.evaluate(()=>requests.some(s=>s.torch)))
  await click('#cameraLight')
  await click('#zoomIn')
  assert.equal(await p.inputValue('#cameraZoom'),'1.5')
  await click('#cameraView')
  const focus=await p.evaluate(()=>requests.find(s=>s.pointsOfInterest))
  assert.equal(focus.focusMode,'single-shot')
  assert(Math.abs(focus.pointsOfInterest[0].x-.5)<.02)
  assert.equal(focus.zoom,1.5)
  await click('#zoomOut')
  await click('#snapCode')
  const read=async()=>{
    await p.waitForFunction(()=>document.querySelector('#cancelDigits').hidden&&document.querySelector('#cameraBox').hidden,null,{timeout:35000})
    console.log(await msg())
    assert.equal(await p.inputValue('#barcodeInput'),'4607093920107')
    assert((await msg()).includes('Сверьте'))
    await click('#lookupCode')
    await p.waitForFunction(()=>document.querySelector('#labelUnit').value==='ml')
    assert.deepEqual(await p.evaluate(()=>['kcal','protein','fat','carbs'].map(k=>document.querySelector('#labelForm').elements.namedItem(k).value)),['0','0','0','0'])
    assert.equal(await p.isChecked('#labelVerified'),false)
    assert.equal(await p.inputValue('[name=packageSize]'),'750')
    await click('#packActions button:nth-child(2)')
    assert.equal(await p.inputValue('[name=weight]'),'375')
    await p.fill('[name=weight]','250')
    await shot('water37')
    assert.match(await p.innerText('#amountSummary'),/250 мл · 0 ккал/)
    console.log(await msg())
  }
  await read()
  assert(await p.evaluate(()=>testStream.getTracks().every(t=>t.readyState==='ended')))
  assert.equal(await p.textContent('#videoSize'),'960×720')
  await click('#cancelLabel')
  await p.evaluate(()=>{window.mockCamera=false;document.body.classList.add('dark')})
  await start()
  await click('#zoomIn')
  assert.equal(await p.evaluate(()=>document.querySelector('#cameraPreview').style.transform),'scale(1.5)')
  await shot('camera36-dark')
  const client=await p.context().newCDPSession(p)
  const rect=await p.locator('#cameraView').boundingBox()
  const touch=dx=>[1,-1].map((sign,i)=>({x:Math.round(rect.x+rect.width/2+sign*dx),y:Math.round(rect.y+rect.height/2),id:i+1}))
  for(const [type,touchPoints] of [['touchStart',touch(30)],['touchMove',touch(55)],['touchEnd',[]]])await client.send('Input.dispatchTouchEvent',{type,touchPoints})
  await p.waitForFunction(()=>Number(document.querySelector('#cameraZoom').value)>2)
  for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:800})
    assert(await p.evaluate(()=>['cameraView','snapCode','zoomIn','zoomOut','stopCamera','cameraGallery'].every(id=>{
      const r=document.getElementById(id).getBoundingClientRect()
      return r.width>=40&&r.left>=0&&r.right<=innerWidth+1
    })))
  }
  await click('#stopCamera')
  if(process.env.SAMPLE_CODE){
    await p.setInputFiles('#codeImage',process.env.SAMPLE_CODE)
    await read()
    console.log('Private sample OK')
    await click('#cancelLabel')
    await start()
    const chooser=p.waitForEvent('filechooser')
    await click('#nativeCode')
    const picker=await chooser
    assert.equal(await picker.element().getAttribute('capture'),'environment')
    assert(await p.evaluate(()=>!testStream.active))
    await picker.setFiles(process.env.SAMPLE_CODE)
    await read()
    await click('#labelVerified');await click('#labelForm [type=submit]')
    await click('[data-open-custom]')
    await p.waitForSelector('#planRecipe')
    assert.match(await p.innerText('#nutritionBox'),/В упаковке · 750 мл/)
    await click('#planRecipe')
    assert.equal(await p.inputValue('#planAmount'),'250')
    await click('#planFractions button:nth-child(2)')
    await click('#planSubmit')
    await p.waitForSelector('.plan-recipe',{state:'hidden'})
    assert.deepEqual(await p.evaluate(()=>{
      const day=normalizeMealDay(JSON.parse(JSON.stringify(state.mealPlan[localDateKey()])))
      const r=getRecipeByRef(day.dinner[0])
      const saved=userRecipesFromCloudRows([{recipe_id:myRecipes[0].id,recipe_data:JSON.parse(JSON.stringify(myRecipes[0]))}])[0]
      return [saved.packageSize,saved.labelUnit,saved.weight,r.weight,r.nutrition.kcal]
    }),[750,'ml',250,375,0])
    await p.evaluate(()=>closeModalInstant())
    await start()
    await click('#stopCamera')
  }
  await p.fill('#barcodeInput','4606791018604')
  await click('#lookupCode')
  await p.waitForFunction(()=>document.querySelector('#labelForm').elements.namedItem('kcal').value==='20')
  assert.equal(await p.inputValue('#labelUnit'),'g')
  assert.equal(await p.locator('#codeChoices button').count(),0)
  await click('#cancelLabel')
  assert(await p.evaluate(()=>{
    const confirm=softBarcode.agreement()
    return !confirm('4607093920107',720)&&!confirm('4607093920107',720)&&
      !confirm('4607001850038',840)&&confirm('4607093920107',600)==='4607093920107'
  }))
  if(process.env.SOFT_CODE){
    await p.evaluate(async url=>{
      window.samplePhoto=new Image();samplePhoto.src=url;await samplePhoto.decode()
      navigator.mediaDevices.getUserMedia=async()=>{
        const c=document.createElement('canvas'),ctx=c.getContext('2d')
        c.width=2160;c.height=3840
        const stream=window.bottle=c.captureStream(5)
        const draw=()=>ctx.drawImage(samplePhoto,92,83,1096,1013,0,920,2160,2000)
        draw()
        const timer=setInterval(()=>stream.active?draw():clearInterval(timer),200)
        return stream
      }
    },'data:image/jpeg;base64,'+fs.readFileSync(process.env.SOFT_CODE).toString('base64'))
    await p.setViewportSize({width:390,height:920})
    await start()
    await p.evaluate(()=>{
      const read=softBarcode.readGuide
      softBarcode.readGuide=async(...args)=>{
        window.startedReading=true
        softBarcode.readGuide=read
        return read(...args)
      }
    })
    await p.waitForFunction(()=>window.startedReading)
    await click('#stopCamera')
    assert(await p.evaluate(()=>!bottle.active))
    assert.equal(await p.inputValue('#barcodeInput'),'')
    await click('#cancelLabel')
    for(const mode of ['live','snap']){
      await start()
      if(mode==='snap')await click('#snapCode')
      await p.waitForFunction(()=>document.querySelector('#barcodeInput').value,null,{timeout:20000}).catch(async e=>{
        console.log('scan failed',mode,await msg(),await p.innerText('#focusNote'));throw e
      })
      assert.equal(await p.inputValue('#barcodeInput'),'4607093920107')
      assert.equal(await p.inputValue('[name=title]'),'')
      assert(await p.evaluate(()=>!bottle.active))
      console.log('Soft bottle OK',mode)
      await click('#cancelLabel')
    }
  }
  await start()
  await click('#stopCamera')
  await p.fill('#labelForm [name=title]','Вода питьевая')
  await click('#waterValues')
  assert.equal(await p.inputValue('#labelUnit'),'ml')
  await p.fill('#labelForm [name=weight]','750')
  await click('#labelVerified');await click('#labelForm [type=submit]')
  await click('[data-open-custom]')
  await p.waitForSelector('#planRecipe')
  const water=await p.evaluate(()=>myRecipes[0])
  assert.equal(water.labelUnit,'ml')
  assert.equal(water.weight,750)
  assert.equal(water.nutrition.kcal,0)
  assert.deepEqual(errors,[])
  console.log('OK: tap focus, zoom, shutter, OCR, water and sweetened drinks')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
