function buildTrayMenu({shortcut,shortcutReady,startCapture,showMain,showSettings,checkUpdates,updateState,quit}) {
  return [
    {id:'capture',label:'จับภาพหน้าจอ',...(shortcutReady?{accelerator:shortcut,registerAccelerator:false}:{}),click:startCapture},
    {id:'preview',label:'ดูภาพ / บันทึกภาพ',click:showMain},
    {id:'settings',label:'ตั้งค่า / เปลี่ยนคีย์ลัด…',click:()=>showSettings('shortcuts')},
    {id:'updates',label:updateState?.status==='available'?`มีเวอร์ชัน ${updateState.latestVersion} ใหม่…`:'ตรวจสอบอัปเดต…',click:checkUpdates},
    {type:'separator'},
    {label:'ออกจาก iCapture',click:quit}
  ];
}
module.exports={buildTrayMenu};
