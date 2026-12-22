import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AudioManager } from './AudioManager';
import { getRoomAt, getRoomFloorY, HAUNTABLE_ROOMS } from './ghostData';
import type { GhostDefinition, RoomBounds, RoomId } from './types';
import type { WorldHandles } from './WorldBuilder';
import type { OccultToolsManager } from './OccultTools';

type ManifestMode = 'none' | 'stare' | 'lunge' | 'ceiling' | 'shadow_corner';
type TensionPhase = 'calm' | 'building' | 'peak';

export interface RemoteHuntTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  lanternLit: boolean;
  alive: boolean;
  spectator: boolean;
}

interface NavNode {
  id: string;
  x: number;
  y: number;
  z: number;
  neighbors: string[];
}

// Exact 2-story navigation graph aligned with real WorldBuilder doorway coordinates (shared by both House & Temple maps!)
const HOUSE_NAV_NODES: NavNode[] = [
  { id: 'porch', x: 0, y: 0.08, z: 4.6, neighbors: ['front_d'] },
  { id: 'front_d', x: 0, y: 0.08, z: 3.4, neighbors: ['porch', 'hall_s'] },
  { id: 'hall_s', x: 0, y: 0.08, z: 1.8, neighbors: ['front_d', 'hall_c', 'stair_bot', 'kitchen_d', 'storage_d'] },
  { id: 'hall_c', x: 0, y: 0.08, z: -0.6, neighbors: ['hall_s', 'kitchen_d', 'shrine_d', 'bedroom_d', 'stair_bot'] },
  { id: 'kitchen_d', x: -4.2, y: 0.08, z: 0.0, neighbors: ['hall_s', 'hall_c', 'kitchen'] },
  { id: 'kitchen', x: -7.1, y: 0.08, z: 0.2, neighbors: ['kitchen_d'] },
  { id: 'storage_d', x: 4.2, y: 0.08, z: 2.2, neighbors: ['hall_s', 'stair_bot', 'storage'] },
  { id: 'storage', x: 7.1, y: 0.08, z: 0.6, neighbors: ['storage_d'] },
  { id: 'shrine_d', x: -2.42, y: 0.08, z: -3.2, neighbors: ['hall_c', 'shrine'] },
  { id: 'shrine', x: -5.1, y: 0.08, z: -6.5, neighbors: ['shrine_d', 'veranda_d'] },
  { id: 'bedroom_d', x: 1.22, y: 0.08, z: -3.2, neighbors: ['hall_c', 'bedroom'] },
  { id: 'bedroom', x: 4.9, y: 0.08, z: -6.5, neighbors: ['bedroom_d', 'veranda_d'] },
  { id: 'veranda_d', x: 0.0, y: 0.08, z: -9.8, neighbors: ['shrine', 'bedroom', 'veranda'] },
  { id: 'veranda', x: 0.0, y: 0.08, z: -11.5, neighbors: ['veranda_d'] },
  { id: 'stair_bot', x: 3.15, y: 0.08, z: 1.15, neighbors: ['hall_s', 'hall_c', 'storage_d', 'stair_top'] },
  { id: 'stair_top', x: 3.15, y: 3.68, z: -2.15, neighbors: ['stair_bot', 'u_hall'] },
  { id: 'u_hall', x: -0.6, y: 3.68, z: 0.2, neighbors: ['stair_top', 'u_master_d', 'u_attic_d'] },
  { id: 'u_master_d', x: -2.42, y: 3.68, z: -3.2, neighbors: ['u_hall', 'u_master'] },
  { id: 'u_master', x: -5.1, y: 3.68, z: -6.5, neighbors: ['u_master_d', 'u_balcony_d'] },
  { id: 'u_attic_d', x: 1.22, y: 3.68, z: -3.2, neighbors: ['u_hall', 'u_attic'] },
  { id: 'u_attic', x: 4.9, y: 3.68, z: -6.5, neighbors: ['u_attic_d', 'u_balcony_d'] },
  { id: 'u_balcony_d', x: 0.0, y: 3.68, z: -9.8, neighbors: ['u_master', 'u_attic', 'u_balcony'] },
  { id: 'u_balcony', x: 0.0, y: 3.68, z: -11.5, neighbors: ['u_balcony_d'] },
];

function segIntersectsAabb2D(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const checks: [number, number][] = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dz, z1 - minZ],
    [dz, maxZ - z1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export interface GhostSyncSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  rotZ: number;
  visible: boolean;
  isHunting: boolean;
  huntWarningActive: boolean;
  isManifested: boolean;
  lightIntensity: number;
}

export class GhostController {
  private loader = new GLTFLoader();
  public root = new THREE.Group();
  private modelGroup: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private huntAction: THREE.AnimationAction | null = null;
  private currentAnim: 'idle' | 'hunt' = 'idle';
  private ghostLight: THREE.PointLight;

  // Mirror-only spiritual apparition / glowing orbs (Evidence: mirror_vision)
  public spiritOrbsGroup = new THREE.Group();
  private spiritOrbs: THREE.Mesh[] = [];

  public ghost!: GhostDefinition;
  public hauntedRoom!: RoomBounds;
  public isHunting = false;
  public isManifested = false;
  public playerDetectedDuringHunt = false;
  public huntWarningActive = false;
  public tutorialSafeMode = false;
  public spiritDisrespected = false; // True if player entered house without praying at Spirit House

  private roamTarget = new THREE.Vector3();
  private huntPatrolTarget = new THREE.Vector3();
  private lastKnownPlayerPos: THREE.Vector3 | null = null;
  private eventTimer = 11.5;
  private eventBusyCooldown = 0;
  private huntTimer = 0;
  private huntWarningTimer = 0;
  private huntCooldown = 22;
  private blinkTimer = 0;
  private blinkVisible = true;
  private manifestTimer = 0;
  private manifestMode: ManifestMode = 'none';
  private rockingEnergy = 0;
  private mirrorFocusTimer = 0;
  private mirrorRevealThreshold = 3.2;
  private mirrorNoticed = false;
  private poltergeistNoticed = false;
  private heartbeatCooldown = 0;
  private ghostStepTimer = 0;
  private signatureSoundTimer = 18;
  private twitchTimer = 0;
  private twitchAngle = 0;
  private dontLookBackTimer = 0;
  private dontLookBackStartYaw = 0;
  private radioStaticCooldown = 0;
  private dollMovedNoticed = false;
  private voiceHeardWarned = false;
  private blackoutTimer = 0;
  public angerLevel = 0;
  private losRamp = 0;
  private tensionPhase: TensionPhase = 'calm';
  private tensionTimer = 22;
  private roomShiftCooldown = 95;

