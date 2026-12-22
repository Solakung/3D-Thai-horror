import type { GhostId, MapId } from './types';

export type DifficultyId = 'normal' | 'hard' | 'nightmare';
export type LoadoutId = 'exorcist' | 'steadfast' | 'medium';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  badge: string;
  desc: string;
  startSanity: number;
  sanityDrainMult: number;
  activityMult: number;
  huntDurationSec: number;
  huntSpeedMult: number;
  spiritPrays: number;
}

export interface LoadoutConfig {
  id: LoadoutId;
  name: string;
  icon: string;
  shortPerk: string;
  desc: string;
  extraIncense: number;
  extraHolyWater: number;
  extraYant: number;
  sanityDrainMult: number;
  extraSpiritPrays: number;
  evidenceSpeedMult: number;
  mirrorSpeedMult: number;
}

export interface GameSettings {
  sensitivity: number; // 0.4 .. 2.0 (default 1.0)
  masterVolume: number; // 0 .. 1 (default 0.85)
  ambienceVolume: number; // 0 .. 1 (default 0.8)
  lowGraphics: boolean;
}

export interface OccultStash {
  extraIncense: number;
  extraHolyWater: number;
  extraPowder: number;
  extraYant: number;
  holyElixir: number;
  blessedOil: number;
}

export interface PermanentCharms {
  saiSinLevel: number; // 0..3 (-8%/-15%/-22% sanity drain)
  takrutOwned: boolean; // Saves from 1 lethal hunt catch per night!
  prayerBeadsLevel: number; // 0..2 (+18%/+35% evidence & mirror speed)
  monkBagOwned: boolean; // +1 incense, +1 holy water, +1 yant every night
}

export interface PlayerProfile {
  playerName: string;
  selectedMap: MapId;
  difficulty: DifficultyId;
  loadout: LoadoutId;
  nightsPlayed: number;
  nightsWon: number;
  nightsSurvived: number;
  currentStreak: number;
  bestStreak: number;
  discoveredGhosts: GhostId[];
  meritCoins: number;
  tutorialRewarded: boolean;
  stash: OccultStash;
  charms: PermanentCharms;
  settings: GameSettings;
}

export interface TamnakConsumableItem {
  id: keyof OccultStash;
  name: string;
  icon: string;
  cost: number;
  maxStack: number;
  desc: string;
}

export interface TamnakCharmItem {
  id: 'saiSin' | 'takrut' | 'prayerBeads' | 'monkBag';
  name: string;
  icon: string;
  maxLevel: number;
  costs: number[];
  desc: string;
}

export const TAMNAK_CONSUMABLES: TamnakConsumableItem[] = [
  {
    id: 'holyElixir',
    name: 'น้ำมนต์ปลอบขวัญ',
    icon: '🧪',
    cost: 45,
    maxStack: 3,
    desc: 'กด [H] หรือปุ่มน้ำมนต์กลางบ้านเพื่อพรมฟื้นขวัญฉุกเฉิน +35% ทันที',
  },
  {
    id: 'extraYant',
    name: 'ผ้ายันต์แดงลงอักขระ +1',
    icon: '📜',
    cost: 40,
    maxStack: 3,
    desc: 'พกผ้ายันต์แดงเพิ่มสำหรับกางดักหรือชูไล่ผีขณะออกล่าในคืนถัดไป',
  },
  {
    id: 'blessedOil',
    name: 'น้ำมันตะเกียงเสก',
    icon: '🪔',
    cost: 55,
    maxStack: 1,
    desc: 'ตะเกียงสว่างไกลขึ้นทั้งคืน และกันผีเป่าไฟดับได้ 1 ครั้ง',
  },
  {
    id: 'extraIncense',
    name: 'ธูป 3 ดอกชุดพิเศษ +1',
    icon: '🥢',
    cost: 25,
    maxStack: 3,
    desc: 'พกธูปเพิ่มในย่ามสำหรับปักตรวจหลายห้องพร้อมกัน',
  },
  {
    id: 'extraHolyWater',
    name: 'ขันน้ำมนต์ทองเหลือง +1',
    icon: '🥣',
    cost: 30,
    maxStack: 2,
    desc: 'พกขันน้ำมนต์เพิ่มอีก 1 ใบในคืนถัดไป',
  },
  {
    id: 'extraPowder',
    name: 'ถุงแป้งและข้าวสารเสก +1',
    icon: '🍚',
    cost: 25,
    maxStack: 3,
    desc: 'พกถุงแป้งและข้าวสารเสกเพิ่มสำหรับดักรอยเท้าผี',
  },
];

