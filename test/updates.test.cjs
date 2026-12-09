const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {isNewerVersion,releaseInfo,createUpdateController,CHECK_INTERVAL,REPOSITORY}=require('../src/updates.cjs');
const {createSettingsStore}=require('../src/settings-store.cjs');
function release(version='1.0.10') {
  const tag=`v${version}`;
  return {tag_name:tag,assets:[`iCapture-Setup-${version}-Windows-x64.exe`,`iCapture-${version}-macOS-arm64.dmg`,`iCapture-${version}-macOS-x64.dmg`].map(name=>({name,state:'uploaded',size:5000000,browser_download_url:`${REPOSITORY}/releases/download/${tag}/${name}`}))};
}
test('compares numeric stable versions without downgrading or treating invalid tags as updates',()=>{
  assert.equal(isNewerVersion('v1.0.10','1.0.9'),true);
  for(const value of ['1.0.9','1.0.8','v1.0.11-beta','01.0.10','1.0','bogus'])assert.equal(isNewerVersion(value,'1.0.9'),false);
});
test('selects installers by OS and architecture and never trusts arbitrary release or asset URLs',()=>{
  const data=release();
  for(const [os,arch,suffix] of [['win32','x64','Windows-x64.exe'],['darwin','arm64','macOS-arm64.dmg'],['darwin','x64','macOS-x64.dmg']])assert.ok(releaseInfo(data,'1.0.9',os,arch).downloadUrl.endsWith(suffix));
  data.html_url='https://evil.example';data.assets[0].browser_download_url='https://evil.example/app.exe';
  assert.equal(releaseInfo(data,'1.0.9','win32','x64').downloadUrl,null);
  assert.ok(releaseInfo(data,'1.0.9','win32','x64').releaseUrl.startsWith(REPOSITORY));
  assert.equal(releaseInfo({...data,draft:true},'1.0.9','win32','x64'),null);
  assert.equal(releaseInfo({...data,prerelease:true},'1.0.9','win32','x64'),null);
});
test('automatic checks respect opt out, manual checks deduplicate and cache, notifications fire once',async()=>{
  let calls=0,notices=0,now=0;
  const controller=createUpdateController({currentVersion:'1.0.9',platform:'win32',arch:'x64',autoCheckUpdates:false,clock:()=>now,fetcher:async()=>{calls++;return new Response(JSON.stringify(release()));},onAvailable:()=>notices++});
  await controller.check();assert.equal(calls,0);
  await Promise.all([controller.check({manual:true}),controller.check({manual:true})]);assert.equal(calls,1);assert.equal(notices,0);
  assert.equal(controller.getState().status,'available');
  await controller.check({manual:true});assert.equal(calls,1);
  await controller.setAutoCheck(true);now+=CHECK_INTERVAL;await controller.check();assert.equal(calls,2);assert.equal(notices,1);
  now+=CHECK_INTERVAL;await controller.check();assert.equal(notices,1);
});
test('network/rate/invalid responses are recoverable and known updates survive errors and preference changes',async()=>{
  let now=0,mode='ok',rejectFetch;
  const controller=createUpdateController({currentVersion:'1.0.9',platform:'win32',arch:'x64',clock:()=>now,fetcher:async()=>{
    if(mode==='blocked')return new Promise((_,reject)=>{rejectFetch=reject;});
    return mode==='rate'?new Response('',{status:429}):mode==='invalid'?new Response('{'):new Response(JSON.stringify(release()));
  }});
  mode='rate';assert.equal((await controller.check()).status,'error');assert.match(controller.getState().error,/GitHub/);
  now+=11000;mode='invalid';await controller.check();assert.match(controller.getState().error,/ข้อมูล/);
  now+=11000;mode='ok';await controller.check();assert.equal(controller.getState().status,'available');
  now+=CHECK_INTERVAL;mode='blocked';const request=controller.check();await controller.setAutoCheck(false);rejectFetch(Error('offline'));await request;
  assert.equal(controller.getState().status,'available');assert.equal(controller.getState().autoCheckUpdates,false);assert.match(controller.getState().error,/offline/);
});
test('failed preference persistence leaves current state unchanged',async()=>{
  const controller=createUpdateController({currentVersion:'1.0.9',persist:async()=>{throw Error('disk full');}});
  await assert.rejects(controller.setAutoCheck(false),/disk full/);assert.equal(controller.getState().autoCheckUpdates,true);
});
test('concurrent preference changes preserve shortcuts, update opt out and existing settings',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'icapture-settings-'));
  try {
    const store=createSettingsStore(path.join(dir,'settings.json'));
    await store.update({shortcut:'F8',custom:'keep'});
    await Promise.all([store.update({autoCheckUpdates:false}),store.update({shortcut:'Control+Alt+F9'})]);
    assert.deepEqual(await store.read(),{shortcut:'Control+Alt+F9',custom:'keep',autoCheckUpdates:false});
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});
