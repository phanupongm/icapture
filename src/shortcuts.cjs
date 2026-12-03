const DEFAULT_SHORTCUT = 'CommandOrControl+Alt+Shift+S';
function validateShortcut(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 100) throw new Error('ปุ่มลัดไม่ถูกต้อง');
  const parts = value.split('+');
  const key = parts.pop();
  if (key === 'C' && parts.length === 1 && ['Control', 'Command', 'CommandOrControl'].includes(parts[0])) throw new Error('Ctrl/⌘ + C ใช้คัดลอกภาพ กรุณาเลือกปุ่มลัดจับภาพชุดอื่น');
  const modifiers = new Set(['Control', 'Command', 'CommandOrControl', 'Alt', 'Shift']);
  if (!parts.length || !parts.every(p => modifiers.has(p)) || new Set(parts).size !== parts.length || !parts.some(p => p !== 'Shift') || !/^(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(key)) {
    throw new Error('ใช้ Ctrl / ⌘ / Alt ร่วมกับตัวอักษร ตัวเลข หรือ F1–F24');
  }
  return value;
}
function shortcutLabel(value, platform) {
  if (!value) return 'ปิดปุ่มลัด';
  return value.split('+').map(p => ({ CommandOrControl: platform === 'darwin' ? '⌘' : 'Ctrl', Control: 'Ctrl', Command: '⌘', Alt: platform === 'darwin' ? 'Option' : 'Alt' }[p] || p)).join(' + ');
}
async function changeShortcut(current, next, registry, persist, callback) {
  validateShortcut(next);
  const wasReady = Boolean(current && registry.isRegistered(current));
  if (next === current && wasReady) { await persist(next); return; }
  if (next && !registry.register(next, callback)) throw new Error('ปุ่มลัดนี้ถูกใช้งานอยู่ หรือระบบไม่อนุญาต กรุณาเลือกชุดอื่น ปุ่มลัดเดิมยังคงอยู่');
  try { await persist(next); }
  catch (error) { if (next) registry.unregister(next); throw error; }
  if (wasReady) registry.unregister(current);
}
module.exports = { DEFAULT_SHORTCUT, validateShortcut, shortcutLabel, changeShortcut };
