// The book owns the session. A room only receives an account-scoped view
// and discrete actions. Prices, time, inventory and rewards belong to the RPC.
(() => {
  'use strict';
  const script=document.currentScript;
  if(script?.dataset.enabled!=='true'||window.tableBookHomeHost)return;
  const entry=new URL('home/index.html?v=home4',script.src).href;
  const file=new URL('home/catalog.json?v=home3',script.src);
  const methods=new Set(['read','buy','expand','plant','water','pick','stow','return','keep',
    'green_clear','green_repair','green_plant','green_water','green_pick','shop','souvenir','achievement','game']);
  let active=null,bookPromise,unavailable=false;
  const currentAccount=()=>active?.valid()?active.uid:null;
  function reset(){active=null}
  function back(){return window.tableBookKitchen?.back()??false}
  function loadBook(){
    return bookPromise??=fetch(file).then(r=>{
      if(!r.ok)throw Error('kitchen_catalog');
      return r.json()
    }).then(data=>{
      if(!data.days?.length||!data.recipes?.length||!data.catalog||data.world?.length!==7)throw Error('kitchen_catalog');
      return data
    }).catch(e=>{bookPromise=null;throw e})
  }
  function achievements(s){
    const badges=(name,rows)=>[name,rows.map(([id,title,desc,n,total,coins])=>({
      id,name:title,desc,n:Math.min(n,total),total,coins,earned:n>=total,
      paid:id<9?!!(s.achievementClaims&(1<<id)):!!(s.house.rewards&(1<<(id-9)))
    }))];
    const won=i=>Number(s.gameDays[i]>=0);
    return [
      badges('Подоконник',[
        [9,'Первые ростки','Посади семя на подоконнике.',s.house.planted,1,2],
        [10,'Первый урожай','Собери урожай на кухне.',s.house.harvested,1,2],
        [11,'Домашний сад','Собери урожай на кухне пять раз.',s.house.harvested,5,5]
      ]),
      badges('Блюда',[
        [0,'Первый выпуск','Приготовь блюдо из газеты и забери семя.',s.dailyCount||0,1,2],
        [1,'Четыре находки','Получи из газеты четыре разных семени.',[1,2,4,8].filter(n=>s.dailyKinds&n).length,4,10],
        [2,'Семь обедов','Получи семя дня в семи разных выпусках газеты.',s.dailyCount||0,7,10]
      ]),
      badges('Сад',[
        [3,'Снова в цвету','Расчисти и отремонтируй оранжерею.',s.green.stage,2,2],
        [4,'Первая корзинка','Собери первый урожай в оранжерее.',s.green.harvests,1,2],
        [5,'Садовница','Собери урожай в оранжерее восемь раз.',s.green.harvests,8,5]
      ]),
      badges('Игры',[
        [6,'Три в линию','Победи в крестиках-ноликах.',won(0),1,2],
        [7,'Фруктовый сад','Выиграй партию в «Три в ряд».',won(1),1,5],
        [8,'Знаток слов','Разгадай сканворд в гостиной.',won(2),1,10]
      ])
    ]
  }
  function souvenirs(book,state){
    const done=new Set(state.house.cooked),counts=new Map();
    for(const r of book.recipes)if(done.has(r.id))counts.set(r.country,(counts.get(r.country)||0)+1);
    return book.world.map(g=>{
      const n=counts.get(g.country)||0;
      return {...g,n,earned:n>=g.goal,paid:state.house.owned.includes('decor-'+g.key)}
    })
  }
  const stamp=uid=>'tablebook:home:v1:'+uid;
  function validState(d){
    return d?.state?.house&&Array.isArray(d.state.house.owned)&&Array.isArray(d.state.house.cooked)&&
      Array.isArray(d.state.green?.beds)&&Number.isSafeInteger(d.revision)&&Number.isSafeInteger(d.now)
  }
  function snapshot(uid){
    try{const saved=JSON.parse(localStorage.getItem(stamp(uid)));return validState(saved)?saved:null}
    catch{return null}
  }
  async function rpc(uid,action='read',item=-1,slot=-1,rev=-1){
    if(!uid||cloudUser?.id!==uid)throw Error('kitchen_account');
    let response;
    try{
      response=await cloud.rpc('home_action',{p_account:uid,p_action:action,p_item:String(item),p_slot:slot,p_revision:rev})
    }catch(error){response={error}}
    if(cloudUser?.id!==uid)throw Error('kitchen_account');
    const {data,error,status}=response||{};
    const code=error?.code||error?.details?.code;
    // Only the initial read may negotiate a previous server. A write is
    // never replayed against the legacy endpoint, even if its response is lost.
    if(action==='read'&&(code==='PGRST202'||(!error&&data===null))){
      unavailable=true;return null
    }
    const cached=snapshot(uid);
    if(error){
      if(status===0||error.status===0||(!code&&/failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(error.message))){
        if(action==='read'&&cached)return {...cached,offline:true};
        throw Error('kitchen_offline')
      }
      throw Error(/^kitchen_/.test(error.message)?error.message:'kitchen_rpc')
    }
    if(!validState(data))throw Error('kitchen_rpc');
    if(!cached||cached.revision<=data.revision){
      try{localStorage.setItem(stamp(uid),JSON.stringify(data))}catch{/* The server already committed. */}
    }
    return data
  }
  async function begin(uid,valid){
    if(unavailable)return false;
    const owner={uid,valid};
    active=owner;
    const check=()=>active===owner&&valid()&&cloudUser?.id===uid;
    // Fetch public prices in parallel with the signed-in read. Old servers
    // can still fall back to Kitchen even if this catalogue is unavailable.
    const catalogue=loadBook().catch(()=>null);
    const d=await rpc(uid);
    if(!check())throw Error('kitchen_account');
    if(!d){reset();return false}
    const book=await catalogue;
    if(!check())throw Error('kitchen_account');
    if(!book)throw Error('kitchen_catalog');
    let initial=d,clock=d.now,tick=performance.now();
    const now=()=>clock+Math.floor((performance.now()-tick)/1000);
    const today=()=>Math.floor(now()/86400);
    const greenDue=b=>b.start+(book.green[b.id].days-(b.watered?1:0))*86400;
    owner.economy=Object.freeze({
      achievements,souvenirs:s=>souvenirs(book,s),world:book.world,
      crops:book.crops,expansions:book.expansions,catalog:book.catalog,dishes:()=>book.recipes,
      greenCrops:book.green,greenDue,greenReady:(b,t=now())=>!!b&&t>=greenDue(b),now,today,
      issue(){
        const day=today(),seed=book.rotation[day%book.rotation.length];
        return {day,seed,seedName:book.green[3+seed].name,rows:book.days[day%book.days.length].map(i=>book.recipes[i])}
      },
      openTask(id){
        if(!check()||!book.recipes.some(r=>r.id===id))return false;
        window.tableBookKitchen.close();return openRecipe(id,'base')
      },
      async request(action='read',item=-1,slot=-1,rev=-1){
        if(!check()||!methods.has(action))throw Error('kitchen_account');
        if(initial&&action==='read'){const value=initial;initial=null;return value}
        const result=await rpc(uid,action,item,slot,rev);
        if(!check()||!result)throw Error('kitchen_account');
        if(!result.offline){clock=result.now;tick=performance.now()}
        return result
      }
    });
    return true
  }
  function eligible(id){return !unavailable&&!!id&&window.TABLE_BOOK_RECIPES.some(r=>r.id===id)}
  async function cook(uid,id,valid){
    if(!eligible(id))return null;
    const d=await rpc(uid);
    if(!valid())throw Error('kitchen_account');
    if(!d)return null;
    if(d.offline)throw Error('kitchen_offline');
    const book=await loadBook(),dish=book.recipes.find(r=>r.id===id);
    if(!valid()||!dish)throw Error('kitchen_invalid');
    const result=await rpc(uid,'cook',id,d.day??Math.floor(d.now/86400),-1);
    const gift=souvenirs(book,result.state).find(g=>g.country===dish.country);
    const seeds=result.prizes?.length?'Семена · '+result.prizes.join(' и ')+'. ':'';
    return {...result,notice:seeds+(gift.paid?'В коллекции · '+gift.name:gift.earned?'В «Моём доме» ждёт «'+gift.name+'»':
      gift.country+' · '+gift.n+' из '+gift.goal+' до награды «'+gift.name+'»')}
  }
  window.tableBookHomeHost=Object.freeze({
    entry,begin,currentAccount,reset,back,cook,eligible,
    closeBook(){if(currentAccount())window.tableBookKitchen?.close()},
    get available(){return !unavailable},
    get economy(){return currentAccount()?active.economy:null}
  });
})();
