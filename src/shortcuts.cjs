const {DEFAULT_SHORTCUT,normalizeShortcut,shortcutLabel} = require('./shortcut-keys.js');
function validateShortcut(value) {
  const normalized=normalizeShortcut(value,process.platform);
  if(normalized===null)return null;
  return normalizeShortcut(normalized.split('+').map(part=>part==='CommandOrControl'?(process.platform==='darwin'?'Command':'Control'):part==='Super'&&process.platform==='darwin'?'Command':part).join('+'),process.platform);
}
async function changeShortcut(current, next, registry, persist, callback) {
  current=validateShortcut(current);
  next=validateShortcut(next);
  const wasReady = Boolean(current && registry.isRegistered(current));
  if (next === current && wasReady) { await persist(next); return; }
  if (next && !registry.register(next, callback)) throw new Error('ปุ่มลัดนี้ถูกใช้งานอยู่ หรือระบบไม่อนุญาต กรุณาเลือกชุดอื่น ปุ่มลัดเดิมยังคงอยู่');
  try { await persist(next); }
  catch (error) { if (next) registry.unregister(next); throw error; }
  if (wasReady) registry.unregister(current);
}
module.exports = { DEFAULT_SHORTCUT, validateShortcut, shortcutLabel, changeShortcut };
