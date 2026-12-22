'use strict';
// zoom = 1 always means the complete frame. The camera may look past the
// sides of a portrait viewport, but all picking stays in the original plane.
let frameW=1,frameH=1,frameMode='cover',stageW=1,stageH=1,cover=1;
let folded=false,spots=[],spotIndex=0;
const centerPoint=()=>({x:(stageW/2-px)/(frameW*zoom),y:(stageH/2-py)/(frameH*zoom)});
const maxZoom=()=>Garden.closeUp()?4:Garden.open()?10:5;
const placeAxis=(offset,viewport,frame)=>frame<=viewport?(viewport-frame)/2:clamp(offset,viewport-frame,0);

function transform(pinch){
 px=placeAxis(px,stageW,frameW*zoom);py=placeAxis(py,stageH,frameH*zoom);
 plane.style.transform='translate('+px+'px,'+py+'px) scale('+zoom+')';
 id('more').disabled=zoom>=maxZoom();
 outline();
 // Keep coordinates and picking synchronous. Two fingers can deliver two
 // different scales in one frame; paint the markers at the last one.
 if(pinch&&pending){
   if(!pinch.guideFrame)pinch.guideFrame=requestAnimationFrame(()=>{
     pinch.guideFrame=0;
     if(drag===pinch&&pending&&!Tour.visible())guides()
   })
 }else guides();
 Tour.controls()
}
function focusOn(p){
 px=stageW/2-p.x*frameW*zoom;py=stageH/2-p.y*frameH*zoom;transform()
}
function resize(){
 const old=centerPoint(),ar=Garden.closeUp()?WindowShot.aspect:layer.width/layer.height;
 stageW=stage.clientWidth;stageH=stage.clientHeight;
 if(!stageW||!stageH)return;
 frameW=Math.min(stageW,stageH*ar);frameH=frameW/ar;
 plane.style.width=frameW+'px';plane.style.height=frameH+'px';
 cover=clamp(Math.max(stageW/frameW,stageH/frameH),1,5);
 if(frameMode==='cover'){
   if(Garden.locked()){zoom=1;focusOn({x:.5,y:.5});return}
   if(Garden.closeUp()){
     const focus=Garden.focus();
     zoom=focus?clamp(Math.min(stageW/(.41*frameW),stageH/(.40*frameH)),1,maxZoom()):Math.min(cover,1.10);
     focusOn(focus?{x:focus.x,y:focus.y-.12}:{x:.5,y:.56});return
   }
   zoom=Tour.framing(cover);
   const o=active(),pt=spots[spotIndex]?.pt;
   const base=pt||o;
   if(pt&&spots[spotIndex].a.extra&&spotIndex>0)zoom=Math.max(zoom,Math.min(4.4,stageW/(frameW*.25)));
   const atTable=view==='Sofa'&&base&&camera.areas[base.area]?.id==='games';
   focusOn(atTable?{x:clamp(base.x,.315,.36),y:base.y}:
     base||{x:({Sofa:.35,Living:.52,TV:.54,Kitchen:.372,Bath:.38})[view]??.5,y:.53})
 }else focusOn(old)
}
function zoomAt(z,x,y){
 Tour.freeCamera();
 frameMode='manual';z=clamp(z,1,maxZoom());
 const p={x:(x-px)/(frameW*zoom),y:(y-py)/(frameH*zoom)};
 const f=z/zoom;px=x-(x-px)*f;py=y-(y-py)*f;zoom=z;transform();
 if(f>1)approachShot(p)
}
// Use the original point between the fingers, even when the frame is
// clamped to the viewport. Switch only after the last finger lifts.
function approachShot(point){
 if(zoom>=2.1&&Tour.approach(point))return;
 if(!Garden.open()||Garden.closeUp()||Garden.selected()||zoom<2.6)return;
 const p=centerPoint();
 if(p.x>.253&&p.x<.469&&p.y>.24&&p.y<.57)Garden.approach()
}
function zoomBy(delta){
 if(delta>0&&frameMode!=='manual'&&Tour.approach())return;
 if(delta<0&&(frameMode!=='manual'||zoom<=1)&&Tour.closeup()){Tour.back();return}
 const c=active()||centerPoint();
 zoomAt(zoom+delta,px+c.x*frameW*zoom,py+c.y*frameH*zoom)
}
id('more').onclick=()=>zoomBy(.5);id('less').onclick=()=>zoomBy(-.5);
id('zoom').onclick=()=>{
 if(Tour.closeup())Tour.back();
 Tour.freeCamera();Garden.wide();
 zoom=1;frameMode='wide';resize()
};
stage.addEventListener('wheel',e=>{
 e.preventDefault();
 const b=stage.getBoundingClientRect();zoomAt(zoom*(e.deltaY<0?1.18:1/1.18),e.clientX-b.left,e.clientY-b.top)
},{passive:false});

