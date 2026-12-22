'use strict';
const $=s=>document.querySelector(s), id=k=>document.getElementById(k);
const glyphs={
 landscape:'M3 4h18v16H3zM3 17l6-7 5 6 3-4 4 5M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
 plan:'M3 3h18v18H3zM11 3v6m0 4v8M3 11h5m6-1h7m-4 0v5',
 sprout:'M11 21v-6c0-6 3-10 10-10 0 7-4 10-10 10Zm0 1c0-6-3-9-9-9 0 7 3 9 9 9ZM6 21h11',
 padlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 dots:'M4 12h.2m7.7 0h.2m7.7 0h.2',
 left:'M15 5l-7 7 7 7',down:'M5 9l7 7 7-7',close:'M6 6l12 12M6 18 18 6',
 arrow:'M4 12h16m-7-7 7 7-7 7',
 fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 cover:'M9 4v5H4m11-5v5h5M4 15h5v5m11-5h-5v5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 vase:'M9 10h6c-2 4 5 5 0 11H9c-5-6 2-7 0-11ZM12 10V7C12 3 8 2 6 2q0 6 6 5c0-4 4-5 6-5q0 6-6 5',
 roll:'M7 3h10a3 3 0 0 1 3 3v14h-5V6a3 3 0 0 1 3-3M5 4c-2 2-1 8-1 12a5 5 0 0 1-2 4h11a6 6 0 0 0 2-4M7 9l2 2 2-2-2-2zM7 16l2 2 2-2-2-2z',
 floor:'M6 4h12l4 16H2ZM5 10h14M4 15h16M12 4v6M9 10l-1 5m7-5 1 5m-4 0v5',
 hand:'M9 12V5a1.6 1.6 0 0 1 3.2 0v5l5 1a3 3 0 0 1 2.4 3l-1 5q-.5 2-3 2h-4q-2 0-3.5-2l-4-5c-1-2 0-3 2-2l3 2ZM5 8a6 6 0 1 1 11-2',
 sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
 house:'M2 11l10-9 10 9M5 9v12h14V9M10 21v-8h4v8',
 switchView:'M3 8h17l-4-4M21 16H4l4 4',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 room:'M3 21h18M6 21V4h12v17M10 4l4 4v13M11.5 13h.1',
 brush:'M14 5l5 5m-8 3 8-10q1-1 2 0t0 2l-9 10M4 20c4-1 1-7 6-7s3 9-6 7Z',
 sun:'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 undo:'M3.5 10h10a6 6 0 0 1 0 12h-2M9 4.5 3.5 10 9 15.5',
 redo:'M20.5 10h-10a6 6 0 0 0 0 12h2M15 4.5l5.5 5.5-5.5 5.5',
 eye:'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 less:'M5 12h14',more:'M5 12h14M12 5v14',clear:'M4 6h16M8 6V3h8v3M6 6l1 14h10l1-14M10 11l4 4m-4 0 4-4',
 move:'M2 12h20M12 2v20M5.5 8.5 2 12l3.5 3.5M18.5 8.5 22 12l-3.5 3.5M8.5 5.5 12 2l3.5 3.5M8.5 18.5 12 22l3.5-3.5',
 angle:'M6 9h11v3a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM17 10h1a2 2 0 0 1 0 4h-1M4 20h15M3 6q9-8 17 0m-4 0h4V2',
 shadow:'M17 10a5 5 0 1 0-10 0 5 5 0 1 0 10 0M6 16c-7 2-3 5 6 5s13-3 6-5',
 back:'M4 9l8-5 8 5-8 5ZM4 14l4 2.5M20 14l-4 2.5M12 16v6m-3-3 3 3 3-3',
 front:'M4 16l8-5 8 5-8 5ZM4 11l4-2.5M20 11l-4-2.5M12 9V2m-3 3 3-3 3 3',
 chair:'M6 14V8C6 1 18 1 18 8v6M4 14h16v3H4ZM6 17v4m12-4v4M10 8v6m4-6v6',
 bin:'M4 6h16M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 tick:'M4 12l5 5L20 6',cube:'m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10'
};
const svg=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(x=>x.innerHTML=svg(x.dataset.i));
const looks={standard:'Стандартный',winter:'Рождество',provence:'Прованс',lemon:'Лимонная Италия',modern:'Современный стиль',tavern:'Старинная таверна'};
const rooms={Kitchen:'Кухня',Living:'Гостиная',Sofa:'Диван у окна',TV:'Телевизор',Hall:'Коридор',Bedroom:'Спальня',Closet:'Шкаф и тумба',Bath:'Ванная',Sink:'Умывальник',WC:'Санузел',Laundry:'Постирочная',Bench:'Скамья',Terrace:'Терраса',Glass:'Оранжерея',Facade:'Вид из сада'};
const sizes={"Living":[2052,1404],"Kitchen":[2052,1404],"Bedroom":[2052,1404],"Bath":[2052,1404],"Sink":[1632,1564],"Laundry":[1596,1632],"Bench":[1610,1490],"WC":[1648,1518],"Hall":[1782,1440],"Sofa":[1996,1394],"TV":[1926,1324],"Closet":[1666,1568],"Facade":[2520,1072],"Terrace":[2052,1410],"Glass":[1600,1600]};
for(const [k,v] of Object.entries(rooms))id('view').add(new Option(v,k));
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), copy=x=>JSON.parse(JSON.stringify(x));
const cache=new Map(), alpha=new Map();
const keys=Object.keys(catalogue),group=k=>keys.indexOf(k)<6?'food':keys.indexOf(k)<9?'plants':'home';
const shadows={tea:.41,fruit:.415,coffee:.177,cocoa:.244,cakes:.4,stars:.405,herbs:.175,peonies:.176,lavender:.157,lantern:.269,candle:.37,book:.426};
// The host supplies a per-account namespace. Never import an anonymous layout into it.
const host=window.parent===window?null:window.parent.tableBookHomeHost;
const account=host?.currentAccount?.();
const storeKey=account?'tablebook:home:layout:v1:'+account:null;
let writable=true;
let state={look:'standard',view:rooms.Kitchen?'Kitchen':'Sofa',time:'Day',layouts:{}},storage=true;
try{
 if(!storeKey)throw Error('account');
 const raw=localStorage.getItem(storeKey);
 if(raw!==null){
   const saved=JSON.parse(raw);
   if(!saved||!Object.hasOwn(looks,saved.look)||!Object.hasOwn(rooms,saved.view)||
      !['Day','Evening'].includes(saved.time)||!saved.layouts)throw Error('layout');
   state=saved;
 }
}catch{storage=false;writable=false}
state.world??={};state.seq??=0;
state.origin??=state.look;state.shared??={};state.finishes??={};state.curtains??={};
let rig=null,plan=null,home=null;
const newId=()=>++state.seq;
let {look,view,time}=state,rows=[],sel=-1,before=false,undo=[],redo=[],drag=null,zoom=1,px=0,py=0,clip=null;
const stage=id('stage'),plane=id('plane'),layer=id('layer'),bg=id('room'),ctx=layer.getContext('2d');
const temp=document.createElement('canvas'),aux=temp.getContext('2d');
temp.width=temp.height=1;
let imageFrame=0,maskGuides=false;
let camera=null,pending=null;
const zoneCanvas=id('zones'),overlay=zoneCanvas.getContext('2d');

