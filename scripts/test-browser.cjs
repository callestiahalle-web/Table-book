// Run from the project root using Node with Playwright and Chrome installed.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
for(const [width,type] of [[1440,'mouse'],[390,'touch'],[768,'pen'],[320,'touch'],[1920,'pen']]){
const page=await browser.newPage({viewport:{width,height:960},hasTouch:type!=='mouse',isMobile:type==='touch',deviceScaleFactor:width===390?3:1})
const winterRequests=[]
page.on('pageerror',e=>{console.error(e.message);process.exitCode=1})
await page.route('**/*',route=>{
const url=new URL(route.request().url()),file='.'+(url.pathname==='/'?'/index.html':url.pathname)
if(url.host!=='test.local'||!fs.existsSync(file))return route.abort()
if(file.startsWith('./assets/winter/'))winterRequests.push(file)
return route.fulfill({path:file})
})
await page.goto('http://test.local/')
page.setDefaultTimeout(5000)
assert.equal(await page.locator('#countryGrid .dish-painting').count(),7)
await page.evaluate(()=>document.fonts.ready)
assert(await page.evaluate(()=>document.fonts.check('400 24px Lora','Что мы сегодня')&&
  document.fonts.check('italic 400 24px Lora','приготовим?')&&
  getComputedStyle(document.querySelector('#bookHeading')).fontFamily.includes('Lora')))
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
const readArt=()=>page.locator('#home img').evaluateAll(async images=>{
  await Promise.all(images.map(img=>img.decode()))
  return images.map(img=>img.currentSrc)
})
const art=await readArt()
const logo=page.locator('#homeBrand .brand-watercolor')
const mark=await logo.evaluate(async img=>{
  await img.decode()
  const box=img.getBoundingClientRect(),bar=img.closest('header').getBoundingClientRect()
  return {src:img.currentSrc,inside:box.top>=bar.top&&box.bottom<=bar.bottom&&box.width>30}
})
assert(mark.inside&&mark.src.endsWith('/brand-book.webp'))
if(width===390){
  const bytes=winterRequests.reduce((total,file)=>total+fs.statSync(file).size,0)
  assert(bytes<230000,'Cold mobile artwork exceeds budget: '+bytes)
  assert(art.every(url=>url.endsWith('.avif')))
  assert(!winterRequests.some(file=>file.endsWith('.webp')&&!file.endsWith('/brand-book.webp')),'Unused fallback artwork fetched')
  assert.equal(winterRequests.length,new Set(winterRequests).size,'Duplicate artwork request')
}
assert.equal(new Set(art).size,8)
assert(art.every(url=>url.includes('/assets/winter/')&&!url.includes('/nightbook')))
assert(art.some(url=>url.includes('/winter/book')))
assert.equal(winterRequests.filter(url=>url.includes('/winter/fir-640')).length,1)
const requestCount=winterRequests.length
await page.click('#themeBtn')
assert.deepEqual(await readArt(),art)
assert.equal(await logo.evaluate(img=>img.currentSrc),mark.src)
assert.equal(winterRequests.length,requestCount,'Switching themes fetched new artwork')
if(width===390){
  const requests=[]
  const track=req=>{if(req.url().includes('/winter/'))requests.push(req.url())}
  page.on('request',track)
  await page.reload()
  assert(await page.evaluate(()=>document.body.classList.contains('dark')))
  assert.deepEqual(await readArt(),art)
  page.off('request',track)
  assert(requests.every(url=>!url.includes('/winter/nightbook'))&&requests.some(url=>url.includes('/winter/book-')))
}
await page.click('#themeBtn')
assert.deepEqual(await readArt(),art)
assert.equal(await page.isVisible('#navShopping'),width<=960)
await page.click('#topLoginBtn')
await page.click('#topRegisterBtn')
assert(await page.isVisible('#topCloudNickname'))
await page.click('#topRegisterBtn')
assert(await page.isVisible('#topPanelSignIn'))
await page.click('#topAuthClose')
const checkGarland=async selector=>{
  const element=page.locator(selector)
  await element.waitFor({state:'visible'})
  assert(await element.evaluate(el=>{
    const left=getComputedStyle(el,'::before'),right=getComputedStyle(el,'::after')
    return left.backgroundImage.includes('fir-640.')&&left.backgroundImage===right.backgroundImage&&
      left.width===right.width&&left.left===right.right&&left.top===right.top&&
      new DOMMatrix(right.transform).a===-1&&left.pointerEvents==='none'&&right.pointerEvents==='none'
  }),selector+' should have mirrored garlands at '+width)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
}
await checkGarland('.book-spread')
for(const [id,view] of [['myRecipesCard','myview'],['homeMealCalendarCard','mealview'],['likedRecipesCard','likedview'],['encyclopediaCard','encyclopediaview']]){
  if(width<=960&&['likedview','encyclopediaview'].includes(view))await page.click('#navMore')
  await page.click('#'+id)
  await checkGarland('#'+view+' .custom-head')
  assert(await page.locator('#'+view+' .back-btn').evaluate(btn=>{
    const b=btn.getBoundingClientRect(),p=btn.closest('.custom-head').getBoundingClientRect()
    return Math.abs(b.left+b.right-p.left-p.right)<=2&&b.height>=44
  }),view+' back alignment at '+width)
  if(view==='mealview')await checkGarland('#shoppingPanel')
}
await page.click('#homeBrand')
if(width===390){
  await page.click('#navMore')
  await page.click('#likedRecipesCard')
  assert(await page.isVisible('#likedview'))
  await page.click('#navShopping')
  await page.locator('#shoppingPanel').waitFor()
  await page.waitForFunction(()=>document.querySelector('#navShopping').hasAttribute('aria-current'))
  await page.click('#homeMealCalendarCard')
  assert(await page.isVisible('#mealDayPanel'))
  await page.click('#myRecipesCard')
  assert(await page.isVisible('#myLibrary'))
  await page.click('#navHome')
  await page.click('#cuisineNext')
  await page.waitForFunction(()=>document.querySelector('#countryGrid').scrollLeft>100)
  await page.click('#cuisinePrev')
  await page.waitForFunction(()=>document.querySelector('#countryGrid').scrollLeft<1)
}
const g=page.locator('#countryGrid')
await g.scrollIntoViewIfNeeded()
const coord=await g.boundingBox(),x=Math.round(coord.x+coord.width*.6),y=Math.round(coord.y+coord.height/2)
const state=()=>g.evaluate(g=>[Math.round(g.scrollLeft),g.querySelector('.is-active')?.dataset.country,g.clientWidth,g.scrollWidth,g.offsetParent?.id])
const cd=await page.context().newCDPSession(page)
const drag=async(dir,travel=Math.min(190,width*.38))=>{
 for(let i=0;i<=12;i++){
 let xx=Math.round(x-dir*(travel*i/12))
 if(type==='touch')await cd.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':i===12?'touchEnd':'touchMove',touchPoints:i===12?[]:[{x:xx,y}]})
 else await cd.send('Input.dispatchMouseEvent',{type:i===0?'mousePressed':i===12?'mouseReleased':'mouseMoved',x:xx,y,button:'left',buttons:i===12?0:1,clickCount:i===0||i===12?1:0,pointerType:type})
 }
 await page.waitForTimeout(500)
}
let before=await state()
await drag(1);let after=await state()
await drag(-1);let back=await state()
console.log(width,type,before,after,back)
if(!(after[0]>before[0]+50&&after[1]!==before[1]&&back[0]<=2&&await g.isVisible()))process.exitCode=1
if(type==='touch'){
  await drag(1,24)
  assert.equal((await state())[1],'Китай','short phone swipe')
  await drag(-1,24)
  assert((await state())[0]<=2,'short reverse swipe')
  await drag(1,12)
  assert((await state())[0]<=2&&await g.isVisible(),'minor drag must settle without navigating')
}
if(width===1440){
let extraSearchRequest=false
page.on('request',req=>{if(req.url().includes('recipe-search-index.json')) extraSearchRequest=true})
await page.fill('#pantryInput','лосось')
let t=Date.now();await page.click('#pantryAdd');await page.locator('#pantryResults [data-open]').first().waitFor({timeout:4000})
console.log('search ms',Date.now()-t,'results',await page.locator('#pantryResults [data-open]').count())
assert.equal(extraSearchRequest,false)
assert.equal(await page.locator('#pantryResults [data-open]').count(),6)
const results=await page.evaluate(()=>{
const check=l=>reconcileCustomRecipeNutrition({ingredients:l,weightEstimated:true,servings:2})
const ingredients=['молоко — 100 мл','куриное яйцо — 1 шт.'];
const first=check(ingredients);
const second=reconcileCustomRecipeNutrition(JSON.parse(JSON.stringify(first)));
const label=reconcileCustomRecipeNutrition({ingredients:['молоко — 100 мл'],weight:102,servings:2,ingredientNutrition:[{name:'молоко',amount:100,unit:'milliliter',nutritionAuto:false,kcal:70,protein:3.1,fat:4,carbs:5}]});
return {first,second,label,packageGrams:parseIngredientAmount('сыр — 1 упаковка 180 г').amount,jarGrams:parseIngredientAmount('фасоль — 2 банки по 250 г').amount,rice:[check(['рис белый варёный — 100 г']).weight,check(['рис белый сухой — 100 г']).weight],cream:check(['сливки 10% — 100 мл']).nutritionTotal,scaled:scaledIngredientText('булочка — 3 шт. по 60 г',2)}
})
assert.equal(results.packageGrams,180)
assert.equal(results.jarGrams,500)
assert.equal(results.first.ingredientWeight,153)
assert.deepEqual(results.first.nutritionTotal,results.second.nutritionTotal)
assert.equal(results.label.weight,102)
assert(Math.abs(results.label.nutritionTotal.kcal-72.1)<1e-9)
assert(Math.abs(results.label.nutrition.kcal-36.05)<1e-9)
assert.deepEqual(results.rice,[100,300])
assert.equal(results.cream.kcal,118)
assert.equal(results.scaled,'булочка — 6 шт. по 60 г')
}
await g.locator('.country-card').first().click({timeout:3000})
assert(await page.locator('#country').isVisible())
await checkGarland('#countryHead')
await page.click('#themeBtn')
assert(await page.locator('#cuisineArt img').evaluate(async img=>{
  await img.decode()
  return img.currentSrc.includes('/winter/')&&getComputedStyle(img).filter.includes('brightness')
}))
await page.locator('#country [data-open]').first().click()
await checkGarland('#dialogHead .dialog-title')
await page.click('#closeModal')
await page.close()
}
}finally{await browser.close()}
})()
