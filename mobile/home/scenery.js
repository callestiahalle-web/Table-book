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
   const camera=outside?(greenStage()===1?'Exterior-Repair-':'Exterior-'):warm?'Inside-':'';
   return 'garden/locked/'+camera+(warm?key+'-':'')+time+'.webp'
 }
 const url=stem=>{
   const f='scenery/'+stem+'.webp';
   return window.POCKET?.rooms[f]||f
 };
 const thumb=k=>previewSrc(url(k+'-'+time));
 const canvas=id('outside');
 const greenStage=()=>Economy.state()?.green?.stage??0;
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
     b.firstChild.src=automatic||outside?previewSrc(window.POCKET?.rooms[file]||file):thumb(k);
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
   const art=id('planArt');
   art.dataset.done='no';id('planLoading').hidden=false;
   const path=id('planVines'),stage=greenStage();
   path.hidden=stage!==0;
   if(stage===0){
     path.width=path.height=Math.min(1280,Math.ceil(Math.min(innerWidth,innerHeight)*Math.min(devicePixelRatio||1,2)));
     PlanVines.draw(path.getContext('2d'),stage,time,look,key,mode==='plan'?'Top':'Iso')
   }
   if(different)ground.src='plans/'+plans[key]+'-'+time+'-'+(mode==='plan'?'Top':'Iso')+'.webp';
   Promise.all([art.decode(),different&&ground.decode()]).then(()=>{
     if(token!==mapVersion)return;
     if(different){model.classList.add('separate');ground.hidden=false}
   }).catch(()=>{ /* The intact plan remains available offline. */ })
     .finally(()=>{if(token===mapVersion){id('planLoading').hidden=true;art.dataset.done='yes'}})
 }
 function leaveMap(){
   ++mapVersion;
   const path=id('planVines');
   path.hidden=true;
   if(path.width>1)path.width=path.height=1
 }
 async function image(stem,compact){
   const im=new Image();im.src=(compact?'compact/':'')+url(stem);
   await im.decode();return im
 }
 // Snow on the railing, steps and floor belongs to the foreground.
 // Use the Blender take and mask with all eleven snow objects hidden.
 const dryDeck=()=>view==='Terrace'&&original[look]==='winter'&&current()!=='winter';
 const roomFile=()=>dryDeck()?'scenery/dry-'+look+'-'+time+'.webp':
   'rooms/'+(view==='Facade'?exterior():look)+'/'+time+'/'+view+'.webp';
 // Only the displayed bitmap and its composites use a smaller raster. The
 // camera, decoration canvas, hit tests and shadow masks stay at source size.
 let compactAvailable=true;
 const small=()=>bg.getAttribute('src')?.startsWith('compact/');
 function fitsPhone(width){
   return Math.min(innerWidth,innerHeight)<=600&&matchMedia('(pointer:coarse)').matches&&
     width*Math.min(devicePixelRatio||1,2.25)<=1026
 }
 function show(src,full=false){
   const compact=view==='Terrace'&&!full&&compactAvailable&&!window.POCKET&&!framingAllowed()&&
     fitsPhone(Math.min(stage.clientWidth,stage.clientHeight*2052/1410));
   const file=compact?'compact/'+src:window.POCKET?.rooms[src]||src;
   bg.onload=()=>{id('unavailable').hidden=true};
   bg.onerror=()=>{if(!compact)id('unavailable').hidden=false};
   if(bg.getAttribute('src')!==file)bg.src=file;
   return render()
 }
 function detail(width){
   // Keep the full image until the next navigation; closing an editor
   // shouldn't trigger another download or interrupt a second selection.
   if(view!=='Terrace'||!small()||Tour.visible()||(!framingAllowed()&&fitsPhone(width)))return;
   SceneReady.start();
   show(roomFile(),true)
 }
 async function render(){
   const token=++version;
   const rect=outdoorFrames[view],key=current();
   const terrace=view==='Terrace',stage=greenStage(),swap=key!==original[look];
   const compact=terrace&&small(),pixels=n=>compact?Math.ceil(n/2):n;
   const stamp=[view,time,look,key,terrace?stage:'',compact].join('/');
   if(displayed===stamp&&!canvas.hidden)return;
   canvas.hidden=true;canvas.dataset.done='yes';displayed='';
   bg.style.visibility='';
   if(!rect||(!swap&&!terrace))return;
   const [,,w,h,W,H]=rect;
   canvas.dataset.done='no';
   if(terrace)bg.style.visibility='hidden';
   try{
     const cut=terrace?(dryDeck()?'cut-dry-':'cut-seated-'):'cut-';
     const [picture,mask,glass]=await Promise.all([
       swap&&image(key+'-'+time+'-'+view,compact),swap&&image(cut+look+'-'+view,compact),
       terrace&&TerraceVines.prepare(stage,time,key,compact),terrace&&bg.decode()
     ]);
     if(version!==token)return;
     if((swap&&[picture,mask].some(im=>im.naturalWidth!==pixels(w)||im.naturalHeight!==pixels(h)))||
       (terrace&&(bg.naturalWidth!==pixels(W)||bg.naturalHeight!==pixels(H)))||layer.width!==W||layer.height!==H)throw Error('camera');
     if(terrace)id('unavailable').hidden=true;
     if(!swap&&!glass){canvas.dataset.done='yes';return}
     // Native terraces only need the small overlay on the building.
     const [left,top,width,height]=swap?rect:[1346,102,600,400];
     canvas.width=pixels(width);canvas.height=pixels(height);
     const c=canvas.getContext('2d');
     // Scale the axes independently. The 905-pixel landscape has 453
     // reduced rows, and its bottom edge must still meet the original rail.
     c.scale(canvas.width/width,canvas.height/height);
     if(swap){
       c.drawImage(picture,0,0,w,h);
       c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0,w,h);
       c.globalCompositeOperation='source-over'
     }
     c.translate(-left,-top);
     if(glass)glass(c);
     Object.assign(canvas.style,{left:(100*left/W)+'%',top:(100*top/H)+'%',width:(100*width/W)+'%',height:(100*height/H)+'%'});
     displayed=stamp;canvas.hidden=false;canvas.dataset.done='yes';
   }catch{
     if(token!==version)return;
     // Fall back as one unit. Never expose a bare greenhouse or mix
     // masks of different resolutions while a partial deployment loads.
     if(compact){compactAvailable=false;return show(roomFile(),true)}
     canvas.dataset.done='error';
     if(terrace)id('unavailable').hidden=false;
     else tell('Не удалось загрузить пейзаж. Пока виден исходный вид.')
   }finally{
     if(token===version&&canvas.dataset.done==='yes')bg.style.visibility=''
   }
 }
 function release(){
   ++version;displayed='';
   canvas.hidden=true;canvas.dataset.done='yes';
   if(canvas.width!==1||canvas.height!==1)canvas.width=canvas.height=1
 }
 return {choices,onMap,leaveMap,show,detail,render,release,current,exterior,roomFile,greenhouse,native:()=>current()===original[look],title:()=>names[current()]}
})();
