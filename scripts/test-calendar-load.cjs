// Synthetic meal plan. No account or network. Timings are diagnostic, not CI thresholds.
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
await page.setViewportSize({width:390,height:844})
await page.click('#themeBtn')
const cd=await page.context().newCDPSession(page)
await cd.send('Emulation.setCPUThrottlingRate',{rate:4})
await page.evaluate(async()=>{
 await ensureLocalFoodReferences()
 myRecipes=Array.from({length:80},(_,i)=>({id:'m'+i,title:'Блюдо с рисом и курицей '+i,category:'Горячие блюда',source:'custom',servings:2,ingredients:['рис — 80 г','курица — 200 г','молоко — 70 мл','яблоки — 100 г','лук — 15 г','соль — 3 г','специя '+String.fromCharCode(1072+i%26,1072+Math.floor(i/26))+' — 1 г','овощ '+String.fromCharCode(1072+i%26,1072+Math.floor(i/26))+' — 30 г'],nutrition:{kcal:340+i,protein:24,carbs:17,fat:18}}))
 const plan={}
 for(let d=0;d<92;d++)plan[localDateKey(new Date(2026,10,1+d))]=Object.fromEntries(MEAL_SLOTS.map(([s],i)=>[s,Array.from({length:3},(_,j)=>({id:'m'+((d*15+3*i+j)%80),source:'custom',servings:1}))]))
 state.mealPlan=normalizeMealPlan(plan);mealPlanCleanedOnce=true
 window.long=[];new PerformanceObserver(l=>long.push(...l.getEntries().map(e=>Math.round(e.duration)))).observe({type:'longtask'})
 window.begin=()=>{window.gaps=[];const id=window.running=Symbol();let t0=performance.now();requestAnimationFrame(function f(t){if(running!==id)return;gaps.push(Math.round(t-t0));t0=t;requestAnimationFrame(f)})}
 window.finish=()=>{running=false;return {long:long.splice(0),frameCount:gaps.length,slow:gaps.filter(i=>i>32).length,worst:Math.max(...gaps)}}
 calendarWeek=false // Exercise the expanded month under load.
 openMealCalendar('2026-12-14')
})
await page.waitForSelector('#shoppingList .shopping-item')
await page.waitForFunction(()=>!document.querySelector('#shoppingList').hasAttribute('aria-busy'))
await page.waitForTimeout(900)
assert.equal(await page.locator('.meal-dish-row').count(),15)
assert.equal(await page.locator('.shopping-item').count(),166)
await page.evaluate(()=>{
  window.savedGrid=document.querySelector('#mealCalendarGrid').children[15]
  window.savedPortions=document.querySelector('[data-meal-servings]')
  window.basketSequence=shoppingRenderSequence
})
console.log('load',await page.evaluate(()=>[long.splice(0),document.querySelectorAll('.shopping-item').length,document.querySelectorAll('.meal-dish-row').length,document.documentElement.scrollHeight]))
await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
await page.waitForTimeout(200)


await page.evaluate(()=>begin())
for(let i=0;i<11;i++)await cd.send('Input.synthesizeScrollGesture',{x:181,y:591,yDistance:-530,preventFling:true,speed:1600,gestureSourceType:'mouse'})
console.log('scroll',await page.evaluate(()=>[scrollY,finish()]))
await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});begin()})
console.log('day timings',await page.evaluate(async()=>{
 let times=[]
 for(let i=0;i<5;i++){
 await new Promise(requestAnimationFrame)
 const t=performance.now();openMealDay('2026-12-'+(15+i),{scroll:false,fromCalendar:true})
 const js=performance.now()-t
 await new Promise(r=>setTimeout(r,0))
 document.body.offsetHeight
 times.push([Math.round(js),Math.round(performance.now()-t)])
 }
 return times
}))
console.log('day frames',await page.evaluate(()=>finish()))

await page.evaluate(()=>{
 const check=(test,msg)=>{if(!test)throw Error(msg)}
 check(document.querySelector('[data-meal-servings]')===savedPortions,'replaced serving controls')
 check(shoppingRenderSequence===basketSequence,'rebuilt the same saved week')
 check(document.querySelector('.meal-day.selected').dataset.mealDate===mealDraftDate,'selected date')
 check(document.querySelector('[data-open-meal]').dataset.openMeal==='custom:'+mealDraft.breakfast[0].id,'recipe binding')
 check(document.querySelector('[data-open-meal]').textContent.includes(getRecipeByRef(mealDraft.breakfast[0]).title),'recipe title')
})
console.log('monthly',await page.evaluate(async()=>{
 const heights=[];const grid=document.querySelector('#mealCalendarGrid')
 const frames=()=>new Promise(requestAnimationFrame)
 begin()
 const sizes=[]
 for(let i=0;i<8;i++){
 setMealMonthOffset(i%2?-1:1)
 await frames();sizes.push([grid.children.length,grid.getBoundingClientRect().height,document.body.offsetHeight])
 await frames();await frames()
 }
 const metrics=finish()
 for(let i=0;i<4;i++){
 window.scrollTo({top:i%2?0:3400,behavior:'instant'})
 await new Promise(r=>setTimeout(r,200))
 heights.push([scrollY,document.body.scrollHeight])
 }
 return {sizes,metrics,heights}
}))

assert(await page.evaluate(()=>savedGrid===document.querySelector('#mealCalendarGrid').children[15]))
const swipe=async(dx,dy)=>{
 const rect=await page.locator('#mealCalendarGrid').boundingBox()
 const startX=rect.x+rect.width*(dx>0 ? .25 : .75),startY=Math.min(rect.y+rect.height*.5,635)
 for(let i=0;i<=10;i++)await cd.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':i===10?'touchEnd':'touchMove',touchPoints:i===10?[]:[{x:Math.round(startX+i*dx/9),y:Math.round(startY+i*dy/9)}]})
 await page.waitForTimeout(330)
 console.log(await page.evaluate(()=>[state.mealMonth,state.selectedMealDate,scrollY,document.querySelector('#mealCalendarGrid .selected')?.dataset.mealDate]))
}

await swipe(-140,2)
assert.equal(await page.evaluate(()=>state.mealMonth),'2027-01')
await swipe(140,-2)
assert.equal(await page.evaluate(()=>state.mealMonth),'2026-12')
await swipe(-3,-155)
assert(await page.evaluate(()=>scrollY>45&&state.mealMonth==='2026-12'))
await page.evaluate(async()=>{
 const basket=document.querySelector('#shoppingList')
 const initial=basket.dataset.copyText
 const select=document.querySelector('[data-meal-servings]')
 select.value='3'
 select.dispatchEvent(new Event('change'))
 if(mealDraft.breakfast[0].servings!==3||select!==document.querySelector('[data-meal-servings]'))throw Error('portions')
 saveMealDay()
 await renderShoppingList()
 if(initial===basket.dataset.copyText)throw Error('stale quantities')
 const expected=mealDraft.breakfast[1].id
 document.querySelector('[data-remove-meal]').click()
 if(document.querySelector('[data-open-meal]').dataset.openMeal!=='custom:'+expected)throw Error('stale meal row')
 const old=renderShoppingList()
 setShoppingWeek(1)
 await Promise.all([old,renderShoppingList()])
 if(basket.dataset.week!=='2026-12-21'||basket.hasAttribute('aria-busy'))throw Error('stale week')
})
console.log('Calendar stress checks OK')
}finally{await browser.close()}})()