const active=()=>rows[sel];
const turn=o=>!o.fixedAngle&&camera.areas[o.area]?.alternate||null;
const art=o=>time+'/'+(turn(o)||o.angle)+'/'+o.k;
const metrics=o=>angleMeta[turn(o)]?.[o.k]||catalogue[o.k][o.angle];
const path=o=>angleImages[art(o)]||pictures[art(o)];
const item=(k,x,y,s=100,angle='Front')=>({k,x,y,s,angle,shadow:true,sit:true});
const initial=()=>[item('lavender',.235,.575),item('book',.392,.681),item('candle',.483,.658),item('fruit',.544,.667)];
function persist(){
 Object.assign(state,{look,view,time});
 if(rig)state.shared[rig.vs[0]]=home;
 try{
   if(!storeKey||!writable||(host&&account!==host.currentAccount()))throw Error('storage');
   localStorage.setItem(storeKey,JSON.stringify(state));storage=true}catch{storage=false}
 id('saved').innerHTML=storage?svg('tick')+'Сохранено в браузере':'Только до закрытия';
}
function tell(msg){
 let el=id(id('sheet').open?'notice':'toast');clearTimeout(el.t);el.hidden=false;el.textContent=msg;el.t=setTimeout(()=>el.hidden=true,2300)
}
function capture(){return {view,group:rig.vs[0],rows:copy(rows),sel,home,focus:active()?.uid,finish:state.finishes[FinishRoom.family(view)],curtains:{...state.curtains}}}
function recordFinish(){
  undo.push(capture());if(undo.length>80)undo.shift();redo=[];
  id('undo').disabled=false;id('redo').disabled=true
}
function commit(start){
 if(JSON.stringify(start.rows)!==JSON.stringify(rows)){undo.push(start);if(undo.length>80)undo.shift();redo=[];const focus=active()?.uid;home=SharedDecor.save(home,plan,RoomViews.merge(camera,plan,rows));projectRoom(focus);persist()}
 before=false;update()
}
function restore(from,to){
 if(!from.length||drag)return;
 pending=null;
 const entry=from.pop();
 // Reverse views of the bathroom and laundry have independent old plans.
 // Return to the side that owns this edit before taking its redo snapshot.
 if(entry.group!==rig.vs[0])Tour.enter(entry.view,true);
 to.push(capture());home=entry.home;projectRoom(entry.focus);
 state.curtains={...entry.curtains};
 state.finishes[FinishRoom.family(view)]=entry.finish;FinishRoom.sync();
 before=false;persist();update()
}
function modify(fn){let start=capture();fn();commit(start)}
function trimMasks(keep){
 for(const key of cache.keys())if((chairMasks[key]||coverages[key])&&!keep.has(key)){
   cache.delete(key);alpha.delete(key)
 }
}
function redrawImages(){
 imageFrame=0;
 if(!Tour.visible()){
   draw();canExport();
   if(maskGuides)guides()
 }
 maskGuides=false
}
const cacheImg=key=>{
 if(!cache.has(key)){
  // Limit decoded images retained after touring the house.
  if(cache.size>=36){const old=cache.keys().next().value;cache.delete(old);alpha.delete(old)}
  const pic=new Image();cache.set(key,pic);
  pic.onload=()=>{
    if(cache.get(key)!==pic||Tour.visible())return;
    if(key===look)maskGuides=true;
    // Several sprites and the foreground mask usually arrive together.
    if(!imageFrame)imageFrame=requestAnimationFrame(redrawImages)
  };
  pic.onerror=()=>{if(cache.get(key)===pic&&!Tour.visible())tell('Не удалось загрузить предмет')};
  pic.src=pictures[key]||chairMasks[key]||angleImages[key]||coverages[key]
 }const cached=cache.get(key);cache.delete(key);cache.set(key,cached);return cached
};
function hitImage(key,u,v){
 if(u<0||v<0||u>=1||v>=1)return false;
 const im=cacheImg(key);if(!im.naturalWidth)return false;
 if(!alpha.has(key)){
  const c=document.createElement('canvas');c.width=c.height=160;
  const g=c.getContext('2d');g.drawImage(im,0,0,160,160);
  const bytes=g.getImageData(0,0,160,160).data,mask=new Uint8Array(160*160);
  for(let i=0;i<mask.length;i++)mask[i]=bytes[i*4+3];alpha.set(key,mask)
 }
 return alpha.get(key)[Math.floor(v*160)*160+Math.floor(u*160)]>26
}
function geometry(o){
 const [pivot,w]=metrics(o);
 const a=camera.areas[o.area];
 const width=Placement.scale(camera,o)*o.s*.01*(a.mount?Math.min(w,a.limit):w), height=width*layer.width/layer.height;
 const sx=a.mount?Hangings.basis(camera,a)[0]:1;
 return {l:o.x-width*sx*.5,t:o.y-height*pivot,w:width*sx,h:height,pivot}
}
function paint(g,o){
 const im=cacheImg(art(o));if(!im.naturalWidth)return;
 const support=camera.areas[o.area];
 if(support.mount)return Hangings.draw(g,camera,support,im,o,o.x,o.y,Placement.scale(camera,o));
 const W=layer.width,H=layer.height,b=geometry(o),sz=b.w*W;
 if(o.shadow){
    const r=sz*shadows[o.k],ratio=metrics(o)[3]?Math.sin(metrics(o)[3]*Math.PI/180):o.angle==='Table'?.542:.29;
    g.save();g.translate(o.x*W,o.y*H);g.scale(r,ratio*r);
    const grd=g.createRadialGradient(0,0,0,.045,.02,1.34);
    grd.addColorStop(0,'rgba(40,18,10,.63)');grd.addColorStop(.58,'rgba(47,22,10,.39)');grd.addColorStop(1,'rgba(55,23,12,0)');
    g.fillStyle=grd;g.fillRect(-1.5,-1.5,3,3);g.restore()
 }
 g.drawImage(im,b.l*W,b.t*H,sz,sz)
}
function maskKeys(o){
 if(camera.areas[o.area].mount)return [];
 if(view==='Kitchen')return o.sit?[look]:[];
 if(view==='Facade'&&camera.areas[o.area].mask==='Facade')return [Scenery.exterior()+'/Facade'];
 return RoomViews.masks(camera,o)
}
// Bounds include the full radial shadow and the padded occlusion buffer.
// Hanging objects use a projected, skewed transform, so keep their full draw.
function paintedBounds(o,W,H){
 if(!o||camera.areas[o.area].mount)return null;
 const b=geometry(o),sz=b.w*W,r=o.shadow?sz*shadows[o.k]*1.5:0;
 return {l:Math.floor(Math.min(b.l*W,o.x*W-r))-14,t:Math.floor(Math.min(b.t*H,o.y*H-r))-14,
   r:Math.ceil(Math.max((b.l+b.w)*W,o.x*W+r))+14,b:Math.ceil(Math.max((b.t+b.h)*H,o.y*H+r))+14}
}
function draw(moving=false){
 if(Tour.visible())return;
 Dressing.draw();
 const W=layer.width,H=layer.height;
 const empty=before||Garden.locked()||!rows.length;
 if(empty){
   if(!layer.hidden){layer.hidden=true;layer.width=W}
   if(temp.width>1)temp.width=temp.height=1;
   return
 }
 layer.hidden=false;
 const preview=drag?.preview;
 let area=null;
 if(drag?.type==='move'){
   const next=preview||rows[drag.index],prev=drag.painted||rows[drag.index];
   drag.painted=next;
   // The kitchen uses pixel-aligned occlusion buffers. Clipping a directly
   // rendered soft shadow in other rooms can change its edge antialiasing.
   if(moving&&view==='Kitchen'&&rows.length>1&&rows.every(o=>o.sit&&!camera.areas[o.area].mount)){
     const a=paintedBounds(prev,W,H),b=paintedBounds(next,W,H);
     if(a&&b){
       area={l:Math.min(a.l,b.l),t:Math.min(a.t,b.t),r:Math.max(a.r,b.r),b:Math.max(a.b,b.b)};
       ctx.save();ctx.beginPath();ctx.rect(area.l,area.t,area.r-area.l,area.b-area.t);ctx.clip()
     }
   }
 }
 if(area)ctx.clearRect(area.l,area.t,area.r-area.l,area.b-area.t);
 else ctx.clearRect(0,0,W,H);
 ctx.imageSmoothingQuality='high';
 const list=preview?rows.map((o,i)=>i===drag.index?preview:o):rows;
 for(const o of list){
   if(area){
     const box=paintedBounds(o,W,H);
     if(box&&(box.r<=area.l||box.l>=area.r||box.b<=area.t||box.t>=area.b))continue
   }
   const masks=maskKeys(o).map(cacheImg);
   if(masks.length){
     if(masks.some(m=>!m.naturalWidth))continue;
     const b=geometry(o),left=Math.floor(b.l*W)-12,top=Math.floor(b.t*H)-12,sz=Math.ceil(b.w*W)+24;
     // Keep a sprite-sized scratch buffer, not a second full room. Integer
     // translation retains the same pixel grid for the shadow and mask.
     if(temp.width<sz)temp.width=temp.height=Math.ceil(sz/32)*32;
     aux.imageSmoothingQuality='high';
     aux.clearRect(0,0,sz,sz);
     aux.save();aux.translate(-left,-top);paint(aux,o);aux.restore();
     aux.globalCompositeOperation='destination-out';
     for(const m of masks)aux.drawImage(m,left,top,sz,sz,0,0,sz,sz);
     aux.globalCompositeOperation='source-over';
     ctx.drawImage(temp,0,0,sz,sz,left,top,sz,sz)
   }else paint(ctx,o);
 }
 if(area)ctx.restore()
}
function canExport(){
 if(FinishRoom.open()){
  const m=id('finishLayer');
  id('export').disabled=m.hidden||m.dataset.done!=='yes';
  return
 }
 const loaded=rows.every(o=>[art(o),...maskKeys(o)].every(k=>cacheImg(k).naturalWidth>0));
 id('export').disabled=(!rows.length&&!Dressing.current())||!loaded||before||!!drag?.preview
}
function count(){
 const btn=id('count');
 btn.querySelector('span').textContent=rows.length;
 btn.disabled=!(rows.length||plan.waiting.length);
 btn.setAttribute('aria-label','В кадре · '+rows.length);
 for(const el of id('shelf').children){
  const n=rows.filter(o=>o.k===el.dataset.k).length;
  el.querySelector('small').hidden=!n;el.querySelector('small').textContent=n
 }
}
const shelfOrder=['cocoa','peonies','tea','book','fruit','lavender','coffee','cakes','candle','stars','herbs','lantern'];
const previewSrc=file=>window.POCKET?file:'thumbs/'+file;
const thumbnail=k=>previewSrc(pictures[time+'/'+(['coffee','lavender','peonies','herbs','lantern','candle'].includes(k)?'Front':'Table')+'/'+k]);
function shelf(){
 const shelf=id('shelf'),scroll=shelf.scrollLeft;
 Dressing.tabs();
 shelf.replaceChildren();
 const enabled=k=>Placement.zones(camera,item(k,0,0)).length>0||
   Placement.zones(camera,item(k,0,0,60)).some(({a})=>a.extra);
 for(const k of (Dressing.mode()==='hang'?Hangings.ids:shelfOrder).filter(enabled)){
   if(catalogue[k].gift&&!Economy.owns('decor-'+k))continue;
   const b=document.createElement('button');b.className='item';b.dataset.k=k;
   b.title=catalogue[k].label;
   b.innerHTML='<img loading="lazy" decoding="async" fetchpriority="low" draggable="false" alt="" src="'+thumbnail(k)+'"><span>'+catalogue[k].label+'</span><small hidden></small>';
   Garden.priceBadge(b);
   b.onclick=()=>Economy.unlock('decor-'+k,()=>pick(k),thumbnail(k));
   shelf.append(b)
 }
 shelf.scrollLeft=scroll;
}
function outline(){
 const o=active(),box=id('border');box.hidden=!o||before||!!drag?.moved;if(box.hidden)return;
 const a=geometry(o),w=frameW*zoom,h=frameH*zoom;
 const ww=Math.max(26,a.w*w*metrics(o)[2]+8);
 const hh=Math.max(25,a.h*h*(camera.areas[o.area].mount?.95:Math.min(.965,Math.max(.32,1.87*(a.pivot-.5)+(o.angle==='Table'?.396:.22))))+9);
 box.style.width=ww+'px';box.style.height=hh+'px';box.style.left=px+o.x*w-ww/2+'px';box.style.top=py+(a.t+a.h*.5)*h-hh/2+'px'
}
function update(){
 draw();outline();count();canExport();guides();Dressing.mark();
 id('undo').disabled=!undo.length;id('redo').disabled=!redo.length;id('clear').disabled=!rows.length||before;
 id('compare').disabled=!rows.length&&!Dressing.current();id('compare').setAttribute('aria-pressed',String(before));
 $('#compare span').textContent=before?'С декором':'Без декора';
 id('compare').title=before?'Показать декор':'Показать комнату без декора';
 const o=active(),peer=o&&camera.areas[o.area].other;
 id('clear').title=rows.some(o=>camera.areas[o.area].other)?'Убрать предметы этого кадра во всех ракурсах':'Убрать весь декор из кадра';
 id('other').hidden=!peer||before;
 if(peer){
   const label='Показать в другом ракурсе · '+rooms[peer];
   id('other').title=label;id('other').setAttribute('aria-label',label);
   $('#other span').textContent=rooms[peer]
 }
 syncTray();
 Garden.sync();
 Tour.controls();
 if(!o||before)return;
 id('support').textContent=camera.areas[o.area].name;
 const secondary=!!camera.areas[o.area].proxy;
 id('size').hidden=secondary;
 const support=camera.areas[o.area];
 id('shrink').disabled=o.s<=(support.extra||o.s<80?60:80);id('enlarge').disabled=o.s>=125;
 id('angle').hidden=!!support.mount;$('#settings .tune').hidden=!!support.mount;
 id('name').textContent=catalogue[o.k].label;id('pct').textContent=o.s+'%';
 id('angle').setAttribute('aria-pressed',String(!!o.fixedAngle));
 id('angle').title=nextAngle(o)==='Auto'?'Вернуть автоматический ракурс':nextAngle(o)==='Table'?'Взглянуть сверху':'Взглянуть сбоку';
 id('shadow').setAttribute('aria-pressed',String(o.shadow));
 id('sit').hidden=view!=='Kitchen'||!!support.mount;id('sit').setAttribute('aria-pressed',String(o.sit));
 id('sit').title=o.sit?'За спинками стульев · поставить впереди':'Перед стульями · поставить за спинками';
 id('front').disabled=sel===rows.length-1;id('back').disabled=sel===0;
 if(id('chosen').getAttribute('src')!==thumbnail(o.k))id('chosen').src=thumbnail(o.k);
}
function projectRoom(focus){
 plan=SharedDecor.fit(rig,home);
 rows=RoomViews.frame(camera,plan);sel=rows.findIndex(o=>o.uid===focus);
 const info=id('fitInfo'),paused=plan.waiting.map(o=>catalogue[o.k].label);
 info.hidden=!paused.length;
 info.textContent=paused.length?'В этом стиле не поместились '+paused.join(', ')+'. Вернутся, когда хватит места.':'';
}
function firstLayout(){
 const group=rig.vs[0];
 const order=[...new Set([state.origin,look,...Object.keys(looks)])];
 const hasItems=s=>state.world[s+'/'+group]?.items.length||rig.vs.some(v=>state.layouts[s+'/'+v]?.length);
 const hasPlan=s=>state.world[s+'/'+group]||rig.vs.some(v=>state.layouts[s+'/'+v]);
 const from=order.find(hasItems)||order.find(hasPlan)||(group==='Kitchen'?'standard':look);
 if(state.world[from+'/'+group])return copy(state.world[from+'/'+group]);
 const source=v=>state.layouts[from+'/'+v]||(!Economy.enabled&&from==='standard'&&v==='Kitchen'?initial():[]);
 const m=RoomViews.migrate(RoomViews.rig(from,view),source,view,sizes,newId);
 if(m.skipped)tell('Для части прежнего декора нет места. Предметы доступны в коллекции.');
 else if(m.combined)tell('Совместила одинаковые предметы в двух ракурсах.');
 else if(m.shifted)tell('Подстроила прежнюю расстановку под размеры мебели.');
 return m.plan
}
// The static plan shares this document with the editor. Release room-only
// surfaces on return; the next load() restores the camera and its overlays.
function releaseRoom(){
 if(!Tour.visible())return;
 cancelAnimationFrame(imageFrame);imageFrame=0;maskGuides=false;
 cache.clear();alpha.clear();
 FinishRoom.release();Scenery.release();Conservatory.sync();
 for(const c of [layer,temp,zoneCanvas,id('fittings'),id('nearDecor'),id('nearFittings')]){
   delete c.dataset.stamp;
   if(c.width!==1||c.height!==1)c.width=c.height=1
 }
}
function load(reset=true,arrival=false){
 SceneReady.start();
 if(drag)cancelGesture();
 if(reset){
   const prev=rig,focus=active()?.uid;
   pending=null;
   rig=RoomViews.rig(look,view);camera=rig.views[view];
   home=state.shared[rig.vs[0]]||firstLayout();
   projectRoom(focus);
   if(FinishRoom.family(rig.vs[0])!==FinishRoom.family(prev?.vs[0])){undo=[];redo=[]}
   else if(prev!==rig&&plan.moved.length)tell('Подвинула декор к свободному месту на той же поверхности.');
   before=false;frameMode='cover';
 }
 id('view').value=view;
 id('day').setAttribute('aria-pressed',String(time==='Day'));
 id('night').setAttribute('aria-pressed',String(time==='Evening'));
 const restored=Garden.locked()&&Conservatory.picture();
 const exterior=Garden.locked()&&!restored;
 const [w,h]=exterior?[1600,1148]:sizes[view];
 if(layer.width!==w)layer.width=w;
 if(layer.height!==h)layer.height=h;
 const masks=new Set(rows.flatMap(maskKeys));
 trimMasks(masks);
 if(!masks.size&&temp.width>1)temp.width=temp.height=1;
 bg.alt=rooms[view]+' · '+looks[look]+' · '+(time==='Day'?'День':'Вечер');
 bg.onload=()=>{id('unavailable').hidden=true};bg.onerror=()=>{id('unavailable').hidden=false};
 Garden.loadView(reset,arrival);
 const src=restored||(Garden.locked()?Scenery.greenhouse(exterior):Scenery.roomFile());
 if(view==='Facade')bg.alt=rooms[view]+' · '+Scenery.title()+' · '+(time==='Day'?'День':'Вечер');
 if(Garden.locked())bg.alt=(restored?'Оранжерея':Economy.state()?.green.stage===1?'Оранжерея до ремонта · снаружи':'Заросшая оранжерея · снаружи')+' · '+Scenery.title()+' · '+(time==='Day'?'День':'Вечер');
 const nextImage=window.POCKET?.rooms[src]||src;
 if(bg.getAttribute('src')!==nextImage)bg.src=nextImage;
 Scenery.render();
 id('viewTitle').textContent=rooms[view];id('styleTitle').textContent=looks[look];
 Tour.styleLabel();
 document.body.classList.toggle('evening',time==='Evening');
 shelf();FinishRoom.sync();update();resize();persist()
}

