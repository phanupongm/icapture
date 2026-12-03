const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_SHORTCUT, validateShortcut, shortcutLabel, changeShortcut } = require('../src/shortcuts.cjs');
function registry(blocked = []) {
  const registered = new Set(['Control+Alt+A']);
  return { registered, isRegistered: key => registered.has(key), register: key => { if (blocked.includes(key)) return false; registered.add(key); return true; }, unregister: key => registered.delete(key) };
}
test('default shortcut and platform labels avoid the old combination', () => {
  assert.equal(shortcutLabel(DEFAULT_SHORTCUT, 'darwin'), '⌘ + Option + Shift + S');
  assert.equal(shortcutLabel(DEFAULT_SHORTCUT, 'win32'), 'Ctrl + Alt + Shift + S');
});
test('rejects bare keys and invalid accelerators, accepts disabling', () => {
  for (const key of ['A', 'Shift+A', 'Control+Control+A', 'Control+Unknown', 'Control+C', 'Command+C', 'CommandOrControl+C', undefined, {}]) assert.throws(() => validateShortcut(key));
  assert.equal(validateShortcut(null), null);
});
test('conflict preserves old shortcut and does not save rejected setting', async () => {
  const r = registry(['Control+Alt+B']); let saved = false;
  await assert.rejects(changeShortcut('Control+Alt+A', 'Control+Alt+B', r, async () => { saved = true; }, () => {}));
  assert.equal(r.isRegistered('Control+Alt+A'), true); assert.equal(saved, false);
});
test('failed settings write rolls back the new registration', async () => {
  const r = registry();
  await assert.rejects(changeShortcut('Control+Alt+A', 'Control+Alt+B', r, async () => { throw new Error('Disk error'); }, () => {}));
  assert.deepEqual([...r.registered], ['Control+Alt+A']);
});
test('successful change releases old shortcut and disabling releases new one', async () => {
  const r = registry(); let saved;
  await changeShortcut('Control+Alt+A', 'Control+Alt+B', r, async value => { saved = value; }, () => {});
  assert.equal(saved, 'Control+Alt+B'); assert.deepEqual([...r.registered], ['Control+Alt+B']);
  await changeShortcut('Control+Alt+B', null, r, async value => { saved = value; }, () => {});
  assert.equal(saved, null); assert.equal(r.registered.size, 0);
});
