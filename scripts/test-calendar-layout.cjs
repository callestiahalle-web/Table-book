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
await p.clock.setFixedTime(new Date('2026-12-16T12:00:00+03:00'))
await p.evaluate(()=>{
  document.body.classList.add('dark')
  document.documentElement.classList.add('dark')
  myRecipes=[{source:'custom',id:'case47',title:'Форель, запечённая с лимоном',country:'Домашняя кухня',category:'Горячие блюда',ingredients:['Форель — 400 г','Лимон — 40 г'],steps:['Приготовить.'],servings:2,batchLabel:'Готовим 2 порции на два дня',preparedAhead:true,weight:400,nutrition:{kcal:1789.4,protein:40,fat:20,carbs:0}}]
  const ref={id:'case47',source:'custom',servings:1}
  state.mealPlan={'2026-12-14':{lunch:[ref]},'2026-12-16':{breakfast:[ref]},'2026-12-17':{dinner:[ref]}}
  initializeMealMonthCache()
  openMealCalendar('2026-12-17')
})
await p.waitForSelector('#mealCalendarGrid .selected')
await p.evaluate(()=>document.fonts.ready)
await p.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});document.body.style.scrollBehavior='auto'})
await p.locator('#mealCalendarPanel').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))

  const layout=async()=>{
    const issues=await p.evaluate(()=>{
      const panel=document.querySelector('#mealCalendarPanel')
      const root=panel.getBoundingClientRect()
      const bad=[...panel.querySelectorAll('button:not(:disabled),.meal-day-dots,.meal-toolbar,.meal-calendar-grid')].filter(e=>{
        const r=e.getBoundingClientRect()
        return e.clientWidth&&(e.scrollWidth>e.clientWidth+1||r.right>root.right+1||r.left<root.left-1)
      }).map(e=>e.id||e.className)
      const days=[...panel.querySelectorAll('[data-meal-date] .meal-day-number')]
      if(panel.classList.contains('week-mode')&&new Set(days.map(e=>Math.round(e.getBoundingClientRect().y))).size!==1)bad.push('day alignment')
      return bad
    })
    assert.deepEqual(issues,[])
  }
  assert.equal(await p.innerText('#mealMonthTitle'),'14–20 декабря')
  assert.equal(await p.locator('#mealCalendarGrid button').count(),7)
  assert(await p.isHidden('#mealCalendarPanel .meal-weekdays'))
  assert.match(await p.getAttribute('#mealCalendarGrid .selected','aria-label'),/1789.4 ккал/)
  assert.match(await p.getAttribute('#mealCalendarGrid .selected','title'),/Форель/)
  assert.doesNotMatch(await p.innerText('#mealDayEditor'),/Готовим 2 порции/)
  for(const width of [320,360,390,430,768,1024,1440]){
    await p.setViewportSize({width,height:840})
    await layout()
  }
  await p.setViewportSize({width:390,height:840})
  await shot('calendar-week47','#mealCalendarPanel')
  await click('#calendarMode')
  await shot('calendar-month47','#mealCalendarPanel')
  assert(await p.isVisible('#mealCalendarPanel .meal-weekdays'))
  assert.equal(await p.locator('#mealCalendarGrid button:not(.trailing-week)').count(),35)
  await layout()
  await click('#calendarNext')
  await p.waitForSelector('[data-meal-date="2027-01-31"]')
  await click('#calendarNext')
  await p.waitForSelector('[data-meal-date="2027-02-28"]')
  assert.equal(await p.locator('#mealCalendarGrid button:not(.trailing-week)').count(),28)
  await click('[data-meal-date="2027-02-28"]')
  await p.waitForSelector('[data-meal-date="2027-02-28"][aria-pressed=true]')
  await click('#calendarMode')
  await click('#calendarNext')
  await p.waitForSelector('[data-meal-date="2027-03-07"].selected')
  await click('#calendarToday')
  await p.waitForSelector('#mealCalendarGrid .selected[aria-current=date]')
  await click('[data-meal-date="2026-12-17"]')
  await p.waitForSelector('[data-meal-date="2026-12-17"][aria-pressed=true]')
  assert.equal(await p.locator('#mealCalendarGrid [aria-pressed=true]').count(),1)
  await p.evaluate(()=>openRecipe('case47','custom'))
  await p.waitForSelector('#modal.open #portionInput')
  await shot('personal-header47','#dialogHead')
  assert.equal(await p.inputValue('#portionInput'),'2')
  const header=await p.innerText('#dialogHead')
  assert.doesNotMatch(header,/Готовим|заранее/)
  assert.match(header,/Горячие блюда/)
  assert.match(header,/Форель/)
  assert(await p.evaluate(()=>myRecipes[0].preparedAhead&&myRecipes[0].batchLabel.startsWith('Готовим')))
  for(const width of [320,360,390,768,1280]){
    await p.setViewportSize({width,height:850})
    for(const sel of ['#modalTags .like-btn','#modalTags .share-btn','#closeModal'])assert(await p.isVisible(sel))
    assert(await p.locator('#dialogHead').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  console.log('OK: calendar grid, today, month navigation, preserved portions, compact private header')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
