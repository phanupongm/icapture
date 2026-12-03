const $ = (selector) => document.querySelector(selector);
let statusTimer;
let platform = 'win32';
let currentShortcut = null;
let draftShortcut = null;
function showShortcut(info) {
  platform = info.platform;
  currentShortcut = draftShortcut = info.shortcut;
  $('#shortcut').textContent = info.shortcutLabel;
  $('#hotkey-input').value = info.shortcut ? info.shortcutLabel : '';
  $('#hotkey-apply').disabled = true;
  $('#hotkey-off').disabled = !info.shortcut;
  $('#hotkey-feedback').textContent = !info.shortcut ? 'ปิดปุ่มลัดแล้ว ใช้ปุ่มจับภาพหรือเมนู Tray ได้' : info.shortcutReady ? 'พร้อมใช้งาน • จำค่านี้ไว้เมื่อเปิดแอปครั้งถัดไป' : 'ปุ่มลัดไม่พร้อมใช้งาน กรุณาเลือกชุดอื่น';
}
$('#hotkey-input').addEventListener('keydown', event => {
  if (event.key === 'Tab') return;
  event.preventDefault();
  if (event.key === 'Escape') {
    draftShortcut = currentShortcut;
    $('#hotkey-apply').disabled = true;
    window.icapture.info().then(showShortcut);
    return;
  }
  const key = /^Key[A-Z]$/.test(event.code) ? event.code.slice(3) : /^Digit[0-9]$/.test(event.code) ? event.code.slice(5) : /^F(?:[1-9]|1[0-9]|2[0-4])$/.test(event.code) ? event.code : null;
  if (!key) return;
  const modifiers = [];
  if (event.ctrlKey) modifiers.push('Control');
  if (event.metaKey && platform === 'darwin') modifiers.push('Command');
  if (event.altKey) modifiers.push('Alt');
  if (!modifiers.length) { $('#hotkey-feedback').textContent = 'ต้องกด Ctrl / ⌘ / Alt ร่วมด้วย'; return; }
  if (event.shiftKey) modifiers.push('Shift');
  draftShortcut = [...modifiers, key].join('+');
  $('#hotkey-input').value = [...modifiers.map(p => ({ Control: 'Ctrl', Command: '⌘', Alt: platform === 'darwin' ? 'Option' : 'Alt' }[p] || p)), key].join(' + ');
  $('#hotkey-apply').disabled = false;
  $('#hotkey-feedback').textContent = 'กด “ใช้ปุ่มลัดนี้” เพื่อบันทึก';
});
async function saveShortcut(value) {
  $('#hotkey-apply').disabled = $('#hotkey-off').disabled = true;
  try { showShortcut(await window.icapture.setShortcut(value)); status(value ? 'เปลี่ยนปุ่มลัดแล้ว' : 'ปิดปุ่มลัดแล้ว'); }
  catch (error) {
    $('#hotkey-feedback').textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    $('#hotkey-apply').disabled = false;
    $('#hotkey-off').disabled = !currentShortcut;
  }
}
$('#hotkey-apply').addEventListener('click', () => saveShortcut(draftShortcut));
$('#hotkey-off').addEventListener('click', () => saveShortcut(null));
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
  if (copyingImage || $('#copy').disabled) return;
  copyingImage = true;
  try { await window.icapture.copy(editorPayload()); }
  catch (error) { status(error.message.replace(/^Error invoking remote method '[^']+': Error: /, ''), true); }
  finally { copyingImage = false; }
}
$('#copy').addEventListener('click', copyAndHide);
window.addEventListener('copy', event => {
  if (document.body.classList.contains('editing') && !event.target.closest?.('input, textarea, select, [contenteditable="true"]')) {
    event.preventDefault(); copyAndHide();
  }
});
window.addEventListener('keydown', event => {
  const typing = event.target.closest?.('input, textarea, select, [contenteditable="true"]');
  const modifier = platform === 'darwin' ? event.metaKey : event.ctrlKey;
  if (modifier && !event.altKey && !event.shiftKey && event.code === 'KeyC' && !typing && document.body.classList.contains('editing')) {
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
