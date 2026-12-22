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
   const url='games/'+name;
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
     // Select via the same entry point as the original lounge. Its Back,
     // replay, daily timer and disposal all remain owned by makeParlor.
     panel.querySelector('[data-gt-game="'+index+'"]').click()
   }catch{
     if(active!==session)return;
     session.games?.destroy();session.games=null;
     panel.innerHTML='<div class="gameWait"><p role="alert">Игра не открылась.</p>'+
       '<button type="button">Назад</button><button type="button">Повторить</button></div>';
     panel.querySelector('button').onclick=back;
     panel.querySelector('button:last-child').onclick=()=>mount(session,index)
   }
 }
 function open(index){
   if(active||!Number.isInteger(index)||index<0||index>2||!enabled()||!Economy.state())return false;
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
 return {open,back}
})();
