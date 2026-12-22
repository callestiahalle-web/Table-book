'use strict';
// A doorway is a tap on the original camera plane. Panning, editing and
// planting consume their own gestures before the room navigator runs.
const Tour=(()=>{
 const map=id('overview'),artwork=id('planArt'),space=id('mapSpace');
 const visible=()=>!map.hidden;
 const trail=[];
 let mode='plan',lastRoom='',focusName='',markerKey='',labelled=true;
 const source=(file)=>window.POCKET?.rooms[file]||file;
 const photo=(style,frame)=>source('rooms/'+style+'/'+time+'/'+frame+'.webp');
 // A bare terrace thumbnail would show the uncomposited season and greenhouse.
 const previewView=()=>visible()||Garden.locked()||view==='Terrace'?(rooms.Living?'Living':'Kitchen'):view;
 function styleLabel(){
   const premium=look!=='standard'&&!Economy.enabled;
   for(const btn of [id('style'),id('mapStyle')]){
     btn.classList.toggle('premium',premium);
     btn.setAttribute('aria-label','Стиль дома · '+looks[look]+(premium?' · за монеты, примерка':' · в доме'))
   }
   id('styleTitle').textContent=looks[look];
   if(visible()){
     $('#mapStyle strong').textContent=looks[look];
     $('#mapStyle img').src=photo(look,previewView())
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
       persist();if(visible())renderMap();else Scenery.render()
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
     btn.firstChild.src=photo(k,previewView());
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
   id('toast').hidden=true;focusName='';
   if(FinishRoom.open())FinishRoom.show(null)
 }
 function homeMap(){
   if(window.POCKET)return;
   if(camera)clearSelection();
   trail.length=0;toggleMap(true);renderMap();
   if(lastRoom)id('labels').focus({preventScroll:true})
 }
 function enter(next,push=false){
   if(!Object.hasOwn(rooms,next))return false;
   if(push&&view!==next){
     if(trail.at(-1)===next)trail.pop();
     else{trail.push(view);if(trail.length>16)trail.shift()}
   }else trail.length=0;
   if(camera)clearSelection();
   lastRoom=next;toggleMap(false);
   view=next;
   load(true,true);
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
     stage.animate([{opacity:.5},{opacity:1}],
       {duration:185,easing:'ease-out'})
   }
   stage.focus({preventScroll:true});
   return true
 }
 function back(){
   const old=trail.pop();
   if(!old){homeMap();return true}
   const previous=trail.slice();
   enter(old);trail.push(...previous);
   return true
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
 // Centre, extent and destination in normalized photograph coordinates.
 // A numeric destination is a detail in the current shot, in frame widths.
 const walks={
   Living:[[.852,.439,.124,.262,'landscape'],[.795,.7,.25,.39,'Sofa'],[.56,.78,.19,.19,'Sofa'],[.163,.665,.203,.46,'TV'],
     [.5,.55,.175,.34,.45],[.29,.524,.096,.39,.33],[.735,.465,.102,.29,.34]],
   Kitchen:[[.361,.405,.216,.33,'window'],[.496,.741,.395,.275,.48],
     [.84,.61,.163,.47,.38],[.69,.55,.107,.232,.32]],
   Sofa:[[.543,.165,.375,.329,'landscape'],[.323,.713,.35,.23,.47],[.822,.657,.16,.28,.36],[.18,.27,.19,.53,.34]],
   TV:[[.465,.444,.48,.46,.59],[.48,.788,.584,.27,.6]],
   Hall:[[.5,.524,.198,.36,'Terrace'],[.177,.628,.146,.66,'WC'],
     [.327,.558,.095,.46,'Laundry'],[.672,.55,.105,.445,'Bedroom']],
   Bedroom:[[.212,.406,.194,.291,'landscape'],[.65,.698,.46,.44,'Closet'],[.882,.66,.135,.32,'Closet'],[.234,.608,.244,.25,.38]],
   Closet:[[.917,.53,.155,.625,'Hall'],[.243,.808,.48,.38,'Bedroom'],[.573,.502,.396,.7,.52]],
   // The basin and the bench face the opposite wall. Leave the bath,
   // shower and appliances free for inspection in the original view.
   Bath:[[.737,.744,.423,.361,.53],[.226,.521,.38,.734,.49],[.538,.412,.12,.24,'Sink']],
   Sink:[[.065,.824,.13,.34,'Bath'],[.5,.69,.452,.429,.57]],
   Laundry:[[.047,.54,.11,.828,'Bath'],[.959,.52,.082,.761,'Hall'],[.389,.71,.475,.35,.57],[.748,.493,.16,.29,'Bench']],
   Bench:[[.065,.535,.13,.787,'Hall'],[.58,.773,.54,.222,.6]],
   WC:[[.14,.47,.27,.933,'Hall'],[.731,.7,.204,.283,.45]],
   Terrace:[[.8,.207,.308,.342,'Glass'],[.314,.323,.5,.176,'Facade'],[.46,.733,.636,.413,.72]],
   Facade:[[.274,.441,.164,.434,'Hall'],[.64,.52,.488,.694,'Terrace']]
 };
 const pair={Bath:'Sink',Sink:'Bath',Laundry:'Bench',Bench:'Laundry',Bedroom:'Closet',Terrace:'Facade',Facade:'Terrace'};
 const parents={Sofa:'Living',TV:'Living',Closet:'Bedroom',WC:'Hall',Sink:'Bath',Bench:'Laundry'};
 const primary={Living:'Sofa',Bedroom:'Closet',Bath:'Sink',Laundry:'Bench'};
 function zone(p,pad=0){
   const candidates=(walks[view]||[]).filter(([x,y,w,h])=>
     Math.abs(x-p.x)<=Math.max(w/2,pad/(frameW*zoom))&&Math.abs(y-p.y)<=Math.max(h/2,pad/(frameH*zoom)));
   const dist=a=>Math.hypot((a[0]-p.x)*frameW,(a[1]-p.y)*frameH);
   return candidates.sort((a,b)=>dist(a)-dist(b))[0]
 }
 function canSwitch(){
   return !visible()&&!before&&!active()&&!pending&&!drag&&!FinishRoom.open()
 }
 // Only switch between cameras in the same room. In particular a pinch
 // over a doorway, the landscape or a decoration must not start a walk.
 function approach(p){
   if(!primary[view]||!canSwitch())return false;
   const target=p?zone(p)?.[4]:primary[view];
   return parents[target]===view&&enter(target,true)
 }
 function closeup(){
   const parent=parents[view];
   return !!primary[parent]&&trail.at(-1)===parent&&canSwitch()
 }
 function controls(){
   if(visible())return;
   id('less').disabled=zoom<=1&&!closeup();
   const interactive=!pending&&!before&&!active()&&!drag&&!Garden.locked();
   const detail=frameMode==='manual'&&focusName===view;
   id('cookbook').hidden=!(Economy.enabled&&interactive&&view==='Kitchen'&&!detail&&!Garden.closeUp());
   const parent=detail?view:trail.at(-1)||parents[view];
   const other=pair[view],exit=id('stepOut'),side=id('stepSide');
   exit.hidden=!interactive||!parent||!rooms[parent];
   side.hidden=!interactive||detail||!other||!rooms[other]||parent===other;
   if(!exit.hidden)$('#stepOut span').textContent=detail?'Общий вид':rooms[parent];
   if(!side.hidden)$('#stepSide span').textContent=rooms[other];
   const key=interactive&&frameMode==='cover'&&!(Garden.open()&&Garden.closeUp())?view:'';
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
 id('stepOut').onclick=()=>{
   if(frameMode==='manual'&&focusName===view){focusName='';frameMode='cover';resize()}
   else if(trail.length)back();
   else if(parents[view])enter(parents[view])
 };
 id('stepSide').onclick=()=>enter(pair[view],true);
 function tap(p){
   if(visible()||before||active()||pending||drag||Garden.locked()||!bg.complete||!bg.naturalWidth)return false;
   if(p.x<0||p.y<0||p.x>1||p.y>1)return false;
   if(Garden.closeUp()){
     if(p.x>.18&&p.x<.82&&p.y<.76)styles(true);
     return true
   }
   const hit=zone(p,20);
   if(!hit)return false;
   const [x,y,,,target]=hit;
   if(target==='window'&&Garden.approach())return true;
   if(target==='landscape'||target==='window'){styles(true);return true}
   if(typeof target==='string')return enter(target,true);
   if(frameMode==='manual'&&focusName===view){focusName='';frameMode='cover';resize();return true}
   focusName=view;frameMode='manual';
   zoom=clamp(Math.max(cover*1.17,stageW/(frameW*target)),1,5);
   focusOn({x,y});remember();return true
 }
 function framing(z){
   if(pending&&catalogue[pending.k].hang)return 1;
   if(pending||active()||window.POCKET)return z;
   const cap={Living:1.16,Kitchen:1.2,Bedroom:1.21,Hall:1.24,Facade:1.12,Terrace:1.19};
   return Math.min(z,cap[view]||z)
 }
 function init(){
   id('whole').hidden=!!window.POCKET;
   if(window.POCKET){toggleMap(false);load();return}
   new ResizeObserver(fitMap).observe(space);homeMap()
 }
 function returnLabel(){
   if(pending||active()||before)return 'К декору';
   if(Garden.selected())return 'Подоконник';
   if(frameMode==='manual')return 'Общий вид';
   if(Garden.open()&&Garden.closeUp())return 'Кухня';
   if(FinishRoom.open())return 'К комнате';
   if(!id('propPanel').hidden&&!folded&&Dressing.mode()==='drape')return 'К декору';
   return rooms[trail.at(-1)]||(window.POCKET?'Назад':'План дома')
 }
 return {init,visible,renderMap,controls,light,back,tap,enter,approach,closeup,styleLabel,framing,returnLabel,
   atDetail:()=>frameMode==='manual'&&focusName===view,freeCamera:()=>{focusName=''}}
})();
