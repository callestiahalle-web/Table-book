// Synthetic data only. No account or network access.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(4500)
  await p.route('**/*',r=>{
    const url=new URL(r.request().url()),file='.'+(url.pathname==='/'?'/index.html':url.pathname)
    return url.host==='test.local'&&fs.existsSync(file)?r.fulfill({path:file}):r.abort()
  })
  await p.goto('https://test.local/')
  await p.waitForSelector('#countryGrid button')
  await p.evaluate(()=>{
    myRecipes=[{id:'fruit',title:'Пример продукта',category:'Фрукты',source:'custom',servings:1,ingredients:['Пример — 60 г'],steps:['Шаг'],nutrition:{kcal:24,protein:1,carbs:5,fat:0}}]
  })
  const click=s=>p.locator(s).first().click()
  const meal=()=>p.evaluate(()=>mealRecipeNutrition({id:'fruit',source:'custom',servings:2}))
  const initial=await meal()
  assert.equal(initial.kcal,48)
  await click('#myRecipesCard')
  await click('[data-my-cat="Фрукты"]')
  await click('[data-move-custom]')
  assert.equal(await p.textContent('#myMetaCount'),'0 рецептов')
  assert.deepEqual(await meal(),initial)
  await click('#showProducts')
  assert.equal(await p.textContent('#myMetaCount'),'1 продукт')
  await click('[data-move-custom]')
  await click('#showRecipes')
  await click('[data-move-custom]')
  await click('#showProducts')
  await click('#createMyRecipe')
  for(const [name,value] of Object.entries({title:'Контрольный образец',weight:50,kcal:150,protein:5,fat:10,carbs:10}))
    await p.fill('#labelForm [name='+name+']',String(value))
  await click('#labelForm [type=submit]')
  assert.equal(await p.textContent('#myMetaCount'),'2 продукта')
  assert.equal(await p.evaluate(()=>myRecipes[0].nutrition.kcal),75)
  await p.fill('#productFilter','Контроль')
  assert.equal(await p.locator('[data-open-custom]').count(),1)
  await click('[data-edit-custom]')
  await p.fill('#labelForm [name=weight]','80')
  await click('#labelForm [type=submit]')
  assert.equal(await p.evaluate(()=>myRecipes[0].nutrition.kcal),120)
  for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:820})
    const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('#myLibrary button,#myLibrary article')).filter(e=>e.offsetWidth&&(e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.innerText.slice(0,40)))
    assert.deepEqual(bad,[],String(width)+' '+bad)
  }
  await click('[data-open-custom]')
  assert.equal(await p.isVisible('#recipeComposition'),true)
  assert.equal(await p.isVisible('.recipe-tabs'),false)
  await p.keyboard.press('Escape')
  await click('#homeMealCalendarCard')
  await click('[data-add-meal="lunch"]')
  await click('[data-pick-products]')
  assert.equal(await p.locator('[data-pick-slot]').count(),2)
  await click('#mealPickerBack')
  await click('[data-pick-my-recipes]')
  assert.equal(await p.locator('[data-pick-slot]').count(),0)
  const sync=await p.evaluate(()=>{
    const old={id:'old',title:'Прежняя запись',updatedAt:'2026-01-01T00:00:00Z'}
    const stamp='2026-02-01T00:00:00Z'
    const fresh={...old,updatedAt:'2026-03-01T00:00:00Z'}
    const rows=userRecipesFromCloudRows([{recipe_id:old.id,recipe_data:{deletedAt:stamp,updatedAt:stamp}}])
    const cloudList=mergeRecipeLists(rows,[old])
    const fromCache=mergeRecipeLists([old],cloudList)
    const updated=mergeRecipeLists([fresh],cloudList)
    clearInMemoryPersonalData()
    return [rows.length,cloudList.length,fromCache.length,updated.length,withoutLegacyDuplicateRecipes([old]).length]
  })
  assert.deepEqual(sync,[0,0,0,1,1])
  assert.deepEqual(errors,[])
  console.log('OK: product transfer, nutrition, editing, search, widths, calendar and return')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
