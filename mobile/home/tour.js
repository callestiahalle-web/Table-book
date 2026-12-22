'use strict';
// A doorway is a tap on the original camera plane. Panning, editing and
// planting consume their own gestures before the room navigator runs.
const Tour=(()=>{
 const map=id('overview'),artwork=id('planArt'),space=id('mapSpace');
 const visible=()=>!map.hidden;
 const trail=[];
 let mode='plan',lastRoom='',markerKey='',labelled=true;
 const source=(file)=>window.POCKET?.rooms[file]||file;
 const photo=style=>previewSrc(source('rooms/'+style+'/'+time+'/'+(rooms.Living?'Living':'Kitchen')+'.webp'));
 function styleLabel(){
   const premium=look!=='standard'&&!Economy.enabled;
   for(const btn of [id('style'),id('mapStyle')]){
     btn.classList.toggle('premium',premium);
     btn.setAttribute('aria-label','Стиль дома · '+looks[look]+(premium?' · за монеты, примерка':' · в доме'))
   }
   id('styleTitle').textContent=looks[look];
   if(visible()){
     $('#mapStyle strong').textContent=looks[look];
     $('#mapStyle img').src=photo(look)
   }
 }
 function styles(outside=false){
   id('chooseStyle').setAttribute('aria-pressed',String(!outside));
   id('chooseLandscape').setAttribute('aria-pressed',String(outside));
   $('#themes p').textContent=outside?'Выбранный пейзаж сохранится при смене интерьера.':
     Economy.enabled?'Карниз входит в стиль. Покупка действует для всего дома.':'Примерка бесплатная. Монеты не списываются.';
   const box=id('themeChoices');box.replaceChildren();
   if(outside){
     Scenery.choices(box,()=>{
       sheet.close();
       if(!visible()&&(Garden.locked()||view==='Facade'||view==='Terrace'||Garden.closeUp())){load(false);return}
       persist();if(visible())renderMap();else {SceneReady.start();Scenery.render()}
     });
     showSheet('themes',!visible()&&Garden.locked()?'У оранжереи':'Пейзаж за окном');return
   }
   for(const [k,name] of Object.entries(looks)){
     const btn=document.createElement('button');
     btn.dataset.look=k;btn.setAttribute('aria-pressed',String(k===look));
     btn.innerHTML='<img alt="" draggable="false"><span>'+name+'</span><small>'+
       (Economy.enabled?(Economy.price('style-'+k)?Economy.price('style-'+k)+' мон.':'В доме'):
         k==='standard'?'В доме':'<b class="coin" aria-hidden="true"></b>За монеты')+'</small>'+
       (k===look?'<i>'+svg('tick')+'</i>':'');
     btn.firstChild.src=photo(k);
     btn.onclick=()=>Economy.unlock('style-'+k,()=>{
       sheet.close();
       if(k===look)return;
       look=k;
       if(visible()){renderMap();persist()}else load();
     },btn.firstChild.src);
     box.append(btn)
   }
   showSheet('themes','Стиль дома')
 }
 id('style').onclick=id('mapStyle').onclick=id('chooseStyle').onclick=()=>styles();
 id('mapLandscape').onclick=id('sceneLink').onclick=id('chooseLandscape').onclick=()=>styles(true);
 function light(t){
   if(t===time)return;
   time=t;
   if(visible()){renderMap();persist()}else load(false)
 }
 // Plan coordinates use the actual walls. The two orthographic cameras
 // differ by an affine projection of the floor, shared by all six styles.
 const areas=[
   ['Terrace','Терраса',.025,.044,.631,.253,.265,.163],
   ['Glass','Оранжерея',.631,.012,.999,.247,.797,.139],
   ['Bath','Ванная',.025,.253,.241,.545,.144,.372],
   ['Laundry','Стирка',.241,.253,.401,.457,.321,.342],
   ['WC','Санузел',.241,.457,.401,.545,.321,.5],
   ['Bedroom','Спальня',.571,.25,.968,.578,.759,.395],
   ['Hall','Холл',.401,.253,.571,.579,.486,.302],
   ['Kitchen','Кухня',.025,.545,.37,.929,.193,.69],
   ['Living','Гостиная',.571,.578,.968,.929,.78,.681],
   ['Hall','',.37,.545,.571,.929],
   ['Facade','',.37,.929,.637,1]
 ];
 // Coordinates in the top-down render are converted through metres, so
 // changing the viewport or the resolution cannot move a room's tap area.
 function project(x,y){
   if(mode==='plan')return [x,y];
   const u=(x-.0535466)/.069541,v=(.8998609-y)/.069541;
   return [.0454686+.0569279*u+.0154878*v,.7406734+.0141739*u-.0520983*v]
 }
 function planPoint(x,y){
   if(mode==='plan')return [x,y];
   const [ox,oy]=project(0,0),[x1,y1]=project(1,0),[x2,y2]=project(0,1);
   const a=x1-ox,b=x2-ox,c=y1-oy,d=y2-oy,det=a*d-b*c;
   return [((x-ox)*d-(y-oy)*b)/det,((y-oy)*a-(x-ox)*c)/det]
 }
 function tags(){
   const box=id('floorMap');box.replaceChildren();
   for(const [name,title,,,,,x,y] of areas){
     if(!title)continue;
     const b=document.createElement('button');
     b.dataset.room=name;
     const locked=name==='Glass'&&!Conservatory.picture();
     b.setAttribute('aria-label',rooms[name]+(locked?' · закрыта':''));
     const [a,c]=project(x,y);
     b.style.left=a*100+'%';b.style.top=c*100+'%';
     b.innerHTML='<span>'+(locked?svg('padlock'):'')+title+'</span>';
     b.onclick=()=>enter(name);
     box.append(b)
   }
   box.classList.toggle('unlabelled',!labelled)
 }
 function fitMap(){
   if(!visible())return;
   const size=Math.max(1,Math.min(space.clientWidth,space.clientHeight));
   id('model').style.setProperty('--extent',size+'px')
 }
 function renderMap(){
   SceneReady.start();
   document.body.classList.toggle('evening',time==='Evening');
   id('day').setAttribute('aria-pressed',String(time==='Day'));
   id('night').setAttribute('aria-pressed',String(time==='Evening'));
   for(const b of map.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
   map.dataset.projection=mode;
   artwork.alt=looks[look]+' · '+(mode==='plan'?'План дома':'Изометрия');
   artwork.src='plans/'+look+'-'+time+'-'+(mode==='plan'?'Top':'Iso')+'.webp';
   Scenery.onMap(mode);
   styleLabel();tags();fitMap()
 }
 function toggleMap(on){
   map.hidden=!on;
   if(!on)Scenery.leaveMap();
   if(on&&camera)releaseRoom();
   document.body.classList.toggle('onMap',on);
   id('scene').hidden=on;id('dock').hidden=on;
   id('labels').hidden=!on;id('menu').hidden=on;
   id('leave').hidden=!host&&(on||!!window.POCKET)
 }
 function clearSelection(){
   if(drag)cancelGesture();
   sel=-1;pending=null;before=false;spots=[];folded=false;
   id('toast').hidden=true;
   if(FinishRoom.open())FinishRoom.show(null)
 }
 function homeMap(){
   if(window.POCKET)return;
   SceneReady.start();
   if(camera)clearSelection();
   trail.length=0;toggleMap(true);renderMap();
   if(lastRoom)id('labels').focus({preventScroll:true})
 }
 // The trail belongs to the room, not to the control that opened it.
 function recordStep(next){
   if(visible()||view===next)return;
   trail.push(view);
   if(trail.length>32)trail.shift()
 }
 function enter(next,forward=true){
   if(!Object.hasOwn(rooms,next))return false;
   SceneReady.start();
   if(forward)recordStep(next);
   if(camera)clearSelection();
   lastRoom=next;toggleMap(false);
   view=next;
   load(true,true);
   stage.focus({preventScroll:true});
   return true
 }
 function alternate(next){
   // Switching sides while placing an item keeps the selection and anchor.
   if(trail.at(-1)===next)trail.pop();
   else recordStep(next);
   view=next;load()
 }
 function back(){
   const old=trail.pop();
   if(!old){homeMap();return true}
   return enter(old,false)
 }
 for(const b of map.querySelectorAll('[data-mode]'))b.onclick=()=>{
   if(mode===b.dataset.mode)return;
   mode=b.dataset.mode;renderMap()
 };
 id('labels').onclick=()=>{
   labelled=!labelled;
   id('labels').setAttribute('aria-pressed',String(labelled));
   id('floorMap').classList.toggle('unlabelled',!labelled)
 };
 id('model').addEventListener('click',e=>{
   if(e.target.closest('button')||!visible())return;
   const r=id('model').getBoundingClientRect();
   const [x,y]=planPoint((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
   const zone=areas.find(([,,l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b);
   if(zone)enter(zone[0])
 });
 id('whole').onclick=homeMap;
 // Only an embedded map has a parent screen. A deliberate pull goes back
 // through the existing book adapter, without adding iframe history entries.
 if(host){
   let start=null;
   const end=()=>{start=null};
   document.addEventListener('pointerdown',e=>{
     end();
     if(e.pointerType==='touch'&&e.isPrimary&&visible()&&space.contains(e.target))
       start={id:e.pointerId,x:e.clientX,y:e.clientY}
   },true);
   space.addEventListener('pointermove',e=>{
     if(!start||start.id!==e.pointerId)return;
     const dx=e.clientX-start.x,dy=e.clientY-start.y;
     if(Math.hypot(dx,dy)<13)return;
     if(dy<Math.abs(dx)){end();return}
     if(!space.hasPointerCapture(e.pointerId))space.setPointerCapture(e.pointerId);
   });
   space.addEventListener('pointerup',e=>{
     if(!start||e.pointerId!==start.id)return;
     const dx=e.clientX-start.x,dy=e.clientY-start.y;
     end();
     if(dy>Math.max(62,Math.min(96,space.clientHeight*.23))&&dy>Math.abs(dx)*1.5&&visible())host.back()
   });
   space.addEventListener('pointercancel',end);
   // A finger starts with implicit capture on the room or its label. Its
   // release bubbles when we transfer capture to the map mid-swipe.
   space.addEventListener('lostpointercapture',e=>{
     if(e.target===space&&e.pointerId===start?.id)end()
   });
   window.addEventListener('blur',end)
 }
 // Only a new render changes the viewpoint. Empty furniture is inert.
 const walks={
   Living:[[.852,.439,.124,.262,'landscape'],[.795,.7,.25,.39,'Sofa'],[.56,.78,.19,.19,'Sofa'],[.163,.665,.203,.46,'TV']],
   Kitchen:[[.361,.405,.216,.33,'window']],
   Sofa:[[.543,.165,.375,.329,'landscape']],
   Hall:[[.5,.524,.198,.36,'Terrace'],[.177,.628,.146,.66,'WC'],
     [.327,.558,.095,.46,'Laundry'],[.672,.55,.105,.445,'Bedroom']],
   Bedroom:[[.212,.406,.194,.291,'landscape'],[.65,.698,.46,.44,'Closet'],[.882,.66,.135,.32,'Closet']],
   Closet:[[.917,.53,.155,.625,'Hall'],[.243,.808,.48,.38,'Bedroom']],
   Bath:[[.538,.412,.12,.24,'Sink']],
   Sink:[[.065,.824,.13,.34,'Bath']],
   Laundry:[[.047,.54,.11,.828,'Bath'],[.959,.52,.082,.761,'Hall'],[.748,.493,.16,.29,'Bench']],
   Bench:[[.065,.535,.13,.787,'Hall']],
   WC:[[.14,.47,.27,.933,'Hall']],
   Terrace:[[.8,.207,.308,.342,'Glass'],[.314,.323,.5,.176,'Facade']],
   Facade:[[.274,.441,.164,.434,'Hall'],[.64,.52,.488,.694,'Terrace']]
 };
 const pair={Bath:'Sink',Sink:'Bath',Laundry:'Bench',Bench:'Laundry',Bedroom:'Closet',Terrace:'Facade',Facade:'Terrace'};
 function zone(p,pad=0){
   const candidates=(walks[view]||[]).filter(([x,y,w,h])=>
     Math.abs(x-p.x)<=Math.max(w/2,pad/(frameW*zoom))&&Math.abs(y-p.y)<=Math.max(h/2,pad/(frameH*zoom)));
   const dist=a=>Math.hypot((a[0]-p.x)*frameW,(a[1]-p.y)*frameH);
   return candidates.sort((a,b)=>dist(a)-dist(b))[0]
 }
 function controls(){
   if(visible())return;
   const interactive=!pending&&!before&&!active()&&!drag&&!FinishRoom.open();
   const windowView=Garden.closeUp();
   id('cookbook').hidden=!(Economy.enabled&&interactive&&view==='Kitchen'&&!windowView);
   id('playTable').hidden=!(Economy.enabled&&interactive&&['Living','Sofa','TV'].includes(view));
   const parent=windowView?'Kitchen':trail.at(-1);
   const other=pair[view],exit=id('stepOut'),side=id('stepSide');
   exit.hidden=!interactive||!parent||Garden.selected()||Conservatory.selected();
   side.hidden=!interactive||!other||!rooms[other]||parent===other;
   if(!exit.hidden)$('#stepOut span').textContent=rooms[parent];
   if(!side.hidden)$('#stepSide span').textContent=rooms[other];
   const key=interactive&&!windowView&&!Garden.selected()?view:'';
   const marks=id('walkMarks');
   marks.style.setProperty('--counter',1/zoom);
   if(markerKey===key)return;
   markerKey=key;marks.replaceChildren();
   for(const [x,y,,,to] of walks[key]||[]){
     if(typeof to!=='string'||(to!=='window'&&!rooms[to]))continue;
     const dot=document.createElement('i');dot.style.left=x*100+'%';dot.style.top=y*100+'%';
     marks.append(dot)
   }
 }
 id('stepOut').onclick=()=>handleBack();
 id('stepSide').onclick=()=>enter(pair[view]);
 id('playTable').onclick=()=>HomeGames.open();
 function tap(p){
   if(visible()||before||active()||pending||drag||FinishRoom.open()||Garden.locked()||!bg.complete||!bg.naturalWidth)return false;
   if(p.x<0||p.y<0||p.x>1||p.y>1)return false;
   if(Garden.closeUp()){
     if(p.x>.18&&p.x<.82&&p.y<.76)styles(true);
     return true
   }
   const hit=zone(p,20);
   if(!hit)return false;
   const target=hit[4];
   if(target==='window'&&Garden.approach())return true;
   if(target==='landscape'||target==='window'){styles(true);return true}
   return enter(target)
 }
 function init(){
   id('whole').hidden=!!window.POCKET;
   if(window.POCKET){toggleMap(false);load();return}
   new ResizeObserver(fitMap).observe(space);homeMap()
 }
 function returnLabel(){
   if(pending||active()||before)return 'К декору';
   if(Garden.selected())return 'Подоконник';
   if(Conservatory.selected())return 'Оранжерея';
   if(Garden.open()&&Garden.closeUp())return 'Кухня';
   if(FinishRoom.open())return 'К комнате';
   if(!id('propPanel').hidden&&!folded&&Dressing.mode()==='drape')return 'К декору';
   return rooms[trail.at(-1)]||(window.POCKET?'Назад':'План дома')
 }
 return {init,visible,renderMap,controls,light,back,tap,enter,alternate,styleLabel,returnLabel}
})();
