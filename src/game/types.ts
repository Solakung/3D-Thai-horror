import type * as THREE from 'three';

export type MapId = 'house' | 'temple';

export type RoomId =
  | 'yard'
  | 'porch'
  | 'hall'
  | 'shrine'
  | 'bedroom'
  | 'kitchen'
  | 'storage'
  | 'veranda'
  | 'upper_hall'
  | 'upper_master'
  | 'upper_attic'
  | 'upper_balcony';

export type EvidenceId =
  | 'incense_spiral'
  | 'holy_water_boil'
  | 'powder_prints'
  | 'mirror_vision'
  | 'flame_blue'
  | 'poltergeist';

export type GhostId =
  | 'krasue'
  | 'nang_tani'
  | 'phi_pop'
  | 'phi_tai_hong'
  | 'kuman'
  | 'nang_ram';

export type ToolId =
  | 'lantern'
  | 'incense'
  | 'holy_water'
  | 'powder'
  | 'mirror'
  | 'yant';

export interface EvidenceDefinition {
  id: EvidenceId;
  name: string;
  shortName: string;
  toolHint: string;
  description: string;
}

export interface GhostDefinition {
  id: GhostId;
  name: string;
  title: string;
  modelFile: string;
  modelScale: number;
  floatHeight: number;
  tintColor: number;
  evidence: [EvidenceId, EvidenceId, EvidenceId];
  huntSanityThreshold: number;
  huntSpeed: number;
  activityRate: number;
  lore: string;
  behaviorHint: string;
}

export interface RoomBounds {
  id: RoomId;
  name: string;
  safe: boolean;
  floor?: 1 | 2;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floor?: 1 | 2;
  id?: string;
}

export interface DoorObject {
  id: string;
  label: string;
  floor: 1 | 2;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  isOpen: boolean;
  lockedForHunt: boolean;
  closedAngle: number;
  openAngle: number;
  currentAngle: number;
  collider: ColliderBox;
}

export interface NpcFriend {
  id: string;
  name: string;
  role: string;
  group: THREE.Group;
  lines: string[];
  lineIndex: number;
}

export interface PlayerState {
  id: string;
  name: string;
  isLocal: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sanity: number;
  alive: boolean;
  currentRoom: RoomId;
  activeTool: ToolId;
  lanternLit: boolean;
  isUsingMirror: boolean;
}

export interface MultiplayerReadyGameState {
  sessionId: string;
  maxPlayers: 4;
  phase: 'menu' | 'title' | 'hub' | 'playing' | 'paused' | 'journal' | 'ouija' | 'ended';
  elapsedSeconds: number;
  ghostId: GhostId;
  hauntedRoom: RoomId;
  isHunting: boolean;
  players: Record<string, PlayerState>;
  checkedEvidence: Record<EvidenceId, boolean>;
  selectedGhostGuess: GhostId | null;
  discoveredEvents: string[];
}
