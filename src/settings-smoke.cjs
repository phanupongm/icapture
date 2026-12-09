const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function run(win,code){return win.webContents.executeJavaScript(code);}
async function until(win,expression){return run(win,`(async()=>{for(let i=0;i<150;i++){if(${expression})return true;await new Promise(r=>setTimeout(r,30));}throw Error('Settings timeout '+${JSON.stringify(expression)}+': '+JSON.stringify({feedback:document.querySelector('#hotkey-feedback').textContent,loading:settingsLoading,busy:settingsBusy,recording:recordingReady,focused:document.hasFocus(),open:settingsDialog.open}));})()`);}
async function focusRecorder(win){await until(win,'!settingsLoading');await run(win,`document.querySelector('#hotkey-input').focus()`);await until(win,'recordingReady');}
async function save(win){await until(win,'!settingsLoading && !settingsBusy && !document.querySelector("#hotkey-apply").disabled');await run(win,`document.querySelector('#hotkey-apply').click()`);await until(win,'!settingsBusy && document.querySelector("#hotkey-apply").disabled');}
async function disable(win){await until(win,'!settingsLoading && !settingsBusy');await run(win,`document.querySelector('#hotkey-off').click()`);await until(win,'!settingsBusy && currentShortcut===null');}
async function close(win){await run(win,`(async()=>{if(settingsDialog.open){const closed=new Promise(r=>settingsDialog.addEventListener('close',r,{once:true}));closeSettings();await closed;}await stopShortcutRecording();})()`);}
async function initial(win,{globalShortcut,openFromTray}){
  console.log('Settings smoke: header, recording and standalone keys');
  await run(win,`document.querySelector('#open-settings').click()`);await until(win,'settingsDialog.open');await focusRecorder(win);
  if(!globalShortcut.isSuspended())throw Error('Capture shortcut was not paused during recording');
  await run(win,`document.querySelector('#hotkey-input').dispatchEvent(new KeyboardEvent('keydown',{code:'F24',key:'F24',ctrlKey:true,altKey:true,shiftKey:true,bubbles:true,cancelable:true}))`);
  if(await run(win,`document.querySelector('#hotkey-input').value`)!=='Ctrl + Alt + Shift + F24')throw Error('Shortcut recorder failed');
  await save(win);
  if(!globalShortcut.isRegistered('Control+Alt+Shift+F24'))throw Error('Shortcut not registered immediately');
  await run(win,`setShortcutDraft('CommandOrControl+Alt+Shift+F24')`);await save(win);
  if(!globalShortcut.isRegistered('Control+Alt+Shift+F24'))throw Error('Reselecting shortcut through an alias released its registration');
  await run(win,`(()=>{document.querySelectorAll('.modifier-options input').forEach(i=>i.checked=false);const key=document.querySelector('#hotkey-key');key.value='F24';key.dispatchEvent(new Event('change'));})()`);
  await save(win);
  if(!globalShortcut.isRegistered('F24')||globalShortcut.isRegistered('Control+Alt+Shift+F24'))throw Error('Standalone F24 did not replace old shortcut');
  await close(win);
  if(globalShortcut.isSuspended())throw Error('Shortcut remained paused after closing settings');
  openFromTray();await until(win,'settingsDialog.open');await focusRecorder(win);
  if(!globalShortcut.isSuspended())throw Error('Current shortcut was not suspended for rebinding');
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'F24'});
  win.webContents.sendInputEvent({type:'keyUp',keyCode:'F24'});
  await until(win,`draftShortcut==='F24' && settingsDialog.open`);
  if(!win.isVisible())throw Error('Current shortcut captured the screen during rebinding');
  await run(win,`document.querySelector('#hotkey-input').dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true,cancelable:true}))`);
  await until(win,`settingsDialog.open && document.querySelector('#hotkey-input').value==='F24' && !recordingReady`);
  await disable(win);await close(win);
  if(globalShortcut.isRegistered('F24')||globalShortcut.isSuspended())throw Error('Disable/close did not restore registration state');
}
async function editor(win,{globalShortcut,openFromTray}){
  console.log('Settings smoke: Tray and editor state preservation');
  const snapshot=()=>run(win,`JSON.stringify({items:editorDocument.items,view:editorView,base:editorBase.src,id:editorId,selected:selectedId})`);
  const before=await snapshot();
  openFromTray();await until(win,'settingsDialog.open');await focusRecorder(win);
  const copyPrevented=await run(win,`(()=>{const e=new KeyboardEvent('keydown',{code:'KeyC',key:'c',ctrlKey:true,bubbles:true,cancelable:true});document.querySelector('#hotkey-input').dispatchEvent(e);return e.defaultPrevented;})()`);
  if(!copyPrevented||!win.isVisible()||!await run(win,'settingsDialog.open'))throw Error('Recording Ctrl+C hid the editor');
  await run(win,`(()=>{document.querySelector('#settings-close').focus();document.querySelector('#settings-close').dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));document.querySelector('#settings-close').dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true,cancelable:true}));})()`);
  if(await run(win,'spaceHeld'))throw Error('Space in settings activated image panning');
  if(before!==await snapshot())throw Error('Opening settings or Delete modified editor content');
  await run(win,`document.querySelector('[data-shortcut="PrintScreen"]').click()`);
  if(await run(win,'draftShortcut')!=='PrintScreen')throw Error('Print Screen preset failed');
  await run(win,`(()=>{document.querySelectorAll('.modifier-options input').forEach(i=>i.checked=false);const key=document.querySelector('#hotkey-key');key.value='F24';key.dispatchEvent(new Event('change'));})()`);
  await save(win);await close(win);
  if(!globalShortcut.isRegistered('F24'))throw Error('Changing shortcut from editor failed');
  if(before!==await snapshot())throw Error('Saving shortcut reset editor state');
  await run(win,`document.querySelector('#open-settings').click()`);await until(win,'settingsDialog.open');await disable(win);await close(win);
  if(before!==await snapshot())throw Error('Disabling shortcut reset editor state');
}
module.exports={initial,editor};
