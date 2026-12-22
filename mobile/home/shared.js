'use strict';
// A single plan per room. Fit it to the current furniture without rewriting
// coordinates just because the user has looked at another style.
const SharedDecor=(()=>{
 const eps=1e-7;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function nearest(poly,xy){
   const h=Placement.closest(poly.map(([x,y])=>({x,y})),{x:xy[0],y:xy[1]},1);
   return h.d<eps?xy:[h.x,h.y]
 }
 function fit(rig,home){
   const surfaces=new Map(),placed=[],result=new Map(),deferred=[];
   for(const c of Object.values(rig.views))for(const a of c.areas)if(!a.proxy)surfaces.set(a.id,a);
   function free(a,r,xy){
     return placed.every(p=>Math.abs(p.a.z-a.z)>.065||distance(p.xy,xy)+eps>=r+p.r)
   }
   function place(q,a,r,xy){
     placed.push({a,r,xy});result.set(q.uid,xy===q.xy?q:{...q,xy})
   }
   // Reserve every valid original location before moving an outlying piece.
   for(const q of home.items){
     const a=surfaces.get(q.support),r=Placement.radius(q);
     if(!a||!Placement.permitted(a,q))continue;
     if(a.mount){
       if(free(a,r,a.anchor))place(q,a,r,distance(a.anchor,q.xy)<eps?q.xy:a.anchor);
       continue
     }
     const poly=Placement.inset(a,r);if(!poly.length)continue;
     const xy=nearest(poly,q.xy);
     if(xy===q.xy&&free(a,r,xy))place(q,a,r,xy);
     else deferred.push({q,a,r,poly,xy})
   }
   for(const {q,a,r,poly,xy} of deferred){
     if(free(a,r,xy)){place(q,a,r,xy);continue}
     // Nearest feasible point lies on a footprint boundary or polygon edge.
     let best=null,dd=Infinity;
     function test(t){
       const d=distance(t,q.xy);
       if(d>=dd||!free(a,r,t)||nearest(poly,t)!==t)return;
       best=t;dd=d
     }
     const circles=placed.filter(p=>Math.abs(p.a.z-a.z)<=.065).map(p=>({x:p.xy[0],y:p.xy[1],r:p.r+r}));
     for(const pt of poly)test(pt);
     for(const [j,c] of circles.entries()){
       const angle=Math.atan2(q.xy[1]-c.y,q.xy[0]-c.x);
       test([c.x+c.r*Math.cos(angle),c.y+c.r*Math.sin(angle)]);
       for(let i=0;i<poly.length;i++){
         const [x,y]=poly[i],[ex,ey]=poly[(i+1)%poly.length],dx=ex-x,dy=ey-y,L=dx*dx+dy*dy;
         if(L<1e-14)continue;
         const t=((c.x-x)*dx+(c.y-y)*dy)/L,det=(c.r*c.r-(x+t*dx-c.x)**2-(y+t*dy-c.y)**2)/L;
         if(det<0)continue;
         for(const u of [t-Math.sqrt(det),t+Math.sqrt(det)])if(u>=0&&u<=1)test([x+u*dx,y+u*dy])
       }
       for(const b of circles.slice(0,j)){
         const d=Math.hypot(b.x-c.x,b.y-c.y);if(d<eps||d>b.r+c.r||d<Math.abs(b.r-c.r))continue;
         const dx=(b.x-c.x)/d,dy=(b.y-c.y)/d,t=(c.r*c.r-b.r*b.r+d*d)/(2*d),h=Math.sqrt(Math.max(0,c.r*c.r-t*t));
         for(const m of [-h,h])test([c.x+t*dx-m*dy,c.y+t*dy+m*dx])
       }
     }
     if(best)place(q,a,r,best)
   }
   const items=home.items.map(q=>result.get(q.uid)).filter(Boolean);
   return {items,layers:home.layers,waiting:home.items.filter(q=>!result.has(q.uid)),moved:items.filter(q=>!home.items.includes(q))}
 }
 function save(home,prior,next){
  // A local edit changes that object's anchor. Neighbours adapted to this
  // style keep their original coordinates, including temporarily hidden props.
  const before=new Map(prior.items.map(q=>[q.uid,q])),orig=new Map(home.items.map(q=>[q.uid,q]));
  const items=next.items.map(q=>{
    const v=before.get(q.uid);
    return v&&q.support===v.support&&distance(v.xy,q.xy)<eps?{...q,xy:orig.get(q.uid).xy}:q
  });
  const queued=new Set(prior.waiting.map(q=>q.uid));
  for(const q of prior.waiting)items.push(q);
  const layers={...next.layers};
  for(const [view,order] of Object.entries(home.layers)){
    const row=(layers[view]||[]).slice();
    order.forEach((uid,i)=>{if(queued.has(uid))row.splice(i,0,uid)});
    layers[view]=row
  }
  return {items,layers}
 }
 return {fit,save}
})();
