// Run with Node, Playwright and Chrome. All requests stay inside the local fixture.
const {chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,isMobile:true})
page.on('pageerror',e=>{console.error(e.message);process.exitCode=1})
await page.route('**/*',route=>{
const url=new URL(route.request().url()),file='.'+(url.pathname==='/'?'/index.html':url.pathname)
if(url.host!=='test.local'||!fs.existsSync(file))return route.abort()
return route.fulfill({path:file})
})
await page.goto('http://test.local/')
await page.waitForSelector('#countryGrid [data-country]')
await page.addScriptTag({url:'/scripts/fixtures/weekly-menu-2026-08.js'})
const result=await page.evaluate(async()=>{
  const check=(test,msg)=>{if(!test) throw new Error(msg)}
  const fixture=window.TABLE_BOOK_WEEKLY_MENU_20260819
  await ensureLocalFoodReferences()
  const ref=(id,servings=1)=>({source:'custom',id,servings})
  const base=(id,ingredients,opts={})=>({id,title:id,source:'custom',servings:1,ingredients,nutrition:{kcal:100},...opts})
  const date='2026-12-28',start=startOfMealWeek(date)
  const basket=()=>document.querySelector('#shoppingList')
  const txt=()=>basket().dataset.copyText
  myRecipes=[...fixture.recipes,
    base('one',['молоко — 0,5 л','сливки 33% — 80 мл','яйца — 2 шт.','сахарная пудра — 1½ ч. л.','укроп — ⅓ пучка','кукуруза — 1/2 банки','соль — по вкусу'],{servings:2,ingredientNutrition:[{name:'молоко',amount:500,unit:'milliliter',weight:515}]}),
    base('two',['молоко — 250 мл','яйцо — 1 шт.','сахар — 0,1 кг','сахарная пудра — ½ ч. л.','сливки 10% — 50 мл','укроп — 2/3 пучка','кукуруза — 1/2 банки']),
    base('skipped',['яблоко — 300 г','персик — 50 г'],{skipShoppingLines:['яблоко — 300 г'],ingredientNutrition:[{name:'яблоко',weight:300}]})]
  const day={breakfast:[ref('one',2)],lunch:[ref('skipped')]}
  const plan={[date]:day,'2027-01-03':{dinner:[ref('two')]},'2027-01-04':{breakfast:[ref('two',2)]}}
  state.mealPlan=normalizeMealPlan(plan);mealPlanCleanedOnce=true
  openMealCalendar(date)
  await renderShoppingList()
  const contents=txt()
  for(const s of ['750 мл','сливки 33% — 80 мл','сливки 10% — 50 мл','3 шт.','сахарная пудра — 2 ч. л.','сахар — 100 г','1 пуч.','1 бан.','по вкусу','персик']) check(contents.includes(s),s+' '+contents)
  check(!contents.includes('яблоко'),'skipShoppingLines')
  const bought=()=>[...basket().querySelectorAll('label')].find(el=>el.innerText.includes('750 мл'))?.querySelector('input')
  bought().click()
  openMealDay('2027-01-03',{scroll:false});await renderShoppingList()
  check(bought().checked,'lost checks switching day')
  setShoppingWeek(1);check(!txt()&&document.querySelector('#copyShoppingList').disabled,'stale copy')
  await renderShoppingList();check(txt().includes('500 мл')&&!txt().includes('750 мл'),'next week')
  setShoppingWeek(-1);await renderShoppingList();check(bought().checked,'lost checks switching week')
  setMealDishServings('dinner',0,2)
  openMealDay('2027-01-03',{scroll:false})
  check(mealDraft.dinner[0].servings===2&&mealDayCalories(mealDraft)===100,'batch size changed personal intake')
  saveMealDay();await renderShoppingList();check(txt().includes('1000 мл')&&!basket().querySelector('input:checked'),'quantity changed')
  clearMealDay();saveMealDay();await renderShoppingList()
  check(!state.mealPlan['2027-01-03']&&txt().includes('500 мл'),'delete')
  const batch=fixture.mealPlan['2026-08-24'].dinner[0],leftover=fixture.mealPlan['2026-08-25'].lunch[0]
  const week={'2026-08-24':{dinner:[batch]},'2026-08-25':{lunch:[leftover]}}
  const list=()=>aggregateWeekShopping(week,startOfMealWeek('2026-08-24')).map(i=>[i.name,shoppingQuantityText(i)])
  const first=list();delete week['2026-08-25'];check(first.length>0&&JSON.stringify(first)===JSON.stringify(list()),'batch counted twice')
  const temp=base('temp',['Яблоко — 10 г'])
  check(shoppingIngredientRows(temp)[0].amount===10,'initial amount')
  temp.ingredients[0]='Яблоко — 30 г'
  check(shoppingIngredientRows(temp)[0].amount===30,'stale cache')
  state.mealPlan={[date]:{dinner:[ref('deleted')]}}
  await renderShoppingList();check(document.querySelector('#shoppingSummary').innerText.includes('неполный'),'missing item silent')
  const products=shoppingIngredientRows(base('qualifiers',['рис — 40 г сухого','рис (готовый) — 40 г','сливки 20–33% — 80 мл','листЫ лазаньи — 3 шт.','спагетти — 100 г']))
  check(products[0].name!==products[1].name&&products[2].name==='сливки 20-33%'&&products[2].amount===80,'product qualifiers')
  check(products[3].name!==products[4].name,'pasta types merged')
  const ids=new Set()
  for(let i=0;i<recipes.length;i+=35){
    const sample={}
    for(let d=0;d<7;d++){
      const slots={}
      MEAL_SLOTS.forEach(([slot],n)=>{
        const recipe=recipes[i+d*5+n]
        if(recipe){
          slots[slot]=[{id:recipe.id,source:'base',servings:2}]
          ids.add(recipe.id)
        }
      })
      sample[localDateKey(addCalendarDays(start,d))]=slots
    }
    await ensureWeekRecipeDetails(sample,start)
    const missing=new Set()
    const rows=aggregateWeekShopping(sample,start,missing)
    check(!missing.size&&rows.length>0,'catalog recipes missing: '+[...missing].join(', '))
    check(rows.every(row=>row.name&&!/NaN|undefined|^0 |null/.test(shoppingQuantityText(row))),'invalid quantity')
  }
  return ids.size
})
console.log('OK: weekly cart, portions, units, dates, leftovers and '+result+' catalog recipes')
await page.evaluate(async()=>{
  const check=(test,msg)=>{if(!test) throw new Error(msg)}
  const date='2026-12-28',month='2026-12',next='2026-12-29'
  const day=servings=>normalizeMealDay({lunch:[{id:'one',source:'custom',servings}]})
  const pending=[],writes=[]
  const wait=()=>new Promise(resolve=>pending.push(resolve))
  cloudUser={id:'offline-test'}
  cloud.from=()=>({
    select(){return this},eq(){return this},gte(){return this},lt(){return this},
    order:wait
  })
  const firstVersion='2026-12-28T15:00:00.000123+00:00',lastVersion='2026-12-28T15:00:00.000124+00:00'
  cloud.rpc=(name,row)=>{
    check(name==='save_meal_day'&&row.p_date===date&&row.p_account===cloudUser.id,'wrong meal RPC')
    check(row.p_expected_updated_at===(writes.length?firstVersion:null),'wrong base version')
    writes.push(row.p_day.lunch[0].servings)
    return wait()
  }
  state.mealPlan={[date]:day(2)}
  state.mealDirtyDays=[date,next]
  mealMonthCache.clear()
  const load=loadMealMonth(month)
  const old=saveCloudMealDay(date);await Promise.resolve()
  state.mealPlan[date]=day(3)
  const latest=saveCloudMealDay(date)
  check(writes.join()==='2','concurrent writes for one day')
  pending[1]({data:{status:'saved',meal_day:day(2),updated_at:firstVersion}});await old
  check(state.mealDirtyDays.includes(date),'early acknowledgement')
  await Promise.resolve()
  check(writes.join()==='2,3','write order')
  pending[2]({data:{status:'saved',meal_day:day(3),updated_at:lastVersion}});await latest
  check(!state.mealDirtyDays.includes(date),'missing acknowledgement')
  pending[0]({data:[{meal_date:date,meal_day:day(1)},{meal_date:next,meal_day:day(2)}]})
  await load
  check(mealVersions.get(date)===lastVersion,'stale read overwrote version')
  check(state.mealPlan[date].lunch[0].servings===3&&!state.mealPlan[next],'stale read overwrote menu')
  const failed=loadMealMonth(month,{force:true})
  pending[3]({error:new Error('offline')});check(!await failed,'failure not reported')
  const retry=loadMealMonth(month)
  check(pending.length===5,'failed load stuck in cache')
  clearInMemoryPersonalData()
  pending[4]({data:[{meal_date:date,meal_day:day(2)}]})
  await retry
  check(!Object.keys(state.mealPlan).length,'stale read after logout')
})
console.log('OK: meal plan writes, retry, logout, stale reads')
}finally{await browser.close()}})()
