# iCapture 1.0.7

จับภาพ ครอป แต่งภาพ แล้วคัดลอกไปวางได้ทันที โดยไม่ต้องบันทึกไฟล์ก่อน

## ดาวน์โหลดและติดตั้ง

| ไฟล์ | เหมาะสำหรับ |
| --- | --- |
| `iCapture-Setup-1.0.7-Windows-x64.exe` | Windows 64-bit: ตัวติดตั้ง พร้อมไอคอน Desktop / Start Menu |
| `iCapture-Portable-1.0.7-Windows-x64.exe` | Windows 64-bit: เปิดใช้ได้โดยไม่ต้องติดตั้ง |
| `iCapture-1.0.7-macOS-arm64.dmg` | Mac ชิป Apple Silicon (M1, M2, M3 และรุ่นใหม่กว่า) |
| `iCapture-1.0.7-macOS-x64.dmg` | Mac ชิป Intel |
| `SHA256SUMS.txt` | ค่า SHA-256 สำหรับตรวจสอบไฟล์ดาวน์โหลด |

Windows: เปิด Setup แล้วทำตามหน้าจอ หรือเปิด Portable ได้เลย

Mac: เปิด DMG แล้วลาก iCapture ไปไว้ใน Applications จากนั้นอนุญาต Screen Recording ใน System Settings → Privacy & Security แล้วปิดและเปิดแอปใหม่

ไฟล์รุ่นนี้ยังไม่ได้ลงลายเซ็นดิจิทัล/Apple notarization: Windows อาจแสดง SmartScreen ให้ใช้ More info → Run anyway เมื่อยืนยันว่าเป็นไฟล์จากรีโปนี้ บน Mac หากระบบบล็อก ให้ลองคลิกขวาแอป → Open หรือใช้ System Settings → Privacy & Security → Open Anyway

## ความสามารถ

- แคปและครอปหน้าจอ รองรับหลายจอและ DPI สูง
- วาดกรอบ ลูกศร ปากกา ข้อความ และเบลอข้อมูลเฉพาะส่วน
- ไฮไลท์ได้ทั้งแบบพื้นที่และปากกาอิสระ พร้อมเลือกสี ขนาดหัว 4–256 px และความโปร่งใส
- เลือกวัตถุเพื่อย้าย ปรับขนาด แก้ไข และลบ พร้อม Undo/Redo
- Ctrl + ล้อเมาส์เพื่อซูม และ Space ค้างแล้วลากเพื่อเลื่อนภาพ
- Ctrl+C / ⌘+C คัดลอกภาพที่แต่งเสร็จแล้วซ่อนหน้าต่างทันที พร้อมวางในแอปอื่น
- บันทึก PNG ที่ความละเอียดเดิม ไม่มีการอัปโหลดภาพ

ปุ่มลัดแคปเริ่มต้น: **Ctrl + Alt + Shift + S** บน Windows / **⌘ + Option + Shift + S** บน Mac เปลี่ยนปุ่มลัดได้ในแอป

หากมีตัวเก่าเปิดอยู่ ให้เลือก **ออกจาก iCapture** จาก Tray / Menu Bar ก่อนเปิดตัวใหม่

## GIF สาธิตการใช้งาน

![จำลองการแคป แต่งภาพ และคัดลอกไปวางด้วย iCapture](https://raw.githubusercontent.com/phanupongm/icapture/main/docs/media/icapture-demo.gif)

[ดาวน์โหลด GIF](https://github.com/phanupongm/icapture/releases/download/v1.0.7/icapture-demo.gif) · ประมาณ 25 วินาที ใช้หน้าตาแอปจริงและข้อมูลสมมติ ไม่มีการส่งข้อความจริง
