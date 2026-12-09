const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_SHORTCUT, validateShortcut, shortcutLabel, changeShortcut } = require('../src/shortcuts.cjs');
const {normalizeShortcut,shortcutFromEvent}=require('../src/shortcut-keys.js');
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
test('standalone function and Print Screen keys, Shift functions, navigation, punctuation and Numpad are accepted',()=>{
  for(const key of ['F8','F24','PrintScreen','Shift+F9','Shift+Left','Control+Space','Alt+PageDown','Control+/','Control+numadd','Alt+num0']) assert.equal(validateShortcut(key),key);
  assert.equal(normalizeShortcut('win + ctrl + prtsc','win32'),'Control+Super+PrintScreen');
  assert.equal(normalizeShortcut('Cmd+Option+F8','darwin'),'Command+Alt+F8');
  assert.equal(shortcutLabel('Control+Super+PrintScreen','win32'),'Ctrl + Win + Print Screen');
});
test('recorder uses physical key codes including Thai layouts, Print Screen and Numpad',()=>{
  assert.equal(shortcutFromEvent({code:'KeyS',key:'ห',ctrlKey:true,altKey:true},'win32'),'Control+Alt+S');
  assert.equal(shortcutFromEvent({code:'F8'},'win32'),'F8');
  assert.equal(shortcutFromEvent({key:'PrintScreen'},'win32'),'PrintScreen');
  assert.equal(shortcutFromEvent({code:'NumpadAdd',ctrlKey:true},'win32'),'Control+numadd');
  assert.equal(shortcutFromEvent({code:'ArrowUp',metaKey:true},'win32'),'Super+Up');
  assert.equal(shortcutFromEvent({code:'Slash',metaKey:true},'darwin'),'Command+/');
  assert.equal(shortcutFromEvent({code:'ShiftLeft'},'win32'),null);
});
test('typing keys without a modifier and clipboard/editor shortcuts remain protected',()=>{
  for(const key of ['Space','Escape','1','Shift+S','Control+V','Control+Z','Control+Shift+Z','Super+Super+F8','Control+F99']) assert.throws(()=>validateShortcut(key));
  assert.throws(()=>normalizeShortcut('Super+C','darwin'));
});
test('reselecting a registered shortcut does not release its registration',async()=>{
  const r=registry(); let saved;
  await changeShortcut('Control+Alt+A','ctrl+alt+a',r,async value=>{saved=value;},()=>{});
  assert.equal(saved,'Control+Alt+A');assert.deepEqual([...r.registered],['Control+Alt+A']);
});
test('platform aliases resolve to the same registration without a false conflict',async()=>{
  const primary=process.platform==='darwin'?'Command':'Control';
  const native=`${primary}+Alt+F24`;
  let registrations=0,saved;
  const r={isRegistered:key=>key===native,register:()=>{registrations++;return false;},unregister:()=>{throw Error('Existing shortcut should stay registered');}};
  await changeShortcut('CommandOrControl+Alt+F24',native,r,async value=>{saved=value;},()=>{});
  assert.equal(registrations,0);assert.equal(saved,native);
});
