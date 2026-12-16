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
  await p.evaluate(()=>document.fonts.ready)
  const open=async()=>{await click('#navWheel');await p.waitForFunction(()=>!document.querySelector('#foodWheel').hasAttribute('aria-busy'))}
  const usePantry=async()=>{
    if(await p.isVisible('#wheelInput'))return
    if(await p.isVisible('#wheelSpin')||await p.isVisible('#wheelHelp'))await click('#wheelBack')
    if(await p.isVisible('#wheelWithFood')){
      await click('#wheelWithFood')
      assert(await p.isHidden('#wheelInput'))
      await click('#wheelNext')
    }
  }
  const type=async text=>{
    await usePantry()
    await p.fill('#wheelInput',text)
    await click('#wheelNext')
    assert(await p.isHidden('#wheelStage'))
  }
  const count=async n=>assert.match(await p.innerText('#wheelList summary'),new RegExp('(^| )'+n+' блюд'))
  const personal=async()=>{
    await click('#wheelOptions summary')
    await p.selectOption('#wheelSource','custom')
    await click('#wheelOptions summary')
  }
  const spin=async()=>{
    await click('#wheelSpin')
    await p.waitForSelector('#wheelResult:visible')
    const name=await p.innerText('#wheelWinner')
    assert.equal(await p.locator('#wheelDisk text').first().getAttribute('data-title'),name)
    return name
  }
  for(const width of [320,360,390,430,768,961,1121,1280,1440]){
    await p.setViewportSize({width,height:840})
    const bad=await p.evaluate(()=>[...document.querySelectorAll('.book-nav,.book-nav>button,.masthead')].filter(e=>e.clientWidth&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.id||e.className))
    assert.deepEqual(bad,[],width+'px '+bad)
    assert(await p.isVisible('#navWheel'))
  }
  await p.setViewportSize({width:390,height:850})
  await open()
  assert(await p.isHidden('#wheelSpin'))
  assert(await p.isHidden('#wheelStage'))
  await shot('paths45','#foodWheel')
  await click('#wheelRandom')
  assert(await p.isHidden('#wheelStage'))
  await count(376)
  assert(await p.isHidden('#wheelInput'))
  assert(await p.isHidden('#wheelSource'))
  assert(await p.isVisible('#wheelSpin'))
  assert.equal(await p.locator('#foodWheel datalist,#wheelInput[list],#wheelIngredient[list]').count(),0)
  await click('#wheelList summary')
  await p.waitForSelector('#wheelRows button')
  assert.equal(await p.locator('#wheelRows button').count(),376)
  await click('#wheelList summary')
  await shot('wheel45','#foodWheel')
  // Pin random output at the end of the range to prove the last recipe is eligible.
  const finalTitle=await p.evaluate(()=>{
    const last=allRecipeOptions().at(-1).title
    const saved=crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues=a=>{a[0]=375;crypto.getRandomValues=saved;return a}
    return last
  })
  assert.equal(await spin(),finalTitle)
  await click('#wheelRecipe')
  await p.waitForSelector('#modal.open #planRecipe')
  assert((await p.innerText('#modalTitle')).includes(finalTitle))
  await p.evaluate(()=>closeModalInstant())
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.evaluate(()=>{
    const make=(i,title,items,extra={})=>({id:'wheel'+i,title,source:'custom',steps:['Смешать'],category:'Завтраки',ingredients:items,servings:1,...extra})
    myRecipes=[
      make(1,'С томатами',['Помидоры — 2 шт.','Яйцо — 1 шт.','Соль — 1 г']),
      make(2,'С молоком',['Яйца — 100 г','Молоко — 20 мл']),
      make(3,'С рисом',['Рис — 100 г','Вода — 200 мл']),
      make(4,'Заправка',['Рисовый уксус — 5 мл','Мёд — 5 г']),
      make(5,'Бульон',['Куриный бульон — 200 мл']),
      make(6,'Только продукт',['Яйца — 1 шт.'],{productOnly:true}),
      make(7,'Пустая карточка',[]),
      make(8,'Без шагов',['Яйцо — 1 шт.'],{steps:[]})
    ]
  })
  await open()
  await click('#wheelRandom')
  await personal()
  await count(5)
  await click('#wheelBack')
  await click('#wheelWithFood')
  await click('[data-meal=breakfast]')
  await click('#wheelNext')
  await p.locator('#wheelInput').tap()
  assert(await p.isHidden('#wheelSuggestions'))
  assert(await p.isHidden('#wheelModes'))
  await p.fill('#wheelInput','м')
  assert(await p.isHidden('#wheelSuggestions'))
  await p.fill('#wheelInput','сыр, мол')
  assert(await p.locator('#wheelSuggestions button').count()<=3)
  await p.locator('#wheelSuggestions button').filter({hasText:/^молоко$/i}).tap()
  assert.equal(await p.locator('#wheelTags button').count(),3)
  assert(await p.isHidden('#wheelSuggestions'))
  await click('#wheelNext')
  assert(await p.isHidden('#wheelInput'))
  await count(1)
  await usePantry()
  assert.equal(await p.locator('#wheelTags button').count(),3)
  await click('#wheelTags button:last-child')
  assert(await p.isHidden('#wheelSpin'))
  await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('denied')}})
  await click('#wheelCamera')
  await p.waitForSelector('#quickScan[open]')
  assert(await p.isHidden('#labelForm [name=title]'))
  assert(await p.isHidden('#labelForm [type=submit]'))
  await p.fill('#barcodeInput','4607001850038');await click('#lookupCode')
  await p.waitForSelector('#wheelScanResult:visible')
  assert.match(await p.inputValue('#wheelIngredient'),/Спагетти/)
  await p.fill('#wheelIngredient','рис')
  await click('#wheelAccept')
  assert.equal(await p.evaluate(()=>myRecipes.length),8)
  await click('#wheelNext')
  await count(1)
  await type('яйца, яйцо, томаты, рис, курица')
  assert.equal(await p.locator('#wheelTags button').count(),5)
  await count(3)
  assert.equal(await p.getAttribute('[data-mode=matched]','aria-pressed'),'true')
  await click('#wheelList summary')
  await p.waitForSelector('#wheelRows button')
  assert.equal(await p.locator('#wheelRows button').count(),3)
  assert.match(await p.locator('#wheelRows button').last().textContent(),/Докупить — Молоко/)
  assert.doesNotMatch(await p.textContent('#wheelRows'),/Заправка|Бульон/)
  await click('#wheelList summary')
  await click('[data-mode=ready]')
  await count(2)
  const a=await spin(),b=await spin()
  assert.deepEqual([a,b].sort(),['С рисом','С томатами'])
  await click('#wheelBack')
  await click('[data-mode=near]')
  await count(1)
  assert.equal(await spin(),'С молоком')
  assert.match(await p.innerText('#wheelLacks'),/Молоко/)
  await click('#wheelBack')
  await click('[data-mode=ready]')
  await click('#wheelOptions summary')
  await click('#wheelBasics input')
  assert(await p.isHidden('#wheelSpin'))
  await click('#wheelBasics input')
  await click('#wheelOptions summary')
  await type('молоко')
  await count(3)
  await p.setViewportSize({width:320,height:680})
  await p.evaluate(()=>document.body.classList.add('dark'))
  await shot('wheelDark45','#foodWheel')
  const chosen=await spin()
  await click('#wheelPlan')
  await p.waitForSelector('#planDate')
  assert.equal(await p.inputValue('#planSlot'),'breakfast')
  const date=await p.inputValue('#planDate')
  await p.selectOption('#planSlot','lunch')
  await p.selectOption('#planServings','2')
  await click('#planSubmit')
  await p.waitForSelector('[data-meal-servings="lunch:0"]')
  assert.deepEqual(await p.evaluate(day=>{const r=state.mealPlan[day].lunch[0];return [r.title,r.source,r.servings]},date),[chosen,'custom',2])
  await open()
  await usePantry()
  await click('#wheelTags button:last-child')
  await type('ничего нет')
  assert(await p.isHidden('#wheelSpin'))
  await click('#wheelHelp')
  await personal()
  await count(5)
  await click('#wheelClose')
  await p.evaluate(()=>{
    myRecipes=[...myRecipes.slice(0,1)].map(r=>({...r,title:'Очень длинное название домашнего рецепта с курицей, овощами и ароматными травами для большой компании'}))
  })
  await open()
  await click('#wheelRandom')
  await personal()
  await count(1)
  await spin()
  assert(await p.evaluate(()=>{
    const el=document.querySelector('#wheelDisk text'),box=el.getBBox()
    return box.x>=-150&&box.x+box.width<=150&&box.y>=-100&&box.y+box.height<=100
  }))
  await p.evaluate(()=>window.tableBookWheel.reset())
  assert.equal(await p.locator('#foodWheel[open],#wheelDisk text,#wheelTags button,#wheelRows button').count(),0)
  await p.evaluate(()=>{
    myRecipes=[['Пирог',['Яйцо — 1 шт.','Цедра апельсина — 1 г','Мука — 60 г','Сахар — 20 г','Сметана — 50 г']],
      ['Салат',['Томаты — 100 г','Лук репчатый — 1 шт.','Соль — по вкусу']],
      ['Запеканка',['Куриная грудка — 100 г','Паприка копчёная — 3 г']],
      ['Другое',['Куриный бульон — 200 мл','Яйца варёные — 2 шт.']]
    ].map(([title,ingredients],i)=>({id:'picker'+i,title,category:'Разное',ingredients,servings:1,steps:['Смешать']}))
  })
  await open()
  await click('#wheelRandom')
  await personal()
  await type('пастеризованное яйцо, апельсиновая цедра, курица, помидор, лук')
  await count(3)
  assert.deepEqual(await p.locator('#wheelModes span').allTextContents(),['3','1','1'])
  await click('#wheelList summary')
  await p.waitForSelector('#wheelRows button')
  assert.deepEqual(await p.locator('#wheelRows strong').allTextContents(),['Салат','Запеканка','Пирог'])
  assert.match(await p.locator('#wheelRows button').nth(1).textContent(),/Докупить — Паприка копчёная/)
  assert.match(await p.locator('#wheelRows button').last().textContent(),/Совпало — Яйцо, Цедра апельсина/)
  await click('[data-mode=ready]')
  await count(1)
  assert.equal(await p.textContent('#wheelRows strong'),'Салат')
  await click('#wheelRows button')
  await p.waitForSelector('#modal.open #planRecipe')
  assert.match(await p.innerText('#modalTitle'),/Салат/)
  await p.evaluate(()=>{
    closeModalInstant()
    window.tableBookWheel.reset()
    const make=(id,title,ingredients,step,extra={})=>({id,title,category:'Разное',ingredients,steps:[step],servings:1,...extra})
    myRecipes=[
      make('legacy','Лепёшка',['Ржаная мука — 40 г'],'Добавьте по желанию чеснок.',{source:'base',weeklyMenuOnly:true}),
      make('spice','Пряные бобы',['Фасоль — 150 г'],'Смешайте 1 ч. л. паприки, 1 ч. л. копчёной паприки, по 1/2 ч. л. карри, чили и соли.'),
      make('pasta','Паста с травами',['Гречневые спагетти — 80 г'],'Не добавляйте чеснок.'),
      make('eggs','Завтрак',['Яйцо — 1 шт.'],'Отварите вкрутую.'),
      make('drink','Коктейль',['Безлактозное молоко 1,5% — 80 мл'],'Перемешайте.'),
      make('product','Напиток',['Молоко — 100 мл'],'Разогрейте.',{productOnly:true})
    ]
  })
  await open()
  await click('#wheelRandom')
  await personal()
  await count(5)
  await type('фасоль, ржаная мука, спагетти, пастеризованное яйцо, молоко')
  await count(5)
  await click('#wheelList summary')
  await p.waitForSelector('#wheelRows button')
  assert.equal(await p.locator('#wheelRows strong').first().textContent(),'Лепёшка')
  assert.equal(await p.locator('#wheelRows .wheel-available',{hasText:'Всё есть'}).count(),1)
  const listing=await p.locator('#wheelRows button').allTextContents()
  assert(listing.some(row=>row.includes('Уточнить вид — Гречневые спагетти')))
  assert(listing.some(row=>row.includes('целое яйцо в скорлупе')))
  assert(listing.some(row=>row.includes('Уточнить вид — Безлактозное молоко 1,5%')))
  assert(listing.some(row=>/паприка .*копчёная паприка .*карри .*чили .*/.test(row)))
  assert(!listing.some(row=>row.includes('чеснок')))
  await type('паприка, копченая паприка, чили, карри, гречневые спагетти, яйцо, безлактозное молоко')
  await click('[data-mode=ready]')
  await count(5)
  assert.equal(await p.evaluate(()=>myRecipes.find(r=>r.id==='spice').ingredients.length),1)
  await click('#wheelList summary')
  await p.locator('#wheelRows button').filter({hasText:'Лепёшка'}).click()
  await p.waitForSelector('#modal.open #planRecipe')
  assert.match(await p.innerText('#modalTitle'),/Лепёшка/)
  console.log('OK: wheel, full pool, navigation, matching, missing products, no repeats, mobile, meal planning')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
