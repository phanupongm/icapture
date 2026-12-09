const fs=require('node:fs/promises');
const path=require('node:path');
module.exports=async function(win,openFromTray){
  const run=code=>win.webContents.executeJavaScript(code);
  const snapshot=()=>run('JSON.stringify({items:editorDocument.items,base:editorBase.src,id:editorId})');
  const before=await snapshot();
  openFromTray();
  await run(`(async()=>{for(let i=0;i<150;i++){if(settingsDialog.open&&!document.querySelector('#update-panel').hidden&&updateState?.status==='available')return;await new Promise(r=>setTimeout(r,30));}throw Error('Update Tray UI failed');})()`);
  const result=await run(`(async()=>{
    if(document.querySelector('#update-banner').hidden)throw Error('Update banner missing');
    if(!await window.icapture.openUpdate('release'))throw Error('Release action failed');
    if(await window.icapture.openUpdate('https://evil.example'))throw Error('Arbitrary URL accepted');
    const checkbox=document.querySelector('#auto-update-check');checkbox.click();
    for(let i=0;i<100&&updatePreferenceBusy;i++)await new Promise(r=>setTimeout(r,20));
    if((await window.icapture.getUpdateState()).autoCheckUpdates)throw Error('Opt out failed');
    checkbox.click();for(let i=0;i<100&&updatePreferenceBusy;i++)await new Promise(r=>setTimeout(r,20));
    if(!(await window.icapture.getUpdateState()).autoCheckUpdates)throw Error('Opt in failed');
    return true;
  })()`);
  if(!result||before!==await snapshot())throw Error('Update preferences changed editor image');
  if(process.argv.includes('--preview-ui')){
    await fs.mkdir(path.join(__dirname,'..','.test-artifacts'),{recursive:true});
    await fs.writeFile(path.join(__dirname,'..','.test-artifacts','updates.png'),(await win.webContents.capturePage()).toPNG());
  }
  await run(`(async()=>{const closed=new Promise(r=>settingsDialog.addEventListener('close',r,{once:true}));closeSettings();await closed;})()`);
  console.log('Updates smoke: Tray entry, banner, opt out/in, safe release action, editor preserved');
};
