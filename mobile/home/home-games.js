'use strict';
// The three games still belong to the 1.0.61 kitchen. The Home only opens
// their existing panel and submits a win to the same account as the garden.
const HomeGames=(()=>{
 const loaded=new Map();
 let active=null;
 function enabled(){
   return typeof Economy!=='undefined'&&Economy.enabled===true
 }
 function asset(name){
   if(loaded.has(name))return loaded.get(name);
   const url='games/'+name+(name==='parlor.js'?'?v=home5':'');
   const pending=new Promise((resolve,reject)=>{
     const style=name.endsWith('.css');
     const tag=document.createElement(style?'link':'script');
     if(style){tag.rel='stylesheet';tag.href=url}
     else tag.src=url;
     tag.onload=resolve;
     tag.onerror=()=>{
       tag.remove();loaded.delete(name);reject(new Error(name))
     };
     document.head.append(tag)
   });
   loaded.set(name,pending);
   return pending
 }
 function close(session){
   if(active!==session)return;
   active=null;
   session.games?.destroy();
   session.dialog.close();
   session.dialog.remove()
 }
 function back(){
   if(!active)return false;
   if(active.games)active.games.back();
   else close(active);
   return true
 }
 async function mount(session,index){
   const {panel}=session;
   panel.innerHTML='<div class="gameWait"><p role="status">Открываем игру…</p>'+
     '<button type="button">Назад</button></div>';
   panel.querySelector('button').onclick=back;
   try{
     await Promise.all(['cottage.css','parlor.css','match.css','scanword.css',
       'match.js','scanword.js','parlor.js'].map(asset));
     if(active!==session)return;
     if(!enabled()||!Economy.state())return close(session);
     session.games=window.makeParlor(panel,{
       read:()=>Economy.state(),
       async reward(i){
         if(active!==session||!enabled())return null;
         const result=await Economy.act('game',i);
         return result?.status==='ok'?result.delta:null
       },
       leave:()=>close(session)
     });
     if(index!==null)session.games.start(index)
   }catch{
     if(active!==session)return;
     session.games?.destroy();session.games=null;
     panel.innerHTML='<div class="gameWait"><p role="alert">Игра не открылась.</p>'+
       '<button type="button">Назад</button><button type="button">Повторить</button></div>';
     panel.querySelector('button').onclick=back;
     panel.querySelector('button:last-child').onclick=()=>mount(session,index)
   }
 }
 function open(index=null){
   if(active||!enabled()||!Economy.state())return false;
   if(index!==null&&(!Number.isInteger(index)||index<0||index>2))return false;
   const dialog=document.createElement('dialog'),panel=document.createElement('div');
   dialog.id='homeGames';dialog.setAttribute('aria-label','Игры в доме');
   panel.className='cottage';
   dialog.append(panel);document.body.append(dialog);
   const session=active={dialog,panel};
   dialog.oncancel=e=>{e.preventDefault();back()};
   dialog.onclose=()=>close(session);
   dialog.onkeydown=e=>{
     // Leave letters and arrows to the board, never to the room below it.
     e.stopPropagation();
     if(e.key==='Escape'){e.preventDefault();back()}
   };
   dialog.showModal();
   mount(session,index);
   return true
 }
 // Centres on the common Sofa render, in image coordinates. At a distance
 // the whole table is one target. Keep the centre board as the game list.
 const pieces=[
   [.319,.675,null],[.417,.683,0],[.274,.631,1],[.222,.670,2],[.373,.729,'paper']
 ];
 function table(p){
   if((view!=='Living'&&view!=='Sofa')||!enabled()||!Economy.state()||
      !bg.complete||!bg.naturalWidth)return false;
   // The placement polygon covers only the free rim beside the games.
   // Hit-test the printed board itself, just like the other room landmarks.
   const w=frameW*zoom,h=frameH*zoom;
   const [cx,cy,rx,ry]=view==='Living'?[.558,.739,.075,.052]:[.322,.684,.169,.103];
   if(Math.abs(p.x-cx)>Math.max(rx,22/w)||Math.abs(p.y-cy)>Math.max(ry,22/h))return false;
   if(FinishRoom.open())return true;
   if(view==='Living'||w<440)return open();
   let target=null,best=1;
   for(const [x,y,game] of pieces){
     const d=Math.hypot((p.x-x)/.051,(p.y-y)/.046);
     if(d<best){best=d;target=game}
   }
   if(target==='paper'){Economy.show('paper');return true}
   return open(target)
 }
 return {open,back,table}
})();
