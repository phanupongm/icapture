(function(root) {
  const DEFAULT_SHORTCUT='CommandOrControl+Alt+Shift+S';
  const modifiers=['CommandOrControl','Control','Command','Super','Alt','Shift'];
  const namedKeys=['PrintScreen','Space','Tab','Enter','Backspace','Delete','Insert','Home','End','PageUp','PageDown','Up','Down','Left','Right','Escape','Capslock','Numlock','Scrolllock'];
  const punctuation=['Plus','-','=','[',']',';',"'",',','.','/','\\','`'];
  const numpadKeys=[...Array.from({length:10},(_,i)=>`num${i}`),'numdec','numadd','numsub','nummult','numdiv'];
  const keyGroups=[['ปุ่มฟังก์ชัน',Array.from({length:24},(_,i)=>`F${i+1}`)],['ปุ่มพิเศษ',namedKeys],['ตัวอักษร',Array.from({length:26},(_,i)=>String.fromCharCode(65+i))],['ตัวเลข',Array.from({length:10},(_,i)=>String(i))],['เครื่องหมาย',punctuation],['Numpad',numpadKeys]];
  const keys=keyGroups.flatMap(([,values])=>values);
  const alias={ctrl:'Control',control:'Control',cmd:'Command',command:'Command',cmdorctrl:'CommandOrControl',commandorcontrol:'CommandOrControl',win:'Super',windows:'Super',meta:'Super',super:'Super',option:'Alt',alt:'Alt',shift:'Shift'};
  const keyAlias={return:'Enter',esc:'Escape',arrowup:'Up',arrowdown:'Down',arrowleft:'Left',arrowright:'Right',prtsc:'PrintScreen',prtscn:'PrintScreen',printscreen:'PrintScreen'};
  function normalizeShortcut(value,platform) {
    if(value===null)return null;
    if(typeof value!=='string'||value.length>120||!value.trim())throw Error('กรุณาเลือกปุ่มลัด');
    const parts=value.trim().split('+').map(p=>p.trim());
    const rawKey=parts.pop();
    const key=keyAlias[rawKey.toLowerCase()]||keys.find(k=>k.toLowerCase()===rawKey.toLowerCase());
    const mods=parts.map(p=>alias[p.toLowerCase()]);
    if(!key||mods.some(m=>!m)||new Set(mods).size!==mods.length)throw Error('ชุดปุ่มไม่ถูกต้อง เลือกจากรายการหรือกดบันทึกชุดปุ่มใหม่');
    if(mods.includes('CommandOrControl')&&(mods.includes('Control')||mods.includes('Command'))||mods.includes('Command')&&mods.includes('Super'))throw Error('มีปุ่ม Ctrl/⌘ ซ้ำในชุดปุ่มลัด');
    if(platform==='win32'&&mods.includes('Command'))throw Error('บน Windows ให้ใช้ Win แทน ⌘');
    const singleSafe=/^F(?:[1-9]|1[0-9]|2[0-4])$/.test(key)||key==='PrintScreen';
    if(!mods.length&&!singleSafe)throw Error('ปุ่มนี้ต้องใช้ร่วมกับ Ctrl, Alt, Shift หรือ Win/⌘; F1–F24 และ Print Screen ใช้เดี่ยวได้');
    if(mods.every(m=>m==='Shift')&&!singleSafe&&/^[A-Z0-9]$/.test(key))throw Error('ตัวอักษรและตัวเลขต้องใช้ร่วมกับ Ctrl, Alt หรือ Win/⌘ เพื่อไม่รบกวนการพิมพ์');
    const primary=mods.filter(m=>m!=='Shift');
    const editingModifier=primary.length===1&&['Control','Command','CommandOrControl',...(platform==='darwin'?['Super']:[])].includes(primary[0]);
    if(editingModifier&&(!mods.includes('Shift')&&['C','V','X','A','Z','Y'].includes(key)||mods.includes('Shift')&&key==='Z'))throw Error('ชุดนี้ใช้คัดลอก วาง หรือแก้ไขภาพ กรุณาเลือกชุดอื่น');
    return [...modifiers.filter(m=>mods.includes(m)),key].join('+');
  }
  function shortcutLabel(value,platform) {
    if(!value)return 'ปิดปุ่มลัด';
    const labels={CommandOrControl:platform==='darwin'?'⌘':'Ctrl',Control:'Ctrl',Command:'⌘',Super:platform==='darwin'?'⌘':'Win',Alt:platform==='darwin'?'Option':'Alt',PrintScreen:'Print Screen',Space:'Space',Enter:'Enter',Up:'↑',Down:'↓',Left:'←',Right:'→',Plus:'＋',numdec:'Numpad .',numadd:'Numpad +',numsub:'Numpad −',nummult:'Numpad ×',numdiv:'Numpad ÷'};
    return value.split('+').map(p=>labels[p]||(/^num\d$/.test(p)?`Numpad ${p.slice(3)}`:p)).join(' + ');
  }
  function shortcutFromEvent(event,platform) {
    const codes={PrintScreen:'PrintScreen',Space:'Space',Tab:'Tab',Enter:'Enter',NumpadEnter:'Enter',Backspace:'Backspace',Delete:'Delete',Insert:'Insert',Home:'Home',End:'End',PageUp:'PageUp',PageDown:'PageDown',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Escape:'Escape',CapsLock:'Capslock',NumLock:'Numlock',ScrollLock:'Scrolllock',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',Backquote:'`',NumpadDecimal:'numdec',NumpadAdd:'numadd',NumpadSubtract:'numsub',NumpadMultiply:'nummult',NumpadDivide:'numdiv'};
    const key=/^Key[A-Z]$/.test(event.code)?event.code.slice(3):/^Digit\d$/.test(event.code)?event.code.slice(5):/^Numpad\d$/.test(event.code)?'num'+event.code.slice(6):/^F(?:[1-9]|1[0-9]|2[0-4])$/.test(event.code)?event.code:codes[event.code]||keyAlias[(event.key||'').toLowerCase()];
    if(!key)return null;
    return normalizeShortcut([...(event.ctrlKey?['Control']:[]),...(event.metaKey?[platform==='darwin'?'Command':'Super']:[]),...(event.altKey?['Alt']:[]),...(event.shiftKey?['Shift']:[]),key].join('+'),platform);
  }
  const api={DEFAULT_SHORTCUT,keyGroups,normalizeShortcut,shortcutLabel,shortcutFromEvent};
  if(typeof module!=='undefined')module.exports=api;else root.ShortcutConfig=api;
})(globalThis);