export const TAMNAK_CHARMS: TamnakCharmItem[] = [
  {
    id: 'takrut',
    name: 'ตะกรุดโทนกันตาย',
    icon: '🧿',
    maxLevel: 1,
    costs: [220],
    desc: 'หากโดนผีจับขณะออกล่า ตะกรุดจะขาดรับเคราะห์แทน 1 ครั้งต่อคืน ดีดผีถอยและฟื้นขวัญ +20%',
  },
  {
    id: 'saiSin',
    name: 'สายสิญจน์ผูกข้อมือ',
    icon: '🧵',
    maxLevel: 3,
    costs: [90, 160, 260],
    desc: 'ลดอัตราขวัญตกในบ้านผีสิงถาวร -8% / -15% / -22%',
  },
  {
    id: 'prayerBeads',
    name: 'ประคำไม้พะยูง',
    icon: '📿',
    maxLevel: 2,
    costs: [110, 210],
    desc: 'ของขลังแสดงหลักฐานและส่องกระจก/ลอดหว่างขาเห็นผีไวขึ้น +18% / +35% ถาวร',
  },
  {
    id: 'monkBag',
    name: 'ย่ามลงอาคมพ่อครู',
    icon: '🎒',
    maxLevel: 1,
    costs: [180],
    desc: 'ได้รับ ธูป +1 • ขันน้ำมนต์ +1 • ผ้ายันต์ +1 ติดตัวทุกคืนโดยอัตโนมัติ',
  },
];

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'normal',
    name: 'คืนข้างแรม',
    badge: 'ปกติ',
    desc: 'ขวัญ 100% • ผีให้เวลาตั้งตัว • Hunt 18 วิ',
    startSanity: 100,
    sanityDrainMult: 1.0,
    activityMult: 1.0,
    huntDurationSec: 18,
    huntSpeedMult: 1.0,
    spiritPrays: 2,
  },
  {
    id: 'hard',
    name: 'คืนวันโกน',
    badge: 'ยาก',
    desc: 'ขวัญ 90% • ขวัญลดไว +28% • ผีดุและ Hunt 23 วิ',
    startSanity: 90,
    sanityDrainMult: 1.28,
    activityMult: 1.25,
    huntDurationSec: 23,
    huntSpeedMult: 1.08,
    spiritPrays: 2,
  },
  {
    id: 'nightmare',
    name: 'คืนเดือนดับ',
    badge: 'โหด',
    desc: 'ขวัญ 75% • ขวัญลดไว +50% • ไหว้ศาลได้ 1 ครั้ง • Hunt 28 วิ',
    startSanity: 75,
    sanityDrainMult: 1.5,
    activityMult: 1.48,
    huntDurationSec: 28,
    huntSpeedMult: 1.18,
    spiritPrays: 1,
  },
];

