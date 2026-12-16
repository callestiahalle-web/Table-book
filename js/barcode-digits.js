// Digit recovery for photographed barcodes. Loaded with the scanner, OCR runs locally after a scan or when bars stay unreadable.
(() => {
'use strict';
function findBars(canvas){
  const w=canvas.width,h=canvas.height;
  if(w<80||h<24)return;
  const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const g=new Uint8Array(w*h);
  for(let i=0;i<g.length;i++)g[i]=rgba[4*i+1];
  // Long bands of alternating vertical edges, with little change along each bar.
  const gap=Math.max(6,Math.round(w/100));
  const span=Math.max(4,Math.round(Math.min(w,h)/100));
  let best,score=0;
  for(let y=span;y<h-span;y+=Math.max(1,span>>1)){
    let start=-1,end=-1,count=0,sign=0,total=0;
    for(let x=1;x<w;x++){
      const i=y*w+x,delta=g[i]-g[i-1];
      if(start!==-1&&x-end>gap){
        start=-1;count=total=sign=0;
      }
      if(Math.abs(delta)<9)continue;
      const up=i-w*span,down=i+w*span;
      const variation=Math.abs(g[up]-g[i])+Math.abs(g[down]-g[i]);
      if(variation>Math.abs(delta)+12)continue;
      if(start===-1)start=x;
      if(Math.sign(delta)!==sign){count++;sign=Math.sign(delta);}
      total+=Math.min(50,Math.abs(delta));
      end=x;
      if(count<24||end-start<60)continue;
      const quality=total*Math.min(55,count)/Math.sqrt(end-start);
      if(quality>score){best={start,end,y};score=quality;}
    }
  }
  if(!best)return;
  const {start,end,y}=best, width=end-start;
  // Measure where the same stripe pattern ends, independently of label text.
  function energy(row){
    let sum=0;
    for(let x=start;x<=end;x++){
      const i=y*w+x,j=row*w+x;
      sum+=(g[i]-g[i-1])*(g[j]-g[j-1]);
    }
    return sum;
  }
  const threshold=energy(y)*.42;
  let bottom=y;
  while(bottom<h-1&&energy(bottom+1)>threshold)bottom++;
  return {start,end,y,bottom,width};
}
function digitStrip(image,bars,curve=0,threshold=0){
  const {start,width,bottom}=bars;
  // Allow the leading EAN digit outside the bars, plus a small right margin.
  const left=Math.round(width*.125),top=Math.round(width*.02);
  const x=start-left,y=bottom-top;
  const w=Math.round(width*1.15),h=Math.round(width*.15);
  const scale=Math.min(8,Math.max(1,Math.round(640/width)));
  const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
  c.width=w*scale+24;c.height=h*scale+24;
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,x,y,w,h,12,12,w*scale,h*scale);
  if(!threshold)return c;
  // A cylindrical label can lower the middle of the baseline. Suppress the
  // three longer EAN guard marks in this pass only. Never reconstruct digits.
  const frame=ctx.getImageData(0,0,c.width,c.height),data=frame.data,src=data.slice();
  for(let i=0;i<data.length;i+=4){
    const dx=((i/4)%c.width-12)/(scale*w);
    const u=dx*1.16-.13;
    const at=i+Math.round(Math.round(curve*width)*scale*(.25-(dx-.5)**2))*4*c.width;
    const guard=(u>=-.015&&u<=.035)||(u>=.47&&u<=.53)||u>=.96;
    const value=guard?255:((src[at+1]??255)-threshold-8*dx)*6+128;
    data[i]=data[i+1]=data[i+2]=value;
  }
  ctx.putImageData(frame,0,0);
  return c;
}
// A soft lens or curved bottle can merge adjacent bars. Look for repeated
// horizontal intensity changes that persist vertically before running OCR.
function stripeBand(canvas){
  const w=canvas.width,h=canvas.height;
  if(w<128||h<64)return false;
  const data=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const step=Math.max(2,Math.round(w/280)),dy=step*w*4*3;
  for(let y=Math.max(3*step,Math.floor(h*.2));y<Math.min(h-3*step,h*.8);y+=step*3){
    let changes=0,sign=0,last=0;
    for(let x=step;x<w;x++){
      const i=(y*w+x)*4+1;
      const diff=data[i]-data[i-step*4];
      if(Math.abs(diff)<10||Math.abs(data[i+dy]-data[i-dy])>Math.abs(diff)+7)continue;
      if(x-last>w*.045){changes=0;sign=0;}
      last=x;
      if(Math.sign(diff)!==sign){changes++;sign=Math.sign(diff);}
      if(changes>=20)return true;
    }
  }
  return false;
}
// Use the guide area at independent resolutions. The digits are read as
// printed, never completed from the checksum or a catalog match.
async function readGuide(canvas,job,valid,current){
  if(!current())return;
  const w=canvas.width,h=canvas.height;
  const area=document.createElement('canvas');
  area.width=Math.round(w*.88);area.height=Math.round(h*.62);
  area.getContext('2d').drawImage(canvas,-Math.round(w*.06),-Math.round(h*.19));
  await job.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'0123456789'});
  if(!current())return;
  const {data}=await job.recognize(area);
  const codes=new Set(data.text.split('\n').map(s=>s.replace(/\s/g,'')).filter(s=>s.length===13&&valid(s)));
  if(codes.size===1)return [...codes][0];
}
function agreement(){
  const votes=new Map();
  return (code,width)=>{
    if(!code)return;
    if(!votes.has(code))votes.set(code,new Set());
    votes.get(code).add(width);
    if(votes.get(code).size>=2)return code;
  };
}
window.softBarcode={stripeBand,readGuide,agreement};
async function recognizeDigits(image,job,valid,current){
  const bars=findBars(image);
  await job.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789'});
  async function read(canvas,eanOnly=false){
    if(!current())return;
    const {data}=await job.recognize(canvas);
    const matches=data.text.split('\n').map(line=>line.replace(/\s/g,'')).filter(code=>valid(code)&&(!eanOnly||code.length===13));
    const unique=[...new Set(matches)];
    if(unique.length>1)throw Error('multiple');
    return unique[0];
  }
  if(bars){
    const original=await read(digitStrip(image,bars));
    if(original?.length===13)return original;
    // Curvature correction is for EAN-13. A dropped digit can otherwise
    // masquerade as an unrelated UPC, even with a valid check digit.
    for(const [curve,contrast] of [[.08,115],[0,130],[.12,95],[.08,150]]){
      if(!current())return;
      const code=await read(digitStrip(image,bars,curve,contrast),true);
      if(code)return code;
    }
    if(original)return original;
  }
  if(!current())return;
  // Also handle cropped photos with only the printed digits visible.
  await job.setParameters({tessedit_pageseg_mode:'6'});
  const fallback=await read(image);
  // Whole-frame OCR can drop the leading digit of an EAN-13, producing a
  // plausible UPC. Require independent confirmation for ambiguous lengths.
  if(!fallback||fallback.length===13)return fallback;
  const smaller=document.createElement('canvas');
  smaller.width=Math.round(image.width*.75);smaller.height=Math.round(image.height*.75);
  smaller.getContext('2d').drawImage(image,0,0,smaller.width,smaller.height);
  if(await read(smaller)===fallback)return fallback;
}
window.recognizeBarcodeDigits=recognizeDigits;
})();
