import type { EvidenceDefinition, GhostDefinition, MapId, RoomBounds, ToolId } from './types';

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  icon: string;
  badge: string;
}

export const MAPS: MapDefinition[] = [
  {
    id: 'house',
    name: 'เรือนไม้ร้างท้ายสวนกล้วย',
    subtitle: 'บ้านไม้สักโบราณ 6 ห้อง • หิ้งพระ • ผีถ้วยแก้ว • ดงกล้วยหลังเรือน',
    icon: '🏚️',
    badge: 'ด่าน 1',
  },
  {
    id: 'temple',
    name: 'ศาลาวัดร้าง & เมรุเก่า',
    subtitle: 'ศาลาสวดอภิธรรม • โบสถ์พระประธาน • ห้องเก็บโลง • เมรุเผาศพ • ป่าช้าหลังวัด',
    icon: '🛕',
    badge: 'ด่าน 2',
  },
];

export function getMapById(id: MapId): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}

export const TOOL_ORDER: ToolId[] = [
  'lantern',
  'incense',
  'holy_water',
  'powder',
  'mirror',
  'yant',
];

export const EVIDENCES: EvidenceDefinition[] = [
  {
    id: 'incense_spiral',
    name: 'ควันธูปม้วน / ไหม้ผิดปกติ',
    shortName: 'ควันธูปม้วน',
    toolHint: 'ธูป 3 ดอก [2]',
    description: 'ควันธูปเปลี่ยนสีเขียว-แดง ม้วนเป็นเกลียว หรือไหม้ลุกวูบในห้องผีสิง',
  },
  {
    id: 'holy_water_boil',
    name: 'น้ำมนต์เดือด / เปลี่ยนสีดำ',
    shortName: 'น้ำมนต์เดือด',
    toolHint: 'ขันน้ำมนต์ [3]',
    description: 'น้ำในขันเกิดฟองเดือดปุดๆ มีไอลอย หรือเปลี่ยนเป็นสีดำคล้ำเมื่อผีอยู่ใกล้',
  },
  {
    id: 'powder_prints',
    name: 'รอยเท้าบนแป้ง / ข้าวสารกระเด็น',
    shortName: 'รอยเท้าบนแป้ง',
    toolHint: 'แป้ง/ข้าวสาร [4]',
    description: 'เกิดรอยเท้าประหลาดบนผงแป้ง หรือข้าวสารเสกดีดกระจายเมื่อผีเคลื่อนผ่าน',
  },
  {
    id: 'mirror_vision',
    name: 'เงาอาถรรพ์ผ่านกระจก / ลอดหว่างขา',
    shortName: 'เงาผ่านกระจก',
    toolHint: 'กระจกโบราณ [5] / คลิกขวา',
    description: 'ส่องกระจกโบราณหรือก้มมองลอดหว่างขาแล้วเห็นดวงไฟหรือเงาวิญญาณลอยอยู่',
  },
  {
    id: 'flame_blue',
    name: 'เปลวตะเกียงสีเขียว / ดับวูบเอง',
    shortName: 'ไฟตะเกียงเขียว',
    toolHint: 'ตะเกียงน้ำมัน [1]',
    description: 'เปลวไฟในตะเกียงสั่นรุนแรง เปลี่ยนเป็นสีฟ้าอมเขียวเย็นยะเยือก หรือดับพรึบเอง',
  },
  {
    id: 'poltergeist',
    name: 'ข้าวของขยับ / เก้าอี้โยกเอง',
    shortName: 'ข้าวของขยับ',
    toolHint: 'สังเกตการณ์รอบห้อง',
    description: 'เก้าอี้โยกเองโดยไม่มีลม เสียงเคาะประตู ลากเก้าอี้ หรือของหล่นในห้องผีสิง',
  },
];