export const LOADOUTS: LoadoutConfig[] = [
  {
    id: 'exorcist',
    name: 'สายหมอผี',
    icon: '🧿',
    shortPerk: 'ของขลังเพิ่ม',
    desc: 'พกธูป 4 ชุด • ขันน้ำมนต์ 3 ใบ • ผ้ายันต์แดง 3 ผืน',
    extraIncense: 1,
    extraHolyWater: 1,
    extraYant: 1,
    sanityDrainMult: 1.0,
    extraSpiritPrays: 0,
    evidenceSpeedMult: 1.0,
    mirrorSpeedMult: 1.0,
  },
  {
    id: 'steadfast',
    name: 'สายจิตแข็ง',
    icon: '🕯️',
    shortPerk: 'ขวัญลดช้า',
    desc: 'ขวัญลดช้าลง 22% รวมถึงตอนเล่นผีถ้วยแก้ว • ไหว้ศาลเพิ่ม +1 ครั้ง',
    extraIncense: 0,
    extraHolyWater: 0,
    extraYant: 0,
    sanityDrainMult: 0.78,
    extraSpiritPrays: 1,
    evidenceSpeedMult: 1.0,
    mirrorSpeedMult: 1.0,
  },
  {
    id: 'medium',
    name: 'สายซิกซ์เซนส์',
    icon: '🪞',
    shortPerk: 'จับหลักฐานไว',
    desc: 'ของขลังแสดงผลเร็วขึ้น 30% • ส่องกระจก/ลอดหว่างขาเห็นผีไว',
    extraIncense: 0,
    extraHolyWater: 0,
    extraYant: 0,
    sanityDrainMult: 1.0,
    extraSpiritPrays: 0,
    evidenceSpeedMult: 1.32,
    mirrorSpeedMult: 1.38,
  },
];

const STORAGE_KEY = 'ruan_athan_profile_v1';