// A set of placement spots or a single drag owns its overlay. No decoded
// images or room-sized offscreen buffers are retained between gestures.
const guidePaint=new WeakMap();
function guides(){
 const el=id('message'),w=layer.width,h=layer.height;
 const moving=drag?.type==='move'&&drag.moved;
 const subject=pending||(moving&&rows[drag.index]);
 const hot=moving?drag.preview:null;
 const hidden=before||!subject||Tour.visible(),hideMessage=hidden||!moving;
 if(!hideMessage){
   const label=hot?camera.areas[hot.area].name:catalogue[subject.k].hang?'Здесь нет крепления':'Здесь поставить нельзя';
   if(el.textContent!==label)el.textContent=label
 }
 if(el.hidden!==hideMessage)el.hidden=hideMessage;
 if(hidden){
   if(zoneCanvas.width!==1||zoneCanvas.height!==1)zoneCanvas.width=zoneCanvas.height=1;
   return
 }
 const f=w/(frameW*zoom),mask=view==='Kitchen'?cacheImg(look):null;
 const maskReady=!!(mask?.complete&&mask.naturalWidth);
 const owner=pending?spots:drag,prev=guidePaint.get(owner);
 // Panning a fixed-scale camera or moving within one surface changes
 // neither its world-space silhouette nor the highlighted support.
 // releaseRoom() shrinks this canvas, so dimensions also invalidate it.
 if(zoneCanvas.width===w&&zoneCanvas.height===h&&prev&&prev.camera===camera&&
    prev.look===look&&prev.k===subject.k&&prev.s===subject.s&&prev.f===f&&
    prev.area===hot?.area&&prev.maskReady===maskReady)return;
 if(zoneCanvas.width!==w||zoneCanvas.height!==h){zoneCanvas.width=w;zoneCanvas.height=h}
 else overlay.clearRect(0,0,w,h);
 for(const {a,pt} of pending?spots:Placement.zones(camera,subject)){
   if(pending&&a.mount)continue;
   const on=hot&&hot.area===a.i,path=new Path2D();
   if(a.mount){
     const pin=Placement.project(camera,a.anchor,a.z);
     path.arc(pin.x*w,pin.y*h,14*f,0,Math.PI*2)
   }else for(const [i,p] of Placement.projected(camera,a,a.poly).entries())path[i?'lineTo':'moveTo'](p.x*w,p.y*h);
   path.closePath();
   overlay.save();overlay.lineJoin='round';
   overlay.fillStyle=on?'rgba(246,207,112,.44)':'rgba(72,152,116,.43)';
   overlay.strokeStyle=on?'#784a22':'#255c49';overlay.lineWidth=3.1*f;
   overlay.fill(path);overlay.stroke(path);
   overlay.strokeStyle=on?'#ffe9a8':'#fbfff4';overlay.lineWidth=1.5*f;overlay.stroke(path);
   overlay.restore()
 }
 if(maskReady){
   overlay.save();overlay.globalCompositeOperation='destination-out';overlay.drawImage(mask,0,0,w,h);overlay.restore()
 }
 // Keep nearby shelf markers distinct at phone scale. Hit-testing still
 // uses a full fingertip radius, preferring the closest physical support.
 if(pending)for(const {pt,a} of spots){
   const gap=Math.min(...spots.filter(s=>s.pt!==pt).map(s=>
     Math.hypot(w*(s.pt.x-pt.x),h*(s.pt.y-pt.y))/f));
   const r=clamp(gap*.37,4,a.extra?10:13);
   overlay.save();overlay.translate(w*pt.x,h*pt.y);overlay.scale(f,f);
   overlay.beginPath();overlay.arc(0,0,r,0,Math.PI*2);
   overlay.fillStyle='#175744';overlay.fill();overlay.strokeStyle='#fffef9';
   overlay.lineWidth=r<=7?1.2:1.75;overlay.stroke();
   const plus=r*.46;
   overlay.beginPath();overlay.moveTo(-plus,0);overlay.lineTo(plus,0);
   overlay.moveTo(0,-plus);overlay.lineTo(0,plus);overlay.lineWidth=Math.min(2,r*.23);overlay.stroke();
   overlay.restore()
 }
 guidePaint.set(owner,{camera,look,k:subject.k,s:subject.s,f,area:hot?.area,maskReady})
}

