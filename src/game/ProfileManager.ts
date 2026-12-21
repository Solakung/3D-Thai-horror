import type { GhostId } from './types';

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

export interface PlayerProfile {
  playerName: string;
  difficulty: DifficultyId;
  loadout: LoadoutId;
  nightsPlayed: number;
  nightsWon: number;
  nightsSurvived: number;
  currentStreak: number;
  bestStreak: number;
  discoveredGhosts: GhostId[];
  settings: GameSettings;
}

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
    desc: 'ขวัญลดช้าลง 22% (รวมผีถ้วยแก้ว) • ไหว้ศาลเพิ่ม +1 ครั้ง',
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
      difficulty: 'normal',
      loadout: 'exorcist',
      nightsPlayed: 0,
      nightsWon: 0,
      nightsSurvived: 0,
      currentStreak: 0,
      bestStreak: 0,
      discoveredGhosts: [],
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
      const validDiff = DIFFICULTIES.some((d) => d.id === parsed.difficulty)
        ? (parsed.difficulty as DifficultyId)
        : def.difficulty;
      const validLoadout = LOADOUTS.some((l) => l.id === parsed.loadout)
        ? (parsed.loadout as LoadoutId)
        : def.loadout;
      const rawSet = (parsed.settings ?? {}) as Partial<GameSettings>;
      const clamp = (val: unknown, min: number, max: number, fallback: number): number => {
        const n = Number(val);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
      };
      return {
        playerName:
          typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
            ? parsed.playerName.trim().slice(0, 20)
            : def.playerName,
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

  public recordNightResult(
    outcome: 'submitted' | 'caught' | 'fainted',
    isCorrect: boolean,
    ghostId: GhostId
  ): { newlyDiscovered: boolean } {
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

    this.save();
    return { newlyDiscovered };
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
