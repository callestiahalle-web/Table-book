// Local fixtures only. Decode real EAN bars and run the actual bundled OCR worker.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const os=require('node:os'),path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true})
  const errors=[],shards=new Set(),mobile=process.env.MOBILE_WEB
  if(mobile)await p.addInitScript(()=>window.Capacitor={isNativePlatform:()=>true})
  let offline=false
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,170))})
  p.setDefaultTimeout(7500)
  await p.route('**/*',r=>{
    const url=new URL(r.request().url()),file=(mobile&&!url.pathname.startsWith('/catalog/')?mobile:'.')+(url.pathname==='/'?'/index.html':url.pathname)
    if(url.pathname.startsWith('/catalog/')){
      if(offline)return r.abort()
      shards.add(url.pathname);if(shards.size%75===0)console.log('download',shards.size)
    }
    const local=url.host==='test.local'||(mobile&&url.host==='www.table-book.ru'&&url.pathname.startsWith('/catalog/'))
    return local&&fs.existsSync(file)?r.fulfill({path:file,headers:{'Access-Control-Allow-Origin':'*'}}):r.abort()
  })
  await p.goto('https://test.local/')
  await p.waitForSelector('#countryGrid button')
  const click=async s=>{
    await p.locator(s).first().click()
    if(await p.isVisible('#scanDisclosure[open]'))await p.click('#allowScan')
  }
  const msg=()=>p.innerText('#codeMessage')
  const photo=async(type)=>{
    const data=await p.evaluate(type=>{
      const c=document.createElement('canvas')
      c.width=960;c.height=460
      const ctx=c.getContext('2d')
      ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black'
      if(type==='label'){
        ctx.font='44px Arial'
        ;['Пищевая ценность на 100 мл','Энергия  420 кДж / 100 ккал','Белки  3,5 г','Жиры  4 г','Углеводы  12,5 г'].forEach((line,i)=>ctx.fillText(line,44,70+i*81))
      }else{
        const digits='4607001850038'
        const left='0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' ')
        const right=left.map(s=>s.replace(/[01]/g,d=>d==='0'?'1':'0'))
        const even=right.map(s=>s.split('').reverse().join(''))
        const bars='101'+[...digits.slice(1,7)].map((d,i)=>('LGLLGG'[i]==='L'?left:even)[d]).join('')+'01010'+[...digits.slice(7)].map(d=>right[d]).join('')+'101'
        ;[...bars].forEach((d,i)=>{if(d==='1')ctx.fillRect(100+8*i,60,8,325)})
      }
      window.testCanvas=c
      return c.toDataURL().split(',')[1]
    },type)
    return {name:type+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}
  }
  await click('#myRecipesCard');await click('#showProducts');await click('#enterBarcode')
  const search=async code=>{
    await p.fill('#barcodeInput',code)
    await click('#lookupCode')
    await p.waitForFunction(()=>!document.querySelector('#codeMessage').innerText.startsWith('Ищу'))
  }
  await search('12345')
  assert((await msg()).includes('контрольную'))
  const chooser=p.waitForEvent('filechooser')
  await click('#barcodeFile')
  await (await chooser).setFiles(await photo('code'))
  await p.waitForFunction(()=>document.querySelector('[name=kcal]').value==='350')
  assert.equal(await msg(),'')
  assert.equal(await p.locator('#labelForm .scan-missing').count(),0)
  assert.equal(await p.inputValue('#barcodeInput'),'4607001850038')
  assert.equal(await p.inputValue('[name=kcal]'),'350')
  await click('#cancelLabel')
  await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{const c=window.testCanvas;const stream=window.testStream=c.captureStream(12);const t=setInterval(()=>{c.getContext("2d").fillRect(0,0,1,1);if(!stream.active)clearInterval(t)},100);return stream}})
  await click('#startBarcode')
  await p.waitForFunction(()=>document.querySelector('[name=kcal]').value==='350').catch(async e=>{console.log(await msg(),await p.evaluate(()=>document.querySelector('video#cameraPreview').readyState));throw e})
  assert(await p.evaluate(()=>window.testStream.getTracks().every(t=>t.readyState==='ended')))
  await click('#cancelLabel');await click('#enterBarcode')
  // High resolution photo succeeds even though the viewfinder is blank.
  await p.evaluate(()=>{
    window.ImageCapture=class {
      async getPhotoCapabilities(){return {imageWidth:{max:4032},imageHeight:{max:3024}}}
      async takePhoto(settings){window.requested=settings;return new Promise(done=>testCanvas.toBlob(done))}
    }
    navigator.mediaDevices.getUserMedia=async constraints=>{
      window.requestedVideo=constraints.video
      const c=document.createElement('canvas'),s=c.captureStream(10)
      const id=setInterval(()=>{if(!s.active)return clearInterval(id);c.getContext('2d').fillRect(0,0,50,50)},50)
      return s
    }
  })
  await click('#startBarcode');await p.waitForSelector('#snapCode:enabled');await click('#snapCode')
  await p.waitForFunction(()=>document.querySelector('[name=kcal]').value==='350')
  assert.deepEqual(await p.evaluate(()=>requested),{imageWidth:4032,imageHeight:3024})
  assert.equal(await p.evaluate(()=>requestedVideo.width.ideal),3840)
  assert.equal(await p.inputValue('[name=packageSize]'),'450')
  await click('#cancelLabel');await click('#enterBarcode')
  await search('4810268027345')
  assert.equal(await p.inputValue('[name=packageSize]'),'')
  assert.equal(await p.locator('#labelForm fieldset .scan-missing').count(),4)
  assert.equal(await p.locator('#labelForm [name=packageSize].scan-missing:optional').count(),1)
  // This record contains numbers without a measurement basis. Keep the warning.
  assert.match(await msg(),/не подставлены/)
  assert.doesNotMatch(await msg(),/Food Facts|Tvorog|Savushkin/)
  assert.equal(await p.inputValue('[name=kcal]'),'')
  await p.setInputFiles('#labelImage',await photo('label'))
  await p.waitForFunction(()=>document.querySelector('#photoText').textContent||document.querySelector('#ocrMessage').textContent.includes('не прочитано'),null,{timeout:45000})
  console.log(await p.textContent('#photoText'),await p.innerText('#ocrMessage'))
  assert.equal(await p.inputValue('#photoBasis'),'ml')
  if(process.env.SCREEN)await p.locator('#labelForm').screenshot({path:process.env.SCREEN})
  await click('#applyLabel')
  assert.equal(await p.inputValue('[name=protein]'),'3.5')
  assert.equal(await p.locator('#labelForm fieldset .scan-missing').count(),0)
  assert.equal(await p.isVisible('#fillMissing'),false)
  await p.fill('#labelForm [name=title]','Контрольное название')
  await p.fill('#labelForm [name=weight]','250')
  await click('#labelForm [type=submit]')
  assert(await p.isVisible('#labelForm'))
  await click('#labelVerified');await click('#labelForm [type=submit]')
  let saved=await p.evaluate(()=>myRecipes[0])
  assert.equal(saved.barcode,'4810268027345')
  assert.equal(saved.nutrition.kcal,250)
  assert.equal(saved.labelUnit,'ml')
  const row=await p.evaluate(()=>shoppingIngredientRows(myRecipes[0],2)[0])
  assert.equal(row.amount,500);assert.equal(row.unit,'milliliter')
  assert.equal(await p.evaluate(()=>userRecipesFromCloudRows([{recipe_id:myRecipes[0].id,recipe_data:JSON.parse(JSON.stringify(myRecipes[0]))}])[0].barcode),saved.barcode)
  assert.equal(saved.nutrition.carbs,31.25)
  await click('[data-open-custom]')
  assert((await p.innerText('#nutritionBox')).includes('На 100 мл'))
  await p.keyboard.press('Escape')
  await click('#enterBarcode');offline=true
  await search('4810268027345')
  assert((await msg()).includes('Уже есть'))
  await click('#codeChoices button:last-child')
  await p.fill('#labelForm [name=protein]','4')
  await click('#labelVerified');await click('#labelForm [type=submit]')
  assert.deepEqual(await p.evaluate(()=>myRecipes.map(r=>r.nutrition100.protein)),[4,3.5])
  await click('#enterBarcode');await search('4607001850038')
  assert.equal(await p.inputValue('[name=kcal]'),'350')
  await click('#cancelLabel');await click('#enterBarcode');offline=false
  await search('4627122840541')
  assert((await msg()).includes('Расхождение'))
  for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:820})
    const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('#scanTools,#labelForm,#labelForm button,#labelForm fieldset,#labelForm input,#labelForm label')).filter(e=>e.offsetWidth&&(e.tagName!=='INPUT'&&e.scrollWidth>e.clientWidth+3||e.getBoundingClientRect().right>innerWidth+1)).map(e=>[e.id,e.tagName,e.innerText.slice(0,24),e.clientWidth,e.scrollWidth]))
    assert.deepEqual(bad,[],JSON.stringify([width,bad]))
  }
  const parse=t=>p.evaluate(t=>productScan.parseLabel(t),t)
  assert.deepEqual((await parse('100 г\nБелок 0 г\nЖир 0,1 г\nУглеводы 5 г\n84 кДж')).values,[20.08,0,0.1,5])
  assert.deepEqual((await parse('100 g\nCalories 140\nProtein 5 g\nTotal fat 8 g\nCarbohydrates 12 g')).values,[140,5,8,12])
  if(process.env.FULL_DB){
    await click('#scanTools summary');await click('#downloadCodes')
    await p.waitForFunction(()=>document.querySelector('#downloadStatus').innerText.includes('Вся база сохранена')||document.querySelector('#downloadStatus').innerText.includes('свободное место'),null,{timeout:180000})
    console.log('DB',shards.size,await p.innerText('#downloadStatus'))
    assert((await p.innerText('#downloadStatus')).includes('Вся база сохранена'))
    assert.equal(shards.size,286)
    offline=true
    await click('#cancelLabel');await click('#enterBarcode');await search('8801043014809')
    assert((await p.inputValue('#labelForm [name=title]')).includes('Nongshim'))
    await click('#cancelLabel');await click('#enterBarcode');await search('0000100000160')
    assert((await p.inputValue('#labelForm [name=title]')).includes('Ingomar'))
    console.log('Complete offline catalog passed')
  }
  assert.deepEqual(errors,[])
  console.log('OK: EAN-13, camera stream, label OCR, lookup, review, personal versions, offline, units & widths',shards.size)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

