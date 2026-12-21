# เรือนอาถรรพ์ (RUAN ATHAN) — 3D Thai Horror Ghost Hunting

เกม 3D ล่าท้าผีบ้านไม้ไทยโบราณสไตล์วัยรุ่น (**Zero-Tech Occult Investigation**) บนเบราว์เซอร์ด้วย **Three.js + TypeScript + Vite** — สืบหาชนิดผีจากปรากฏการณ์อาถรรพ์โดยใช้ของขลังและความเชื่อไทยล้วนๆ (ไม่ใช้เครื่องมือไฮเทค)

## ฟีเจอร์หลัก
- **บ้านไม้ร้างไทย 6 ห้อง + ลานศาลพระภูมิ & ดงกล้วย:** ห้องโถงกลาง, ห้องพระเก่า, ห้องนอนยาย (มีเก้าอี้โยก), ห้องครัวโบราณ, ห้องเก็บของเก่า, และชานหลังบ้าน
- **ของขลังไทย 6 ชิ้น (ปุ่ม `1–6`):**
  1. **ตะเกียงน้ำมัน** — แสงสว่างประจำตัว เปลวไฟจะสั่นเปลี่ยนสีเขียวเย็นยะเยือกหรือดับเองเมื่อเจอผีบางตน
  2. **ธูป 3 ดอก** — ปักในห้องเพื่อจับพลังวิญญาณ (ควันม้วนเป็นเกลียว/เปลี่ยนสีเขียว-แดง)
  3. **ขันน้ำมนต์** — วางในห้องเพื่อสังเกตว่าน้ำเดือดปุดๆ หรือเปลี่ยนเป็นสีดำคล้ำ
  4. **แป้งฝุ่น & ข้าวสารเสก** — โรยลงพื้นไม้เพื่อตรวจหารอยเท้าผีและข้าวสารกระเด็น
  5. **กระจกโบราณ / ก้มมองลอดหว่างขา (คลิกขวาค้าง)** — มองเห็นดวงไฟและเงาวิญญาณที่ตาเปล่ามองไม่เห็น
  6. **ผ้ายันต์แดง** — กางเขตป้องกันบนพื้น หรือชูขึ้นเพื่อขับไล่ผีขณะออกล่า (Hunt)
- **ผีไทย 6 ตนที่มีเอกลักษณ์และหลักฐาน 3 อย่างไม่ซ้ำกัน:** ผีกระสือ, ผีนางตานี, ผีปอบ, ผีตายโหง, ผีกุมาร, และผีนางรำ
- **สมุดบันทึกหมอผี (`J` หรือ `Tab`):** ติ๊กหลักฐานที่เจอเพื่อตัดช้อยส์ผีอัตโนมัติและส่งคำตอบ
- **รองรับการเล่นบนมือถือ (iOS / Android ทั้งแนวตั้งและแนวนอน):** จอยสติ๊กฝั่งซ้ายควบคุมการเดิน/วิ่ง, ปัดนิ้วฝั่งขวาหันกล้อง, ปุ่มด้านขวาสำหรับใช้ของขลัง/เปิดประตู/ส่องกระจก และแตะเปลี่ยนของขลังหรือเปิดสมุดบันทึกได้ทันที
- **โครงสร้างพร้อมรองรับ Co-op สูงสุด 4 คนในอนาคต:** แยก `MultiplayerReadyGameState` (`players`, `ghostId`, `hauntedRoom`, `checkedEvidence`) ไว้อย่างชัดเจน โดยเวอร์ชันแรกเล่นคนเดียวได้ลื่นๆ บน GitHub Pages

## วิธีรันในเครื่อง
```bash
npm install
npm run dev
```

## การ Build และ Deploy บน GitHub Pages
```bash
npm run build
```
โปรเจกต์มีไฟล์ `.github/workflows/deploy.yml` พร้อมใช้งาน สามารถเปิดใช้งาน GitHub Pages (เลือก Source เป็น **GitHub Actions**) ใน Settings ของ Repository เพื่อให้เผยแพร่อัตโนมัติทุกครั้งที่ push ไปที่ branch `main`

