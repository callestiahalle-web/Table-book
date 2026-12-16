// Local recipe picker. The wheel is a preview, never a limit on the draw.
(() => {
'use strict';
const byId=id=>document.getElementById(id);
const dialog=byId('foodWheel'),input=byId('wheelInput'),tags=byId('wheelTags'),source=byId('wheelSource');
const category=byId('wheelCategory'),basics=byId('wheelBasics').querySelector('input');
const stage=byId('wheelStage'),disk=byId('wheelDisk'),spin=byId('wheelSpin');
const info=byId('wheelInfo'),result=byId('wheelResult'),help=byId('wheelHelp');
const list=byId('wheelList'),listRows=byId('wheelRows');
const optionsPanel=byId('wheelOptions'),pantry=byId('wheelPantry'),hints=byId('wheelSuggestions');
const surprise=byId('wheelRandom'),withFood=byId('wheelWithFood');
let suggestions=[],productMode='matched';
const modes=[...dialog.querySelectorAll('[data-mode]')];
const staple=new Set(['вода','соль','черный перец','растительное масло']);
const products=new Map(),history=new Set();
let mode='any',rows=[],pool=[],choice=null,animation=null,generation=0,initialized=false;
const pluralDishes=n=>n+' '+plural(n,['блюдо','блюда','блюд']);
const clean=normalizePortionName;
const synonyms=[
  [/^(?:овсянка|обычная овсянка|овсяные хлопья|хлопья овсяные)$/,'овсяные хлопья'],
  [/^(?:молоко кокосовое|кокосовое молоко)(?: aroy-?d)?$/,'кокосовое молоко'],
  [/^(?:молоко безлактозное|безлактозное молоко)$/,'безлактозное молоко'],
  [/^рис (?:белый )?(?:сухой|вареный|отварной|готовый)$/,'рис'],
  [/^рис (японский|круглозерный|длиннозерный) (?:сухой|вареный|отварной|готовый)$/,'$1 рис'],
  [/^яичная лапша(?: sen soy)?$/,'яичная лапша'],
  [/^(?:цедра апельсина|апельсиновая цедра)$/,'апельсиновая цедра'],
  [/^(?:цедра лимона|лимонная цедра)$/,'лимонная цедра'],
  [/^(?:пастеризованн(?:ое|ые) (?:яйцо|яйца)|(?:яйцо|яйца) пастеризованн(?:ое|ые)|пастеризованный меланж)$/,'пастеризованное яйцо'],
  [/^(?:фарш (?:из )?минтая|минтаевый фарш|минтай фарш)$/,'фарш минтая'],
  [/^(?:фарш (?:из )?курицы|фарш куриный|куриный фарш(?: из бедер)?)$/,'куриный фарш'],
  [/^(?:филе куриной грудки|куриная грудка|грудка куриная|грудка курицы|куриное филе|филе куриное|филе курицы)(?: без кожи| без кости| толщиной .*)?$/,'куриная грудка'],
  [/^(?:филе куриного бедра|филе куриных бедер|куриные бедра|куриное бедро|бедро куриное|бедро курицы)(?: без (?:кожи|кости|костей)(?: и костей)?)?$/,'куриное бедро'],
  [/^(?:сыр рикотта|рикотта(?: pretto)?)$/,'рикотта'],
  [/^(?:макароны |паста )?спагетти(?: сухие| из твердых сортов пшеницы)?$/,'спагетти'],
  [/^(?:паприка копченая|копченая паприка)$/,'копченая паприка'],
  [/^(?:паприка сладкая|сладкая паприка)$/,'паприка'],
  [/^(?:куриное яйцо|яйцо куриное|яйца куриные|яйцо для смазывания)$/,'яйца'],
  [/^вода для (?:риса|теста|варки|бульона)$/,'вода'],
  [/^(?:яблоки|яблоко)$/,'яблоко'],
  [/^(?:бананы|банан)$/,'банан'],
  [/^(?:лимоны|лимон)$/,'лимон'],
  [/^(?:огурец|огурцы)$/,'огурец'],
  [/^(?:помидоры|томаты) черри$/,'черри'],
  [/^(?:морская |крупная |мелкая )?соль$/,'соль'],
  [/^(?:(?:ледяная|питьевая|холодная|теплая|горячая|кипяченая) вода|кипяток)$/,'вода'],
  [/^(?:перец|(?:черный |свежемолотый |молотый )+(?:перец|черный перец)|перец черный(?: молотый)?)$/,'черный перец'],
  [/^(?:(?:подсолнечное|растительное) масло|масло(?: для жарки)?)$/,'растительное масло'],
  [/^оливковое масло(?: extra virgin)?$/,'оливковое масло'],
  [/^(?:очень )?(?:(?:спелые|свежие) )?(?:томат(?:ы)?|помидор(?:ы)?)$/,'томаты'],
  [/^(?:куриные? )?(?:яйцо|яйца|яиц)$|^куриное яйцо$/,'яйца'],
  [/^(?:пшеничная )?мука(?: пшеничная)?$/,'мука'],
  [/^моцарелла(?: в рассоле)?$/,'моцарелла'],
  [/^(?:репчатый лук|лук репчатый|луковица)$/,'лук'],
  [/^(?:курица|цыпленок|куриное мясо)$/,'курица'],
  [/^(?:отварной|готовый|вареный|сухой) рис$/,'рис'],
  [/^(?:картошка|картофель|очищенный картофель)$/,'картофель']
];
function keyOf(text){
  const value=clean(String(text).replace(/\s+\d+(?:[.,]\d+)?\s*%$/,'')).replace(/^(?:свежий|свежая|свежие|очищенные|очищенный) /,'')
    .replace(/ (?:по вкусу|по желанию|для подачи|без скорлупы|необязательно)$/,'');
  for(const [pattern,key] of synonyms)if(pattern.test(value))return value.replace(pattern,key);
  // Resolve inflections without collapsing distinct ingredients into a parent
  // (rice vinegar, coconut milk, tomato paste, chicken stock, etc.).
  if(/^(?:морков|картош|картоф|помидор|огур|чеснок|кабач|цукини|цуккини|яиц|куриц|гречк)[а-я]*$/.test(value))
    return productTagSystem?.resolve(value)||value;
  return value;
}
function alternatives(name){
  return name.split(/\s+или\s+/i).map(keyOf).filter(Boolean);
}
// Some older cards specify measured seasonings only in the instructions.
// Only infer clear additions. Never put derived ingredients back into the recipe.
function stepSeasonings(steps){
  const result=new Set();
  for(const step of steps){
    const text=String(step).toLowerCase().replace(/ё/g,'е').replace(/(ч|ст)\.\s*л\./g,'$1 л');
    for(const sentence of text.split(/[.!?;]+/)){
      if(/если |можно |без |вместо |не добав|не использ|по вкусу/.test(sentence))continue;
      const required=sentence.split(/по желанию|необязательн/)[0];
      if(!/смешайте|добавьте|приправьте|соедините|вмешайте|посыпьте|всыпьте/.test(required))continue;
      const add=/смешайте|соедините/.test(required)?/\d+\s*(?:ч л|ст л|г\s)/.test(required):true;
      if(!add)continue;
      for(const token of required.split(/,\s+|\s+и\s+/)){
        if(/(?:^|\s)не\s|или |соус|паст[ауы]|приправ[ауы]|сладкий чили/.test(token))continue;
        if(/паприк[а-я]*\s*$/.test(token))result.add(/копчен/.test(token)?'копчёная паприка':'паприка');
        if(/(?:^|\s)карри\s*$/.test(token))result.add('карри');
        if(/(?:^|\s)чили\s*$/.test(token))result.add('чили');
        if(/(?:^|\s)чеснок[а-я]*\s*$/.test(token))result.add(/сушен/.test(token)?'сушёный чеснок':'чеснок');
        if(/сушен[а-я]+ петрушк[а-я]*\s*$/.test(token))result.add('сушёная петрушка');
      }
    }
  }
  return result;
}
function needed(recipe){
  const indexed=recipe.source!=='custom'&&!recipe.userEdited&&recipe.ingredientSearch?.length;
  let lines=indexed?recipe.ingredientSearch:recipeIngredientLines(recipe);
  if(!lines.length&&Array.isArray(recipe.ingredientNutrition))
    lines=recipe.ingredientNutrition.map(row=>row?.name).filter(Boolean);
  const items=new Map();
  for(const line of lines){
    const raw=indexed?line:parseIngredientAmount(line).name;
    const name=String(raw||'').replace(/\s*\([^)]*\)/g,'').trim();
    const parts=/^фарш из /i.test(name)?[name]:name.split(/,(?!\d)\s*|\s+и\s+/i);
    for(const part of parts){
      const keys=alternatives(part);
      const id=keys.join('|');
      const optional=/по желанию|необязательн/i.test(parts.length===1?line:part);
      if(keys.length&&(!optional||!items.has(id)))items.set(id,{keys,name:part,optional});
    }
  }
  if(items.size&&(recipe.source==='custom'||recipe.userEdited)){
    const listed=new Set([...items.values()].flatMap(part=>part.keys));
    for(const name of stepSeasonings(recipe.steps||[])){
      const key=keyOf(name);
      if(!listed.has(key))items.set(key,{keys:[key],name:name+' (из шагов)'});
    }
  }
  if(items.has('яйца')&&/вкрутую|всмятку|глазунь|в скорлупе/i.test(recipe.title+' '+(recipe.steps||[]).join(' ')))
    items.get('яйца').whole=true;
  return [...items.values()];
}
function available(have,key){
  if(have.has(key))return true;
  if(key==='спагетти'&&[...have].some(k=>/^(?:цельнозерновые|гречневые) спагетти$/.test(k)))return true;
  if(key==='молоко'&&have.has('безлактозное молоко'))return true;
  if(key==='яйца'&&have.has('пастеризованное яйцо'))return true;
  if(key==='томаты'&&have.has('черри'))return true;
  if(key==='макароны'&&have.has('спагетти'))return true;
  if(key==='рыбный фарш'&&have.has('фарш минтая'))return true;
  if(key==='апельсиновая цедра'&&have.has('апельсин'))return true;
  if(key==='лимонная цедра'&&have.has('лимон'))return true;
  if(have.has('курица')&&/^(?:курин(?:ая грудка|ое (?:филе|бедро)|ые (?:бедра|голени|крылья))|филе курицы)(?: |$)/.test(key))return true;
  if(key==='курица'&&[...have].some(k=>/^курин(?:ая грудка|ое филе|ое бедро|ые бедра)/.test(k)))return true;
  if(key==='рис готовый'&&have.has('рис'))return true;
  if(/^(?:яичные )?(?:белки|желтки)$/.test(key)&&have.has('яйца'))return true;
  if(key==='рис'&&[...have].some(k=>/^(?:рис (?:жасмин|арборио|басмати)|(?:круглозерный|длиннозерный|японский) рис)$/.test(k)))return true;
  if(key==='сыр'&&[...have].some(k=>/^(моцарелла|пармезан|чеддер|сулугуни|твердый сыр)$/.test(k)))return true;
  return false;
}
// A broad search should also find specific varieties without promising that
// the user's product meets the recipe's exact requirements.
function related(chosen,key){
  if(chosen.has('спагетти')&&/^(?:цельнозерновые|гречневые) спагетти$/.test(key))return true;
  if(chosen.has('рис')&&/^(?:(?:японский|круглозерный|длиннозерный) рис|рис (?:для суши|жасмин|басмати|арборио))$/.test(key))return true;
  if(chosen.has('молоко')&&key==='безлактозное молоко')return true;
  return false;
}
function requirements(entry){
  const parts=[];
  if(entry.check?.length)parts.push('Уточнить вид — '+entry.check.join(', '));
  if(entry.missing?.length)parts.push('Докупить — '+entry.missing.join(', '));
  return parts.join('. ');
}
function matches(){
  const chosen=new Set(products.keys()),have=new Set(chosen);
  if(basics.checked)staple.forEach(k=>have.add(k));
  const groups={ready:[],near:[],matched:[],any:[]};
  for(const entry of rows){
    const {recipe,items}=entry;
    if(source.value!=='all'&&source.value!==recipe.source||category.value&&recipe.category!==category.value)continue;
    if(meal&&!mealGroups[meal].includes(recipe.category))continue;
    groups.any.push(entry);
    if(!products.size||!items.length)continue;
    const missing=[],used=[],check=[];
    for(const part of items){
      if(part.whole&&chosen.has('пастеризованное яйцо')&&!chosen.has('яйца')){
        check.push('целое яйцо в скорлупе');
        continue;
      }
      if(part.keys.some(k=>available(chosen,k)))used.push(part.name);
      else if(!part.optional&&part.keys.some(k=>related(chosen,k)))check.push(part.name);
      else if(!part.optional&&!part.keys.some(k=>available(have,k)))missing.push(part.name);
    }
    if(!used.length&&!check.length)continue;
    const match={...entry,missing,used,check};
    groups.matched.push(match);
    if(check.length)continue;
    if(!missing.length)groups.ready.push(match);
    else if(missing.length<=2)groups.near.push(match);
  }
  groups.matched.sort((a,b)=>a.missing.length-b.missing.length||a.check.length-b.check.length||b.used.length-a.used.length);
  return groups;
}
function collect(){
  const names=new Set(productTagSystem?.availableTags||[]);
  const categories=new Set();
  rows=[];
  // Use the same collections as their respective screens. An imported personal
  // dish can retain legacy source or menu flags after it has been edited.
  const options=catalogRecipes().map(r=>({...r,source:'base'}))
    .concat(personalDishes().map(r=>({...r,source:'custom'})))
    .sort((a,b)=>(a.category||'').localeCompare(b.category||'','ru')||(a.title||'').localeCompare(b.title||'','ru'));
  for(const recipe of options){
    if(!recipe.title)continue;
    if(recipe.source==='custom'&&!recipe.steps?.some(step=>String(step).trim()))continue;
    const items=needed(recipe);
    if(!items.length)continue;
    rows.push({id:recipe.source+':'+recipe.id,recipe,items});
    if(recipe.category)categories.add(recipe.category);
    items.forEach(item=>item.keys.forEach(key=>names.add(key)));
  }
  const prev=category.value;
  category.replaceChildren(new Option('Все категории',''));
  [...categories].sort((a,b)=>a.localeCompare(b,'ru')).forEach(v=>category.add(new Option(v,v)));
  if(categories.has(prev))category.value=prev;
  suggestions=[...names].map(label=>({label,search:clean(label),key:keyOf(label)}))
    .sort((a,b)=>a.label.length-b.label.length||a.label.localeCompare(b.label,'ru'));
}
function hideHints(){
  hints.hidden=true;
  hints.replaceChildren();
}
function showHints(){
  hideHints();
  const start=Math.max(input.value.lastIndexOf(','),input.value.lastIndexOf(';'))+1;
  const prefix=input.value.slice(0,start);
  const query=clean(input.value.slice(start));
  if(query.length<2)return;
  const seen=new Set(products.keys());
  for(const item of suggestions){
    if(seen.has(item.key)||!(item.search.startsWith(query)||item.search.includes(' '+query)))continue;
    seen.add(item.key);
    const b=document.createElement('button');
    b.type='button';
    b.textContent=item.label;
    b.onpointerdown=e=>e.preventDefault();
    b.onclick=()=>{
      input.value=prefix+item.label;
      commit();
      input.focus({preventScroll:true});
    };
    hints.append(b);
    if(hints.childElementCount===3)break;
  }
  hints.hidden=!hints.childElementCount;
}
function drawTags(){
  tags.replaceChildren();
  for(const [key,label] of products){
    const button=document.createElement('button');
    button.type='button';button.textContent=label+' ×';
    button.setAttribute('aria-label','Убрать '+label);
    button.onclick=()=>{products.delete(key);changedProducts();};
    tags.append(button);
  }
  if(products.size){
    const clear=document.createElement('button');
    clear.type='button';clear.textContent='Очистить';
    clear.onclick=()=>{products.clear();changedProducts();};
    tags.append(clear);
  }
}
function changedProducts(){
  if(!products.size||mode==='any')mode=productMode='matched';
  drawTags();refresh();
}
function add(text){
  for(const item of text.split(/[,;\n]+/)){
    const key=keyOf(item);
    if(key)products.set(key,item.trim());
  }
}
function commit(){
  hideHints();
  if(!input.value.trim())return false;
  add(input.value);input.value='';changedProducts();
  return true;
}
pantry.onsubmit=e=>{e.preventDefault();if(!commit())input.focus();};
input.oninput=e=>{
  if(e.isComposing)return;
  if(/[,;]$/.test(input.value))commit();
  else{
    showHints();
    if(!animation&&pool.length)spin.disabled=!!choice&&pool.length===1&&!input.value.trim();
  }
};
// Keep a typed prefix out of the pantry when a suggestion receives focus.
pantry.onfocusout=e=>{
  if(!dialog.open||!e.relatedTarget||pantry.contains(e.relatedTarget)||e.relatedTarget===surprise||e.relatedTarget===spin)return;
  commit();
};
function switchMode(next){
  if(next!=='any'&&mode!=='any')commit();
  if(next!=='any')productMode=next;
  hideHints();
  if(mode==='any'||next==='any')list.open=false;
  mode=next;
  refresh();
}
const next=byId('wheelNext'),meals=byId('wheelMeals'),back=byId('wheelBack');
const mealGroups={
  breakfast:['Завтраки','Выпечка','Фрукты'],
  lunch:['Супы','Горячие блюда','Салаты','Гарниры','Су-вид','Морепродукты'],
  dinner:['Горячие блюда','Салаты','Гарниры','Су-вид','Морепродукты','Супы','Закуски'],
  snack:['Закуски','Салаты','Выпечка','Десерты','Фрукты'],
  extraSnack:['Закуски','Выпечка','Десерты','Фрукты']
};
const labels=new Map([...MEAL_SLOTS,['','Любой']]);
let step='paths',meal='',byFood=false,loading=false,incomplete=false;
for(const [key,name] of labels){
  const button=document.createElement('button');
  button.type='button';button.textContent=name;button.dataset.meal=key;
  button.onclick=()=>{meal=key;category.value='';showStep('meal');};
  meals.append(button);
}
function showStep(value){
  step=dialog.dataset.step=value;
  const ready=value==='ready',playing=value==='play',asking=value==='meal',entering=value==='food';
  back.hidden=value==='paths';
  byId('wheelStep').textContent=byFood?({meal:'Шаг 1 из 3',food:'Шаг 2 из 3',ready:'Шаг 3 из 3'}[value]||''):'';
  byId('wheelQuestion').textContent=({paths:'Как выберем блюдо?',meal:'Какой приём пищи планируете?',food:'Что есть дома?',ready:byFood?'Всё готово?':'Выбираем наугад'}[value]||'');
  byId('wheelPaths').hidden=value!=='paths';
  meals.hidden=!asking;
  for(const btn of meals.children)btn.setAttribute('aria-pressed',String(meal===btn.dataset.meal));
  byId('wheelSummary').textContent=asking?(mealGroups[meal]?.join(' · ')||'Все категории') :
    ready&&byFood?[labels.get(meal),...products.values()].join(' · '):'';
  pantry.hidden=!entering;
  next.hidden=!asking&&!entering;
  optionsPanel.hidden=info.hidden=!ready;
  dialog.querySelector('.wheel-tools').hidden=playing;
  list.open=optionsPanel.open=false;
  stage.hidden=!playing;
  if(!playing){
    hideHints();
    disk.replaceChildren();
    refresh();
  }
  dialog.scrollTop=0;
}
function previous(){
  if(step==='paths'){dialog.close();return;}
  showStep(({play:'ready',ready:byFood?'food':'paths',food:'meal',meal:'paths'})[step]);
}
back.onclick=previous;
dialog.oncancel=e=>{e.preventDefault();previous();};
surprise.onclick=()=>{byFood=false;meal='';mode='any';showStep('ready');};
withFood.onclick=()=>{byFood=true;mode=productMode;showStep('meal');};
next.onclick=()=>{
  if(step==='meal')return showStep('food');
  commit();
  if(!products.size){input.focus();input.setCustomValidity('Добавьте хотя бы один продукт');input.reportValidity();input.setCustomValidity('');return;}
  mode=productMode;showStep('ready');
};
for(const btn of modes)btn.onclick=()=>switchMode(btn.dataset.mode);
category.onchange=source.onchange=basics.onchange=()=>refresh();
function random(n){
  const limit=4294967296-4294967296%n;
  const value=new Uint32Array(1);
  do{crypto.getRandomValues(value);}while(value[0]>=limit);
  return value[0]%n;
}
function sample(list){
  const copy=list.slice(),out=[];
  while(copy.length&&out.length<4){
    const i=random(copy.length);
    out.push(copy[i]);copy[i]=copy[copy.length-1];copy.pop();
  }
  // The first item is uniform across the entire pool, including long names.
  if(out.length>2){
    const minSize=dialog.clientWidth<360?18:15;
    const width=out.length===3?132:138;
    if(out.some(entry=>fit(entry.recipe.title,width,84).size<minSize))out.length=2;
  }
  return out;
}
const ns='http://www.w3.org/2000/svg';
function svg(name,attrs){
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  return node;
}
const point=(degrees,r)=>{
  const a=degrees*Math.PI/180;
  return [Math.sin(a)*r,-Math.cos(a)*r];
};
const layouts=[
  [],
  [[0,0,290,182]],
  [[0,-108,222,102],[0,108,222,102]],
  [[0,-106,182,89],[92,62,132,90],[-92,62,132,90]],
  [[86,-86,138,84],[86,86,138,84],[-86,86,138,84],[-86,-86,138,84]]
];
const measure=document.createElement('canvas').getContext('2d');
function fit(title,width,height){
  // Use the same typeface and weight for measuring and painting the text.
  for(let size=23;size>=8;size--){
    measure.font='600 '+size+'px Lora,serif';
    const fits=s=>measure.measureText(s).width<=width-3;
    const lines=[];
    // Keep words whole whenever a smaller font will fit.
    if(size>11&&title.split(/\s+/).some(word=>!fits(word)))continue;
    let current='';
    for(const word of title.trim().split(/\s+/)){
      if(current&&!fits(current+' '+word)){lines.push(current);current='';}
      if(fits(word)){current+=(current?' ':'')+word;continue;}
      for(const ch of word){
        if(!fits(current+ch+'‐')){lines.push(current+'‐');current='';}
        current+=ch;
      }
    }
    if(current)lines.push(current);
    if(lines.length*size*1.14<=height)return {size,lines};
  }
  const lines=title.match(/.{1,24}/gu)||[title];
  return {size:Math.min(8,height/(1.14*lines.length)),lines};
}
function paint(entries,selected=false,colorOffset=0){
  const n=entries.length,parts=n||4,arc=360/parts,offset=n===4?45:0;
  stage.dataset.size=n;
  stage.style.setProperty('--pointer',offset+'deg');
  const wheel=svg('svg',{viewBox:'-210 -210 420 420',role:'img','aria-label':entries.map(e=>e.recipe.title).join(', ')||'Нет совпадений'});
  for(let i=0;i<parts;i++){
    const center=i*arc+offset;
    const attrs={fill:'var(--w'+((i+colorOffset)%parts+1)+')',stroke:'var(--tb-paper)','stroke-width':2};
    const from=point(center-arc/2,205),to=point(center+arc/2,205);
    const shape=parts===1?svg('circle',{r:205,...attrs}):
      svg('path',{d:'M0 0 L'+from+' A205 205 0 0 1 '+to+' Z',...attrs});
    wheel.append(shape);
    if(!n)continue;
    const title=entries[i].recipe.title;
    const [x,y,w,h]=layouts[n][i];
    const {size,lines}=fit(title,w,h);
    const text=svg('text',{'font-size':size,'text-anchor':'middle','data-title':title});
    text.style.transformOrigin=x+'px '+y+'px';
    lines.forEach((line,j)=>{
      const row=svg('tspan',{x,y:y+size*(.32+(j-(lines.length-1)/2)*1.14)});
      row.textContent=line;
      text.append(row);
    });
    wheel.append(text);
    if(selected&&i===0){
      const edge=parts===1?svg('circle',{r:194}):svg('path',{d:'M'+point(center-arc/2+2,194)+' A194 194 0 0 1 '+point(center+arc/2-2,194)});
      edge.setAttribute('stroke','var(--rim)');edge.setAttribute('stroke-width',5);edge.setAttribute('fill','none');
      wheel.append(edge);
    }
  }
  for(const r of [201,208])wheel.append(svg('circle',{r,stroke:'var(--rim)','stroke-width':1.5,fill:'none'}));
  for(let i=0;i<32;i++){
    const [cx,cy]=point(i*11.25,205);
    wheel.append(svg('circle',{cx,cy,r:i%4?1.5:3,fill:'var(--rim)'}));
  }
  disk.replaceChildren(wheel);
}
function cancelSpin(){
  animation?.cancel();animation=null;
  disk.querySelectorAll('text').forEach(t=>t.getAnimations().forEach(a=>a.cancel()));
  dialog.querySelector('.wheel-tools').inert=false;
  spin.removeAttribute('aria-busy');
}
function openEntry(entry){
  dialog.close();
  openRecipe(entry.recipe.id,entry.recipe.source);
}
function renderList(){
  if(!list.open||list.hidden||listRows.childElementCount)return;
  const fragment=document.createDocumentFragment();
  for(const entry of pool){
    const r=entry.recipe,button=document.createElement('button');
    button.type='button';
    button.onclick=()=>openEntry(entry);
    const addLine=(tag,text,kind='')=>{
      const el=document.createElement(tag);
      el.className=kind;el.textContent=text;button.append(el);
    };
    addLine('strong',r.title);
    addLine('small',[r.source==='custom'?'Мои рецепты':r.country,r.category].filter(Boolean).join(' · '));
    if(entry.used){
      if(entry.used.length)addLine('small','Совпало — '+entry.used.join(', '),'wheel-available');
      if(requirements(entry))addLine('small',requirements(entry),'wheel-missing');
      else addLine('small','Всё есть','wheel-available');
    }
    fragment.append(button);
  }
  listRows.append(fragment);
  listRows.scrollTop=0;
}
list.ontoggle=renderList;
function refresh(){
  cancelSpin();
  history.clear();choice=null;result.hidden=help.hidden=true;
  spin.hidden=help.hidden=list.hidden=byId('wheelModes').hidden=true;
  dialog.querySelector('.wheel-play').hidden=true;
  if(step!=='ready')return;
  optionsPanel.hidden=loading;
  if(loading){info.textContent='Подбираю блюда…';return;}
  const groups=matches();
  pool=groups[mode];
  const randomMode=mode==='any';
  for(const opt of category.options)opt.disabled=!!(meal&&opt.value&&!mealGroups[meal].includes(opt.value));
  byId('wheelModes').hidden=randomMode||!products.size;
  const filters=[];
  if(source.value!=='all')filters.push(source.selectedOptions[0].text);
  if(category.value)filters.push(category.selectedOptions[0].text);
  optionsPanel.querySelector('summary span').textContent=filters.join(' · ')||'Сборник и категория';
  dialog.querySelector('.wheel-play').hidden=!pool.length;
  dialog.classList.toggle('wheel-empty',!pool.length);
  for(const btn of modes){
    btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
    btn.querySelector('span').textContent=products.size?groups[btn.dataset.mode].length:'';
  }
  listRows.replaceChildren();
  list.hidden=!pool.length;
  if(!pool.length)list.open=false;
  list.querySelector('summary').textContent='Вся подборка · '+pluralDishes(pool.length);
  renderList();
  byId('wheelBasics').hidden=mode==='any';
  spin.disabled=!pool.length;
  spin.textContent='Крутить';spin.classList.remove('again');
  stage.hidden=step!=='play'||!pool.length;
  spin.hidden=!pool.length;
  if(pool.length){
    const text={
      any:'У каждого блюда равный шанс.',
      matched:'Совпал хотя бы один продукт.',
      ready:'Проверьте количество по рецепту.',
      near:'Не хватает одного или двух продуктов.'
    };
    info.textContent=text[mode]+(incomplete?' Часть каталога недоступна.':'');
  }else if(!groups.any.length){
    info.textContent=source.value==='custom'&&!meal&&!category.value?'Здесь пока нет личных рецептов с составом и шагами.':'Для этих фильтров нет блюд.';
    help.textContent='Показать все рецепты';help.hidden=false;
    help.onclick=()=>{category.value='';source.value='all';refresh();};
  }else if(!products.size){
    info.textContent='Введите продукты через запятую или отсканируйте штрихкод.';
  }else{
    const next=groups.matched.length?'matched':'any';
    info.textContent=mode==='ready'?'Нет блюд со всеми ингредиентами в наличии.':mode==='near'?'Нет блюд, для которых нужно докупить один или два продукта.':'Совпадений нет. Уточните названия продуктов или измените фильтры.';
    help.textContent=next==='matched'?'Все совпадения · '+pluralDishes(groups.matched.length):'Выбрать наугад';
    help.hidden=false;help.onclick=()=>switchMode(next);
  }
}
function announce(entry,silent=false){
  choice=entry;
  history.add(entry.id);
  const r=entry.recipe;
  byId('wheelWinner').textContent=r.title;
  byId('wheelMeta').textContent=[r.source==='custom'?'Мои рецепты':r.country,r.category,r.totalTime||r.time].filter(v=>v&&v!=='—').join(' · ');
  byId('wheelLacks').textContent=requirements(entry)||(entry.used?'Всё есть. Проверьте количество по рецепту.':'');
  result.hidden=false;
  spin.classList.add('again');
  spin.textContent='Крутить ещё';
  spin.disabled=pool.length===1;
  if(spin.disabled)spin.textContent='Единственный вариант';
  if(!silent&&spin.getBoundingClientRect().bottom>dialog.getBoundingClientRect().bottom)
    spin.scrollIntoView({block:'nearest'});
  if(!silent)vibe(18);
}
spin.onclick=async()=>{
  if(animation)return;
  if(mode!=='any')commit();
  if(!pool.length)return;
  if(step!=='play')showStep('play');
  if(history.size>=pool.length){
    history.clear();
    if(choice&&pool.length>1)history.add(choice.id);
  }
  const batch=sample(pool.filter(entry=>!history.has(entry.id)));
  const winner=batch[0],slot=random(batch.length);
  [batch[0],batch[slot]]=[batch[slot],batch[0]];
  result.hidden=true;
  spin.disabled=true;spin.classList.remove('again');
  spin.setAttribute('aria-busy','true');spin.textContent='Выбираем блюдо…';
  dialog.querySelector('.wheel-tools').inert=true;
  const turn=360*(4-slot/batch.length);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  paint(batch);
  const timing={duration:reduced?0:batch.length===1?700:2700,easing:'cubic-bezier(.18,.65,.14,1)',fill:'forwards'};
  const rotate=deg=>[{transform:'rotate(0deg)'},{transform:'rotate('+deg+'deg)'}];
  const motion=animation=disk.animate(rotate(turn),timing);
  // Keep labels upright while their sectors turn.
  for(const label of disk.querySelectorAll('text'))label.animate(rotate(-turn),timing);
  try{await motion.finished;}catch{return;}
  if(!dialog.open||motion!==animation)return;
  cancelSpin();
  paint(batch.slice(slot).concat(batch.slice(0,slot)),true,slot);
  announce(winner);
};
byId('wheelRecipe').onclick=()=>{
  if(choice)openEntry(choice);
};
byId('wheelPlan').onclick=()=>{
  if(!choice)return;
  const r=choice.recipe;
  dialog.close();
  planRecipe(r,r.source,1,meal||null,true);
};
async function openWheel(){
  if(dialog.open)return;
  flushMealDraftBeforeNavigation();
  const ticket=++generation;
  if(!initialized){
    add([...(state.pantryTags||[]),byId('pantryInput').value].join(','));
    initialized=true;
  }
  drawTags();
  hideHints();
  optionsPanel.open=false;
  list.open=false;list.hidden=true;
  loading=true;dialog.setAttribute('aria-busy','true');
  stage.hidden=spin.hidden=result.hidden=help.hidden=true;
  byFood=false;meal='';mode='any';category.value='';source.value='all';input.value='';
  showStep('paths');
  dialog.showModal();
  dialog.scrollTop=0;
  const [ready]=await Promise.all([ensureRecipeSearchIndex().catch(()=>false),document.fonts.load('600 18px Lora','Блюдо').catch(()=>{})]);
  if(!dialog.open||ticket!==generation)return;
  loading=false;incomplete=!ready;
  dialog.removeAttribute('aria-busy');
  collect();refresh();
  if(step==='food'&&input.value)showHints();
  if(cloudUser&&cloudLibraryLoadedForUser!==cloudUser.id){
    ensureCloudLibraryLoaded({silent:true}).then(async()=>{
      if(animation)await animation.finished.catch(()=>{});
      if(ticket!==generation||!dialog.open)return;
      collect();if(step!=='play')refresh();
    }).catch(()=>{});
  }
}
const lights=dialog.querySelector('.wheel-lights');
for(let i=0;i<32;i++){
  const lamp=document.createElement('i');
  lamp.style.setProperty('--angle',i*11.25+'deg');
  lights.append(lamp);
}
byId('wheelCamera').append(byId('homeScan').querySelector('svg').cloneNode(true));
byId('wheelCamera').onclick=()=>{
  commit();
  window.productScan.quick(null,text=>{
    if(!dialog.open)return;
    const key=keyOf(text);
    if(key)products.set(key,text);
    changedProducts();
  });
};
byId('navWheel').onclick=openWheel;
byId('wheelClose').onclick=()=>dialog.close();
dialog.onclose=()=>{generation++;cancelSpin();};
window.tableBookWheel={back:previous,reset(){
  generation++;cancelSpin();dialog.close();initialized=false;
  list.open=false;list.hidden=true;listRows.replaceChildren();
  for(const btn of modes)btn.querySelector('span').textContent='';
  products.clear();history.clear();rows=[];pool=[];choice=null;
  productMode='matched';mode='any';suggestions=[];hideHints();
  category.value='';source.value='all';input.value='';basics.checked=true;
  for(const id of ['wheelTags','wheelSuggestions','wheelWinner','wheelMeta','wheelLacks','wheelDisk'])byId(id).replaceChildren();
}};
})();
