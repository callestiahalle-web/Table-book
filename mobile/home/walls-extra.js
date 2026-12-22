// Six original wallpapers. A tile is one complete physical repeat in metres.
// The four sides are periodic, including ink, fine fibres and pigment variation.
const MoreWalls = (() => {
  'use strict';
  const pi = Math.PI, full = 2*pi;
  function seed(n) {
    return () => (n = (Math.imul(n,1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function paper(w,h,color) {
    const canvas = typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    c.fillStyle=color; c.fillRect(0,0,w,h);
    c.lineCap=c.lineJoin='round';
    return c;
  }
  function at(c,x,y,angle,size,fn) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(size,size);
    fn(); c.restore();
  }
  function repeat(c,x,y,radius,fn) {
    const {width:w,height:h}=c.canvas;
    x=((x%w)+w)%w; y=((y%h)+h)%h;
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
      const u=x+i*w,v=y+j*h;
      if(u+radius<0||u-radius>w||v+radius<0||v-radius>h) continue;
      at(c,u,v,0,1,fn);
    }
  }
  function path(c,d,fill,ink,width=1) {
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){c.fillStyle=fill; c.fill(p)}
    if(ink){c.strokeStyle=ink; c.lineWidth=width; c.stroke(p)}
  }
  function dot(c,x,y,rx,ry,col,angle=0) {
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,full);
    c.fillStyle=col; c.fill();
  }
  // Seamless low-amplitude paper wash. Woven papers also have short irregular
  // warp and weft slubs, with a much fainter over-under pattern.
  function finish(c,key,grain=1,weave=0) {
    const random=seed(key), w=c.canvas.width,h=c.canvas.height;
    const pixels=c.getImageData(0,0,w,h), data=pixels.data;
    const dye=new Float32Array(w*h);
    const layers=[[5,6,6],[12,14,4],[32,36,2]];
    if(weave) layers.push([w/2,18,6*weave],[22,h/2,5*weave]);
    for(const [nx,ny,amp] of layers){
      const samples=Float32Array.from({length:nx*ny},()=>amp*(random()-.5));
      const row=new Float32Array(nx+1);
      const ix=new Int32Array(w),sx=new Float32Array(w);
      for(let x=0;x<w;x++){
        const f=x*nx/w, k=Math.floor(f),p=f-k;
        ix[x]=k; sx[x]=p*p*(3-2*p);
      }
      for(let y=0;y<h;y++){
        const f=y*ny/h,k=Math.floor(f),r=f-k,t=r*r*(3-2*r);
        const a=k*nx,b=((k+1)%ny)*nx;
        for(let i=0;i<nx;i++) row[i]=samples[a+i]+t*(samples[b+i]-samples[a+i]);
        row[nx]=row[0];
        for(let x=0;x<w;x++){
          const i=ix[x];
          dye[y*w+x]+=row[i]+sx[x]*(row[i+1]-row[i]);
        }
      }
    }
    const warp=Float32Array.from({length:w},()=>weave*7*(random()-.5));
    const weft=Float32Array.from({length:h},()=>weave*6*(random()-.5));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=y*w+x;
      const thread=warp[x]+weft[y]+weave*1.35*((x+y)%2?1:-1);
      const tone=grain*(dye[k]+(random()-.5)*5)+thread;
      data[4*k]+=tone; data[4*k+1]+=tone; data[4*k+2]+=.94*tone;
    }
    c.putImageData(pixels,0,0);
    return c.canvas;
  }
  const blade=new Path2D('M0 0 C-10 -12 -13 -30 3 -48 C15 -27 13 -11 0 0Z');
  function leaf(c,x,y,a,s,col,vein='#c9cc99') {
    at(c,x,y,a,s,()=>{
      path(c,blade,col);
      path(c,'M0 -1 Q4 -18 2 -39',null,vein,1.35);
    });
  }
  function forest() {
    const c=paper(896,1024,'#1d443e');
    const stem='#a5a775',fine='#859977';
    function berries(x,y,flip) {
      at(c,x,y,0,1,()=>{
        c.scale(flip,1);
        path(c,'M0 0 Q11 -22 31 -21 M0 0 Q17 -6 33 4 M0 0 Q8 -18 5 -34',null,stem,2.4);
        for(const [u,v,r,color] of [[5,-36,10,'#b4543e'],[33,-21,12,'#c96948'],[33,5,10,'#aa463b']]){
          dot(c,u,v,r,r,color);
          dot(c,u-2,v-4,r*.47,r*.21,'#e7ab73',-.45);
          dot(c,u+3,v+4,2.2,2.2,'#732d28');
        }
      });
    }
    function fern(x,y,turn,sz) {
      at(c,x,y,turn,sz,()=>{
        path(c,'M0 0 Q-16 -57 0 -115',null,fine,2.8);
        for(let k=0;k<8;k++){
          const t=(k+1)/9,dx=-32*t*(1-t);
          for(const d of [-1,1]) at(c,dx,-115*t+(d<0?2:0),d*(1.12-.46*t)+.18*(2*t-1),.98-.43*t,()=>{
            path(c,'M0 1 Q-7 -16 2 -44 Q10 -17 0 1Z',d===1?'#789577':'#537e68');
          });
        }
        leaf(c,-2,-103,.18,.65,'#759073','#b3b786');
      });
    }
    for(let col=0;col<2;col++)for(let row=0;row<4;row++){
      const n=2*row+col;
      repeat(c,152+448*col,64+row*256+col*128,330,()=>{
        c.scale(row%2?-1:1,1);
        path(c,'M0 0 C-87 87 -87 169 0 256',null,stem,4);
        // Long, pale lanceolate leaves and darker side shoots.
        path(c,'M-27 225 Q54 175 78 87 Q82 68 96 53 M29 176 Q94 138 123 143 M65 122 Q42 95 39 67',null,stem,3);
        leaf(c,-8,212,1.6,1.33,'#527c5b');
        leaf(c,6,200,.20,1.23,'#9dac72');
        leaf(c,55,144,1.34,.84,'#779562');
        leaf(c,52,101,-1.03,1.02,'#5e8a70');
        leaf(c,39,68,.22,.93,'#91a36b');
        leaf(c,79,87,-.69,.99,'#4e7961');
        leaf(c,94,57,.48,.96,'#a4ac70');
        leaf(c,96,55,1.25,1.06,'#638468');
        leaf(c,105,143,2.23,.99,'#829d70');
        leaf(c,121,143,1.42,.97,'#49775d');
        if(n%3===0) berries(123,143,1);
        else berries(123,143,-1);
        path(c,'M-59 166 Q-87 116 -127 91 M-47 60 Q-81 70 -106 52',null,fine,2.5);
        fern(-119,97,-.46+(n%3)*.10,.99);
        leaf(c,-74,144,-1.88,1.05,'#849966');
        leaf(c,-86,123,-1.37,1.22,'#acac6b');
        leaf(c,-52,177,.58,.97,'#4d7b6a');
        leaf(c,-104,53,-.25,.84,'#698565');
        if(n%3!==0)berries(-91,58,1);
        else leaf(c,-92,59,.36,1.05,'#7c9065');
        path(c,'M-30 34 Q-4 32 7 11 M-49 192 Q-100 204 -92 236 M-86 215 Q-106 215 -107 228 M-91 226 Q-77 231 -82 242',null,fine,2);
        dot(c,9,10,5.6,8,'#c29b61',.5);
        dot(c,-92,236,4.7,7.8,'#bc9f64',-.24);
        dot(c,-107,228,3,4.5,'#bc9f64',-.54);
        dot(c,-82,242,3.8,5.2,'#bc9f64',.22);
      });
    }
    return finish(c,109,.87);
  }
  function deco() {
    const c=paper(840,840,'#193550');
    const gold='#c3a063',shine='#eac78b',shadow='#806947';
    const shell=new Path2D('M-210 0 A210 210 0 0 1 210 0 A210 210 0 0 0 0 210 A210 210 0 0 0 -210 0Z');
    const arc=(r,angle)=>[r*Math.sin(angle),-r*Math.cos(angle)];
    for(let j=0;j<4;j++)for(let i=0;i<2;i++){
      repeat(c,83+420*i+(j%2)*210,62+210*j,218,()=>{
        c.save(); c.clip(shell);
        const blue=c.createLinearGradient(0,-210,0,170);
        blue.addColorStop(0,'#1e435f');blue.addColorStop(.51,'#183650');blue.addColorStop(1,'#0f2239');
        path(c,shell,blue);
        for(let k=-6;k<6;k++){
          const a=k*pi/12,b=(k+1)*pi/12;
          const p=new Path2D();p.moveTo(0,160);
          p.lineTo(...arc(214,a));p.arc(0,0,214,a-pi/2,b-pi/2);p.closePath();
          path(c,p,(k+6)%2?'#07162c38':'#91b5cc0b');
        }
        for(let k=-5;k<=5;k++){
          const a=k*pi/12,[x,y]=arc(188,a);
          path(c,'M0 165 L'+x+' '+y,null,k%2?shadow:gold,k%2?2.45:3.3);
          if(k%2===0)dot(c,x,y,4.3,4.3,shine);
        }
        path(c,'M-205 -4 A205 205 0 0 1 205 -4',null,gold,5.4);
        path(c,'M-197 -5 A197 197 0 0 1 197 -5',null,shine,1.65);
        for(const d of [-1,1]) at(c,0,0,0,1,()=>{
          c.scale(d,1);
          path(c,'M0 147 Q19 55 74 9 Q58 97 0 147Z','#214866',gold,3.8);
          path(c,'M3 141 Q44 84 54 46',null,shine,1.8);
        });
        path(c,'M0 150 Q-66 89 0 -38 Q66 89 0 150Z','#152c43',gold,4.5);
        path(c,'M0 130 Q-44 76 0 -12 Q44 76 0 130Z','#264962',shadow,3.6);
        path(c,'M0 108 L-11 60 0 18 11 60Z',gold);
        path(c,'M0 108 L0 18 11 60Z',shine);
        dot(c,0,-59,5.7,5.7,shine);
        c.restore();
      });
    }
    return finish(c,317,.58);
  }
  function merlot() {
    const c=paper(768,896,'#702e43');
    const ink='#ad5b60',light='#cf8d77',wine='#541e35';
    for(let i=0;i<2;i++)for(let j=0;j<4;j++){
      repeat(c,65+384*i+(j%2)*192,139+j*224,230,()=>{
        for(const d of [-1,1]) at(c,0,0,0,1,()=>{
          c.scale(d,1);
          // The ogee trellis and its inner and outer rules are kept tonal.
          path(c,'M0 -213 C18 -109 125 -147 137 -44 Q141 -15 178 0 Q141 15 137 44 C125 147 18 109 0 213',null,wine,8.5);
          path(c,'M0 -210 C18 -109 125 -147 137 -44 Q141 -15 178 0 Q141 15 137 44 C125 147 18 109 0 210',null,ink,3.8);
          path(c,'M0 104 C10 68 65 96 77 57 C87 25 42 21 45 45 C48 57 59 51 58 45',null,ink,7.5);
          path(c,'M0 51 C2 10 67 5 57 -26 C53 -38 39 -33 42 -21 C18 -40 65 -85 87 -43 C105 -7 48 11 31 16 Q8 25 0 51Z',ink);
          path(c,'M25 14 C41 8 93 -27 71 -47',null,light,2.4);
          path(c,'M0 89 Q6 27 37 25 Q10 52 24 61 Q47 78 67 54 Q52 72 0 89Z',light);
          path(c,'M0 -3 Q-2 -34 22 -61 C39 -79 13 -122 0 -138Z',ink);
          path(c,'M0 -18 Q-1 -54 0 -110 C9 -88 18 -77 8 -58Z',light);
          dot(c,114,1,7.4,7.4,light);
          dot(c,109,-20,3.8,3.8,ink);dot(c,109,22,3.8,3.8,ink);
        });
        path(c,'M0 15 Q-26 -21 0 -91 Q26 -21 0 15Z',light);
        path(c,'M0 4 Q-13 -23 0 -65 Q13 -23 0 4Z',wine);
        path(c,'M0 79 Q-42 109 0 150 Q42 109 0 79Z',ink);
        path(c,'M0 92 L-8 112 0 132 8 112Z',light);
        dot(c,0,30,7.4,7.4,light);dot(c,0,163,4.7,4.7,light);
      });
    }
    return finish(c,539,.9);
  }
  function rose() {
    const c=paper(848,976,'#c98f8b');
    const rosewood='#974e57',ivory='#ffedd4',fern='#707255';
    function blossom(x,y,size,angle,light) {
      at(c,x,y,angle,size,()=>{
        for(let i=0;i<5;i++){
          c.rotate(full/5);
          path(c,'M0 2 C-28 -13 -14 -34 -2 -29 C8 -40 24 -18 0 2',light?ivory:'#b45560',light?'#f0c2a8':rosewood,1.3);
          path(c,'M0 -2 Q-5 -9 -1 -20',null,light?'#dfa487':'#edaa9a',2.45);
        }
        dot(c,0,0,8.4,8.4,'#80533f');
        for(let k=0;k<6;k++){
          c.rotate(full/6);
          dot(c,0,-6,2.55,2.55,'#fccf85');
        }
        dot(c,0,0,3.4,3.4,'#efad65');
      });
    }
    for(let j=0;j<4;j++)for(let i=0;i<3;i++){
      const n=j*3+i,r=seed(397+n*41),step=848/3;
      const x=step*(i+.22+(j%2)*.5)+(r()-.5)*53;
      const y=244*(j+.26)+(r()-.5)*37;
      const tilt=(r()-.5)*1.12,size=.9+r()*.19;
      repeat(c,x,y,195,()=>{
        at(c,0,0,tilt,size,()=>{
          c.scale((i+j)%2?-1:1,1);
          path(c,'M-27 79 Q20 31 1 -26 M-4 49 Q-9 4 -46 -3 M3 30 Q51 22 59 -18 M1 -7 Q-36 -26 -31 -66',null,fern,3.3);
          leaf(c,-15,64,-1.23,.99,'#728160','#c1bd8e');
          leaf(c,-8,57,1.43,.95,'#797d53','#c8bc8e');
          leaf(c,-26,5,-.51,.85,'#897e56','#c3bd91');
          leaf(c,27,19,1.48,.78,'#6d7656','#c5b88a');
          leaf(c,8,-14,.42,1.11,'#627656','#aeb280');
          leaf(c,-31,-54,-.74,.65,'#727f58','#c3b586');
          leaf(c,-31,-51,.99,.57,'#83825d','#bcb685');
          blossom(-49,-3,.72,.26,n%3===0);
          blossom(59,-20,.58,.61,n%3!==0);
          blossom(1,-29,1.1,.4*(n%4),n%3!==0);
          dot(c,-31,-69,8,11,ivory,.18);
          path(c,'M-38 -66 Q-27 -64 -24 -69 Q-29 -48 -38 -66Z',fern);
        });
        // A second, much smaller sprig rests between the fuller bouquets.
        at(c,137,102,-.42+.18*(n%4),.84,()=>{
          path(c,'M-3 42 Q9 15 0 0',null,fern,2.8);
          leaf(c,2,31,1.22,.6,fern);leaf(c,3,21,-1.21,.65,'#80805d');
          blossom(0,0,.7,.5,n%2===0);
        });
      });
    }
    return finish(c,987,.69);
  }
  function mist() {
    const c=paper(800,800,'#96acbc');
    // Matching warp and weft. Intersections become darker where the two sets of
    // dyed yarns cross. Pinstripes use warm ivory rather than a bright white.
    for(let side=0;side<2;side++){
      c.save();
      if(side)c.transform(0,1,1,0,0,0);
      function bands(at,list) {
        for(const [w,color,alpha] of list) {
          c.globalAlpha=alpha*.69; c.fillStyle=color;
          for(let offset=-800;offset<=800;offset+=800)c.fillRect(at+offset-w/2,0,w,800);
        }
      }
      for(const mid of [108,508]){
        bands(mid,[[120,'#42627a',.28],[96,'#49647b',.4],[52,'#284d68',.36],[15,'#566c80',.55],[5,'#e1d6be',.67]]);
        for(const d of [-1,1]){
          bands(mid+d*76,[[8,'#3f5b70',.68]]);
          bands(mid+d*86,[[3,'#f8eaca',.74]]);
          bands(mid+d*148,[[8,'#dcd7cb',.78],[2,'#fff6dc',.72]]);
        }
        bands(mid+200,[[54,'#efe7dc',.22],[25,'#eeeadd',.48],[6,'#526574',.65]]);
      }
      c.restore();
    }
    return finish(c,218,.88,1.05);
  }
  function linen() {
    const c=paper(704,704,'#b9aa96');
    const r=seed(7303);
    for(let side=0;side<2;side++){
      c.save();
      if(side)c.transform(0,1,1,0,0,0);
      for(let i=0;i<176;i++){
        const x=i*4;
        c.fillStyle='#705741'; c.globalAlpha=.05+r()*.07;
        c.fillRect(x,0,1.25,704);
        c.fillStyle='#fff9e0'; c.globalAlpha=.06+r()*.09;
        c.fillRect(x+1.25,0,1.65,704);
        for(let k=0;k<3;k++){
          const y=704*r(),length=7+r()**2*46;
          c.fillStyle=r()<.5?'#5c4535':'#fff7e2'; c.globalAlpha=.035+r()*.12;
          c.fillRect(x+1,y,1.7,length);
          if(y+length>704)c.fillRect(x+1,y-704,1.7,length);
        }
      }
      c.restore();
    }
    return finish(c,909,1.07,1.37);
  }
  return [
    {id:'forest',title:'Лесная брусника',type:'wall',width:.84,height:.96,draw:forest},
    {id:'deco',title:'Веера ар-деко',type:'wall',width:.56,height:.56,draw:deco},
    {id:'merlot',title:'Винный шёлк',type:'wall',width:.36,height:.42,draw:merlot},
    {id:'rose',title:'Чайная роза',type:'wall',width:.53,height:.61,draw:rose},
    {id:'mist',title:'Дымчатая клетка',type:'wall',width:.54,height:.54,draw:mist},
    {id:'linen',title:'Тёплый лён',type:'wall',width:.34,height:.34,draw:linen}
  ];
})();
