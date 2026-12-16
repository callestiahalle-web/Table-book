// Only explicitly selected package data crosses the boundary into the shared catalog.
(()=>{
'use strict';
const el=id=>document.getElementById(id);
const dialog=el('barcodeCatalog'),body=el('catalogBody'),toast=el('scanNotice');
const columns='barcode,title,unit,pack,kcal,protein,fat,carbs';
const macros=['kcal','protein','fat','carbs'];
let timer,generation=0;
function notice(message){
  clearTimeout(timer);
  const target=document.querySelector('.plan-recipe[open] form')||document.body;
  target.append(toast);
  toast.textContent=message;
  toast.hidden=false;
  timer=setTimeout(()=>{toast.hidden=true;},5000);
}
function reset(){
  generation++;dialog.close();body.replaceChildren();
  el('shareProduct').checked=false;
  el('shareBox').hidden=el('shareNote').hidden=toast.hidden=true;
}
function packageRow(p){
  if(!p.productOnly||!p.labelProduct||!p.title?.trim()||!window.productScan.valid(p.barcode||''))return;
  const pack=window.productScan.packSize(p);
  if(!(pack>0&&pack<=1000000)||p.title.length>160)return;
  const row={barcode:p.barcode,title:p.title.trim(),unit:p.labelUnit==='ml'?'ml':'g',pack};
  for(const key of macros){
    const value=p.nutrition100?.[key];
    if(!Number.isFinite(value)||value<0||value>(key==='kcal'?1000:100))return;
    row[key]=value;
  }
  return row;
}
async function lookup(code){
  if(!navigator.onLine||!window.productScan.valid(code))return null;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),1800);
  try{
    const {data,error}=await cloud.from('barcode_products').select(columns).eq('state','approved')
      .eq('barcode',code).abortSignal(controller.signal).maybeSingle();
    return error?null:data;
  }catch{return null;}
  finally{clearTimeout(timeout);}
}
async function send(row){
  if(!cloudUser||!row)return 'failed';
  try{
    const {error}=await cloud.from('barcode_products').insert(row);
    return !error?'sent':(error.code||error.details?.code)==='23505'?'duplicate':'failed';
  }catch{return 'failed';}
}
async function submit(p){
  const current=generation;
  const status=await send(packageRow(p));
  if(generation!==current)return;
  notice({
    sent:'Сохранено в «Моих продуктах» и отправлено на проверку.',
    duplicate:'Сохранено у вас. Такая упаковка уже есть в справочнике или на проверке.',
    failed:'Сохранено у вас. Отправка не удалась. Повторите из «Моих продуктов».'
  }[status]);
}
function append(parent,tag,text){
  const node=document.createElement(tag);
  node.textContent=text;parent.append(node);return node;
}
function button(parent,text,action){
  const b=append(parent,'button',text);
  b.className='btn ghost';b.type='button';b.onclick=action;return b;
}
function describe(parent,row){
  const unit=row.unit==='ml'?'мл':'г';
  append(parent,'strong',row.title);
  append(parent,'small',row.barcode+' · '+row.pack+' '+unit);
  append(parent,'small','На 100 '+unit+' · '+row.kcal+' ккал · Б '+row.protein+' · Ж '+row.fat+' · У '+row.carbs);
}
function proposals(){
  const rows=myRecipes.map(packageRow).filter(Boolean);
  append(body,'h3','Из моих продуктов');
  if(!rows.length){
    append(body,'p','Для отправки нужен штрихкод, фасовка и все четыре значения КБЖУ.');
    return;
  }
  append(body,'p','Сверьте с упаковкой и отметьте продукты. После проверки всем будут видны только указанные ниже данные.');
  const selected=new Set();
  const checks=rows.map(row=>{
    const label=append(body,'label','');
    const box=append(label,'input','');box.type='checkbox';
    describe(append(label,'div',''),row);
    box.onchange=()=>{
      if(box.checked)selected.add(row);else selected.delete(row);
      sendButton.disabled=!selected.size;
      sendButton.textContent='На проверку · '+selected.size;
    };
    return box;
  });
  const result=append(body,'p','');result.role='status';
  const sendButton=button(body,'На проверку · 0',async()=>{
    const ticket=generation;
    checks.forEach(c=>c.disabled=true);sendButton.disabled=true;
    const counts={sent:0,duplicate:0,failed:0};
    for(const row of [...selected]){
      if(ticket!==generation||!dialog.open)return;
      const status=await send(row);
      if(ticket!==generation)return;
      counts[status]++;
      if(status!=='failed'){
        const box=checks[rows.indexOf(row)];
        box.checked=false;box.dataset.done='1';selected.delete(row);
      }
    }
    result.textContent='Отправлено — '+counts.sent+'. Уже есть — '+counts.duplicate+'. Ошибок — '+counts.failed+'.';
    checks.forEach(c=>c.disabled=!!c.dataset.done);
    sendButton.disabled=!selected.size;
    sendButton.textContent=selected.size?'Повторить · '+selected.size:'На проверку · 0';
  });
  sendButton.disabled=true;
}
async function moderation(parent,ticket){
  const {data,error}=await cloud.from('barcode_reviewers').select('user_id').limit(1);
  if(ticket!==generation)return;
  if(error)throw error;
  if(!data?.length)return;
  const {data:queue,error:err}=await cloud.from('barcode_products').select('id,'+columns)
    .eq('state','pending').order('created_at').limit(30);
  if(ticket!==generation)return;
  if(err)throw err;
  append(parent,'h3','На проверке');
  if(!queue.length){append(parent,'p','Новых предложений пока нет.');return;}
  const {data:published,error:readError}=await cloud.from('barcode_products').select('id,'+columns)
    .eq('state','approved').in('barcode',queue.map(r=>r.barcode));
  if(ticket!==generation)return;
  if(readError)throw readError;
  for(const row of queue){
    const card=append(parent,'article','');
    const old=published.find(r=>r.barcode===row.barcode);
    if(old){append(card,'b','Сейчас в справочнике');describe(card,old);append(card,'b','Предложенная версия');}
    describe(card,row);
    const actions=append(card,'div','');
    const status=append(card,'small','');
    async function review(accept){
      actions.inert=true;
      try{
        const {error}=await cloud.rpc('review_barcode',{proposal:row.id,current_version:old?.id||null,accept_product:accept});
        if(ticket!==generation)return;
        if(error)throw error;
        parent.replaceChildren();
        await moderation(parent,ticket);
      }catch{
        if(ticket!==generation)return;
        status.textContent='Проверьте соединение и обновите очередь.';
        button(parent,'Обновить',open);
      }
    }
    button(actions,old?'Заменить':'Одобрить',()=>review(true));
    button(actions,'Отклонить',()=>review(false));
  }
}
async function open(){
  const ticket=++generation;
  body.replaceChildren();
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  if(!cloudUser){append(body,'p','Войдите в аккаунт, чтобы предлагать продукты.');return;}
  const inbox=append(body,'section','');
  proposals();
  try{await moderation(inbox,ticket);}
  catch{if(ticket===generation)append(inbox,'p','Не удалось загрузить очередь. Проверьте подключение.');}
}
dialog.querySelector('header button').onclick=()=>dialog.close();
dialog.onclose=()=>{generation++;body.replaceChildren();};
el('openCatalog').onclick=open;
window.productCatalog={lookup,submit,notice,reset};
})();
