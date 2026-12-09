const $ = (selector) => document.querySelector(selector);
let statusTimer;
function status(message, error = false) {
  clearTimeout(statusTimer);
  $('#status').textContent = message;
  $('#status').classList.toggle('error', error);
  $('#status').hidden = false;
  statusTimer = setTimeout(() => { $('#status').hidden = true; }, error ? 14000 : 3500);
}
async function action(callback) {
  try { return await callback(); } catch (error) { status(error.message.replace(/^Error invoking remote method '[^']+': Error: /, ''), true); }
}
$('#capture').addEventListener('click', () => action(async () => {
  $('#capture').disabled = true;
  try { await window.icapture.capture(); } finally { $('#capture').disabled = false; }
}));
let copyingImage = false;
async function copyAndHide() {
  if (settingsDialog.open || copyingImage || $('#copy').disabled) return;
  copyingImage = true;
  try { await window.icapture.copy(editorPayload()); }
  catch (error) { status(error.message.replace(/^Error invoking remote method '[^']+': Error: /, ''), true); }
  finally { copyingImage = false; }
}
$('#copy').addEventListener('click', copyAndHide);
window.addEventListener('copy', event => {
  if (!settingsDialog.open && document.body.classList.contains('editing') && !event.target.closest?.('input, textarea, select, [contenteditable="true"]')) {
    event.preventDefault(); copyAndHide();
  }
});
window.addEventListener('keydown', event => {
  const typing = event.target.closest?.('input, textarea, select, [contenteditable="true"]');
  const modifier = platform === 'darwin' ? event.metaKey : event.ctrlKey;
  if (!settingsDialog.open && modifier && !event.altKey && !event.shiftKey && event.code === 'KeyC' && !typing && document.body.classList.contains('editing')) {
    event.preventDefault();
    copyAndHide();
  }
});
$('#save').addEventListener('click', () => action(async () => { if (await window.icapture.save(editorPayload())) status('บันทึกภาพ PNG พร้อมรอยวาดแล้ว'); }));
$('#settings').addEventListener('click', () => action(() => window.icapture.settings()));
window.icapture.onImage(data => action(async () => {
  const { width, height } = data;
  if (!await openEditor(data)) return;
  $('#dimensions').textContent = `${width} × ${height} px`;
  $('#copy').disabled = false;
  $('#save').disabled = false;
  status('คลิกวัตถุเพื่อย้ายหรือปรับขนาด • Ctrl/⌘ + C คัดลอกแล้วซ่อน');
}));
window.icapture.onError(message => status(message, true));
action(async () => {
  const info = await window.icapture.info();
  showShortcut(info);
  if (platform === 'darwin') {
    $('#paste-hint').textContent = 'กด ⌘ + V ในแอปที่ต้องการ';
    $('#permission').hidden = false;
  }
  if (info.shortcut && !info.shortcutReady) status('ปุ่มลัดไม่พร้อมใช้งาน เลือกชุดใหม่ได้ใน “ตั้งค่าปุ่มลัด”', true);
});
