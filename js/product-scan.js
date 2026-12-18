// Check the local library before requesting a public catalog lookup.
(() => {
'use strict';
const el=id=>document.getElementById(id);
const form=el('labelForm'), field=name=>form.elements.namedItem(name);
const codeBox=el('barcodeInput'), unit=el('labelUnit'), message=el('codeMessage'), choices=el('codeChoices');
// Move the same form into a native dialog so the underlying day and scroll position stay intact.
const popup=document.createElement('dialog'),place=document.createComment('label form');
form.before(place);
popup.id='quickScan';
popup.setAttribute('aria-labelledby','quickScanTitle');
popup.innerHTML='<header><strong id="quickScanTitle"></strong><button class="btn ghost" type="button" aria-label="Закрыть сканер" autofocus>×</button></header>';
document.body.append(popup);
let scanSlot=null,ingredientCallback=null;
function quick(slot=null,onIngredient=null){
  if(popup.open)return;
  if(!form.hidden&&hasValues()&&!confirm('Начать сканирование? Несохранённые поля продукта будут очищены.'))return;
  if(slot)flushMealDraftBeforeNavigation();
  scanSlot=slot;
  el('quickScanTitle').textContent=slot?'Сканер · '+MEAL_SLOTS.find(([key])=>key===slot)[1]:'Сканировать продукт';
  ingredientCallback=onIngredient;
  popup.classList.toggle('wheel-scan',!!onIngredient);
  if(onIngredient)el('quickScanTitle').textContent='Продукт для колеса';
  popup.append(form);
  popup.showModal();
  openLabelForm();
  popup.scrollTop=0;
  live();
  if(cloudUser)ensureCloudLibraryLoaded({silent:true}).catch(()=>{});
}
function endQuick(){
  if(form.parentNode!==popup)return;
  scanSlot=ingredientCallback=null;
  popup.classList.remove('wheel-scan');
  popup.close();
  place.after(form);
}
popup.querySelector('button').onclick=closeLabelForm;
popup.oncancel=e=>{e.preventDefault();closeLabelForm();};
el('homeScan').onclick=()=>quick();
const keys=['kcal','protein','fat','carbs'], captions=['Ккал','Белки','Жиры','Углеводы'];
const root=new URL('./assets/scan/',document.baseURI).href;
const sourceURL=window.Capacitor?.isNativePlatform?.()?'https://www.table-book.ru/':document.baseURI;
const scripts=new Map();
function library(name){
  if(!scripts.has(name))scripts.set(name,new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=root+name;
    script.onload=resolve;
    script.onerror=()=>{scripts.delete(name);reject(new Error(name));};
    document.head.append(script);
  }));
  return scripts.get(name);
}
function valid(s){
  return /^(?:[0-9]{8}|[0-9]{12,14})$/.test(s)&&new Set(s).size>1&&
    [...s].reverse().reduce((sum,d,i)=>sum+d*(i%2?3:1),0)%10===0;
}
const codeValue=()=>codeBox.value.replace(/\s/g,'');
let manifestPromise,dbPromise;
function manifest(){
  return manifestPromise??=fetch('./data/barcodes.json?v=20261216').then(r=>{
    if(!r.ok)throw Error('index');
    return r.json();
  }).catch(e=>{manifestPromise=null;throw e;});
}
function database(){
  return dbPromise??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('table-book-public-gtin',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('shards');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function cache(op,key,bytes){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('shards',op==='get'?'readonly':'readwrite');
    const store=tx.objectStore('shards');
    const req=op==='put'?store.put(bytes,key):op==='getAllKeys'?store.getAllKeys():store.get(key);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error);
  });
}
async function digest(bytes){
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
async function shard(version,hash,required=false,signal){
  const stored=await cache('get',hash).catch(()=>null);
  if(stored&&await digest(stored)===hash)return stored;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
  const stop=()=>controller.abort();
  signal?.addEventListener('abort',stop);
  try{
    const url=new URL('catalog/'+version+'/'+hash.slice(0,20)+'.bin',sourceURL);
    const res=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('catalog');
    const bytes=await res.arrayBuffer();
    if(await digest(bytes)!==hash)throw Error('integrity');
    try{await cache('put',hash,bytes);}catch(e){if(required)throw e;}
    return bytes;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
}
async function part(index,name,code){
  const group=index[name].filter(([first])=>first<=code).pop();
  if(!group)return null;
  const [,hash,blocks]=group;
  let start=0,end=0;
  for(const [first,len] of blocks){
    if(first>code)break;
    start=end;end+=len;
  }
  const bytes=await shard(index.version,hash);
  const stream=new Blob([bytes.slice(start,end)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const text=await new Response(stream).text();
  const line=text.split('\n').find(x=>x.startsWith('["'+code+'",'));
  return line?JSON.parse(line):null;
}
let transfer;
el('scanTools').querySelector('details').ontoggle=async event=>{
  if(!event.target.open||transfer)return;
  try{
    const index=await manifest(),saved=new Set(await cache('getAllKeys'));
    if(!transfer&&[...index.products,...index.review].every(([,hash])=>saved.has(hash))){
      el('downloadCodes').textContent='Проверить сохранённую базу';
      el('downloadStatus').textContent='Вся база сохранена на устройстве.';
    }
  }catch{}
};
el('downloadCodes').onclick=async()=>{
  if(transfer){transfer.abort();return;}
  const button=el('downloadCodes'),info=el('downloadStatus');
  const controller=transfer=new AbortController();
  button.textContent='Приостановить';
  info.textContent='Проверяю сохранённые части…';
  let complete=false;
  try{
    const index=await manifest();
    const todo=[...index.products,...index.review];
    let size=0;
    async function run(){
      while(todo.length&&!controller.signal.aborted){
        const [,hash]=todo.shift();
        const bytes=await shard(index.version,hash,true,controller.signal);
        if(controller.signal.aborted)return;
        size+=bytes.byteLength;
        info.textContent=(size/1e6).toFixed(1)+' из '+(index.bytes/1e6).toFixed(1)+' МБ';
      }
    }
    await Promise.all([run(),run(),run()]);
    complete=size===index.bytes;
    info.textContent=complete?'Вся база сохранена на устройстве.':'Загрузка приостановлена.';
  }catch(e){
    info.textContent=controller.signal.aborted?'Загрузка приостановлена.':'Проверьте интернет и свободное место. Скачанные части сохранятся.';
    controller.abort();
  }finally{
    transfer=null;
    button.textContent=complete?'Проверить сохранённую базу':'Продолжить загрузку';
  }
};
let sequence=0,origin='',matched='',camera,frameTimer,photoURL,worker;
function stopCamera(){
  clearTimeout(frameTimer);
  resetViewfinder();
  camera?.getTracks().forEach(t=>t.stop());
  camera=null;
  el('cameraPreview').srcObject=null;
  el('cameraLight').hidden=true;
  el('cameraLight').setAttribute('aria-pressed','false');
  el('cameraBox').hidden=el('nativeCode').hidden=true;
}
function pause(){
  ++sequence;stopCamera();
  el('cancelDigits').hidden=true;
  worker?.terminate();worker=null;
  if(!el('labelPreview').hidden&&el('applyLabel').disabled)closePhoto();
}
function closePhoto(){
  if(photoURL)URL.revokeObjectURL(photoURL);
  photoURL=null;el('labelPhoto').removeAttribute('src');
  el('labelPreview').hidden=true;
  el('photoText').textContent=el('ocrMessage').textContent='';
  el('photoValues').replaceChildren();el('photoAmount').value='';
  el('photoAmount').disabled=true;
}
function shareOptions(){
  el('shareProduct').checked=false;
  el('shareNote').hidden=true;
  el('shareBox').hidden=!cloudUser||!!ingredientCallback||!valid(codeValue());
}
el('shareProduct').onchange=()=>{el('shareNote').hidden=!el('shareProduct').checked;};
function check(required=true){
  shareOptions();
  el('labelCheck').hidden=!required;
  el('labelVerified').required=required;
  el('labelVerified').checked=false;
}
function reset(){
  pause();closePhoto();check(false);markMissing(false);
  el('waterValues').hidden=true;
  el('wheelScanResult').hidden=true;
  el('wheelIngredient').value='';
  matched=origin=message.textContent='';
  choices.replaceChildren();codeBox.readOnly=false;
  el('labelVersion').hidden=true;
  el('useCamera').hidden=el('takeCode').hidden=el('barcodeFile').hidden=el('lookupCode').hidden=false;
  el('labelLegend').textContent='Пищевая ценность на 100 г';
}
// The catalog title for this SKU ends in "0.75" without a unit.
// https://shop.assortyidey.ru/catalog/group_47398/product_53874/
const verifiedPacks=new Map([['4607093920107',{size:750,unit:'ml'}]]);
function parsePack(text){
  const value=String(text||'').trim().toLowerCase();
  const match=value.match(/^(?:(\d{1,3})\s*[xх×*]\s*)?(\d+(?:[.,]\d+)?)\s*(кг|kg|г|гр|g|л|l|cl|сл|мл|ml)\.?(?:\s*[xх×*]\s*(\d{1,3}))?$/u);
  if(!match||match[1]&&match[4])return null;
  const u=match[3],unit=/^(кг|kg|г|гр|g)$/.test(u)?'g':'ml';
  const factor=/^(кг|kg|л|l)$/.test(u)?1000:/^(сл|cl)$/.test(u)?10:1;
  const size=Number((Number(match[2].replace(',','.'))*factor*Number(match[1]||match[4]||1)).toFixed(4));
  return size>=.01&&size<=1e6?{size,unit}:null;
}
function packageFrom(code,qty,title){
  const known=parsePack(qty)||verifiedPacks.get(code);
  if(known)return known;
  // Only an unambiguous trailing quantity. Never treat a nutrition basis as a pack.
  const text=String(title||'').trim();
  if(qty||/(?:на|per)\s*\d|\d\s*(?:[xх×*/+-]|\s\d)|\d\s*(?:к?г|k?g|м?л|m?l)\s+\d/iu.test(text))return null;
  return parsePack(text.match(/(?:^|\s)(\d+(?:[.,]\d+)?\s*[a-zа-я]{1,2}\.?)$/iu)?.[1]);
}
function packSize(item){
  if(!item?.labelProduct)return 0;
  if(Object.hasOwn(item,'packageSize'))return Number(item.packageSize)||0;
  const pack=packageFrom(item.barcode,'',item.title);
  return pack?.unit===(item.labelUnit||'g')?pack.size:0;
}
const sizeField=field('packageSize'),amount=field('weight');
function summary(value,total,measureUnit){
  if(!value||!(total>0)||keys.some(k=>value[k]==null||value[k]===''||!Number.isFinite(Number(value[k]))))return '';
  const n=scaleMacros(value,total/100);
  return fmt(total)+(measureUnit==='ml'?' мл':' г')+' · '+fmt(n.kcal)+' ккал · Б '+fmt(n.protein)+' · Ж '+fmt(n.fat)+' · У '+fmt(n.carbs);
}
function fractions(box,input,getSize){
  for(const [text,divisor] of [['¼',4],['½',2],['Вся упаковка',1]]){
    const button=document.createElement('button');
    button.type='button';button.className='btn ghost';button.textContent=text;
    button.setAttribute('aria-label',divisor===4?'Четверть упаковки':divisor===2?'Половина упаковки':text);
    button.onclick=()=>{
      input.value=String(Number((getSize()/divisor).toFixed(4)));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    };
    box.append(button);
  }
}
fractions(el('packActions'),amount,()=>sizeField.valueAsNumber);
function updateAmount(){
  el('packActions').hidden=!(sizeField.valueAsNumber>0);
  el('amountSummary').textContent=summary(Object.fromEntries(keys.map(k=>[k,field(k).value])),amount.valueAsNumber,unit.value);
}
const missingLink=el('fillMissing');
const productFields=['title','packageSize','weight',...keys].map(field);
const fieldNames={title:'название',weight:'порцию',kcal:'калорийность',protein:'белки',fat:'жиры',carbs:'углеводы'};
let showMissing=false;
function markMissing(enabled=true){
  showMissing=enabled;
  const required=[];
  for(const input of productFields){
    const missing=enabled&&!input.value.trim();
    input.classList.toggle('scan-missing',missing);
    if(input.required){
      if(missing){
        input.setAttribute('aria-invalid','true');
        input.placeholder='Заполните';
        required.push(input);
      }else{
        input.removeAttribute('aria-invalid');
        input.removeAttribute('placeholder');
      }
    }
  }
  missingLink.hidden=!required.length;
  if(required.length){
    const text=required.length>2?'К незаполненным полям':'Указать '+required.map(input=>fieldNames[input.name]).join(' и ');
    if(missingLink.textContent!==text)missingLink.textContent=text;
  }
}
missingLink.onclick=()=>{
  const first=form.querySelector('input.scan-missing:required');
  if(!first)return;
  first.focus({preventScroll:true});
  first.scrollIntoView({block:'center'});
};
form.addEventListener('input',event=>{
  updateAmount();
  if(showMissing&&productFields.includes(event.target))markMissing();
});
function measure(){
  el('amountLabel').textContent=unit.value==='ml'?'Сколько выпила, мл':'Сколько съела, г';
  updateAmount();
  el('labelLegend').textContent='Пищевая ценность на 100 '+(unit.value==='ml'?'мл':'г');
}
function open(item){
  form.querySelector('.amount-box').hidden=popup.open;
  el('guestProduct').hidden=!!cloudUser;
  shareOptions();
  form.querySelector('[type=submit]').textContent=scanSlot?'Сохранить и указать порцию':popup.open?'Сохранить в «Мои продукты»':'Сохранить';
  if(!item){measure();return;}
  sizeField.value=packSize(item)||'';
  unit.value=item.labelUnit||'g';measure();
  codeBox.value=matched=item.barcode||'';
  shareOptions();
  if(matched){
    codeBox.readOnly=true;
    el('useCamera').hidden=el('takeCode').hidden=el('barcodeFile').hidden=el('lookupCode').hidden=true;
    message.textContent='Продукт из вашей коллекции.';
  }
  el('labelVersion').hidden=false;
}
function action(text,fn){
  const b=document.createElement('button');
  b.type='button';b.className='btn ghost';b.textContent=text;b.onclick=fn;choices.append(b);
}
function hasValues(){return ['title',...keys].some(k=>field(k).value!=='');}
function lookupReady(){
  if(!hasValues()||form.dataset.editId)return true;
  return confirm('Начать новый поиск? Несохранённые поля продукта будут очищены.');
}
function plainWater(title,brand){
  const clean=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
  const name=clean(title).replace(/\s+\d+(?:[.,]\d+)?\s*(?:л|мл|ml|l)$/,'');
  // Strict names only. Do not infer nutrition from a substring like «вода».
  const plain=/^(?:вода(?: питьевая| минеральная)?(?: негазированная| газированная| без газа)?|(?:plain |drinking |spring |mineral |still |sparkling )?water)$/;
  return (plain.test(name)&&!brand)||(!brand&&/^вода свят\.ист\.спорт \d+(?:[.,]\d+)?$/.test(name));
}
function setWater(){
  if(keys.some(k=>Number(field(k).value)>0))return;
  el('waterValues').hidden=true;
  unit.value='ml';measure();
  for(const key of keys)field(key).value=0;
  updateAmount();
  origin='plain-water';check();markMissing();
  message.textContent='Для обычной воды выбраны мл и нулевые КБЖУ. Убедитесь, что в воде нет добавок, и укажите объём порции.';
  choices.replaceChildren();
}
el('waterValues').onclick=setWater;
function waterHint(){
  el('waterValues').hidden=!!form.dataset.editId||!plainWater(field('title').value,'')||keys.some(k=>field(k).value!=='');
}
field('title').addEventListener('input',()=>{
  if(origin==='plain-water'){
    for(const k of keys)if(field(k).value==='0')field(k).value='';
    message.textContent='Название изменилось. Сверьте значения с упаковкой.';
    origin='';check();
  }
  waterHint();
});
for(const k of keys)field(k).addEventListener('input',()=>{
  if(origin==='plain-water'){origin='';check();}
  waterHint();
});
function suggestIngredient(title){
  message.textContent=title?'':'Продукт не найден. Введите название.';
  el('wheelScanResult').hidden=false;
  el('wheelIngredient').value=String(title||'').split(' · ')[0].replace(/\s+\d+(?:[,.]\d+)?\s*(?:%|мл|г|кг|л|ml|g|kg|l)\s*$/i,'');
  el('wheelScanResult').scrollIntoView({block:'nearest'});
}
el('wheelAccept').onclick=()=>{
  const text=el('wheelIngredient').value.trim(),accept=ingredientCallback;
  if(!text||!accept)return el('wheelIngredient').focus();
  closeLabelForm();
  accept(text);
};
el('wheelIngredient').onkeydown=event=>{
  if(event.key==='Enter'){event.preventDefault();el('wheelAccept').click();}
};
async function lookup(raw){
  const code=String(raw).replace(/\s/g,'');
  if(!valid(code)){message.textContent='Проверьте число цифр и контрольную цифру.';return;}
  if(!lookupReady())return;
  const editing=form.dataset.editId;
  if(!editing){form.reset();reset();open();}
  pause();const ticket=sequence;
  codeBox.value=matched=code;
  choices.replaceChildren();check();
  const mine=myRecipes.filter(r=>r.barcode===code&&r.labelProduct&&r.productOnly)
    .sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if(ingredientCallback&&mine.length)return suggestIngredient(mine[0].title);
  if(mine.length&&!editing){
    message.textContent='Уже есть в «Моих продуктах». Выберите упаковку для просмотра или уточнения.';
    for(const entry of mine)action((popup.open?(scanSlot?'Указать порцию · ':'Посмотреть · '):'')+entry.title,()=>{
      if(!popup.open||!scanSlot)return openLabelForm(entry);
      const target=scanSlot;
      closeLabelForm();
      finishQuickScan(entry,target);
    });
    action('Другая упаковка',()=>{openLabelForm(mine[0]);el('newVersion').checked=true;check();});
    return;
  }
  return window.tableBookPrivacy.beforeScan('search',()=>{
    if(ticket!==sequence||code!==codeValue()||form.hidden)return;
    return lookupCatalog(code,ticket,editing);
  });
}
async function lookupCatalog(code,ticket,editing){
  message.textContent='Ищу продукт…';
  try{
    const [approved,index]=await Promise.all([editing?null:window.productCatalog.lookup(code),manifest().catch(()=>null)]);
    if(ticket!==sequence||code!==codeValue())return;
    if(!index&&!approved)throw Error('offline');
    const r=approved?null:await part(index,'products',code)||await part(index,'review',code);
    if(ticket!==sequence||code!==codeValue())return;
    if(!editing&&(hasValues()||sizeField.value||amount.value!=='100')){message.textContent='Вы уже начали заполнять карточку. Поля оставлены без изменений.';return;}
    if(ingredientCallback)return suggestIngredient(approved?.title||r?.[1]);
    if(approved&&!editing){
      field('title').value=approved.title;
      sizeField.value=approved.pack;
      unit.value=approved.unit;
      keys.forEach(k=>{field(k).value=approved[k];});
      origin='catalog';measure();markMissing();
      message.textContent=index?.flags?.[code]||'';
      return;
    }
    if(!r){message.textContent='Код не найден. Заполните карточку или снимите этикетку.';markMissing();return;}
    const [,title,brand,qty,basis,kcal,p,f,c,kj,,,reason,packUnit]=r;
    const values=[kcal,p,f,c];
    const warning=index.flags[code];
    const name=[title,brand&&!title?.toLowerCase().includes(brand.toLowerCase())?brand:'',qty].filter(Boolean).join(' · ');
    const pack=packageFrom(code,qty,title);
    const unitConflict=pack&&['100g','100ml'].includes(basis)&&basis!=='100'+pack.unit;
    const usable=!unitConflict&&(!reason||reason==='missing')&&!warning&&['100g','100ml'].includes(basis)&&
      (!['ml','g'].includes(packUnit)||basis==='100'+packUnit);
    const targetUnit=basis==='100ml'?'ml':'g';
    if(!editing&&pack){
      sizeField.value=pack.size;
      unit.value=pack.unit;measure();
    }
    if(!field('title').value&&title)field('title').value=name.slice(0,160);
    if(!editing&&!warning&&(!reason||reason==='missing'||reason==='unit'||reason==='no_nutrition')&&values.every(v=>v==null||v===0)){
      if(plainWater(title,brand)){setWater();return;}
      if(/^(?:вода(?: питьевая| минеральная)?|(?:mineral |spring |drinking )?water)(?:\s|$)/i.test(title)
          &&!/(вкус|аромат|лимон|сок|сахар|кокос|сироп|flavo|fruit|juice|lemon|sugar)/i.test(name)){
        action('Это обычная вода без добавок · 0 ккал',setWater);
      }
    }
    const compatible=!editing||unit.value===targetUnit;
    if(usable&&compatible){
      unit.value=targetUnit;measure();
      keys.forEach((k,i)=>{
        if(field(k).value===''&&values[i]!=null&&values[i]>=0&&values[i]<=(i?100:1000))field(k).value=values[i];
      });
      origin='off';updateAmount();
    }
    // The title is already in its editable field. Keep only actionable warnings here.
    message.textContent=[
      warning?warning+'.':'',
      unitConflict?'Единица упаковки отличается от единицы КБЖУ.':'',
      (!usable||!compatible)&&values.some(v=>v!=null)?'Сверьте КБЖУ с этикеткой. Числа не подставлены.':'',
      usable&&compatible&&kj?'Ккал пересчитаны из кДж.':''
    ].filter(Boolean).join(' ');
    markMissing();
  }catch(e){
    if(ticket===sequence&&ingredientCallback){
      suggestIngredient('');
      message.textContent='Не удалось проверить код. Введите название.';
      return;
    }
    if(ticket===sequence)message.textContent='Не удалось проверить код. Проверьте сеть или заполните данные по фото.';
  }
}
let decoder;
async function decode(image){
  if(!decoder) decoder=library('reader.js').then(()=>{
    ZXingWASM.prepareZXingModule({overrides:{locateFile:path=>root+path}});
    return ZXingWASM;
  }).catch(e=>{decoder=null;throw e;});
  const z=await decoder;
  const results=await z.readBarcodes(image,{formats:['EAN13','EAN8','UPCA','ITF'],maxNumberOfSymbols:3,tryHarder:true});
  const codes=[...new Set(results.map(r=>r.text).filter(valid))];
  if(codes.length>1)throw Error('multiple');
  return codes[0];
}
function canvasFor(image,max){
  const w=image.videoWidth||image.width,h=image.videoHeight||image.height;
  const scale=Math.min(1,max/Math.max(w,h));
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const context=canvas.getContext('2d');
  context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas;
}
const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height);
async function photoCanvas(file,max){
  if(file.size>30000000)throw Error('size');
  const img=await createImageBitmap(file);
  try{return canvasFor(img,max);}finally{img.close();}
}
function scanError(e){
  message.textContent=e.message==='multiple'?'В кадре несколько кодов. Оставьте один.':'Код не прочитан. Нажмите «Снять фото» и захватите полосы вместе с цифрами.';
}
const video=el('cameraPreview'),view=el('cameraView'),zoom=el('cameraZoom'),snap=el('snapCode');
const note=el('focusNote'),ring=el('focusRing'),contacts=new Map();
let zoomFactor=1,hardwareZoom=1,hardwareLimit=1,focusTimer,pinch,focusRequest=0,zoomTask=null;
function resetViewfinder(){
  clearTimeout(focusTimer);
  contacts.clear();pinch=null;focusRequest++;
  ring.hidden=true;snap.disabled=true;
  zoomTask=null;hardwareZoom=hardwareLimit=1;
  zoom.value=1;syncZoom();
  el('codeSources').hidden=false;
}
function syncZoom(){
  zoomFactor=Number(zoom.value);
  video.style.transform='scale('+zoomFactor/hardwareZoom+')';
  el('zoomValue').value=Number(zoomFactor.toFixed(1)).toLocaleString('ru-RU')+'×';
  el('zoomOut').disabled=zoomFactor<=1;el('zoomIn').disabled=zoomFactor>=Number(zoom.max);
}
function capabilities(track){
  try{return track?.getCapabilities?.()||{};}catch{return {};}
}
const light=el('cameraLight');
light.onclick=async()=>{
  if(!camera)return;
  const ticket=sequence,track=camera.getVideoTracks()[0];
  const torch=light.getAttribute('aria-pressed')!=='true';
  light.disabled=true;
  try{
    await track.applyConstraints({advanced:[{torch}]});
    if(ticket===sequence)light.setAttribute('aria-pressed',String(track.getSettings?.().torch??torch));
  }catch{
    if(ticket===sequence){light.hidden=true;note.textContent='Подсветка недоступна на этой камере.';}
  }finally{light.disabled=false;}
};
function adjustZoom(value){
  if(!camera)return;
  zoom.value=String(value);syncZoom();
  const track=camera.getVideoTracks()[0],ticket=sequence;
  if(zoomTask||hardwareLimit<=1)return;
  // Apply the visual change immediately. Only one camera request is active at a time.
  zoomTask=(async()=>{
    try{
      let applied;
      do{
        applied=zoomFactor;
        const target=Math.min(hardwareLimit,applied);
        await track.applyConstraints({advanced:[{zoom:target}]});
        if(ticket!==sequence)return;
        hardwareZoom=track.getSettings?.().zoom||1;
        syncZoom();
      }while(applied!==zoomFactor);
    }catch{
      if(ticket===sequence){hardwareLimit=1;syncZoom();}
    }finally{if(ticket===sequence)zoomTask=null;}
  })();
}
zoom.oninput=()=>adjustZoom(zoom.value);
el('zoomIn').onclick=()=>adjustZoom(zoomFactor+.5);
el('zoomOut').onclick=()=>adjustZoom(zoomFactor-.5);
function visibleArea(){
  // Match object-fit: cover and the remaining digital zoom exactly.
  const w=video.videoWidth,h=video.videoHeight;
  const scale=Math.max(view.clientWidth/w,view.clientHeight/h)*zoomFactor/hardwareZoom;
  const width=Math.min(w,view.clientWidth/scale),height=Math.min(h,view.clientHeight/scale);
  return {x:(w-width)/2,y:(h-height)/2,width,height};
}
function capture(max){
  const area=visibleArea();
  const ratio=Math.min(1,max/Math.max(area.width,area.height));
  const result=document.createElement('canvas');
  result.width=Math.max(1,Math.round(area.width*ratio));
  result.height=Math.max(1,Math.round(area.height*ratio));
  result.getContext('2d').drawImage(video,area.x,area.y,area.width,area.height,0,0,result.width,result.height);
  return result;
}
async function focusAt(clientX,clientY){
  if(!camera||!video.videoWidth)return;
  const rect=view.getBoundingClientRect(),area=visibleArea();
  const px=Math.max(0,Math.min(1,(clientX-rect.left)/rect.width));
  const py=Math.max(0,Math.min(1,(clientY-rect.top)/rect.height));
  const point={x:(area.x+px*area.width)/video.videoWidth,y:(area.y+py*area.height)/video.videoHeight};
  const track=camera.getVideoTracks()[0],caps=capabilities(track),modes=caps.focusMode||[];
  const id=++focusRequest;
  clearTimeout(focusTimer);
  ring.style.left=px*100+'%';ring.style.top=py*100+'%';ring.hidden=false;
  const settings={};
  if(navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest||caps.pointsOfInterest)settings.pointsOfInterest=[point];
  if(modes.includes('single-shot'))settings.focusMode='single-shot';
  else if(modes.includes('continuous'))settings.focusMode='continuous';
  try{
    if(!Object.keys(settings).length)throw Error('fixed focus');
    if(hardwareZoom>1)settings.zoom=hardwareZoom;
    await track.applyConstraints({advanced:[settings]});
    if(id!==focusRequest)return;
    note.textContent=settings.pointsOfInterest?'Запрошен фокус в точке касания':'Автофокус по центру. Совместите код с рамкой.';
  }catch{
    if(id!==focusRequest)return;
    note.textContent='Фокус по касанию недоступен. Чуть отдалите камеру.';
  }
  focusTimer=setTimeout(()=>{
    ring.hidden=true;
    if(settings.focusMode==='single-shot'&&modes.includes('continuous')&&id===focusRequest){
      const next={focusMode:'continuous'};
      if(hardwareZoom>1)next.zoom=hardwareZoom;
      track.applyConstraints({advanced:[next]}).catch(()=>{});
    }
  },1500);
}
function distance(){
  const [a,b]=contacts.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
}
view.onpointerdown=e=>{
  if(!camera||e.target===light)return;
  view.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(contacts.size===2)pinch={initial:Math.max(1,distance()),zoom:zoomFactor};
};
view.onpointermove=e=>{
  if(!pinch||contacts.size!==2||!contacts.has(e.pointerId))return;
  contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  adjustZoom(pinch.zoom*distance()/pinch.initial);
};
view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
  const start=contacts.get(e.pointerId);
  if(!start)return;
  if(!pinch&&e.type==='pointerup'&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<12)focusAt(e.clientX,e.clientY);
  contacts.delete(e.pointerId);
  if(!contacts.size)pinch=null;
};
// Preserve the original pixels around the code even on high-resolution phone photos.
function centerDetail(image){
  const w=Math.min(image.width,2200),h=Math.min(image.height,1400);
  if(w===image.width&&h===image.height)return null;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  canvas.getContext('2d').drawImage(image,Math.floor((image.width-w)/2),Math.floor((image.height-h)/2),w,h,0,0,w,h);
  return canvas;
}
async function digitWorker(active){
  await library('tesseract.min.js');
  if(!active())return;
  const job=await Tesseract.createWorker(['eng'],1,{
    workerPath:root+'worker.min.js',corePath:root.slice(0,-1),langPath:root.slice(0,-1),
    gzip:false,workerBlobURL:false,cacheMethod:'none'
  });
  if(!active()){job.terminate();return;}
  return worker=job;
}
function offerDigits(code){
  // OCR is a suggestion. The user must check it before any product lookup.
  if(!lookupReady())return;
  if(!form.dataset.editId){form.reset();reset();open();}
  codeBox.value=code;check();
  message.textContent='Прочитаны цифры '+code+'. Сверьте с упаковкой и нажмите «Найти».';
  codeBox.scrollIntoView({block:'center'});
}
const scanWidths=[720,840,600,1024,680];
function liveDigitReader(ticket){
  const active=()=>ticket===sequence&&!!camera;
  let job,busy=false,next=performance.now()+1200,attempt=0,lastBand=0;
  let agree=softBarcode.agreement();
  return async()=>{
    if(!active()||busy||performance.now()<next||contacts.size||zoomTask)return;
    busy=true;
    try{
      const width=scanWidths[attempt%scanWidths.length];
      const area=visibleArea();
      const available=Math.max(area.width,area.height);
      const image=capture(available<840?Math.round(available*width/1024):width);
      if(!softBarcode.stripeBand(image))return;
      if(performance.now()-lastBand>5000)agree=softBarcode.agreement();
      lastBand=performance.now();
      if(!job)job=await digitWorker(active);
      if(!active()||!job)return;
      attempt++;
      const code=await softBarcode.readGuide(image,job,valid,active);
      if(!active())return;
      if(agree(code,image.width)){
        pause();
        offerDigits(code);
      }else if(code){
        note.textContent='Проверяю цифры. Задержите штрихкод в рамке.';
      }else if(attempt%3===0){
        note.textContent='Чуть отдалите телефон, коснитесь кода для фокуса и уберите блик.';
      }
    }catch{
      // The manual shutter and the regular barcode decoder remain available.
      next=Infinity;
    }finally{
      busy=false;
      if(next!==Infinity)next=performance.now()+650;
    }
  };
}
async function readCodePhoto(source,backup=[],guide=[]){
  pause();const ticket=sequence;
  let job,timer;
  const active=()=>ticket===sequence;
  message.textContent='Читаю штрихкод…';
  el('cancelDigits').hidden=false;
  message.scrollIntoView({block:'center'});
  try{
    const images=[];
    if(source instanceof HTMLCanvasElement)images.push(source);
    else if(source.size<=30000000){
      try{
        const photo=await createImageBitmap(source);
        try{
          if(!active())return;
          images.push(canvasFor(photo,2200),centerDetail(photo));
        }finally{photo.close();}
      }catch(e){if(!backup.length)throw e;}
    }
    const frames=[...images,...backup].filter(Boolean);
    if(!frames.length)throw Error('photo');
    let code;
    for(const frame of frames){
      if(!active())return;
      try{code=await decode(pixels(frame));}catch(e){if(e.message==='multiple')throw e;}
      if(!active())return;
      if(code)return lookup(code);
    }
    message.textContent='Читаю цифры под штрихкодом…';
    async function recognize(){
      job=await digitWorker(active);
      if(!active()||!job)return;
      const viewfinder=source instanceof HTMLCanvasElement?source:backup[0];
      if(viewfinder&&softBarcode.stripeBand(canvasFor(viewfinder,720))){
        const agree=softBarcode.agreement();
        for(const width of scanWidths){
          if(!active())return;
          const frame=guide.find(c=>c.width===width)||canvasFor(viewfinder,width);
          const code=await softBarcode.readGuide(frame,job,valid,active);
          if(agree(code,frame.width))return code;
        }
      }
      for(const frame of frames){
        if(!active())return;
        const digits=await window.recognizeBarcodeDigits(frame,job,valid,active);
        if(digits)return digits;
      }
    }
    code=await Promise.race([recognize(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),45000);})]);
    if(!active())return;
    if(!code)throw Error('digits');
    offerDigits(code);
  }catch(e){
    if(active()){
      if(e.message==='timeout')pause();
      scanError(e);
    }
  }finally{
    clearTimeout(timer);
    if(worker===job)worker=null;
    job?.terminate();
    if(active())el('cancelDigits').hidden=true;
  }
}
el('cancelDigits').onclick=()=>{pause();message.textContent='Распознавание отменено.';};
async function stillPhoto(track){
  if(!window.ImageCapture)return;
  const device=new ImageCapture(track);
  let caps;
  try{caps=await device.getPhotoCapabilities?.();}catch{}
  const width=caps?.imageWidth?.max,height=caps?.imageHeight?.max;
  if(width&&height){
    try{return await device.takePhoto({imageWidth:width,imageHeight:height});}catch{}
  }
  return device.takePhoto();
}
snap.onclick=async()=>{
  if(!camera||video.readyState<2||snap.disabled)return;
  snap.disabled=true;
  clearTimeout(frameTimer);
  worker?.terminate();worker=null;
  const ticket=++sequence,track=camera.getVideoTracks()[0];
  note.textContent='Делаю снимок. Держите телефон неподвижно…';
  // Save both views before takePhoto(), which can suspend the video track.
  const crop=capture(2400),full=canvasFor(video,2200);
  // Scale directly from the video texture, avoiding another interpolation
  // of soft edges when downsampling the saved full-size canvas.
  const guide=[capture(scanWidths[1])];
  const frames=[crop];
  if(full.width!==crop.width||full.height!==crop.height)frames.push(full);
  let photo,timer;
  try{
    photo=await Promise.race([stillPhoto(track),new Promise(resolve=>{timer=setTimeout(resolve,3000);})]);
  }catch{}finally{clearTimeout(timer);}
  if(ticket!==sequence)return;
  readCodePhoto(photo?.size?photo:frames.shift(),frames,guide);
};
el('cameraGallery').onclick=()=>el('barcodeFile').click();
function live(){
  const native=window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.TableBookScanner;
  return window.tableBookPrivacy.beforeScan(native?.scan?'native':'web',()=>startCamera(native));
}
async function startCamera(native){
  if(!native?.scan)return webCamera();
  pause();
  const ticket=sequence;
  message.textContent='Открываю камеру…';
  let result;
  try{result=await native.scan();}catch{result={status:'unavailable'};}
  if(ticket!==sequence||form.hidden)return;
  message.textContent='';
  if(result?.status==='found'&&valid(result.code))return lookup(result.code);
  if(result?.status==='cancel')return;
  if(result?.status==='denied'){
    message.textContent='Нет доступа к камере. Разрешите его в настройках, выберите фото или введите цифры.';
    return;
  }
  // Release the native camera before the alternate OCR view opens in WebView.
  setTimeout(()=>{
    if(ticket===sequence&&!form.hidden&&!document.hidden)webCamera();
  },350);
}
async function webCamera(){
  pause();const ticket=sequence;
  el('cameraBox').hidden=false;el('codeSources').hidden=true;
  message.textContent='Разрешите доступ к камере для сканирования.';
  try{
    const options={facingMode:{ideal:'environment'},width:{ideal:3840},height:{ideal:2160},frameRate:{ideal:24}};
    let stream;
    try{stream=await navigator.mediaDevices.getUserMedia({video:options,audio:false});}
    catch(e){
      if(ticket!==sequence||!['OverconstrainedError','NotReadableError'].includes(e.name))throw e;
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:options.facingMode},audio:false});
    }
    if(ticket!==sequence){stream.getTracks().forEach(t=>t.stop());return;}
    camera=stream;video.srcObject=stream;
    await video.play();
    if(ticket!==sequence)return;
    const track=stream.getVideoTracks()[0],caps=capabilities(track);
    hardwareLimit=caps.zoom?.max||1;
    light.hidden=!(caps.torch===true||caps.torch?.includes?.(true));
    if(caps.focusMode?.includes('continuous')){
      track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
    }
    el('nativeCode').hidden=false;
    video.onresize=()=>{
      if(ticket!==sequence||!video.videoHeight)return;
      view.style.aspectRatio=String(Math.max(1.08,Math.min(2.25,video.videoWidth/video.videoHeight)));
      el('videoSize').textContent=video.videoWidth+'×'+video.videoHeight;
    };
    video.onresize();
    snap.disabled=false;
    el('nativeCode').textContent=window.Capacitor?.isNativePlatform?.()?'Снять фото камерой телефона':'Снять фото';
    note.textContent=(caps.focusMode?.length||caps.pointsOfInterest||navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest)
      ?'Коснитесь кода для фокуса. Масштаб можно менять двумя пальцами.'
      :'Для увеличения разведите два пальца или нажмите «+».';
    message.textContent='Держите полосы и цифры в рамке несколько секунд.';
    el('cameraBox').scrollIntoView({block:'center'});
    const tryDigits=liveDigitReader(ticket);
    let pass=0;
    async function frame(){
      if(ticket!==sequence||!camera)return;
      try{
        if(video.readyState>=2){
          // Alternate a fast overview with a more detailed pass for narrow bars.
          const code=await decode(pixels(capture(++pass%3?1280:2200)));
          if(ticket!==sequence)return;
          if(code){pause();lookup(code);return;}
          if(pass%2===0)void tryDigits();
        }
        frameTimer=setTimeout(frame,360);
      }catch(e){
        if(ticket!==sequence)return;
        if(e.message==='multiple'){scanError(e);frameTimer=setTimeout(frame,500);}
        else message.textContent='Нажмите круглую кнопку для чтения цифр или введите их вручную.';
      }
    }
    frame();
  }catch(e){
    if(ticket!==sequence)return;
    stopCamera();message.textContent='Камера недоступна. Разрешите доступ в настройках, выберите фото или введите цифры.';
  }
}
function parseLabel(raw){
  const text=raw.toLowerCase().replace(/(\d)[ ]*[,٫.][ ]*(?=\d)/g,'$1.').replace(/[\u00a0\t]/g,' ')
    .replace(/(?:saturated|trans|saturates) +fats?|насыщенн[а-я]+ +жир[а-я]*/g,'saturates');
  function unique(re){
    const hits=[...text.matchAll(re)].map(m=>Number(m[1])).filter(Number.isFinite);
    return new Set(hits).size===1?hits[0]:null;
  }
  function macro(pattern){
    return unique(new RegExp('(?:^|[^a-zа-яё])(?:'+pattern+')(?:[ ]*\\(?[гg]\\)?)?[ :;|.\\-–—=]*(\\d+(?:\\.\\d+)?)','g'));
  }
  const kj=unique(/(\d+(?:\.\d+)?)\s*(?:кдж|kj)/g);
  let kcal=unique(/(\d+(?:\.\d+)?)\s*(?:[кk][кk][аa][лl]|kcal|calories)/g);
  if(kcal==null)kcal=unique(/(?:ккал|kcal|calories)[ :|–—-]*(\d+(?:\.\d+)?)/g);
  const converted=kcal==null&&kj!=null&&!/(?:ккал|kcal|calories)/.test(text);
  if(converted)kcal=Math.round(kj/4.184*100)/100;
  const grams=/\b100\s*[гg](?![a-zа-я])/i.test(text);
  const ml=/\b100\s*(?:мл|ml)/.test(text);
  const basis=grams===ml?'':grams?'g':'ml';
  const values=[kcal,macro('белки|белков|белок|белка|proteins?'),macro('жир(?:ы|ов|а)?|(?:total )?fat(?:s)?'),macro('углевод(?:ы|ов|а)?|(?:total )?carbohydrates?|carbs')];
  return {values,basis,converted};
}
let detected;
function preview(){
  const basis=el('photoBasis').value,portion=basis.startsWith('portion');
  const amount=portion?Number(el('photoAmount').value):100;
  const target=basis.endsWith('ml')?'ml':'g';
  el('photoAmountLabel').hidden=!portion;
  el('photoAmount').disabled=!portion;
  const box=el('photoValues');box.replaceChildren();
  const validBasis=!!basis&&amount>0&&Number.isFinite(amount);
  const hint=document.createElement('p');
  hint.textContent=!validBasis?'Укажите основу расчёта на упаковке.':unit.value!==target&&keys.some(k=>field(k).value!=='')?
    'Единица отличается. Для смены выберите все четыре показателя или заполните их заново вручную.':
    'Выберите значения на 100 '+(target==='ml'?'мл':'г')+'. Слева текущие, справа с фото.';
  box.append(hint);
  keys.forEach((k,i)=>{
    const read=detected.values[i];
    const v=read!=null&&validBasis?Math.round(read*100/amount*100)/100:null;
    const label=document.createElement('label'),input=document.createElement('input');
    label.className='verify-label';input.type='checkbox';input.dataset.key=k;
    input.disabled=v==null||v>(i?100:1000)||v<0;
    input.checked=!input.disabled&&field(k).value==='';
    input.value=String(v);
    label.append(input,captions[i]+'   '+(field(k).value||'—')+' → '+(v??'—')+(i===0&&detected.converted?' (из кДж)':''));
    box.append(label);
  });
}
async function readLabel(file){
  pause();closePhoto();
  const ticket=sequence;
  const status=el('ocrMessage');
  status.textContent='Подготавливаю фотографию…';
  let job,timer;
  try{
    const image=await photoCanvas(file,2100);
    if(ticket!==sequence)return;
    photoURL=URL.createObjectURL(file);el('labelPhoto').src=photoURL;
    el('labelPreview').hidden=false;el('applyLabel').disabled=true;
    el('photoBasis').disabled=true;
    status.textContent='Загружаю распознавание русского и английского текста…';
    await library('tesseract.min.js');
    if(ticket!==sequence)return;
    const recognition=async()=>{
      job=await Tesseract.createWorker(['rus','eng'],1,{
        workerPath:root+'worker.min.js',corePath:root.slice(0,-1),langPath:root.slice(0,-1),
        gzip:false,workerBlobURL:false,cacheMethod:'none',logger:m=>{
          if(ticket===sequence&&m.status==='recognizing text')status.textContent='Читаю этикетку · '+Math.round(100*m.progress)+'%';
        }
      });
      if(ticket!==sequence){job.terminate();return;}
      worker=job;
      await job.setParameters({tessedit_pageseg_mode:'6'});
      return (await job.recognize(image)).data.text;
    };
    const text=await Promise.race([recognition(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),90000);})]);
    if(ticket!==sequence)return;
    detected=parseLabel(text);el('photoText').textContent=text;
    el('photoBasis').value=detected.basis;el('photoBasis').disabled=false;
    el('applyLabel').disabled=false;
    status.textContent=detected.values.some(v=>v!=null)?'Сверьте числа с фото. Замены нужно отметить вручную.':'Не удалось выделить КБЖУ. Переснимите таблицу крупнее или заполните поля вручную.';
    preview();
  }catch(e){
    if(ticket===sequence){
      ++sequence;closePhoto();
      status.textContent='Фото не прочитано. Проверьте соединение при первом запуске, выберите другое фото или заполните поля вручную.';
    }
  }finally{clearTimeout(timer);job?.terminate();if(worker===job)worker=null;}
}
function apply(){
  const selected=[...el('photoValues').querySelectorAll('input:enabled:checked')];
  const target=el('photoBasis').value.endsWith('ml')?'ml':'g';
  if(!selected.length)return alert('Укажите единицу и отметьте значения для переноса.');
  if(target!==unit.value&&keys.some(k=>field(k).value!=='')&&selected.length!==4)return alert('Нельзя смешивать показатели на 100 г и 100 мл. Сверьте все четыре значения.');
  if(target!==unit.value)sizeField.value='';
  unit.value=target;measure();
  selected.forEach(input=>field(input.dataset.key).value=input.value);
  if(form.dataset.editId)el('newVersion').checked=true;
  updateAmount();origin='label';check();closePhoto();markMissing();
  el('ocrMessage').textContent='Выбранные значения перенесены. Проверьте карточку и сохраните её.';
}
function fileInput(id,handler){
  el(id).onchange=e=>{
    const file=e.target.files[0];e.target.value='';
    if(file)handler(file);
  };
}
fileInput('codeImage',readCodePhoto);
fileInput('codeCapture',readCodePhoto);
function chooseBarcodePhoto(id){
  pause();
  message.textContent='';
  window.tableBookPrivacy.beforeScan('photo',()=>el(id).click());
}
for(const id of ['nativeCode','takeCode'])el(id).addEventListener('click',()=>chooseBarcodePhoto('codeCapture'));
fileInput('labelImage',readLabel);
fileInput('labelCapture',readLabel);
el('takeLabel').onclick=()=>{pause();el('labelCapture').click();};
el('pickLabel').onclick=()=>{pause();el('labelImage').click();};
el('barcodeFile').addEventListener('click',()=>chooseBarcodePhoto('codeImage'));
el('useCamera').onclick=live;
el('startBarcode').onclick=()=>{if(form.hidden)openLabelForm();if(!codeBox.readOnly)live();else form.scrollIntoView();};
el('enterBarcode').onclick=()=>{if(form.hidden)openLabelForm();codeBox.focus();};
el('stopCamera').onclick=()=>{pause();message.textContent='Камера выключена.';};
el('lookupCode').onclick=()=>lookup(codeValue());
codeBox.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookup(codeValue());}};
codeBox.oninput=()=>{
  shareOptions();
  if(!el('cancelDigits').hidden||camera)pause();
  if(matched&&codeValue()!==matched){
    pause();choices.replaceChildren();message.textContent='';markMissing(false);
    el('wheelScanResult').hidden=true;
    sizeField.value='';amount.value=100;updateAmount();
    if((origin==='off'||origin==='catalog'||origin==='plain-water')&&!form.dataset.editId){
      for(const k of [...keys,'title'])field(k).value='';
      origin='';unit.value='g';measure();
    }
    matched='';
  }
  check(!!codeValue()||!!origin);
};
unit.onchange=()=>{measure();if(origin||matched)check();};
el('applyLabel').onclick=apply;
el('dismissLabel').onclick=()=>{pause();closePhoto();};
el('photoBasis').onchange=preview;el('photoAmount').oninput=preview;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!el('cameraBox').hidden)pause();});
window.addEventListener('pagehide',pause);
window.productScan={packSize,parsePack,summary,fractions,open,reset,pause,valid,parseLabel,source:()=>origin,quick,endQuick,slot:()=>scanSlot};
})();
