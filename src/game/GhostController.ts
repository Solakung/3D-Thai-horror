import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AudioManager } from './AudioManager';
import { getRoomAt, HAUNTABLE_ROOMS } from './ghostData';
import type { GhostDefinition, RoomBounds, RoomId } from './types';
import type { WorldHandles } from './WorldBuilder';
import type { OccultToolsManager } from './OccultTools';

type ManifestMode = 'none' | 'stare' | 'lunge' | 'ceiling';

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

  private roamTarget = new THREE.Vector3();
  private huntPatrolTarget = new THREE.Vector3();
  private lastKnownPlayerPos: THREE.Vector3 | null = null;
  private eventTimer = 5;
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
  private dontLookBackTimer = 0;
  private dontLookBackStartYaw = 0;
  private radioStaticCooldown = 0;
  private dollMovedNoticed = false;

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

  public async spawnForNight(ghost: GhostDefinition, room?: RoomBounds): Promise<void> {
    this.ghost = ghost;
    this.hauntedRoom =
      room ?? HAUNTABLE_ROOMS[Math.floor(Math.random() * HAUNTABLE_ROOMS.length)];

    this.isHunting = false;
    this.isManifested = false;
    this.playerDetectedDuringHunt = false;
    this.huntWarningActive = false;
    this.manifestMode = 'none';
    this.lastKnownPlayerPos = null;
    this.eventTimer = 4.5;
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
    this.dontLookBackTimer = 0;
    this.radioStaticCooldown = 0;
    this.dollMovedNoticed = false;

    this.root.rotation.set(0, 0, 0);
    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
    this.roamTarget.copy(this.root.position);
    this.huntPatrolTarget.copy(this.root.position);
    this.spiritOrbsGroup.position.set(this.hauntedRoom.centerX, 1.35, this.hauntedRoom.centerZ);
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

      // Give eerie ghostly rim glow
      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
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
    this.eventTimer = Math.max(this.eventTimer, 10);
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
    callbacks: { onToast: (msg: string, spooky?: boolean) => void; onLog: (entry: string) => void }
  ): void {
    if (this.isHunting || this.huntWarningActive) return;
    this.huntWarningActive = true;
    this.huntWarningTimer = 2.6;
    audio.playDogHowl();
    audio.play('scream', 0.8);
    callbacks.onToast(
      'เพล้ง!! ถ้วยแก้วแตก! หมาหน้าบ้านหอนโหยหวน — วิญญาณพิโรธกำลังจะออกล่า รีบหาที่ซ่อน!',
      true
    );
    callbacks.onLog('ถ้วยแก้วแตกจากกระดานผีถ้วยแก้ว! เกิด Cursed Hunt!');
  }

  public forceRevealForOuija(audio: AudioManager): void {
    this.isManifested = true;
    this.manifestMode = 'stare';
    this.manifestTimer = 3.2;
    this.root.rotation.z = 0;
    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
    this.root.visible = true;
    this.ghostLight.intensity = 2.4;
    audio.play('manifest', 0.9);
  }

  private pickRandomPatrolPoint(): THREE.Vector3 {
    const room = HAUNTABLE_ROOMS[Math.floor(Math.random() * HAUNTABLE_ROOMS.length)];
    return new THREE.Vector3(
      THREE.MathUtils.lerp(room.minX + 1.2, room.maxX - 1.2, Math.random()),
      0.08,
      THREE.MathUtils.lerp(room.minZ + 1.2, room.maxZ - 1.2, Math.random())
    );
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
      onToast: (msg: string, spooky?: boolean) => void;
      onLog: (entry: string) => void;
      onSanityDrop: (amount: number) => void;
      onPlayerCaught: () => void;
      onHuntStateChange: (hunting: boolean) => void;
    }
  ): void {
    if (!this.ghost) return;
    if (this.mixer) this.mixer.update(dt);

    const hasMirrorVision = this.ghost.evidence.includes('mirror_vision');
    const hasPoltergeist = this.ghost.evidence.includes('poltergeist');

    // Update Haunted Radio glow & periodic static / Thai Pi Mon funeral music if turned on by ghost
    world.radioLight.intensity = world.radioOn ? 1.1 + Math.sin(time * 16) * 0.35 : 0;
    if (world.radioOn && playerRoom !== 'yard') {
      this.radioStaticCooldown -= dt;
      if (this.radioStaticCooldown <= 0) {
        this.radioStaticCooldown = 12.0 + Math.random() * 6.0;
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
        } else if (dot > 0.72 && distDoll < 4.5 && !this.dollMovedNoticed && time > 12) {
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
        callbacks.onSanityDrop(18);
        callbacks.onToast('คุณเผลอหันหลังไปตามเสียงเรียก!! เงาร่างผีจ้องประชิดหน้า!', true);
        callbacks.onLog('เผลอหันหลังตามเสียงเรียกปริศนาจนเสียขวัญหนัก');
      } else if (this.dontLookBackTimer <= 0) {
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

    // Flicker house lights during hunt or manifestation
    for (const light of world.houseLights) {
      if (this.isHunting) {
        light.intensity = Math.random() > 0.55 ? 1.6 : 0.08;
      } else if (this.isManifested) {
        light.intensity = 0.45 + Math.sin(time * 26) * 0.42;
      } else {
        light.intensity = 1.1;
      }
    }

    // --- HUNT MODE (Phasmophobia-style: Front Door Locked + Blinking Ghost + Stealth Hiding!) ---
    if (this.isHunting) {
      this.huntTimer -= dt;
      this.setAnimState('hunt');

      // Irregular Hunt Blink (ผีกระพริบติดๆ ดับๆ ระหว่างไล่ล่า!)
      const distToPlayer = Math.hypot(
        playerPos.x - this.root.position.x,
        playerPos.z - this.root.position.z
      );
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkVisible = !this.blinkVisible;
        const speedFactor = distToPlayer < 4.5 ? 0.72 : 1.0;
        this.blinkTimer =
          (this.blinkVisible ? 0.2 + Math.random() * 0.2 : 0.14 + Math.random() * 0.22) *
          speedFactor;
      }
      this.root.visible = this.blinkVisible;
      this.ghostLight.intensity = this.blinkVisible ? 2.5 : 0;

      // Heartbeat loop (faster when closer!)
      this.heartbeatCooldown -= dt;
      if (this.heartbeatCooldown <= 0) {
        this.heartbeatCooldown = distToPlayer < 5.5 ? 0.7 : 1.15;
        audio.play('heartbeat', distToPlayer < 5.5 ? 0.95 : 0.65);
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

      // If player somehow escaped outside yard, end hunt
      if (playerRoom === 'yard') {
        this.endHuntCalmly(world, callbacks);
        callbacks.onToast('คุณพ้นออกมาถึงเขตศาลพระภูมิได้ทัน! วิญญาณไม่กล้าข้ามออกมา', false);
        return;
      }

      // Stealth Detection Check: does the ghost see/sense the player?
      const ghostRoom = getRoomAt(this.root.position.x, this.root.position.z).id;
      const blockedByDoor = this.isDoorClosedBetween(ghostRoom, playerRoom, world);
      const brightOrNoisy = tools.lanternLit || isUsingMirror || playerSprinting;

      let detected = false;
      if (isHidingInWardrobe) {
        // Safely hidden inside the antique wardrobe as long as lantern stays OFF!
        if (tools.lanternLit && distToPlayer < 10.5) {
          detected = true;
        }
      } else if (ghostRoom === playerRoom && (distToPlayer < 4.8 || brightOrNoisy)) {
        detected = true;
      } else if (!blockedByDoor && brightOrNoisy && distToPlayer < 9.0) {
        detected = true;
      } else if (!blockedByDoor && distToPlayer < 3.2) {
        detected = true;
      }

      this.playerDetectedDuringHunt = detected;

      let targetPos: THREE.Vector3;
      let moveSpeed: number;

      if (detected) {
        this.lastKnownPlayerPos = new THREE.Vector3(playerPos.x, 0.08, playerPos.z);
        targetPos = this.lastKnownPlayerPos;
        moveSpeed = this.ghost.huntSpeed * this.huntSpeedMult;
      } else if (this.lastKnownPlayerPos) {
        targetPos = this.lastKnownPlayerPos;
        moveSpeed = this.ghost.huntSpeed * 0.85 * this.huntSpeedMult;
        if (this.root.position.distanceTo(targetPos) < 0.8) {
          this.lastKnownPlayerPos = null;
          this.huntPatrolTarget = this.pickRandomPatrolPoint();
        }
      } else {
        targetPos = this.huntPatrolTarget;
        moveSpeed = this.ghost.huntSpeed * 0.68 * this.huntSpeedMult;
        if (this.root.position.distanceTo(targetPos) < 0.9) {
          this.huntPatrolTarget = this.pickRandomPatrolPoint();
        }
      }

      // Catch check only if very close AND not safely hidden in a dark wardrobe or behind a closed door
      const safelyInWardrobe = isHidingInWardrobe && !tools.lanternLit;
      if (
        !safelyInWardrobe &&
        distToPlayer < 1.25 &&
        (!blockedByDoor || ghostRoom === playerRoom)
      ) {
        this.isHunting = false;
        this.playerDetectedDuringHunt = false;
        this.setFrontDoorLocked(world, false);
        callbacks.onHuntStateChange(false);
        callbacks.onPlayerCaught();
        return;
      }

      const dir = new THREE.Vector3(
        targetPos.x - this.root.position.x,
        0,
        targetPos.z - this.root.position.z
      );
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        this.root.position.addScaledVector(dir, moveSpeed * dt);
        this.root.rotation.y = Math.atan2(dir.x, dir.z);
      }
      if (this.ghost.floatHeight > 0) {
        this.root.position.y = 0.08 + Math.sin(time * 4.5) * 0.16;
      }

      if (this.huntTimer <= 0) {
        this.endHuntCalmly(world, callbacks);
        callbacks.onToast('เสียงกระแทกเงียบลง... ประตูหน้าบ้านปลดล็อกแล้ว ผีสงบลงชั่วคราว', false);
      }
      return;
    }

    // --- NON-HUNT ROAMING & CLOSE-UP GHOST EVENTS ---
    this.huntCooldown = Math.max(0, this.huntCooldown - dt);

    // Handle active close-up Ghost Event (Corner Stare or Fake-out Lunge!)
    if (this.manifestTimer > 0) {
      this.manifestTimer -= dt;
      // Subtle rapid flicker during ghost event
      this.root.visible = Math.sin(time * 28) > -0.65;
      this.ghostLight.intensity = 2.0;

      // Always face the player during close-up event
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
          // Vanish right in the player's face!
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
        this.root.visible = false;
        this.root.rotation.z = 0;
        this.setAnimState('idle');
        this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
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
        this.huntTimer = this.huntDurationSec;
        this.blinkTimer = 0.25;
        this.blinkVisible = true;
        this.lastKnownPlayerPos = null;
        this.huntPatrolTarget = this.pickRandomPatrolPoint();
        this.root.rotation.z = 0;
        this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
        this.setFrontDoorLocked(world, true, audio);
        audio.play('growl', 0.95);
        audio.play('stinger', 0.85);
        callbacks.onHuntStateChange(true);
        callbacks.onToast(
          'ปัง! ประตูหน้าบ้านกระแทกปิดล็อก! ผีออกล่าแล้ว — รีบเข้าห้องปิดประตู + ดับตะเกียง หรือชูผ้ายันต์ [6]!',
          true
        );
        callbacks.onLog(`ประตูหน้าล็อก! ผีออกล่าจาก${this.hauntedRoom.name}`);
      }
      return;
    }

    // Subtle roaming inside haunted room
    const toTarget = new THREE.Vector3().subVectors(this.roamTarget, this.root.position);
    toTarget.y = 0;
    if (toTarget.length() < 0.35) {
      this.roamTarget.set(
        THREE.MathUtils.lerp(this.hauntedRoom.minX + 1.0, this.hauntedRoom.maxX - 1.0, Math.random()),
        0.08,
        THREE.MathUtils.lerp(this.hauntedRoom.minZ + 1.0, this.hauntedRoom.maxZ - 1.0, Math.random())
      );
    } else {
      toTarget.normalize();
      this.root.position.addScaledVector(toTarget, 0.85 * dt);
      this.root.rotation.y = Math.atan2(toTarget.x, toTarget.z);
    }

    // Only trigger major events / hunts when player is inside the house!
    const playerInside = playerRoom !== 'yard';
    if (!playerInside) return;

    // Check Hunt trigger -> starts with 2.8s Thai Midnight Dog Howl omen!
    if (
      !this.tutorialSafeMode &&
      this.huntCooldown <= 0 &&
      playerSanity <= this.ghost.huntSanityThreshold &&
      playerRoom !== 'porch' &&
      Math.random() < dt * 0.14 * activityMultiplier
    ) {
      this.huntWarningActive = true;
      this.huntWarningTimer = 2.8;
      audio.playDogHowl();
      callbacks.onToast(
        'บรู้ววว... หมาหน้าบ้านหอนโหยหวน! ลางร้ายก่อนผีออกล่า — รีบหาห้องซ่อนเดี๋ยวนี้!',
        true
      );
      return;
    }

    // Paranormal Activity Timer (gives ghost active chances to haunt while player waits!)
    this.eventTimer -= dt * this.ghost.activityRate * activityMultiplier;
    if (this.eventTimer <= 0) {
      this.eventTimer = 4.5 + Math.random() * 5.0;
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
    this.root.visible = false;
    this.root.rotation.z = 0;
    this.setAnimState('idle');
    this.setFrontDoorLocked(world, false);
    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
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
      onToast: (msg: string, spooky?: boolean) => void;
      onLog: (entry: string) => void;
      onSanityDrop: (amount: number) => void;
    }
  ): void {
    const roll = Math.random();
    const gx = this.root.position.x;
    const gz = this.root.position.z;

    // 1. Poltergeist event (Evidence: poltergeist)
    if (hasPoltergeist && roll < 0.32) {
      this.rockingEnergy = 1.0;
      audio.playSpatial('furniture_scrape', gx, gz, playerPos.x, playerPos.z, 22, 0.9);
      audio.playSpatial('object_drop', gx, gz, playerPos.x, playerPos.z, 22, 0.8);

      for (const prop of world.poltergeistProps) {
        const pr = getRoomAt(prop.position.x, prop.position.z);
        if (pr.id === this.hauntedRoom.id || Math.random() < 0.35) {
          prop.rotation.y += (Math.random() - 0.5) * 0.45;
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

    // 2. Blow out player's lantern if ghost has flame_blue and player is close
    if (
      this.ghost.evidence.includes('flame_blue') &&
      playerRoom === this.hauntedRoom.id &&
      tools.lanternLit &&
      roll < 0.48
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
      callbacks.onToast('ลมเย็นพัดวูบข้างหู! ตะเกียงดับพรึบลงเอง (คลิกซ้าย/F หรือปุ่มจุดตะเกียง)', true);
      callbacks.onLog('ไฟตะเกียงถูกลมปริศนาเป่าดับในห้องผีสิง');
      return;
    }

    // 3. Haunted Vintage Radio turns itself on!
    if (!world.radioOn && roll < 0.58) {
      world.radioOn = true;
      audio.playRadioStatic(1.8);
      audio.playSpatial(
        Math.random() < 0.7 ? 'thai_pi_mon' : 'thai_piphat_mon',
        world.radioGroup.position.x,
        world.radioGroup.position.z,
        playerPos.x,
        playerPos.z,
        20,
        0.55
      );
      callbacks.onToast('แกรก... ซ่าาา... วิทยุเก่ากลางห้องโถงเปิดเสียงปี่มอญ “ธรณีกรรแสง” ขึ้นมาเอง!!', true);
      return;
    }

    // 4. "อย่าหันหลัง!" (Don't Look Back Thai Taboo Trap!)
    if (this.dontLookBackTimer <= 0 && playerRoom !== 'porch' && roll < 0.72) {
      this.dontLookBackTimer = 4.0;
      this.dontLookBackStartYaw = playerYaw;
      audio.play('passing_whisper', 0.95);
      audio.play('distorted_voice', 0.55);
      callbacks.onToast(
        'มีเสียงกระซิบเรียกชื่อคุณมาจากข้างหลัง... (ห้ามหันกลับไปมองเด็ดขาด!)',
        true
      );
      return;
    }

    // 5. Creepy whispers, 3 knocks, dragging chains, child laugh, lone door creak
    if (roll < 0.84) {
      const sounds = [
        'whisper_1',
        'three_knocks',
        'dragged_chain',
        'child_laugh',
        'lone_door',
        'floor_creak_1',
      ] as const;
      const pick = sounds[Math.floor(Math.random() * sounds.length)];
      audio.playSpatial(pick, gx, gz, playerPos.x, playerPos.z, 24, 0.88);
      if (playerRoom === this.hauntedRoom.id) {
        callbacks.onSanityDrop(4);
        const msg =
          pick === 'three_knocks'
            ? 'ก๊อก... ก๊อก... ก๊อก... เสียงเคาะไม้สามครั้งดังมาจากในความมืด!'
            : pick === 'dragged_chain'
              ? 'ครืดดด... เสียงเหมือนโซ่ตรวนหรือของหนักถูกลากผ่านพื้นไม้ใกล้ๆ!'
              : pick === 'child_laugh'
                ? 'คิกคิก... มีเสียงหัวเราะเด็กแผ่วๆ แว่วมาจากมุมมืดในเรือน!'
                : 'คุณรู้สึกขนลุกซู่... มีเสียงกระซิบแผ่วเบาอยู่ใกล้มาก';
        callbacks.onToast(msg, true);
      }
      return;
    }

    // 6. Close-Up Ghost Event: Upside-down Ceiling Hang, Corner Stare, OR Fake-Out Lunge!
    if (playerRoom !== 'yard' && playerRoom !== 'porch') {
      const fwd = new THREE.Vector3(-Math.sin(playerYaw), 0, -Math.cos(playerYaw));
      const modeRoll = Math.random();
      const mode: ManifestMode =
        modeRoll < 0.34 ? 'ceiling' : modeRoll < 0.68 ? 'stare' : 'lunge';
      const spawnDist = mode === 'lunge' ? 4.6 : mode === 'ceiling' ? 3.2 : 3.6;
      const sx = THREE.MathUtils.clamp(playerPos.x + fwd.x * spawnDist, -9.2, 9.2);
      const sz = THREE.MathUtils.clamp(playerPos.z + fwd.z * spawnDist, -9.2, 2.8);

      if (mode === 'ceiling') {
        this.root.position.set(sx, 3.38, sz);
        this.root.rotation.z = Math.PI;
      } else {
        this.root.position.set(sx, 0.08, sz);
        this.root.rotation.z = 0;
      }

      this.isManifested = true;
      this.manifestMode = mode;
      this.manifestTimer = mode === 'lunge' ? 2.4 : 2.3;

      audio.play(mode === 'lunge' ? 'spirit_whoosh' : 'shadow_appear', 0.92);
      if (mode === 'ceiling') {
        audio.play('gasp_suckback', 0.92);
        callbacks.onSanityDrop(13);
        callbacks.onToast('เงยหน้าสิ... มีร่างห้อยหัวลงมาจากขื่อเพดานจ้องมองคุณอยู่!', true);
        callbacks.onLog(`ผีโผล่ห้อยหัวลงมาจากเพดานใน${getRoomAt(playerPos.x, playerPos.z).name}`);
      } else if (mode === 'stare') {
        audio.play('creepy_laugh', 0.78);
        callbacks.onSanityDrop(12);
        callbacks.onToast('ร่างวิญญาณยืนจ้องคุณเงียบๆ อยู่เบื้องหน้า!', true);
        callbacks.onLog(`ผีโผล่ยืนจ้องใกล้ตัวใน${getRoomAt(playerPos.x, playerPos.z).name}`);
      } else {
        audio.play('manifest', 0.85);
        callbacks.onLog(`ผีพุ่งชาร์จหลอกใน${getRoomAt(playerPos.x, playerPos.z).name}`);
      }
    }
  }
}