export const GHOSTS: GhostDefinition[] = [
  {
    id: 'krasue',
    name: 'ผีกระสือ',
    title: 'วิญญาณแสงเรืองรองยามค่ำคืน',
    modelFile: 'assets/models/ghost_krasue.glb',
    modelScale: 0.9,
    floatHeight: 1.55,
    tintColor: 0x6dff9b,
    evidence: ['mirror_vision', 'flame_blue', 'holy_water_boil'],
    huntSanityThreshold: 55,
    huntSpeed: 2.85,
    activityRate: 1.0,
    lore: 'ลอยได้กลางอากาศจึงไม่ทิ้งรอยเท้าบนพื้น มีแสงวูบวาบสีเขียวอมแดงเห็นชัดเมื่อมองผ่านกระจกหรือลอดหว่างขา',
    behaviorHint: 'ลอยเงียบไร้เสียงฝีเท้าแม้ขณะออกล่า ไม่ทิ้งรอยเท้าบนแป้ง มีแสงเขียว-แดงเรืองวูบวาบ และทำให้น้ำมนต์ขุ่นดำ',
  },
  {
    id: 'nang_tani',
    name: 'ผีนางตานี',
    title: 'พรายสาวแห่งดงกล้วยตานี',
    modelFile: 'assets/models/ghost_mohini.glb',
    modelScale: 1.0,
    floatHeight: 0.0,
    tintColor: 0x86e8b8,
    evidence: ['incense_spiral', 'mirror_vision', 'flame_blue'],
    huntSanityThreshold: 48,
    huntSpeed: 2.55,
    activityRate: 0.95,
    lore: 'นางพรายชุดขาวห่มสไบที่แฝงตัวใกล้มุมบ้านและดงกล้วย มักปรากฏเพียงเงาสะท้อนในกระจกและทำให้ควันธูปม้วนผิดธรรมชาติ',
    behaviorHint: 'ชอบโผล่เป็นเงามืดจ้องตามมุมห้องแล้วหายวับ ชอบดับไฟและกระซิบข้างหู ไม่ค่อยโยนของหนัก',
  },
  {
    id: 'phi_pop',
    name: 'ผีปอบ',
    title: 'อสุรกายผู้หิวกระหาย',
    modelFile: 'assets/models/ghost_stranger.glb',
    modelScale: 1.0,
    floatHeight: 0.0,
    tintColor: 0xd15b4b,
    evidence: ['powder_prints', 'holy_water_boil', 'poltergeist'],
    huntSanityThreshold: 62,
    huntSpeed: 3.15,
    activityRate: 1.2,
    lore: 'วิญญาณร้ายที่สิงสู่และออกหาของสดยามดึก เคลื่อนไหวหนักหน่วงทิ้งรอยเท้าชัดเจน และทำให้น้ำมนต์เดือดพล่าน',
    behaviorHint: 'เสียงหอบหายใจและฝีเท้าหนักหน่วง วิ่งไล่ไวขึ้นมากเมื่อเหยื่อขวัญต่ำหรืออยู่แถวห้องครัว',
  },
  {
    id: 'phi_tai_hong',
    name: 'ผีตายโหง',
    title: 'วิญญาณอาฆาตแรงกล้า',
    modelFile: 'assets/models/ghost_watcher.glb',
    modelScale: 1.05,
    floatHeight: 0.0,
    tintColor: 0xff4938,
    evidence: ['incense_spiral', 'powder_prints', 'holy_water_boil'],
    huntSanityThreshold: 70,
    huntSpeed: 3.3,
    activityRate: 1.35,
    lore: 'ดวงจิตที่ตายผิดธรรมชาติ มีแรงอาฆาตสูงมาก ออกล่าเร็วกว่าผีตนอื่น ต้องพกผ้ายันต์ไว้ป้องกันตัวเสมอ',
    behaviorHint: 'ดุร้ายที่สุด กระแทกประตูและทิ้งรอยฝ่ามือเปื้อนเลือด ยิ่งอาละวาดหนักหากไม่ไหว้ขอขมาเจ้าที่ก่อนเข้าเรือน',
  },
  {
    id: 'kuman',
    name: 'ผีกุมาร',
    title: 'วิญญาณเด็กเร่ร่อนในเรือนเก่า',
    modelFile: 'assets/models/ghost_mae.glb',
    modelScale: 0.68,
    floatHeight: 0.0,
    tintColor: 0x99d6ff,
    evidence: ['powder_prints', 'poltergeist', 'flame_blue'],
    huntSanityThreshold: 45,
    huntSpeed: 2.95,
    activityRate: 1.3,
    lore: 'วิญญาณเด็กที่ขี้เล่นแต่ชวนขนลุก ชอบโยกเก้าอี้ เคาะประตู ดับไฟตะเกียง และทิ้งรอยเท้าเล็กๆ บนผงแป้ง',
    behaviorHint: 'ซนมาก ชอบหัวเราะเด็ก เปิดวิทยุ โยกเก้าอี้ และมีเสียงฝีเท้าซอยถี่เล็กๆ แต่ไม่ค่อยเป่าตะเกียงดับ',
  },
  {
    id: 'nang_ram',
    name: 'ผีนางรำ',
    title: 'วิญญาณนางรำชุดเก่า',
    modelFile: 'assets/models/ghost_mohini.glb',
    modelScale: 1.02,
    floatHeight: 0.05,
    tintColor: 0xf2c96b,
    evidence: ['incense_spiral', 'mirror_vision', 'poltergeist'],
    huntSanityThreshold: 58,
    huntSpeed: 2.75,
    activityRate: 1.1,
    lore: 'วิญญาณที่ผูกพันกับเรือนไทยและเครื่องบูชา มักเผยร่างรำช้าๆ ผ่านกระจกโบราณพร้อมควันธูปม้วนและเสียงเคาะจังหวะ',
    behaviorHint: 'มักแว่วเสียงปี่พาทย์มอญลอยตามทิศที่นางอยู่ เคลื่อนไหวโอนเอนเป็นจังหวะรำ และเผยร่างชัดผ่านกระจก',
  },
];

