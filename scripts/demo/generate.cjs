// Render the real app UI against synthetic content. No desktop capture,
// system clipboard access, account settings, or real messages are involved.
const {app,BrowserWindow,ipcMain,nativeImage} = require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const {GIFEncoder,quantize,applyPalette}=require('gifenc');
const {cropBounds}=require('../../src/geometry.cjs');
const {buildTrayMenu}=require('../../src/tray-menu.cjs');
const {shortcutLabel}=require('../../src/shortcuts.cjs');
const root=path.resolve(__dirname,'../..');
const framesDir=path.join(root,'.test-artifacts/demo-frames');
const outputDir=path.join(root,'docs/media');
const width=960,height=686;
let win,screenImage,selection,copiedImage,captureRequested=false;
let cursor={x:840,y:670},frames=[];
app.setPath('userData',path.join(app.getPath('temp'),'icapture-gif-demo'));
let demoShortcut='Control+Alt+Shift+S';
const info=()=>({platform:'win32',shortcutReady:Boolean(demoShortcut),shortcut:demoShortcut,shortcutLabel:shortcutLabel(demoShortcut,'win32')});
const demoUpdate={status:'current',currentVersion:require('../../package.json').version,autoCheckUpdates:true};
ipcMain.handle('info',info);
ipcMain.handle('set-shortcut',(_,value)=>{demoShortcut=value;return info();});
ipcMain.handle('shortcut-recording',info);
ipcMain.handle('update-state',()=>demoUpdate);
ipcMain.handle('check-updates',()=>demoUpdate);
ipcMain.handle('auto-update-check',(_,value)=>({...demoUpdate,autoCheckUpdates:value}));
ipcMain.handle('open-update',()=>false);
ipcMain.handle('capture',()=>{captureRequested=true;});
ipcMain.handle('overlay',()=>({image:screenImage.toDataURL(),size:screenImage.getSize()}));
ipcMain.handle('selection',(_,rect)=>{selection=rect;});
ipcMain.handle('copy',(_,payload)=>{copiedImage=payload.url;});
ipcMain.handle('cancel',()=>{});
const js=code=>win.webContents.executeJavaScript(code);
const settle=()=>new Promise(resolve=>setTimeout(resolve,40));
async function capture() {
  for(let attempt=0;attempt<6;attempt++){
    try { return await win.webContents.capturePage(); }
    catch(error) { if(attempt===5)throw error;await new Promise(resolve=>setTimeout(resolve,180)); }
  }
}
async function chrome() {
  await win.webContents.insertCSS(await fs.readFile(path.join(__dirname,'overlay.css'),'utf8'));
  await js(`(()=>{
    const caption=document.createElement('div');caption.className='demo-caption';caption.id='demo-caption';document.body.append(caption);
    const mark=document.createElement('div');mark.className='demo-mark';mark.textContent='จำลองการใช้งาน · ใช้ข้อมูลสมมติ';document.body.append(mark);
    const pointer=document.createElement('div');pointer.id='demo-pointer';pointer.className='demo-pointer';pointer.innerHTML='<svg viewBox="0 0 24 30"><path d="M2 1L21 16 12 17 8 26Z" fill="#20392b" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>';document.body.append(pointer);
    const c=document.querySelector('#editor-canvas');if(c)c.setPointerCapture=()=>{};
    const overlay=document.querySelector('#selection');if(overlay)overlay.setPointerCapture=()=>{};
  })()`);
}
async function caption(step,label,key='') { console.log(`Scene ${step}: ${label}`);await js(`document.querySelector('#demo-caption').innerHTML=${JSON.stringify(`<b>${step}</b><span>${label}</span>${key?`<kbd>${key}</kbd>`:''}`)}`); }
async function pointer(point,tap=false) {
  cursor=point;
  await js(`(()=>{const p=document.querySelector('#demo-pointer');p.style.transform='translate(${point.x}px,${point.y}px)';p.classList.toggle('tap',${tap});})()`);
}
async function frame(delay=80) {
  await settle();
  const screenshot=(await capture()).resize({width,height,quality:'best'});
  const file=path.join(framesDir,`${String(frames.length).padStart(4,'0')}.png`);
  await fs.writeFile(file,screenshot.toPNG());frames.push({file,delay});
}
async function moveTo(point,steps=6) {
  const start={...cursor};
  for(let i=1;i<=steps;i++){const t=i/steps,e=t*t*(3-2*t);await pointer({x:start.x+(point.x-start.x)*e,y:start.y+(point.y-start.y)*e});await frame(55);}
}
async function center(selector) { return js(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return{x:b.left+b.width/2,y:b.top+b.height/2};})()`); }
async function click(selector) {
  await moveTo(await center(selector),5);await pointer(cursor,true);await frame(130);
  await js(`document.querySelector(${JSON.stringify(selector)}).click()`);await pointer(cursor);await frame(350);
}
async function settingsChrome(open) {
  await js(`(()=>{const parent=${open?"document.querySelector('#settings-dialog')":"document.body"};for(const id of ['demo-caption','demo-pointer'])parent.append(document.getElementById(id));})()`);
}
async function waitSettings() {
  await js(`(async()=>{for(let i=0;i<100;i++){if(settingsDialog.open&&!settingsLoading&&!settingsBusy)return;await new Promise(r=>setTimeout(r,25));}throw Error('Demo settings not ready');})()`);
}
async function saveSettings() {
  await click('#hotkey-apply');await waitSettings();await frame(1100);
  await click('#settings-close');await settingsChrome(false);await frame(550);
}
async function pointOnImage(point) { return js(`(()=>{const c=document.querySelector('#editor-canvas'),b=c.getBoundingClientRect();return{x:b.left+${point.x}*b.width/c.width,y:b.top+${point.y}*b.height/c.height};})()`); }
async function drag(selector,points) {
  const first=points[0];await moveTo(first,5);
  for(let i=0;i<points.length;i++){
    const p=points[i],type=i===0?'pointerdown':i===points.length-1?'pointerup':'pointermove';
    await pointer(p,true);await js(`document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new PointerEvent('${type}',{button:0,pointerId:1,clientX:${p.x},clientY:${p.y},bubbles:true,cancelable:true}))`);await frame(i===points.length-1?550:80);
  }await pointer(cursor);await frame(250);
}
function line(a,b,steps=9) {return Array.from({length:steps},(_,i)=>({x:a.x+(b.x-a.x)*i/(steps-1),y:a.y+(b.y-a.y)*i/(steps-1)}));}
async function imageDrag(a,b,steps=9) {await drag('#editor-canvas',line(await pointOnImage(a),await pointOnImage(b),steps));}
function rgba(image){const pixels=image.toBitmap({scaleFactor:1});if(pixels.length!==width*height*4)throw Error('Unexpected frame dimensions');for(let i=0;i<pixels.length;i+=4){const b=pixels[i];pixels[i]=pixels[i+2];pixels[i+2]=b;}return pixels;}
async function encode() {
  const samples=[];
  for(let i=0;i<frames.length;i+=10){const image=nativeImage.createFromPath(frames[i].file).resize({width:160,height:114});const p=image.toBitmap();for(let j=0;j<p.length;j+=4)samples.push(p[j+2],p[j+1],p[j],255);}
  const palette=quantize(Uint8Array.from(samples),256);
  const gif=GIFEncoder();
  for(let i=0;i<frames.length;i++){
    gif.writeFrame(applyPalette(rgba(nativeImage.createFromPath(frames[i].file)),palette),width,height,{...(i===0?{palette}:{}),delay:frames[i].delay,repeat:0});
  }
  gif.finish();await fs.mkdir(outputDir,{recursive:true});
  const file=path.join(outputDir,'icapture-demo.gif');await fs.writeFile(file,gif.bytes());
  const manifest={file,width,height,frames:frames.length,durationMs:frames.reduce((sum,f)=>sum+f.delay,0),bytes:(await fs.stat(file)).size};
  await fs.writeFile(path.join(framesDir,'manifest.json'),JSON.stringify(manifest,null,2));console.log(JSON.stringify(manifest));
}
async function run(){
  await fs.mkdir(framesDir,{recursive:true});
  win=new BrowserWindow({width:1120,height:800,useContentSize:true,frame:false,show:false,backgroundColor:'#f5f7f8',webPreferences:{offscreen:true,preload:path.join(root,'src/preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  await win.loadFile(path.join(root,'src/index.html'));win.webContents.startPainting();await new Promise(resolve=>setTimeout(resolve,300));await chrome();
  await caption('1','เริ่มจับภาพหน้าจอ','Ctrl + Alt + Shift + S');await pointer({x:820,y:590});await frame(1200);await click('#capture');
  if(!captureRequested)throw Error('Capture button did not activate');
  await win.loadFile(path.join(__dirname,'desktop.html'));await settle();
  const targets=await js(`(()=>{const ids=['priority','highlight-text','private-data','status-target'];return Object.fromEntries(ids.map(id=>{const b=document.getElementById(id).getBoundingClientRect();return[id,{x:b.x,y:b.y,width:b.width,height:b.height}]}))})()`);
  screenImage=await capture();
  await win.loadFile(path.join(root,'src/overlay.html'));await chrome();await caption('2','ลากเลือกเฉพาะพื้นที่ที่ต้องการ');
  for(let i=0;i<100;i++){if(await js(`Boolean(document.querySelector('#screen').naturalWidth)`))break;await settle();}
  await pointer({x:72,y:103});await frame(650);
  const crop={x:78,y:110,width:966,height:580};
  await drag('#selection',line({x:crop.x,y:crop.y},{x:crop.x+crop.width,y:crop.y+crop.height},12));
  if(!selection)throw Error('Crop selection missing');
  const image=screenImage.crop(cropBounds(selection,{width:1120,height:800},screenImage.getSize()));
  for(const b of Object.values(targets)){b.x-=crop.x;b.y-=crop.y;}
  await win.loadFile(path.join(root,'src/index.html'));await chrome();win.webContents.send('image',{url:image.toDataURL(),...image.getSize(),id:1});
  for(let i=0;i<100;i++){if(await js(`document.body.classList.contains('editing')`))break;await settle();}
  await caption('3','วงจุดสำคัญ แล้วเติมลูกศร');await frame(650);await click('[data-tool="rect"]');
  const task=targets.priority;
  await imageDrag({x:task.x-10,y:task.y-7},{x:task.x+task.width+10,y:task.y+task.height+7});
  await click('[data-tool="arrow"]');
  await imageDrag({x:task.x+task.width+115,y:task.y+55},{x:task.x+task.width+20,y:task.y+task.height/2});
  await caption('4','ไฮไลท์แบบปากกา • เลือกสีและความโปร่งใส');await click('[data-tool="highlight"]');
  await click('#highlight-mode');
  await js(`(()=>{const m=document.querySelector('#highlight-mode');m.value='pen';m.dispatchEvent(new Event('change'));document.querySelector('#highlight-size').value='28';document.querySelector('#highlight-size').dispatchEvent(new Event('input'));document.querySelector('#highlight-transparency').value='55';document.querySelector('#highlight-transparency').dispatchEvent(new Event('input'));})()`);
  await frame(800);
  const mark=targets['highlight-text'];await imageDrag({x:mark.x-2,y:mark.y+mark.height/2},{x:mark.x+mark.width+3,y:mark.y+mark.height/2},14);
  await caption('5','เบลอข้อมูลที่ไม่ต้องการเปิดเผย');await click('[data-tool="blur"]');
  const secret=targets['private-data'];await imageDrag({x:secret.x-6,y:secret.y-4},{x:secret.x+secret.width+6,y:secret.y+secret.height+4});
  await js(`setTool('select');selectItem(null)`);await frame(700);
  const editorBefore=await js('JSON.stringify(editorDocument.items)');
  await caption('6','ตั้งค่าคีย์ลัดจากหน้าแต่งภาพ');await click('#open-settings');await waitSettings();await settingsChrome(true);
  await frame(1200);await click('[data-shortcut="F8"]');await frame(900);await saveSettings();
  if(demoShortcut!=='F8')throw Error('Editor shortcut demo failed');
  await caption('7','คลิกขวาที่ไอคอน Tray → ตั้งค่า / เปลี่ยนคีย์ลัด');
  const trayMenu=buildTrayMenu({shortcut:demoShortcut,shortcutReady:true,startCapture:()=>{},showMain:()=>{},showSettings:tab=>win.webContents.send('open-settings',tab),checkUpdates:()=>{},quit:()=>{}});
  const labels=trayMenu.filter(i=>i.label).map(i=>({id:i.id||'quit',label:i.label}));
  await js(`(()=>{const taskbar=document.createElement('div');taskbar.id='demo-taskbar';taskbar.innerHTML='<span>System Tray · จำลอง</span><button id="demo-tray-icon" title="iCapture">▣</button><div id="demo-tray-menu" hidden></div>';document.body.append(taskbar);const menu=taskbar.querySelector('#demo-tray-menu');for(const item of ${JSON.stringify(labels)}){const b=document.createElement('button');b.textContent=item.label;b.id='demo-menu-'+item.id;menu.append(b);}document.querySelector('#demo-tray-icon').onclick=()=>menu.hidden=false;})()`);
  await frame(1000);await click('#demo-tray-icon');await frame(1200);
  await moveTo(await center('#demo-menu-settings'));await pointer(cursor,true);await frame(250);
  trayMenu.find(i=>i.id==='settings').click();await js(`document.querySelector('#demo-taskbar').remove()`);await waitSettings();await settingsChrome(true);await frame(1100);
  await click('#mod-control');await click('#mod-alt');
  await moveTo(await center('#hotkey-key'));await js(`(()=>{const key=document.querySelector('#hotkey-key');key.value='F9';key.dispatchEvent(new Event('change'));})()`);await frame(1100);await saveSettings();
  if(demoShortcut!=='Control+Alt+F9'||editorBefore!==await js('JSON.stringify(editorDocument.items)'))throw Error('Tray shortcut demo lost editor state');
  await caption('8','คีย์ลัดใหม่ใช้ได้ทันที • ภาพที่แต่งยังอยู่ครบ');await frame(1300);
  await caption('9','แต่งเสร็จแล้ว คัดลอกภาพพร้อมรอยวาด','Ctrl + C');await moveTo(await center('#copy'));await frame(1000);
  await pointer(cursor,true);await js(`(()=>{const c=document.querySelector('#editor-canvas');c.focus();c.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC',key:'c',ctrlKey:true,bubbles:true,cancelable:true}));})()`);
  for(let i=0;i<100&&!copiedImage;i++)await settle();if(!copiedImage)throw Error('Edited image was not copied');
  await frame(300);
  await win.loadFile(path.join(__dirname,'chat.html'));await chrome();await caption('10','วางในแชต เอกสาร หรือแอปที่ต้องการ','Ctrl + V');
  await pointer({x:1000,y:690});await frame(1000);await moveTo({x:350,y:510});await frame(400);
  await js(`(()=>{const image=document.querySelector('#pasted');image.src=${JSON.stringify(copiedImage)};image.hidden=false;document.querySelector('#paste-placeholder').hidden=true;document.querySelector('#ready').hidden=false;})()`);await frame(2000);
  await caption('✓','จับภาพ → แต่ง → คัดลอก → วางได้เลย');await pointer({x:1050,y:700});await frame(2000);
  await encode();app.exit(0);
}
app.whenReady().then(run).catch(error=>{console.error(error);app.exit(1);});
