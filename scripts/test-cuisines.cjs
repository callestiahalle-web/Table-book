// Check the category grid with the actual catalog in both themes.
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
const countries=await page.locator('#countryGrid button').evaluateAll(bs=>bs.map(b=>b.dataset.country))
assert.equal(countries.length,7)
for(const dark of [false,true]){
 const seen=new Set()
 const patterns=new Set()
 if(dark)await page.click('#themeBtn')
 for(const country of countries){
  await page.evaluate(c=>showCountry(c),country)
  await page.waitForSelector('#categoryChoice button')
  assert.equal(await page.locator('#categoryChoice [aria-pressed=true]').count(),0)
  const pattern=await page.locator('#countryHead').evaluate(async header=>{
    const left=getComputedStyle(header,'::before'),right=getComputedStyle(header,'::after')
    if(!left.backgroundImage.includes('fir-640.webp')||left.backgroundImage!==right.backgroundImage||
      left.width!==right.width||left.left!==right.right||new DOMMatrix(right.transform).a!==-1)throw Error('Garland alignment')
    const layer=getComputedStyle(header.querySelector('.country-pattern'))
    const url=layer.maskImage.slice(5,-2)
    if(!new URL(url).pathname.endsWith('/patterns/'+header.dataset.cuisine+'.svg')||+layer.opacity>=1||+layer.opacity<=0)throw Error('Missing motif')
    const img=new Image()
    img.src=url
    await img.decode()
    return url
  })
  patterns.add(pattern)
  const illustrations=await page.locator('#categoryChoice button').evaluateAll(async tiles=>{
    const recipes=catalogRecipesForCountry(state.country)
    return Promise.all(tiles.map(async btn=>{
      const cat=btn.querySelector('strong').textContent
      const pictures=btn.querySelectorAll('.chapter-art')
      if(pictures.length!==1)throw Error('Illustration count for '+cat)
      const css=getComputedStyle(pictures[0])
      const img=new Image()
      // Chrome selects the first supported image-set candidate.
      img.src=css.backgroundImage.split('"')[1]
      await img.decode()
      const matches=recipes.filter(r=>r.category===cat)
      if(matches.length&&!matches.some(r=>r.title===btn.title))throw Error('Dish mismatch for '+state.country+' '+cat)
      if(!matches.length&&btn.title)throw Error('Recipe shown for empty '+cat)
      return img.src+' '+css.backgroundPosition
    }))
  })
  for(const key of illustrations){
    assert(!seen.has(key),'Repeated category illustration '+key)
    seen.add(key)
  }
  for(const width of [320,360,390,540,599,600,760,761,768,961,1080,1366]){
   await page.setViewportSize({width,height:850})
   const check=await page.evaluate(()=>{
     const grid=document.querySelector('#categoryChoice')
     const rows=new Map(),errors=[]
     const rect=s=>document.querySelector(s).getBoundingClientRect()
     const head=rect('#countryHead'),back=rect('#backBtn'),layer=rect('.country-pattern')
     if(Math.abs(back.left+back.right-head.left-head.right)>2||back.height<44)errors.push('back alignment or touch size')
     if(layer.width<head.width-3||layer.height<head.height-3)errors.push('pattern coverage')
     for(const sel of ['#cuisineArt img','#countryTitle','#countryNote','#countryMeta']){
       const box=rect(sel)
       if(Math.abs(box.left+box.right-head.left-head.right)>2)errors.push('off centre '+sel)
       if(back.right>box.left&&back.top<box.bottom&&back.bottom>box.top)errors.push('back overlaps '+sel)
     }
     if(document.querySelector('#countryTitle').scrollWidth>head.width)errors.push('title overflow')
     for(const btn of grid.children){
       const b=btn.getBoundingClientRect(),txt=btn.querySelector('strong'),art=btn.querySelector('.chapter-art')
       if(!art||!getComputedStyle(art).backgroundImage.includes('chapters-'))errors.push('missing art')
       if(txt.scrollWidth>btn.clientWidth||txt.clientHeight>parseFloat(getComputedStyle(txt).lineHeight)*1.5)errors.push(txt.textContent)
       const key=Math.round(b.top)
       if(!rows.has(key))rows.set(key,[])
       rows.get(key).push(b)
     }
     for(const row of rows.values()){
       const b=grid.getBoundingClientRect()
       if(Math.abs(row[0].left+row.at(-1).right-b.left-b.right)>2)errors.push('unbalanced row')
     }
     if(document.documentElement.scrollWidth>innerWidth)errors.push('overflow')
     return {errors,rows:[...rows.values()].map(row=>row.length)}
   })
   assert.deepEqual(check.errors,[],country+' '+width+' '+check.errors)
   if(width===1366){
    console.log(country,dark?'dark':'light',check.rows)
    assert.equal(check.rows.length,2)
   }
  }
  await page.locator('#categoryChoice button').first().click()
  assert.equal(await page.locator('#countryRecipes .cat-section').count(),1)
  assert(await page.isVisible('#clearCat'))
  assert(await page.locator('#clearCat').evaluate(btn=>{
    const b=btn.getBoundingClientRect(),p=btn.parentElement.getBoundingClientRect()
    return Math.abs(b.left+b.right-p.left-p.right)<=2
  }))
  await page.click('#backBtn')
 }
 assert.equal(patterns.size,countries.length)
}
}finally{await browser.close()}})()