  constructor(private scene: THREE.Scene) {
    this.ghostLight = new THREE.PointLight(0x86e8b8, 0, 7.5);
    this.ghostLight.position.set(0, 1.35, 0);
    this.root.add(this.ghostLight);
    this.root.visible = false;
    this.scene.add(this.root);

    // Create mirror-only spirit orbs & phantom haze
    for (let i = 0; i < 6; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0x62ffcf,
          transparent: true,
          opacity: 0.85,
        })
      );
      this.spiritOrbsGroup.add(orb);
      this.spiritOrbs.push(orb);
    }
    this.spiritOrbsGroup.visible = false;
    this.scene.add(this.spiritOrbsGroup);
  }

  public getSyncSnapshot(): GhostSyncSnapshot {
    return {
      x: this.root.position.x,
      y: this.root.position.y,
      z: this.root.position.z,
      yaw: this.root.rotation.y,
      rotZ: this.root.rotation.z,
      visible: this.root.visible,
      isHunting: this.isHunting,
      huntWarningActive: this.huntWarningActive,
      isManifested: this.isManifested,
      lightIntensity: this.ghostLight.intensity,
    };
  }

  public applyRemoteSnapshot(
    snap: GhostSyncSnapshot,
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    audio: AudioManager
  ): void {
    const t = Math.min(1, dt * 14);
    this.root.position.lerp(new THREE.Vector3(snap.x, snap.y, snap.z), t);
    this.root.rotation.y = snap.yaw;
    this.root.rotation.z = snap.rotZ;
    this.root.visible = snap.visible;
    this.isHunting = snap.isHunting;
    this.huntWarningActive = snap.huntWarningActive;
    this.isManifested = snap.isManifested;
    this.ghostLight.intensity = snap.lightIntensity;
    this.setAnimState(snap.isHunting ? 'hunt' : 'idle');
    this.applyHorrorAnimation(dt, time, snap.isHunting, snap.isManifested);

    if (snap.isHunting && this.ghost && this.ghost.id !== 'krasue') {
      this.ghostStepTimer -= dt;
      if (this.ghostStepTimer <= 0) {
        this.ghostStepTimer = this.ghost.id === 'kuman' ? 0.28 : 0.44;
        const pitch = this.ghost.id === 'kuman' ? 1.45 : this.ghost.id === 'phi_pop' ? 0.72 : 0.92;
        audio.playSpatial('footstep', snap.x, snap.z, playerPos.x, playerPos.z, 18, 0.82, 0.4, pitch);
      }
    }
  }

  private applyHorrorAnimation(dt: number, time: number, hunting: boolean, manifested: boolean): void {
    if (!this.modelGroup || !this.ghost) return;
    if (this.ghost.id === 'nang_ram') {
      // Eerie classical Thai dance sway
      this.modelGroup.rotation.z = Math.sin(time * (hunting ? 4.2 : 2.3)) * 0.095;
      this.modelGroup.rotation.x = hunting ? 0.08 : Math.sin(time * 1.4) * 0.03;
      return;
    }
    if (this.ghost.id === 'krasue') {
      // Smooth eerie levitating drift + pulsing bioluminescent glow
      this.modelGroup.rotation.z = Math.sin(time * 2.2) * 0.07;
      this.modelGroup.rotation.x = hunting ? 0.14 : 0.03;
      return;
    }
    // Sudden unsettling horror twitches during hunts and manifestations
    if (hunting || manifested) {
      this.twitchTimer -= dt;
      if (this.twitchTimer <= 0) {
        this.twitchTimer = 0.09 + Math.random() * 0.26;
        const intense = this.ghost.id === 'phi_tai_hong' || this.ghost.id === 'phi_pop' ? 0.24 : 0.14;
        this.twitchAngle = Math.random() < 0.45 ? (Math.random() - 0.5) * intense : 0;
      }
      this.modelGroup.rotation.z = THREE.MathUtils.lerp(this.modelGroup.rotation.z, this.twitchAngle, Math.min(1, dt * 18));
      this.modelGroup.rotation.x = hunting ? 0.13 + Math.sin(time * 14) * 0.04 : 0.02;
    } else {
      this.modelGroup.rotation.z = THREE.MathUtils.lerp(this.modelGroup.rotation.z, 0, Math.min(1, dt * 8));
      this.modelGroup.rotation.x = THREE.MathUtils.lerp(this.modelGroup.rotation.x, 0, Math.min(1, dt * 8));
    }
  }

  public async spawnForNight(ghost: GhostDefinition, room?: RoomBounds): Promise<void> {
    this.ghost = ghost;
    this.hauntedRoom =
      room ?? HAUNTABLE_ROOMS[Math.floor(Math.random() * HAUNTABLE_ROOMS.length)];

    this.isHunting = false;
    this.isManifested = false;
    this.playerDetectedDuringHunt = false;
    this.huntWarningActive = false;
    this.spiritDisrespected = false;
    this.manifestMode = 'none';
    this.lastKnownPlayerPos = null;
    this.eventTimer = 11.5;
    this.eventBusyCooldown = 0;
    this.huntTimer = 0;
    this.huntWarningTimer = 0;
    this.huntCooldown = 24;
    this.blinkTimer = 0;
    this.blinkVisible = true;
    this.manifestTimer = 0;
    this.rockingEnergy = 0;
    this.mirrorFocusTimer = 0;
    this.mirrorRevealThreshold = 2.6 + Math.random() * 1.9;
    this.mirrorNoticed = false;
    this.poltergeistNoticed = false;
    this.ghostStepTimer = 0;
    this.signatureSoundTimer = 16 + Math.random() * 10;
    this.twitchTimer = 0;
    this.twitchAngle = 0;
    this.dontLookBackTimer = 0;
    this.radioStaticCooldown = 0;
    this.dollMovedNoticed = false;
    this.voiceHeardWarned = false;
    this.blackoutTimer = 0;
    this.angerLevel = 0;
    this.losRamp = 0;
    this.tensionPhase = 'calm';
    this.tensionTimer = 22 + Math.random() * 8;
    this.roomShiftCooldown = 95 + Math.random() * 30;

    const hauntedY = getRoomFloorY(this.hauntedRoom);
    this.root.rotation.set(0, 0, 0);
    this.root.position.set(this.hauntedRoom.centerX, hauntedY, this.hauntedRoom.centerZ);
    this.roamTarget.copy(this.root.position);
    this.huntPatrolTarget.copy(this.root.position);
    this.spiritOrbsGroup.position.set(this.hauntedRoom.centerX, hauntedY + 1.28, this.hauntedRoom.centerZ);
    this.ghostLight.color.setHex(ghost.tintColor);

    if (this.modelGroup) {
      this.root.remove(this.modelGroup);
      this.modelGroup = null;
    }
    this.mixer = null;
    this.idleAction = null;
    this.huntAction = null;
    this.currentAnim = 'idle';

    try {
      const gltf = await this.loader.loadAsync(ghost.modelFile);
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetH = 1.72 * ghost.modelScale;
      const scale = targetH / Math.max(0.001, size.y);
      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        -box.min.y * scale + ghost.floatHeight,
        -center.z * scale
      );

      // Give eerie ghostly rim glow + real-time shadow casting in lantern light!
      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.castShadow = true;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            if (mat && 'emissive' in mat) {
              const std = mat as THREE.MeshStandardMaterial;
              std.emissive = new THREE.Color(ghost.tintColor);
              std.emissiveIntensity = 0.24;
            }
          }
        }
      });

      this.modelGroup = model;
      this.root.add(model);

      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(model);
        const walkClip =
          gltf.animations.find((a) => /walk|idle/i.test(a.name)) ?? gltf.animations[0];
        const runClip =
          gltf.animations.find((a) => /run|attack/i.test(a.name)) ?? walkClip;
        this.idleAction = this.mixer.clipAction(walkClip);
        this.huntAction = this.mixer.clipAction(runClip);
        this.idleAction.play();
      }
    } catch (e) {
      console.warn('Ghost model fallback:', e);
      const fallback = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 1.75, 10),
        new THREE.MeshStandardMaterial({
          color: 0xdce6e0,
          emissive: ghost.tintColor,
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.85,
        })
      );
      fallback.position.y = 0.95 + ghost.floatHeight;
      this.modelGroup = fallback;
      this.root.add(fallback);
    }
  }

  private setAnimState(mode: 'idle' | 'hunt'): void {
    if (this.currentAnim === mode || !this.idleAction || !this.huntAction) return;
    this.currentAnim = mode;
    if (this.idleAction === this.huntAction) return;
    if (mode === 'hunt') {
      this.huntAction.reset().play();
      this.idleAction.crossFadeTo(this.huntAction, 0.2, false);
    } else {
      this.idleAction.reset().play();
      this.huntAction.crossFadeTo(this.idleAction, 0.25, false);
    }
  }

  private setFrontDoorLocked(world: WorldHandles, locked: boolean, audio?: AudioManager): void {
    const front = world.doors.find((d) => d.id === 'front');
    if (!front) return;
    front.lockedForHunt = locked;
    if (locked) {
      front.isOpen = false;
      audio?.play('door_knock', 0.95, 0.72);
    }
  }

  public repelHunt(world: WorldHandles, audio: AudioManager): void {
    if (!this.isHunting && !this.huntWarningActive) return;
    this.isHunting = false;
    this.huntWarningActive = false;
    this.huntWarningTimer = 0;
    this.playerDetectedDuringHunt = false;
    this.huntTimer = 0;
    this.huntCooldown = 36;
    this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 5.0);
    this.eventTimer = Math.max(this.eventTimer, 9.0);
    this.root.visible = false;
    this.root.rotation.z = 0;
    this.setAnimState('idle');
    this.setFrontDoorLocked(world, false);
    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
    audio.play('scream', 0.85, 1.15);
    audio.play('energy_pulse', 0.8);
  }

  public sealInGhostJar(world: WorldHandles, audio: AudioManager): void {
    this.isHunting = false;
    this.huntWarningActive = false;
    this.huntWarningTimer = 0;
    this.playerDetectedDuringHunt = false;
    this.huntTimer = 0;
    this.huntCooldown = 45;
    this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 5.0);
    this.eventTimer = Math.max(this.eventTimer, 12);
    this.root.visible = false;
    this.root.rotation.z = 0;
    this.setAnimState('idle');
    this.setFrontDoorLocked(world, false);
    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
    audio.play('energy_pulse', 0.9);
    audio.play('scream', 0.75, 0.85);
  }

  private huntDurationSec = 18;
  private huntSpeedMult = 1.0;
  private mirrorSpeedMult = 1.0;

  public configureRun(huntDurationSec: number, huntSpeedMult: number, mirrorSpeedMult: number): void {
    this.huntDurationSec = huntDurationSec;
    this.huntSpeedMult = huntSpeedMult;
    this.mirrorSpeedMult = mirrorSpeedMult;
  }

  public delayHuntCooldown(extraSec: number): void {
    this.huntCooldown += extraSec;
  }

  public provokeByVoice(
    severity: 'taunt' | 'profanity' | 'ghost_name',
    audio: AudioManager,
    playerPos: THREE.Vector3,
    callbacks?: {
      onHaptic?: (pattern: number | number[]) => void;
      onSoundCue?: (wx: number, wz: number, intensity: number) => void;
    }
  ): void {
    if (!this.ghost) return;
    const angerGain = severity === 'ghost_name' ? 50 : severity === 'profanity' ? 45 : 28;
    const cdDrop = severity === 'ghost_name' ? 18 : severity === 'profanity' ? 16 : 10;
    this.angerLevel = Math.min(100, this.angerLevel + angerGain);
    this.huntCooldown = Math.max(0, this.huntCooldown - cdDrop);

    if (!this.isHunting && !this.huntWarningActive) {
      this.eventTimer = Math.min(this.eventTimer, severity === 'taunt' ? 3.2 : 1.6);
      this.eventBusyCooldown = Math.min(this.eventBusyCooldown, 1.0);
      if (severity !== 'taunt' && this.blackoutTimer <= 0) {
        this.blackoutTimer = 1.6;
      }
      if (this.angerLevel >= 85 && !this.tutorialSafeMode) {
        this.huntCooldown = 0;
      }
    }

    audio.playSpatial(
      severity === 'taunt' ? 'breath_ear' : 'growl',
      this.root.position.x,
      this.root.position.z,
      playerPos.x,
      playerPos.z,
      24,
      severity === 'taunt' ? 0.85 : 0.96
    );
    callbacks?.onHaptic?.(severity === 'taunt' ? 45 : [60, 40, 110]);
    callbacks?.onSoundCue?.(this.root.position.x, this.root.position.z, 1.0);
  }

  public tickMixer(dt: number): void {
    if (this.mixer) this.mixer.update(dt);
  }

  public showJumpscarePose(cameraPos: THREE.Vector3, yaw: number): void {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    this.root.visible = true;
    this.root.rotation.set(0, Math.atan2(-fwdX, -fwdZ), 0);
    // Position the ghost's face ~0.88m right in front of the player's eyes!
    this.root.position.set(
      cameraPos.x + fwdX * 0.88,
      cameraPos.y - 1.38 - this.ghost.floatHeight,
      cameraPos.z + fwdZ * 0.88
    );
    this.ghostLight.color.setHex(0xff3b2b);
    this.ghostLight.intensity = 6.5;
    this.setAnimState('hunt');
  }

  public triggerCursedHunt(
    audio: AudioManager,
    callbacks: { onToast: (msg: string, spooky?: boolean, urgent?: boolean) => void; onLog: (entry: string) => void }
  ): void {
    if (this.isHunting || this.huntWarningActive) return;
    this.dontLookBackTimer = 0;
    this.huntWarningActive = true;
    this.huntWarningTimer = 2.8;
    audio.playDogHowl();
    audio.play('scream', 0.8);
    callbacks.onToast(
      'เพล้ง!! ถ้วยแก้วแตก! หมาหน้าบ้านหอนโหยหวน — วิญญาณพิโรธกำลังจะออกล่า รีบหาที่ซ่อน!',
      true,
      true
    );
    callbacks.onLog('ถ้วยแก้วแตกจากกระดานผีถ้วยแก้ว! เกิด Cursed Hunt!');
  }

  public forceRevealForOuija(audio: AudioManager): void {
    this.isManifested = true;
    this.manifestMode = 'stare';
    this.manifestTimer = 3.2;
    this.root.rotation.z = 0;
    this.root.position.set(
      this.hauntedRoom.centerX,
      getRoomFloorY(this.hauntedRoom),
      this.hauntedRoom.centerZ
    );
    this.root.visible = true;
    this.ghostLight.intensity = 2.4;
    audio.play('manifest', 0.9);
  }

  private pickRandomPatrolPoint(): THREE.Vector3 {
    const room = HAUNTABLE_ROOMS[Math.floor(Math.random() * HAUNTABLE_ROOMS.length)];
    return new THREE.Vector3(
      THREE.MathUtils.lerp(room.minX + 1.2, room.maxX - 1.2, Math.random()),
      getRoomFloorY(room),
      THREE.MathUtils.lerp(room.minZ + 1.2, room.maxZ - 1.2, Math.random())
    );
  }

  public setHauntedRoomById(roomId: RoomId): void {
    const found = HAUNTABLE_ROOMS.find((r) => r.id === roomId);
    if (!found) return;
    this.hauntedRoom = found;
    const y = getRoomFloorY(found);
    this.spiritOrbsGroup.position.set(found.centerX, y + 1.28, found.centerZ);
    if (!this.isHunting && !this.isManifested) {
      this.root.position.set(found.centerX, y, found.centerZ);
      this.roamTarget.copy(this.root.position);
    }
  }

  private hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3, world: WorldHandles): boolean {
    if (Math.abs(from.y - to.y) > 1.65) return false;
    // Ignore very small furniture colliders; test structural walls & wide partitions
    for (const box of world.colliders) {
      const w = box.maxX - box.minX;
      const d = box.maxZ - box.minZ;
      if (w < 1.1 && d < 1.1) continue;
      if (
        segIntersectsAabb2D(
          from.x,
          from.z,
          to.x,
          to.z,
          box.minX + 0.08,
          box.maxX - 0.08,
          box.minZ + 0.08,
          box.maxZ - 0.08
        )
      ) {
        return false;
      }
    }
    return true;
  }

  private pickNearestNavNode(pos: THREE.Vector3): NavNode {
    const sameFloorBias = pos.y >= 2.2 ? 3.68 : 0.08;
    let best = HOUSE_NAV_NODES[0];
    let bestScore = Infinity;
    for (const n of HOUSE_NAV_NODES) {
      const floorPenalty = Math.abs(n.y - sameFloorBias) > 1.5 ? 25 : 0;
      const score = Math.hypot(pos.x - n.x, pos.z - n.z) + floorPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = n;
      }
    }
    return best;
  }

  private getNextWaypoint(from: THREE.Vector3, to: THREE.Vector3, world: WorldHandles): THREE.Vector3 {
    const sameFloor = Math.abs(from.y - to.y) < 1.5;
    if (sameFloor && this.hasLineOfSight(from, to, world)) {
      return to;
    }
    const start = this.pickNearestNavNode(from);
    const goal = this.pickNearestNavNode(to);
    if (start.id === goal.id) return to;

    const queue: string[] = [start.id];
    const parent = new Map<string, string | null>([[start.id, null]]);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr === goal.id) break;
      const node = HOUSE_NAV_NODES.find((n) => n.id === curr);
      if (!node) continue;
      for (const nxt of node.neighbors) {
        if (!parent.has(nxt)) {
          parent.set(nxt, curr);
          queue.push(nxt);
        }
      }
    }
    if (!parent.has(goal.id)) return to;

    let stepId = goal.id;
    while (parent.get(stepId) && parent.get(stepId) !== start.id) {
      stepId = parent.get(stepId)!;
    }
    const nextNode = HOUSE_NAV_NODES.find((n) => n.id === stepId);
    if (!nextNode) return to;
    // If already very close to start node, head to nextNode; otherwise head to start node first if LOS to nextNode is blocked
    const nextVec = new THREE.Vector3(nextNode.x, nextNode.y, nextNode.z);
    if (Math.hypot(from.x - start.x, from.z - start.z) > 1.1 && !this.hasLineOfSight(from, nextVec, world)) {
      return new THREE.Vector3(start.x, start.y, start.z);
    }
    return nextVec;
  }

  private isDoorClosedBetween(roomA: RoomId, roomB: RoomId, world: WorldHandles): boolean {
    if (roomA === roomB) return false;
    const doorMap: Partial<Record<RoomId, string>> = {
      kitchen: 'kitchen',
      storage: 'storage',
      shrine: 'shrine',
      bedroom: 'bedroom',
      veranda: 'veranda',
      porch: 'front',
      upper_master: 'upper_master',
      upper_attic: 'upper_attic',
      upper_balcony: 'upper_balcony',
    };
    const checkIds = [doorMap[roomA], doorMap[roomB]].filter(Boolean) as string[];
    for (const id of checkIds) {
      const door = world.doors.find((d) => d.id === id);
      if (door && !door.isOpen) return true;
    }
    return false;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerRoom: RoomId,
    playerSanity: number,
    playerSprinting: boolean,
    isUsingMirror: boolean,
    isBetweenLegs: boolean,
    isHidingInWardrobe: boolean,
    activityMultiplier: number,
    world: WorldHandles,
    tools: OccultToolsManager,
    audio: AudioManager,
    callbacks: {
      onToast: (msg: string, spooky?: boolean, urgent?: boolean) => void;
      onLog: (entry: string) => void;
      onSanityDrop: (amount: number) => void;
      onPlayerCaught: () => void;
      onHuntStateChange: (hunting: boolean) => void;
      onSoundCue?: (wx: number, wz: number, intensity: number) => void;
      onRoomShift?: (newRoom: RoomBounds) => void;
      onHaptic?: (pattern: number | number[]) => void;
    },
    playerTalking = false,
    allowRoomShift = false,
    remotePlayers: RemoteHuntTarget[] = []
  ): void {
    if (!this.ghost) return;
    if (this.mixer) this.mixer.update(dt);

    const hasMirrorVision = this.ghost.evidence.includes('mirror_vision');
    const hasPoltergeist = this.ghost.evidence.includes('poltergeist');

    // Decay ghost voice-provocation anger slowly when player stays quiet
    if (this.angerLevel > 0 && !this.isHunting) {
      this.angerLevel = Math.max(0, this.angerLevel - dt * 2.2);
    }

    // Global breathing room between major scare sequences so events never pile up simultaneously
    if (this.eventBusyCooldown > 0) {
      this.eventBusyCooldown = Math.max(0, this.eventBusyCooldown - dt);
    }
    const sequenceBusy =
      this.isHunting ||
      this.huntWarningActive ||
      this.isManifested ||
      this.dontLookBackTimer > 0 ||
      this.blackoutTimer > 0;

    // Update Haunted Radio glow & periodic static / Thai Pi Mon funeral music if turned on by ghost
    world.radioLight.intensity = world.radioOn ? 1.1 + Math.sin(time * 16) * 0.35 : 0;
    if (world.radioOn && playerRoom !== 'yard' && !sequenceBusy) {
      this.radioStaticCooldown -= dt;
      if (this.radioStaticCooldown <= 0) {
        this.radioStaticCooldown = 18.0 + Math.random() * 10.0;
        if (playerPos.distanceTo(world.radioGroup.position) < 14) {
          const r = Math.random();
          const track =
            r < 0.45 ? 'thai_pi_mon' : r < 0.78 ? 'thai_piphat_mon' : 'haunted_musicbox';
          audio.playSpatial(
            track,
            world.radioGroup.position.x,
            world.radioGroup.position.z,
            playerPos.x,
            playerPos.z,
            18,
            0.55
          );
          audio.playRadioStatic(1.2);
        }
      }
    }

    // Creepy Thai Dancer Doll turns to stare at player whenever they look away!
    if (playerRoom !== 'yard') {
      const dollPos = world.creepyDoll.position;
      const distDoll = Math.hypot(playerPos.x - dollPos.x, playerPos.z - dollPos.z);
      if (distDoll < 9.5) {
        const fwdX = -Math.sin(playerYaw);
        const fwdZ = -Math.cos(playerYaw);
        const toDollX = (dollPos.x - playerPos.x) / Math.max(0.01, distDoll);
        const toDollZ = (dollPos.z - playerPos.z) / Math.max(0.01, distDoll);
        const dot = fwdX * toDollX + fwdZ * toDollZ;
        if (dot < -0.15) {
          // Player has their back turned — doll silently rotates to stare!
          const targetRot = Math.atan2(playerPos.x - dollPos.x, playerPos.z - dollPos.z);
          world.creepyDoll.rotation.y = targetRot;
        } else if (dot > 0.72 && distDoll < 4.5 && !this.dollMovedNoticed && time > 15 && !sequenceBusy && this.eventBusyCooldown <= 0) {
          this.dollMovedNoticed = true;
          audio.play('child_laugh', 0.65);
          audio.play('object_move', 0.45);
          callbacks.onToast('เอ๊ะ... ตุ๊กตานางรำบนแท่นมันหันหน้ามาจ้องคุณตั้งแต่เมื่อไหร่?!', true);
        }
      }
    }

    // Handle "อย่าหันหลัง!" (Don't Look Back!) Thai taboo countdown
    if (this.dontLookBackTimer > 0 && !this.isHunting) {
      this.dontLookBackTimer -= dt;
      const rawDiff = Math.abs(playerYaw - this.dontLookBackStartYaw) % (Math.PI * 2);
      const angleDiff = rawDiff > Math.PI ? Math.PI * 2 - rawDiff : rawDiff;
      if (angleDiff > 1.85) {
        // Player broke the taboo and looked back!
        this.dontLookBackTimer = 0;
        const fwd = new THREE.Vector3(-Math.sin(playerYaw), 0, -Math.cos(playerYaw));
        this.root.position.set(
          THREE.MathUtils.clamp(playerPos.x + fwd.x * 1.9, -9.2, 9.2),
          0.08,
          THREE.MathUtils.clamp(playerPos.z + fwd.z * 1.9, -9.2, 2.8)
        );
        this.root.rotation.z = 0;
        this.isManifested = true;
        this.manifestMode = 'stare';
        this.manifestTimer = 1.8;
        audio.play('pmh_jumpscare', 0.95);
        audio.play('breath_ear', 1.0);
        this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 4.5);
        this.eventTimer = Math.max(this.eventTimer, 8.5);
        callbacks.onSanityDrop(18);
        callbacks.onToast('คุณเผลอหันหลังไปตามเสียงเรียก!! เงาร่างผีจ้องประชิดหน้า!', true, true);
        callbacks.onLog('เผลอหันหลังตามเสียงเรียกปริศนาจนเสียขวัญหนัก');
      } else if (this.dontLookBackTimer <= 0) {
        this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 4.0);
        this.eventTimer = Math.max(this.eventTimer, 7.5);
        callbacks.onToast('คุณแข็งใจไม่หันกลับไป... เสียงกระซิบเรียกค่อยๆ จางหายไป', false);
      }
    }

    // Mirror / 180° Between-Legs Spirit Vision (180° legs reveals 2x faster!)
    const playerInHaunted = playerRoom === this.hauntedRoom.id;
    const distToHaunted = Math.hypot(
      playerPos.x - this.hauntedRoom.centerX,
      playerPos.z - this.hauntedRoom.centerZ
    );

    const spiritSightActive = isUsingMirror || isBetweenLegs;
    if (spiritSightActive && hasMirrorVision && distToHaunted < (isBetweenLegs ? 12.5 : 9.5)) {
      this.mirrorFocusTimer += dt * (isBetweenLegs ? 2.1 : 1.0) * this.mirrorSpeedMult;
    } else {
      this.mirrorFocusTimer = Math.max(0, this.mirrorFocusTimer - dt * 1.4);
    }

    const mirrorRevealed = this.mirrorFocusTimer >= this.mirrorRevealThreshold;
    const pulseVisible = isBetweenLegs ? true : Math.sin(time * 2.1) > -0.35;
    this.spiritOrbsGroup.visible = spiritSightActive && hasMirrorVision && mirrorRevealed;

    if (this.spiritOrbsGroup.visible) {
      this.spiritOrbs.forEach((orb, idx) => {
        const ang = time * 1.4 + idx * ((Math.PI * 2) / this.spiritOrbs.length);
        orb.position.set(
          Math.cos(ang) * (0.9 + Math.sin(time + idx) * 0.4),
          Math.sin(time * 2.1 + idx * 1.3) * 0.55,
          Math.sin(ang) * (0.9 + Math.cos(time + idx) * 0.4)
        );
      });
      if (!this.mirrorNoticed && playerInHaunted) {
        this.mirrorNoticed = true;
        audio.play('presence', 0.75);
        callbacks.onToast(
          isBetweenLegs
            ? 'เมื่อก้มมองลอดหว่างขา... คุณเห็นดวงไฟและร่างอาถรรพ์ลอยอยู่ชัดเจน!'
            : 'ผ่านกระจกโบราณ... ดวงไฟและเงาวิญญาณค่อยๆ ลอยเผยตัวขึ้นในห้องนี้!',
          true
        );
        callbacks.onLog(`พบเงาอาถรรพ์ผ่านกระจก/ลอดหว่างขาใน${this.hauntedRoom.name}`);
      }
    }

    // Show ghostly silhouette through mirror or between-legs vision
    if (spiritSightActive && hasMirrorVision && mirrorRevealed && pulseVisible && !this.isHunting && playerInHaunted) {
      this.root.visible = true;
      this.ghostLight.intensity = isBetweenLegs ? 2.1 : 1.6;
    } else if (!this.isHunting && !this.isManifested) {
      this.root.visible = false;
      this.ghostLight.intensity = 0;
    }

    // Animate rocking chair energy (Poltergeist visual cue!)
    if (world.rockingChair && this.rockingEnergy > 0) {
      this.rockingEnergy = Math.max(0, this.rockingEnergy - dt * 0.14);
      world.rockingChair.rotation.x = Math.sin(time * 5.2) * 0.22 * this.rockingEnergy;
    }

    // Flicker eerie dim house bulbs during hunt, manifestation, or sudden bulb blackout scare!
    if (this.blackoutTimer > 0) {
      this.blackoutTimer = Math.max(0, this.blackoutTimer - dt);
      if (this.blackoutTimer <= 0) {
        this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 4.0);
        this.eventTimer = Math.max(this.eventTimer, 7.5);
      }
    }
    for (const light of world.houseLights) {
      if (this.blackoutTimer > 0) {
        light.intensity = 0;
      } else if (this.isHunting) {
        light.intensity = Math.random() > 0.58 ? 0.95 : 0.03;
      } else if (this.isManifested) {
        light.intensity = 0.28 + Math.sin(time * 26) * 0.25;
      } else {
        light.intensity = 0.34;
      }
    }

    // --- HUNT MODE (Phasmophobia-style: Front Door Locked + Blinking Ghost + 2-Story Stealth Hiding!) ---
    if (this.isHunting) {
      this.huntTimer -= dt;
      this.setAnimState('hunt');
      this.applyHorrorAnimation(dt, time, true, false);

      const playerFloorY = playerPos.y >= 2.35 ? 3.68 : 0.08;
      const distToPlayer = Math.hypot(
        playerPos.x - this.root.position.x,
        playerPos.z - this.root.position.z
      );
      const sameFloor = Math.abs(this.root.position.y - playerFloorY) < 1.65;
      const dist3d = Math.hypot(distToPlayer, this.root.position.y - playerFloorY);

      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkVisible = !this.blinkVisible;
        const speedFactor = dist3d < 4.5 ? 0.72 : 1.0;
        this.blinkTimer =
          (this.blinkVisible ? 0.2 + Math.random() * 0.2 : 0.14 + Math.random() * 0.22) *
          speedFactor;
      }
      this.root.visible = this.blinkVisible;
      if (this.ghost.id === 'krasue') {
        this.ghostLight.color.setHex(Math.sin(time * 9) > 0 ? 0x6dff9b : 0xff3b2b);
        this.ghostLight.intensity = this.blinkVisible ? 3.8 : 0.65;
      } else {
        this.ghostLight.intensity = this.blinkVisible ? 2.6 : 0;
      }

      if (this.ghost.id !== 'krasue') {
        this.ghostStepTimer -= dt;
        if (this.ghostStepTimer <= 0) {
          const isKuman = this.ghost.id === 'kuman';
          const isHeavy = this.ghost.id === 'phi_pop' || this.ghost.id === 'phi_tai_hong';
          this.ghostStepTimer = isKuman ? 0.27 : isHeavy ? 0.42 : 0.48;
          const stepPitch = isKuman ? 1.48 : isHeavy ? 0.72 : 0.94;
          audio.playSpatial(
            'footstep',
            this.root.position.x,
            this.root.position.z,
            playerPos.x,
            playerPos.z,
            22,
            isHeavy ? 0.96 : 0.78,
            0.35,
            stepPitch
          );
        }
      }

      this.signatureSoundTimer -= dt;
      if (this.signatureSoundTimer <= 0) {
        this.signatureSoundTimer = 4.2 + Math.random() * 2.5;
        if (this.ghost.id === 'nang_ram') {
          audio.playSpatial('thai_pi_mon', this.root.position.x, this.root.position.z, playerPos.x, playerPos.z, 22, 0.72);
        } else if (this.ghost.id === 'phi_pop') {
          audio.playSpatial('breathing', this.root.position.x, this.root.position.z, playerPos.x, playerPos.z, 18, 0.95, 1.4, 0.72);
        } else if (this.ghost.id === 'kuman') {
          audio.playSpatial('child_laugh', this.root.position.x, this.root.position.z, playerPos.x, playerPos.z, 20, 0.85, 1.1, 1.12);
        }
      }

      this.heartbeatCooldown -= dt;
      if (this.heartbeatCooldown <= 0) {
        this.heartbeatCooldown = dist3d < 5.5 ? 0.68 : 1.15;
        audio.play('heartbeat', dist3d < 5.5 ? 0.95 : 0.65);
        callbacks.onHaptic?.(dist3d < 5.5 ? [45, 55, 45] : 28);
        if (dist3d < 14) {
          callbacks.onSoundCue?.(this.root.position.x, this.root.position.z, dist3d < 6 ? 1.0 : 0.55);
        }
      }

      // Check if ghost walks into a placed Sacred Yant Ward!
      for (const yant of tools.placedYants) {
        if (yant.active && this.root.position.distanceTo(yant.pos) < 3.0) {
          yant.active = false;
          yant.light.intensity = 0;
          yant.group.visible = false;
          this.repelHunt(world, audio);
          callbacks.onHuntStateChange(false);
          callbacks.onToast('ผ้ายันต์แดงสว่างวาบและขับไล่วิญญาณร้ายออกไปได้! ประตูหน้าปลดล็อกแล้ว', false);
          callbacks.onLog('ผ้ายันต์ช่วยขับไล่ผีขณะออกล่า');
          return;
        }
      }

      if (playerRoom === 'yard') {
        this.endHuntCalmly(world, callbacks);
        callbacks.onToast('คุณพ้นออกมาถึงเขตศาลพระภูมิได้ทัน! วิญญาณไม่กล้าข้ามออกมา', false);
        return;
      }

      // Stealth Detection Check (2-story floor-aware + True Wall Line-of-Sight + Co-op Multi-Target!)
      const ghostRoom = getRoomAt(this.root.position.x, this.root.position.z, this.root.position.y).id;
      const blockedByDoor = this.isDoorClosedBetween(ghostRoom, playerRoom, world);
      const brightOrNoisy = tools.lanternLit || isUsingMirror || playerSprinting || playerTalking;
      const hasLocalLOS = !blockedByDoor && this.hasLineOfSight(this.root.position, playerPos, world);

      let detected = false;
      if (playerTalking && dist3d < 12.0) {
        detected = true;
        if (!this.voiceHeardWarned) {
          this.voiceHeardWarned = true;
          callbacks.onToast('ผีได้ยินเสียงจากไมค์ของคุณแล้ว!! รีบเงียบเสียงทันที!', true, true);
        }
      } else if (isHidingInWardrobe) {
        if (sameFloor && tools.lanternLit && distToPlayer < 10.5 && !blockedByDoor) {
          detected = true;
        }
      } else if (sameFloor && hasLocalLOS && (distToPlayer < 11.5 || brightOrNoisy)) {
        detected = true;
      } else if (sameFloor && ghostRoom === playerRoom && (distToPlayer < 4.5 || brightOrNoisy)) {
        detected = true;
      } else if (sameFloor && !blockedByDoor && brightOrNoisy && distToPlayer < 8.5) {
        detected = true;
      } else if (!sameFloor && (playerSprinting || playerTalking) && dist3d < 10.5) {
        detected = true;
      }

      // Check alive Co-op Clients too so Host ghost hunts the whole team!
      let bestTargetPos: THREE.Vector3 | null = detected
        ? new THREE.Vector3(playerPos.x, playerFloorY, playerPos.z)
        : null;
      let bestTargetDist = detected ? dist3d : Infinity;
      let anyDirectLOS = detected && hasLocalLOS;

      for (const rp of remotePlayers) {
        if (!rp.alive || rp.spectator) continue;
        const rRoom = getRoomAt(rp.x, rp.z, rp.y).id;
        if (rRoom === 'yard') continue;
        const rFloorY = rp.y >= 2.35 ? 3.68 : 0.08;
        const rVec = new THREE.Vector3(rp.x, rFloorY, rp.z);
        const rDist = this.root.position.distanceTo(rVec);
        const rDoorBlocked = this.isDoorClosedBetween(ghostRoom, rRoom, world);
        const rLOS = !rDoorBlocked && this.hasLineOfSight(this.root.position, rVec, world);
        const rDetected = (rLOS && rDist < 12.0) || (!rDoorBlocked && rp.lanternLit && rDist < 9.5) || (rRoom === ghostRoom && rDist < 4.5);
        if (rDetected && rDist < bestTargetDist) {
          bestTargetDist = rDist;
          bestTargetPos = rVec;
          anyDirectLOS = anyDirectLOS || rLOS;
        }
      }

      this.playerDetectedDuringHunt = detected;

      // Phasmophobia-style Line-of-Sight Speed Ramp (up to +35% speed while maintaining visual contact!)
      if (anyDirectLOS) {
        this.losRamp = Math.min(0.35, this.losRamp + dt * 0.08);
      } else {
        this.losRamp = Math.max(0, this.losRamp - dt * 0.11);
      }

      let traitSpeedMult = 1.0;
      if (this.ghost.id === 'phi_pop' && (playerSanity < 45 || playerRoom === 'kitchen' || ghostRoom === 'kitchen')) {
        traitSpeedMult = 1.22;
      } else if (this.ghost.id === 'phi_tai_hong' && this.spiritDisrespected) {
        traitSpeedMult = 1.15;
      }

      let targetPos: THREE.Vector3;
      let moveSpeed: number;

      if (bestTargetPos) {
        this.lastKnownPlayerPos = bestTargetPos;
        targetPos = bestTargetPos;
        moveSpeed = this.ghost.huntSpeed * this.huntSpeedMult * traitSpeedMult * (1 + this.losRamp);
      } else if (this.lastKnownPlayerPos) {
        targetPos = this.lastKnownPlayerPos;
        moveSpeed = this.ghost.huntSpeed * 0.85 * this.huntSpeedMult * traitSpeedMult * (1 + this.losRamp * 0.5);
        if (this.root.position.distanceTo(targetPos) < 0.9) {
          this.lastKnownPlayerPos = null;
          this.huntPatrolTarget = this.pickRandomPatrolPoint();
        }
      } else {
        targetPos = this.huntPatrolTarget;
        moveSpeed = this.ghost.huntSpeed * 0.68 * this.huntSpeedMult;
        if (this.root.position.distanceTo(targetPos) < 1.0) {
          this.huntPatrolTarget = this.pickRandomPatrolPoint();
        }
      }

      // Catch check only if on same floor & very close AND not safely hidden!
      const safelyInWardrobe = isHidingInWardrobe && !tools.lanternLit && !playerTalking;
      if (
        sameFloor &&
        !safelyInWardrobe &&
        distToPlayer < 1.25 &&
        (!blockedByDoor || ghostRoom === playerRoom)
      ) {
        this.isHunting = false;
        this.playerDetectedDuringHunt = false;
        this.losRamp = 0;
        this.setFrontDoorLocked(world, false);
        callbacks.onHuntStateChange(false);
        callbacks.onHaptic?.([120, 60, 220]);
        callbacks.onPlayerCaught();
        return;
      }

      // Waypoint Pathfinding (routes cleanly through doorways & stairs instead of clipping walls)
      const needFloorChange = Math.abs(targetPos.y - this.root.position.y) > 1.5;
      let moveTarget = this.getNextWaypoint(this.root.position, targetPos, world);
      if (needFloorChange) {
        const stairEntryZ = targetPos.y > this.root.position.y ? 1.15 : -1.85;
        const onStairs =
          this.root.position.x > 2.15 &&
          this.root.position.x < 4.15 &&
          this.root.position.z >= -2.1 &&
          this.root.position.z <= 1.45;
        if (!onStairs) {
          moveTarget = this.getNextWaypoint(
            this.root.position,
            new THREE.Vector3(3.15, this.root.position.y, stairEntryZ),
            world
          );
        } else {
          const stairExitZ = targetPos.y > this.root.position.y ? -2.25 : 1.5;
          moveTarget = new THREE.Vector3(3.15, targetPos.y, stairExitZ);
        }
      }

      const dir = new THREE.Vector3(
        moveTarget.x - this.root.position.x,
        0,
        moveTarget.z - this.root.position.z
      );
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        this.root.position.addScaledVector(dir, moveSpeed * dt);
        this.root.rotation.y = Math.atan2(dir.x, dir.z);
      }

      // Smooth vertical elevation on staircase or floor
      const inStairFootprint =
        this.root.position.x >= 2.15 &&
        this.root.position.x <= 4.15 &&
        this.root.position.z >= -1.95 &&
        this.root.position.z <= 1.35;
      let baseGhostY = targetPos.y > 2.2 && !needFloorChange ? 3.68 : 0.08;
      if (inStairFootprint) {
        const st = THREE.MathUtils.clamp((1.3 - this.root.position.z) / 3.2, 0, 1);
        baseGhostY = 0.08 + st * 3.6;
      } else {
        baseGhostY = this.root.position.y >= 2.2 ? 3.68 : 0.08;
      }
      const floatBob = this.ghost.floatHeight > 0 ? Math.sin(time * 4.5) * 0.16 : 0;
      this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, baseGhostY + floatBob, Math.min(1, dt * 8));

      if (this.huntTimer <= 0) {
        this.endHuntCalmly(world, callbacks);
        callbacks.onToast('เสียงกระแทกเงียบลง... ประตูหน้าบ้านปลดล็อกแล้ว ผีสงบลงชั่วคราว', false);
      }
      return;
    }

    // --- NON-HUNT ROAMING & CLOSE-UP GHOST EVENTS ---
    this.applyHorrorAnimation(dt, time, false, this.isManifested);
    const wrathCooldownRate = this.ghost.id === 'phi_tai_hong' && this.spiritDisrespected ? 1.45 : 1.0;
    this.huntCooldown = Math.max(0, this.huntCooldown - dt * wrathCooldownRate);

    if (playerRoom !== 'yard' && !sequenceBusy && this.eventBusyCooldown <= 0) {
      this.signatureSoundTimer -= dt;
      if (this.signatureSoundTimer <= 0) {
        this.signatureSoundTimer = 18 + Math.random() * 12;
        const gx = this.root.position.x;
        const gz = this.root.position.z;
        if (this.ghost.id === 'nang_ram') {
          audio.playSpatial('thai_pi_mon', gx, gz, playerPos.x, playerPos.z, 22, 0.58);
        } else if (this.ghost.id === 'phi_pop' && playerPos.distanceTo(this.root.position) < 9.5) {
          audio.playSpatial('breathing', gx, gz, playerPos.x, playerPos.z, 14, 0.82, 1.45, 0.72);
        } else if (this.ghost.id === 'kuman') {
          audio.playSpatial('child_laugh', gx, gz, playerPos.x, playerPos.z, 20, 0.75, 1.0, 1.15);
        }
      }
    }

    // Handle active close-up Ghost Event (Corner Stare or Fake-out Lunge!)
    if (this.manifestTimer > 0) {
      this.manifestTimer -= dt;
      this.root.visible = Math.sin(time * 28) > -0.65;
      this.ghostLight.intensity = 2.0;

      const toPlayer = new THREE.Vector3(
        playerPos.x - this.root.position.x,
        0,
        playerPos.z - this.root.position.z
      );
      const dist = toPlayer.length();
      if (dist > 0.05) {
        toPlayer.normalize();
        this.root.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      }

      if (this.manifestMode === 'lunge') {
        this.setAnimState('hunt');
        if (dist > 1.25) {
          this.root.position.addScaledVector(toPlayer, 5.4 * dt);
        } else {
          this.manifestTimer = 0;
          audio.play('breath_ear', 1.0);
          audio.play('stinger', 0.9);
          callbacks.onSanityDrop(15);
          callbacks.onToast('ร่างผีพุ่งเข้าประชิดหน้าแล้วอันตรธานหายไปต่อหน้าต่อตา!', true);
        }
      }

      if (this.manifestTimer <= 0) {
        this.isManifested = false;
        this.manifestMode = 'none';
        this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 4.5);
        this.eventTimer = Math.max(this.eventTimer, 8.5);
        this.root.visible = false;
        this.root.rotation.z = 0;
        this.setAnimState('idle');
        this.root.position.set(
          this.hauntedRoom.centerX,
          getRoomFloorY(this.hauntedRoom),
          this.hauntedRoom.centerZ
        );
      }
      return;
    }

    // Handle 2.8s Howling Dog Warning Countdown before Hunt actually begins!
    if (this.huntWarningActive) {
      this.huntWarningTimer -= dt;
      if (this.huntWarningTimer <= 0) {
        this.huntWarningActive = false;
        this.isHunting = true;
        this.playerDetectedDuringHunt = false;
        this.voiceHeardWarned = false;
        this.huntTimer = this.huntDurationSec;
        this.blinkTimer = 0.25;
        this.blinkVisible = true;
        this.lastKnownPlayerPos = null;
        this.huntPatrolTarget = this.pickRandomPatrolPoint();
        this.root.rotation.z = 0;
        this.root.position.set(
          this.hauntedRoom.centerX,
          getRoomFloorY(this.hauntedRoom),
          this.hauntedRoom.centerZ
        );
        this.setFrontDoorLocked(world, true, audio);
        audio.play('growl', 0.95);
        audio.play('stinger', 0.85);
        callbacks.onHuntStateChange(true);
        callbacks.onToast(
          'ปัง! ประตูหน้าบ้านกระแทกปิดล็อก! ผีออกล่าแล้ว — รีบเข้าห้องปิดประตู + ดับตะเกียง หรือชูผ้ายันต์ [6]!',
          true,
          true
        );
        callbacks.onLog(`ประตูหน้าล็อก! ผีออกล่าจาก${this.hauntedRoom.name}`);
      }
      return;
    }

    // Subtle roaming inside haunted room
    const hauntedY = getRoomFloorY(this.hauntedRoom);
    const toTarget = new THREE.Vector3().subVectors(this.roamTarget, this.root.position);
    toTarget.y = 0;
    if (toTarget.length() < 0.35) {
      this.roamTarget.set(
        THREE.MathUtils.lerp(this.hauntedRoom.minX + 1.0, this.hauntedRoom.maxX - 1.0, Math.random()),
        hauntedY,
        THREE.MathUtils.lerp(this.hauntedRoom.minZ + 1.0, this.hauntedRoom.maxZ - 1.0, Math.random())
      );
    } else {
      toTarget.normalize();
      this.root.position.addScaledVector(toTarget, 0.85 * dt);
      this.root.position.y = hauntedY;
      this.root.rotation.y = Math.atan2(toTarget.x, toTarget.z);
    }

    // Only trigger major events / hunts when player is inside the house (past the porch)!
    const playerInsideHouse = playerRoom !== 'yard' && playerRoom !== 'porch';
    if (!playerInsideHouse) return;

    // Pause event & hunt triggers while another active scare sequence or breathing cooldown is running
    if (sequenceBusy || this.eventBusyCooldown > 0) return;

    // Check Hunt trigger -> starts with 2.8s Thai Midnight Dog Howl omen!
    // Voice provocation (taunts / profanity / calling ghost name) raises sanity threshold & hunt chance!
    const cappedActivityMult = Math.min(1.6, activityMultiplier);
    const angerSanityBonus = (this.angerLevel / 100) * 28;
    const angerHuntMult = 1 + (this.angerLevel / 100) * 2.4;
    if (
      !this.tutorialSafeMode &&
      this.huntCooldown <= 0 &&
      playerSanity <= this.ghost.huntSanityThreshold + angerSanityBonus &&
      Math.random() < dt * 0.14 * cappedActivityMult * angerHuntMult
    ) {
      this.huntWarningActive = true;
      this.huntWarningTimer = 2.8;
      audio.playDogHowl();
      callbacks.onToast(
        'บรู้ววว... หมาหน้าบ้านหอนโหยหวน! ลางร้ายก่อนผีออกล่า — รีบหาห้องซ่อนเดี๋ยวนี้!',
        true,
        true
      );
      return;
    }

    // Tension Director: cycles calm -> building -> peak waves for natural horror suspense
    this.tensionTimer -= dt;
    if (this.tensionTimer <= 0) {
      if (this.tensionPhase === 'calm') {
        this.tensionPhase = 'building';
        this.tensionTimer = 26 + Math.random() * 10;
      } else if (this.tensionPhase === 'building') {
        this.tensionPhase = 'peak';
        this.tensionTimer = 18 + Math.random() * 8;
      } else {
        this.tensionPhase = 'calm';
        this.tensionTimer = 22 + Math.random() * 10;
      }
    }
    const tensionMult =
      this.tensionPhase === 'calm' ? 0.68 : this.tensionPhase === 'building' ? 1.0 : 1.24;

    // Ghost Room Shifting (Hard / Nightmare): ghost may relocate haunted room over time!
    if (allowRoomShift && !this.tutorialSafeMode) {
      this.roomShiftCooldown -= dt;
      if (this.roomShiftCooldown <= 0) {
        this.roomShiftCooldown = 85 + Math.random() * 40;
        const others = HAUNTABLE_ROOMS.filter((r) => r.id !== this.hauntedRoom.id);
        if (others.length > 0) {
          const nextRoom = others[Math.floor(Math.random() * others.length)];
          this.setHauntedRoomById(nextRoom.id);
          callbacks.onRoomShift?.(nextRoom);
        }
      }
    }

    // Paranormal Activity Timer (balanced pacing with Tension Director & capped multiplier)
    const effectiveRate = Math.min(1.6, this.ghost.activityRate * activityMultiplier * tensionMult);
    this.eventTimer -= dt * effectiveRate;
    if (this.eventTimer <= 0) {
      this.eventTimer = 10.5 + Math.random() * 7.5;
      this.eventBusyCooldown = 3.2;
      this.triggerParanormalEvent(
        playerPos,
        playerYaw,
        playerRoom,
        hasPoltergeist,
        world,
        tools,
        audio,
        callbacks
      );
    }
  }

  private endHuntCalmly(
    world: WorldHandles,
    callbacks: { onHuntStateChange: (hunting: boolean) => void }
  ): void {
    this.isHunting = false;
    this.huntWarningActive = false;
    this.playerDetectedDuringHunt = false;
    this.huntCooldown = 28;
    this.angerLevel = Math.max(0, this.angerLevel * 0.35);
    this.eventBusyCooldown = Math.max(this.eventBusyCooldown, 5.0);
    this.eventTimer = Math.max(this.eventTimer, 9.5);
    this.root.visible = false;
    this.root.rotation.z = 0;
    this.setAnimState('idle');
    this.setFrontDoorLocked(world, false);
    this.root.position.set(
      this.hauntedRoom.centerX,
      getRoomFloorY(this.hauntedRoom),
      this.hauntedRoom.centerZ
    );
    callbacks.onHuntStateChange(false);
  }

  private triggerParanormalEvent(
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerRoom: RoomId,
    hasPoltergeist: boolean,
    world: WorldHandles,
    tools: OccultToolsManager,
    audio: AudioManager,
    callbacks: {
      onToast: (msg: string, spooky?: boolean, urgent?: boolean) => void;
      onLog: (entry: string) => void;
      onSanityDrop: (amount: number) => void;
      onSoundCue?: (wx: number, wz: number, intensity: number) => void;
      onHaptic?: (pattern: number | number[]) => void;
    }
  ): void {
    const roll = Math.random();
    const gx = this.root.position.x;
    const gz = this.root.position.z;
    const gid = this.ghost.id;

    // 1. Poltergeist event (Evidence: poltergeist — Kuman & Phi Pop trigger aggressively!)
    const polterThreshold = gid === 'kuman' || gid === 'phi_pop' ? 0.38 : 0.28;
    if (hasPoltergeist && roll < polterThreshold) {
      this.rockingEnergy = 1.0;
      audio.playSpatial('furniture_scrape', gx, gz, playerPos.x, playerPos.z, 22, 0.92);
      audio.playSpatial('object_drop', gx, gz, playerPos.x, playerPos.z, 22, 0.85);
      callbacks.onSoundCue?.(gx, gz, 0.9);

      for (const prop of world.poltergeistProps) {
        const pr = getRoomAt(prop.position.x, prop.position.z);
        if (pr.id === this.hauntedRoom.id || Math.random() < 0.35) {
          prop.rotation.y += (Math.random() - 0.5) * 0.65;
          prop.rotation.z = THREE.MathUtils.clamp(prop.rotation.z + (Math.random() - 0.5) * 0.22, -0.35, 0.35);
          prop.position.x += (Math.random() - 0.5) * 0.14;
        }
      }

      if (!this.poltergeistNoticed) {
        this.poltergeistNoticed = true;
        callbacks.onLog(`ได้ยินเสียงข้าวของขยับ/เก้าอี้โยกเองบริเวณ${this.hauntedRoom.name}`);
      }
      callbacks.onToast(
        `เสียงข้าวของกระแทกและเก้าอี้ขยับเองดังมาจากแถว${this.hauntedRoom.name}!`,
        true
      );
      return;
    }

    // 1b. Physical Door Creak / Slam + Smudged Ghostly Handprint Trace!
    const doorChance = gid === 'phi_tai_hong' ? 0.44 : 0.37;
    if (roll < doorChance) {
      const candidateDoors = world.doors.filter((d) => d.id !== 'front' && !d.lockedForHunt);
      const roomDoor =
        candidateDoors.find((d) => d.id === this.hauntedRoom.id) ??
        candidateDoors[Math.floor(Math.random() * candidateDoors.length)];
      if (roomDoor) {
        const wasOpen = roomDoor.isOpen;
        roomDoor.isOpen = !wasOpen;
        const dPos = new THREE.Vector3();
        roomDoor.pivot.getWorldPosition(dPos);
        const bloody = gid === 'phi_tai_hong';
        audio.playSpatial(
          bloody && wasOpen ? 'window_slam' : 'door_creak',
          dPos.x,
          dPos.z,
          playerPos.x,
          playerPos.z,
          24,
          bloody ? 0.96 : 0.84
        );
        // Leave an eerie dark or bloody smudged handprint right beside the doorframe!
        const printPos = new THREE.Vector3(dPos.x + (Math.random() - 0.5) * 0.25, 1.32 + Math.random() * 0.25, dPos.z + 0.12);
        world.addHandprintTrace(printPos, roomDoor.closedAngle, bloody);
        callbacks.onSoundCue?.(dPos.x, dPos.z, bloody ? 1.0 : 0.75);
        if (bloody) callbacks.onHaptic?.(55);
        callbacks.onToast(
          bloody
            ? `ปัง!! ${roomDoor.label}กระแทกเองอย่างแรง — เหมือนมีรอยฝ่ามือเปื้อนเลือดติดอยู่แถวบานประตู!`
            : `แอ๊ดดด... ${roomDoor.label}${roomDoor.isOpen ? 'แง้มเปิด' : 'ปิดลง'}เองช้าๆ จากอีกฝั่ง!`,
          true
        );
        callbacks.onLog(`${roomDoor.label}${roomDoor.isOpen ? 'แง้มเปิด' : 'กระแทกปิด'}เองอย่างปริศนา`);
        return;
      }
    }

    // 2. Blow out player's lantern if ghost has flame_blue (Kuman prefers playful pranks over extinguishing lantern!)
    if (
      this.ghost.evidence.includes('flame_blue') &&
      gid !== 'kuman' &&
      playerRoom === this.hauntedRoom.id &&
      tools.lanternLit &&
      roll < 0.52
    ) {
      if (tools.blessedOilShieldLeft > 0) {
        tools.blessedOilShieldLeft--;
        audio.play('breath_ear', 0.75);
        audio.playRitualChime();
        callbacks.onToast('ลมอาถรรพ์พัดวูบ! แต่น้ำมันตะเกียงเสกสว่างวาบป้องกันเปลวไฟไม่ให้ดับได้!', false);
        callbacks.onLog('น้ำมันตะเกียงเสกช่วยกันผีเป่าไฟตะเกียงดับ');
        return;
      }
      tools.lanternLit = false;
      audio.play('breath_ear', 0.9);
      callbacks.onSanityDrop(7);
      callbacks.onToast('ลมเย็นพัดวูบข้างหู! ตะเกียงดับพรึบลงเอง — กดคลิกซ้ายหรือ [F] เพื่อจุดใหม่', true);
      callbacks.onLog('ไฟตะเกียงถูกลมปริศนาเป่าดับในห้องผีสิง');
      return;
    }

    // 3. Haunted Vintage Radio turns itself on! (Kuman & Nang Ram love playing the radio)
    if (!world.radioOn && roll < (gid === 'kuman' || gid === 'nang_ram' ? 0.65 : 0.58)) {
      world.radioOn = true;
      audio.playRadioStatic(1.8);
      audio.playSpatial(
        gid === 'kuman' ? 'haunted_musicbox' : Math.random() < 0.7 ? 'thai_pi_mon' : 'thai_piphat_mon',
        world.radioGroup.position.x,
        world.radioGroup.position.z,
        playerPos.x,
        playerPos.z,
        22,
        0.65
      );
      callbacks.onToast('แกรก... ซ่าาา... วิทยุเก่ากลางห้องโถงเปิดเสียงเพลงหลอนขึ้นมาเอง!!', true);
      return;
    }

    // 4. "อย่าหันหลัง!" (Don't Look Back Thai Taboo Trap!)
    if (this.dontLookBackTimer <= 0 && playerRoom !== 'porch' && roll < 0.72) {
      this.dontLookBackTimer = 4.0;
      this.dontLookBackStartYaw = playerYaw;
      audio.play('passing_whisper', 0.95);
      audio.play('distorted_voice', 0.55);
      callbacks.onToast(
        'มีเสียงกระซิบเรียกชื่อคุณมาจากข้างหลัง... อย่าหันกลับไปมองเด็ดขาด!',
        true,
        true
      );
      return;
    }

    // 5. Sudden Bulb Blackout + Whisper Behind Neck, OR Upstairs Footsteps Pacing Overhead!
    if (roll < 0.86) {
      if (this.blackoutTimer <= 0 && Math.random() < 0.42) {
        this.blackoutTimer = 4.2;
        audio.play('breath_ear', 0.92);
        audio.play('passing_whisper', 0.78);
        callbacks.onHaptic?.([40, 40, 70]);
        callbacks.onSanityDrop(6);
        callbacks.onToast('พรึบ!! หลอดไฟทั้งเรือนดับวูบลงพร้อมเสียงลมหายใจเย็นเยือกข้างต้นคอ!', true);
        return;
      }
      if (playerPos.y < 2.2 && Math.random() < 0.55) {
        // Heavy footsteps pacing directly across the Floor 2 wooden floorboards overhead!
        audio.playSpatial('floor_creak_1', playerPos.x + 0.5, playerPos.z - 0.5, playerPos.x, playerPos.z, 18, 0.95);
        setTimeout(() => {
          audio.playSpatial('footstep', playerPos.x - 0.6, playerPos.z - 0.8, playerPos.x, playerPos.z, 18, 0.9, 0.4, 0.76);
        }, 420);
        setTimeout(() => {
          audio.playSpatial('footstep', playerPos.x + 0.4, playerPos.z - 1.2, playerPos.x, playerPos.z, 18, 0.86, 0.4, 0.74);
        }, 900);
        callbacks.onSanityDrop(5);
        callbacks.onToast('ตึง... ตึง... ตึง... มีเสียงฝีเท้าหนักๆ เดินวนอยู่บนพื้นไม้ชั้น 2 เหนือหัวคุณ!', true);
        callbacks.onLog('ได้ยินเสียงฝีเท้าหนักๆ เดินวนอยู่บนชั้น 2 เหนือศีรษะ');
        return;
      }

      const sounds = [
        'whisper_1',
        'three_knocks',
        'dragged_chain',
        'child_laugh',
        'lone_door',
        'floor_creak_1',
      ] as const;
      const pick =
        gid === 'kuman' && Math.random() < 0.55
          ? 'child_laugh'
          : gid === 'nang_ram' && Math.random() < 0.5
            ? 'thai_pi_mon'
            : sounds[Math.floor(Math.random() * sounds.length)];
      audio.playSpatial(pick, gx, gz, playerPos.x, playerPos.z, 24, 0.88);
      callbacks.onSoundCue?.(gx, gz, 0.8);
      if (playerRoom === this.hauntedRoom.id) {
        callbacks.onSanityDrop(4);
        const msg =
          pick === 'three_knocks'
            ? 'ก๊อก... ก๊อก... ก๊อก... เสียงเคาะไม้สามครั้งดังมาจากในความมืด!'
            : pick === 'dragged_chain'
              ? 'ครืดดด... เสียงเหมือนโซ่ตรวนหรือของหนักถูกลากผ่านพื้นไม้ใกล้ๆ!'
              : pick === 'child_laugh'
                ? 'คิกคิก... มีเสียงหัวเราะเด็กแผ่วๆ แว่วมาจากมุมมืดในเรือน!'
                : pick === 'thai_pi_mon'
                  ? 'เสียงปี่มอญโหยหวนแว่วดังลอยมาจากมุมมืดในห้องนี้...'
                  : 'คุณรู้สึกขนลุกซู่... มีเสียงกระซิบแผ่วเบาอยู่ใกล้มาก';
        callbacks.onToast(msg, true);
      }
      return;
    }

    // 6. Close-Up Ghost Event (2-story floor-aware!): Shadow Corner Silhouette, Upside-down Ceiling Hang, Corner Stare, OR Fake-Out Lunge!
    if (playerRoom !== 'yard' && playerRoom !== 'porch') {
      const playerFloorY = playerPos.y >= 2.35 ? 3.68 : 0.08;
      const currentRoomName = getRoomAt(playerPos.x, playerPos.z, playerPos.y).name;
      const fwd = new THREE.Vector3(-Math.sin(playerYaw), 0, -Math.cos(playerYaw));
      const modeRoll = Math.random();
      const mode: ManifestMode =
        gid === 'nang_tani' && modeRoll < 0.55
          ? 'shadow_corner'
          : modeRoll < 0.28
            ? 'shadow_corner'
            : modeRoll < 0.54
              ? 'ceiling'
              : modeRoll < 0.78
                ? 'stare'
                : 'lunge';
      const spawnDist =
        mode === 'lunge' ? 4.6 : mode === 'shadow_corner' ? 5.2 : mode === 'ceiling' ? 3.2 : 3.6;
      const sx = THREE.MathUtils.clamp(playerPos.x + fwd.x * spawnDist, -9.2, 9.2);
      const sz = THREE.MathUtils.clamp(playerPos.z + fwd.z * spawnDist, -9.2, 2.8);

      if (mode === 'ceiling') {
        this.root.position.set(sx, playerFloorY + 3.3, sz);
        this.root.rotation.z = Math.PI;
      } else {
        this.root.position.set(sx, playerFloorY, sz);
        this.root.rotation.z = 0;
      }

      this.isManifested = true;
      this.manifestMode = mode;
      this.manifestTimer = mode === 'shadow_corner' ? 1.85 : mode === 'lunge' ? 2.4 : 2.3;

      audio.playSpatial(
        mode === 'lunge' || mode === 'shadow_corner' ? 'spirit_whoosh' : 'shadow_appear',
        sx,
        sz,
        playerPos.x,
        playerPos.z,
        22,
        0.92
      );
      callbacks.onSoundCue?.(sx, sz, 1.0);
      callbacks.onHaptic?.([50, 40, 90]);
      if (mode === 'shadow_corner') {
        callbacks.onSanityDrop(9);
        callbacks.onToast('เงาตะคุ่มสีดำยืนจ้องคุณเงียบๆ จากมุมห้อง ก่อนจะเลือนหายไปกับความมืด!', true);
        callbacks.onLog(`พบเงาดำยืนจ้องจากมุมมืดใน${currentRoomName}`);
      } else if (mode === 'ceiling') {
        audio.play('gasp_suckback', 0.92);
        callbacks.onSanityDrop(13);
        callbacks.onToast('เงยหน้าสิ... มีร่างห้อยหัวลงมาจากขื่อเพดานจ้องมองคุณอยู่!', true);
        callbacks.onLog(`ผีโผล่ห้อยหัวลงมาจากเพดานใน${currentRoomName}`);
      } else if (mode === 'stare') {
        audio.playSpatial('creepy_laugh', sx, sz, playerPos.x, playerPos.z, 20, 0.82);
        callbacks.onSanityDrop(12);
        callbacks.onToast('ร่างวิญญาณยืนจ้องคุณเงียบๆ อยู่เบื้องหน้า!', true);
        callbacks.onLog(`ผีโผล่ยืนจ้องใกล้ตัวใน${currentRoomName}`);
      } else {
        audio.playSpatial('manifest', sx, sz, playerPos.x, playerPos.z, 20, 0.88);
        callbacks.onLog(`ผีพุ่งชาร์จหลอกใน${currentRoomName}`);
      }
    }
  }
}