function pick(k){
 if(drag)return;
 pending=item(k,0,0);sel=-1;before=false;
 // A plus must be actionable even on a table that already holds another
 // item. Search only this support, preserving all footprint checks.
 spots=[];
 // Show one plus per available support, using the largest size that fits.
 // Only new narrow ledges may auto-fit; existing placements keep their size.
 const used=new Set();
 for(const s of [100,90,80,70,60]){
   const candidate={...pending,s};
   for(const {a,poly} of Placement.zones(camera,candidate)){
     if(used.has(a)||(s<100&&!a.extra))continue;
     const center=Placement.project(camera,Placement.centroid(poly),a.z);
     const pt=Placement.spot(camera,candidate,rows,center,(_,area)=>area===a?0:Infinity);
     if(pt){spots.push({a,pt:{...pt,s}});used.add(a)}
   }
 }
 if(!spots.length){
   pending=null;update();tell('Здесь уже нет свободного места');return
 }
 // Default to the coffee table in the living room. A tap on another
 // highlighted surface always takes priority over this initial framing.
 spots.sort((a,b)=>Number(b.a.id==='games')-Number(a.a.id==='games'));
 spotIndex=0;id('nextSpot').hidden=spots.length<2;
 id('pickName').textContent=catalogue[k].label;
 $('#pending small').textContent=catalogue[k].hang?'Коснись крепления':'Коснись выделенного места';
 frameMode='cover';update();resize()
}
id('nextSpot').onclick=()=>{
 spotIndex=(spotIndex+1)%spots.length;
 frameMode='cover';resize();syncTray();
 const {a,pt}=spots[spotIndex];tell(a.name+(pt.s<100?' · '+pt.s+'%':''))
};
function put(e){
 const p=local(e);
 const near=spots.map(s=>({pt:s.pt,d:Math.hypot((s.pt.x-p.x)*frameW,(s.pt.y-p.y)*frameH)*zoom}))
   .sort((a,b)=>a.d-b.d)[0];
 const pos=near?.d<=18?near.pt:valid(pending,p,Math.min(.025,9/(frameW*zoom)));
 if(!pos){tell('Коснись свободного места в подсветке');return}
 const k=pending.k;
 id('toast').hidden=true;pending=null;spots=[];add(k,pos);
 if(pos.s<100)tell('Подобран размер · '+pos.s+'%')
}
function exitEdit(){
 sel=-1;pending=null;spots=[];before=false;update()
}
function syncTray(){
 const o=active();
 if(!pending)spots=[];
 id('library').hidden=!!pending||!!o&&!before;
 id('edit').hidden=!o||before;id('pending').hidden=!pending;
 if(pending){
  id('picked').src=thumbnail(pending.k);
  $('#nextSpot span').textContent=(spotIndex+1)+'/'+spots.length
 }
 id('tray').hidden=folded;
 id('fold').setAttribute('aria-expanded',String(!folded));
 id('fold').setAttribute('aria-label',folded?'Развернуть':'Свернуть');
 id('tip').parentElement.hidden=!before;
 id('tip').textContent=before?'Коснись комнаты, чтобы вернуть декор':'';
 remember()
}
id('done').onclick=exitEdit;id('cancel').onclick=exitEdit;
id('fold').onclick=()=>{folded=!folded;syncTray()};
for(const type of ['dec','wall','floor']){
 id(type+'Tab').onclick=()=>{
   Garden.leave();
   folded=false;before=false;id('tray').hidden=false;
   FinishRoom.show(type==='dec'?null:type);resize()
 }
}
for(const btn of document.querySelectorAll('[data-dir]')){
 btn.onclick=()=>{
   const [dx,dy]=btn.dataset.dir.split(',').map(Number),o=active();
   if(!o||drag)return;
   const x=o.x+dx/(frameW*zoom),y=o.y+dy/(frameH*zoom);
   const p=valid(o,{x,y});
   if(!p||p.area!==o.area||Math.hypot((o.x-p.x)*frameW,(o.y-p.y)*frameH)<.001){
     tell('Дальше нет свободного места');return
   }
   modify(()=>Placement.place(camera,o,p))
 }
}

