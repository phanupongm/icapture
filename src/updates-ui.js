let updateState=null,updatePreferenceBusy=false;
const updateEl=selector=>document.querySelector(selector);
function renderUpdateState(state) {
  updateState=state;
  const available=state.status==='available',checking=state.status==='checking';
  updateEl('#update-heading').textContent=available?'มีเวอร์ชันใหม่พร้อมแล้ว':checking?'กำลังตรวจสอบ…':state.status==='current'?'คุณใช้เวอร์ชันล่าสุดแล้ว':'ตรวจสอบเวอร์ชันใหม่';
  updateEl('#update-versions').textContent=`เวอร์ชันที่ใช้อยู่ ${state.currentVersion}${available?` → ${state.latestVersion}`:''}`;
  updateEl('#update-message').textContent=state.error||(available?'ดาวน์โหลดตัวติดตั้ง แล้วออกจากแอปเดิมก่อนติดตั้งรุ่นใหม่':state.lastChecked?`ตรวจล่าสุด ${new Date(state.lastChecked).toLocaleString('th-TH')}`:'ตรวจสอบได้จาก GitHub Releases');
  updateEl('#update-check').disabled=checking;
  updateEl('#update-download').hidden=!available||!state.downloadUrl;
  updateEl('#update-release').hidden=!available;
  updateEl('#auto-update-check').checked=state.autoCheckUpdates;
  updateEl('#auto-update-check').disabled=updatePreferenceBusy;
  updateEl('#update-banner').hidden=!available;
  updateEl('#update-banner-text').textContent=available?`iCapture ${state.latestVersion} พร้อมดาวน์โหลดแล้ว`:'';
}
updateEl('#update-banner-open').addEventListener('click',()=>openSettings('updates'));
updateEl('#update-check').addEventListener('click',async()=>{
  updateEl('#update-check').disabled=true;
  try{renderUpdateState(await window.icapture.checkUpdates());}catch(error){updateEl('#update-message').textContent=error.message;}
  finally{updateEl('#update-check').disabled=false;}
});
updateEl('#auto-update-check').addEventListener('change',async event=>{
  const enabled=event.target.checked;updatePreferenceBusy=true;event.target.disabled=true;
  try{renderUpdateState(await window.icapture.setAutoUpdateCheck(enabled));updateEl('#update-feedback').textContent=enabled?'เปิดตรวจอัตโนมัติแล้ว':'ปิดตรวจอัตโนมัติแล้ว ยังตรวจเองได้';}
  catch(error){event.target.checked=updateState?.autoCheckUpdates??true;updateEl('#update-feedback').textContent=error.message;}
  finally{updatePreferenceBusy=false;event.target.disabled=false;}
});
for(const [id,target] of [['#update-download','download'],['#update-release','release']])updateEl(id).addEventListener('click',async()=>{
  try{if(!await window.icapture.openUpdate(target))updateEl('#update-feedback').textContent='ยังไม่มีไฟล์ดาวน์โหลด กรุณาตรวจสอบอีกครั้ง';}
  catch(error){updateEl('#update-feedback').textContent=error.message;}
});
window.icapture.onUpdateState(renderUpdateState);
window.icapture.getUpdateState().then(renderUpdateState).catch(error=>{updateEl('#update-message').textContent=error.message;});
