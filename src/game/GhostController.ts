import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AudioManager } from './AudioManager';
import { getRoomAt, HAUNTABLE_ROOMS } from './ghostData';
import type { GhostDefinition, RoomBounds, RoomId } from './types';
import type { WorldHandles } from './WorldBuilder';
import type { OccultToolsManager } from './OccultTools';

export class GhostController {
  private loader = new GLTFLoader();
  public root = new THREE.Group();
  private modelGroup: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private ghostLight: THREE.PointLight;

  // Mirror-only spiritual apparition / glowing orbs (Evidence: mirror_vision)
  public spiritOrbsGroup = new THREE.Group();
  private spiritOrbs: THREE.Mesh[] = [];

  public ghost!: GhostDefinition;
  public hauntedRoom!: RoomBounds;
  public isHunting = false;
  public isManifested = false;

  private roamTarget = new THREE.Vector3();
  private eventTimer = 6;
  private huntTimer = 0;
  private huntCooldown = 20;
  private manifestTimer = 0;
  private rockingEnergy = 0;
  private mirrorFocusTimer = 0;
  private mirrorRevealThreshold = 3.2;
  private mirrorNoticed = false;
  private poltergeistNoticed = false;
  private heartbeatCooldown = 0;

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
    this.eventTimer = 4.5;
    this.huntTimer = 0;
    this.huntCooldown = 26;
    this.manifestTimer = 0;
    this.rockingEnergy = 0;
    this.mirrorFocusTimer = 0;
    this.mirrorRevealThreshold = 2.6 + Math.random() * 1.9;
    this.mirrorNoticed = false;
    this.poltergeistNoticed = false;

    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
    this.roamTarget.copy(this.root.position);
    this.spiritOrbsGroup.position.set(this.hauntedRoom.centerX, 1.35, this.hauntedRoom.centerZ);
    this.ghostLight.color.setHex(ghost.tintColor);

    if (this.modelGroup) {
      this.root.remove(this.modelGroup);
      this.modelGroup = null;
    }
    this.mixer = null;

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
              std.emissiveIntensity = 0.22;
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
        this.mixer.clipAction(walkClip).play();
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