// Until pointerup a drag is a visual preview only. A second contact discards
// that preview and both fingers belong to the camera until both have lifted.
const fingers=new Map();
const pullHint=id('pullHint');
function hidePull(){
 pullHint.hidden=true
}
function pull(d,dx,dy){
 // Lock direction once per touch. A reversal cancels the return, and
 // crossing the threshold never changes the scene until the finger lifts.
 const threshold=clamp(stageH*.2,44,74);
 const ratio=clamp(dy/threshold,0,1);
 d.release=ratio===1&&dy>Math.abs(dx)*1.45;
 if(pullHint.hidden!==(dy<12))pullHint.hidden=dy<12;
 pullHint.classList.toggle('ready',d.release);
 const label=Tour.returnLabel();
 if(pullHint.lastElementChild.textContent!==label)pullHint.lastElementChild.textContent=label;
}
const distance=(a,b)=>Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));
function pair(){
 const [a,b]=fingers.values(),r=stage.getBoundingClientRect();
 return {x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,d:distance(a,b)}
}
function startGesture(e){
 if(e.button)return;
 stage.setPointerCapture(e.pointerId);
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(fingers.size>1){
   if(fingers.size===2){
     hidePull();Tour.freeCamera();
     drag={type:'pinch',...pair(),zoom,px,py,fromItem:drag?.type==='move'};draw();outline();guides()
   }
   return
 }
 const p=local(e),found=pending||before||Garden.closeUp()||Garden.locked()?-1:hit(p);
 const i=Garden.open()&&rows[found]?.k!=='book'?-1:found,o=rows[i];
 drag={pid:e.pointerId,x:e.clientX,y:e.clientY,type:o?'move':'pan',px,py,
   mayReturn:e.pointerType==='touch'&&!o&&
     (frameMode==='cover'||Tour.atDetail()||frameH*zoom<=stageH+.5),
   index:i,dx:o?o.x-p.x:0,dy:o?o.y-p.y:0}
}
function moveGesture(e){
 if(!fingers.has(e.pointerId)||!drag)return;
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 const d=drag;
 if(d.type==='pinch'){
   if(fingers.size!==2)return;
   const pt=pair();frameMode='manual';zoom=clamp(d.zoom*pt.d/d.d,1,maxZoom());
   px=pt.x-(d.x-d.px)*zoom/d.zoom;py=pt.y-(d.y-d.py)*zoom/d.zoom;transform(d);return
 }
 if(d.pid!==e.pointerId)return;
 const dx=e.clientX-d.x,dy=e.clientY-d.y;
 // Ignore the initial sideways wobble of a thumb before locking a return.
 if(!d.moved&&Math.hypot(dx,dy)>(d.mayReturn?13:7)){
   d.moved=true;
   if(d.mayReturn&&dy>Math.abs(dx))d.type='pull'
 }
 if(!d.moved)return;
 if(d.type==='pull'){pull(d,dx,dy);return}
 if(d.type==='pan'){
   frameMode='manual';px=d.px+dx;py=d.py+dy;transform();return
 }
 const o=rows[d.index],r=stage.getBoundingClientRect(),p=local(e);
 const inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
 const tolerance=Math.min(.013,6/(frameW*zoom));
 const pos=inside&&(valid(o,{x:p.x+d.dx,y:p.y+d.dy},tolerance)||valid(o,p,tolerance));
 d.preview=pos?copy(o):null;
 if(pos)Placement.place(camera,d.preview,pos);
 draw(true);guides();if(!id('border').hidden)outline()
}
function stopGesture(e,cancel=false){
 if(!fingers.has(e.pointerId))return;
 const d=drag;
 if(!cancel&&d?.type!=='pinch')moveGesture(e);
 fingers.delete(e.pointerId);
 if(!d||d.type==='pinch'){
   if(cancel&&d)d.cancelled=true;
   if(!fingers.size){
     drag=null;
     if(d?.guideFrame){cancelAnimationFrame(d.guideFrame);guides()}
     if(d&&!d.cancelled&&!d.fromItem&&zoom>d.zoom){
       approachShot({x:(d.x-d.px)/(frameW*d.zoom),y:(d.y-d.py)/(frameH*d.zoom)})
     }
     Tour.controls();remember()
   }
   return
 }
 drag=null;
 if(d.type==='pull'){
   hidePull();
   if(!cancel&&d.release)handleBack();
   return
 }
 if(cancel){update();return}
 if(d.type==='move'){
   if(!d.moved&&rows[d.index]?.k==='book'&&Economy.enabled){
     // Keep the scene untouched on a tap. Dragging still moves the book.
     if(e.pointerType==='touch')lastTap={x:e.clientX,y:e.clientY};
     Economy.readBook();return
   }
   if(Garden.open()&&d.moved)Garden.leave();
   const start=capture();sel=d.index;
   if(d.moved&&d.preview){
     Object.assign(active(),d.preview);commit(start)
   }else{
     if(d.moved)tell('Предмет остался на месте');
     update()
   }
 }else if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<=7){
   const point=local(e);
   if(pending)put(e);
   else if(before||active())exitEdit();
   else if(HomeGames.table(point)){
     // Opening a modal can put a game cell under the native follow-up click.
     if(e.pointerType==='touch')lastTap={x:e.clientX,y:e.clientY}
   }
   else if(!Garden.tap(point)&&!Tour.tap(point))exitEdit()
 }else{Tour.controls();remember()}
}
stage.addEventListener('pointerdown',startGesture);
stage.addEventListener('pointermove',moveGesture);
stage.addEventListener('pointerup',e=>stopGesture(e));
for(const type of ['pointercancel','lostpointercapture'])stage.addEventListener(type,e=>stopGesture(e,true));
function cancelGesture(){
 if(!drag)return;
 hidePull();
 if(drag.guideFrame)cancelAnimationFrame(drag.guideFrame);
 fingers.clear();drag=null;update()
}
window.addEventListener('blur',cancelGesture);

