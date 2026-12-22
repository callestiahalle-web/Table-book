(()=>{
'use strict';
const names=['Крестики-нолики','Три в ряд','Сканворд'];
const hints=['Выстрой три крестика','Собери 30 фруктов','Разгадай шесть слов'];
const paths=[
 'M8 3v18M16 3v18M3 8h18M3 16h18M2 2l4 4m0-4L2 6m11 6a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0M18 18l4 4m0-4-4 4',
 'M8 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0m7 6a3 3 0 1 0-6 0 3 3 0 1 0 6 0m7-6a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 'M3 3h18v18H3zM3 9h18M9 3v18M15 3v18M3 15h18M3 3l6 6M15 15l6 6'
];
const arrow='M15 5l-7 7 7 7';
const ico=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
const coin='<i class="gt-coin" aria-hidden="true">✦</i>';
const day=()=>host.economy.today();
window.tableBookGameDay=day;
function noughts(root,{win,finish}){
 const board=Array(9).fill(''), lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
 let wait=false,timer,done=false;
 root.innerHTML='<div class="gt-turn" role="status">Твой ход · ты играешь за крестики</div><div class="gt-grid" role="group" aria-label="Поле три на три">'+board.map((_,i)=>'<button data-tt="'+i+'" aria-label="Ряд '+(1+Math.floor(i/3))+', клетка '+(i%3+1)+'"></button>').join('')+'</div>';
 const slots=[...root.querySelectorAll('[data-tt]')], msg=root.querySelector('.gt-turn');
 function play(i,sign){
  board[i]=sign;
  slots[i].innerHTML=ico(sign==='x'?'M4 4L20 20M20 4L4 20':'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0');
  slots[i].dataset.sign=sign;
  slots[i].setAttribute('aria-label',slots[i].getAttribute('aria-label')+' · '+(sign==='x'?'крестик':'нолик'));
  slots[i].disabled=true;
  const line=lines.find(a=>a.every(n=>board[n]===sign));
  if(!line&&board.includes(''))return false;
  done=true;
  slots.forEach(el=>{el.disabled=true;});
  if(line)line.forEach(n=>slots[n].classList.add('gt-three'));
  msg.textContent=!line?'Ничья':sign==='x'?'Три крестика в ряд!':'Три нолика в ряд';
  if(line&&sign==='x')win();else finish(line?'Победа соперника':'Ничья');
  return true;
 }
 function two(sign){
  const pair=lines.find(l=>l.filter(n=>board[n]===sign).length===2&&l.some(n=>!board[n]));
  return pair?.find(n=>!board[n]);
 }
 function respond(){
  if(done)return;
  const empties=[0,2,6,8].filter(n=>!board[n]);
  const next=two('o')??two('x')??(!board[4]?4:empties[Math.floor(Math.random()*empties.length)])??board.indexOf('');
  wait=false;
  if(!play(next,'o'))msg.textContent='Твой ход';
 }
 root.onclick=e=>{
  const button=e.target.closest('[data-tt]');
  if(!button||wait||done)return;
  const i=Number(button.dataset.tt);
  if(board[i]||play(i,'x'))return;
  wait=true;
  msg.textContent='Соперник выбирает ход…';
  timer=setTimeout(respond,350);
 };
 return ()=>{clearTimeout(timer);done=true;root.onclick=null;};
}
window.makeParlor=(panel,{read, reward, leave})=>{
 let current=-1,dispose=null,round=0,pending=false,ended=false,displayDay=-1,timeout;
 const on=()=>panel.isConnected;
 const goTop=()=>{panel.closest('dialog')?.scrollTo(0,0);panel.querySelector('h1')?.focus({preventScroll:true});};
 const check=i=>(read().gameDays?.[i]??-1)>=day();
 function header(title){
   return '<div class="gt-head"><button type="button" data-gt-back aria-label="'+(current<0?'В гостиную':'К списку игр')+'">'+ico(arrow)+'</button><h1 class="c-title" tabindex="-1">'+title+'</h1><span class="gt-money">'+coin+'<b data-gt-coins>'+read().coins+'</b></span></div>';
 }
 function flag(i){
   return check(i)?'Сегодня награда получена':'Первая победа сегодня · +2 монеты';
 }
 function refresh(){
   const amount=panel.querySelector('[data-gt-coins]');
   if(amount)amount.textContent=read().coins;
   if(current<0){
     if(displayDay!==day()||panel.querySelectorAll('[data-gt-done]').length!==names.filter((_,i)=>check(i)).length)hub();
   }else if(!ended){
     const f=panel.querySelector('.gt-flag');
     if(f)f.textContent=flag(current);
   }
 }
 function watch(){
   clearTimeout(timeout);
   const delay=((day()+1)*86400-host.economy.now())*1000+80;
   timeout=setTimeout(()=>{if(on()){refresh();watch();}},Math.max(300,delay));
 }
 function cleanup(){dispose?.();dispose=null;round++;}
 function hub(){
   cleanup();current=-1;ended=false;displayDay=day();
   const earned=names.filter((_,i)=>check(i)).length*2;
   panel.innerHTML='<section class="gt">'+header('Вечер игр')+
    '<div class="gt-cover"><div></div></div>'+
    '<div class="gt-progress"><span>Сегодня получено</span><strong>'+earned+' из 6 '+coin+'</strong></div>'+
    '<div class="gt-picks">'+names.map((n,i)=>'<button data-gt-game="'+i+'" '+(check(i)?'data-gt-done':'')+'><span class="gt-ill">'+(i===1?'<span class="gt-fruit"></span>':ico(paths[i]))+'</span><span class="gt-name">'+n+'<small>'+hints[i]+'</small></span><span class="gt-prize">'+(check(i)?'<span aria-label="Награда получена">✓</span>':'+2 '+coin)+'</span></button>').join('')+
    '</div><p class="gt-note">За первую победу в каждой игре — 2 монеты. Играй сколько хочется. Награды обновляются в полночь.</p></section>';
   goTop();
 }
 function start(i){
   cleanup();current=i;ended=false;
   const ticket=round;
   panel.innerHTML='<section class="gt">'+header(names[i])+'<p class="gt-flag">'+flag(i)+'</p><div class="gt-play"></div><div class="gt-after" role="status"></div></section>';
   const result=panel.querySelector('.gt-after');
   const frame=panel.querySelector('.gt-play');
   const showResult=(label,sub,retry=false)=>{
     result.innerHTML='<div class="gt-outcome"><strong>'+label+'</strong>'+(sub?'<span>'+sub+'</span>':'')+'</div><div class="c-row"><button data-gt-list>Все игры</button><button class="gt-primary" '+(retry?'data-gt-retry':'data-gt-replay')+'>'+(retry?'Сохранить':'Сыграть ещё')+'</button></div>';
     result.scrollIntoView({block:'nearest'});
   };
   const payout=async()=>{
     if(pending||round!==ticket)return;
     pending=true;
     result.textContent='Сохраняем результат…';
     let delta;
     try{delta=await reward(i);}catch{delta=null}
     pending=false;
     if(!on()||round!==ticket)return;
     refresh();
     const saved=delta===2||check(i);
     panel.querySelector('.gt-flag').hidden=true;
     showResult(i===2?'Сканворд разгадан!':'Победа!',delta===2?'+2 монеты':saved?'Сегодня награда уже получена':'Не удалось сохранить награду',!saved);
   };
   function end(won,label){
     if(ticket!==round||ended)return;
     ended=true;
     if(won)payout();
     else{panel.querySelector('.gt-flag').hidden=true;showResult(label,'Попробуем ещё раз?');}
   }
   dispose=[noughts,window.makeMatch,window.makeScanword][i](frame,{day:day(),win:()=>end(true),finish:title=>end(false,title)});
   const retry=panel.querySelector('.gt');
   retry.addEventListener('click',e=>{if(ended&&e.target.closest('[data-gt-retry]'))payout()});
   goTop();
 }
 function back(){if(pending||current<0)leave();else hub();}
 function handle(e){
   const el=e.target.closest('button');
   if(!el||!panel.contains(el))return;
   const d=el.dataset;
   if('gtBack' in d)return back();
   if(pending)return;
   if('gtGame' in d)return start(Number(d.gtGame));
   if('gtList' in d)return hub();
   if('gtReplay' in d)return start(current);
 }
 function resume(){if(!document.hidden){refresh();watch();}}
 function destroy(){
   cleanup();clearTimeout(timeout);
   document.removeEventListener('visibilitychange',resume);
   window.removeEventListener('storage',resume);
   panel.removeEventListener('click',handle);
 }
 panel.addEventListener('click',handle);
 document.addEventListener('visibilitychange',resume);
 window.addEventListener('storage',resume);
 hub();watch();
 return {destroy,back,refresh,start};
};
})();
