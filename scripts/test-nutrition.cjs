// Run with Node, Playwright and Chrome. All accounts and writes are simulated locally.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(5000)
  await p.route('**/*',r=>{
    const url=new URL(r.request().url()),file='.'+(url.pathname==='/'?'/index.html':url.pathname)
    return url.host==='test.local'&&fs.existsSync(file)?r.fulfill({path:file}):r.abort()
  })
  const click=s=>p.locator(s).first().click()
  const start=async()=>{
    await p.goto('https://test.local/')
    await p.waitForSelector('#countryGrid button')
    await p.evaluate(()=>ensureLocalFoodReferences())
  }
  await start()
  const stats=await p.evaluate(async()=>{
    function check(ok,what){if(!ok) throw new Error(what)}
    const close=(a,b)=>Math.abs(a-b)<1e-6
    const calc=(ingredients,extra={})=>reconcileCustomRecipeNutrition({source:'custom',servings:2,ingredients,...extra})
    const bread=calc(['Багет — 100 г','Икра красная — 50 г'],{weight:150})
    check(close(bread.nutrition.kcal,202)&&close(bread.nutrition100.kcal,404/1.5),'weighted calories')
    const label=calc(['Багет — 100 г'],{ingredientNutrition:[{name:'Багет',amount:100,unit:'g',kcal:255,protein:10,fat:2,carbs:49,nutritionAuto:false}]})
    check(label.nutritionTotal.kcal===255,'keep label')
    const missing=calc(['Багет — 100 г','Соевый соус — немного'])
    check(nutritionWarnings(missing).length===1&&missing.nutritionTotal.kcal===272,'no invented sauce amount')
    const noWater=calc(['Рис — 100 г','Вода — по инструкции'])
    check(unknownWaterWeight(noWater)&&!cardNutrition(noWater,noWater.nutrition,2,2).includes('На 100 г'),'unknown water')
    for(const [line,kcal] of [['Рис — 100 г сухого',370],['Рис сухой — 100 г',370],['Сухой рис — 100 г',370],
      ['Рис круглозёрный — 100 г до варки',365],['Рис — 100 г готового',130],['Варёный рис — 100 г',130]]){
      const sample=calc([line])
      check(sample.nutritionTotal?.kcal===kcal&&!nutritionWarnings(sample).length,line)
      check(reconcileCustomRecipeNutrition(JSON.parse(JSON.stringify(sample))).nutritionTotal.kcal===kcal,'reload '+line)
    }
    const dry=calc(['Рис для суши сухой — 100 г'])
    const cooked=calc(['Рис для суши — 100 г после варки'])
    check(dry.nutritionTotal.kcal===358&&cooked.nutritionTotal.kcal<160&&cooked.weight===100,'rice state')
    check(foodNutritionEntry('Сок лайма').kcal===25&&foodNutritionEntry('Рисовая мука').kcal===366,'specific ingredients')
    check(parseIngredientAmount('Груши — 4 шт. по 170–200 г').amount===740,'range per piece')
    let catalog=0,finished=0
    for(const {id} of catalogRecipes()){
      const r=await loadBaseRecipeDetails(id),n=nutritionOf(r)
      check(n.kcal>0&&!r.nutritionEstimated&&!r.unmatchedIngredients?.length,id)
      if(r.finishedNutrition){finished++;continue}
      check(r.ingredientNutrition.length>0,id)
      for(const field of ['kcal','protein','fat','carbs']){
        const sum=r.ingredientNutrition.reduce((t,row)=>t+row[field]*row.weight/100,0)
        check(close(n[field]*r.servings,sum),id+' '+field)
        for(const count of [1,3,7]){
          const planned=mealRecipeNutrition({id,source:'base',servings:count})
          check(close(planned[field],sum*count/r.servings),id+' in planner')
        }
      }
      catalog++
    }
    return {catalog,finished}
  })
  assert.deepEqual(errors,[])
  console.log('OK: nutrition, manual values, quantities, planner',stats)
 }finally{await browser.close()}
})()
