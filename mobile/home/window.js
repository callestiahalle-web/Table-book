'use strict';
// Front camera of the arch. The six houses have the same camera and sill.
// The wide Kitchen camera, decor and edit caches stay intact underneath.
const WindowShot=(()=>{
 const frame=id('windowFrame'),photo=id('windowPhoto'),trim=id('windowTrim'),finish=id('windowFinish');
 const aspect=1200/940;
 // Blender window_walls.py / projection.json. World position of the pot foot
 // is (.146, seat, 1.0225), on a line parallel to the image plane.
 const projection=[
   [0,2.05555534,0,-5.13888741],
   [.14719033,0,2.61998177,-4.20198059],
   [-.99928939,0,.05613999,2.3161478],
   [-.99842554,0,.05609145,2.47407651]
 ];
 const project=seat=>({x:.5+(seat-2.5)*.43081494,y:.81470519,ppm:.43081494});
 const url=stem=>{
   const path='window/'+stem+'.webp';
   return window.POCKET?.rooms[path]||path
 };
 async function decode(src,im=new Image()){
   if(im.getAttribute('src')!==src)im.src=src;
   await im.decode();return im
 }
 function wallpaper(mask,light,material){
   const w=finish.width=mask.naturalWidth,h=finish.height=mask.naturalHeight;
   const ctx=finish.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(mask,0,0);
   const ids=ctx.getImageData(0,0,w,h).data;
   ctx.drawImage(light,0,0,w,h);
   const luminance=ctx.getImageData(0,0,w,h).data;
   // Preserve the local falloff of the render without dyeing the wallpaper
   // the colour of the original plaster.
   for(let i=0;i<ids.length;i+=4)if(ids[i+3]){
     const value=(luminance[i]*.3+luminance[i+1]*.6+luminance[i+2]*.1)*.72;
     luminance[i]=luminance[i+1]=luminance[i+2]=value
   }
   FinishRoom.shade({planes:[{id:2,axis:'x',value:0}],ids,luminance},material,null,finish,projection)
 }
 let request=0,last='';
 async function sync(){
   if(!Garden.closeUp()){
     if(!last)return;
     ++request;last='';frame.hidden=true;frame.dataset.done='';
     plane.classList.remove('atWindow');
     finish.width=1;finish.height=1;
     return
   }
   const landscape=Scenery.current(),wall=state.finishes.Kitchen?.wall;
   const key=JSON.stringify([look,landscape,time,wall]);
   if(key===last)return;
   const token=++request;last=key;
   const styled=look!=='standard',mixed=styled&&!Scenery.native();
   const housing=url('frame-'+look+'-'+time);
   const view=styled&&!mixed?housing:url('view-'+landscape+'-'+time);
   const mask=url(look==='tavern'?'trim-tavern':'trim-modern');
   Object.assign(frame.dataset,{style:look,landscape,light:time,done:'no'});
   frame.hidden=true;finish.hidden=true;trim.hidden=!mixed;
   plane.classList.add('atWindow');
   photo.alt='У окна · '+looks[look]+' · '+Scenery.title()+' · '+(time==='Day'?'День':'Вечер');
   try{
     if(mixed)trim.style.maskImage='url("'+mask+'")';
     const [wallMask,material]=await Promise.all([
       wall&&decode(url('wall-'+look)),wall&&FinishRoom.material(wall),
       decode(view,photo),mixed&&decode(housing,trim),mixed&&decode(mask)
     ]);
     if(token!==request)return;
     if(wall){
       wallpaper(wallMask,mixed?trim:photo,material);
       finish.hidden=false
     }
     frame.hidden=false;frame.dataset.done='yes'
   }catch{
     if(token!==request)return;
     Garden.wide();frameMode='cover';resize();
     frame.dataset.done='error';tell('Крупный план не загрузился. Можно ухаживать за растениями из кухни.')
   }
 }
 const point=(xy,z)=>Placement.project({m:projection,f:projection[0][1]*.5},xy,z);
 return {aspect,project,point,sync}
})();
