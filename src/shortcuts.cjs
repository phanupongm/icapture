const {DEFAULT_SHORTCUT,normalizeShortcut,shortcutLabel} = require('./shortcut-keys.js');
function validateShortcut(value) {
  return normalizeShortcut(value,process.platform);
}
async function changeShortcut(current, next, registry, persist, callback) {
  next=validateShortcut(next);
  const wasReady = Boolean(current && registry.isRegistered(current));
  if (next === current && wasReady) { await persist(next); return; }
  if (next && !registry.register(next, callback)) throw new Error('ปุ่มลัดนี้ถูกใช้งานอยู่ หรือระบบไม่อนุญาต กรุณาเลือกชุดอื่น ปุ่มลัดเดิมยังคงอยู่');
  try { await persist(next); }
  catch (error) { if (next) registry.unregister(next); throw error; }
  if (wasReady) registry.unregister(current);
}
module.exports = { DEFAULT_SHORTCUT, validateShortcut, shortcutLabel, changeShortcut };
