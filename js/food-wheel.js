// Local recipe picker. Every eligible recipe has one equal sector.
(() => {
'use strict';
const byId=id=>document.getElementById(id);
const dialog=byId('foodWheel'),input=byId('wheelInput'),tags=byId('wheelTags'),source=byId('wheelSource');
const category=byId('wheelCategory'),basics=byId('wheelBasics').querySelector('input');
const stage=byId('wheelStage'),disk=byId('wheelDisk'),spin=byId('wheelSpin');
const info=byId('wheelInfo'),result=byId('wheelResult'),help=byId('wheelHelp');
const list=byId('wheelList'),listRows=byId('wheelRows');
const optionsPanel=byId('wheelOptions'),pantry=byId('wheelPantry'),hints=byId('wheelSuggestions');
const kinds=byId('wheelKinds');
const selectedCategories=new Set();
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
    if(source.value!=='all'&&source.value!==recipe.source)continue;
    // Explicit categories form a union. Meal defaults apply only for «Любое».
    if(selectedCategories.size){
      if(!selectedCategories.has(recipe.category))continue;
    }else if(meal&&!mealGroups[meal].includes(recipe.category))continue;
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
  // Keep the selection even when a refresh temporarily leaves a category empty.
  for(const name of selectedCategories)categories.add(name);
  const ordered=orderedCategories([...categories].map(category=>({category})));
  const choices=ordered.map(name=>[name,name==='Горячие блюда'?'Горячее':name]);
  makeFilter(category,[...choices,['','Любое']]);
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
  button.onclick=()=>{meal=key;showStep('meal');};
  meals.append(button);
}
function showStep(value){
  step=dialog.dataset.step=value;
  const ready=value==='ready',playing=value==='play',asking=value==='meal',entering=value==='food';
  back.hidden=value==='paths';
  byId('wheelStep').textContent=byFood?({meal:'Шаг 1 из 3',food:'Шаг 2 из 3',ready:'Шаг 3 из 3'}[value]||''):'';
  byId('wheelQuestion').textContent=({paths:'Как выберем блюдо?',meal:'Какой приём пищи планируете?',food:'Что есть дома?',ready:'Что крутим?'}[value]||'');
  byId('wheelPaths').hidden=value!=='paths';
  meals.hidden=!asking;
  for(const btn of meals.children)btn.setAttribute('aria-pressed',String(meal===btn.dataset.meal));
  byId('wheelSummary').textContent=asking?(meal?'По умолчанию — '+mealGroups[meal].join(' · '):'Все категории') :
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
const sources=[['all','Все рецепты'],['custom','Мои рецепты'],['base','Кухни мира']];
function toggleCategory(value){
  if(!value)selectedCategories.clear();
  else if(selectedCategories.has(value))selectedCategories.delete(value);
  else selectedCategories.add(value);
  refresh();
}
function makeFilter(group,items){
  const buttons=items.map(([value,label])=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.value=value;
    button.textContent=label;
    if(group===category)button.insertAdjacentHTML('afterbegin',chapterArt(value));
    button.onclick=()=>{
      if(group===category)return toggleCategory(value);
      if(source.value===value)return;
      source.value=value;
      refresh();
    };
    return button;
  });
  group.replaceChildren(...buttons);
}
function syncFilters(){
  for(const group of [source,category]){
    for(const button of group.children){
      const key=button.dataset.value;
      const active=group===source?key===source.value:
        (key?selectedCategories.has(key):!selectedCategories.size);
      button.setAttribute('aria-pressed',String(active));
    }
  }
}
makeFilter(source,sources);
source.value='all';
basics.onchange=()=>refresh();
function random(n){
  const limit=4294967296-4294967296%n;
  const value=new Uint32Array(1);
  do{crypto.getRandomValues(value);}while(value[0]>=limit);
  return value[0]%n;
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
// Festive decorations never encode a recipe's name or category.
const ornamentDefs=`
  <linearGradient id="tb-satin" x2="0.9" y2="1">
    <stop stop-color="#ffeac1"/><stop offset=".45" stop-color="#eeb763"/><stop offset=".7" stop-color="#be7939"/><stop offset="1" stop-color="#fbd488"/>
  </linearGradient>
  <radialGradient id="tb-berry" cx=".28" cy=".2" r=".87">
    <stop stop-color="#ffab8b"/><stop offset=".5" stop-color="#dc6253"/><stop offset="1" stop-color="#9d3038"/>
  </radialGradient>
  <linearGradient id="tb-fir" x2=".8" y2="1">
    <stop stop-color="#9fcdb1"/><stop offset=".5" stop-color="#52927a"/><stop offset="1" stop-color="#226356"/>
  </linearGradient>
  <g id="tb-present">
    <rect x="-24" y="-13" width="48" height="41" rx="4" fill="url(#tb-berry)"/>
    <path d="M-23-8H23V0H-23Z" fill="#912b27" opacity=".3"/>
    <rect x="-27" y="-15" width="54" height="11" rx="3" fill="#ee7660"/>
    <path d="M-5-15H5V28H-5Z" fill="url(#tb-satin)"/>
    <path d="M0-15C-28-12-19-39-8-27L0-15C9-42 32-19 0-15ZM-4-15L-15-6M3-15L14-7" fill="none" stroke="url(#tb-satin)" stroke-width="5"/>
    <path d="M-17 5l2 4 4 2-4 2-2 4-2-4-4-2 4-2ZM15 15l4 4-4 4-4-4Z" fill="#ffdd9c"/>
  </g>
  <g id="tb-tree">
    <path d="M-5 17H5V30H-5Z" fill="#af6743"/>
    <path d="M0-27L-18-6H-11L-22 8H-14L-27 23Q0 28 27 23L14 8H22L11-6H18Z" fill="url(#tb-fir)" stroke="#276653" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M-15-7Q-2-3 15-7M-19 7Q1 13 19 7M-22 22Q0 27 22 22" fill="none" stroke="#fff1cd" stroke-width="3" stroke-linecap="round"/>
    <path d="M0-34l3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z" fill="url(#tb-satin)"/>
    <g fill="#f88567"><circle cx="-5" cy="0" r="3"/><circle cx="7" cy="15" r="3"/></g>
  </g>
  <g id="tb-cookie" stroke-linejoin="round">
    <path id="tb-star" d="M0-29L9-10 30-8 15 7 19 28 0 18-19 28-15 7-30-8-9-10Z" fill="url(#tb-satin)" stroke="#b8743c" stroke-width="4"/>
    <path d="M0-21L6-7 22-5 11 6 14 20 0 13-14 20-11 6-22-5-6-7Z" stroke="#fff8e2" stroke-width="3" fill="none"/>
    <circle r="5" fill="#c44938"/>
  </g>
  <g id="tb-bauble">
    <circle cy="-24" r="6" stroke="#cb943e" stroke-width="2.5" fill="none"/>
    <rect x="-9" y="-21" width="18" height="9" rx="2" fill="url(#tb-satin)"/>
    <circle cy="7" r="23" fill="url(#tb-berry)"/>
    <path d="M0-10V24M-15-1L15 15M-15 15L15-1M-5-6L0 0 5-6M-5 20L0 14 5 20M-14 5L-7 3-9-4M14 9L7 11 9 18M-14 9L-7 11-9 18M14 5L7 3 9-4" stroke="#fff2cc" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </g>
  <g id="tb-mug">
    <path d="M16-5C37-10 35 14 16 15" fill="none" stroke="#51917b" stroke-width="6"/>
    <path d="M-25-10H18Q20 26 3 26H-11Q-26 26-25-10" fill="url(#tb-fir)"/>
    <ellipse cx="-3.5" cy="-10" rx="21" ry="5" fill="#83492f" stroke="#eed4a7" stroke-width="3"/>
    <path d="M-14-19q-4-4 1-10M-4-18q4-6 0-13M5-18q-3-7 1-10" stroke="#c69a72" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M-4 18C-26 4-7-3-4 6 0-3 17 4-4 18" fill="#fff3cf"/>
  </g>
  <g id="tb-bell">
    <circle cy="21" r="7" fill="#c3803c"/>
    <path d="M-23 19C-12 8-24-16 0-16S12 8 23 19Z" fill="url(#tb-satin)" stroke="#cc8c47" stroke-width="2"/>
    <path d="M-10 9Q-11-3-6-7" stroke="#fff1bd" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="-25" y="16" width="50" height="7" rx="3.5" fill="url(#tb-satin)"/>
    <path d="M0-17C-23-38-25-6 0-17 23-38 25-6 0-17" fill="#ca524a" stroke="#c44c46" stroke-width="4"/>
    <circle cy="-17" r="5" fill="#fa9a73"/>
  </g>
`;
const motifs=['present','tree','cookie','bauble','mug','bell'];
const again=byId('wheelAgain');
const duration=byId('wheelDuration'),seconds=byId('wheelSeconds');
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
// Keep a separate preference for reduced motion. A system change shouldn't
// switch animation on just because the user previously chose a longer spin.
const timingKey=()=>motionPreference.matches?'tb.wheel.reducedSeconds':'tb.wheel.seconds';
function displayDuration(){
  const time=duration.valueAsNumber;
  seconds.textContent=time?time+' с':'Выкл.';
  duration.setAttribute('aria-valuetext',time?time+' '+plural(time,['секунда','секунды','секунд']):'Без вращения');
}
function loadDuration(){
  let stored;
  try{stored=localStorage.getItem(timingKey());}catch{}
  duration.value=/^(?:[0-9]|10)$/.test(stored)?stored:motionPreference.matches?'0':'3';
  displayDuration();
}
duration.oninput=()=>{
  displayDuration();
  try{localStorage.setItem(timingKey(),duration.value);}catch{}
};
motionPreference.addEventListener?.('change',loadDuration);
loadDuration();
let angle=0;
function paint(count){
  angle=0;
  disk.style.transform='rotate(0deg)';
  stage.dataset.size=count;
  stage.classList.toggle('dense',count>32);
  const dense=count>32,arc=360/count;
  const wheel=svg('svg',{viewBox:'-220 -220 440 440',role:'img','aria-label':'Колесо из '+count+' '+plural(count,['сектора','секторов','секторов'])});
  const defs=svg('defs',{});
  defs.innerHTML=ornamentDefs;
  wheel.append(defs);
  const mark=(kind,attrs)=>wheel.appendChild(svg(kind,attrs));
  const ring=(r,stroke,width)=>mark('circle',{r,stroke,'stroke-width':width,fill:'none'});
  mark('circle',{r:220,fill:'var(--face)'});
  const edge=arc/2;
  const inner=dense?171:94;
  const shape='M'+point(-edge,inner)+' L'+point(-edge,218)+' A218 218 0 0 1 '+point(edge,218)+
    ' L'+point(edge,inner)+' A'+inner+' '+inner+' 0 0 0 '+point(-edge,inner)+' Z';
  const stripe=['ivory','gold','ivory','pine','ivory','red'];
  for(let i=0;i<count;i++){
    const tone=dense?(i===count-1&&count%2?'pine':stripe[i%6]):(i%2?'tint':'ivory');
    const sector=mark(count===1?'circle':'path',{
      ...(count===1?{r:218}:{d:shape}),
      transform:'rotate('+i*arc+')',class:'wheel-sector '+tone
    });
    if(dense){
      sector.setAttribute('stroke','currentColor');
      sector.setAttribute('stroke-width','.45');
    }else if(count>1){
      mark('path',{d:'M'+point(i*arc-edge,98)+' L'+point(i*arc-edge,214),
        stroke:'var(--seam)','stroke-width':1.4,'stroke-dasharray':'2 3'});
    }
  }
  if(dense){
    mark('circle',{r:172,fill:'var(--face)'});
    ring(172,'var(--gold-line)',2);
  }
  // With very narrow slices the pictures form a decorative inner wreath.
  const icons=dense?10:count,scale=dense ? .92 : Math.min(1.17,12/count);
  for(let i=0;i<icons;i++){
    const a=360*i/icons;
    const g=mark('g',{transform:'rotate('+a+')'});
    const pos=dense?-135:count>16?-159:-166;
    g.append(svg('use',{href:'#tb-'+motifs[i%motifs.length],transform:'translate(0 '+pos+') scale('+scale+')'}));
    if(!dense&&count<=16){
      const label=svg('text',{x:0,y:-108,'text-anchor':'middle','font-size':count>12?17:20});
      label.textContent=String(i+1).padStart(2,'0');
      g.append(label);
    }
    if(!dense&&count<=8){
      for(const x of [-36,36]){
        g.append(svg('path',{transform:'translate('+x+' -139)',d:'M0-7L2-2 6 0 2 2 0 7-2 2-6 0-2-2Z',fill:'var(--gold-line)'}));
      }
    }
  }
  if(count<=4){
    for(let i=0;i<16;i++){
      const delta=Math.abs(((i*22.5+edge)%arc)-edge);
      if(delta<30||(count>1&&edge-delta<10))continue;
      const [x,y]=point(i*22.5,i%2?175:132);
      mark('path',{d:'M-10 0H10 M0-10V10 M-7-7L7 7 M-7 7L7-7',transform:'translate('+x+' '+y+')',
        stroke:'var(--gold-line)','stroke-linecap':'round','stroke-width':2,opacity:.65});
    }
  }
  ring(217,'var(--gold-line)',3);
  ring(95,'var(--gold-line)',1.5);
  disk.replaceChildren(wheel);
}
function highlight(slot){
  const sectors=disk.querySelectorAll('.wheel-sector');
  sectors[slot].classList.add('landed');
  stage.classList.add('landed');
}
function cancelSpin(){
  animation?.cancel();animation=null;
  stage.removeAttribute('aria-busy');
  duration.disabled=false;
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
  spin.hidden=list.hidden=byId('wheelModes').hidden=true;
  dialog.querySelector('.wheel-play').hidden=true;
  const hint=byId('wheelKindHint');
  kinds.hidden=step!=='ready'||loading;
  if(step!=='ready')return;
  optionsPanel.hidden=loading;
  if(loading){info.textContent='Подбираю блюда…';return;}
  const groups=matches();
  pool=groups[mode];
  const randomMode=mode==='any';
  syncFilters();
  byId('wheelModes').hidden=randomMode||!products.size;
  optionsPanel.querySelector('summary span').textContent=source.value==='all'
    ?(randomMode?'Сборник рецептов':'Сборник и базовые продукты')
    :sources.find(([key])=>key===source.value)[1];
  const count=selectedCategories.size;
  hint.textContent=count>1?'Выбрано '+count+' '+plural(count,['категория','категории','категорий']):'Можно выбрать несколько категорий';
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
  spin.textContent='Крутить';
  stage.hidden=step!=='play'||!pool.length;
  spin.hidden=!pool.length;
  if(pool.length){
    const text={
      any:'У каждого блюда равный шанс.',
      matched:'Совпал хотя бы один продукт.',
      ready:'Проверьте количество по рецепту.',
      near:'Не хватает одного или двух продуктов.'
    };
    info.textContent=(randomMode&&byFood?'Продукты не учитываются.':text[mode])+(incomplete?' Часть каталога недоступна.':'');
    if(randomMode&&byFood){
      help.hidden=false;help.textContent='Вернуть подбор по продуктам';
      help.onclick=()=>switchMode(productMode);
    }
  }else if(!groups.any.length){
    info.textContent=source.value==='custom'&&!meal&&!selectedCategories.size?'Здесь пока нет личных рецептов с составом и шагами.':'Для этих фильтров нет блюд.';
    help.textContent=selectedCategories.size?'Сбросить категории':'Все сборники';help.hidden=false;
    help.onclick=()=>{if(selectedCategories.size)selectedCategories.clear();else source.value='all';refresh();};
  }else if(!products.size){
    info.textContent='Введите продукты через запятую или отсканируйте штрихкод.';
  }else{
    const next=groups.matched.length?'matched':'any';
    info.textContent=mode==='ready'?'Нет блюд со всеми ингредиентами в наличии.':mode==='near'?'Нет блюд, для которых нужно докупить один или два продукта.':'Совпадений нет. Уточните названия продуктов или измените фильтры.';
    help.textContent=next==='matched'?'Все совпадения · '+pluralDishes(groups.matched.length):'Выбрать без учёта продуктов';
    help.hidden=false;help.onclick=()=>switchMode(next);
  }
}
function announce(entry){
  choice=entry;
  history.add(entry.id);
  const r=entry.recipe;
  byId('wheelWinner').textContent=r.title;
  byId('wheelMeta').textContent=[r.source==='custom'?'Мои рецепты':r.country,r.category,r.totalTime||r.time].filter(v=>v&&v!=='—').join(' · ');
  byId('wheelLacks').textContent=requirements(entry)||(entry.used?'Всё есть. Проверьте количество по рецепту.':'');
  result.hidden=false;
  again.disabled=pool.length===1;
  again.textContent=again.disabled?'★':'Ещё';
  again.setAttribute('aria-label',again.disabled?'Единственное блюдо':'Крутить ещё');
  if(result.getBoundingClientRect().bottom>dialog.getBoundingClientRect().bottom)
    result.scrollIntoView({block:'nearest'});
  vibe(18);
}
async function startSpin(){
  if(animation||!pool.length||!dialog.open)return;
  if(step==='ready'){
    showStep('play');
    spin.hidden=true;
    paint(pool.length);
  }else if(step!=='play'||pool.length===1)return;
  if(history.size>=pool.length){
    history.clear();
    if(choice)history.add(choice.id);
  }
  // Each sector keeps its recipe index across spins. Only unseen entries
  // participate in the next draw, until the whole collection has had a turn.
  const availableSlots=[];
  pool.forEach((entry,index)=>{if(!history.has(entry.id))availableSlots.push(index);});
  const slot=availableSlots[random(availableSlots.length)];
  stage.classList.remove('landed');
  disk.querySelector('.landed')?.classList.remove('landed');
  result.hidden=true;
  byId('wheelWinner').textContent=byId('wheelMeta').textContent=byId('wheelLacks').textContent='';
  again.disabled=true;
  again.textContent='···';
  byId('wheelTotal').textContent=pluralDishes(pool.length);
  again.setAttribute('aria-label','Выбираем блюдо');
  stage.setAttribute('aria-busy','true');
  dialog.scrollTop=0;
  const target=(360-slot*360/pool.length)%360;
  const time=duration.valueAsNumber;
  duration.disabled=true;
  const turn=angle+360*Math.max(1,Math.round(time*.9))+(target-angle+360)%360;
  const motion=animation=disk.animate([{transform:'rotate('+angle+'deg)'},{transform:'rotate('+turn+'deg)'}],
    {duration:time*1000,easing:'cubic-bezier(.14,.46,.21,1)',fill:'forwards'});
  try{await motion.finished;}catch{return;}
  if(!dialog.open||motion!==animation)return;
  angle=target;
  disk.style.transform='rotate('+target+'deg)';
  cancelSpin();
  highlight(slot);
  if(pool.length>32)byId('wheelTotal').textContent=(slot+1)+' / '+pool.length;
  announce(pool[slot]);
}
spin.onclick=again.onclick=startSpin;
byId('wheelRecipe').onclick=()=>{
  if(choice)openEntry(choice);
};
byId('wheelPlan').onclick=()=>{
  if(!choice)return;
  const r=choice.recipe;
  dialog.close();
  planRecipe(r,r.source,r.servings||1,meal||null,true);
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
  byFood=false;meal='';mode='any';selectedCategories.clear();source.value='all';input.value='';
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
for(let i=0;i<28;i++){
  const lamp=document.createElement('i');
  lamp.style.setProperty('--angle',i*360/28+'deg');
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
  category.replaceChildren();selectedCategories.clear();source.value='all';input.value='';basics.checked=true;
  for(const id of ['wheelTags','wheelSuggestions','wheelWinner','wheelMeta','wheelLacks','wheelDisk'])byId(id).replaceChildren();
}};
})();