id('undo').onclick=()=>Garden.open()?Garden.history(false):restore(undo,redo);
id('redo').onclick=()=>Garden.open()?Garden.history(true):restore(redo,undo);

// Chrome may suppress a compatibility click after a drag or drawer swipe.
// Use the actual touch release once, including on the very next tap.
// Pointer cancellation and the movement threshold keep scrolling inert.
// Mouse, keyboard and accessibility activation still use native click.
let contact=null,lastTap=null;
document.addEventListener('pointerdown',e=>{
 lastTap=null;
 if(e.pointerType!=='touch')return;
 const btn=e.target.closest('button');
 // Opening a recipe removes the iframe. A synthetic click on pointerup would
 // send the native click to the book and close the newly opened recipe.
 contact=e.isPrimary&&btn&&!btn.disabled&&!btn.hasAttribute('data-recipe')?{btn,pid:e.pointerId,x:e.clientX,y:e.clientY}:null
},true);
document.addEventListener('pointercancel',()=>contact=null,true);
document.addEventListener('pointermove',e=>{
 if(contact?.pid===e.pointerId&&Math.hypot(contact.x-e.clientX,contact.y-e.clientY)>9)contact=null
},true);
document.addEventListener('pointerup',e=>{
 if(contact?.pid!==e.pointerId)return;
 const {btn,x,y}=contact;contact=null;
 if(e.target.closest('button')!==btn||btn.disabled||Math.hypot(e.clientX-x,e.clientY-y)>9)return;
 lastTap={x:e.clientX,y:e.clientY};
 btn.click()
},true);
document.addEventListener('click',e=>{
 // Rendering a new strip can take longer than a fixed timeout. The native
 // compatibility click may land on a different button after the layout moves.
 if(!e.detail||!lastTap)return;
 if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents)return;
 if(Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)>10)return;
 lastTap=null;e.preventDefault();e.stopImmediatePropagation()
},true);

