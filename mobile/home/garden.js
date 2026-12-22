'use strict';
// Visual sandbox. No game actions, award amounts, timers, inventory writes or RPC.
const Garden=(()=>{
 const crops={basil:'Базилик',berry:'Клубника',mint:'Мята',lemon:'Лимон',onion:'Зелёный лук',
   tomato:'Черри',pine:'Ель',orange:'Мандарин'};
 const stages=['sprout','young','ripe'];
 const label=['Росток','Растёт','Пора собирать'];
 const panel=id('gardenPanel');
 const locked=()=>view==='Glass';
 const open=()=>view==='Kitchen'&&shown;
 const closeUp=()=>open()&&near;
 const savedKey=!host?.economy&&storeKey&&storeKey+'.garden-preview';
 const initial=[{k:'berry',stage:2},{k:'basil',stage:1}];
 let pots=copy(initial),shown=false,near=true,selection=-1,basket=null,lastView='',fromGlass='Kitchen';
 let anchors=[],past=[],future=[],detail=false,renderedClose=false;
 // The outside shots share the same door handle in all landscapes.
 const door=document.createElement('span');
 door.id='glassLock';door.hidden=true;door.setAttribute('aria-hidden','true');
 plane.append(door);
 const status=document.createElement('span');
 status.className='gardenStatus';status.setAttribute('role','status');
 panel.after(status);
 try{
   const data=savedKey&&JSON.parse(localStorage.getItem(savedKey));
   if(Array.isArray(data)&&data.length>=2&&data.length<=4&&
     data.every(o=>o===null||o&&Object.hasOwn(crops,o.k)&&Number.isInteger(o.stage)&&stages[o.stage]))pots=data
 }catch{}
 function save(){
   if(!writable||!savedKey||(host&&account!==host.currentAccount()))return;
   try{localStorage.setItem(savedKey,JSON.stringify(pots))}
   catch{tell('Посадки видны до закрытия окна')}
 }
 function record(){
   past.push(copy(pots));if(past.length>40)past.shift();future=[]
 }
 function history(repeat){
   if(Economy.enabled)return;
   const src=repeat?future:past,dst=repeat?past:future;
   if(!src.length)return;
   dst.push(copy(pots));pots=src.pop();selection=-1;basket=null;
   save();refresh()
 }
 function priceBadge(b){
   if(Economy.enabled)return Economy.badge(b);
   const badge=document.createElement('b');badge.className='coin';
   badge.setAttribute('aria-hidden','true');
   b.append(badge);
   if(!b.disabled){
     const label=b.getAttribute('aria-label')||b.title;
     b.setAttribute('aria-label',label+' · за монеты, примерка');
     b.title=label+' · за монеты'
   }
 }
 function image(k,phase){
   const file='garden/'+time+'/'+(k?k+'-'+phase:'empty')+'.webp';
   return window.POCKET?.rooms[file]||file
 }
 function art(o){return o?image(o.k,stages[o.stage]):image(null)}
 function render(){
   renderedClose=closeUp();
   const sill=id('sill');sill.hidden=view!=='Kitchen';
   if(sill.hidden){
     if(anchors.length){sill.replaceChildren();anchors=[]}
     return
   }
   while(anchors.length>pots.length)anchors.pop().im.parentElement.remove();
   // Actual top plane in all six houses, width 1.983 m, depth 0.414 m.
   // Space on both sides of the tap. The last row is the expanded sill.
   const seats={2:[1.79,2.185],3:[1.79,2.185,3.14],4:[1.79,2.185,2.96,3.30]};
   pots.forEach((o,i)=>{
     const seat=seats[pots.length][i];
     const p=renderedClose?WindowShot.project(seat):Placement.project(camera,[.146,seat],1.0225);
     const width=.510*p.ppm,height=width*(renderedClose?WindowShot.aspect:layer.width/layer.height);
     // Reuse the image so the browser can display the previous growth stage
     // while fetching the next one. Its silhouette belongs to the old photo.
     const prev=anchors[i],im=prev?.im||new Image(),box=im.parentElement||document.createElement('div');
     if(!prev){
       box.className='plot';im.alt='';im.draggable=false;
       box.append(im);sill.append(box)
     }
     if(!prev||prev.x!==p.x||prev.y!==p.y||prev.width!==width||prev.height!==height){
       box.style.left=(p.x-width/2)*100+'%';box.style.top=(p.y-height*.94)*100+'%';
       box.style.width=width*100+'%';box.style.height=height*100+'%';
       anchors[i]={...p,width,height,im}
     }
     const src=art(o);
     if(im.getAttribute('src')!==src){masks.delete(im);im.src=src}
   })
 }
 function loadView(reset,arrival=false){
   if(Economy.enabled)readPots();
   if(reset&&(arrival||view!==lastView)){
     if(locked()&&lastView!=='Glass')fromGlass=lastView||'Kitchen';
     shown=view==='Kitchen';selection=-1;basket=null;near=!!window.POCKET;
     lastView=view;folded=false
   }
   render()
 }
 function button(el,html,title,action){
   const b=document.createElement('button');b.innerHTML=html;b.setAttribute('aria-label',title);b.title=title;
   b.onclick=action;el.append(b);return b
 }
 function thumb(url){return '<img src="'+url+'" alt="" draggable="false">'}
 function heading(text,sub=''){
   const bar=document.createElement('div');bar.className='plantsHead';
   if(selection>=0)button(bar,svg('left'),'Все горшки',overview);
   const name=document.createElement('strong');name.textContent=text;bar.append(name);
   if(sub){const tag=document.createElement('small');tag.textContent=sub;bar.append(tag)}
   panel.append(bar);return bar
 }
 function overview(){
   selection=-1;basket=null;sync();resize();remember()
 }
 function chooseSlot(i,direct=false){
   // A tap on the picture acts in place. Only the lower cards zoom to a pot.
   const gardenOnly=open()&&!active()&&!before&&!pending;
   detail=!direct||(detail&&selection===i);
   if(!direct){near=true;frameMode='cover'}
   else if(!open())near=false;
   selection=i;basket=null;folded=false;
   shown=true;before=false;sel=-1;pending=null;
   if(FinishRoom.open())FinishRoom.show(null);
   else if(gardenOnly){syncTray();sync()}
   else update();
   resize()
 }
 function refresh(){render();syncTray();sync();resize();remember()}
 function feedback(){
   const o=pots[selection],box=anchors[selection].im.parentElement;
   const effect=document.createElement('span');
   // Counter the room transform so water stays legible at either scale.
   effect.style.fontSize=clamp(box.getBoundingClientRect().width*.115,9,16)/zoom+'px';
   if(basket){
     effect.className='pickedCrop';effect.innerHTML=thumb(previewSrc(image(basket,'crop')));
     status.textContent='Урожай собран. '+crops[basket]+'.'
   }else{
     effect.className='waterDrops';effect.innerHTML='<i></i><i></i><i></i>';
     effect.style.top=o.stage===1?'35%':'18%';
     status.textContent='Полив. '+crops[o.k]+'. '+label[o.stage]+'.'
   }
   box.append(effect);
   setTimeout(()=>effect.remove(),950)
 }
 let growthTimer,recentGain=0;
 function readPots(){
   if(!Economy.enabled||!Economy.state())return;
   pots=Economy.state().pots.map(p=>{
     if(!p)return null;
     const crop=Economy.crop(p.id),remaining=Economy.remaining(p);
     crops[crop.k]=crop.name;
     return {...p,k:crop.k,stage:!remaining?2:remaining<=crop.days*43200?1:0}
   })
 }
 function reloadPots(){
   if(!Economy.enabled||!Economy.state())return;
   readPots();
   if(!camera||Tour.visible())return;
   if(locked()){load(false);return}
   if(view!=='Kitchen')return;
   if(selection>=pots.length)selection=-1;
   refresh()
 }
 const phaseText=o=>!Economy.enabled?label[o.stage]:o.kept?'Для красоты':Economy.left(o);
 async function action(verb,value,slot=-1){
   const chosen=selection,old=pots[chosen];
   const beforeStock=verb==='pick'?Economy.state().seeds.slice():null;
   const d=await Economy.act(verb,value,slot);if(!d)return;
   readPots();
   if(!open()||selection!==chosen||Tour.visible())return d;
   basket=null;
   if(verb==='expand'){selection=pots.length-1;detail=true;near=true;frameMode='cover'}
   if(verb==='pick'){basket=old.k;recentGain=d.delta}
   refresh();
   if(verb==='pick'||verb==='water')feedback();
   if(verb==='pick'){
     const seed=d.state.seeds.findIndex((n,i)=>n>beforeStock[i]);
     tell('Урожай · +'+d.delta+' мон.'+(seed<0?'':' · Семя «'+Economy.crop(seed).name+'»'))
   }
   if(verb==='water')tell(pots[chosen].stage===2?'Созрело! Коснись ещё раз для сбора.':'Полито · на сутки быстрее');
   return d
 }
 function tend(k){
   if(selection<0||Economy.busy)return;
   const o=pots[selection];
   if(o){
     if(o.kept){tell('Это растение оставлено для красоты.');return}
     if(!Economy.remaining(o))return action('pick',selection);
     if(o.bonus){tell('Уже полито · осталось '+Economy.left(o));return}
     return action('water',selection)
   }
   const n=Economy.crops.findIndex(t=>t.k===k);if(n<0)return;
   if(Economy.state().seeds[n]!==0)return action('plant',n,selection);
   const crop=Economy.crop(n);
   if(crop.price)return Economy.ask(crop.name,crop.price,()=>action('buy',n),image(k,'ripe'),
     'Одно семя. После покупки коснись семени, чтобы посадить.')
 }
 function grow(k){
   if(Economy.enabled)return tend(k);
   const o=pots[selection];
   if(selection<0||(!o&&!Object.hasOwn(crops,k)))return;
   record();basket=null;
   if(!o)pots[selection]={k,stage:0};
   else if(o.stage<2)o.stage++;
   else{basket=o.k;pots[selection]=null}
   save();refresh();
   if(o)feedback();
   else status.textContent=crops[k]+'. Росток в горшке '+(selection+1)+'.'
 }
 function addPot(){
   if(pots.length>=4)return;
   if(Economy.enabled){
     const n=pots.length;
     return Economy.ask('Горшок № '+(n+1),Economy.expansions[n-2],()=>action('expand',-1,n),image(null),'Новое место на подоконнике.')
   }
   record();selection=pots.push(null)-1;basket=null;detail=true;near=true;frameMode='cover';save();refresh()
 }
 function panelContents(){
   panel.replaceChildren();
   if(selection===-1){
     const bar=document.createElement('div');bar.className='plantsHead';panel.append(bar);
     button(bar,svg(near?'left':'sprout')+(near?'Вся кухня':'К окну'),
       near?'Общий вид кухни':'Подойти к окну',()=>{
         near=!near;frameMode='cover';sync();resize()
       }).id='windowView';
     if(pots.length<4)button(bar,svg('more')+'Горшок'+(Economy.enabled?' · '+Economy.expansions[pots.length-2]:''),'Добавить горшок',addPot).id='addPot';
     const Row=document.createElement('div');Row.className='plotList';panel.append(Row);
     pots.forEach((o,i)=>{
       const name=o?crops[o.k]:'Посадить',status=o?phaseText(o):'Пусто';
       const b=button(Row,thumb(art(o))+'<span>'+name+'<small>'+status+'</small></span>',
         'Горшок '+(i+1)+' · '+name+' · '+status,()=>chooseSlot(i));
       b.dataset.slot=i;b.classList.toggle('ready',o?.stage===2)
     });
     return
   }
   const o=pots[selection];
   if(!o&&!basket){
     heading('Выбери семена','Горшок '+(selection+1));
     const list=document.createElement('div');list.className='strip seeds';panel.append(list);
     if(Economy.enabled){
       const s=Economy.state();
       for(const [n,c] of Economy.crops.entries()){
         const count=s.seeds[n],stock=count<0?'∞':count?'× '+count:c.price?c.price+' мон.':'';
         if(stock){
           const label=c.name+' · '+stock;
           const b=button(list,thumb(previewSrc(image(c.k,'ripe')))+'<span>'+label+'</span>',(count?'Посадить · ':'Купить · ')+label,()=>grow(c.k));
           b.dataset.seed=c.k;b.className='item'
         }
         if(s.owned[n]){
           const b=button(list,thumb(previewSrc(image(c.k,'ripe')))+'<span>Из кладовой · '+c.name+'</span>','Вернуть · '+c.name,()=>action('return',n,selection));
           b.dataset.owned=c.k;b.className='item'
         }
       }
       return
     }
     for(const [k,name] of Object.entries(crops)){
       const b=button(list,thumb(previewSrc(image(k,'ripe')))+'<span>'+name+'</span>','Посадить · '+name,()=>grow(k));
       b.dataset.seed=k;b.className='item'
     }
     return
   }
   const k=basket||o.k;
   heading(basket?'Урожай собран':crops[k],basket?(Economy.enabled?'+'+recentGain+' мон.':crops[k]):'Горшок '+(selection+1));
   const strip=document.createElement('div');strip.className='growth';panel.append(strip);
   if(basket){
     const pic=new Image();pic.src=image(k,'crop');pic.alt='Корзинка · '+crops[k];strip.append(pic);
     button(strip,'Посадить снова','Выбрать новые семена',()=>{basket=null;sync()}).className='primary'
   }else{
     const phase=document.createElement('div');phase.className='phase';
     phase.innerHTML='<small>'+phaseText(o)+'</small>'+stages.map((s,i)=>'<i class="'+(o.stage>=i?'done':'')+'"></i>').join('');
     strip.append(phase);
     if(Economy.enabled&&o.kept){button(strip,'В кладовую','Убрать в кладовую',()=>action('stow',selection)).className='primary';return}
     if(Economy.enabled&&o.stage===2)button(strip,'Оставить','Оставить для красоты без продажи',()=>action('keep',selection)).className='keep';
     const title=o.stage===2?'Собрать'+(Economy.enabled?' +'+Economy.crop(o.id).sale:''):o.bonus?'Полито':'Полить';
     const b=button(strip,title,title,()=>grow());b.id='grow';b.className='primary';b.disabled=!!o.bonus&&o.stage!==2
   }
 }
 function sync(){
   clearTimeout(growthTimer);
   if(renderedClose!==closeUp()){SceneReady.start();render()}
   WindowShot.sync();
   Dressing.near();
   const kitchen=view==='Kitchen',active=open(),closed=locked();
   document.body.classList.toggle('kitchen',kitchen);
   document.body.classList.toggle('greenhouse',closed);
   id('closed').hidden=!closed;id('drawer').hidden=closed;id('tools').hidden=closed;
   id('gardenTab').hidden=!kitchen;
   id('gardenTab').setAttribute('aria-pressed',String(active));
   id('decTab').setAttribute('aria-pressed',String(!active&&!FinishRoom.open()));
   id('count').hidden=active;
   id('compare').hidden=active||closed;
   id('export').hidden=active||closed;
   id('propPanel').hidden=active||FinishRoom.open();panel.hidden=!active;
   id('viewTitle').textContent=({Sofa:'У дивана',Laundry:'Стирка',Closet:'У шкафа',Sink:'У раковины',Facade:'Из сада'})[view]||rooms[view];
   door.hidden=!closed||!!Conservatory.picture();
   if(!door.hidden){
     const title='Замок на двери. Оранжерея закрыта до окончания ремонта.';
     stage.setAttribute('role','button');stage.setAttribute('aria-label',title);
     stage.title=title
   }else if(stage.getAttribute('role')==='button'){
     stage.setAttribute('role','group');stage.removeAttribute('title');
     stage.setAttribute('aria-label','Комната. Проведи вниз, чтобы вернуться. Меняй масштаб двумя пальцами.')
   }
   if(active){
     id('undo').disabled=!past.length;id('redo').disabled=!future.length;
     panelContents();
     if(Economy.enabled){
       const times=pots.filter(o=>o&&!o.kept&&o.stage!==2).map(o=>Economy.remaining(o));
       if(times.length)growthTimer=setTimeout(reloadPots,Math.min(60,...times)*1000+120)
     }
   }
   Conservatory.sync()
 }
 function canTouch(){
   return view==='Kitchen'&&!before&&!pending&&!active()&&!drag&&!id('sheet').open
 }
 // Test the visible silhouette, including leaves at high zoom. A small touch
 // margin also makes tiny pots usable in the wide shot. Never capture gestures.
 const masks=new WeakMap();
 function distanceToPot(a,p){
   const w=a.width*frameW*zoom,h=a.height*frameH*zoom;
   const x=(p.x-a.x)*frameW*zoom,y=(a.y-p.y)*frameH*zoom;
   const pad=clamp(22-w*.2,5,14);
   if(Math.abs(x)>w*.4+pad||y<-.04*h-pad||y>.9*h+pad)return Infinity;
   // The old leaves can still be on screen during an image swap. Consume a
   // repeat tap there instead of opening the landscape menu behind the pot.
   if(!a.im.complete)return w+h+Math.abs(x);
   if(!a.im.naturalWidth)return Infinity;
   const n=80;
   if(!masks.has(a.im)){
     const c=document.createElement('canvas');c.width=c.height=n;
     const ctx=c.getContext('2d');ctx.drawImage(a.im,0,0,n,n);
     try{masks.set(a.im,ctx.getImageData(0,0,n,n).data)}
     catch{masks.set(a.im,null)} // file:// may not permit canvas readback
   }
   const mask=masks.get(a.im);
   if(!mask)return Math.abs(x)<w*.23+pad&&y<h*.6+pad?Math.abs(x):Infinity;
   const u=(x/w+.5)*n-.5,v=(.94-y/h)*n-.5;
   const r=pad*n/w+.75;
   let best=Infinity;
   for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(n-1,v+r);j++){
     for(let i=Math.max(0,Math.ceil(u-r));i<=Math.min(n-1,u+r);i++){
       if(mask[4*(j*n+i)+3]<32)continue;
       const d=(i-u)**2+(j-v)**2;
       if(d<=r*r&&d<best)best=d
     }
   }
   return Math.sqrt(best)*w/n
 }
 function tap(p){
   if(locked()){
     if(Conservatory.tap(p))return true;
     if(p.x<0||p.y<0||p.x>1||p.y>1)return false;
     if(p.x>=.16&&p.x<=.89&&p.y>=.11&&p.y<=.86)checkLock();
     return true
   }
   if(!canTouch())return false;
   let closest=-1,dist=Infinity;
   for(const [i,a] of anchors.entries()){
     const d=distanceToPot(a,p);
     if(d<dist){closest=i;dist=d}
   }
   if(closest<0)return false;
   if(!anchors[closest].im.complete)return true;
   chooseSlot(closest,true);
   if(pots[closest])grow();
   else status.textContent='Горшок '+(closest+1)+'. Выбери семена.';
   return true
 }
 function approach(){
   if(!canTouch()||(open()&&near&&frameMode==='cover'))return false;
   showWindow();return true
 }
 function leave(){
   if(shown){shown=false;frameMode='cover';selection=-1;basket=null}
 }
 function wide(){
   if(!open())return;
   near=false;detail=false;selection=-1;basket=null;sync()
 }
 function checkLock(){
   if(door.hidden||drag||Conservatory.picture())return;
   tell(Economy.state()?.green?.stage===1?'Дверь заперта. Осталось починить оранжерею.':'Дверь заперта. Сначала расчисти вход.');
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
     door.animate([{rotate:'0deg'},{rotate:'-11deg'},{rotate:'8deg'},{rotate:'0deg'}],{duration:300,easing:'ease-out'})
 }
 stage.addEventListener('keydown',e=>{
   if(!door.hidden&&!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();checkLock()}
 });
 function back(){
   if(locked()&&frameMode==='manual'){frameMode='cover';resize();return true}
   if(locked()&&window.POCKET){view=fromGlass;load();return true}
   if(!open())return false;
   if(selection>=0){overview();return true}
   if(frameMode==='manual'){frameMode='cover';resize();return true}
   if(near){near=false;sync();resize();return true}
   if(window.POCKET&&!folded){folded=true;syncTray();return true}
   return false
 }
 function showWindow(){
   shown=true;near=true;selection=-1;basket=null;folded=false;before=false;
   frameMode='cover';FinishRoom.show(null);resize()
 }
 id('gardenTab').onclick=showWindow;
 id('returnKitchen').onclick=()=>Tour.enter('Kitchen');
 return {open,locked,history,loadView,leave,wide,tap,approach,sync,back,priceBadge,reloadPots,closeUp,focus:()=>detail?anchors[selection]:null,
   selected:()=>open()&&selection>=0}
})();