  public repelHunt(audio: AudioManager): void {
    if (!this.isHunting) return;
    this.isHunting = false;
    this.huntTimer = 0;
    this.huntCooldown = 36;
    this.root.visible = false;
    this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
    audio.play('scream', 0.85, 1.15);
    audio.play('energy_pulse', 0.8);
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    playerRoom: RoomId,
    playerSanity: number,
    isUsingMirror: boolean,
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

    // Mirror-Only Spirit Orbs / Phantom require focusing 2.6-4.5s in the haunted room!
    const playerInHaunted = playerRoom === this.hauntedRoom.id;
    const distToHaunted = Math.hypot(
      playerPos.x - this.hauntedRoom.centerX,
      playerPos.z - this.hauntedRoom.centerZ
    );

    if (isUsingMirror && hasMirrorVision && distToHaunted < 9.5) {
      this.mirrorFocusTimer += dt;
    } else {
      this.mirrorFocusTimer = Math.max(0, this.mirrorFocusTimer - dt * 1.4);
    }

    const mirrorRevealed = this.mirrorFocusTimer >= this.mirrorRevealThreshold;
    const pulseVisible = Math.sin(time * 2.1) > -0.35;
    this.spiritOrbsGroup.visible = isUsingMirror && hasMirrorVision && mirrorRevealed;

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
          'ผ่านกระจกโบราณ... ดวงไฟและเงาวิญญาณค่อยๆ ลอยเผยตัวขึ้นในห้องนี้!',
          true
        );
        callbacks.onLog(`พบเงาอาถรรพ์ผ่านกระจกโบราณใน${this.hauntedRoom.name}`);
      }
    }

    // Show ghostly silhouette flickering through mirror after focus delay
    if (isUsingMirror && hasMirrorVision && mirrorRevealed && pulseVisible && !this.isHunting && playerInHaunted) {
      this.root.visible = true;
      this.ghostLight.intensity = 1.6;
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
        light.intensity = Math.random() > 0.55 ? 1.6 : 0.12;
      } else if (this.isManifested) {
        light.intensity = 0.5 + Math.sin(time * 24) * 0.45;
      } else {
        light.intensity = 1.1;
      }
    }

    // --- HUNT MODE ---
    if (this.isHunting) {
      this.huntTimer -= dt;
      this.root.visible = true;
      this.ghostLight.intensity = 2.4;

      // Heartbeat loop
      this.heartbeatCooldown -= dt;
      if (this.heartbeatCooldown <= 0) {
        this.heartbeatCooldown = 1.1;
        audio.play('heartbeat', 0.85);
      }

      // Check if ghost walks into a placed Sacred Yant Ward!
      for (const yant of tools.placedYants) {
        if (yant.active && this.root.position.distanceTo(yant.pos) < 3.0) {
          yant.active = false;
          yant.light.intensity = 0;
          yant.group.visible = false;
          this.repelHunt(audio);
          callbacks.onHuntStateChange(false);
          callbacks.onToast('ผ้ายันต์แดงสว่างวาบและขับไล่วิญญาณร้ายออกไปได้!', false);
          callbacks.onLog('ผ้ายันต์ช่วยขับไล่ผีขณะออกล่า');
          return;
        }
      }

      // If player reached safe yard, end hunt
      if (playerRoom === 'yard') {
        this.isHunting = false;
        this.huntCooldown = 24;
        this.root.visible = false;
        callbacks.onHuntStateChange(false);
        callbacks.onToast('คุณหนีออกมาถึงเขตศาลพระภูมิได้ทัน! วิญญาณไม่กล้าข้ามออกมา', false);
        return;
      }

      // Move ghost directly toward player (with slight eerie float)
      const dir = new THREE.Vector3(
        playerPos.x - this.root.position.x,
        0,
        playerPos.z - this.root.position.z
      );
      const dist = dir.length();
      if (dist < 1.15) {
        audio.play('jumpscare', 1.0);
        audio.play('hit', 0.9);
        this.isHunting = false;
        callbacks.onHuntStateChange(false);
        callbacks.onPlayerCaught();
        return;
      }
      dir.normalize();
      this.root.position.addScaledVector(dir, this.ghost.huntSpeed * dt);
      this.root.rotation.y = Math.atan2(dir.x, dir.z);
      if (this.ghost.floatHeight > 0) {
        this.root.position.y = 0.08 + Math.sin(time * 4.5) * 0.16;
      }

      if (this.huntTimer <= 0) {
        this.isHunting = false;
        this.huntCooldown = 28;
        this.root.visible = false;
        this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
        callbacks.onHuntStateChange(false);
        callbacks.onToast('ความเย็นยะเยือกค่อยๆ จางลง... ผีสงบลงชั่วคราวแล้ว', false);
      }
      return;
    }

    // --- NON-HUNT ROAMING & PARANORMAL EVENTS ---
    this.huntCooldown = Math.max(0, this.huntCooldown - dt);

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

    // Brief manifestation flash countdown
    if (this.manifestTimer > 0) {
      this.manifestTimer -= dt;
      this.root.visible = true;
      this.ghostLight.intensity = 1.9;
      if (this.manifestTimer <= 0) {
        this.isManifested = false;
        this.root.visible = false;
      }
    }

    // Only trigger major events / hunts when player is inside the house!
    const playerInside = playerRoom !== 'yard';
    if (!playerInside) return;

    // Check Hunt trigger
    if (
      this.huntCooldown <= 0 &&
      playerSanity <= this.ghost.huntSanityThreshold &&
      Math.random() < dt * 0.14
    ) {
      this.isHunting = true;
      this.huntTimer = 15;
      this.root.position.set(this.hauntedRoom.centerX, 0.08, this.hauntedRoom.centerZ);
      audio.play('growl', 0.9);
      audio.play('stinger', 0.85);
      callbacks.onHuntStateChange(true);
      callbacks.onToast(
        'อาถรรพ์ปะทุ! ผีกำลังออกล่า — รีบหนีออกลานศาลหรือกดใช้ผ้ายันต์ [6]!',
        true
      );
      callbacks.onLog(`ผีเริ่มออกล่าจาก${this.hauntedRoom.name}!`);
      return;
    }

    // Paranormal Activity Timer (gives ghost active chances to haunt while player waits!)
    this.eventTimer -= dt * this.ghost.activityRate;
    if (this.eventTimer <= 0) {
      this.eventTimer = 4.5 + Math.random() * 5.0;
      this.triggerParanormalEvent(
        playerPos,
        playerRoom,
        hasPoltergeist,
        world,
        tools,
        audio,
        callbacks
      );
    }
  }

  private triggerParanormalEvent(
    playerPos: THREE.Vector3,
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
    if (hasPoltergeist && roll < 0.42) {
      this.rockingEnergy = 1.0;
      audio.playSpatial('furniture_scrape', gx, gz, playerPos.x, playerPos.z, 22, 0.9);
      audio.playSpatial('object_drop', gx, gz, playerPos.x, playerPos.z, 22, 0.8);

      // Jolt a nearby furniture prop slightly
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
      roll < 0.62
    ) {
      tools.lanternLit = false;
      audio.play('breath_ear', 0.9);
      callbacks.onSanityDrop(6);
      callbacks.onToast('ลมเย็นพัดวูบข้างหู! ตะเกียงดับพรึบลงเอง (คลิกซ้าย/F เพื่อจุดไฟใหม่)', true);
      callbacks.onLog('ไฟตะเกียงถูกลมปริศนาเป่าดับในห้องผีสิง');
      return;
    }

    // 3. Creepy whisper / door knock / floor creak
    if (roll < 0.82) {
      const sounds = ['whisper_1', 'whisper_2', 'door_knock', 'floor_creak_1', 'distorted_voice'] as const;
      const pick = sounds[Math.floor(Math.random() * sounds.length)];
      audio.playSpatial(pick, gx, gz, playerPos.x, playerPos.z, 22, 0.85);
      if (playerRoom === this.hauntedRoom.id) {
        callbacks.onSanityDrop(4);
        callbacks.onToast('คุณรู้สึกขนลุกซู่... มีเสียงกระซิบแผ่วเบาอยู่ใกล้มาก', true);
      }
      return;
    }

    // 4. Brief Ghost Manifestation Flash!
    if (playerRoom === this.hauntedRoom.id || Math.hypot(playerPos.x - gx, playerPos.z - gz) < 9) {
      this.isManifested = true;
      this.manifestTimer = 1.65;
      audio.play('manifest', 0.85);
      audio.play('shadow_appear', 0.8);
      callbacks.onSanityDrop(10);
      callbacks.onToast('เงาร่างอาถรรพ์ปรากฏขึ้นต่อหน้าเพียงเสี้ยววินาที!', true);
      callbacks.onLog(`เห็นเงาร่างผีแวบขึ้นใน${this.hauntedRoom.name}`);
    }
  }
}