## เครดิตโมเดล 3D (Credits)
- This work is based on **"Thai ghost jar หม้อแม่นาค"** (https://sketchfab.com/3d-models/thai-ghost-jar-65f50a38e11f4122b688da7bbf938746) by **N0M4DXII** (https://sketchfab.com/n0madxii) licensed under CC-BY-NC-SA-4.0 (http://creativecommons.org/licenses/by-nc-sa/4.0/).
- This work is based on **"glass"** (https://sketchfab.com/3d-models/glass-91535afacf004ff8b9bb5db7c1641441) by **momechen** (https://sketchfab.com/momechen) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Human Left hand 3d model free"** (https://sketchfab.com/3d-models/human-left-hand-3d-model-free-429c60007456450c82df9b3481a79b93) by **iGauravRajput** (https://sketchfab.com/iGauravRajput) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Buddha Sculpture - Wood"** (https://sketchfab.com/3d-models/buddha-sculpture-wood-1f640d1acdef4abbb45688c4c1d16610) by **Aron Mimietz** (https://sketchfab.com/Aron_Mimietz) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"incense bowl"** (https://sketchfab.com/3d-models/incense-bowl-b90292f9aef442b0b4297cfc3dbef2e3) by **GGslam** (https://sketchfab.com/GGslam) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Radio"** (https://sketchfab.com/3d-models/radio-7de6b0253213455b875b2de72830c467) by **ayaghoniem** (https://sketchfab.com/ayaghoniem) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Thai Classic Dolls"** (https://sketchfab.com/3d-models/thai-classic-dolls-bd6b8dcee21a46e5a8216465df404569) by **Y.Katsumata** (https://sketchfab.com/Y.Katsumata) licensed under CC-BY-NC-SA-4.0 (http://creativecommons.org/licenses/by-nc-sa/4.0/).
- This work is based on **"wardrobe antique"** (https://sketchfab.com/3d-models/wardrobe-antique-b003c56eb67e487d93c7cdc83497a5ba) by **lagesnpiet** (https://sketchfab.com/lagesnpiet) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Bowl"** (https://sketchfab.com/3d-models/bowl-7aae42d34c45432391eeae1a6b4069cb) by **Världskulturmuseerna** (https://sketchfab.com/varldskulturmuseerna) licensed under CC0-1.0.
- This work is based on **"Silver Handmirror"** (https://sketchfab.com/3d-models/silver-handmirror-4db73a160737479b9f345375b9c3d792) by **Asylum Nox** (https://sketchfab.com/peter.pottiez) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Sack_v2"** (https://sketchfab.com/3d-models/sack-v2-74f60f70effb486faf645519b3dae1a9) by **TheDrone** (https://sketchfab.com/thedrone) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Old Dirty Bed"** (https://sketchfab.com/3d-models/old-dirty-bed-336a28ed33f14b9684bc38ce8796e681) by **Pinos** (https://sketchfab.com/PauloWardson) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Treasure Box 3D Scanned Old Antique Chest"** (https://sketchfab.com/3d-models/treasure-box-3d-scanned-old-antique-chest-333ad93534e848d58ffc2f4fa8471207) by **iontrades** (https://sketchfab.com/iontrades) licensed under CC-BY-NC-SA-4.0 (http://creativecommons.org/licenses/by-nc-sa/4.0/).
- This work is based on **"Buddhist monk in orange robes"** (https://sketchfab.com/3d-models/buddhist-monk-in-orange-robes-579b84eaed8e42f4ba08d1be6100d8f3) by **restore50** (https://sketchfab.com/restore50) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Ascetic in White Dhoti"** (https://sketchfab.com/3d-models/ascetic-in-white-dhoti-8d125f0b78874931b09191470704e366) by **ravitejareddy9381** (https://sketchfab.com/ravitejareddy9381) licensed under Sketchfab Standard.
- This work is based on **"เศียรพระฤาษี"** (https://sketchfab.com/3d-models/307153aeb6df43609caf8e7aea17892c) by **VR Siam** (https://sketchfab.com/saenpich) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Golden Pedestal Tray"** (https://sketchfab.com/3d-models/golden-pedestal-tray-b89ed9d2483c48ed8b81566b6ace8d9f) by **roongrot1987** (https://sketchfab.com/roongrot1987) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Thailand Garland"** (https://sketchfab.com/3d-models/thailand-garland-d73ea149a8bb43f8a72e1a37e3064d24) by **Wicxes** (https://sketchfab.com/Wicxes) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- This work is based on **"Flower Deccor 3d model"** (https://sketchfab.com/3d-models/flower-deccor-3d-model-f262852f857a49bfbec5070651879678) by **aakash Chetty** (https://sketchfab.com/233211) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
- Sound design: **Parallel Minds** (*WRONG ROOM — Free Horror Sound Effects*, https://parallel-minds.studio).
