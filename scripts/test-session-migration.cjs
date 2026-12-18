// Run the actual REST client with in-memory stores and synthetic tokens only.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/app.js','utf8');
const code = source.slice(source.indexOf('function createRestCloudClient()'), source.indexOf('\n',source.indexOf('function safeJson(')));
const key='tableBookSupabaseSession';
const before={user:{id:'local-test'},access_token:'synthetic',refresh_token:'fixture',expires_at:1};
function fixture({legacy=JSON.stringify(before),stored,writeFail=false,badRead=false,clearFail=false,native=true,fetch}={}){
  const items = new Map([[key,legacy],['personal','preserve']]);
  let writes=0, reads=0;
  const vault={
    async read(){reads++;return {value:badRead && reads===2 ? 'failed-readback' : stored}},
    async write(data){if(writeFail)throw Error('locked');writes++;stored=data.value},
    async clear(){if(clearFail)throw Error('locked');stored=undefined}
  };
  const ctx=vm.createContext({
    localStorage:{getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)},
    CLOUD_SESSION_KEY:key, secureAndroidSession:native,
    SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'test',
    window:{Capacitor:{Plugins:{SessionVault:vault}},addEventListener(){}},
    authUrlParams:()=>({hash:new URLSearchParams(),query:new URLSearchParams()}),
    queueMicrotask, URLSearchParams, fetch:fetch??(async()=>{throw TypeError('offline')})
  });
  const auth=vm.runInContext(code+'\ncreateRestCloudClient().auth',ctx);
  return {auth,items,get stored(){return stored},get writes(){return writes}};
}
test('offline migration verifies the native copy, then removes only the legacy token',async()=>{
  const f=fixture();
  const result=await f.auth.getSession();
  assert.equal(result.error,null);
  assert.equal(result.data.session.user.id,'local-test');
  assert.equal(f.items.has(key),false);
  assert.equal(f.items.get('personal'),'preserve');
  assert.deepEqual(JSON.parse(f.stored),before);
  await f.auth.getSession();
  assert.equal(f.writes,1);
  assert.equal((await f.auth.signOut({})).error,null);
  assert.equal(f.stored,undefined);
  assert.equal(f.items.has(key),false);
});
test('failed or unverified migration keeps the source and never reports success',async()=>{
  for (const opts of [{writeFail:true},{badRead:true}]) {
    const f=fixture(opts);
    assert.ok((await f.auth.getSession()).error);
    assert.deepEqual(JSON.parse(f.items.get(key)),before);
  }
});
test('verified native data wins over stale browser data, failed logout is visible',async()=>{
  const f=fixture({stored:JSON.stringify({...before,user:{id:'current'}}),clearFail:true});
  assert.equal((await f.auth.getSession()).data.session.user.id,'current');
  assert.equal(f.writes,0);
  assert.equal(f.items.has(key),false);
  assert.ok((await f.auth.signOut({})).error);
});
test('parallel authentication requests rotate the refresh token once',async()=>{
  let requests=0;
  const f=fixture({fetch:async()=>{
    requests++;
    await new Promise(resolve=>setTimeout(resolve,10));
    return {ok:true,text:async()=>JSON.stringify({...before,refresh_token:'updated',expires_in:3600,expires_at:null})};
  }});
  await Promise.all([f.auth.getSession(),f.auth.getSession(),f.auth.getSession()]);
  assert.equal(requests,1);
  assert.equal(JSON.parse(f.stored).refresh_token,'updated');
});
test('website remains independent from the Android vault',async()=>{
  const f=fixture({native:false});
  assert.equal((await f.auth.getSession()).data.session.user.id,'local-test');
  assert.deepEqual(JSON.parse(f.items.get(key)),before);
  assert.equal(f.writes,0);
});
