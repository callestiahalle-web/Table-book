// Run from the project root using Node, Playwright and Chrome.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const page=await browser.newPage({viewport:{width:1366,height:850},hasTouch:true,isMobile:true})
page.on('pageerror',e=>{console.error(e.message);process.exitCode=1})
await page.route('**/*',route=>{
const url=new URL(route.request().url()),file='.'+(url.pathname==='/'?'/index.html':url.pathname)
if(url.host!=='test.local'||!fs.existsSync(file))return route.abort()
return route.fulfill({path:file})
})
await page.goto('http://test.local/')
await page.waitForSelector('#countryGrid [data-country]')
await page.evaluate(()=>document.fonts.ready)
page.setDefaultTimeout(5000)
await page.click('#homeMealCalendarCard')
const open=async()=>{
  await page.locator('[data-add-meal="lunch"]').first().click()
  await page.waitForSelector('#mealPickerGrid .meal-type-card')
  await page.evaluate(()=>document.fonts.ready)
}
const grid=page.locator('#mealPickerGrid')
for(const withFruit of [false,true]){
  // Simulate an odd final row in memory, without connecting to an account.
  if(withFruit)await page.evaluate(()=>{
    myRecipes=[{id:'fruit-test',title:'Пример',category:'Фрукты'}]
  })
  await open()
  assert.equal(await grid.locator('.meal-type-card').count(),withFruit?13:12)
  for(const dark of [false,true]){
    await page.evaluate(on=>document.body.classList.toggle('dark',on),dark)
    for(const [width,height] of [[320,568],[360,740],[388,853],[390,844],[412,915],[540,720],[760,350],[768,1024],[1366,768]]){
      await page.setViewportSize({width,height})
      const errors=await grid.evaluate(g=>{
        const errors=[],rect=e=>e.getBoundingClientRect()
        const frame=rect(g),cards=[...g.children]
        const search=document.querySelector('#mealPickerSearch')
        const top=rect(search).top
        if(g.scrollWidth>g.clientWidth||frame.height<80||frame.bottom>innerHeight)errors.push('list bounds')
        for(const [i,card] of cards.entries()){
          const b=rect(card)
          let y=b.top
          for(const el of card.children){
            const r=rect(el)
            if(r.top<b.top||r.bottom>b.bottom-3||r.left<b.left||r.right>b.right||el.scrollWidth>el.clientWidth+1)
              errors.push([i,el.className||el.textContent,'overflow'])
            if(innerWidth<=760&&r.top<y-.5)errors.push([i,'overlap'])
            y=r.bottom
          }
          if(i>=2&&b.top<rect(cards[i-2]).bottom)errors.push([i,'row overlap'])
        }
        g.scrollTop=g.scrollHeight
        const last=rect(cards.at(-1))
        if(last.bottom>frame.bottom+1||Math.abs(top-rect(search).top)>1)errors.push('scroll')
        if(cards.length%2&&Math.abs(last.left+last.right-frame.left-frame.right)>2)errors.push('last row')
        g.scrollTop=0
        return errors
      })
      assert.deepEqual(errors,[],JSON.stringify({width,height,dark,withFruit,errors}))
    }
  }
  await page.setViewportSize({width:390,height:844})
  await grid.locator('[data-pick-category="Соусы"]').tap()
  await grid.locator('[data-pick-country]').first().tap()
  await grid.locator('[data-pick-slot]').first().waitFor()
  await page.click('#mealPickerBack')
  await page.click('#mealPickerBack')
  await grid.locator('[data-pick-my-recipes]').waitFor()
  await page.fill('#mealPickerSearch','курица')
  await grid.locator('[data-pick-slot]').first().waitFor()
  await page.click('#closeMealPicker')
}
console.log('Meal picker OK: 12/13 categories, two themes, nine viewports, last row, navigation and search')
}finally{await browser.close()}})()
