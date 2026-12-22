'use strict';
// Finishes are expressed in metres. Invert the camera projection on each
// wall/floor independently so the repeat is stationary across viewpoints.
const FinishRoom=(()=>{
 const background=typeof document==='undefined';
 if(background)importScripts('tiles.js','walls-extra.js','floors-extra.js');
 const library=[...FinishTiles,...MoreWalls,...MoreFloors];
 // OffscreenCanvas anti-aliases the clipped patterns in these three tiles
 // differently. Keep their source pixels identical to the standalone HTML.
 const domTiles=new Set(['custom','terra','deco','marquetry']);
 let category='wall';
 let onPick=(type,key,apply)=>apply();
 const group={Kitchen:'Кухня',Living:'Гостиная',Bedroom:'Спальня',Hall:'Коридор',WC:'Санузел',Laundry:'Постирочная',Bath:'Ванная'};
 const family=v=>({Sofa:'Living',TV:'Living',Closet:'Bedroom',Bench:'Laundry',Sink:'Bath'})[v]||v;
 const packages=new Map(),pending=new Map(),tiles=new Map(),pics=new Map();
 let slider=null,opened=false,token=0,current='',block=null,paintFrame=0;
 const mount=background?null:document.getElementById('finishLayer');
 function register(key,pack){
   if(!window.POCKET&&packages.size>=4)packages.delete(packages.keys().next().value);
   packages.set(key,pack)
 }
 function request(key){
   if(packages.has(key))return Promise.resolve(packages.get(key));
   if(pending.has(key))return pending.get(key);
   const p=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='finishes/'+key+'.js';
    script.onload=()=>{script.remove();pending.delete(key);if(!packages.has(key))reject(Error('Пустой набор масок'));else resolve(packages.get(key))};
    script.onerror=()=>{script.remove();pending.delete(key);reject(Error('Не открылись маски '+key))};
    document.head.append(script)
   });
   pending.set(key,p);return p
 }
 function canvas(w,h){
   if(background)return new OffscreenCanvas(w,h);
   const el=document.createElement('canvas');el.width=w;el.height=h;return el
 }
 async function picture(src){
   if(background){
     // Mask packs embed PNGs. Decode locally without fetch (connect-src 'none').
     const base64=src.slice(src.indexOf(',')+1);
     let bytes;
     if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(base64);
     else{
       const binary=atob(base64);
       bytes=new Uint8Array(binary.length);
       for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
     }
     return createImageBitmap(new Blob([bytes],{type:'image/png'}))
   }
   const im=new Image();im.src=src;await im.decode();return im
 }
 async function prepare({bundle,mode},w,h){
   const [mask,light]=await Promise.all([picture(bundle.mask),picture(bundle[mode])]);
   if(mask.width!==w||mask.height!==h)throw Error('Размер маски не совпадает с кадром');
   const tmp=canvas(w,h),ctx=tmp.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(mask,0,0);mask.close?.();
   const ids=ctx.getImageData(0,0,w,h).data;
   ctx.drawImage(light,0,0,w,h);light.close?.();
   const luminance=ctx.getImageData(0,0,w,h).data;
   const planes=bundle.planes.slice();
   if(bundle.optics){
    // Flatten the reflected and transmitted portions into unused mask channels.
    // Red holds the plane ID, green distinguishes optics, blue records the panes.
    const extra=bundle.optics;
    const [mask2,light2,glass]=await Promise.all([picture(extra.mask),picture(extra[mode]),extra.panes?picture(extra.panes):null]);
    if(mask2.width!==w||mask2.height!==h)throw Error('Размер отражения не совпадает с кадром');
    const read=image=>{ctx.clearRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);image.close?.();return ctx.getImageData(0,0,w,h).data};
    const m=read(mask2),lightMap=read(light2),panes=glass&&read(glass);
    const dst32=new Uint32Array(luminance.buffer),src32=new Uint32Array(lightMap.buffer);
    for(let i=0;i<ids.length;i+=4)if(m[i+3]&&m[i]>15){
      ids[i]=m[i];ids[i+1]=8;ids[i+2]=panes?panes[i+3]:0;ids[i+3]=m[i+3];
      dst32[i>>2]=src32[i>>2]
    }
    for(const pl of extra.planes)planes.push({...pl,id:pl.id+8,glass:!!glass})
   }
   tmp.width=1;tmp.height=1;
   return {planes,ids,luminance}
 }
 function inverse(m,{axis,value},w,h){
   const k='xyz'.indexOf(axis),u=k===0?1:0,v=k===2?1:2;
   const [[a,b,c],[d,e,f],[l,n,r]]=[m[0],m[1],m[3]].map(row=>[row[u],row[v],row[3]+row[k]*value]);
   // Adjugate. The common determinant cancels in the perspective divide.
   const rows=[[e*r-f*n,c*n-b*r,b*f-c*e],[f*l-d*r,a*r-c*l,c*d-a*f],[d*n-e*l,b*l-a*n,a*e-b*d]];
   return rows.map(([x,y,z])=>[2*x/w,-2*y/h,z-x+y+x/w-y/h])
 }
 function tile(id){
   if(!tiles.has(id)){
     if(tiles.size>=6)tiles.delete(tiles.keys().next().value);
     const spec=library.find(t=>t.id===id);
     tiles.set(id,{...spec,canvas:spec.draw()})
   }
   return tiles.get(id)
 }
 function levels(source){
   const chain=[];let t=source;
   while(true){
     const x=t.getContext('2d',{willReadFrequently:true});
     chain.push({d:x.getImageData(0,0,t.width,t.height).data,w:t.width,h:t.height});
     if(Math.min(t.width,t.height)<12)break;
     const c=canvas(Math.round(t.width/2),Math.round(t.height/2));
     c.getContext('2d').drawImage(t,0,0,c.width,c.height);t=c
   }
   return chain
 }
 async function material(spec){
   if(!spec)return null;
   if(spec.id==='plain')return {rgb:[1,3,5].map(i=>parseInt(spec.color.substr(i,2),16))};
   let t;
   if(spec.id==='custom'){
    if(!pics.has(spec.data)){
      const im=await picture(spec.data),el=canvas(im.width,im.height);
      el.getContext('2d').drawImage(im,0,0);
      if(pics.size>6)pics.clear();
      pics.set(spec.data,{canvas:el,width:.8,height:.8*el.height/el.width})
    }
    t=pics.get(spec.data)
   }else t=tile(spec.id);
   if(!t.levels){t.levels=levels(t.canvas);t.canvas=null}
   return {levels:t.levels,width:t.width*spec.scale/100,height:t.height*spec.scale/100}
 }
 function paint(data,wall,floor,w,h,projection){
   const img=new ImageData(w,h),dst=img.data;
   const {ids,luminance}=data,slots=[];
   for(const pl of data.planes){
     const horizontal=pl.axis==='z',mat=horizontal?floor:wall;if(!mat)continue;
     // Reflect world coordinates across the silvered face before projection.
     // The room and mirror therefore sample the same physical wallpaper repeat.
     const m=pl.mirrorY?projection.map(([a,b,c,d])=>[a,-b,c,d+2*pl.mirrorY*b]):projection;
     const [a,b,c]=inverse(m,pl,w,h);
     slots[pl.id]={...mat,a,b,c,horizontal,mirror:!!pl.mirrorY,glass:pl.glass,behind:pl.behindGlass}
   }
   for(let y=0;y<h;y++){
    for(let x=0,x4=y*w*4;x<w;x++,x4+=4){
     const alpha=ids[x4+3];if(!alpha)continue;
     const t=slots[((ids[x4]+16)>>5)+ids[x4+1]];if(!t)continue;
     let rr,gg,bb;
     if(t.rgb){rr=t.rgb[0];gg=t.rgb[1];bb=t.rgb[2]}
     else{
      const {a,b,c,levels}=t;
      const den=c[0]*x+c[1]*y+c[2];if(Math.abs(den)<1e-12)continue;
      const u=(a[0]*x+a[1]*y+a[2])/den,v=(b[0]*x+b[1]*y+b[2])/den;
      const du=Math.max(Math.abs(a[0]-u*c[0]),Math.abs(a[1]-u*c[1]))*levels[0].w/t.width;
      const dv=Math.max(Math.abs(b[0]-v*c[0]),Math.abs(b[1]-v*c[1]))*levels[0].h/t.height;
      const lod=Math.max(0,Math.min(levels.length-1,Math.floor(Math.log2(Math.max(du,dv)/Math.abs(den)*.86))));
      const {d,w:tw,h:th}=levels[lod];
      const uu=u/t.width,vv=(t.horizontal?v:2.79-v)/t.height;
      const ix=(uu-Math.floor(uu))*tw,iy=(vv-Math.floor(vv))*th;
      const i=ix|0,j=iy|0,fx=ix-i,fy=iy-j;
      const p=4*(tw*j+i),px=i===tw-1?p-4*(tw-1):p+4,off=j===th-1?-4*tw*(th-1):4*tw;
      const m=(1-fx)*(1-fy),n=fx*(1-fy),o=(1-fx)*fy,f=fx*fy;
      rr=d[p]*m+d[px]*n+d[p+off]*o+d[px+off]*f;
      gg=d[p+1]*m+d[px+1]*n+d[p+off+1]*o+d[px+off+1]*f;
      bb=d[p+2]*m+d[px+2]*n+d[p+off+2]*o+d[px+off+2]*f
     }
     dst[x4]=rr*luminance[x4]/165;dst[x4+1]=gg*luminance[x4+1]/165;dst[x4+2]=bb*luminance[x4+2]/165;
     // Let highlights, shadows and the tint of each sheet of glass show through.
     if(t.mirror){
      dst[x4]*=.91;dst[x4+1]*=.93;dst[x4+2]*=.94;
      dst[x4+3]=alpha*(t.behind?.79:.952)
     }else if(t.glass){
      const depth=ids[x4+2]/128;
      dst[x4]*=1-.065*depth;dst[x4+1]*=1-.029*depth;dst[x4+2]*=1-.012*depth;
      dst[x4+3]=alpha*(1-.18*depth)
     }else dst[x4+3]=alpha
    }
   }
   return img
 }
 function shade(data,wall,floor,output=mount,projection=camera.m){
   output.getContext('2d').putImageData(paint(data,wall,floor,output.width,output.height,projection),0,0)
 }
 // The hosted app runs the original, full-size texture generator and
 // perspective shader in this same script on a dedicated thread. Only
 // the main thread touches DOM images, custom files and storage.
 if(background){
   self.onmessage=async({data:{mask,wall,floor,w,h,m}})=>{
     try{
       if(mask)block=await prepare(mask,w,h);
       const img=paint(block,wall?.ready||await material(wall),floor?.ready||await material(floor),w,h,m);
       self.postMessage(img,[img.data.buffer])
     }catch{self.postMessage(null)}
   };
   return
 }
 // Embedded offline HTML has no script URL or worker permission. Keep
 // the synchronous path available for it and older mobile browsers.
 let workerURL=!window.POCKET&&window.Worker&&window.OffscreenCanvas&&document.currentScript?.src&&
   new URL('finishes.js?v=home4',document.currentScript.src).href;
 let worker=null,busy=null,next=null,sent=null;
 function stopWorker(){
   if(worker){worker.onerror=worker.onmessage=null;worker.terminate();worker=null}
   busy?.resolve(null);next?.resolve(null);busy=next=sent=null
 }
 function fallback(){workerURL=null;stopWorker()}
 function dispatch(job){
   busy=job;
   const {data,wall,floor,w,h,m}=job;
   // Send the compressed pack once per camera/light pair. The two
   // full-size buffers stay in the worker across wallpaper and floor edits.
   const mask=sent===data?null:data;
   try{worker.postMessage({mask,wall,floor,w,h,m});sent=data}
   catch{fallback()}
 }
 function startWorker(){
   if(worker||!workerURL)return;
   try{worker=new Worker(workerURL)}
   catch{fallback();return}
   worker.onerror=e=>{e.preventDefault();fallback()};
   worker.onmessage=({data})=>{
     if(!data){fallback();return}
     busy.resolve(data);busy=null;
     if(next){const job=next;next=null;dispatch(job)}
   }
 }
 function submit(data,wall,floor){
   startWorker();
   if(!worker)return null;
   return new Promise(resolve=>{
     const job={data,wall,floor,w:mount.width,h:mount.height,m:camera.m,resolve};
     // Keep only the latest unstarted choice during rapid taps.
     if(busy){next?.resolve(null);next=job}else dispatch(job)
   })
 }
 function spec(){return state.finishes[family(view)]||{}}
 let displayed={};
 function release(){
   ++token;cancelAnimationFrame(paintFrame);
   stopWorker();tiles.clear();pics.clear();
   current='';block=null;displayed={};
   mount.hidden=true;mount.dataset.done='yes';
   if(mount.width!==1||mount.height!==1){mount.width=1;mount.height=1}
 }
 const same=(a,b)=>a?.id===b?.id&&a?.scale===b?.scale&&a?.color===b?.color&&a?.data===b?.data;
 async function render(){
   cancelAnimationFrame(paintFrame);
   const seq=++token,key=look+'-'+view,stamp=key+'-'+time,s=spec();
   if(current===stamp&&mount.dataset.done==='yes'&&same(displayed.wall,s.wall)&&same(displayed.floor,s.floor)){
     canExport();return
   }
   mount.dataset.done='no';canExport();
   if(!group[family(view)]||(!s.wall&&!s.floor)){
    release();canExport();return
   }
   if(current!==stamp){
    mount.hidden=true;current=stamp;mount.width=layer.width;mount.height=layer.height;
    const mode=time;
    startWorker();
    block=request(key).then(bundle=>({bundle,mode}))
   }
   try{
    const encode=async value=>domTiles.has(value?.id)?{ready:await material(value)}:value;
    let [data,wall,floor]=await Promise.all([block,encode(s.wall),encode(s.floor)]);
    if(seq!==token)return;
    const img=await submit(data,wall,floor);
    if(seq!==token)return;
    if(img)mount.getContext('2d').putImageData(img,0,0);
    else{
      // Unsupported worker decoding or GPU context loss retries the same
      // pack through HTMLImageElement and the original DOM canvas reader.
      data.local??=prepare(data,layer.width,layer.height);
      [data,wall,floor]=await Promise.all([data.local,wall?.ready||material(wall),floor?.ready||material(floor)]);
      if(seq!==token)return;
      shade(data,wall,floor)
    }
    displayed={wall:{...s.wall},floor:{...s.floor}};
    mount.hidden=false;mount.dataset.done='yes';canExport()
   }catch(e){
    if(seq===token){current='';mount.hidden=true;mount.dataset.done='error';tell('Не удалось показать отделку. Проверь папку «Отделка».');console.error(e)}
   }
 }
 function choose(type,v,refresh=true){
   const key=family(view),s={...state.finishes[key]};
   if(v)s[type]=v;else delete s[type];
   if(refresh||slider!==type)recordFinish();
   slider=refresh?null:type;
   state.finishes[key]=s;id("resetFin").disabled=!s.wall&&!s.floor;persist();if(refresh)panel(true);
   ++token;mount.dataset.done='no';canExport();
   cancelAnimationFrame(paintFrame);paintFrame=requestAnimationFrame(render)
 }
 async function file(e,type){
   const f=e.target.files?.[0];e.target.value='';if(!f)return;
   const key=family(view);
   try{
    if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>30000000)throw Error();
    const im=await createImageBitmap(f);
    const k=Math.min(1,424/Math.max(im.width,im.height));
    const el=canvas(Math.max(1,Math.round(im.width*k)),Math.max(1,Math.round(im.height*k)));
    const ctx=el.getContext('2d');ctx.fillStyle='#fffbf1';ctx.fillRect(0,0,el.width,el.height);
    ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,el.width,el.height);im.close();
    // Validate the image locally before offering the permanent custom slot.
    if(key!==family(view)||!opened||type!==category||!e.target.isConnected)return;
    const data=el.toDataURL('image/webp',.9);
    onPick(type,'custom',()=>{
      if(key===family(view)&&opened&&type===category)choose(type,{id:'custom',data,scale:100})
    },data)
   }catch{tell('Выбери PNG, JPEG или WebP до 30 МБ.')}
 }
 const offsets={wall:0,floor:0};
 function panel(keep=false){
   const box=id('finishPanel'),prev=box.querySelector('.strip');
   const pattern=id('pattern');pattern.replaceChildren();pattern.hidden=true;
   if(prev&&!box.hidden)offsets[prev.dataset.kind]=prev.scrollLeft;
   box.replaceChildren();
   if(!opened)return;
   const type=category,title=type==='wall'?'обоев':'пола',v=spec()[type]||{id:'original'};
   const list=document.createElement('div');list.className='strip';list.dataset.kind=type;
   const opt=(key,label,click,icon)=>{
     const btn=document.createElement('button');btn.className='item';
     btn.dataset.finish=type+'-'+key;btn.title=label;
     // Keep file selection inside the user gesture. A delayed permission
     // from a previous room or a superseded palette must not repaint it.
     btn.onclick=()=>{
       if(key===v.id&&key!=='custom'){if(key!=='original'&&key!=='plain')id('menu').click();return}
       if(key==='custom'){click();return}
       onPick(type,key,()=>{if(btn.isConnected)click()},FinishSamples[key])
     };
     btn.setAttribute('aria-pressed',String(key===v.id));
     btn.innerHTML=(icon?'<i>'+svg(icon)+'</i>':'')+'<span>'+label+'</span>';
     if(key!=='original')Garden.priceBadge(btn);
     list.append(btn);return btn
   };
   opt('original','Как в доме',()=>choose(type,null),'house');
   for(const t of library.filter(t=>t.type===type)){
     const btn=opt(t.id,t.title,()=>choose(type,{id:t.id,scale:100}));
     const im=new Image();im.alt='';im.src=FinishSamples[t.id];btn.prepend(im)
   }
   const color=v.color||(type==='wall'?'#abc0a4':'#c89769');
   const chip=opt('plain','Свой цвет',()=>choose(type,{id:'plain',color}),'brush').firstChild;
   chip.style.background=color;
   const filepick=document.createElement('input');filepick.type='file';filepick.hidden=true;
   filepick.accept='image/png,image/jpeg,image/webp';filepick.onchange=e=>file(e,type);
   const custom=opt('custom','Свой рисунок',()=>filepick.click(),'more');
   if(v.id==='custom'){
     const im=new Image();im.src=v.data;im.alt='';custom.replaceChild(im,custom.firstChild)
   }
   const tools=document.createElement('div');tools.className='surfaceTools';
   if(v.id==='plain'){
     const colorIn=document.createElement('input');colorIn.type='color';colorIn.value=color;colorIn.setAttribute('aria-label','Цвет '+title);
     const text=document.createElement('span');text.textContent=color.toUpperCase();
     colorIn.oninput=()=>{text.textContent=colorIn.value.toUpperCase();chip.style.background=colorIn.value;choose(type,{id:'plain',color:colorIn.value},false)};
     colorIn.onchange=()=>{slider=null};tools.append('Цвет',colorIn,text)
   }else if(v.id!=='original'){
     tools.hidden=true;pattern.hidden=false;
     const labelNode=document.createElement('span');labelNode.textContent='Узор '+title;
     pattern.append(labelNode);
     for(const [delta,label] of [[-5,'Уменьшить рисунок'],[0,'Исходный размер рисунка'],[5,'Увеличить рисунок']]){
       const b=document.createElement('button');
       b.setAttribute('aria-label',label);
       b.innerHTML=delta?svg(delta<0?'less':'more'):v.scale+'%';
       b.disabled=delta<0?v.scale<=55:delta>0&&v.scale>=185;
       b.onclick=()=>choose(type,{...v,scale:delta?clamp(v.scale+delta,55,185):100});
       pattern.append(b)
     }
   }else tools.hidden=true;
   box.append(list,tools,filepick);
   list.scrollLeft=offsets[type];
   const selected=list.querySelector('[aria-pressed=true]');
   if(selected&&(!keep||selected.offsetLeft+selected.offsetWidth>list.scrollLeft+list.clientWidth))
     list.scrollLeft=selected.offsetLeft-(list.clientWidth-selected.offsetWidth)/2;
 }
 function sync(){
   const can=!!group[family(view)],s=spec();
   if(!can||Garden.open())opened=false;
   for(const type of ['wall','floor']){
     const btn=id(type+'Tab');btn.hidden=!can;
     btn.setAttribute('aria-pressed',String(opened&&type===category))
   }
   id('decTab').setAttribute('aria-pressed',String(!opened));
   id('resetFin').hidden=!can;id('resetFin').disabled=!s.wall&&!s.floor;
   id('finishPanel').hidden=!opened;id('propPanel').hidden=opened;
   slider=null;
   $('#export span').textContent=opened?'Скачать отделку':'Скачать декор';
   panel();render()
 }
 function show(type){
   opened=!!type;if(type)category=type;
   sync();update();
   if(opened&&!current&&!window.POCKET){
     // Load only the data for the room the user is about to finish.
     // Failed preloads are retried by render() when a sample is selected.
     request(look+'-'+view).catch(()=>{});
     startWorker()
   }
 }
 function init(){
   id('resetFin').onclick=()=>{
     recordFinish();delete state.finishes[family(view)];persist();sync();id('sheet').close()
   }
 }
 return {init,sync,render,release,register,material,shade,family,show,open:()=>opened,
   onPick(handler){onPick=handler}}
})();