// House layout (Y = 0 yard, house spans X: -10..10, Z: -10..6)
export const HOUSE_ROOMS: RoomBounds[] = [
  {
    id: 'yard',
    name: 'ลานหน้าบ้าน & ศาลพระภูมิ',
    safe: true,
    minX: -24,
    maxX: 24,
    minZ: 6.2,
    maxZ: 24,
    centerX: 0,
    centerZ: 12,
  },
  {
    id: 'porch',
    name: 'ระเบียงหน้าเรือนไม้',
    safe: false,
    minX: -6,
    maxX: 6,
    minZ: 3.4,
    maxZ: 6.2,
    centerX: 0,
    centerZ: 4.8,
  },
  {
    id: 'hall',
    name: 'ห้องโถงกลางเรือน',
    safe: false,
    minX: -4.2,
    maxX: 4.2,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: 0,
    centerZ: 0.2,
  },
  {
    id: 'kitchen',
    name: 'ห้องครัวโบราณ',
    safe: false,
    minX: -10,
    maxX: -4.2,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: -7.1,
    centerZ: 0.2,
  },
  {
    id: 'storage',
    name: 'ห้องเก็บของเก่า',
    safe: false,
    minX: 4.2,
    maxX: 10,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: 7.1,
    centerZ: 0.2,
  },
  {
    id: 'shrine',
    name: 'ห้องพระเก่า',
    safe: false,
    minX: -10,
    maxX: -0.2,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: -5.1,
    centerZ: -6.5,
  },
  {
    id: 'bedroom',
    name: 'ห้องนอนยาย',
    safe: false,
    minX: -0.2,
    maxX: 10,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: 4.9,
    centerZ: -6.5,
  },
  {
    id: 'veranda',
    name: 'ชานหลังบ้านติดดงกล้วย',
    safe: false,
    minX: -10,
    maxX: 10,
    minZ: -13.5,
    maxZ: -9.8,
    centerX: 0,
    centerZ: -11.5,
  },
  {
    id: 'upper_hall',
    name: 'โถงชั้น 2 & บันไดไม้เก่า',
    safe: false,
    floor: 2,
    minX: -10,
    maxX: 10,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: -0.6,
    centerZ: 0.4,
  },
  {
    id: 'upper_master',
    name: 'ห้องนอนเจ้าเรือน (ชั้น 2)',
    safe: false,
    floor: 2,
    minX: -10,
    maxX: -0.2,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: -5.1,
    centerZ: -6.5,
  },
  {
    id: 'upper_attic',
    name: 'ห้องเก็บของต้องห้าม (ชั้น 2)',
    safe: false,
    floor: 2,
    minX: -0.2,
    maxX: 10,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: 4.9,
    centerZ: -6.5,
  },
  {
    id: 'upper_balcony',
    name: 'ระเบียงไม้ชั้น 2',
    safe: false,
    floor: 2,
    minX: -10,
    maxX: 10,
    minZ: -13.5,
    maxZ: -9.8,
    centerX: 0,
    centerZ: -11.5,
  },
];

