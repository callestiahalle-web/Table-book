// Consent is scoped to the current page and account. A manual lookup never
// authorizes opening the camera or starting ML Kit.
(()=>{
'use strict';
const el=id=>document.getElementById(id);
const policy=el('privacyPolicy'),notice=el('scanDisclosure'),reset=el('resetScanConsent');
const account=()=>cloudUser?.id||null;
let permission=null,pending=null;
function openPolicy(){
  if(policy.open)return;
  reset.hidden=!permission||permission.owner!==account();
  el('privacyFeedback').textContent='';
  el('privacyErase').hidden=!window.tableBookAccountDeletion?.open||el('quickScan')?.open||notice.open;
  policy.showModal();
  policy.scrollTop=0;
}
function beforeScan(source,proceed){
  if(pending||policy.open)return;
  const owner=account();
  const camera=source!=='search',mlKit=source==='native';
  if(permission?.owner===owner&&(!camera||permission.camera)&&(!mlKit||permission.mlKit))return proceed();
  pending={owner,camera,mlKit,proceed};
  el('scanCameraNotice').hidden=!camera;
  el('scanMlNotice').hidden=!mlKit;
  notice.setAttribute('aria-describedby',[
    camera?'scanCameraNotice':'',mlKit?'scanMlNotice':'','scanData','scanDuration'
  ].filter(Boolean).join(' '));
  notice.showModal();
  notice.scrollTop=0;
}
function decline(){
  pending=null;
  notice.close();
}
function back(){
  if(policy.open){policy.close();return true;}
  if(notice.open){decline();return true;}
  return false;
}
el('allowScan').addEventListener('click',()=>{
  const request=pending;
  decline();
  if(!request||request.owner!==account()||el('labelForm').hidden)return;
  permission={owner:request.owner,camera:request.camera,mlKit:request.mlKit};
  request.proceed();
});
el('declineScan').addEventListener('click',decline);
notice.addEventListener('cancel',()=>{pending=null;});
notice.addEventListener('close',()=>{if(!notice.open)pending=null;});
function resetConsent(){
  permission=null;
  if(notice.open)decline();
  window.productScan?.pause();
  reset.hidden=true;
}
reset.addEventListener('click',()=>{
  resetConsent();
  el('privacyFeedback').textContent='Согласие отозвано. В следующий раз приложение спросит снова.';
});
el('privacyErase').addEventListener('click',()=>{
  policy.close();
  window.tableBookAccountDeletion?.open();
});
el('closePrivacy').addEventListener('click',()=>policy.close());
for(const dialog of [policy,notice]){
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
  dialog.addEventListener('click',event=>event.stopPropagation());
}
const link=document.createElement('button');
link.type='button';
link.className='privacy-link';
link.textContent='Политика конфиденциальности';
link.dataset.showPrivacy='';
el('topAuthPanel').append(link);
for(const button of document.querySelectorAll('[data-show-privacy]'))button.addEventListener('click',openPolicy);
window.tableBookPrivacy={beforeScan,back,open:openPolicy,reset:resetConsent};
document.addEventListener('DOMContentLoaded',()=>{if(location.hash==='#privacy')openPolicy();},{once:true});
window.addEventListener('hashchange',()=>{if(location.hash==='#privacy')openPolicy();});
})();
