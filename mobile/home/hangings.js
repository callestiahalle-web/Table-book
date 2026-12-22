'use strict';
// A hook has a single attachment in the house. The centre of the pin is
// independent of the sprite, the zoom and the camera used for editing it.
const Hangings=(()=>{
 const defs={
   hills:['Тоскана',.61,'wall'],botanic:['Лаванда',.58,'wall'],clock:['Часы',.43,'wall'],
   wreath:['Венок',.44,'wall hook frame'],ivy:['Кашпо',.47,'hook frame'],pendant:['Витраж',.33,'frame hook']
 };
 const souvenirs=window.parent===window?[]:window.parent.tableBookHomeHost?.economy?.world||[];
 for(const {key,name} of souvenirs)defs[key]=[name,.44,'wall hook frame',true];
 for(const [k,[label,size,hang,gift]] of Object.entries(defs)){
   const meta=[.058,size,.85];
   catalogue[k]={label,hang,gift,Front:meta,Table:meta};
   for(const light of ['Day','Evening']){
     const file=(gift?'world/':'hanging/')+k+'-'+light+'.webp';
     pictures[light+'/Front/'+k]=pictures[light+'/Table/'+k]=window.POCKET?.rooms[file]||file
   }
 }
 const ids=Object.keys(defs);
 function attach(look,views){
   function mount(names,key,label,mount,xyz,limit,axis,sill=false){
     const [x,y,z]=xyz,r=.025;
     for(const name of names){
       const c=views[name];if(!c)continue;
       c.areas.push({i:c.areas.length,id:'pin-'+key,name:label,mount,anchor:[x,y],z,axis,limit,sill,
         poly:[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]],cache:new Map()})
     }
   }
   // Unpaired walls are picked on the photograph at the calibrated depth.
   function single(name,key,label,type,x,y,ppm,limit,axis){
     const c=views[name];if(!c)return;
     const testZ=c.cam[2]+1,xy=Placement.world(c,{x,y},testZ);
     const z=c.cam[2]+Placement.project(c,xy,testZ).ppm/ppm;
     mount([name],key,label,type,[...Placement.world(c,{x,y},z),z],limit,axis)
   }
   function ledge(name,label,x,y,w,d,z,height){
     const c=views[name];if(!c)return;
     c.areas.push({i:c.areas.length,id:'ledge-'+name,name:label,extra:true,ledge:true,small:true,
      z,maxHeight:height,poly:[[x,y],[x+w,y],[x+w,y+d],[x,y+d]],cache:new Map()})
   }
   ledge('Hall','Полка в прихожей',7.144,5.27,.236,.88,1.08,.44);
   ledge('WC','Полочка над бачком',2.816,5.47,.232,.67,1.285,.38);
   mount(['Living','Sofa'],'livingGlass','Рама окна у дивана','frame',[10.269,.064,1.597],.32,0);
   mount(['Living','Sofa'],'sofa','Крючок у дивана','hook',[8.79,.075,1.53],.41,0);
   mount(['Living','TV'],'television','На стене слева от ТВ','wall',[8.96,4.52,1.76],.53,0);
   mount(['Living','TV'],'tvHook','Крючок справа от ТВ','hook',[11.68,4.51,1.72],.41,0);
   if(look!=='tavern')mount(['Living'],'hearth','Над камином','wall',[12.22,2.28,2.20],.48,1);
   mount(['Bedroom','Closet'],'bedside','Над тумбочкой','wall',[8.69,4.62,1.88],.43,0);
   if(look!=='tavern')mount(['Bedroom'],'bed','Над кроватью','wall',[10.33,4.63,2.09],.64,0);
   mount(['Bedroom'],'bedGlass','На оконной раме','frame',[12.91,6.956,1.6855],.33,1);
   mount(['Kitchen'],'arch','На раме кухонного окна','frame',[.084,2.495,1.80],.31,1,true);
   single('Kitchen','kitchenWall','Стена над холодильником','wall',.865,.231,.159,.36,0);
   single('Kitchen','tea','Крючок под шкафчиком','hook',.168,.462,.137,.25,1);
   single('Kitchen','tea2','Крючок у плиты','hook',.518,.452,.105,.27,1);
   single('Hall','hall','На правой стене','wall',.822,.331,.274,.60,1);
   single('Hall','hallHook','Крючок у входа','hook',.928,.29,.34,.36,1);
   single('Hall','hallHook2','Между дверями','hook',.287,.399,.183,.37,1);
   single('WC','wcArt','Над полочкой','wall',.471,.118,.275,.48,1);
   single('WC','wcHook','Крючок у умывальника','hook',.684,.22,.306,.32,0);
   single('Closet','closet','Крючок у шкафа','hook',.334,.276,.258,.36,0);
   mount(['Bath'],'bathGlass','Верхняя рама окна','frame',[.09,7.3575,2.38],.31,1);
   single('Bath','bathHook','У ванны','hook',.931,.369,.247,.38,1);
   single('Sink','sink','Слева от зеркала','wall',.217,.224,.316,.39,0);
   single('Sink','sinkHook','Крючок для полотенец','hook',.807,.29,.28,.41,0);
   single('Laundry','laundry','Над столешницей','hook',.422,.394,.278,.34,0);
   single('Laundry','laundry2','Под шкафом','hook',.527,.394,.289,.34,0);
   single('Bench','linen','Слева от сушилки','wall',.249,.188,.31,.52,0);
   single('Bench','brass','На перекладине','hook',.46,.262,.312,.35,0);
   mount(['Terrace','Facade'],'porch','На балке террасы','hook',[4.07,11.44,2.26],.50,0);
 }
 function basis(c,a){
   if(a.mount!=='wall')return [1,0];
   const p=Placement.project(c,a.anchor,a.z),xy=[...a.anchor];
   xy[a.axis]+=.01;
   const q=Placement.project(c,xy,a.z),sign=Math.sign(q.x-p.x)||1;
   return [Math.max(.35,Math.abs(q.x-p.x)/(.01*p.ppm)),(q.y-p.y)*sign/(.01*p.ppm)]
 }
 function draw(g,c,a,im,o,x,y,ppm){
   const W=g.canvas.width,H=g.canvas.height;
   const size=Math.min(defs[o.k][1],a.limit)*o.s*.01*ppm*W;
   const [sx,slant]=basis(c,a);
   g.save();g.translate(x*W,y*H);
   if(o.shadow){
    g.shadowColor='rgba(47,24,14,.56)';g.shadowBlur=size*.035;g.shadowOffsetX=size*.021;g.shadowOffsetY=size*.039
   }
   g.transform(sx,slant*H/W,0,1,0,0);
   g.drawImage(im,-size*.5,-size*.058,size,size);
   g.restore()
 }
 // The little wall shelf and its support polygon use the very same corners.
 function board(g,c,a,look,light){
   const W=g.canvas.width,H=g.canvas.height;
   const point=(xy,z)=>{const p=Placement.project(c,xy,z);return [p.x*W,p.y*H]};
   const face=(pts,fill,edge)=>{
     g.beginPath();for(const p of pts)g.lineTo(...p);g.closePath();
     g.fillStyle=fill;g.fill();g.lineWidth=W*.0007;g.strokeStyle=edge;g.stroke()
   };
   const [cream,mid,dark,edge]=({
     modern:['#eddfc7','#c3ac8a','#6d5035','#443226'],tavern:['#b17f50','#875435','#4c2816','#29160f'],
     winter:['#d59660','#9c5635','#6b3422','#46231b'],lemon:['#f6d29e','#dda363','#9e5e31','#75401e'],
     provence:['#ffecd3','#d8c6ab','#867d60','#594531']
   })[look]||['#f5d6b3','#e5b178','#a1693b','#623c27'];
   const top=a.poly.map(p=>point(p,a.z)),bottom=a.poly.map(p=>point(p,a.z-.047));
   g.save();
   if(light==='Evening')g.filter='brightness(.74) sepia(.17)';
   g.shadowColor='#49250d8a';g.shadowBlur=W*.006;g.shadowOffsetY=H*.013;
   for(const i of c.view==='Hall'?[0,2]:[0,1]){
     const j=(i+1)%4;
     face([top[i],top[j],bottom[j],bottom[i]],i?mid:dark,edge)
   }
   g.shadowColor='transparent';
   const tone=g.createLinearGradient(...top[0],...top[2]);tone.addColorStop(0,mid);tone.addColorStop(.64,cream);tone.addColorStop(1,mid);
   face(top,tone,dark);
   for(const i of [0,1,2,3]){
     const j=(i+1)%4;
     g.beginPath();g.moveTo(...top[i]);g.lineTo(...top[j]);g.strokeStyle=cream;g.lineWidth=W*.00095;g.stroke()
   }
   g.restore()
 }
 return {ids,attach,draw,board,basis}
})();
