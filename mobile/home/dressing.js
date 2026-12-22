'use strict';
const Dressing=(()=>{
 let kind='stand',lastRoom='';
 const current=()=>state.curtains[Curtains.family(view)]||'';
 const chosen=()=>before?'':current();
 const mode=()=>kind;
 function choose(tab){
   kind=tab;before=false;shelf();id('shelf').scrollLeft=0;update();resize()
 }
 for(const button of id('decorKinds').children)button.onclick=()=>choose(button.dataset.kind);
 function reset(){
   if(kind==='stand')return false;
   choose('stand');return true
 }
 function tabs(){
   const visible={
     stand:shelfOrder.some(k=>Placement.zones(camera,item(k,0,0,60)).length),
     hang:Hangings.ids.some(k=>Placement.zones(camera,item(k,0,0)).length),
     drape:Curtains.available(view)
   };
   if(lastRoom!==rig.vs[0]||!visible[kind])kind=visible.stand?'stand':visible.hang?'hang':'drape';
   lastRoom=rig.vs[0];
   for(const b of id('decorKinds').children){
     b.hidden=!visible[b.dataset.kind];
     b.setAttribute('aria-pressed',String(kind===b.dataset.kind))
   }
   id('decorKinds').hidden=Object.values(visible).filter(Boolean).length<2;
   id('shelf').hidden=kind==='drape';id('cloth').hidden=kind!=='drape';
   if(kind==='drape')swatches()
 }
 function swatches(){
   const strip=id('cloth'),offset=strip.scrollLeft;
   strip.replaceChildren();
   for(const {id:key,name} of [{id:'',name:'Без штор'},...Curtains.choices]){
     const b=document.createElement('button'),c=document.createElement('canvas'),text=document.createElement('span');
     b.className='item';b.dataset.cloth=key;
     b.setAttribute('aria-pressed',String(key===current()));
     b.title=key?name:'Только карниз · входит в стиль';
     b.setAttribute('aria-label',b.title);
     text.textContent=name;
     // Use actual panels, tie-backs and rods for the thumbnails.
     c.width=204;c.height=122;
     Curtains.swatch(c,look,time,key);
     b.append(c,text);if(key)Garden.priceBadge(b);
     b.onclick=()=>Economy.unlock('cloth-'+key,()=>{
       if(key===current()&&!before)return;
       recordFinish();before=false;
       const family=Curtains.family(view);
       if(key)state.curtains[family]=key;else delete state.curtains[family];
       persist();update()
     },c.toDataURL());
     strip.append(b)
   }
   strip.scrollLeft=offset
 }
 function mark(){
   for(const b of id('cloth').children)b.setAttribute('aria-pressed',String(current()===b.dataset.cloth))
 }
 function hardware(c,name,w,h){
   const key=[name,w,h,look,time,chosen()].join('/');
   if(c.dataset.stamp===key)return;
   c.dataset.stamp=key;
   const ledges=name==='Window'?[]:camera.areas.filter(a=>a.ledge);
   c.hidden=!ledges.length&&!Curtains.available(name);
   if(c.hidden){
     if(c.width!==1||c.height!==1)c.width=c.height=1;
     return
   }
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
   else c.getContext('2d').clearRect(0,0,w,h);
   Curtains.draw(c,name,look,time,chosen());
   for(const ledge of ledges)Hangings.board(c.getContext('2d'),camera,ledge,look,time)
 }
 function draw(){
   hardware(id('fittings'),view,layer.width,layer.height);near()
 }
 function near(){
   const c=id('nearDecor'),trim=id('nearFittings');
   if(!Garden.closeUp()){
     if(trim.width!==1||trim.height!==1){trim.dataset.stamp='';trim.width=trim.height=1}
     if(c.width!==1||c.height!==1){c.dataset.stamp='';c.width=c.height=1}
     return
   }
   const w=1320,h=1034;
   hardware(trim,'Window',w,h);
   const visible=rows.filter(o=>camera.areas[o.area].sill);
   if(!visible.length){
     if(c.width!==1||c.height!==1){c.dataset.stamp='';c.width=c.height=1}
     return
   }
   // Garden.sync also runs on each watering and menu change. Only repaint
   // the independent decor if the sill itself or an image has changed.
   const stamp=JSON.stringify([look,time,visible,visible.map(o=>cacheImg(art(o)).naturalWidth)]);
   if(c.dataset.stamp===stamp)return;
   c.dataset.stamp=stamp;
   if(c.width!==w){c.width=w;c.height=h}
   const g=c.getContext('2d');g.clearRect(0,0,w,h);
   for(const o of visible){
     const a=camera.areas[o.area];
     const im=cacheImg(art(o));if(!im.naturalWidth)continue;
     const xy=a.anchor||Placement.world(camera,o,a.z);
     const {x,y,ppm}=WindowShot.point(xy,a.z);
     if(a.mount)Hangings.draw(g,camera,a,im,o,x,y,ppm);
     else{
       const [p,meters]=metrics(o),size=meters*ppm*w*o.s/100;
       if(o.shadow){
         g.save();g.translate(x*w,y*h);g.scale(size*shadows[o.k],size*shadows[o.k]*.23);
         const grad=g.createRadialGradient(0,0,0,0,0,1.3);
         grad.addColorStop(0,'#36160799');grad.addColorStop(1,'#38180900');g.fillStyle=grad;
         g.fillRect(-1.3,-1.3,2.6,2.6);g.restore()
       }
       g.drawImage(im,x*w-size*.5,y*h-size*p,size,size)
     }
   }
 }
 return {draw,near,tabs,mode,mark,reset,current}
})();