// Scrolling a strip must not select an item. The native horizontal scroller
// handles touch and trackpad. A mouse can also scroll using its wheel.
const drawer=id('drawer');
drawer.addEventListener('wheel',e=>{
 const strip=e.target.closest('.strip');if(!strip||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
 e.preventDefault();strip.scrollLeft+=e.deltaY
},{passive:false});
let swipe;
drawer.addEventListener('pointerdown',e=>{
 if(e.target.closest('#edit,#pending,input')||!e.isPrimary)return;
 swipe={id:e.pointerId,x:e.clientX,y:e.clientY}
});
drawer.addEventListener('pointermove',e=>{
 if(!swipe||swipe.id!==e.pointerId)return;
 const dy=e.clientY-swipe.y,dx=e.clientX-swipe.x;
 if(Math.abs(dx)>15){swipe=null;return}
 if(Math.abs(dy)<20)return;
 drawer.setPointerCapture(e.pointerId);
 swipe=null;folded=dy>0;syncTray()
});
for(const k of ['pointerup','pointercancel'])window.addEventListener(k,()=>swipe=null);

const sheet=id('sheet');
function showSheet(name,title){
 for(const el of ['settings','contents','options','roof','themes'])id(el).hidden=el!==name;
 id('notice').hidden=true;id('sheetTitle').textContent=title;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;remember()
}
id('details').onclick=()=>showSheet('settings',catalogue[active().k].label);
id('menu').onclick=()=>{
 id('landscapeTitle').textContent=Scenery.title();
 showSheet('options','Мой дом')
};
id('close').onclick=()=>sheet.close();
sheet.addEventListener('click',e=>{
 const b=sheet.getBoundingClientRect();
 if(e.target===sheet&&(e.clientY<b.top||e.clientX<b.left||e.clientX>b.right||e.clientY>b.bottom))sheet.close()
});
sheet.addEventListener('cancel',e=>{e.preventDefault();sheet.close()});
id('count').onclick=()=>{
 const list=id('stack');list.replaceChildren();
 for(let j=rows.length-1;j>=0;j--){
   const o=rows[j],b=document.createElement('button');
   b.innerHTML='<img alt="" src="'+path(o)+'">'+catalogue[o.k].label+'<small>Слой '+(j+1)+'</small>';
   b.setAttribute('aria-pressed',String(j===sel));
   b.onclick=()=>{
     sheet.close();pending=null;before=false;sel=j;update();resize();focusOn(o)
   };list.append(b)
 }
 showSheet('contents','В кадре · '+rows.length)
};
id('compare').onclick=()=>{sheet.close();pending=null;before=!before;update()};
id('roofLink').hidden=!!window.POCKET;
id('roofLink').onclick=()=>{
 id('roofPhoto').src='rooms/'+Scenery.exterior()+'/'+time+'/Roof.webp';
 showSheet('roof','Дом снаружи')
};
id('toGarden').onclick=()=>{sheet.close();Tour.enter('Facade')};

// The embedding host owns the navigation stack. When opened by itself the
// page keeps one history entry for the current editing session.
const standalone=window.parent===window;
function canStep(){
 if(!window.POCKET)return sheet.open||!Tour.visible();
 return sheet.open||pending||before||active()||Garden.open()||Garden.locked()||FinishRoom.open()||frameMode==='manual'||!folded
}
function remember(){
 if(!standalone||!canStep()||history.state?.homeEditing)return;
 try{history.pushState({...history.state,homeEditing:true},'')}catch{}
}
function handleBack(){
 if(HomeGames.back()||Economy.back()||Conservatory.back())return true;
 if(sheet.open){sheet.close();return true}
 if(Tour.visible())return false;
 if(drag){cancelGesture();return true}
 if(pending||before||active()){exitEdit();return true}
 if(Garden.back())return true;
 if(FinishRoom.open()){FinishRoom.show(null);return true}
 if(frameMode==='manual'){frameMode='cover';resize();return true}
 if(!id('propPanel').hidden&&!folded&&Dressing.mode()==='drape'&&Dressing.reset())return true;
 if(window.POCKET&&Tour.closeup())return Tour.back();
 if(!window.POCKET)return Tour.back();
 if(!folded){folded=true;syncTray();return true}
 return false
}
window.TableBookHome=Object.freeze({handleBack});
if(standalone)window.addEventListener('popstate',()=>{
 if(!history.state?.homeEditing&&handleBack())remember()
});
id('leave').onclick=()=>host?host.back():handleBack();
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
   if(handleBack()){e.preventDefault();e.stopPropagation()}
   else if(host){e.preventDefault();host.back()}
 }
});
FinishRoom.init();
if(Economy.enabled)Economy.init().then(ok=>{
 if(ok){
   if(new URLSearchParams(location.search).get('book')==='1')Economy.readBook(true);
   else {Garden.reloadPots();Tour.init()}
 }
});
else {
  id('house').hidden=true;
  const notice=id('homeLoad');notice.hidden=false;
  notice.textContent='Чтобы открыть дом, войди в свою учётную запись в Table Book.';
  const link=document.createElement('a');link.textContent='К книге';link.href='../../';notice.append(link)
}
new ResizeObserver(resize).observe(id('mat'));
if(!storage)tell('Сохранение недоступно. Правки видны до закрытия.')
