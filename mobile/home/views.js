'use strict';
// A placed item has a single floor-plan coordinate on a named support in a style.
// Cameras own only their crop, projection, optional angle override and layer order.
const RoomViews=(()=>{
 const groups=[['Living','Sofa','TV'],['Bedroom','Closet'],['Terrace','Facade']];
 const family=v=>groups.find(vs=>vs.includes(v))||[v];
 const names={
  Living:['end','games','tvLeft'], Sofa:['end','games'],TV:['tvLeft','tvRight'],
  Bedroom:['dresser','lampRight','lampLeft'],Closet:['lampRight','lampLeft'],
  Terrace:['teaTable'],Facade:['yard']
 };
 const turns={Sofa:{end:'SofaSide',games:'TableClose'},Living:{tvLeft:'NearTV',tvRight:'FarTV'},
  Closet:{lampLeft:'Bed',lampRight:'Bed'},Facade:{teaTable:'Outside'},Terrace:{yard:'Garden'}};
 const setups=new Map();
 function rig(look,v){
  const vs=family(v),key=look+'/'+vs[0];
  if(setups.has(key))return setups.get(key);
  const views={},bases=new Map();
  for(const name of vs){
   const c=Placement.prepare(surfaces[look][name]);views[name]=c;c.view=name;c.look=look;
   for(const a of c.areas){
    a.id=names[name]?.[a.i]||name+a.i;
    if(!bases.has(a.id)){
     // Split by the actual width of the lamp. The silhouettes of the lamp
     // and bedding are composited independently from the support polygons.
     if(a.id==='lampLeft'||a.id==='lampRight'){
      const r=({standard:.078,lemon:.097,tavern:.108}[look]||.079)+.001;
      const [x0,x1]=a.id==='lampRight'?[8.646,8.876-r]:[8.876+r,9.106];
      a.poly=[[x0,4.795],[x1,4.795],[x1,5.195],[x0,5.195]]
     }
     bases.set(a.id,a)
    }
    const base=bases.get(a.id);
    a.poly=base.poly;a.z=base.z
   }
  }
  // These secondary shots look through a screen or balustrade. Only the primary
  // shot offers a drop zone, but the prop is still projected in both directions.
  function through(view,id,mask){
    const c=views[view],base=bases.get(id);
    c.areas.push({...base,cache:new Map(),i:c.areas.length,proxy:true,mask})
  }
  if(views.TV)through('Living','tvRight','tv');
  if(views.Facade){through('Facade','teaTable','Facade');through('Terrace','yard','Terrace')}
  if(typeof HomeShelves!=='undefined')HomeShelves.attach(look,views);
  if(typeof Hangings!=='undefined')Hangings.attach(look,views);
  for(const [name,c] of Object.entries(views))for(const a of c.areas){
   a.alternate=turns[name]?.[a.id];
   a.other=vs.find(v=>v!==name&&views[v].areas.some(x=>x.id===a.id))
  }
  const out={key,vs,views};setups.set(key,out);return out
 }
 function masks(c,o){
  const a=c.areas[o.area],result=[];
  if(a.mask)result.push(a.mask);
  if(a.id==='lampLeft'||a.id==='lampRight'){
   if(c.view==='Closet')result.push('bed');
   const [x,y]=Placement.world(c,o,a.z),[u,v]=c.cam;
   if(Math.hypot(u-x,v-y)>Math.hypot(u-8.876,v-4.985))result.push(c.view)
  }
  return result.map(k=>c.look+'/'+k)
 }
 function canonical(c,o,prev){
  const a=c.areas[o.area],at=a.anchor||Placement.world(c,o,a.z);
  // Keep the original numbers on read-only switches, even after many round trips.
  const same=prev&&prev.support===a.id;
  const xy=same&&Math.hypot(prev.xy[0]-at[0],prev.xy[1]-at[1])<1e-8?prev.xy:at;
  const angles={...(same&&prev.angles)};
  if(o.fixedAngle)angles[c.view]=o.angle;else delete angles[c.view];
  return {uid:o.uid,k:o.k,s:o.s,shadow:o.shadow,sit:o.sit,support:a.id,xy,angles}
 }
 function image(c,q){
  const a=c.areas.find(a=>a.id===q.support);
  if(!a)return null;
  const {x,y,ppm}=Placement.project(c,q.xy,a.z);
  if(!(ppm>0)||x<0||x>1||y<0||y>1)return null;
  const {uid,k,s,shadow,sit}=q;
  const o={uid,k,s,shadow,sit};
  if(q.angles[c.view]){o.fixedAngle=true;o.angle=q.angles[c.view]}
  Placement.place(c,o,{x,y,area:a.i});return o
 }
 function frame(c,plan){
  const queue=plan.layers[c.view]||[],index=new Map(queue.map((id,i)=>[id,i]));
  const rows=plan.items.map(q=>image(c,q)).filter(Boolean);
  rows.sort((a,b)=>Placement.scale(c,a)-Placement.scale(c,b));
  // Restore explicit layer edits in this camera, inserting new objects by depth.
  const known=rows.filter(o=>index.has(o.uid)).sort((a,b)=>index.get(a.uid)-index.get(b.uid));
  let i=0;
  return rows.map(o=>index.has(o.uid)?known[i++]:o)
 }
 function merge(c,plan,rows){
  const prev=new Map(plan.items.map(q=>[q.uid,q]));
  const visible=new Set(rows.map(o=>o.uid));
  const items=plan.items.filter(q=>!visible.has(q.uid)&&!image(c,q));
  for(const o of rows){
    const q=canonical(c,o,prev.get(o.uid));
    items.push(q);
    const art=image(c,q);o.x=art.x;o.y=art.y
  }
  const kept=new Set(items.map(q=>q.uid)),layers={};
  for(const [name,order] of Object.entries(plan.layers))layers[name]=order.filter(id=>kept.has(id));
  layers[c.view]=rows.map(o=>o.uid);
  return {items,layers}
 }
 function migrate(r,source,active,sizes,newId){
   const items=[],layers={};let shifted=0,skipped=0,combined=0;
   for(const name of [active,...r.vs.filter(t=>t!==active)]){
    const c=r.views[name],rows=items.map(q=>image(c,q)).filter(Boolean),aspect=sizes[name][1]/sizes[name][0];
    const imported=source(name);if(!imported.length)continue;
    layers[name]=[];
    for(const orig of imported){
     if(!catalogue[orig.k])continue;
     const o={...orig,uid:newId(),s:Math.min(125,Math.max(80,orig.s||100)),shadow:orig.shadow!==false,sit:orig.sit!==false};
     const a=c.areas[orig.area];
     if(a&&!a.proxy){
      const xy=Placement.world(c,o,a.z);
      const same=rows.find(q=>q.area===o.area&&q.k===o.k&&!layers[name].includes(q.uid)&&
       Math.hypot(...Placement.world(c,q,a.z).map((t,j)=>t-xy[j]))<.025);
      if(same){combined++;continue}
     }
     const pos=Placement.resolve(c,o,rows,o,aspect)||Placement.spot(c,o,rows,o);
     if(!pos){skipped++;continue}
     if(Math.hypot(pos.x-o.x,pos.y-o.y)>.0005||orig.s!==o.s)shifted++;
     Placement.place(c,o,pos);items.push(canonical(c,o));rows.push(o);layers[name].push(o.uid)
    }
   }
   return {plan:{items,layers},shifted,skipped,combined}
 }
 return {rig,masks,frame,merge,migrate,canonical,image}
})();
