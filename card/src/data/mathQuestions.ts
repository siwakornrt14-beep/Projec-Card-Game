import { DeckId, MathQuestion } from '../types/game';

export const MATH_QUESTIONS: MathQuestion[] = [
  {
    "id": 1,
    "deckId": "deck2",
    "category": "C#",
    "question": "คำสั่งใดใช้สำหรับแสดงผลข้อความออกทางหน้าจอคอนโซลพร้อมขึ้นบรรทัดใหม่ในภาษา C#?",
    "choices": [
      "print(\"Hello\");",
      "Console.Write(\"Hello\");",
      "Console.WriteLine(\"Hello\");",
      "System.out.println(\"Hello\");"
    ],
    "correctIndex": 2
  },
  {
    "id": 2,
    "deckId": "deck2",
    "category": "C#",
    "question": "ชนิดข้อมูล (Data Type) ใดใช้เก็บค่าความจริง `true` หรือ `false` ในภาษา C#?",
    "choices": [
      "int",
      "bool",
      "char",
      "string"
    ],
    "correctIndex": 1
  },
  {
    "id": 3,
    "deckId": "deck2",
    "category": "C#",
    "question": "โค้ด C# ต่อไปนี้จะแสดงผลลัพธ์เป็นอะไร?\nint a = 10, b = 3;\nConsole.WriteLine(a % b);",
    "choices": [
      "3",
      "3.33",
      "1",
      "0"
    ],
    "correctIndex": 2
  },
  {
    "id": 4,
    "deckId": "deck2",
    "category": "C#",
    "question": "การประกาศตัวแปรค่าคงที่ (Constant) ที่ไม่สามารถแก้ไขค่าได้ในภาษา C# ต้องใช้คีย์เวิร์ดใด?",
    "choices": [
      "static",
      "const",
      "final",
      "var"
    ],
    "correctIndex": 1
  },
  {
    "id": 5,
    "deckId": "deck2",
    "category": "C#",
    "question": "จากโค้ดต่อไปนี้ ลูป `for` จะทำงานทั้งหมดกี่รอบ?\nfor (int i = 0; i < 5; i++) {\n    Console.Write(i);\n}",
    "choices": [
      "`4` รอบ",
      "`5` รอบ",
      "`6` รอบ",
      "วนลูปไม่รู้จบ"
    ],
    "correctIndex": 1
  },
  {
    "id": 6,
    "deckId": "deck2",
    "category": "C#",
    "question": "หากต้องการแปลงข้อความ `\"25\"` ให้เป็นจำนวนเต็ม `int` ในภาษา C# ข้อใดถูกต้อง?",
    "choices": [
      "int.Parse(\"25\")",
      "(int)\"25\"",
      "string.ToInt(\"25\")",
      "int.Value(\"25\")"
    ],
    "correctIndex": 0
  },
  {
    "id": 7,
    "deckId": "deck2",
    "category": "C#",
    "question": "ในการเขียนโปรแกรมเชิงวัตถุ (OOP) ของ C# คำสั่งใดใช้สำหรับสร้างออบเจกต์ใหม่จากคลาส?",
    "choices": [
      "create",
      "class",
      "new",
      "object"
    ],
    "correctIndex": 2
  },
  {
    "id": 8,
    "deckId": "deck2",
    "category": "C#",
    "question": "โค้ดต่อไปนี้ให้ผลลัพธ์ใด?\nint[] nums = { 4, 8, 12, 16 };\nConsole.WriteLine(nums[2] + nums.Length);",
    "choices": [
      "12",
      "16",
      "20",
      "14"
    ],
    "correctIndex": 1
  },
  {
    "id": 9,
    "deckId": "deck2",
    "category": "HTML",
    "question": "แท็กใดใช้สร้างลิงก์เชื่อมโยงไปยังหน้าเว็บอื่นในภาษา HTML?",
    "choices": [
      "<link>",
      "<a>",
      "<href>",
      "<url>"
    ],
    "correctIndex": 1
  },
  {
    "id": 10,
    "deckId": "deck2",
    "category": "HTML",
    "question": "แอตทริบิวต์ใดของแท็ก `<img>` ที่ใช้ระบุข้อความสำรองเมื่อรูปภาพโหลดไม่ขึ้น?",
    "choices": [
      "src",
      "title",
      "alt",
      "caption"
    ],
    "correctIndex": 2
  },
  {
    "id": 11,
    "deckId": "deck2",
    "category": "HTML",
    "question": "แท็กหัวข้อ (Heading) ใดมีขนาดตัวอักษรใหญ่ที่สุดโดยค่าเริ่มต้น?",
    "choices": [
      "<h6>",
      "<h3>",
      "<h1>",
      "<head>"
    ],
    "correctIndex": 2
  },
  {
    "id": 12,
    "deckId": "deck2",
    "category": "HTML",
    "question": "แท็กใดใช้สำหรับสร้างรายการแบบมีลำดับตัวเลข (1, 2, 3, ...)?",
    "choices": [
      "<ul>",
      "<ol>",
      "<dl>",
      "<list>"
    ],
    "correctIndex": 1
  },
  {
    "id": 13,
    "deckId": "deck2",
    "category": "HTML",
    "question": "ในการสร้างตาราง HTML แท็กใดใช้สำหรับสร้าง \"แถว\" (Row) ของตาราง?",
    "choices": [
      "<td>",
      "<th>",
      "<tr>",
      "<table>"
    ],
    "correctIndex": 2
  },
  {
    "id": 14,
    "deckId": "deck2",
    "category": "HTML",
    "question": "หากต้องการให้ช่องกรอกข้อมูล `<input>` เป็นช่องกรอกรหัสผ่านที่ซ่อนตัวอักษรเป็นจุด ต้องกำหนด `type` เป็นค่าใด?",
    "choices": [
      "type=\"hidden\"",
      "type=\"secret\"",
      "type=\"password\"",
      "type=\"text\""
    ],
    "correctIndex": 2
  },
  {
    "id": 15,
    "deckId": "deck2",
    "category": "HTML",
    "question": "ข้อใดคือโครงสร้างที่ถูกต้องของแท็ก `<input>` ที่บังคับให้ผู้ใช้ต้องกรอกข้อมูลก่อนส่งฟอร์ม?",
    "choices": [
      "<input type=\"text\" must>",
      "<input type=\"text\" required>",
      "<input type=\"text\" validate>",
      "<input type=\"text\" important>"
    ],
    "correctIndex": 1
  },
  {
    "id": 16,
    "deckId": "deck2",
    "category": "Python",
    "question": "ผลลัพธ์ของคำสั่ง `print(2 ** 4)` ในภาษา Python คือข้อใด?",
    "choices": [
      "8",
      "6",
      "16",
      "24"
    ],
    "correctIndex": 2
  },
  {
    "id": 17,
    "deckId": "deck2",
    "category": "Python",
    "question": "คำสั่งใดใช้สำหรับรับค่าข้อความจากผู้ใช้ทางคีย์บอร์ดในภาษา Python?",
    "choices": [
      "scan()",
      "read()",
      "input()",
      "get()"
    ],
    "correctIndex": 2
  },
  {
    "id": 18,
    "deckId": "deck2",
    "category": "Python",
    "question": "โค้ด Python ต่อไปนี้จะแสดงผลลัพธ์เป็นอะไร?\ntext = \"Python\"\nprint(text[1:4])",
    "choices": [
      "Pyt",
      "yth",
      "ytho",
      "tho"
    ],
    "correctIndex": 1
  },
  {
    "id": 19,
    "deckId": "deck2",
    "category": "Python",
    "question": "โครงสร้างข้อมูลใดใน Python ที่ไม่สามารถแก้ไขค่าสมาชิกภายในได้หลังสร้างเสร็จ (Immutable)?",
    "choices": [
      "list",
      "dict",
      "set",
      "tuple"
    ],
    "correctIndex": 3
  },
  {
    "id": 20,
    "deckId": "deck2",
    "category": "Python",
    "question": "คีย์เวิร์ดใดใช้สำหรับประกาศฟังก์ชันในภาษา Python?",
    "choices": [
      "function",
      "func",
      "def",
      "define"
    ],
    "correctIndex": 2
  },
  {
    "id": 21,
    "deckId": "deck2",
    "category": "Python",
    "question": "โค้ดต่อไปนี้จะพิมพ์ค่าใดออกมา?\nnums = [10, 20, 30]\nnums.append(40)\nprint(len(nums))",
    "choices": [
      "3",
      "4",
      "40",
      "100"
    ],
    "correctIndex": 1
  },
  {
    "id": 22,
    "deckId": "deck2",
    "category": "Python",
    "question": "ผลลัพธ์ของ `17 // 5` ในภาษา Python คือข้อใด?",
    "choices": [
      "3.4",
      "3",
      "2",
      "4"
    ],
    "correctIndex": 1
  },
  {
    "id": 23,
    "deckId": "deck2",
    "category": "Python",
    "question": "โค้ดต่อไปนี้จะแสดงผลเป็นอะไร?\nx = 7\nif x > 10:\n    print(\"A\")\nelif x > 5:\n    print(\"B\")\nelse:\n    print(\"C\")",
    "choices": [
      "A",
      "B",
      "C",
      "AB"
    ],
    "correctIndex": 1
  },
  {
    "id": 24,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "ถ้า \\(4x - 5 = 19\\) แล้ว \\(x\\) มีค่าเท่ากับข้อใด?",
    "choices": [
      "4",
      "5",
      "6",
      "7"
    ],
    "correctIndex": 2
  },
  {
    "id": 25,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "เลขฐานสอง `10110₂` มีค่าเท่ากับเท่าใดในระบบเลขฐานสิบ?",
    "choices": [
      "20",
      "22",
      "24",
      "26"
    ],
    "correctIndex": 1
  },
  {
    "id": 26,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "สินค้าราคา 1,200 บาท ลดราคา 15% ต้องจ่ายเงินกี่บาท?",
    "choices": [
      "`1,000` บาท",
      "`1,020` บาท",
      "`1,050` บาท",
      "`1,080` บาท"
    ],
    "correctIndex": 1
  },
  {
    "id": 27,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "ค่าของ \\(2^5 + 3^2 - \\sqrt{49}\\) เท่ากับเท่าใด?",
    "choices": [
      "32",
      "34",
      "36",
      "41"
    ],
    "correctIndex": 1
  },
  {
    "id": 28,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "ถ้าประพจน์ \\(p\\) มีค่าความจริงเป็น จริง (T) และ \\(q\\) เป็น เท็จ (F) แล้ว \\(p \\land (\\neg q)\\) มีค่าความจริงเป็นอะไร?",
    "choices": [
      "จริง (T)",
      "เท็จ (F)",
      "ไม่สามารถระบุได้",
      "เป็นได้ทั้งจริงและเท็จ"
    ],
    "correctIndex": 0
  },
  {
    "id": 29,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "ข้อมูลชุดหนึ่งคือ `12, 15, 18, 21, 24` ค่าเฉลี่ยเลขคณิต (Mean) เท่ากับข้อใด?",
    "choices": [
      "16",
      "17",
      "18",
      "19"
    ],
    "correctIndex": 2
  },
  {
    "id": 30,
    "deckId": "deck2",
    "category": "คณิตศาสตร์",
    "question": "เลขฐานสิบ `45` แปลงเป็นเลขฐานสิบหก (Hexadecimal) ได้ตรงกับข้อใด?",
    "choices": [
      "2B",
      "2C",
      "2D",
      "3D"
    ],
    "correctIndex": 2
  },
  {
    "id": 31,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "หน่วยความจำใดที่ข้อมูลจะสูญหายทันทีเมื่อปิดเครื่องคอมพิวเตอร์ (Volatile Memory)?",
    "choices": [
      "SSD",
      "HDD",
      "RAM",
      "ROM"
    ],
    "correctIndex": 2
  },
  {
    "id": 32,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "หน่วยประมวลผลกลาง (CPU) ประกอบด้วยส่วนสำคัญ 2 ส่วนหลักในสถาปัตยกรรมพื้นฐาน คือข้อใด?",
    "choices": [
      "RAM และ Cache",
      "ALU และ Control Unit (CU)",
      "GPU และ Northbridge",
      "BIOS และ CMOS"
    ],
    "correctIndex": 1
  },
  {
    "id": 33,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "อุปกรณ์เก็บข้อมูลแบบ M.2 NVMe เชื่อมต่อผ่านบัสชนิดใดจึงมีความเร็วสูงกว่า SATA III?",
    "choices": [
      "USB 3.0",
      "PCIe (PCI Express)",
      "IDE",
      "AGP"
    ],
    "correctIndex": 1
  },
  {
    "id": 34,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "หน่วยวัดความเร็วสัญญาณนาฬิกา (Clock Speed) ของ CPU ในปัจจุบันนิยมใช้หน่วยใด?",
    "choices": [
      "Mbps",
      "GHz (Gigahertz)",
      "RPM",
      "Watts"
    ],
    "correctIndex": 1
  },
  {
    "id": 35,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "ถ่านกระดุม (CMOS Battery) บนเมนบอร์ดมีหน้าที่หลักเพื่ออะไร?",
    "choices": [
      "จ่ายไฟให้พัดลม CPU",
      "เลี้ยงหน่วยความจำเก็บค่าตั้งค่า BIOS และนาฬิการะบบเมื่อปิดเครื่อง",
      "เพิ่มความเร็วในการอ่านเขียน RAM",
      "สำรองไฟให้เครื่องทำงานต่อได้ 30 นาทีเมื่อไฟดับ"
    ],
    "correctIndex": 1
  },
  {
    "id": 36,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "หากประกอบคอมพิวเตอร์แล้วเปิดเครื่องไม่ติด พัดลมไม่หมุน ควรตรวจสอบอุปกรณ์ใดเป็นอันดับแรก?",
    "choices": [
      "การ์ดจอ (GPU)",
      "แหล่งจ่ายไฟ (Power Supply / PSU) และสายไฟหลัก 24-pin",
      "ฮาร์ดดิสก์ (HDD)",
      "สาย LAN"
    ],
    "correctIndex": 1
  },
  {
    "id": 37,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "หน่วยความจำ Cache L1, L2, L3 ภายใน CPU มีจุดประสงค์เพื่ออะไร?",
    "choices": [
      "เก็บไฟล์ระบบปฏิบัติการถาวร",
      "พักข้อมูลที่ใช้บ่อยเพื่อลดคอขวดระหว่าง CPU กับ RAM",
      "แสดงผลกราฟิก 3 มิติ",
      "เก็บไดรเวอร์ของอุปกรณ์ต่อพ่วง"
    ],
    "correctIndex": 1
  },
  {
    "id": 38,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "พอร์ตเชื่อมต่อใดสามารถส่งทั้งสัญญาณภาพความละเอียดสูงและสัญญาณเสียงผ่านสายเส้นเดียวกันได้?",
    "choices": [
      "VGA",
      "PS/2",
      "HDMI",
      "RJ-11"
    ],
    "correctIndex": 2
  },
  {
    "id": 39,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "มาตรฐานของหน่วยความจำหลักในคอมพิวเตอร์ยุคใหม่ที่ใช้ไฟต่ำกว่าและมีความเร็วสูงกว่า DDR4 คือข้อใด?",
    "choices": [
      "DDR2",
      "DDR3",
      "DDR5",
      "SDRAM"
    ],
    "correctIndex": 2
  },
  {
    "id": 40,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "ซิลิโคนระบายความร้อน (Thermal Paste) ที่ทาบนกระดอง CPU มีหน้าที่อะไร?",
    "choices": [
      "ยึด CPU ให้ติดกับเมนบอร์ดไม่ให้หลุด",
      "เติมเต็มช่องว่างอากาศขนาดเล็กระหว่าง CPU กับฮีตซิงก์เพื่อถ่ายเทความร้อน",
      "ป้องกันไฟฟ้าสถิตจากพัดลม",
      "เพิ่มแรงดันไฟฟ้าให้ CPU"
    ],
    "correctIndex": 1
  },
  {
    "id": 41,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "สล็อต PCIe x16 บนเมนบอร์ดนิยมใช้ติดตั้งอุปกรณ์ใดมากที่สุด?",
    "choices": [
      "การ์ดจอ (Graphics Card / GPU)",
      "แรม (RAM)",
      "ซีพียู (CPU)",
      "พาวเวอร์ซัพพลาย (PSU)"
    ],
    "correctIndex": 0
  },
  {
    "id": 42,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "เครื่องสำรองไฟ (UPS) ทำหน้าที่หลักอย่างไร?",
    "choices": [
      "เพิ่มความเร็วอินเทอร์เน็ต",
      "สำรองไฟฟ้าและปรับแรงดันไฟเมื่อเกิดไฟตกหรือไฟดับ",
      "ลดอุณหภูมิภายในเคสคอมพิวเตอร์",
      "แปลงสัญญาณอนาล็อกเป็นดิจิทัล"
    ],
    "correctIndex": 1
  },
  {
    "id": 43,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "มาตรฐานฉลาก \"80 PLUS\" บน Power Supply (PSU) บ่งบอกถึงเรื่องใด?",
    "choices": [
      "ความดังของพัดลมไม่เกิน 80 เดซิเบล",
      "ประสิทธิภาพการแปลงพลังงานไฟฟ้าไม่ต่ำกว่า 80%",
      "รองรับการเปิดใช้งานต่อเนื่อง 80 ชั่วโมง",
      "มีสายไฟเชื่อมต่ออย่างน้อย 80 เส้น"
    ],
    "correctIndex": 1
  },
  {
    "id": 44,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "หากเมนบอร์ดแจ้งเตือนเสียงบี๊บ (Beep Code) หลายครั้งและหน้าจอไม่แสดงผล (No Display) มักเกิดจากอุปกรณ์ใดมากที่สุด?",
    "choices": [
      "เมาส์และคีย์บอร์ด",
      "RAM หรือการ์ดจอหลวม/มีปัญหา",
      "สายลำโพง",
      "พอร์ต USB"
    ],
    "correctIndex": 1
  },
  {
    "id": 45,
    "deckId": "deck1",
    "category": "ฮาร์ดแวร์",
    "question": "ระบบเฟิร์มแวร์สมัยใหม่ที่เข้ามาแทนที่ Legacy BIOS โดยรองรับดิสก์ขนาดใหญ่กว่า 2TB และมีหน้าตาแบบกราฟิกคืออะไร?",
    "choices": [
      "MBR",
      "UEFI",
      "NTFS",
      "FAT32"
    ],
    "correctIndex": 1
  },
  {
    "id": 46,
    "deckId": "deck1",
    "category": "IoT",
    "question": "คำว่า IoT ย่อมาจากอะไร?",
    "choices": [
      "Internet of Technology",
      "Internet of Things",
      "Integration of Things",
      "Internal of Telecommunications"
    ],
    "correctIndex": 1
  },
  {
    "id": 47,
    "deckId": "deck1",
    "category": "IoT",
    "question": "บอร์ดไมโครคอนโทรลเลอร์ใดที่มีโมดูล Wi-Fi และ Bluetooth ติดตั้งมาในตัว (Built-in) นิยมใช้ในงาน IoT?",
    "choices": [
      "Arduino Uno R3",
      "ESP32",
      "Arduino Nano",
      "ATmega328P แบบชิปเดี่ยว"
    ],
    "correctIndex": 1
  },
  {
    "id": 48,
    "deckId": "deck1",
    "category": "IoT",
    "question": "เซ็นเซอร์รุ่น DHT11 หรือ DHT22 ใช้สำหรับตรวจวัดค่าใด?",
    "choices": [
      "ความเข้มแสงและเสียง",
      "อุณหภูมิและความชื้นสัมพัทธ์ในอากาศ",
      "ระยะทางด้วยคลื่นอัลตราโซนิก",
      "ความดันลมยาง"
    ],
    "correctIndex": 1
  },
  {
    "id": 49,
    "deckId": "deck1",
    "category": "IoT",
    "question": "โปรโตคอลใดที่ออกแบบมาให้มีขนาดเล็ก (Lightweight) ใช้รูปแบบ Publish/Subscribe และนิยมใช้สื่อสารในระบบ IoT มากที่สุด?",
    "choices": [
      "FTP",
      "MQTT",
      "SMTP",
      "Telnet"
    ],
    "correctIndex": 1
  },
  {
    "id": 50,
    "deckId": "deck1",
    "category": "IoT",
    "question": "ในระบบ MQTT ตัวกลางที่ทำหน้าที่รับข้อความจากผู้ส่ง (Publisher) แล้วกระจายไปยังผู้รับ (Subscriber) เรียกว่าอะไร?",
    "choices": [
      "Router",
      "Broker",
      "Gateway",
      "Compiler"
    ],
    "correctIndex": 1
  },
  {
    "id": 51,
    "deckId": "deck1",
    "category": "IoT",
    "question": "อุปกรณ์ที่ทำหน้าที่เปลี่ยนสัญญาณไฟฟ้าจากไมโครคอนโทรลเลอร์ให้เป็นการกระทำทางกายภาพ (เช่น มอเตอร์, รีเลย์, เซอร์โว) เรียกว่าอะไร?",
    "choices": [
      "Sensor",
      "Actuator",
      "Resistor",
      "Transistor"
    ],
    "correctIndex": 1
  },
  {
    "id": 52,
    "deckId": "deck1",
    "category": "IoT",
    "question": "สัญญาณ PWM (Pulse Width Modulation) มักถูกนำมาใช้ควบคุมอุปกรณ์ใดในงาน IoT?",
    "choices": [
      "การเชื่อมต่อ Wi-Fi",
      "การหรี่ไฟ LED หรือควบคุมความเร็วรอบมอเตอร์/มุม Servo",
      "การอ่านค่า IP Address",
      "การจัดเก็บข้อมูลลง SD Card"
    ],
    "correctIndex": 1
  },
  {
    "id": 53,
    "deckId": "deck1",
    "category": "IoT",
    "question": "เซ็นเซอร์ HC-SR04 ใช้หลักการใดในการวัดระยะทาง?",
    "choices": [
      "คลื่นแสงอินฟราเรด",
      "คลื่นเสียงความถี่สูง (Ultrasonic)",
      "สนามแม่เหล็กไฟฟ้า",
      "ความร้อนจากวัตถุ"
    ],
    "correctIndex": 1
  },
  {
    "id": 54,
    "deckId": "deck1",
    "category": "IoT",
    "question": "หากต้องการให้บอร์ด ESP32 (ไฟเลี้ยง 3.3V / 5V) สั่งเปิด-ปิดปั๊มน้ำไฟฟ้ากระแสสลับ 220V AC ได้อย่างปลอดภัย ควรใช้อุปกรณ์ใดคั่นกลาง?",
    "choices": [
      "ตัวต้านทาน 220 โอห์ม",
      "โมดูลรีเลย์ (Relay Module)",
      "ตัวเก็บประจุ",
      "เซ็นเซอร์ LDR"
    ],
    "correctIndex": 1
  },
  {
    "id": 55,
    "deckId": "deck1",
    "category": "IoT",
    "question": "ในการเขียนโปรแกรม Arduino/ESP32 ฟังก์ชัน `setup()` มีการทำงานอย่างไร?",
    "choices": [
      "ทำงานวนซ้ำไปเรื่อยๆ ตลอดเวลา",
      "ทำงานเพียง 1 ครั้งเมื่อเริ่มต้นเปิดเครื่องหรือรีเซ็ต",
      "ทำงานเฉพาะเมื่อมีข้อมูลจากอินเทอร์เน็ตเข้ามา",
      "ทำงานก่อนปิดเครื่องเท่านั้น"
    ],
    "correctIndex": 1
  },
  {
    "id": 56,
    "deckId": "deck1",
    "category": "IoT",
    "question": "ขา GPIO บนบอร์ด Arduino Uno ที่รับสัญญาณ Analog Input (เช่น A0–A5) มีความละเอียด ADC กี่บิต (ค่า 0 ถึงเท่าใด)?",
    "choices": [
      "8 บิต (0–255)",
      "10 บิต (0–1023)",
      "12 บิต (0–4095)",
      "16 บิต (0–65535)"
    ],
    "correctIndex": 1
  },
  {
    "id": 57,
    "deckId": "deck1",
    "category": "IoT",
    "question": "ตัวต้านทานปรับค่าได้ตามความเข้มแสงที่นิยมใช้ทำระบบเปิด-ปิดไฟอัตโนมัติในบ้านอัจฉริยะ (Smart Home) คือข้อใด?",
    "choices": [
      "PIR Sensor",
      "LDR (Light Dependent Resistor)",
      "MQ-2",
      "Hall Effect Sensor"
    ],
    "correctIndex": 1
  },
  {
    "id": 58,
    "deckId": "deck1",
    "category": "IoT",
    "question": "การสื่อสารแบบอนุกรม (Serial Communication) ระหว่างบอร์ดไมโครคอนโทรลเลอร์กับเซ็นเซอร์ที่ใช้สายสัญญาณเพียง 2 เส้นคือ SDA และ SCL คือโปรโตคอลใด?",
    "choices": [
      "SPI",
      "I2C",
      "UART",
      "CAN"
    ],
    "correctIndex": 1
  },
  {
    "id": 59,
    "deckId": "deck1",
    "category": "IoT",
    "question": "เมื่อต่อหลอด LED เข้ากับขา Digital ของ Arduino/ESP32 ควรต่ออุปกรณ์ใดอนุกรมกับหลอด LED เสมอเพื่อป้องกันหลอดขาด?",
    "choices": [
      "ตัวต้านทาน (Resistor)",
      "ไดโอดเปล่งแสงอีกตัว",
      "มอเตอร์ DC",
      "ลำโพง Buzzer"
    ],
    "correctIndex": 0
  },
  {
    "id": 60,
    "deckId": "deck1",
    "category": "IoT",
    "question": "เทคโนโลยีเครือข่ายไร้สายระยะไกลที่ใช้พลังงานต่ำมาก (LPWAN) เหมาะสำหรับส่งข้อมูลเซ็นเซอร์ทางการเกษตรในพื้นที่กว้างที่ไม่มี Wi-Fi คือข้อใด?",
    "choices": [
      "Bluetooth Classic",
      "LoRa / LoRaWAN",
      "NFC",
      "Infrared"
    ],
    "correctIndex": 1
  },
  {
    "id": 61,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "การเข้าหัวสาย LAN (RJ-45) แบบสายตรง (Straight-Through) ตามมาตรฐาน **T568B** สายคู่ที่ 1 (พิน 1 และ 2) คือสีใด?",
    "choices": [
      "ขาวเขียว - เขียว",
      "ขาวส้ม - ส้ม",
      "ขาวน้ำเงิน - น้ำเงิน",
      "ขาวน้ำตาล - น้ำตาล"
    ],
    "correctIndex": 1
  },
  {
    "id": 62,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "สายคู่บิดเกลียว (UTP) ประเภทใดที่รองรับความเร็วระดับ Gigabit Ethernet (1000 Mbps / 1 Gbps) ขึ้นไปได้อย่างมาตรฐานในปัจจุบัน?",
    "choices": [
      "Cat 3",
      "Cat 5",
      "Cat 5e หรือ Cat 6",
      "สายโทรศัพท์ 2 คอร์"
    ],
    "correctIndex": 2
  },
  {
    "id": 63,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "คำสั่งใดใน Windows Command Prompt ใช้ทดสอบว่าเครื่องของเราสามารถติดต่อสื่อสารกับอุปกรณ์ปลายทางหรือ IP เป้าหมายได้หรือไม่?",
    "choices": [
      "ipconfig",
      "ping",
      "dir",
      "cls"
    ],
    "correctIndex": 1
  },
  {
    "id": 64,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หากต้องการตรวจสอบหมายเลข IP Address, Subnet Mask และ Default Gateway ของเครื่อง Windows ควรใช้คำสั่งใด?",
    "choices": [
      "ping /all",
      "ipconfig",
      "netstat",
      "tracert"
    ],
    "correctIndex": 1
  },
  {
    "id": 65,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "เมื่อเครื่องลูกข่ายเชื่อมต่อเข้า Wi-Fi แล้วได้รับ IP Address เป็น `169.254.x.x` (APIPA) แสดงว่าเกิดปัญหาใด?",
    "choices": [
      "ได้รับ IP ความเร็วสูงพิเศษ",
      "เครื่องไม่สามารถติดต่อ DHCP Server เพื่อขอรับ IP Address ได้",
      "สายไฟเบอร์ออปติกขาดที่ต้นทาง",
      "รหัสผ่าน Wi-Fi ถูกต้องแต่ความเร็วช้า"
    ],
    "correctIndex": 1
  },
  {
    "id": 66,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "บริการใดทำหน้าที่แจกจ่ายหมายเลข IP Address, Subnet Mask และ Gateway ให้กับอุปกรณ์ในเครือข่ายโดยอัตโนมัติ?",
    "choices": [
      "DNS",
      "DHCP",
      "HTTP",
      "FTP"
    ],
    "correctIndex": 1
  },
  {
    "id": 67,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หากเครื่องคอมพิวเตอร์สามารถ `ping 8.8.8.8` ได้สำเร็จ แต่ไม่สามารถเข้าเว็บไซต์ `www.google.com` ผ่านเบราว์เซอร์ได้ ปัญหาน่าจะอยู่ที่ส่วนใดมากที่สุด?",
    "choices": [
      "การ์ดจอเสีย",
      "การตั้งค่า DNS Server มีปัญหา",
      "สาย LAN ขาด",
      "สวิตช์ (Switch) ปิดอยู่"
    ],
    "correctIndex": 1
  },
  {
    "id": 68,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หมายเลข IP ใดต่อไปนี้เป็น **Private IP Address** ที่ใช้ภายในวง LAN (ไม่ใช่ออกอินเทอร์เน็ตโดยตรง)?",
    "choices": [
      "8.8.8.8",
      "192.168.1.50",
      "172.64.10.1",
      "1.1.1.1"
    ],
    "correctIndex": 1
  },
  {
    "id": 69,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "อุปกรณ์ใดทำหน้าที่เชื่อมต่อเครือข่ายต่างวง (เช่น ระหว่างวง LAN ภายในบ้านกับอินเทอร์เน็ตภายนอก) และหาเส้นทางส่งข้อมูล?",
    "choices": [
      "Hub",
      "Switch (Layer 2)",
      "Router",
      "Repeater"
    ],
    "correctIndex": 2
  },
  {
    "id": 70,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "ค่า **Default Gateway** ที่ตั้งค่าบนเครื่องคอมพิวเตอร์ในวง LAN ปกติจะชี้ไปยังหมายเลข IP ของอุปกรณ์ใด?",
    "choices": [
      "เครื่องพิมพ์ (Printer)",
      "Router ของวงเครือข่ายนั้น",
      "เครื่องคอมพิวเตอร์ของเพื่อนข้างๆ",
      "เว็บเซิร์ฟเวอร์ของ Google"
    ],
    "correctIndex": 1
  },
  {
    "id": 71,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "Subnet Mask `255.255.255.0` (หรือ `/24`) ใน 1 วงเครือข่าย สามารถรองรับหมายเลข IP สำหรับเครื่องลูกข่าย (Usable Host) ได้สูงสุดกี่เครื่อง?",
    "choices": [
      "`256` เครื่อง",
      "`255` เครื่อง",
      "`254` เครื่อง",
      "`128` เครื่อง"
    ],
    "correctIndex": 2
  },
  {
    "id": 72,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หากต้องการขยายช่องเสียบสาย LAN (RJ-45) ในห้องปฏิบัติการคอมพิวเตอร์จาก 1 ช่อง เป็น 24 ช่อง ควรเลือกใช้อุปกรณ์ใด?",
    "choices": [
      "Access Point",
      "Network Switch",
      "Modem",
      "Firewall"
    ],
    "correctIndex": 1
  },
  {
    "id": 73,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หมายเลขใดเป็น Address ที่ใช้ระบุตัวตนของฮาร์ดแวร์การ์ดแลน (NIC) ที่ติดมากับอุปกรณ์ตั้งแต่โรงงาน (Physical Address)?",
    "choices": [
      "IP Address",
      "MAC Address",
      "Port Number",
      "Subnet Mask"
    ],
    "correctIndex": 1
  },
  {
    "id": 74,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "คำสั่งใดใช้ติดตามเส้นทาง (Hop) ของแพ็กเกตว่าผ่าน Router ตัวใดบ้างกว่าจะถึงปลายทาง?",
    "choices": [
      "ipconfig /release",
      "`tracert` (บน Windows) / `traceroute` (บน Linux)",
      "mkdir",
      "tasklist"
    ],
    "correctIndex": 1
  },
  {
    "id": 75,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "ข้อใดคือข้อแตกต่างหลักระหว่างสัญญาณ Wi-Fi คลื่นความถี่ **2.4 GHz** กับ **5 GHz**?",
    "choices": [
      "2.4 GHz ส่งข้อมูลเร็วกว่า 5 GHz เสมอ",
      "5 GHz ส่งข้อมูลได้เร็วกว่าและกวนน้อยกว่า แต่ระยะทะลุสิ่งกีดขวางสั้นกว่า 2.4 GHz",
      "5 GHz ทะลุกำแพงคอนกรีตได้ไกลกว่า 2.4 GHz",
      "2.4 GHz ใช้เชื่อมต่อสาย LAN เท่านั้น"
    ],
    "correctIndex": 1
  },
  {
    "id": 76,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "มาตรฐานการเข้ารหัสความปลอดภัยของ Wi-Fi ที่ปลอดภัยและแนะนำให้ใช้ในปัจจุบันคือข้อใด?",
    "choices": [
      "WEP",
      "Open (ไม่ใส่รหัส)",
      "WPA2 / WPA3",
      "MAC Filtering อย่างเดียว"
    ],
    "correctIndex": 2
  },
  {
    "id": 77,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "อุปกรณ์ใดทำหน้าที่กระจายสัญญาณไร้สาย (Wi-Fi) โดยรับสาย LAN จาก Switch/Router มาปล่อยเป็น Wi-Fi?",
    "choices": [
      "Access Point (AP)",
      "Patch Panel",
      "Crimping Tool",
      "Network Tester"
    ],
    "correctIndex": 0
  },
  {
    "id": 78,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "สายสัญญาณชนิดใดส่งข้อมูลด้วยแสง มีระยะทางไกลมากเป็นกิโลเมตร และไม่ถูกรบกวนจากคลื่นแม่เหล็กไฟฟ้า?",
    "choices": [
      "Coaxial",
      "UTP Cat 5e",
      "Fiber Optic (ใยแก้วนำแสง)",
      "STP Cat 6"
    ],
    "correctIndex": 2
  },
  {
    "id": 79,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "เครื่องมือใดใช้ตรวจสอบว่าสาย LAN ที่เข้าหัว RJ-45 เสร็จแล้วเรียงเส้นถูกต้องครบทั้ง 8 เส้นและไม่มีสายขาดใน?",
    "choices": [
      "คีมย้ำหัว (Crimping Tool)",
      "เครื่องทดสอบสายแลน (LAN Cable Tester)",
      "มัลติมิเตอร์วัดไฟบ้าน",
      "ตัวปอกสาย (Wire Stripper)"
    ],
    "correctIndex": 1
  },
  {
    "id": 80,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หากตั้งค่า IP แบบ Static ให้เครื่อง A เป็น `192.168.1.10` และเครื่อง B เป็น `192.168.1.10` ในวง LAN เดียวกัน จะเกิดอะไรขึ้น?",
    "choices": [
      "ความเร็วเน็ตเพิ่มขึ้น 2 เท่า",
      "เกิดปัญหา IP Conflict (IP ชนกัน) ทำให้ใช้งานเครือข่ายไม่ได้หรือหลุดบ่อย",
      "ทั้งสองเครื่องรวมเป็นเครื่องเดียวกัน",
      "Router จะเปลี่ยนเป็น Switch อัตโนมัติ"
    ],
    "correctIndex": 1
  },
  {
    "id": 81,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หมายเลขพอร์ต (Port) มาตรฐานของโปรโตคอล **HTTPS** (เว็บที่เข้ารหัส SSL/TLS) คือพอร์ตใด?",
    "choices": [
      "21",
      "80",
      "443",
      "3306"
    ],
    "correctIndex": 2
  },
  {
    "id": 82,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หมายเลขพอร์ตมาตรฐานของ **SSH** (Secure Shell) สำหรับรีโมตเข้าไปตั้งค่าเซิร์ฟเวอร์หรืออุปกรณ์เครือข่ายอย่างปลอดภัยคือพอร์ตใด?",
    "choices": [
      "22",
      "23",
      "25",
      "53"
    ],
    "correctIndex": 0
  },
  {
    "id": 83,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "เทคโนโลยี **PoE (Power over Ethernet)** บน Switch มีประโยชน์อย่างไรในงานติดตั้งจริง?",
    "choices": [
      "เพิ่มความเร็วสาย LAN เป็น 100 Gbps",
      "จ่ายกระแสไฟฟ้าไปพร้อมกับสาย LAN เพื่อเลี้ยงกล้อง IP Camera หรือ Access Point ได้โดยไม่ต้องเดินปลั๊กไฟเพิ่ม",
      "ป้องกันไวรัสคอมพิวเตอร์",
      "แปลงสาย LAN ให้เป็นสาย Fiber Optic"
    ],
    "correctIndex": 1
  },
  {
    "id": 84,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "ฟังก์ชัน **Port Forwarding** บน Router ใช้ทำอะไร?",
    "choices": [
      "บล็อกเว็บไซต์ที่ไม่เหมาะสมทั้งหมด",
      "ส่งต่อการเชื่อมต่อจากอินเทอร์เน็ตภายนอกที่เข้ามาทางพอร์ตที่กำหนด ไปยังเครื่องเซิร์ฟเวอร์ภายในวง LAN",
      "เปลี่ยนชื่อ Wi-Fi (SSID) อัตโนมัติ",
      "ล้างแคชของเบราว์เซอร์"
    ],
    "correctIndex": 1
  },
  {
    "id": 85,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "หากต้องการแบ่งเครือข่ายทางกายภาพบน Switch ตัวเดียวออกเป็นหลายวงเสมือนแยกจากกัน (เช่น วงแผนกบัญชี กับวงนักเรียน) ควรใช้เทคโนโลยีใด?",
    "choices": [
      "VPN",
      "VLAN (Virtual LAN)",
      "NAT",
      "ARP"
    ],
    "correctIndex": 1
  },
  {
    "id": 86,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "คำสั่งใดใช้สำหรับทดสอบและสอบถามข้อมูลจาก DNS Server เพื่อดูว่าชื่อโดเมนนี้แปลงเป็น IP ใด?",
    "choices": [
      "nslookup",
      "format",
      "chkdsk",
      "netsh wlan"
    ],
    "correctIndex": 0
  },
  {
    "id": 87,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "กลไก **NAT (Network Address Translation)** บน Router มีหน้าที่สำคัญอย่างไร?",
    "choices": [
      "แปลง Private IP ภายในวง LAN ให้สามารถใช้ Public IP ร่วมกันเพื่อออกอินเทอร์เน็ตได้",
      "เข้ารหัสไฟล์ในฮาร์ดดิสก์",
      "สุ่มรหัสผ่าน Wi-Fi ใหม่ทุกวัน",
      "ตรวจสอบความเร็วพัดลม Router"
    ],
    "correctIndex": 0
  },
  {
    "id": 88,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "เมื่อเข้าหน้าเว็บตั้งค่า Router ผ่านเบราว์เซอร์ (เช่น `http://192.168.1.1`) สิ่งแรกที่ควรเปลี่ยนเพื่อความปลอดภัยหลังติดตั้งเสร็จคืออะไร?",
    "choices": [
      "สีของหลอดไฟ LED บน Router",
      "รหัสผ่านผู้ดูแลระบบ (Admin Password) และรหัสผ่าน Wi-Fi จากค่าโรงงาน",
      "ปิดการใช้งาน DHCP",
      "ถอดสายอากาศออก"
    ],
    "correctIndex": 1
  },
  {
    "id": 89,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "คำสั่ง `ipconfig /release` ตามด้วย `ipconfig /renew` บน Windows ใช้แก้ปัญหาในสถานการณ์ใด?",
    "choices": [
      "คืนค่า IP เดิมและขอรับ IP Address ใหม่จาก DHCP Server",
      "ลบไฟล์ขยะในเครื่อง",
      "อัปเดตไดรเวอร์การ์ดจอ",
      "รีสตาร์ตระบบปฏิบัติการ"
    ],
    "correctIndex": 0
  },
  {
    "id": 90,
    "deckId": "deck3",
    "category": "ระบบเครือข่าย",
    "question": "อุปกรณ์หรือซอฟต์แวร์ใดทำหน้าที่ตรวจสอบและคัดกรองทราฟฟิกเครือข่ายขาเข้า-ขาออก ตามกฎความปลอดภัย (Allow/Deny) เพื่อป้องกันการบุกรุก?",
    "choices": [
      "Repeater",
      "Firewall",
      "Hub",
      "Media Converter"
    ],
    "correctIndex": 1
  }
];

export function getRandomQuestion(deckId?: DeckId): MathQuestion {
  const pool = deckId ? MATH_QUESTIONS.filter((q) => q.deckId === deckId) : MATH_QUESTIONS;
  const activePool = pool.length > 0 ? pool : MATH_QUESTIONS;
  const idx = Math.floor(Math.random() * activePool.length);
  return activePool[idx];
}
