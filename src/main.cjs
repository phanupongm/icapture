const { app, BrowserWindow, ipcMain, desktopCapturer, screen, clipboard, dialog, globalShortcut, Tray, Menu, nativeImage, systemPreferences, shell, net, Notification } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { cropBounds } = require('./geometry.cjs');
const { DEFAULT_SHORTCUT, validateShortcut, shortcutLabel, changeShortcut } = require('./shortcuts.cjs');
const { createSettingsStore } = require('./settings-store.cjs');
const { createUpdateController, CHECK_INTERVAL } = require('./updates.cjs');
const { buildTrayMenu } = require('./tray-menu.cjs');
let settingsStore, updates;
let shortcut = DEFAULT_SHORTCUT;
let updatingShortcut = false;
let shortcutRecording = false;
const smoke = process.argv.includes('--smoke-test');
let mainWindow, tray, lastImage, quitting = false, capturing = false, shortcutReady = false;
let overlays = new Map();
let captureSequence = 0;
let imageRevision = 0;
const preload = path.join(__dirname, 'preload.cjs');
const webPreferences = { preload, contextIsolation: true, nodeIntegration: false, sandbox: true };
function secureWindow(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
}
function showMain() { if (mainWindow && !mainWindow.isDestroyed()) { if (process.platform === 'darwin') app.show(); mainWindow.show(); mainWindow.focus(); } }
function report(error) { showMain(); mainWindow.webContents.send('capture-error', error.message || String(error)); }
function clearOverlays() {
  captureSequence++;
  const windows = [...overlays.values()];
  overlays.clear();
  for (const { win } of windows) if (!win.isDestroyed()) win.destroy();
  capturing = false;
}
function cancelCapture() { clearOverlays(); showMain(); }
async function startCapture() {
  if (capturing) return;
  stopShortcutRecording();
  mainWindow.webContents.send('close-settings');
  capturing = true;
  const sequence = ++captureSequence;
  try {
    if (process.platform === 'darwin' && ['denied', 'restricted'].includes(systemPreferences.getMediaAccessStatus('screen'))) {
      throw new Error('กรุณาอนุญาต iCapture ใน System Settings → Privacy & Security → Screen & System Audio Recording แล้วปิดและเปิดแอปใหม่');
    }
    mainWindow.hide();
    await new Promise(resolve => setTimeout(resolve, 220));
    if (sequence !== captureSequence) return;
    const displays = screen.getAllDisplays();
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: {
      width: Math.max(...displays.map(d => Math.ceil(d.size.width * d.scaleFactor))),
      height: Math.max(...displays.map(d => Math.ceil(d.size.height * d.scaleFactor)))
    } });
    if (sequence !== captureSequence) return;
    for (const display of displays) {
      const source = sources.find(s => s.display_id === String(display.id)) || (displays.length === 1 && sources[0]);
      if (!source || source.thumbnail.isEmpty()) throw new Error('ไม่สามารถอ่านภาพหน้าจอได้ กรุณาตรวจสอบสิทธิ์การจับภาพหน้าจอ');
      const win = new BrowserWindow({ ...display.bounds, show: false, frame: false, resizable: false, movable: false,
        alwaysOnTop: true, skipTaskbar: true, hasShadow: false, enableLargerThanScreen: true, backgroundColor: '#101518', webPreferences });
      secureWindow(win);
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      overlays.set(win.webContents.id, { win, image: source.thumbnail });
      const windowId = win.webContents.id;
      win.on('closed', () => { if (overlays.has(windowId)) cancelCapture(); });
      await win.loadFile(path.join(__dirname, 'overlay.html'));
      if (sequence !== captureSequence) return;
      win.setBounds(display.bounds);
    }
    for (const { win } of overlays.values()) win.show();
    const mouse = screen.getCursorScreenPoint();
    const active = screen.getDisplayNearestPoint(mouse);
    [...overlays.values()].find(({ win }) => win.getBounds().x === active.bounds.x && win.getBounds().y === active.bounds.y)?.win.focus();
  } catch (error) { if (sequence === captureSequence) { clearOverlays(); report(error); } }
}
function requireMain(event) { if (event.sender !== mainWindow.webContents) throw new Error('Unauthorized window'); }
function shortcutInfo() { return { platform: process.platform, shortcutReady, shortcut, recording: shortcutRecording, shortcutLabel: shortcutLabel(shortcut, process.platform) }; }
function stopShortcutRecording() { shortcutRecording=false; globalShortcut.setSuspended(false); }
function showSettings(tab='shortcuts') {
  if(capturing) clearOverlays();
  showMain();
  const open=()=>mainWindow.webContents.send('open-settings',tab);
  if(mainWindow.webContents.isLoadingMainFrame())mainWindow.webContents.once('did-finish-load',open);else open();
}
function trayMenuTemplate() {
  return buildTrayMenu({shortcut,shortcutReady,startCapture,showMain,showSettings,updateState:updates?.getState(),checkUpdates:()=>{showSettings('updates');updates.check({manual:true});},quit:()=>app.quit()});
}
function refreshTray() {
  tray?.setContextMenu(Menu.buildFromTemplate(trayMenuTemplate()));
  if(updates?.getState().status==='available') {
    tray?.setToolTip(`iCapture • มีเวอร์ชัน ${updates.getState().latestVersion} ใหม่`);
    if(process.platform==='darwin')tray?.setTitle('↑');
  }else{tray?.setToolTip('iCapture');if(process.platform==='darwin')tray?.setTitle('');}
}
ipcMain.handle('update-state',event=>{requireMain(event);return updates.getState();});
ipcMain.handle('check-updates',event=>{requireMain(event);return updates.check({manual:true});});
ipcMain.handle('auto-update-check',(event,enabled)=>{requireMain(event);return updates.setAutoCheck(enabled);});
ipcMain.handle('open-update',async(event,target)=>{
  requireMain(event);
  const state=updates.getState();
  if(state.status!=='available')return false;
  const url=target==='download'?state.downloadUrl:target==='release'?state.releaseUrl:null;
  if(!url)return false;
  if(!smoke)await shell.openExternal(url);
  return true;
});
ipcMain.handle('info', (event) => { requireMain(event); return shortcutInfo(); });
ipcMain.handle('shortcut-recording',(event,active)=>{
  requireMain(event); if(typeof active!=='boolean')throw new Error('Invalid recording state');
  shortcutRecording=active;
  if(!updatingShortcut)globalShortcut.setSuspended(active);
  return shortcutInfo();
});
ipcMain.handle('set-shortcut', async (event, next) => {
  requireMain(event);
  if (updatingShortcut) throw new Error('กำลังเปลี่ยนปุ่มลัด กรุณารอสักครู่');
  updatingShortcut = true;
  try {
    const canonicalNext=validateShortcut(next);
    globalShortcut.setSuspended(false);
    await changeShortcut(shortcut, canonicalNext, globalShortcut, async value => {
      if (smoke) return;
      await settingsStore.update({shortcut:value});
    }, startCapture);
    shortcut = canonicalNext;
    shortcutReady = Boolean(shortcut && globalShortcut.isRegistered(shortcut));
    refreshTray();
    return shortcutInfo();
  } finally { updatingShortcut = false; globalShortcut.setSuspended(shortcutRecording); }
});
ipcMain.handle('capture', (event) => { requireMain(event); return startCapture(); });
ipcMain.handle('overlay', (event) => {
  const entry = overlays.get(event.sender.id);
  if (!entry) throw new Error('No active capture');
  return { image: entry.image.toDataURL(), size: entry.image.getSize() };
});
ipcMain.handle('cancel', (event) => { if (overlays.has(event.sender.id)) cancelCapture(); });
ipcMain.handle('selection', (event, rect) => {
  const entry = overlays.get(event.sender.id);
  if (!entry) return;
  try {
    const bounds = entry.win.getContentBounds();
    const cropped = entry.image.crop(cropBounds(rect, bounds, entry.image.getSize()));
    if (!smoke) clipboard.writeImage(cropped);
    lastImage = cropped;
    clearOverlays();
    imageRevision++;
    mainWindow.webContents.send('image', { url: lastImage.toDataURL(), ...lastImage.getSize(), id: imageRevision });
    showMain();
    tray?.setToolTip('iCapture • คัดลอกแล้ว — วางได้ทันที');
  } catch (error) { clearOverlays(); report(error); }
});
function exportImage(payload) {
  if (!lastImage) throw new Error('ยังไม่มีภาพ');
  if (!payload || payload.id !== imageRevision) throw new Error('ภาพเปลี่ยนแล้ว กรุณาลองใหม่');
  if (typeof payload.url !== 'string' || !payload.url.startsWith('data:image/png;base64,') || payload.url.length > 256 * 1024 * 1024) throw new Error('ข้อมูลภาพไม่ถูกต้อง');
  const image = nativeImage.createFromDataURL(payload.url);
  const size = image.getSize(), original = lastImage.getSize();
  if (image.isEmpty() || size.width !== original.width || size.height !== original.height) throw new Error('ขนาดภาพไม่ถูกต้อง');
  return image;
}
ipcMain.handle('copy', (event, payload) => {
  requireMain(event);
  if (!lastImage) throw new Error('ยังไม่มีภาพให้คัดลอก');
  const image = exportImage(payload);
  if (!smoke) clipboard.writeImage(image);
  mainWindow.hide();
  if (process.platform === 'darwin') app.hide();
  return { ...image.getSize() };
});
ipcMain.handle('save', async (event, payload) => {
  requireMain(event);
  if (!lastImage) throw new Error('ยังไม่มีภาพให้บันทึก');
  const image = exportImage(payload);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const result = await dialog.showSaveDialog(mainWindow, { title: 'บันทึกภาพ', defaultPath: path.join(app.getPath('pictures'), `iCapture-${stamp}.png`), filters: [{ name: 'PNG Image', extensions: ['png'] }] });
  if (result.canceled || !result.filePath) return false;
  const destination = /\.png$/i.test(result.filePath) ? result.filePath : `${result.filePath}.png`;
  await fs.writeFile(destination, image.toPNG());
  return true;
});
ipcMain.handle('settings', async (event) => {
  requireMain(event);
  if (process.platform === 'darwin') await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
});
function trayIcon() {
  const size = 32, buffer = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if ((x >= 5 && x <= 26 && (y >= 6 && y <= 9 || y >= 22 && y <= 25)) || (y >= 6 && y <= 25 && (x >= 5 && x <= 8 || x >= 23 && x <= 26))) {
      const i = (y * size + x) * 4; buffer[i] = process.platform === 'darwin' ? 0 : 133; buffer[i + 1] = process.platform === 'darwin' ? 0 : 226; buffer[i + 2] = process.platform === 'darwin' ? 0 : 108; buffer[i + 3] = 255;
    }
  }
  const icon = nativeImage.createFromBitmap(buffer, { width: size, height: size });
  if (process.platform === 'darwin') icon.setTemplateImage(true);
  return icon;
}
// Isolate test instances so a user's running app and unsaved edits stay intact.
if (smoke) {
  const testUserData = path.join(app.getPath('temp'), 'icapture-smoke');
  require('node:fs').mkdirSync(testUserData, { recursive: true });
  app.setPath('userData', testUserData);
}
if (!app.requestSingleInstanceLock()) { if (smoke) app.exit(1); else app.quit(); }
else {
  app.on('second-instance', showMain);
  app.whenReady().then(async () => {
    settingsStore=createSettingsStore(path.join(app.getPath('userData'),'settings.json'));
    const saved=smoke?{}:await settingsStore.read();
    if (!smoke) {
      try { shortcut = validateShortcut(saved.shortcut); }
      catch { shortcut = DEFAULT_SHORTCUT; }
    }
    updates=createUpdateController({currentVersion:app.getVersion(),platform:process.platform,arch:process.arch,autoCheckUpdates:saved.autoCheckUpdates!==false,
      fetcher:smoke?async()=>new Response(JSON.stringify({tag_name:'v99.0.0',assets:[]})):(url,options)=>net.fetch(url,options),
      persist:smoke?async()=>{}:patch=>settingsStore.update(patch),
      onState:state=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('update-state',state);refreshTray();},
      onAvailable:state=>{
        if(smoke||capturing||mainWindow?.isVisible()||process.platform!=='win32'||!Notification.isSupported())return;
        try{const notice=new Notification({title:'iCapture มีอัปเดตใหม่',body:`เวอร์ชัน ${state.latestVersion} พร้อมดาวน์โหลด คลิกเพื่อดูรายละเอียด`});notice.on('click',()=>showSettings('updates'));notice.show();}catch{/* The in-app banner and Tray remain available. */}
      }
    });
    if(process.platform==='win32')app.setAppUserModelId('com.icapture.desktop');
    mainWindow = new BrowserWindow({ width: 1120, height: 800, minWidth: 760, minHeight: 600, show: false, title: 'iCapture', backgroundColor: '#f5f7f8', autoHideMenuBar: true, webPreferences });
    secureWindow(mainWindow);
    mainWindow.on('close', event => { if (!quitting) { event.preventDefault(); stopShortcutRecording(); mainWindow.hide(); } });
    mainWindow.on('blur', stopShortcutRecording);
    mainWindow.webContents.on('did-start-loading',stopShortcutRecording);
    if (!smoke) {
      tray = new Tray(trayIcon());
      tray.setToolTip('iCapture');
      tray.on('click', showMain);
      shortcutReady = Boolean(shortcut && globalShortcut.register(shortcut, startCapture));
      refreshTray();
    }
    await mainWindow.loadFile(path.join(__dirname, 'index.html'));
    if (smoke) {
      try {
        const ready = await mainWindow.webContents.executeJavaScript('Boolean(document.querySelector("#capture") && window.icapture)');
        if (!ready) throw new Error('Main UI failed');
        const settingsTestOptions={globalShortcut,openFromTray:()=>Menu.buildFromTemplate(trayMenuTemplate()).getMenuItemById('settings').click()};
        showMain();
        await require('./settings-smoke.cjs').initial(mainWindow,settingsTestOptions);
        await startCapture();
        if (!overlays.size) throw new Error('No capture overlays');
        for (const { win, image } of overlays.values()) {
          const readyOverlay = await win.webContents.executeJavaScript(`new Promise(resolve => {
            const image = document.querySelector('#screen');
            const check = () => image.complete && image.naturalWidth ? resolve(true) : setTimeout(check, 30);
            check(); setTimeout(() => resolve(false), 8000);
          })`);
          if (!readyOverlay) throw new Error('Overlay image failed');
          const result = image.crop(cropBounds({ x: 10, y: 10, width: 80, height: 60 }, win.getContentBounds(), image.getSize()));
          if (result.isEmpty()) throw new Error('Crop failed');
          if (nativeImage.createFromBuffer(result.toPNG()).isEmpty()) throw new Error('PNG encoding failed');
          const selected = await win.webContents.executeJavaScript(`(() => {
            const canvas = document.querySelector('canvas');
            // Use the real pointer handlers while keeping the Clipboard unchanged.
            canvas.setPointerCapture = () => {};
            canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 20, clientY: 20, pointerId: 1 }));
            canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: 160, clientY: 120, pointerId: 1 }));
            const valid = !document.querySelector('#size').hidden && document.querySelector('#size').textContent.includes('px');
            canvas.dispatchEvent(new PointerEvent('pointercancel'));
            return valid;
          })()`);
          if (!selected) throw new Error('Pointer selection failed');
        }
        clearOverlays();
        showMain();
        const annotated = await require('./editor-smoke.cjs')(mainWindow, url => {
          lastImage = nativeImage.createFromDataURL(url); imageRevision++;
          mainWindow.webContents.send('image', { url, ...lastImage.getSize(), id: imageRevision });
        });
        await require('./settings-smoke.cjs').editor(mainWindow,settingsTestOptions);
        mainWindow.hide();
        const exported = exportImage({ url: annotated, id: imageRevision });
        const rgba = exported.toBitmap();
        const offset = (60 * 640 + 100) * 4;
        if (rgba[offset + 2] < 240 || rgba[offset + 1] > 100) throw new Error('Native exported annotation pixels missing');
        if (mainWindow.isVisible()) throw new Error('Copy did not hide the editor');
        showMain();
        await mainWindow.webContents.executeJavaScript(`(() => {
          const input = document.querySelector('#editor-text'); input.hidden = false; input.focus();
          input.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', ctrlKey: true, metaKey: true, bubbles: true }));
        })()`);
        await new Promise(resolve => setTimeout(resolve, 150));
        if (!mainWindow.isVisible()) throw new Error('Text copy incorrectly hid editor');
        await mainWindow.webContents.executeJavaScript(`(() => {
          document.querySelector('[data-tool="rect"]').click();
          const canvas = document.querySelector('#editor-canvas'); canvas.focus();
          canvas.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', ctrlKey: true, metaKey: true, bubbles: true }));
        })()`);
        for (let i = 0; i < 100 && mainWindow.isVisible(); i++) await new Promise(resolve => setTimeout(resolve, 30));
        if (mainWindow.isVisible()) throw new Error('Ctrl/Cmd+C did not hide editor');
        showMain();
        mainWindow.webContents.focus();
        mainWindow.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'C', modifiers: [process.platform === 'darwin' ? 'meta' : 'control'] });
        mainWindow.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'C', modifiers: [process.platform === 'darwin' ? 'meta' : 'control'] });
        for (let i = 0; i < 100 && mainWindow.isVisible(); i++) await new Promise(resolve => setTimeout(resolve, 30));
        if (mainWindow.isVisible()) throw new Error('Native copy shortcut did not hide editor');
        showMain();
        if (process.argv.includes('--preview-ui')) {
          mainWindow.setSize(760,600);
          await new Promise(resolve => setTimeout(resolve, 200));
          const fits = await mainWindow.webContents.executeJavaScript(`(() => {
            const actions = document.querySelector('.actions').getBoundingClientRect();
            const preview = document.querySelector('#preview').getBoundingClientRect();
            const image = document.querySelector('#editor-canvas').getBoundingClientRect();
            return actions.bottom <= innerHeight+1 && image.top >= preview.top && image.bottom <= preview.bottom+1 && image.right <= preview.right+1;
          })()`);
          if (!fits) throw new Error('Editor does not fit minimum window size');
          mainWindow.setSize(1120,800);
          await mainWindow.webContents.executeJavaScript(`(() => {
            setTool('select'); selectItem((editorDocument.activeItems.find(i=>i.tool==='highlight-pen') || editorDocument.activeItems.find(i=>i.tool==='highlight') || editorDocument.activeItems.find(i=>i.tool==='rect')).id);
            document.querySelector('#status').hidden=true;
          })()`);
          await new Promise(resolve => setTimeout(resolve, 300));
          await fs.mkdir(path.join(__dirname, '..', '.test-artifacts'), { recursive: true });
          const preview = await mainWindow.webContents.capturePage();
          await fs.writeFile(path.join(__dirname, '..', '.test-artifacts', 'app.png'), preview.toPNG());
          showSettings();
          await mainWindow.webContents.executeJavaScript(`(async()=>{for(let i=0;i<100&&(!settingsDialog.open||settingsLoading);i++)await new Promise(r=>setTimeout(r,20));document.querySelector('[data-shortcut="PrintScreen"]').click();})()`);
          await new Promise(resolve=>setTimeout(resolve,150));
          await fs.writeFile(path.join(__dirname,'..','.test-artifacts','settings.png'),(await mainWindow.webContents.capturePage()).toPNG());
          await mainWindow.webContents.executeJavaScript('closeSettings()');
        }
        await require('./updates-smoke.cjs')(mainWindow,()=>Menu.buildFromTemplate(trayMenuTemplate()).getMenuItemById('updates').click());
        console.log('SMOKE PASS: editor and Tray settings, update notifications/preferences, flexible shortcuts, recorder pause/resume, immediate registration, unchanged editor state, drawing, zoom/pan, copy-and-hide');
        clearOverlays(); app.exit(0);
      } catch (error) { console.error(error); app.exit(1); }
    } else {
      showMain();
      setTimeout(()=>updates.check(),8000).unref();
      setInterval(()=>updates.check(),CHECK_INTERVAL).unref();
    }
  }).catch(error => { console.error(error); app.exit(1); });
  app.on('activate', showMain);
  app.on('before-quit', () => { quitting = true; clearOverlays(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => {});
  screenEvents();
}
function screenEvents() {
  app.whenReady().then(() => {
    screen.on('display-removed', () => { if (capturing) cancelCapture(); });
    screen.on('display-metrics-changed', () => { if (capturing) cancelCapture(); });
  });
}
