'use strict';
// A camera maps a horizontal plane to the photo by a homography. Do all tests
// in metres, then project the actual contact point and the physical sprite width.
const Placement=(()=>{
 const footprints={tea:.076, fruit:.104, coffee:.055, cocoa:.048, cakes:.114, stars:.114,
  lavender:.069,peonies:.064,herbs:.068,book:.19,candle:.079,lantern:.066};
 const floorItems=new Set(['lavender','peonies','herbs','lantern']);
 const epsilon=1e-8;
 const radius=o=>(footprints[o.k]??.007)*o.s/100+.005;
 const heights={tea:.11,fruit:.14,coffee:.27,cocoa:.15,cakes:.09,stars:.06,
  lavender:.35,peonies:.34,herbs:.33,book:.08,candle:.13,lantern:.22};
 function project(camera,[x,y],z){
  const [a,b,,d]=camera.m.map(([i,j,k,l])=>i*x+j*y+k*z+l);
  return {x:.5+.5*a/d,y:.5-.5*b/d,ppm:camera.f/d}
 }
 function world(camera,p,z){
  const m=camera.m;
  const row=(i,t)=>m[i].map((v,j)=>v-t*m[3][j]);
  const [a,b,c,d]=row(0,p.x*2-1),[e,f,g,h]=row(1,1-p.y*2),u=-c*z-d,v=-g*z-h,det=a*f-b*e;
  return [(u*f-b*v)/det,(a*v-e*u)/det]
 }
 function signedArea(poly){
  return poly.reduce((sum,[x,y],i)=>{const a=poly[(i+1)%poly.length];return sum+x*a[1]-y*a[0]},0)/2
 }
 function prepare(calibration){
  const areas=calibration.areas.map((a,i)=>{
   const poly=a.poly.map(([x,y])=>world(calibration,{x,y},a.z));
   if(signedArea(poly)<0)poly.reverse();
   return {...a,i,poly,cache:new Map()}
  });
  return {...calibration,areas}
 }
 // Intersect half planes offset by the footprint, including at rounded table corners.
 function inset(a,r){
  if(a.cache.has(r))return a.cache.get(r);
  let poly=a.poly;
  for(let n=0;n<a.poly.length&&poly.length>=3;n++){
    const [x,y]=a.poly[n],[xx,yy]=a.poly[(n+1)%a.poly.length];
    const dx=xx-x,dy=yy-y,L=Math.hypot(dx,dy);if(L<epsilon)continue;
    const dist=q=>((q[1]-y)*dx-(q[0]-x)*dy)/L-r;
    const cut=[];
    let p=poly[poly.length-1],s=dist(p);
    for(const q of poly){
     const t=dist(q);
     if((t<0)!==(s<0)){
       const u=s/(s-t);cut.push([p[0]+u*(q[0]-p[0]),p[1]+u*(q[1]-p[1])])
     }
     if(t>=0)cut.push(q);p=q;s=t
    }
    poly=cut
  }
  if(poly.length<3||signedArea(poly)<.00001)poly=[];
  a.cache.set(r,poly);return poly
 }
 function permitted(a,o){
   if(a.proxy)return false;
   const hang=typeof catalogue!=='undefined'&&catalogue[o.k]?.hang;
   if(hang||a.mount)return !!(hang&&a.mount&&hang.includes(a.mount));
   if(a.small&&!['cocoa','tea','candle','coffee','lantern','lavender','herbs','peonies'].includes(o.k))return false;
   if(a.maxHeight&&heights[o.k]*o.s*.01>a.maxHeight)return false;
   return !a.floor||floorItems.has(o.k)
 }
 function zones(c,o){
  return c.areas.filter(a=>permitted(a,o)).map(a=>({a,poly:inset(a,radius(o))})).filter(t=>t.poly.length)
 }
 function projected(c,a,poly){return poly.map(q=>project(c,q,a.z))}
 function closest(screen,p,aspect){
   let inside=true,side=0,best={d:Infinity};
   for(let i=0;i<screen.length;i++){
    const q=screen[i],u=screen[(i+1)%screen.length],dx=u.x-q.x,dy=(u.y-q.y)*aspect;
    const x=p.x-q.x,y=(p.y-q.y)*aspect,L=dx*dx+dy*dy;
    if(L<1e-17)continue;
    const cross=dx*y-dy*x;
    if(Math.abs(cross)>1e-11){if(side*cross<0)inside=false;side=Math.sign(cross)}
    const t=Math.max(0,Math.min(1,(dx*x+dy*y)/L)),d=Math.hypot(x-dx*t,y-dy*t);
    if(d<best.d)best={x:q.x+t*dx,y:q.y+t*dy/aspect,d}
   }
   return inside?{x:p.x,y:p.y,d:0}:best
 }
 const dist=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1]);
 function resolve(c,o,rows,p,aspect,tolerance=0){
  // Do not jump across a forbidden gap, even if a large item is near a thin counter.
  let found=null,d=Infinity;
  for(const {a,poly} of zones(c,o)){
   if(a.mount){
     const anchor=project(c,a.anchor,a.z);
     const delta=Math.hypot(anchor.x-p.x,(anchor.y-p.y)*aspect);
     if(delta<d&&delta<=Math.max(.018,tolerance*2.35)&&clear(c,o,rows,a,a.anchor)){
       found={x:anchor.x,y:anchor.y,area:a.i};d=delta
     }
     continue
   }
   const raw=closest(projected(c,a,a.poly),p,aspect);
   if(raw.d>tolerance+epsilon)continue;
   const hit=closest(projected(c,a,poly),p,aspect);
   if(hit.d>=d)continue;
   const at=world(c,hit,a.z);
   if(!clear(c,o,rows,a,at))continue;
   found={x:hit.x,y:hit.y,area:a.i};d=hit.d
  }
  return found
 }
 function clear(c,o,rows,a,at){
  for(const q of rows){
   if(q===o)continue;
   const b=c.areas[q.area];
   if(!b||Math.abs(a.z-b.z)>.065)continue;
   if(dist(at,world(c,q,b.z))+epsilon<radius(q)+radius(o))return false
  }
  return true
 }
 function centroid(poly){
  const a=poly.reduce(([x,y],[u,v])=>[x+u,y+v],[0,0]);return a.map(t=>t/poly.length)
 }
 function spot(c,o,rows,preferred,penalty=null){
  // A tap tries the centre, then successively smaller gaps along each face.
  let best=null,rank=Infinity;
  for(const {a,poly} of zones(c,o)){
   const m=centroid(poly),all=[m];
   if(!a.mount)for(const t of [.5,.88,1])for(let n=0;n<poly.length;n++){
     const v=poly[n],u=poly[(n+1)%poly.length];
     const count=Math.ceil(dist(v,u)/.065);
     for(let i=0;i<count;i++)all.push(v.map((x,j)=>m[j]+t*(x+(u[j]-x)*i/count-m[j])))
   }
   for(const at of all){
     if(!clear(c,o,rows,a,at))continue;
     const pt=project(c,at,a.z);
     const score=(preferred?Math.hypot(pt.x-preferred.x,pt.y-preferred.y):a.i*1.6+dist(at,m))+(penalty?penalty(pt,a):0);
     if(pt.ppm>0&&pt.x>=0&&pt.y>=0&&pt.x<=1&&pt.y<=1&&score<rank){
      rank=score;best={x:pt.x,y:pt.y,area:a.i}
     }
   }
  }
  return best
 }
 function autoAngle(c,o){
   if(o.fixedAngle)return;
   const a=c.areas[o.area];if(!a)return;
   const at=world(c,o,a.z);
   const elev=Math.atan2(c.cam[2]-a.z,dist(at,c.cam))*180/Math.PI;
   o.angle=!a.mount&&elev>=24.4?'Table':'Front'
 }
 function scale(c,o){
   const z=c.areas[o.area].z;
   return project(c,world(c,o,z),z).ppm
 }
 function place(c,o,hit){
  Object.assign(o,hit);autoAngle(c,o)
 }
 return {project,world,radius,permitted,prepare,inset,zones,projected,closest,resolve,spot,scale,place,centroid}
})();
