'use strict';
// A landscape is a separate preference. Changing it never rebuilds the
// interior, the undo stack, the garden or the pose of the camera.
const Scenery=(()=>{
 const names={winter:'Снежная зима',summer:'Летний сад',autumn:'Золотая осень',provence:'Прованс',amalfi:'Амальфи'};
 const original={standard:'winter',winter:'winter',lemon:'amalfi',modern:'summer',tavern:'autumn',provence:'provence'};
 const plans={winter:'standard',summer:'modern',amalfi:'lemon',autumn:'tavern',provence:'provence'};
 const selected=()=>Object.hasOwn(names,state.scenery)?state.scenery:null;
 const current=()=>selected()||original[look];
 // The roof, awning, garden path and their snow cover are baked into
 // the two outside shots. Keep those paired, without changing the room rig.
 const exterior=()=>current()===original[look]?look:plans[current()];
 function greenhouse(outside,key=current()){
   const warm=key!=='winter';
   const camera=outside?'Exterior-':warm?'Inside-':'';
   return 'garden/locked/'+camera+(warm?key+'-':'')+time+'.webp'
 }
 const url=stem=>{
   const f='scenery/'+stem+'.webp';
   return window.POCKET?.rooms[f]||f
 };
 const thumb=k=>url(k+'-'+time);
 const canvas=id('outside');
 let version=0,mapVersion=0,displayed='';
 function choices(box,done){
   for(const [k,name] of Object.entries({auto:'По стилю дома',...names})){
     const automatic=k==='auto',picked=(selected()||'auto')===k;
     const b=document.createElement('button');b.dataset.landscape=k;
     b.setAttribute('aria-pressed',String(picked));
     b.innerHTML='<img alt="" draggable="false"><span>'+name+'</span>'+
       (picked?'<i>'+svg('tick')+'</i>':'');
     const outside=Garden.locked()&&!Tour.visible();
     const file=outside?greenhouse(true,automatic?original[look]:k):
       'rooms/'+look+'/'+time+'/'+(rooms.Living?'Living':'Kitchen')+'.webp';
     b.firstChild.src=automatic||outside?(window.POCKET?.rooms[file]||file):thumb(k);
     b.onclick=()=>{
       if(automatic)delete state.scenery;else state.scenery=k;
       done()
     };
     box.append(b)
   }
 }
 function onMap(mode){
   const token=++mapVersion,model=id('model');
   const key=current(),ground=id('mapGround'),different=key!==original[look];
   $('#mapLandscape strong').textContent=names[key];
   $('#mapLandscape img').src=thumb(key);
   id('mapLandscape').setAttribute('aria-label','Пейзаж · '+names[key]+(selected()?'':' · по стилю дома'));
   // Don't expose the previous perspective through a newly clipped plan.
   model.classList.remove('separate');ground.hidden=true;
   if(!different)return;
   ground.src='plans/'+plans[key]+'-'+time+'-'+(mode==='plan'?'Top':'Iso')+'.webp';
   Promise.all([id('planArt').decode(),ground.decode()]).then(()=>{
     if(token!==mapVersion)return;
     model.classList.add('separate');ground.hidden=false
   }).catch(()=>{ /* The intact plan remains available offline. */ })
 }
 async function image(stem){
   const im=new Image();im.src=url(stem);
   await im.decode();return im
 }
 async function render(){
   const token=++version;
   const rect=outdoorFrames[view],key=current();
   const stamp=[view,time,look,key].join('/');
   if(displayed===stamp&&!canvas.hidden)return;
   canvas.hidden=true;canvas.dataset.done='yes';displayed='';
   if(!rect||key===original[look])return;
   const [x,y,w,h,W,H]=rect;
   canvas.dataset.done='no';
   try{
     const [picture,mask]=await Promise.all([image(key+'-'+time+'-'+view),image('cut-'+look+'-'+view)]);
     if(version!==token)return;
     if([picture,mask].some(im=>im.naturalWidth!==w||im.naturalHeight!==h)||layer.width!==W||layer.height!==H)throw Error('camera');
     canvas.width=w;canvas.height=h;
     const c=canvas.getContext('2d');
     c.drawImage(picture,0,0);
     c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0);
     c.globalCompositeOperation='source-over';
     Object.assign(canvas.style,{left:(100*x/W)+'%',top:(100*y/H)+'%',width:(100*w/W)+'%',height:(100*h/H)+'%'});
     displayed=stamp;canvas.hidden=false;canvas.dataset.done='yes'
   }catch{
     if(token!==version)return;
     canvas.dataset.done='error';tell('Не удалось загрузить пейзаж. Пока виден исходный вид.')
   }
 }
 function release(){
   ++version;displayed='';
   canvas.hidden=true;canvas.dataset.done='yes';
   if(canvas.width!==1||canvas.height!==1)canvas.width=canvas.height=1
 }
 return {choices,onMap,render,release,current,exterior,greenhouse,native:()=>current()===original[look],title:()=>names[current()]}
})();