function local(e){
 const b=plane.getBoundingClientRect();
 return {x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height}
}
function hit(p){
 if(before)return -1;
 for(let j=rows.length-1;j>=0;j--){
  const o=rows[j],b=geometry(o);
  if(hitImage(art(o),(p.x-b.l)/b.w,(p.y-b.t)/b.h))return j
 }
 const a=plane.getBoundingClientRect();
 let nearest=-1,distance=21;
 for(let j=rows.length-1;j>=0;j--){
  const o=rows[j],r=geometry(o),d=Math.hypot((o.x-p.x)*a.width,(r.t+.5*r.h-p.y)*a.height);
  if(d<distance){nearest=j;distance=d}
 }return nearest
}
function valid(o,p,allowance=0){
 return Placement.resolve(camera,o,rows,p,layer.height/layer.width,allowance)
}
function move(o,x,y){
 const pos=valid(o,{x,y});
 if(!pos)return false;
 Placement.place(camera,o,pos);return true
}
function add(k,point=null,source=null){
 const o=source?copy(source):item(k,0,0);
 o.uid=newId();
 // Favour the visible space between silhouettes as well as an empty footprint.
 const taken=rows.map(q=>({x:q.x,y:q.y,w:geometry(q).w*metrics(q)[2]}));
 const score=(pt,a)=>{
  const dw=pt.ppm*catalogue[o.k][o.angle][1]*catalogue[o.k][o.angle][2]*o.s/100;
  let amount=0;
  if(!preferred&&a.id==='games'&&group(o.k)==='food')amount-=2.2;
  for(const q of taken) {
   const gap=(dw+q.w)*.5+.009;
   const d=Math.hypot(pt.x-q.x,(pt.y-q.y)*layer.height/layer.width*.48);
   amount+=Math.max(0,1-d/gap)*5
  }
  if(view==='Kitchen'&&a.i===0){
    const mask=cacheImg(look);
    if(mask.naturalWidth&&hitImage(look,pt.x,pt.y-.009))amount+=1.1;
    if(Math.abs(pt.x-.48)<.047&&pt.y>.653)amount+=.44;
  }
  return amount
 };
 const preferred=zoom>1?centerPoint():source;
 const pt=point||Placement.spot(camera,o,rows,preferred,score);
 if(!pt){tell('Нет свободного места для этого предмета');update();return}
 Placement.place(camera,o,pt);
 modify(()=>{sel=rows.push(o)-1});
 if(zoom>1&&!point)focusOn(active())
}
function changeSize(n){
 const o=active();if(!o)return;
 const s=clamp(Math.round(n),camera.areas[o.area].extra||o.s<80?60:80,125),prev=o.s;
 o.s=s;
 const hit=valid(o,o);
 if(!hit||hit.area!==o.area){o.s=prev;tell('Здесь недостаточно места для такого размера')}
 else Placement.place(camera,o,hit)
 update()
}
function changeOrder(dir){
 let j=sel+dir;if(j<0||j>=rows.length||sel<0)return;
 modify(()=>{[rows[sel],rows[j]]=[rows[j],rows[sel]];sel=j})
}
function remove(){
 if(!active()||before)return;
 modify(()=>{rows.splice(sel,1);sel=-1})
}
id('clear').onclick=()=>{
 id('sheet').close();
 const shared=rows.some(o=>camera.areas[o.area].other);
 modify(()=>{rows=[];sel=-1});
 tell(shared?'Предметы убраны во всех ракурсах. Вернуть их можно кнопкой «Отменить».':'Декор убран. Чтобы вернуть, нажми «Отменить».')
};
id('remove').onclick=remove;
for(const [key,step] of [['shrink',-5],['enlarge',5],['pct',0]]){
 id(key).onclick=()=>{
   if(!active()||id('size').hidden)return;
   modify(()=>changeSize(step?active().s+step:100))
 }
}
function nextAngle(o){
 // A secondary shot has a dedicated three-quarter view. The default shots
 // already coincide with one of the two manually selectable alternatives.
 if(!o.fixedAngle)return (turn(o)||o.angle==='Front')?'Table':'Front';
 return camera.areas[o.area].alternate&&o.angle==='Table'?'Front':'Auto'
}
id('angle').onclick=()=>modify(()=>{
 const o=active(),next=nextAngle(o);
 if(next==='Auto'){
   delete o.fixedAngle;Placement.place(camera,o,{x:o.x,y:o.y,area:o.area});tell('Ракурс по камере')
 }else{
   o.angle=next;o.fixedAngle=true;tell(o.angle==='Table'?'Вид сверху':'Вид сбоку')
 }
});
id('sit').onclick=()=>modify(()=>{let o=active();o.sit=!o.sit;tell(o.sit?'За спинками стульев':'Перед стульями')});
id('shadow').onclick=()=>modify(()=>{let o=active();o.shadow=!o.shadow;tell(o.shadow?'Тень включена':'Без тени')});
id('front').onclick=()=>changeOrder(1);id('back').onclick=()=>changeOrder(-1);
id('other').onclick=()=>{
 const to=active()&&camera.areas[active().area].other;
 if(to){view=to;load()}
};
id('view').onchange=e=>Tour.enter(e.target.value);
id('day').onclick=()=>Tour.light('Day');
id('night').onclick=()=>Tour.light('Evening');
id('export').onclick=()=>{
 const finish=FinishRoom.open();
 if(id('export').disabled||(!finish&&before))return;
 if(!finish)draw();
 const file=(finish?'Отделка-':'Декор-')+look+'-'+view+'-'+time+'.png';
 let output=finish?id('finishLayer'):layer;
 if(!finish&&!id('fittings').hidden){
   output=document.createElement('canvas');output.width=layer.width;output.height=layer.height;
   const g=output.getContext('2d');g.drawImage(id('fittings'),0,0);g.drawImage(layer,0,0)
 }
 output.toBlob(blob=>{
  if(!blob){tell('Не удалось создать файл');return}
  const link=document.createElement('a');link.download=file;link.href=URL.createObjectURL(blob);
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),40000)
 },'image/png')
};
window.addEventListener('keydown',e=>{
 if(e.target.matches('select,input')||drag||document.querySelector('dialog[open]')||Garden.locked()||Tour.visible())return;
 const mod=e.ctrlKey||e.metaKey;
 if(mod&&['KeyZ','KeyY'].includes(e.code)){
  e.preventDefault();(e.shiftKey||e.code==='KeyY'?id('redo'):id('undo')).click();return
 }
 if(pending||Garden.open())return;
 if(before)return;
 if(mod&&e.code==='KeyC'&&active()){clip=copy(active());tell('Предмет скопирован');e.preventDefault();return}
 if(mod&&e.code==='KeyV'&&clip){
  e.preventDefault();add(clip.k,null,clip);return
 }
 if(!active())return;
 if(['Delete','Backspace'].includes(e.key)){e.preventDefault();remove();return}
 const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!dir)return;
 e.preventDefault();let o=active(),k=e.shiftKey?10:1;modify(()=>move(o,o.x+dir[0]*k/layer.width,o.y+dir[1]*k/layer.height))
});
