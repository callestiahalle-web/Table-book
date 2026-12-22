// Additional floor finishes. Width and height describe the complete repeat in
// metres. Each generator owns its own deterministic seed and opaque canvas.
const MoreFloors = (() => {
  'use strict';
  const pi = Math.PI;
  function seed(n) {
    return () => (n = (Math.imul(n,1664525)+1013904223)>>>0) / 4294967296;
  }
  function sheet(w,h,color) {
    const canvas=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    c.lineJoin=c.lineCap='round';
    c.fillStyle=color;c.fillRect(0,0,w,h);
    return c;
  }
  function shift(source,x,y) {
    // Change the phase of a completed repeat so tile joints do not lie
    // directly on the texture seam, including on downsampled mip levels.
    const {width:w,height:h}=source.canvas;
    const c=sheet(w,h,'#8a806f');
    for(const i of [x-w,x]) for(const j of [y-h,y]) c.drawImage(source.canvas,i,j);
    return c.canvas;
  }
  function shape(c,d,fill,edge,weight=1) {
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(edge){c.strokeStyle=edge;c.lineWidth=weight;c.stroke(p)}
  }
  function oval(c,x,y,u,v,col,a=0) {
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,u,v,a,0,2*pi);c.fill();
  }
  // Multiscale pigment fields. Each cut of wood or stone has its own cloud
  // pattern and occupies a single bounded region before repeating the sheet.
  function field(r,w,h,octaves) {
    const out=new Float32Array(w*h),scan=new Float32Array(w+2);
    for(const [sx,sy,amp] of octaves){
      const nx=Math.min(w,Math.ceil(w/sx))+1,ny=Math.ceil(h/sy)+1;
      const knots=Float32Array.from({length:nx*ny},()=>(r()-.5)*amp);
      for(let y=0;y<h;y++){
        const f=y/sy,j=f|0,q=f-j,t=q*q*(3-2*q);
        for(let i=0;i<nx;i++){
          const a=j*nx+i;scan[i]=knots[a]+t*(knots[a+nx]-knots[a]);
        }
        let k=y*w;
        for(let x=0;x<w;x++){
          const f=x/sx,j=f|0,q=f-j;
          out[k++]+=scan[j]+q*q*(3-2*q)*(scan[j+1]-scan[j]);
        }
      }
    }
    return out;
  }
  function write(c,process) {
    const {width:w,height:h}=c.canvas;
    const image=c.getImageData(0,0,w,h);
    process(image.data,w,h);
    c.putImageData(image,0,0);
  }
  // Growth rings follow a rising cathedral figure, bending around knots.
  // The grey oak has straight ray flecks, the walnut broad undulating ribbons.
  function timber(r,w,h,tone,oak=false) {
    const c=sheet(w,h,'#6a452e');
    const t=field(r,w,h,[[w*.4,h*.3,22],[w*.25,7,10],[57,2.4,9],[18,1.3,8]]);
    const a=w*(.16+r()*.68),b=h*(.24+r()*.52),knot=r()<(oak?.32:.83);
    const f0=r()*7,direction=r()>.5?1:-1;
    const curve=new Float32Array(w),knotWeight=new Float32Array(w);
    for(let x=0;x<w;x++){
      const u=(x-a)/w;
      curve[x]=(.046*Math.sin(f0+x*.019)+.009*Math.cos(x*.042)+direction*.135*Math.cos(8*u))*h*(oak?.36:1);
      knotWeight[x]=Math.exp(-u*u*128);
    }
    const luma=new Float32Array(4096);
    for(let k=0;k<luma.length;k++){
      const f=k*.115;
      luma[k]=Math.sin(f*.61)*3+Math.sin(f*.179)*4+Math.sin(f*.046)*4
               -Math.pow(.5+.5*Math.cos(f*1.72),9)*9;
    }
    write(c,(d)=>{
      for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
        const dy=(y-b)/h;
        const bend=curve[x]*(.78+.22*Math.cos(dy*9));
        const wave=dy*h*(knot?.85:.22)*knotWeight[x]/(1+dy*dy*27);
        const u=(y+bend+wave+.036*t[p]);
        const grain=luma[(((u+180)*9)|0)&4095];
        const shade=grain+t[p]*.75+(r()-.5)*7;
        d[p*4]=tone[0]+shade;d[p*4+1]=tone[1]+shade*.91;d[p*4+2]=tone[2]+shade*.78;
      }
    });
    if(knot){
      c.save();c.translate(a,b-curve[a|0]);c.rotate((r()-.5)*.11);
      for(let j=0;j<6;j++){
        c.beginPath();c.ellipse(-j*2,0,5+j*4,1.7+j*.98,0,0,2*pi);
        c.strokeStyle=j?'#1e0f0952':'#160f0999';c.lineWidth=j?.94:2;c.stroke();
      }
      c.restore();
    }
    for(let j=0;j<w*h/280;j++){
      const x=r()*w, y=r()*h;
      const theta=.015*(r()-.5)+(curve[Math.max(0,(x|0)-1)]-curve[Math.min(w-1,(x|0)+1)])*.5;
      oval(c,x,y,1+r()*(oak?9:6),.2+r()*.44,r()<.49?'#ffcfa23b':'#29100847',theta);
    }
    return c.canvas;
  }
  function bevel(c,w,h,edge,light,thick=1.6){
    shape(c,'M0 '+h+'V0H'+w,null,light,thick*1.32);
    shape(c,'M0 '+h+'H'+w+'V0',null,edge,thick*1.8);
  }
  function walnut(){
    // Two unequal cuts in every 3.2 m row, six 23 cm wide boards.
    const w=1280,h=92,c=sheet(w,h*6,'#492e23'),r=seed(4129);
    const tones=[[119,74,51],[109,63,45],[116,73,55],[94,55,43],[127,79,56],[96,53,37],[128,82,62]];
    for(let j=0;j<6;j++){
      const offset=[134,470,821,315,686,1107][j];
      const cut=546+(r()*174|0);
      for(let n=0;n<2;n++){
        const width=n?w-cut:cut,x=(offset+(n?cut:0))%w;
        const plank=timber(r,width,h,tones[(j*3+n*5)%tones.length]);
        for(const t of [x,x-w]){
          c.save();c.translate(t,j*h);
          c.drawImage(plank,0,0);bevel(c,width,h,'#412319','#c08a6375',1.45);
          c.restore();
        }
      }
    }
    return shift(c,37,43);
  }
  function smoked(){
    // French point: paired mitres, 12 cm wide strips meeting at 45 degrees.
    const w=240,h=96,c=sheet(w*4,h*8,'#393533'),r=seed(78695);
    const tones=[[84,82,78],[65,64,62],[78,76,73],[73,69,67],[85,79,72],[92,89,85]];
    for(let col=0;col<4;col++)for(let j=0;j<8;j++){
      const sign=col%2?-1:1;
      const plank=timber(r,340,68,tones[(j*7+col*3+Math.floor(r()*3))%tones.length],true);
      for(const row of [j,j-8]){
        c.save();c.translate(col*w,row*h+(sign===1?0:w));
        c.transform(1,sign,0,1,0,0);
        // Keep the seams at the same pitch as the long wood fibres.
        c.drawImage(plank,0,0,w,h);
        bevel(c,w,h,'#231f1d','#bcb7a880',1.52);
        c.restore();
      }
    }
    return shift(c,61,23);
  }
  function marquetry(){
    // A framed eight-point parquet panel. Each wedge is cut from a separate
    // part of a seeded wood sheet so adjoining grain runs in different directions.
    const side=480,c=sheet(side*2,side*2,'#674127'),r=seed(62174);
    const woods=[[131,77,43],[91,51,32],[150,97,57],[111,62,38],[80,46,33],[162,108,66],[108,67,48]]
      .map(t=>timber(r,570,285,t));
    function inlay(d,t,angle){
      const p=new Path2D(d);
      c.save();c.clip(p);c.rotate(angle);
      const pat=c.createPattern(woods[t],'repeat');
      c.translate(r()*333,r()*227);
      c.fillStyle=pat;c.fillRect(-1200,-1200,2400,2400);c.restore();
      shape(c,p,null,'#3c2417',1.45);
    }
    for(let j=0;j<4;j++){
      c.save();c.translate(240+j%2*side,240+(j>>1)*side);
      inlay('M-240 -240H240V240H-240Z',j===3?4:1,j%2*pi/2);
      for(let k=0;k<4;k++){
        c.rotate(pi/2);
        inlay('M-240 -240H240L204 -204H-204Z',[0,3,6,0][(k+j)%4],0);
        shape(c,'M-218 -218H218',null,'#c39763',3.3);
        shape(c,'M-198 -198H198',null,'#c79862',5);
        inlay('M-193 -193H-55L-129 -129 -193 -55Z',j%2?3:6,pi/4);
        inlay('M-193 -193H-145L-193 -145Z',5,pi/4);
        inlay('M-190 -42L-120 -112 -96 -43 -133 0 -190 42Z',4,pi/2);
      }
      for(let k=0;k<8;k++){
        c.rotate(pi/4);
        inlay('M0 0 L-36 -85 0 -176Z',k%2?2:5,pi/2-.23);
        inlay('M0 0 L36 -85 0 -176Z',k%2?0:3,pi/2+.23);
        shape(c,'M-36 -85L0 -176 36 -85',null,'#c59059',2.4);
      }
      shape(c,'M0 -34L34 0 0 34 -34 0Z','#512e21','#dfb174',4);
      shape(c,'M0 -19L19 0 0 19 -19 0Z','#d4a875','#392118',2.5);
      c.restore();
    }
    return shift(c,95,83);
  }
  function slabTexture(r,w,h,base,stone) {
    // Stratified slate splits along flat cleavages. Marble veins fork where
    // folded mineral bands intersect much smaller fractures.
    const c=sheet(w,h,'#676b68');
    const slate=stone==='slate', dark=stone==='black';
    const f=field(r,w,h,slate?[[120,82,30],[88,29,25],[31,8,11],[11,4,8],[4,2,6]]
                             :[[85,121,22],[51,49,11],[17,19,6],[9,9,4],[4,3,2]]);
    const m=field(r,w,h,slate?[[157,59,15],[26,18,8],[9,2,3]]
                             :[[81,110,76],[40,14,24],[13,9,9],[4,4,6],[2,2,2]]);
    const a=20+r()*136,tilt=(r()<.5?1:-1)*(.35+r()*.8);
    write(c,(d)=>{
      for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
        const mineral=m[p], fleck=f[p];
        const grit=(r()-.5)*(slate?13:6);
        let shade;
        if(slate) {
          const plane=Math.floor((fleck*.28+mineral)*.35);
          const edge=Math.abs(fleck*.28+mineral-(plane+1)/.35)<.26;
          shade=grit+fleck*.5+plane*2.9+(edge?5:0);
        } else {
          const primary=y+tilt*x+mineral*1.6-a;
          const branch=x-y*.65-mineral*.82+fleck*1.3;
          const veins=Math.abs(primary-Math.round(primary/137)*137);
          const forks=Math.abs(branch-Math.round(branch/83)*83);
          const thick=16/(1+veins*veins*.035), thin=23/(1+veins*veins*1.93);
          const detail=(.5+.45*Math.sin(fleck*.43)) * 15/(1+forks*forks*.57);
          const value=(thick+thin)*(.68+.3*Math.cos(.18*fleck))+detail;
          shade=grit+fleck*.87+(dark?1.5:-1.12)*value;
        }
        d[p*4]=base[0]+shade+(slate?mineral*.52:0);
        d[p*4+1]=base[1]+shade;
        d[p*4+2]=base[2]+shade-(slate?mineral*.46:0);
      }
    });
    if(slate){
      for(let j=0;j<68;j++){
        const x=r()*w, y=r()*h, extent=r()**3*90+6;
        c.save();c.translate(x,y);c.rotate((r()-.52)*.36);
        const ridge=new Path2D();ridge.moveTo(0,0);
        for(let i=1;i<=5;i++)ridge.lineTo(i*extent*.2,r()*2.9);
        shape(c,ridge,null,j%3?'#101b242f':'#e0eae72c',.68+r());
        c.restore();
      }
      for(let k=0;k<26;k++)oval(c,r()*w,r()*h,.65+r()*2,r()*.82,'#d7b18667');
    }
    return c.canvas;
  }
  function slate(){
    const c=sheet(1152,768,'#867f70'),r=seed(93857);
    const colors=[[74,84,86],[83,90,94],[64,72,78],[79,84,88],[86,88,84],[66,79,79]];
    const lengths=[[384,384,384],[288,480,384],[432,336,384],[336,384,432]];
    for(let j=0;j<4;j++){
      let x=[0,197,75,241][j];
      for(const size of lengths[j]){
        const s=slabTexture(r,size-4,188,colors[(r()*colors.length)|0],'slate');
        for(const t of [x,x-1152]){
          c.save();c.translate(t+2,j*192+2);
          c.drawImage(s,0,0);bevel(c,size-4,188,'#242b32bf','#b2b7aeac',1.45);
          c.restore();
        }
        x+=size;
      }
    }
    return shift(c,67,65);
  }
  function checker(){
    const c=sheet(1024,1024,'#aea494'),r=seed(7324);
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const black=(i+j)%2===0;
      const base=black?[52,51,50]:[236,224,202];
      const offset=(r()-.5)*7;
      const slab=slabTexture(r,254,254,base.map(x=>x+offset),black?'black':'cream');
      c.save();c.translate(i*256+1,j*256+1);
      c.drawImage(slab,0,0);
      bevel(c,254,254,black?'#151916':'#978a74','#fffae78a',1.45);
      c.restore();
    }
    return shift(c,74,95);
  }
  function emerald(){
    // Hand-painted green and celadon encaustic tile. Quarter rosettes at tile
    // corners form a second, smaller flower at each four-way junction.
    const c=sheet(960,960,'#bbb69b'),r=seed(44532);
    const green='#1e5045',ink='#113b31',mint='#7fa78a',pale='#ddcfa9',gold='#b58750';
    for(let tile=0;tile<4;tile++){
      c.save();c.translate(240+tile%2*480,240+Math.floor(tile/2)*480);
      c.beginPath();c.rect(-238,-238,476,476);c.clip();
      c.fillStyle=['#306754','#286151','#336854','#316554'][tile];c.fillRect(-240,-240,480,480);
      shape(c,'M0 -216 Q-70 -205 -163 -163 Q-205 -70 -216 0 Q-205 70 -163 163 Q-70 205 0 216 Q70 205 163 163 Q205 70 216 0 Q205 -70 163 -163 Q70 -205 0 -216Z',green,mint,6);
      for(let j=0;j<4;j++){
        c.rotate(pi/2);
        // Scalloped frame and corner rosettes.
        shape(c,'M-196 -236 C-92 -234 -72 -182 0 -182 C72 -182 92 -234 196 -236',null,pale,8);
        shape(c,'M-238 -145 Q-184 -146 -185 -184 Q-146 -184 -145 -238L-238 -238Z',ink,gold,5);
        shape(c,'M-228 -228 Q-216 -173 -198 -191 Q-166 -201 -228 -228Z',pale);
        oval(c,-237,-237,31,31,mint);oval(c,-237,-237,17,17,gold);
        oval(c,0,-218,10,10,gold);
        shape(c,'M-216 -81 Q-193 -75 -199 -51 Q-221 -60 -216 -81',pale);
        shape(c,'M-216 81 Q-193 75 -199 51 Q-221 60 -216 81',pale);
        // Acanthus petals with split-vein details and two scrolling tendrils.
        shape(c,'M0 -173 C-14 -128 -88 -126 -59 -75 Q-42 -47 0 -34 Q42 -47 59 -75 C88 -126 14 -128 0 -173Z',mint,pale,6);
        shape(c,'M0 -147 C-18 -120 -44 -117 -40 -91 Q-29 -59 0 -53 Q29 -59 40 -91 C44 -117 18 -120 0 -147Z',green);
        shape(c,'M0 -128 C-10 -98 -27 -100 0 -67 C27 -100 10 -98 0 -128',gold);
        for(const sign of [-1,1]){
          c.save();c.scale(sign,1);
          shape(c,'M30 -153 C102 -169 165 -103 110 -83 C77 -71 70 -119 98 -111 Q106 -107 100 -101',null,pale,6.6);
          shape(c,'M72 -144 Q47 -192 113 -169 Q103 -146 72 -144',mint);
          shape(c,'M89 -128 Q124 -138 145 -109 Q110 -106 89 -128',gold);
          c.restore();
        }
        shape(c,'M-35 -35 Q-66 -92 -80 -80 Q-92 -66 -35 -35',pale,ink,3.8);
        oval(c,-115,-115,6,6,pale);
      }
      oval(c,0,0,52,52,ink);oval(c,0,0,46,46,pale);
      for(let i=0;i<8;i++){c.rotate(pi/4);oval(c,0,-28,8.5,17,green)}
      oval(c,0,0,13,13,gold);
      c.restore();
    }
    const pigment=field(r,960,960,[[95,135,13],[25,32,8],[8,9,6],[2,3,4]]);
    write(c,(d)=>{
      for(let p=0;p<pigment.length;p++){
        const s=pigment[p]+(r()-.5)*9;
        d[p*4]+=s;d[p*4+1]+=s;d[p*4+2]+=s*.87;
      }
    });
    return shift(c,76,114);
  }
  return [
    {id:'walnut',title:'Тёмный орех',type:'floor',width:3.2,height:1.38,draw:walnut},
    {id:'marquetry',title:'Шоколадный паркет',type:'floor',width:1.56,height:1.56,draw:marquetry},
    {id:'smoked',title:'Копчёный дуб',type:'floor',width:1.696,height:1.3568,draw:smoked},
    {id:'slate',title:'Матовый сланец',type:'floor',width:1.8,height:1.2,draw:slate},
    {id:'checker',title:'Мраморная шахматка',type:'floor',width:1.28,height:1.28,draw:checker},
    {id:'emerald',title:'Изумрудная роспись',type:'floor',width:.66,height:.66,draw:emerald}
  ];
})();
