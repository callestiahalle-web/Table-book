'use strict';
// A view of the existing Table Book ledger. The parent owns time, rewards,
// inventory and revisions. No copy of greenhouse progress lives in this frame.
const Conservatory=(()=>{
 const art=['berry','tomato','lemon','white','purple','gold','blue'];
 const read=()=>typeof Economy!=='undefined'&&Economy.enabled?Economy.state():null;
 const picture=()=>read()?.green?.stage===2?'rooms/'+Scenery.exterior()+'/'+time+'/Glass.webp':null;
 const book=host?.economy;
 const panel=document.createElement('section'),beds=document.createElement('div');
 panel.id='glassGarden';panel.hidden=true;panel.setAttribute('aria-label','Обустройство оранжереи');
 beds.id='glassPlants';beds.hidden=true;beds.setAttribute('aria-hidden','true');
 id('closed').append(panel);plane.append(beds);
 let selected=-1,confirm=null,busy=false,timer,positions=[],message='',generation=0;
 const crops=()=>book.greenCrops;
 const now=()=>book.now();
 const money=n=>n+' мон.';
 const image=(n,stage)=>'garden/'+time+'/'+(n<0?'empty':art[n]+'-'+stage)+'.webp';
 const location=i=>(i<3?'Левый столик':i<6?'Правый столик':'На полу')+' · № '+(i+1);
 function remaining(s){
   if(s<=0)return 'Созрело';
   const m=Math.ceil(s/60),h=Math.floor(m/60),d=Math.floor(h/24);
   if(d)return d+' дн.'+(h%24?' '+h%24+' ч':'');
   if(h)return h+' ч'+(m%60?' '+m%60+' мин':'');
   return m+' мин'
 }
 function phase(b,t){
   if(!b)return 'empty';
   if(book.greenReady(b,t))return 'ripe';
   return (t-b.start)*2>=book.greenDue(b)-b.start?'young':'sprout'
 }
 function plant(b,t){
   return image(b?b.id:-1,phase(b,t))
 }
 function node(type,cls,text){
   const el=document.createElement(type);
   if(cls)el.className=cls;
   if(text!==undefined)el.textContent=text;
   return el
 }
 function button(text,run,cls=''){
   const el=node('button',cls,text);el.type='button';
   el.onclick=()=>{if(!busy&&el.isConnected)run()};
   return el
 }
 function action(label,name,item=-1,i=-1){
   const b=button(label,()=>move(name,item,i),'primary');
   b.dataset.greenAction=name;b.dataset.item=item;
   return b
 }
 function reset(){
   generation++;clearTimeout(timer);selected=-1;confirm=null;message='';positions=[]
 }
 function open(){
   if(!read()?.green)return;
   reset();
   if(Tour.visible()||view!=='Glass')Tour.enter('Glass');
   else sync()
 }
 function back(){
   if(view!=='Glass'||!read()?.green||Tour.visible()||document.querySelector('dialog[open]'))return false;
   if(confirm){confirm=null;message='';sync();return true}
   if(selected>=0){selected=-1;message='';sync();return true}
   return false
 }
 async function move(name,item,i){
   if(busy||view!=='Glass'||Tour.visible())return;
   const green=read()?.green;if(!green)return;
   const stock=green.stock.slice(),run=generation;
   let reloaded=false;
   busy=true;panel.setAttribute('aria-busy','true');
   try{
     const result=await Economy.act(name,item,i);
     if(run!==generation||view!=='Glass'||Tour.visible())return;
     if(!result?.state?.green){
       message='Действие не выполнено. Проверь баланс и состояние горшка.';
       confirm=null;return
     }
     // A tap on the lock may have left a hint from the previous step.
     if(green.stage<2)id('toast').hidden=true;
     confirm=null;selected=-1;
     if(name==='green_clear'){
       message='Заросли убраны. Осталось починить оранжерею.';
       load(false);reloaded=true
     }else if(name==='green_repair'){
       message='Оранжерея открыта. Клубника уже созрела!';
       frameMode='cover';load(false);reloaded=true
     }else if(name==='green_pick'){
       const g=result.state.green,n=g.stock.findIndex((v,j)=>v>stock[j]);
       message=crops()[item].name+' · +'+money(crops()[item].sale);
       if(n!==-1)message+=' · Семя «'+crops()[n+3].name+'»'
     }else if(name==='green_water'){
       const b=result.state.green.beds[i];
       message=book.greenReady(b,now())?'После полива урожай созрел!':'Полито · урожай на день раньше'
     }else if(name==='green_plant'){
       message=crops()[item].name+' · '+remaining(book.greenDue(result.state.green.beds[i])-now())
     }else message=''
   }catch{
     if(run===generation){confirm=null;message='Не удалось обновить оранжерею.'}
   }finally{
     busy=false;panel.removeAttribute('aria-busy');
     // load() already synchronises the new stage, panel and plants.
     if(!reloaded&&run===generation&&!Tour.visible()&&view==='Glass')sync()
   }
 }
 // The three saucers on each bench share the shelf plane from surfaces.js.
 // Large floor pots use the floor plane and all anchors are mirrored about x=10.74.
 function draw(g,t){
   while(beds.childElementCount>g.beds.length)beds.lastElementChild.remove();
   positions.length=g.beds.length;
   for(const [i,b] of g.beds.entries()){
     const big=i>=6;
     const [u,y]=big?[10.205,19.93]:[[9.485,21.94],[9.37,20.93],[9.356,20.17]][i%3];
     const x=(i>=3&&i<6||i===7)?21.48-u:u;
     const p=Placement.project(camera,[x,y],big?0:.528),w=p.ppm*(big ? .818 : .655);
     const prev=positions[i];
     let el=beds.children[i];
     if(!el){
       el=node('div','glassPlant');el.dataset.potSlot=i;
       const im=new Image();im.alt='';im.draggable=false;
       el.append(im);beds.append(el)
     }
     if(!prev||prev.x!==p.x||prev.y!==p.y||prev.w!==w){
       positions[i]={...p,w};
       Object.assign(el.style,{left:(p.x-w/2)*100+'%',top:(p.y-w*.94)*100+'%',width:w*100+'%'})
     }
     const im=el.firstElementChild,src=plant(b,t);
     if(im.getAttribute('src')!==src)im.src=src;
     el.classList.toggle('picked',i===selected);
     const ripe=b?String(Number(book.greenReady(b,t))):'-1';
     if(el.dataset.ripe!==ripe){
       el.dataset.ripe=ripe;
       if(ripe==='1')el.append(node('b','','✓'));
       else el.querySelector('b')?.remove()
     }
   }
 }
 function select(i){
   selected=i;confirm=null;message='';sync()
 }
 function tap(p){
   if(!picture()||view!=='Glass')return false;
   if(busy)return true;
   if(confirm){back();return true}
   let chosen=-1,distance=Infinity;
   const g=read().green,t=now();
   for(const [i,a] of positions.entries()){
     const b=g.beds[i],w=a.w*frameW*zoom;
     const ripe=book.greenReady(b,t),top=!b ? .29 : ripe ? .8 : .59;
     const dx=(p.x-a.x)*frameW*zoom,dy=(p.y-a.y)*frameH*zoom;
     // The check on a large pot can extend beyond the foliage.
     if(ripe&&dx<=w*.48&&dx>=w*.48-15*zoom&&dy>=-w*.84&&dy<=-w*.84+15*zoom){chosen=i;break}
     if(Math.abs(dx)>Math.max(17,w*.335)||dy< -Math.max(21,w*top)||dy>Math.max(9,w*.07))continue;
     const d=Math.hypot(dx,dy+w*.17);
     if(d<distance){chosen=i;distance=d}
   }
   if(chosen<0){if(selected>=0)back();return true}
   // A second tap on the previous picture must not water a new seedling.
   if(!beds.children[chosen].firstElementChild.complete)return true;
   const b=g.beds[chosen];
   if(!b||b.start>t||b.watered&&!book.greenReady(b,t))select(chosen);
   else move(book.greenReady(b,t)?'green_pick':'green_water',b.id,chosen);
   return true
 }
 function header(label,canBack=false){
   const h=node('div','glassHead');
   if(canBack){
     const close=button('',back);close.innerHTML=svg('left');close.setAttribute('aria-label','Назад к горшкам');
     h.append(close)
   }
   h.append(node('strong','',label));
   const link=button('На кухню',()=>Tour.enter('Kitchen'),'glassLink');
   h.append(link);panel.append(h)
 }
 function request(label,detail,positive,name,item=-1,i=-1){
   panel.append(node('p','glassNote',label),node('small','',detail));
   const row=node('div','glassPair');
   const cancel=button('Отмена',back);cancel.dataset.greenCancel='';
   row.append(cancel,action(positive,name,item,i));panel.append(row)
 }
 function locked(state){
   const stage=state.green.stage;
   header(stage?'Ремонт':'Оранжерея заросла');
   if(!stage){
     panel.append(node('p','glassNote','Вход закрыт. Сначала уберём сухие ветки у двери.'),
       action('Расчистить бесплатно','green_clear'))
   }else if(confirm&&state.coins>=20){
     request('Потратить 20 монет на ремонт?','Останется '+money(state.coins-20),'Починить','green_repair')
   }else{
     confirm=null;
     const b=button('Починить за 20 монет',()=>{confirm={repair:true};message='';sync()},'primary');
     b.disabled=state.coins<20;b.dataset.greenConfirm='';
     panel.append(node('p','glassNote',b.disabled?'Не хватает '+money(20-state.coins)+' Собери урожай на кухне.':'Заменим разбитые стёкла. Внутри восемь горшков и спелая клубника.'),b)
   }
 }
 function overview(g,t){
   const ready=g.beds.filter(b=>book.greenReady(b,t)).length;
   header('Оранжерея'+(ready?' · созрело '+ready:''));
   const list=node('div','strip glassStrip');
   for(const [i,b] of g.beds.entries()){
     const state=b?remaining(book.greenDue(b)-t):'Посадить';
     const label=b?crops()[b.id].short:i>=6?'Большой':'Горшок';
     const btn=button('',()=>select(i),'glassCard');
     btn.dataset.greenBed=i;
     btn.setAttribute('aria-label',location(i)+' · '+label+' · '+state);
     const im=new Image();im.src=plant(b,t);im.alt='';im.draggable=false;
     btn.append(im,node('span','',(i+1)+' · '+label),node('small','',state));
     list.append(btn)
   }
   panel.append(list);
   if(!message)panel.append(node('small','','Коснись растения для полива или сбора'))
 }
 function detail(state,t){
   const g=state.green,b=g.beds[selected];
   header(location(selected),true);
   if(b){
     confirm=null;
     const c=crops()[b.id],ready=book.greenReady(b,t);
     panel.append(node('p','glassNote',c.name+' · '+remaining(book.greenDue(b)-t)));
     if(ready)panel.append(action('Собрать · +'+money(c.sale),'green_pick',b.id,selected));
     else if(b.start>t)panel.append(node('small','','Проверь время на устройстве.'));
     else if(b.watered)panel.append(node('small','','Уже полито · урожай на день раньше'));
     else panel.append(action('Полить · на день быстрее','green_water',b.id,selected));
     return
   }
   if(confirm){
     const n=confirm.id,c=crops()[n];
     if(c&&(n<3?state.coins>=c.price:g.stock[n-3]>0)){
       const cost=n<3?'за '+money(c.price):'из запаса';
       request(c.name+' · '+cost,'Через '+c.days+' дн. можно собрать +'+money(c.sale),
         'Посадить','green_plant',n,selected);return
     }
     confirm=null
   }
   const list=node('div','strip glassStrip');
   for(const [i,c] of crops().entries()){
     if(i>=3&&!g.stock[i-3])continue;
     const btn=button('',()=>{confirm={id:i};message='';sync()},'glassCard');
     btn.dataset.greenSeed=i;btn.disabled=i<3&&c.price>state.coins;
     const im=new Image();im.src=previewSrc(image(i,'ripe'));im.alt='';im.draggable=false;
     const price=i<3?money(c.price):'Запас · '+g.stock[i-3];
     btn.setAttribute('aria-label',c.name+' · '+price+' · '+c.days+' дн. · урожай '+money(c.sale));
     btn.append(im,node('span','',c.short),node('small','',price));
     list.append(btn)
   }
   panel.append(list,node('small','','Выбери саженец или семя из запаса'))
 }
 function sync(){
   clearTimeout(timer);
   const state=read(),g=state?.green;
   if(!g||view!=='Glass'||Tour.visible()){
     if(!panel.hidden){
       reset();panel.hidden=beds.hidden=true;id('closed').classList.remove('hasGarden');
       beds.replaceChildren();panel.replaceChildren();
       if(stage.getAttribute('role')==='group')stage.setAttribute('aria-label','Комната. Проведи вниз, чтобы вернуться.')
     }
     return
   }
   Tour.controls();
   const opened=g.stage===2,t=now(),strip=panel.querySelector('.glassStrip');
   const scroll=strip&&!!strip.querySelector('[data-green-bed]')===(selected<0)?strip.scrollLeft:0;
   id('closed').classList.add('hasGarden');panel.hidden=false;beds.hidden=!opened;
   panel.replaceChildren();
   if(!opened){
     positions=[];locked(state)
   }else{
     stage.removeAttribute('title');stage.setAttribute('role','group');stage.setAttribute('aria-label','Оранжерея. Коснись горшка, чтобы посадить, полить или собрать урожай.');
     id('viewTitle').textContent='Оранжерея';
     draw(g,t);
     if(selected<0)overview(g,t);else detail(state,t);
     const growing=g.beds.filter(b=>b&&!book.greenReady(b,t));
     if(growing.length&&!document.hidden){
       const delay=Math.max(1,Math.min(60,...growing.map(b=>book.greenDue(b)-t)));
       timer=setTimeout(()=>{if(!busy)sync()},delay*1000)
     }
   }
   const list=panel.querySelector('.glassStrip');if(list)list.scrollLeft=scroll;
   if(message){
     const text=node('small','glassResult',message);text.setAttribute('role','status');panel.append(text)
   }
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!panel.hidden)sync()});
 return {sync,open,back,picture,tap,selected:()=>view==='Glass'&&(selected>=0||!!confirm)}
})();