export function getDifficultyConfig(id: DifficultyId): DifficultyConfig {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export function getLoadoutConfig(id: LoadoutId): LoadoutConfig {
  return LOADOUTS.find((l) => l.id === id) ?? LOADOUTS[0];
}

export class ProfileManager {
  public profile: PlayerProfile;

  constructor() {
    this.profile = this.load();
  }

  private createDefault(): PlayerProfile {
    return {
      playerName: 'ผู้ล่าท้าผี #1',
      selectedMap: 'house',
      difficulty: 'normal',
      loadout: 'exorcist',
      nightsPlayed: 0,
      nightsWon: 0,
      nightsSurvived: 0,
      currentStreak: 0,
      bestStreak: 0,
      discoveredGhosts: [],
      meritCoins: 60,
      tutorialRewarded: false,
      stash: {
        extraIncense: 0,
        extraHolyWater: 0,
        extraPowder: 0,
        extraYant: 0,
        holyElixir: 0,
        blessedOil: 0,
      },
      charms: {
        saiSinLevel: 0,
        takrutOwned: false,
        prayerBeadsLevel: 0,
        monkBagOwned: false,
      },
      settings: {
        sensitivity: 1.0,
        masterVolume: 0.85,
        ambienceVolume: 0.8,
        lowGraphics: false,
      },
    };
  }

  private load(): PlayerProfile {
    const def = this.createDefault();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const validMap: MapId = parsed.selectedMap === 'temple' ? 'temple' : 'house';
      const validDiff = DIFFICULTIES.some((d) => d.id === parsed.difficulty)
        ? (parsed.difficulty as DifficultyId)
        : def.difficulty;
      const validLoadout = LOADOUTS.some((l) => l.id === parsed.loadout)
        ? (parsed.loadout as LoadoutId)
        : def.loadout;
      const rawSet = (parsed.settings ?? {}) as Partial<GameSettings>;
      const rawStash = (parsed.stash ?? {}) as Partial<OccultStash>;
      const rawCharms = (parsed.charms ?? {}) as Partial<PermanentCharms>;
      const clamp = (val: unknown, min: number, max: number, fallback: number): number => {
        const n = Number(val);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
      };
      return {
        playerName:
          typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
            ? parsed.playerName.trim().slice(0, 20)
            : def.playerName,
        selectedMap: validMap,
        difficulty: validDiff,
        loadout: validLoadout,
        nightsPlayed: Math.max(0, Number(parsed.nightsPlayed) || 0),
        nightsWon: Math.max(0, Number(parsed.nightsWon) || 0),
        nightsSurvived: Math.max(0, Number(parsed.nightsSurvived) || 0),
        currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
        bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
        discoveredGhosts: Array.isArray(parsed.discoveredGhosts)
          ? Array.from(new Set(parsed.discoveredGhosts as GhostId[]))
          : [],
        meritCoins:
          typeof parsed.meritCoins === 'number' && Number.isFinite(parsed.meritCoins)
            ? Math.max(0, Math.floor(parsed.meritCoins))
            : def.meritCoins,
        tutorialRewarded: Boolean(parsed.tutorialRewarded),
        stash: {
          extraIncense: clamp(rawStash.extraIncense, 0, 3, 0),
          extraHolyWater: clamp(rawStash.extraHolyWater, 0, 2, 0),
          extraPowder: clamp(rawStash.extraPowder, 0, 3, 0),
          extraYant: clamp(rawStash.extraYant, 0, 3, 0),
          holyElixir: clamp(rawStash.holyElixir, 0, 3, 0),
          blessedOil: clamp(rawStash.blessedOil, 0, 1, 0),
        },
        charms: {
          saiSinLevel: clamp(rawCharms.saiSinLevel, 0, 3, 0),
          takrutOwned: Boolean(rawCharms.takrutOwned),
          prayerBeadsLevel: clamp(rawCharms.prayerBeadsLevel, 0, 2, 0),
          monkBagOwned: Boolean(rawCharms.monkBagOwned),
        },
        settings: {
          sensitivity: clamp(rawSet.sensitivity, 0.4, 2.0, def.settings.sensitivity),
          masterVolume: clamp(rawSet.masterVolume, 0, 1, def.settings.masterVolume),
          ambienceVolume: clamp(rawSet.ambienceVolume, 0, 1, def.settings.ambienceVolume),
          lowGraphics: Boolean(rawSet.lowGraphics),
        },
      };
    } catch {
      return def;
    }
  }

  public save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  public setPlayerName(name: string): void {
    const cleaned = name.trim().slice(0, 20);
    this.profile.playerName = cleaned || 'ผู้ล่าท้าผี #1';
    this.save();
  }

  public setMap(id: MapId): void {
    this.profile.selectedMap = id;
    this.save();
  }

  public setDifficulty(id: DifficultyId): void {
    this.profile.difficulty = id;
    this.save();
  }

  public setLoadout(id: LoadoutId): void {
    this.profile.loadout = id;
    this.save();
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.profile.settings = {
      ...this.profile.settings,
      ...partial,
    };
    this.save();
  }

  public getCharmLevel(id: TamnakCharmItem['id']): number {
    const c = this.profile.charms;
    if (id === 'saiSin') return c.saiSinLevel;
    if (id === 'takrut') return c.takrutOwned ? 1 : 0;
    if (id === 'prayerBeads') return c.prayerBeadsLevel;
    return c.monkBagOwned ? 1 : 0;
  }

  public buyConsumable(id: keyof OccultStash): { ok: boolean; reason?: string } {
    const item = TAMNAK_CONSUMABLES.find((x) => x.id === id);
    if (!item) return { ok: false, reason: 'ไม่พบของขลังนี้' };
    if (this.profile.stash[id] >= item.maxStack) {
      return { ok: false, reason: 'พกในย่ามเต็มจำนวนสูงสุดแล้ว' };
    }
    if (this.profile.meritCoins < item.cost) {
      return { ok: false, reason: 'เบี้ยแก้ไม่พอ' };
    }
    this.profile.meritCoins -= item.cost;
    this.profile.stash[id]++;
    this.save();
    return { ok: true };
  }

  public buyCharm(id: TamnakCharmItem['id']): { ok: boolean; reason?: string } {
    const item = TAMNAK_CHARMS.find((x) => x.id === id);
    if (!item) return { ok: false, reason: 'ไม่พบเครื่องรางนี้' };
    const curLv = this.getCharmLevel(id);
    if (curLv >= item.maxLevel) {
      return { ok: false, reason: 'บูชาครบขั้นสูงสุดแล้ว' };
    }
    const cost = item.costs[curLv];
    if (this.profile.meritCoins < cost) {
      return { ok: false, reason: 'เบี้ยแก้ไม่พอ' };
    }
    this.profile.meritCoins -= cost;
    if (id === 'saiSin') this.profile.charms.saiSinLevel++;
    else if (id === 'takrut') this.profile.charms.takrutOwned = true;
    else if (id === 'prayerBeads') this.profile.charms.prayerBeadsLevel++;
    else if (id === 'monkBag') this.profile.charms.monkBagOwned = true;
    this.save();
    return { ok: true };
  }

  public consumeStashForRun(): OccultStash {
    const taken: OccultStash = { ...this.profile.stash };
    this.profile.stash = {
      extraIncense: 0,
      extraHolyWater: 0,
      extraPowder: 0,
      extraYant: 0,
      holyElixir: 0,
      blessedOil: 0,
    };
    this.save();
    return taken;
  }

  public grantTutorialReward(): number {
    if (this.profile.tutorialRewarded) return 0;
    this.profile.tutorialRewarded = true;
    this.profile.meritCoins += 60;
    this.save();
    return 60;
  }

  public getCharmModifiers(): {
    sanityDrainMult: number;
    evidenceSpeedMult: number;
    mirrorSpeedMult: number;
    bonusIncense: number;
    bonusHolyWater: number;
    bonusYant: number;
    hasTakrut: boolean;
  } {
    const c = this.profile.charms;
    const saiSinTable = [1.0, 0.92, 0.85, 0.78];
    const beadsTable = [1.0, 1.18, 1.35];
    return {
      sanityDrainMult: saiSinTable[c.saiSinLevel] ?? 1.0,
      evidenceSpeedMult: beadsTable[c.prayerBeadsLevel] ?? 1.0,
      mirrorSpeedMult: beadsTable[c.prayerBeadsLevel] ?? 1.0,
      bonusIncense: c.monkBagOwned ? 1 : 0,
      bonusHolyWater: c.monkBagOwned ? 1 : 0,
      bonusYant: c.monkBagOwned ? 1 : 0,
      hasTakrut: c.takrutOwned,
    };
  }

  public recordNightResult(
    outcome: 'submitted' | 'caught' | 'fainted',
    isCorrect: boolean,
    ghostId: GhostId
  ): { newlyDiscovered: boolean; earnedCoins: number; rewardNote: string } {
    this.profile.nightsPlayed++;
    if (outcome === 'submitted') {
      this.profile.nightsSurvived++;
    }

    let newlyDiscovered = false;
    if (isCorrect) {
      this.profile.nightsWon++;
      this.profile.currentStreak++;
      if (this.profile.currentStreak > this.profile.bestStreak) {
        this.profile.bestStreak = this.profile.currentStreak;
      }
      if (!this.profile.discoveredGhosts.includes(ghostId)) {
        this.profile.discoveredGhosts.push(ghostId);
        newlyDiscovered = true;
      }
    } else {
      this.profile.currentStreak = 0;
    }

    // Calculate เบี้ยแก้ (ค่าครู) earned!
    const diffMult =
      this.profile.difficulty === 'nightmare'
        ? 1.9
        : this.profile.difficulty === 'hard'
          ? 1.4
          : 1.0;
    let earned = 0;
    const parts: string[] = [];
    if (isCorrect) {
      const base = Math.round(120 * diffMult);
      earned += base;
      parts.push(`ระบุผีถูก +${base}`);
      if (outcome === 'submitted') {
        earned += 40;
        parts.push('รอดชีวิต +40');
      }
      if (this.profile.currentStreak >= 2) {
        const sb = Math.min(100, this.profile.currentStreak * 20);
        earned += sb;
        parts.push(`ชนะติดกัน +${sb}`);
      }
      if (newlyDiscovered) {
        earned += 50;
        parts.push('ปลดล็อกทำเนียบผี +50');
      }
    } else {
      earned = outcome === 'submitted' ? 45 : 25;
      parts.push(outcome === 'submitted' ? 'ค่าปลอบขวัญรอดชีวิต +45' : 'ค่าปลอบขวัญ +25');
    }

    this.profile.meritCoins += earned;
    this.save();
    return { newlyDiscovered, earnedCoins: earned, rewardNote: parts.join(' • ') };
  }

  public resetStats(): void {
    this.profile.nightsPlayed = 0;
    this.profile.nightsWon = 0;
    this.profile.nightsSurvived = 0;
    this.profile.currentStreak = 0;
    this.profile.bestStreak = 0;
    this.profile.discoveredGhosts = [];
    this.save();
  }
}