export const TEMPLE_ROOMS: RoomBounds[] = [
  {
    id: 'yard',
    name: 'ลานหน้าซุ้มประตูวัด & ศาลเจ้าที่',
    safe: true,
    minX: -24,
    maxX: 24,
    minZ: 6.2,
    maxZ: 24,
    centerX: 0,
    centerZ: 12,
  },
  {
    id: 'porch',
    name: 'บันไดศาลาการเปรียญ',
    safe: false,
    minX: -6,
    maxX: 6,
    minZ: 3.4,
    maxZ: 6.2,
    centerX: 0,
    centerZ: 4.8,
  },
  {
    id: 'hall',
    name: 'ศาลาสวดอภิธรรม',
    safe: false,
    minX: -4.2,
    maxX: 4.2,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: 0,
    centerZ: 0.2,
  },
  {
    id: 'kitchen',
    name: 'ห้องเก็บโลง & เครื่องสังฆทาน',
    safe: false,
    minX: -10,
    maxX: -4.2,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: -7.1,
    centerZ: 0.2,
  },
  {
    id: 'storage',
    name: 'กุฏิร้างท้ายวัด',
    safe: false,
    minX: 4.2,
    maxX: 10,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: 7.1,
    centerZ: 0.2,
  },
  {
    id: 'shrine',
    name: 'โบสถ์เก่าพระประธาน',
    safe: false,
    minX: -10,
    maxX: -0.2,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: -5.1,
    centerZ: -6.5,
  },
  {
    id: 'bedroom',
    name: 'ลานเมรุเผาศพเก่า',
    safe: false,
    minX: -0.2,
    maxX: 10,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: 4.9,
    centerZ: -6.5,
  },
  {
    id: 'veranda',
    name: 'ป่าช้า & เจดีย์เก็บอัฐิหลังเมรุ',
    safe: false,
    minX: -10,
    maxX: 10,
    minZ: -13.5,
    maxZ: -9.8,
    centerX: 0,
    centerZ: -11.5,
  },
  {
    id: 'upper_hall',
    name: 'หอไตรร้าง (ชั้น 2)',
    safe: false,
    floor: 2,
    minX: -10,
    maxX: 10,
    minZ: -3.2,
    maxZ: 3.4,
    centerX: -0.6,
    centerZ: 0.4,
  },
  {
    id: 'upper_master',
    name: 'กุฏิเจ้าอาวาสเก่า (ชั้น 2)',
    safe: false,
    floor: 2,
    minX: -10,
    maxX: -0.2,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: -5.1,
    centerZ: -6.5,
  },
  {
    id: 'upper_attic',
    name: 'ห้องเก็บอัฐิเก่า (ชั้น 2)',
    safe: false,
    floor: 2,
    minX: -0.2,
    maxX: 10,
    minZ: -9.8,
    maxZ: -3.2,
    centerX: 4.9,
    centerZ: -6.5,
  },
  {
    id: 'upper_balcony',
    name: 'ระเบียงหอระฆัง (ชั้น 2)',
    safe: false,
    floor: 2,
    minX: -10,
    maxX: 10,
    minZ: -13.5,
    maxZ: -9.8,
    centerX: 0,
    centerZ: -11.5,
  },
];

export const ROOMS: RoomBounds[] = HOUSE_ROOMS.map((r) => ({ ...r }));

export const HAUNTABLE_ROOMS: RoomBounds[] = ROOMS.filter(
  (r) => !r.safe && r.id !== 'porch'
);

export function setActiveMapRooms(mapId: MapId): void {
  const src = mapId === 'temple' ? TEMPLE_ROOMS : HOUSE_ROOMS;
  for (let i = 0; i < ROOMS.length && i < src.length; i++) {
    Object.assign(ROOMS[i], src[i]);
  }
}

export function getRoomAt(x: number, z: number, y = 0.08): RoomBounds {
  const targetFloor: 1 | 2 = y >= 2.35 ? 2 : 1;
  for (const room of ROOMS) {
    const rFloor: 1 | 2 = room.floor ?? 1;
    if (rFloor === targetFloor && x >= room.minX && x <= room.maxX && z >= room.minZ && z <= room.maxZ) {
      return room;
    }
  }
  return ROOMS[0];
}

export function getRoomFloorY(room: RoomBounds): number {
  return (room.floor ?? 1) === 2 ? 3.68 : 0.08;
}

export function getGhostById(id: string): GhostDefinition {
  return GHOSTS.find((g) => g.id === id) ?? GHOSTS[0];
}

export function getEvidenceById(id: string): EvidenceDefinition {
  return EVIDENCES.find((e) => e.id === id) ?? EVIDENCES[0];
}
