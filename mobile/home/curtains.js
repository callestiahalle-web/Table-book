'use strict';
// Dimensions in metres, from the actual casings and sills (curtains_measure.py).
// The same drapery is seen through both cameras. The rod is above the crop in
// the close views, so no duplicate hardware is drawn across the window panes.
const Curtains=(()=>{
 const fabrics=[
   {id:'voile',name:'Молочная вуаль',color:'#f9edda',shade:'#b99e8d',thread:'#fff8e6',alpha:.48},
   {id:'sage',name:'Листья шалфея',color:'#b0bd97',shade:'#55644d',thread:'#f9edc6',alpha:.94},
   {id:'lilac',name:'Лаванда',color:'#d2bfd9',shade:'#706080',thread:'#fff1d8',alpha:.9},
   {id:'blue',name:'Синяя клетка',color:'#9ab3c8',shade:'#405677',thread:'#fff8df',alpha:.94},
   {id:'wine',name:'Вишнёвый бархат',color:'#ac5260',shade:'#532634',thread:'#eca958',alpha:1}
 ];
 const choices=fabrics.map(({id,name,color})=>({id,name,color}));
 const hardware={
   standard:['#684022','#bc753b','#f2bf75','#ffe8b4'],
   winter:  ['#172f2a','#426251','#92a07a','#f7c369'],
   lemon:   ['#1f3352','#356090','#93b3cb','#f1b34e'],
   provence:['#725b47','#ab977e','#f2e7c8','#fdf8e3'],
   modern:  ['#221e1b','#4a4540','#8a8177','#cea672'],
   tavern:  ['#180f0c','#432e24','#90552e','#d69b50']
 };
 // [axis parallel to the wall, centre, depth, half span, rod, hem, top spread, hem spread]
 const arch=['y',2.495,.136,.948,2.857,1.097,.49,.204];
 const lounge=['-x',10.269,.066,1.041,2.51,.949,.552,.343];
 const frames={
   Kitchen:[arch,['-x',2.226,.036,.903,2.496,.963,.414,.273]],
   Window:[arch],Living:[lounge],Sofa:[lounge],
   Bath:[['y',7.3575,.095,.771,2.481,1.708,.342,.221]],
   Bedroom:[['-y',6.956,12.775,.801,2.53,1.122,.475,.304]]
 };
 const front=[[0,2.05555534,0,-5.13888741],[.14719033,0,2.61998177,-4.20198059],null,
   [-.99842554,0,.05609145,2.47407651]];
 const family=view=>view==='Sofa'?'Living':view==='Window'?'Kitchen':view;
 const available=view=>Object.hasOwn(frames,view);
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*Math.max(0,Math.min(1,t)));
 const {sin,cos,PI}=Math,tau=PI*2;
 let grain;
 function paper(g){
   if(!grain){
     const tile=document.createElement('canvas'),s=tile.width=tile.height=151;
     const c=tile.getContext('2d'),im=c.createImageData(s,s);
     let seed=29;
     for(let i=0;i<im.data.length;i+=4){
       seed=(1664525*seed+1013904223)>>>0;
       const value=seed/4294967296;
       im.data[i]=im.data[i+1]=im.data[i+2]=value>.48?255:37;
       im.data[i+3]=Math.floor(Math.abs(value-.48)*32)
     }
     c.putImageData(im,0,0);grain=tile
   }
   return g.createPattern(grain,'repeat')
 }
 const sample=['y',0,.1,.97,1.296,.13,.61,.397];
 const samples=new Map();
 let sampleKey='';
 function draw(canvas,view,look,time,choice){
   render(canvas,view,look,time,choice,false)
 }
 function swatch(canvas,look,time,choice){
   // Keep only the six thumbnails in the current tray, even across DOM rebuilds.
   const w=canvas.width,h=canvas.height,key=[w,h,look,time].join('/');
   if(sampleKey!==key){samples.clear();sampleKey=key}
   const id=choices.find(o=>o.id===choice)?.id||'';
   if(!w||!h)return;
   if(w*h>90000)return render(canvas,'Bedroom',look,time,id,true);
   if(!samples.has(id)){
     const tile=document.createElement('canvas');tile.width=w;tile.height=h;
     render(tile,'Bedroom',look,time,id,true);samples.set(id,tile)
   }
   canvas.getContext('2d').drawImage(samples.get(id),0,0)
 }
 function render(canvas,view,look,time,choice,preview){
   const W=canvas.width,H=canvas.height,g=canvas.getContext('2d');
   g.clearRect(0,0,W,H);
   if(!available(view)||!W||!H)return;
   const cloth=fabrics.find(x=>x.id===choice);
   const night=time==='Evening';
   const m=preview?null:view==='Window'?front:surfaces[look][view].m;
   const amber=look==='tavern'||look==='winter';
   const light=night?(amber?[.75,.59,.51]:[.78,.66,.61]):amber?[.92,.88,.84]:[1,.99,.96];
   function tint(a){
     return 'rgb('+a.map((v,i)=>Math.round(v*light[i])).join(',')+')'
   }
   const [ink,wood,sheen,inlay]=(hardware[look]||hardware.standard).map(s=>tint(rgb(s)));
   const glint=tint([255,244,206]),gold=tint([202,146,69]),brown=tint([105,64,35]);
   g.save();g.lineCap='round';g.lineJoin='round';
   for(const rig of preview?[sample]:frames[view]){
     const [axis,C,D,R,Z,B,full,skirt]=rig;
     const sideWindow=view==='Kitchen'&&rig!==arch;
     const wide=view==='Window'||view==='Sofa';
     const small=view==='Bath'||sideWindow;
     const tie=(view==='Bath'?.57:.64)+(choice==='wine'?.03:choice==='voile'?-.032:0);
     const gather=preview?.174:rig===arch?.113:small?.085:.127;
     function pt(u,z,d=D){
       if(preview)return [W*(.5+u/2.42),H*(1-z/1.42)];
       const x=axis==='-x'?C-u:d,y=axis==='-x'?d:axis==='y'?C+u:C-u;
       const row=r=>r[0]*x+r[1]*y+r[2]*z+r[3];
       const a=.5/row(m[3]);
       return [W*(.5+a*row(m[0])),H*(.5-a*row(m[1]))]
     }
     const size=u=>Math.abs(pt(u,Z)[1]-pt(u,B)[1])/(Z-B);
     const at=(p,x,y)=>[p[0]+x,p[1]+y];
     const path=(points,close=false)=>{
       g.beginPath();g.moveTo(...points[0]);
       for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
       if(close)g.closePath()
     };
     const stroke=(color,width,opacity=1)=>{
       const a=g.globalAlpha;g.globalAlpha*=opacity;
       g.strokeStyle=color;g.lineWidth=width;g.stroke();g.globalAlpha=a
     };
     const line=(pts,c,w,o)=>{path(pts);stroke(c,w,o)};
     const fill=(color,opacity=1)=>{
       const a=g.globalAlpha;g.globalAlpha*=opacity;
       g.fillStyle=color;g.fill();g.globalAlpha=a
     };
     const poly=(pts,c,o)=>{path(pts,true);fill(c,o)};
     const grad=(a,b,colors)=>{
       const f=g.createLinearGradient(...a,...b);
       colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f
     };
     function pearl(p,r,palette,stretch=1){
       const beam=g.createRadialGradient(...at(p,-r*.3,-r*.41),0,...p,r);
       palette.forEach((v,i)=>beam.addColorStop(i/(palette.length-1),v));
       g.beginPath();g.ellipse(...p,r,r*stretch,0,0,tau);
       fill(beam);stroke(ink,Math.max(.5,r*.083),.72)
     }
     const shadow=(scale)=>{
       g.shadowColor='rgba(53,28,21,.42)';
       g.shadowOffsetX=scale*.012;g.shadowOffsetY=scale*.017;g.shadowBlur=scale*.027
     };
     function rod(){
       const k=size(0),ext=R+.083,a=pt(-ext,Z),b=pt(ext,Z);
       // Retain a tapered profile in the foreshortened side views.
       const w=look==='tavern'?.023:look==='modern'?.014:.018;
       const bar=h=>[pt(-ext,Z+h),pt(ext,Z+h)];
       for(const s of [-1,1]){
         const x=s*(R+.038),p=pt(x,Z),scale=size(x);
         const wall=pt(x,Z-.028,axis==='-y'?12.89:0);
         pearl(wall,(sideWindow?.019:.034)*scale,[sheen,wood,ink]);
         line([wall,p],ink,scale*.021);line([wall,p],sheen,scale*.01)
       }
       g.save();shadow(k);poly([...bar(w),...bar(-w).reverse()],ink);g.restore();
       const t=pt(0,Z+w),u=pt(0,Z-w);
       const dx=b[0]-a[0],dy=b[1]-a[1],slope=dy/(dx||1);
       // A gradient normal to the projected bar, including the side window.
       const h=(u[1]-t[1]-slope*(u[0]-t[0]))/(1+slope*slope);
       poly([...bar(w),...bar(-w).reverse()],grad(t,at(t,-slope*h,h),[ink,sheen,wood,wood,ink]));
       line(bar(w*.46),glint,k*.003,.75);
       line(bar(-w*.54),ink,k*.002,.54);
       for(const s of [-1,1]){
         const x=s*ext,p=pt(x,Z),r=size(x)*(sideWindow?.024:.041);
         const angle=Math.atan2(dy,dx);
         g.save();g.translate(...p);g.rotate(angle);g.scale(s,1);
         const sleeve=(x0,x1,y,c)=>{
           poly([[x0*r,-y*r],[x1*r,-y*r],[x1*r,y*r],[x0*r,y*r]],
             grad([0,-y*r],[0,y*r],[ink,c,glint,c,ink]));
           stroke(ink,r*.07)
         };
         sleeve(-.62,.17,.68,inlay);
         if(look==='modern'){
           sleeve(.14,1.23,.73,wood);sleeve(1.11,1.31,.74,inlay)
         }else if(look==='tavern'){
           poly([[0,0],[.9*r,-r],[2.5*r,0],[.9*r,r]],wood);
           stroke(ink,r*.16);
           poly([[0,0],[.9*r,-r],[2.5*r,0]],inlay,.85);
           pearl([.87*r,0],.42*r,[glint,gold,brown])
         }else{
           pearl([r,0],r,[glint,look==='lemon'?glint:sheen,wood,ink],look==='provence'?1.14:1);
           if(look==='lemon'){
             pearl([r,0],r*.52,[glint,inlay,brown])
           }else if(look==='winter'){
             for(let i=0;i<3;i++){
               g.translate(r,0);g.rotate(PI/3);g.translate(-r,0);
               line([[.29*r,0],[1.71*r,0]],inlay,r*.16)
             }
           }else if(look==='provence')sleeve(1.73,2.02,.52,inlay);
           pearl([2*r,0],.28*r,[glint,inlay,ink])
         }
         g.restore()
       }
     }
     if(preview){
       // A straight-on fitting, at the same scale for every material. A
       // simple pale opening gives the transparent voile something to reveal.
       const middle=W*.5,left=.138*W,right=.862*W,y=.534*H,bottom=H*.93;
       g.fillStyle=night?'#56443f':'#f1e2cd';g.fillRect(0,0,W,H);
       g.beginPath();g.moveTo(left,bottom);g.lineTo(left,y);
       g.ellipse(middle,y,middle-left,.363*H,0,PI,tau);g.lineTo(right,bottom);g.closePath();
       fill(grad([0,.17*H],[0,bottom],night?['#263650','#47516a','#625864']:['#aac2cb','#dbe7e6','#bccbc1']));
       stroke(wood,.062*H);
       line([[middle,H*.185],[middle,bottom]],sheen,H*.019);
       line([[left,y],[right,y]],sheen,H*.019);
       line([[.091*W,bottom],[.909*W,bottom]],wood,.048*H);
       line([[.091*W,bottom-H*.016],[.909*W,bottom-H*.016]],sheen,.014*H);
     }
     if(!wide)rod();
     if(!cloth)continue;
     const color=rgb(cloth.color),shade=rgb(cloth.shade),thread=tint(rgb(cloth.thread));
     const bright=mix(color,[255,249,230],.62);
     const velvet=choice==='wine',veil=choice==='voile';
     // Pleats travel from separate rings into a gathered belt, then fan out
     // again. The hem's small height variations follow the very same folds.
     for(const side of [-1,1]){
       const k=size(side*(R-.15)),stitch=Math.max(.5,k*.0021);
       const folds=sideWindow?3:small?4:5;
       const H0=Z-(sideWindow?.006:.049),len=H0-B;
       const phase=s=>tau*(folds*s+.062*sin(3*PI*s)+.046*side);
       const atFold=(s,t)=>{
         const a=Math.max(0,1-t/tie),b=Math.max(0,(t-tie)/(1-tie));
         const spread=gather+(full-gather)*sin(a*PI/2)**(velvet?1.26:1.55)+
           (skirt-gather)*(veil?1.17:1)*b**.94;
         const drift=.016*sin(t*PI*2.35)+.011*sin(t*PI)*(side+.2);
         const u=side*(R-s*spread+drift+.004*sin(phase(s)*.5+5*t)*sin(PI*t));
         const z=H0-t*len-.009*sin(PI*folds*s)**2*(1-t)**5+
           (.009*cos(phase(s))+.007*sin(3*PI*s)+.017*s)*t**7+
           .02*sin(PI*s)*sin(t*PI*2);
         // Even a shallow return is visible in the almost edge-on side light.
         return pt(u,z,sideWindow?D+.024*side*(.5-s)*sin(PI*t):D)
       };
       const series=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
       const edge=(s,start=0,end=1)=>series(24,t=>atFold(s,start+(end-start)*t));
       const across=(t,from=0,to=1)=>series(wide?76:42,s=>atFold(from+(to-from)*s,t));
       const outline=[...across(0),...edge(1),...across(1,1,0),...edge(0,1,0)];
       if(!wide&&!sideWindow){
         for(let j=0;j<=folds;j++){
           const x=side*(R-full*j/folds),p=pt(x,Z-.012),r=size(x)*.033;
           g.beginPath();g.ellipse(...p,r*(sideWindow?.24:.48),r,0,0,tau);
           stroke(ink,r*.34);stroke(inlay,r*.14);
           line([pt(x,Z-.04),pt(x,Z-.061)],gold,r*.29)
         }
       }
       g.save();shadow(k);
       poly(outline,tint(color),cloth.alpha);g.restore();
       g.save();path(outline,true);g.clip();
       // Thin translucent washes along the warp. The deep creases are closer
       // together than the rounded shoulders of the folds.
       const n=sideWindow?40:Math.max(50,Math.min(206,Math.round(k*full*.8)));
       for(let j=0;j<n;j++){
         const s=j/n,f=phase(s)+.27;
         const dark=(.5+.5*cos(f))**3;
         const shine=(.5+.5*sin(f-.41))**2.6;
         const v=mix(mix(color,shade,.85*dark),bright,.77*shine);
         const a=atFold(s,0),b=atFold(s,1);
         const wash=grad(a,b,[tint(mix(v,shade,.35)),tint(v),tint(mix(v,bright,.12)),
           tint(mix(v,shade,.16)),tint(mix(v,shade,.27)),tint(mix(v,bright,.08)),tint(v)]);
         poly([...edge(s),...edge((j+1.62)/n,1,0)],wash,veil?.28:.89)
       }
       if(night&&rig===arch){
         const glow=grad(atFold(.5,tie),atFold(.5,1),['rgba(255,215,146,0)','rgba(255,215,146,.23)']);
         poly(outline,glow)
       }
       for(let j=0;j<folds;j++){
         const s=(j+.06)/folds;
         line(edge(s,0,.93),tint(shade),k*.003,.39);
         line(edge(s+.022),glint,stitch,.54);
         line(edge((j+.48)/folds,.008,.52),glint,stitch,.32)
       }
       // Embroidered motifs and woven stripes follow both the fold and the
       // changing fabric width, including the flared section below the knot.
       if(sideWindow){
         line(edge(.79),thread,stitch,.72)
       }else if(choice==='blue'){
         for(let i=0;i<folds*2;i++){
           const s=(i+.35)/(folds*2);
           poly([...edge(s),...edge(s+.032,1,0)],thread,.38)
         }
         for(let t=.032;t<1;t+=.052/len)line(across(t),thread,k*.014,.46)
       }else if(choice==='sage'||choice==='lilac'){
         const flower=choice==='lilac';
         for(let i=0;i<folds;i++)for(let row=0;row<8;row++){
           const t=(.075+row*.188+(i%2)*.079)/len;
           if(t>.94||Math.abs(t-tie)<.091)continue;
           const s=(i+.46)/folds;
           const p=(u,v)=>atFold(s+u,t-v/len);
           const branch=flower?tint([106,110,86]):thread;
           line([p(-.025,-.042),p(.013,0),p(.021,.036)],branch,stitch,.85);
           for(let j=0;j<4;j++){
             const u=j%2?1:-1,z=-.026+j*.015;
             const hue=flower&&j>0?tint([105,75,135]):branch;
             poly([p(.008,z),p(.043*u,z+.003),p(.062*u,z+.022),p(.025*u,z+.017)],hue,.77)
           }
           if(flower)pearl(p(.021,.038),k*.005,[glint,thread,tint(shade)])
         }
       }else if(veil){
         for(let i=0;i<folds*2;i++){
           for(let t=.076+(i%2)*.036;t<.951;t+=.078/len){
             const a=atFold((i+.5)/(2*folds),t);
             g.beginPath();g.arc(...a,k*.0038,0,tau);fill(thread,.87)
           }
         }
       }
       g.fillStyle=paper(g);
       const X=outline.map(p=>p[0]),Y=outline.map(p=>p[1]);
       g.fillRect(Math.min(...X)-1,Math.min(...Y)-1,Math.max(...X)-Math.min(...X)+2,Math.max(...Y)-Math.min(...Y)+2);
       g.restore();
       path(outline,true);stroke(tint(shade),stitch*1.35,.7);
       line(edge(.963),thread,stitch*1.9,.87);
       line(edge(.991),thread,stitch,.88);
       if(velvet)line(edge(.919),gold,stitch,.9);
       line(across(1-.021/len),thread,stitch*1.5,.9);
       line(across(1-.029/len),thread,stitch,.77);
       if(!wide){
         line(across(.027/len),tint(shade),stitch*1.6,.6);
         line(across(.033/len),thread,stitch,.8)
       }
       // Two strands of braided cord, a gilded knot and a small silk tassel.
       const sling=off=>series(24,s=>{
         const p=atFold(0,tie+off/len),q=atFold(1,tie+(.028+off)/len);
         return [p[0]+s*(q[0]-p[0]),p[1]+s*(q[1]-p[1])+.018*k*sin(PI*s)]
       });
       for(const off of [-.012,.003]){
         const band=sling(off);
         line(band,brown,k*.016,.9);line(band,gold,k*.012);
         g.save();g.setLineDash([k*.004,k*.003]);line(band,glint,k*.003,.9);g.restore()
       }
       if(sideWindow)continue;
       const knot=sling(0)[16],bead=at(knot,-side*k*.021,k*.09);
       line([knot,bead],brown,k*.008);line([knot,bead],gold,k*.004);
       const toe=at(bead,-side*k*.009,k*.086);
       const fringe=[bead,at(toe,-.026*k,-k*.004),at(toe,0,.003*k),at(toe,.026*k,-.004*k)];
       poly(fringe,grad(fringe[1],fringe[3],[brown,gold,glint,gold,brown]));
       for(let i=-3;i<=3;i++)line([bead,at(toe,i*.008*k,(i%2)*.003*k)],i%2?brown:glint,k*.0018,.68);
       pearl(bead,k*.014,[glint,gold,brown]);
       pearl(knot,k*.021,[glint,gold,brown])
     }
   }
   g.restore()
 }
 return {draw,swatch,choices,available,family}
})();
