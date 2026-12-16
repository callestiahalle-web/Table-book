// Public, immutable catalog shards only. Private matches never leave the library.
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
let scanSlot=null;
function quick(slot=null){
  if(popup.open)return;
  if(!form.hidden&&hasValues()&&!confirm('Начать сканирование? Несохранённые поля продукта будут очищены.'))return;
  if(slot)flushMealDraftBeforeNavigation();
  scanSlot=slot;
  el('quickScanTitle').textContent=slot?'Сканер · '+MEAL_SLOTS.find(([key])=>key===slot)[1]:'Сканировать продукт';
  popup.append(form);
  popup.showModal();
  openLabelForm();
  popup.scrollTop=0;
  live();
  if(cloudUser)ensureCloudLibraryLoaded({silent:true}).catch(()=>{});
}
function endQuick(){
  if(form.parentNode!==popup)return;
  scanSlot=null;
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
  camera?.getTracks().forEach(t=>t.stop());
  camera=null;
  el('cameraPreview').srcObject=null;
  el('cameraBox').hidden=true;
}
function pause(){
  ++sequence;stopCamera();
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
function check(required=true){
  el('labelCheck').hidden=!required;
  el('labelVerified').required=required;
  el('labelVerified').checked=false;
}
function reset(){
  pause();closePhoto();check(false);
  matched=origin=message.textContent='';
  choices.replaceChildren();codeBox.readOnly=false;
  el('labelVersion').hidden=true;
  el('useCamera').hidden=el('barcodeFile').hidden=el('lookupCode').hidden=false;
  el('labelLegend').textContent='Пищевая ценность на 100 г';
}
function measure(){
  el('labelLegend').textContent='Пищевая ценность на 100 '+(unit.value==='ml'?'мл':'г');
}
function open(item){
  el('guestProduct').hidden=!!cloudUser;
  form.querySelector('[type=submit]').textContent=scanSlot?'Сохранить и выбрать порции':'Сохранить';
  if(!item)return;
  unit.value=item.labelUnit||'g';measure();
  codeBox.value=matched=item.barcode||'';
  if(matched){
    codeBox.readOnly=true;
    el('useCamera').hidden=el('barcodeFile').hidden=el('lookupCode').hidden=true;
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
  if(mine.length&&!editing){
    message.textContent='Уже есть в «Моих продуктах». Выберите упаковку для просмотра или уточнения.';
    for(const entry of mine)action((popup.open?(scanSlot?'В меню · ':'Открыть · '):'')+entry.title,()=>{
      if(!popup.open)return openLabelForm(entry);
      const target=scanSlot;
      closeLabelForm();
      finishQuickScan(entry,target);
    });
    action('Другая упаковка',()=>{openLabelForm(mine[0]);el('newVersion').checked=true;check();});
    return;
  }
  message.textContent='Ищу в мировой базе…';
  try{
    const index=await manifest();
    const r=await part(index,'products',code)||await part(index,'review',code);
    if(ticket!==sequence||code!==codeValue())return;
    if(!editing&&hasValues()){message.textContent='Вы уже начали заполнять карточку. Поля оставлены без изменений.';return;}
    if(!r){message.textContent='Код не найден. Укажите название и снимите этикетку.';return;}
    const [,title,brand,qty,basis,kcal,p,f,c,kj,,,reason,packUnit]=r;
    const values=[kcal,p,f,c];
    const warning=index.flags[code];
    const name=[title,brand&&!title?.toLowerCase().includes(brand.toLowerCase())?brand:'',qty].filter(Boolean).join(' · ');
    const usable=(!reason||reason==='missing')&&!warning&&['100g','100ml'].includes(basis)&&
      (!['ml','g'].includes(packUnit)||basis==='100'+packUnit);
    if(!field('title').value&&title)field('title').value=name.slice(0,160);
    const targetUnit=basis==='100ml'?'ml':'g';
    const compatible=!editing||unit.value===targetUnit;
    if(usable&&compatible){
      unit.value=targetUnit;measure();
      keys.forEach((k,i)=>{
        if(field(k).value===''&&values[i]!=null&&values[i]>=0&&values[i]<=(i?100:1000))field(k).value=values[i];
      });
      origin='off';
    }
    message.textContent='Open Food Facts · '+(name||'товар без названия')+'. '+
      (warning?warning+'. ':'')+
      (!usable||!compatible?'Проверьте КБЖУ по фотографии упаковки. Числа не подставлены.':
        (reason?'Данные неполные. Дополните их по фото. ':'Сверьте значения с этикеткой. ')+(kj?'Ккал пересчитаны из кДж.':''));
  }catch(e){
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
  const context=canvas.getContext('2d',{willReadFrequently:true});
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
  message.textContent=e.message==='multiple'?'В кадре несколько кодов. Оставьте один.':'Не удалось прочитать штрихкод. Снимите его целиком или введите цифры вручную.';
}
async function live(){
  pause();const ticket=sequence;
  el('cameraBox').hidden=false;
  message.textContent='Разрешите доступ к камере для сканирования.';
  try{
    const video=el('cameraPreview');
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
    if(ticket!==sequence){stream.getTracks().forEach(t=>t.stop());return;}
    camera=stream;video.srcObject=stream;
    el('cameraBox').hidden=false;
    await video.play();
    if(ticket!==sequence)return;
    el('cameraBox').scrollIntoView({block:'center'});
    message.textContent='Держите штрихкод целиком в кадре.';
    async function frame(){
      if(ticket!==sequence||!camera)return;
      try{
        if(video.readyState>=2){
          const code=await decode(pixels(canvasFor(video,1280)));
          if(ticket!==sequence)return;
          if(code){stopCamera();lookup(code);return;}
        }
        frameTimer=setTimeout(frame,330);
      }catch(e){if(ticket===sequence){stopCamera();scanError(e);}}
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
  unit.value=target;measure();
  selected.forEach(input=>field(input.dataset.key).value=input.value);
  if(form.dataset.editId)el('newVersion').checked=true;
  origin='label';check();closePhoto();
  el('ocrMessage').textContent='Выбранные значения перенесены. Проверьте карточку и сохраните её.';
}
function fileInput(id,handler){
  el(id).onchange=e=>{
    const file=e.target.files[0];e.target.value='';
    if(file)handler(file);
  };
}
fileInput('codeImage',async file=>{
  pause();const ticket=sequence;
  message.textContent='Читаю штрихкод…';
  try{
    const code=await decode(pixels(await photoCanvas(file,2200)));
    if(ticket!==sequence)return;
    if(!code)throw Error('no code');
    lookup(code);
  }catch(e){if(ticket===sequence)scanError(e);}
});
fileInput('labelImage',readLabel);
fileInput('labelCapture',readLabel);
el('takeLabel').onclick=()=>{pause();el('labelCapture').click();};
el('pickLabel').onclick=()=>{pause();el('labelImage').click();};
el('barcodeFile').onclick=()=>{pause();el('codeImage').click();};
el('useCamera').onclick=live;
el('startBarcode').onclick=()=>{if(form.hidden)openLabelForm();if(!codeBox.readOnly)live();else form.scrollIntoView();};
el('enterBarcode').onclick=()=>{if(form.hidden)openLabelForm();codeBox.focus();};
el('stopCamera').onclick=()=>{pause();message.textContent='Камера выключена.';};
el('lookupCode').onclick=()=>lookup(codeValue());
codeBox.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookup(codeValue());}};
codeBox.oninput=()=>{
  if(matched&&codeValue()!==matched){
    pause();choices.replaceChildren();message.textContent='';
    if(origin==='off'&&!form.dataset.editId){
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
window.productScan={open,reset,pause,valid,parseLabel,source:()=>origin,quick,endQuick,slot:()=>scanSlot};
})();

