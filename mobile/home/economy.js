'use strict';
const Economy=(()=>{
 const api=host?.economy,enabled=!!api;
 const dialog=id('ledgerPanel'),body=id('ledgerBody'),notice=id('ledgerNotice');
 let current=null,busy=false,tab='',confirming=false,refresh=false;
 let reading=false,fromCover=false,filter='all';
 const state=()=>current?.state;
 const exclusive=k=>api?.world?.some(x=>k==='decor-'+x.key);
 const owns=k=>!enabled||(!exclusive(k)&&!Object.hasOwn(api.catalog,k))||!!state()?.house.owned.includes(k);
 const price=k=>owns(k)?0:api.catalog[k];
 const sku=b=>b.dataset.k?'decor-'+b.dataset.k:b.dataset.cloth?'cloth-'+b.dataset.cloth:b.dataset.finish;
 const texts={cook:'Рецепт',souvenir:'Кухни мира',daily:'Блюдо дня',recipe:'Рецепт',shop:'Покупка',game:'Победа дня',achievement:'Достижение',
   green_clear:'Расчистка',green_repair:'Ремонт',green_pick:'Оранжерея',green_water:'Полив',green_plant:'Посадка',
   plant:'Посадка',expand:'Новый горшок',buy:'Семена',water:'Полив',pick:'Урожай',stow:'В кладовую',keep:'Сохранить растение',return:'Из кладовой'};
 const names={'wall-plain':'Свой цвет обоев','wall-custom':'Свой рисунок обоев',
   'floor-plain':'Свой цвет пола','floor-custom':'Свой рисунок пола'};
 function title(k){
   if(!k)return '';
   const [group,key]=k.split('-');
   if(group==='style')return looks[key];
   if(group==='decor')return catalogue[key]?.label;
   if(group==='cloth')return Curtains.choices.find(t=>t.id===key)?.name;
   return names[k]||[...FinishTiles,...MoreWalls,...MoreFloors].find(t=>t.id===key)?.title||'Отделка'
 }
 function say(msg){
   if(!dialog.open){tell(msg);return}
   notice.textContent=msg;notice.hidden=false
 }
 function badge(b){
   const key=sku(b),cost=price(key);
   const name=b.dataset.plainLabel||b.getAttribute('aria-label')||b.title;
   b.dataset.plainLabel=name;b.querySelector('.coin')?.remove();
   if(cost){
     const n=document.createElement('b');n.className='coin';n.setAttribute('aria-hidden','true');
     n.textContent=cost;b.append(n)
   }
   b.title=cost?name+' · '+cost+' мон.':name;
   b.setAttribute('aria-label',b.title)
 }
 const chapters=()=>api.achievements(state());
 const gifts=()=>api?.souvenirs?.(state())||[];
 const unclaimed=()=>[...chapters().flatMap(c=>c[1]),...gifts()].filter(g=>g.earned&&!g.paid);
 function updateBalance(){
   if(!current)return;
   const sum=state().coins+'',count=unclaimed().length;
   id('coinTotal').textContent=sum;id('coinSheet').textContent=sum;
   id('wallet').setAttribute('aria-label','Баланс · '+sum+' монет. Достижения'+(count?' · доступно наград '+count:''));
   id('wallet').classList.toggle('hasGifts',count>0);
   id('cookbook').classList.toggle('hasGifts',count>0);
   for(const b of document.querySelectorAll('.item[data-plain-label]'))badge(b)
 }
 function accept(data){
   if(!data?.state||api!==host.economy||account!==host.currentAccount())return false;
   const previous=current?.state.green.stage;
   if(!current||data.revision>=current.revision)current=data;
   if(previous!=null&&previous!==current.state.green.stage){
     if(Tour.visible())Tour.renderMap();
     else if(view==='Terrace')Scenery.render()
   }
   updateBalance();return true
 }
 async function act(action,item=-1,slot=-1){
   if(!current||busy||!enabled)return null;
   busy=true;
   try{
     const d=await api.request(action,item,slot,current.revision);
     if(!accept(d))return null;
     if(d.status==='stale'){
       Garden.reloadPots();
       if(dialog.open&&!confirming){
         const top=body.scrollTop;
         busy=false;show(tab);body.scrollTop=top
       }
       say('Баланс обновился. Проверь действие ещё раз.');return null
     }
     // The game can sit above a cookbook opened directly from the cover.
     // Refresh its progress in place without closing the host iframe.
     if(action==='game'&&dialog.open&&tab==='awards'&&!confirming){
       const top=body.scrollTop;
       busy=false;show(tab);body.scrollTop=top
     }
     return d
   }catch(e){
     const msg=({kitchen_funds:'Не хватает монет.',kitchen_early:'Растение ещё растёт.',
       kitchen_invalid:'Действие сейчас недоступно.',kitchen_offline:'Для этого действия нужно подключение к интернету.'})[e.message];
     say(msg||'Не удалось сохранить действие. Проверь баланс. Повторного списания не будет.');return null
   }finally{busy=false;if(refresh)sync()}
 }
 async function sync(){
   if(!enabled||!current)return;
   if(busy){refresh=true;return}
   refresh=false;
   try{
     const d=await api.request();
     if(d.revision<current.revision||!accept(d))return;
     Garden.reloadPots();
     if(dialog.open){
       if(confirming){cancel();tell('Баланс обновился. Проверь покупку ещё раз.')}
       else show(tab)
     }
   }catch{say('Не удалось обновить баланс')}
 }
 function cancel(){
   if(busy)return;
   clearTimeout(dayTimer);dialog.close();confirming=false;tab='';notice.hidden=true
   reading=false;filter='all';delete dialog.dataset.book;
   if(fromCover){fromCover=false;host.closeBook()}
 }
 function readBook(cover=false){
   if(!current||busy||dialog.open)return;
   fromCover=cover;reading=true;filter='all';show('awards')
 }
 function back(){
   if(!dialog.open)return false;
   if(tab==='paper'||tab==='world'){show(reading?'awards':'tasks');return true}
   cancel();return true
 }
 function open(name){
   id('ledgerTitle').textContent=name;notice.hidden=true;
   body.replaceChildren();id('ledgerTabs').hidden=confirming||reading;
   dialog.dataset.book=String(name==='Кулинарная книга');
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;body.scrollTop=0
 }
 function el(tag,text,cls='',parent=body){
   const n=document.createElement(tag);if(cls)n.className=cls;
   if(text!==undefined)n.textContent=text;
   parent.append(n);return n
 }
 function button(label,fn,where=body,cls='primary'){
   const b=el('button',label,cls,where);b.type='button';b.onclick=fn;return b
 }
 function card(heading,desc,container=body){
   const row=el('div',undefined,'ledgerRow',container),t=el('div',undefined,'ledgerText',row);
   el('strong',heading,'',t);if(desc)el('small',desc,'',t);
   return row
 }
 function deltaLabel(delta){return (delta>0?'+':'')+delta}
 function ask(label,cost,fn,picture='',description=''){
   if(!enabled||!current||busy)return;
   confirming=true;open('Подтвердить покупку');
   const r=card(label,description||'Покупка останется в коллекции этого профиля.');
   if(picture){
     const im=new Image();im.src=picture;im.alt='';r.prepend(im)
   }
   const balance=state().coins;
   const explain=cost>balance?'Не хватает '+(cost-balance)+' мон.':'Останется '+(balance-cost)+' мон.';
   el('p',explain,'totalAfter');
   const actions=el('div',undefined,'ledgerActions');
   button('Отмена',cancel,actions,'soft');
   if(balance<cost)button('Как заработать',()=>{if(sheet.open)sheet.close();show('tasks')},actions);
   else button('Купить · '+cost+' мон.',async()=>{
     if(busy)return;
     const data=await fn();if(data&&dialog.open)cancel()
   },actions).id='buyConfirm'
 }
 function unlock(key,apply,picture=''){
   if(!enabled||owns(key)){apply();return}
   if(exclusive(key)){show('world');return}
   ask(title(key),price(key),async()=>{
     const d=await act('shop',key);
     if(!d)return;
     cancel();apply();
     tell(d.status==='claimed'?'Уже в коллекции':'В коллекции · '+d.delta+' мон.');
     return d
   },picture,/^(floor|wall)-/.test(key)?'Одна покупка для всех комнат и стилей.':'')
 }
 function go(v){cancel();Tour.enter(v)}
 const gameNames=['Крестики-нолики','Три в ряд','Сканворд'];
 function gameLink(row,i,inBook=false){
   row.classList.add('gameLink');
   const play=button('Играть',()=>{
     if(busy)return;
     if(!inBook)cancel();
     HomeGames.open(i)
   },row,inBook?'openGame':'openGame soft');
   if(inBook)play.innerHTML=svg('left');
   play.dataset.homeGame=i;
   play.setAttribute('aria-haspopup','dialog');
   play.setAttribute('aria-label','Играть · '+gameNames[i])
 }
 function tasks(){
   const s=state(),issue=api.issue();
   const ready=s.pots.filter(p=>p&&!p.kept&&remaining(p)<=0).length;
   const r=card('Сад на подоконнике',ready?'Можно собрать · '+ready:'Посади семя или полей растение');
   button('К окну',()=>{go('Kitchen');id('gardenTab').click()},r);
   const glass=card('Оранжерея',['Расчистка бесплатна','Ремонт · 20 мон.','Собрано урожаев · '+s.green.harvests][s.green.stage]);
   button(s.green.stage===2?'Войти':'К двери',()=>{cancel();Conservatory.open()},glass,'soft');
   const daily=card('Кухонный вестник',s.dailyDay>=issue.day?'Семя дня получено · 7 подсказок':'7 подсказок · '+issue.seedName);
   daily.classList.add('paperLink');
   button('Читать',()=>show('paper'),daily).id='readPaper';
   if(api.world?.length){
     const world=card('Кухни мира','Семена за рецепты · Сувениры '+gifts().filter(v=>v.paid).length+' из 7');
     button('Открыть',()=>show('world'),world,'soft').id='seeWorld'
   }
   el('h3','Игры в гостиной');
   for(const [i,name] of gameNames.entries()){
     const row=card(name,s.gameDays[i]>=api.today()?'Сегодня получено · +2 мон.':'Первая победа дня · +2 мон.');
     gameLink(row,i)
   }
 }
 let dayTimer;
 const shortCountry=k=>({'Средиземноморская':'Средиземноморье','Кавказская':'Кавказ'})[k]||k;
 function recipeButton(r,row){
   const b=button('Рецепт',()=>{cancel();api.openTask(r.id)},row,'soft');
   b.dataset.recipe=r.id;b.setAttribute('aria-label','Открыть рецепт · '+r.title)
 }
 function newspaper(){
   const page=api.issue(),s=state();
   const date=new Date(page.day*86400000);
   const number=page.day-Date.UTC(date.getUTCFullYear(),0,1)/86400000+1;
   const head=el('div',undefined,'edition');
   el('small','№ '+number+'   ·   '+date.toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'long',weekday:'long'}),'',head);
   el('strong','Кухонный вестник','',head);
   el('p',s.dailyDay>=page.day?'Семя дня уже получено. За новые блюда ты по-прежнему получишь семена для кухни.':
     'Приготовь любое из семи блюд и получи семя для оранжереи «'+page.seedName+'». Новый выпуск в 00:00 UTC.','',head);
   const categories=['Завтраки','Закуски','Салаты','Супы','Горячие блюда','Су-вид','Гарниры','Выпечка','Десерты','Фрукты','Морепродукты','Соусы'];
   for(const [index,r] of page.rows.entries()){
     const n=categories.indexOf(r.category),row=el('div',undefined,'puzzle');
     const art=el('i',undefined,'',row);
     art.style.backgroundImage='url("../../assets/winter/chapters-'+(1+Math.floor(n/4))+'.webp")';
     art.style.backgroundPosition=n%2*100+'% '+(n%4>=2?100:0)+'%';
     const info=el('div',undefined,'',row);
     el('small',(index+1)+' · '+r.category+' · '+shortCountry(r.country),'',info);
     el('p',r.hint,'',info);
     const answer=el('div',undefined,'answer',info);
     function reveal(){
       answer.replaceChildren();
       const name=el('div',undefined,'',answer);
       el('strong',r.title,'',name);
       el('small',s.house.cooked.includes(r.id)?'✓ Уже готовила':'Семя · '+api.crops[r.seed].name,'',name);
       recipeButton(r,answer)
     }
     if(s.dailyDay===page.day&&s.house.dailyRecipe===r.id)reveal();
     else button('Узнать ответ',reveal,answer,'answerLink').dataset.reveal=index
   }
 }
 function collection(){
   const s=state(),dishes=api.dishes(),cooked=new Set(s.house.cooked);
   el('h3','Кухни мира');
   el('p','За первое приготовление каждого блюда даём семя. Собери пять разных рецептов одной кухни, чтобы получить сувенир на стену.','ledgerLead');
   for(const gift of gifts().sort((a,b)=>Number(b.earned&&!b.paid)-Number(a.earned&&!a.paid))){
     const list=dishes.filter(r=>r.country===gift.country);
     const row=card(shortCountry(gift.country),gift.name);
     row.classList.add('souvenir');row.dataset.gift=gift.key;
     const image=new Image();image.src='world/'+gift.key+'-Day.webp';image.alt='';row.prepend(image);
     el('small',gift.paid?'✓ В коллекции · '+gift.n+' из '+list.length:Math.min(gift.n,gift.goal)+' из '+gift.goal+' блюд','',row.querySelector('.ledgerText'));
     if(gift.earned&&!gift.paid){
       button('Забрать',async()=>{
         if(!await act('souvenir',gift.key))return;
         if(!Tour.visible())shelf();
         show('world');say(gift.name+' теперь в разделе «Декор» → «Повесить»')
       },row).dataset.collect=gift.key;
     }else{
       const panel=el('div',undefined,'recipeList');panel.hidden=true;
       const b=button('Блюда',()=>{
         panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));
         if(panel.hidden||panel.children.length)return;
         for(const r of list.sort((a,b)=>Number(cooked.has(a.id))-Number(cooked.has(b.id))||a.title.localeCompare(b.title,'ru'))){
           const dish=card(r.title,cooked.has(r.id)?'✓ Семя получено':'Семя · '+api.crops[r.seed].name,panel);
           recipeButton(r,dish)
         }
       },row,'soft');
       b.setAttribute('aria-expanded','false');b.dataset.country=gift.key
     }
   }
 }
 function trophies(){
   const rows=chapters(),all=rows.flatMap(c=>c[1]);
   const earned=all.filter(a=>a.earned).length;
   const ready=all.filter(a=>a.earned&&!a.paid);
   const heading=el('div',undefined,'bookIntro');
   const art=el('img',undefined,'',heading);art.src=previewSrc('props/Day/Table/book.webp');art.alt='';
   const recap=el('div',undefined,'',heading);
   el('strong','Достижения','',recap);
   el('small','Открыто '+earned+' из '+all.length+(ready.length?' · К получению '+ready.reduce((n,a)=>n+a.coins,0)+' мон.':''),'',recap);
   const tabs=el('div',undefined,'bookFilters');
   tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Показать достижения');
   for(const [key,text] of [['all','Все'],['earned','Открыты'],['locked','Впереди']]){
     const btn=button(text,()=>{
       if(busy||key===filter)return;
       filter=key;show('awards');
       body.querySelector('[data-filter="'+key+'"]').focus({preventScroll:true})
     },tabs,'');
     btn.dataset.filter=key;btn.setAttribute('aria-pressed',String(filter===key))
   }
   function award(a){
     const row=el('div',undefined,'award');row.dataset.badge=a.id;
     row.dataset.status=a.paid?'paid':a.earned?'ready':'locked';
     const art=el('div',undefined,'awardArt',row);
     const image=el('img',undefined,'',art);image.alt='';image.src=previewSrc(awardArt[a.id]);
     const info=el('div',undefined,'awardCopy',row);
     el('strong',a.name,'',info);el('small',a.desc,'',info);
     if(a.paid)el('span','✓ Получено · +'+a.coins+' мон.','claimed',info);
     else if(a.earned){
       const claim=button('Забрать +'+a.coins+' мон.',async()=>{
         if(busy)return;
         const d=await act('achievement',a.id);
         if(!d||!dialog.open||tab!=='awards')return;
         const top=body.scrollTop;show('awards');body.scrollTop=top;
         say(d.status==='claimed'?'Уже получено':a.name+' · +'+d.delta+' мон.')
       },info);
       claim.dataset.award=a.id;
       claim.setAttribute('aria-label','Забрать награду за «'+a.name+'» · '+a.coins+' мон.')
     }else{
       const m=el('div',undefined,'bookProgress',info);
       const bar=el('progress',undefined,'',m);bar.max=a.total;bar.value=a.n;bar.setAttribute('aria-label',a.name);
       el('span',a.n+' / '+a.total,'',m);el('b','+'+a.coins+' мон.','',m)
     }
     if(a.id>=6&&a.id<=8)gameLink(row,a.id-6,true)
   }
   if(ready.length&&filter!=='locked'){el('h3','Можно забрать');ready.forEach(award)}
   if(filter==='earned'&&!earned)el('p','Первые достижения появятся здесь. Начни с посадки на подоконнике.','ledgerLead');
   if(filter==='locked'&&earned===all.length)el('p','Все достижения открыты!','ledgerLead');
   for(const [section,items] of rows){
     const group=items.filter(a=>a.paid?filter!=='locked':!a.earned&&filter!=='earned');
     if(group.length){el('h3',section);group.forEach(award)}
   }
   if(api.world?.length){
     const list=gifts(),left=list.filter(g=>g.earned&&!g.paid).length;
     const link=card('Кухни мира',left?'Можно забрать · '+left:'Сувениры · '+list.filter(g=>g.paid).length+' из '+list.length);
     button('Коллекция',()=>show('world'),link,'soft').id='worldAwards'
   }
 }
 const awardArt=['book','herbs','cakes','lavender','berry-crop','gold-crop','stars','fruit','coffee','basil-sprout','tomato-crop','lemon-crop']
   .map(name=>(name.includes('-')?'garden/Day/':'props/Day/Table/')+name+'.webp');
 function history(){
   const s=state();
   el('p','Покупки и награды твоего профиля. Показаны последние 60 операций.','ledgerLead');
   if(!s.house.log.length)el('p','Здесь появятся последние 60 операций.');
   for(const op of s.house.log){
     const when=new Date(op.now*1000).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
     const note=op.label||title(op.reason);
     const row=card((texts[op.action]||'Действие')+(note?' · '+note:''),when+' · Баланс '+op.balance);
     if(op.delta)el('strong',deltaLabel(op.delta),op.delta>0?'claimed':'expense',row)
   }
 }
 function show(key){
   if(busy||!current)return;
   if(key==='awards'&&tab!=='awards')filter='all';
   clearTimeout(dayTimer);tab=key;confirming=false;open(key==='awards'?'Кулинарная книга':'Мой дом');
   const section=['world','paper'].includes(key)?'tasks':key;
   for(const b of id('ledgerTabs').children)b.setAttribute('aria-pressed',String(b.dataset.panel===section));
   ({tasks,awards:trophies,log:history,paper:newspaper,world:collection})[key]();
   if(section==='tasks'){
     const untilMidnight=(api.today()+1)*86400-api.now();
     dayTimer=setTimeout(()=>{if(dialog.open&&!confirming&&tab===key)show(key)},Math.max(100,untilMidnight*1000+80))
   }
 }
 const crop=i=>api.crops[i];
 const remaining=p=>p.kept?0:Math.max(0,p.start+(crop(p.id).days-(p.bonus||0))*86400-api.now());
 function left(p){
   const n=remaining(p);if(!n)return 'Созрело';
   const h=Math.ceil(n/3600);
   if(n<3600)return Math.ceil(n/60)+' мин';
   return (h>=24?Math.floor(h/24)+' д. ':'')+(h%24?h%24+' ч.':'')
 }
 async function init(){
   if(!enabled)return true;
   id('homeLoad').hidden=false;
   document.body.classList.add('starting');
   try{
     if(!accept(await api.request()))return false;
     document.body.classList.add('playing');id('wallet').hidden=false;
     document.body.classList.remove('starting');
     id('homeLoad').hidden=true;
     if(!owns('style-'+look))look='standard';
     id('wallet').onclick=()=>show(unclaimed().length?'awards':'tasks');
     id('cookbook').onclick=()=>readBook();
     id('ledgerClose').onclick=cancel;
     for(const b of id('ledgerTabs').children)b.onclick=()=>show(b.dataset.panel);
     dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()});
     FinishRoom.onPick((type,k,apply,sample)=>unlock(type+'-'+k,apply,sample));
     if(current.offline)tell('Без сети · доступна сохранённая копия дома.');
     window.addEventListener('online',sync);
     window.addEventListener('storage',e=>{if(e.key==='tablebook:home:v1:'+account){
       try{if(JSON.parse(e.newValue)?.revision>current.revision)sync()}catch{}
     }});
     document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();Garden.reloadPots()}});
     return true
   }catch{
     id('homeLoad').textContent='Не удалось открыть дом. Сохранение оставлено без изменений.';
     button('К книге',()=>host.back(),id('homeLoad'));
     return false
   }
 }
 return {enabled,state,init,back,price,badge,unlock,owns,act,ask,show,readBook,crop,left,remaining,
   get crops(){return api?.crops},get expansions(){return api?.expansions},get busy(){return busy}}
})();
