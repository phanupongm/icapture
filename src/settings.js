const settingsEl=selector=>document.querySelector(selector);
const settingsDialog=settingsEl('#settings-dialog');
let platform='win32',currentShortcut=null,draftShortcut=null;
let recordingReady=false,settingsBusy=false,settingsOpener=null,settingsGeneration=0;
let recordingPending=false,recordingGeneration=0;
let settingsLoading=false;
function shortcutFeedback(message,error=false) {
  settingsEl('#hotkey-feedback').textContent=message;
  settingsEl('#hotkey-feedback').classList.toggle('error',error);
}
function syncShortcutBuilder(value) {
  const parts=(value||'S').split('+'),key=parts.pop();
  const mods=parts.map(p=>p==='CommandOrControl'?(platform==='darwin'?'Command':'Control'):p==='Super'&&platform==='darwin'?'Command':p);
  for(const input of settingsDialog.querySelectorAll('.modifier-options input'))input.checked=mods.includes(input.value);
  settingsEl('#hotkey-key').value=key;
}
function showShortcut(info) {
  platform=info.platform;
  settingsEl('#mod-meta').value=platform==='darwin'?'Command':'Super';
  settingsEl('#meta-label').textContent=platform==='darwin'?'⌘':'Win';
  settingsEl('#alt-label').textContent=platform==='darwin'?'Option':'Alt';
  currentShortcut=draftShortcut=info.shortcut;
  settingsEl('#shortcut').textContent=info.shortcutLabel;
  settingsEl('#hotkey-input').value=info.shortcut?info.shortcutLabel:'';
  settingsEl('#hotkey-apply').disabled=true;
  settingsEl('#hotkey-off').disabled=!info.shortcut;
  syncShortcutBuilder(info.shortcut);
  shortcutFeedback(!info.shortcut?'ปิดปุ่มลัดแล้ว ใช้ปุ่มจับภาพหรือเมนู Tray ได้':info.shortcutReady?'พร้อมใช้งาน • จำค่านี้ไว้เมื่อเปิดแอปครั้งถัดไป':'ปุ่มลัดนี้ไม่พร้อมใช้งาน กรุณาเลือกชุดอื่น',Boolean(info.shortcut&&!info.shortcutReady));
}
function setShortcutDraft(value) {
  try {
    draftShortcut=ShortcutConfig.normalizeShortcut(value,platform);
    settingsEl('#hotkey-input').value=ShortcutConfig.shortcutLabel(draftShortcut,platform);
    settingsEl('#hotkey-apply').disabled=settingsBusy;
    syncShortcutBuilder(draftShortcut);
    shortcutFeedback('กด “ใช้ปุ่มลัดนี้” เพื่อบันทึกและใช้ทันที');
  } catch(error) {
    draftShortcut=null;settingsEl('#hotkey-apply').disabled=true;shortcutFeedback(error.message,true);
  }
}
for(const [name,keys] of ShortcutConfig.keyGroups) {
  const group=document.createElement('optgroup');group.label=name;
  for(const key of keys){const option=document.createElement('option');option.value=key;option.textContent=ShortcutConfig.shortcutLabel(key,'win32');group.append(option);}
  settingsEl('#hotkey-key').append(group);
}
function readShortcutBuilder() {
  const mods=[...settingsDialog.querySelectorAll('.modifier-options input:checked')].map(input=>input.value);
  setShortcutDraft([...mods,settingsEl('#hotkey-key').value].join('+'));
}
settingsDialog.querySelectorAll('.modifier-options input,#hotkey-key').forEach(control=>control.addEventListener('change',readShortcutBuilder));
settingsDialog.querySelectorAll('[data-shortcut]').forEach(button=>button.addEventListener('click',()=>setShortcutDraft(button.dataset.shortcut)));
async function startShortcutRecording() {
  if(settingsBusy||!settingsDialog.open)return;
  const generation=++recordingGeneration;recordingPending=true;
  try {
    await window.icapture.setShortcutRecording(true);
    if(generation!==recordingGeneration)return;
    recordingPending=false;
    if(!document.hasFocus()||document.activeElement!==settingsEl('#hotkey-input')||!settingsDialog.open){await window.icapture.setShortcutRecording(false);return;}
    recordingReady=true;settingsEl('#hotkey-input').classList.add('recording');
    shortcutFeedback('กำลังรับปุ่ม… กดชุดที่ต้องการได้เลย (Esc ยกเลิก)');
  } catch(error){if(generation===recordingGeneration){recordingPending=false;shortcutFeedback(error.message,true);}}
}
function stopShortcutRecording() {
  const active=recordingReady||recordingPending;recordingGeneration++;recordingPending=false;
  recordingReady=false;settingsEl('#hotkey-input').classList.remove('recording');
  if(!active)return Promise.resolve();
  return window.icapture.setShortcutRecording(false).catch(error=>shortcutFeedback(error.message,true));
}
settingsEl('#hotkey-input').addEventListener('focus',startShortcutRecording);
settingsEl('#hotkey-input').addEventListener('blur',stopShortcutRecording);
async function recordShortcut(event) {
  if(event.code==='Tab'&&!event.ctrlKey&&!event.altKey&&!event.metaKey)return;
  event.preventDefault();event.stopPropagation();
  if(!recordingReady)return;
  if(event.key==='Escape'&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.shiftKey) {
    settingsEl('#hotkey-input').blur();
    try{showShortcut(await window.icapture.info());}catch(error){shortcutFeedback(error.message,true);}return;
  }
  try {const shortcut=ShortcutConfig.shortcutFromEvent(event,platform);if(shortcut)setShortcutDraft(shortcut);}
  catch(error){draftShortcut=null;settingsEl('#hotkey-apply').disabled=true;shortcutFeedback(error.message,true);}
}
settingsEl('#hotkey-input').addEventListener('keydown',recordShortcut);
settingsEl('#hotkey-input').addEventListener('keyup',event=>{if(event.code==='PrintScreen'||event.key==='PrintScreen')recordShortcut(event);});
window.addEventListener('blur',stopShortcutRecording);
window.addEventListener('focus',()=>{if(settingsDialog.open&&document.activeElement===settingsEl('#hotkey-input'))startShortcutRecording();});
function setSettingsTab(tab) {
  tab=tab==='updates'?'updates':'shortcuts';
  stopShortcutRecording();
  settingsEl('#shortcut-panel').hidden=tab!=='shortcuts';
  settingsEl('.settings-actions').hidden=tab!=='shortcuts';
  settingsEl('#update-panel').hidden=tab!=='updates';
  settingsDialog.querySelectorAll('[data-settings-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.settingsTab===tab)));
}
settingsDialog.querySelectorAll('[data-settings-tab]').forEach(b=>b.addEventListener('click',()=>setSettingsTab(b.dataset.settingsTab)));
async function openSettings(tab='shortcuts') {
  setSettingsTab(tab);
  if(settingsDialog.open)return;
  if(typeof cancelDrawing==='function')cancelDrawing();
  if(typeof finishPan==='function')finishPan();
  settingsOpener=document.activeElement;
  const generation=++settingsGeneration;
  settingsDialog.showModal();
  settingsLoading=true;
  settingsDialog.querySelectorAll('.settings-content input,.settings-content select,[data-shortcut]').forEach(control=>control.disabled=true);
  settingsEl('#hotkey-apply').disabled=settingsEl('#hotkey-off').disabled=true;
  shortcutFeedback('กำลังอ่านการตั้งค่า…');
  try{const info=await window.icapture.info();if(settingsDialog.open&&generation===settingsGeneration)showShortcut(info);}
  catch(error){shortcutFeedback(error.message,true);}
  finally{if(generation===settingsGeneration){settingsLoading=false;settingsDialog.querySelectorAll('.settings-content input,.settings-content select,[data-shortcut]').forEach(control=>control.disabled=false);}}
}
function closeSettings(){if(settingsDialog.open)settingsDialog.close();}
settingsEl('#open-settings').addEventListener('click',openSettings);
settingsEl('#home-settings').addEventListener('click',openSettings);
settingsEl('#settings-close').addEventListener('click',closeSettings);
settingsDialog.addEventListener('close',()=>{
  if(settingsDialog.open)return;
  settingsGeneration++;settingsLoading=false;stopShortcutRecording();
  if(settingsOpener?.isConnected&&!settingsDialog.contains(settingsOpener))settingsOpener.focus({preventScroll:true});
});
settingsDialog.addEventListener('click',event=>{if(event.target===settingsDialog){const b=settingsDialog.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)closeSettings();}});
window.icapture.onOpenSettings(openSettings);
window.icapture.onCloseSettings(closeSettings);
async function saveShortcut(value) {
  if(settingsBusy)return;
  settingsBusy=true;
  settingsDialog.querySelectorAll('.settings-content input,.settings-content select,[data-shortcut]').forEach(control=>control.disabled=true);
  settingsEl('#hotkey-apply').disabled=settingsEl('#hotkey-off').disabled=true;
  await stopShortcutRecording();
  try{showShortcut(await window.icapture.setShortcut(value));status(value?'เปลี่ยนปุ่มลัดแล้ว ใช้ได้ทันที':'ปิดปุ่มลัดแล้ว');}
  catch(error){shortcutFeedback(error.message.replace(/^Error invoking remote method '[^']+': Error: /,''),true);settingsEl('#hotkey-apply').disabled=!draftShortcut;settingsEl('#hotkey-off').disabled=!currentShortcut;}
  finally{settingsBusy=false;settingsDialog.querySelectorAll('.settings-content input,.settings-content select,[data-shortcut]').forEach(control=>control.disabled=false);}
}
settingsEl('#hotkey-apply').addEventListener('click',()=>{if(draftShortcut)saveShortcut(draftShortcut);});
settingsEl('#hotkey-off').addEventListener('click',()=>saveShortcut(null));
