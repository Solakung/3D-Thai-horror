import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { GhostDefinition, RoomId, ToolId } from './types';

export interface SmokeWisp {
  sprite: THREE.Sprite;
  stickX: number;
  seed: number;
  rotSpeed: number;
  baseScale: number;
}

export interface PlacedIncense {
  group: THREE.Group;
  roomId: RoomId;
  pos: THREE.Vector3;
  smokeWisps: SmokeWisp[];
  emberMat: THREE.MeshBasicMaterial;
  emberLight: THREE.PointLight;
  anomalyTriggered: boolean;
  notified: boolean;
  triggerDelay: number;
  timer: number;
}

export interface PlacedHolyWater {
  group: THREE.Group;
  roomId: RoomId;
  pos: THREE.Vector3;
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshStandardMaterial;
  bubbles: THREE.Mesh[];
  anomalyTriggered: boolean;
  notified: boolean;
  triggerDelay: number;
  timer: number;
}

export interface PlacedPowder {
  group: THREE.Group;
  roomId: RoomId;
  pos: THREE.Vector3;
  footprints: THREE.Group;
  riceGrains: THREE.Mesh[];
  anomalyTriggered: boolean;
  notified: boolean;
  triggerDelay: number;
  timer: number;
}

export interface TablePickupItem {
  id: string;
  tool: ToolId;
  label: string;
  amount: number;
  picked: boolean;
  pos: THREE.Vector3;
  baseY: number;
  group: THREE.Group;
}

export interface PlacedYant {
  group: THREE.Group;
  pos: THREE.Vector3;
  active: boolean;
  light: THREE.PointLight;
}

export class OccultToolsManager {
  private loader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  public handGroup = new THREE.Group();
  public leftHandGroup = new THREE.Group();
  private toolMeshes = new Map<ToolId, THREE.Object3D>();
  public lanternLight: THREE.PointLight;
  public lanternForwardLight: THREE.SpotLight;
  private lanternTarget = new THREE.Object3D();
  private lanternGlowSprite: THREE.Sprite | null = null;
  private lanternFlameMat: THREE.MeshBasicMaterial;
  private smokeTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;
  private handIncenseWisps: SmokeWisp[] = [];
  private yantTex: THREE.Texture;

  public counts: Record<ToolId, number> = {
    lantern: 1,
    incense: 3,
    holy_water: 2,
    powder: 3,
    mirror: 1,
    yant: 2,
  };

  public lanternLit = true;
  public flameAnomalyActive = false;
  private flameExposureTimer = 0;
  private flameNextTrigger = 6.5;
  private flameBurstRemaining = 0;
  private flameNotified = false;
  public activeTool: ToolId = 'lantern';

  public placedIncense: PlacedIncense[] = [];
  public placedHolyWater: PlacedHolyWater[] = [];
  public placedPowder: PlacedPowder[] = [];
  public placedYants: PlacedYant[] = [];
  public tablePickups: TablePickupItem[] = [];
  private incenseBowlTemplate: THREE.Object3D | null = null;
  private holyBowlTemplate: THREE.Object3D | null = null;
  private worldContainer = new THREE.Group();
  private tableContainer = new THREE.Group();
  private breathWisps: { sprite: THREE.Sprite; age: number; life: number; vx: number; vy: number; vz: number; rotSpeed: number }[] = [];
  private breathCooldown = 2.4;
  private hauntedExposureSec = 0;

  constructor(private scene: THREE.Scene, camera: THREE.Camera) {
    this.scene.add(this.worldContainer);
    this.scene.add(this.tableContainer);
    this.handGroup.position.set(0.32, -0.28, -0.52);
    camera.add(this.handGroup);

    // Real 3D left hand visible in lower-left first-person view (trembles when scared!)
    this.leftHandGroup.position.set(-0.34, -0.34, -0.48);
    camera.add(this.leftHandGroup);

    // Dual oil-lantern lighting rig: warm omnidirectional glow + soft wide forward throw with dynamic shadows
    this.lanternLight = new THREE.PointLight(0xffbc68, 9.5, 19.5, 1.15);
    this.lanternLight.position.set(0.24, -0.05, -0.45);
    camera.add(this.lanternLight);

    this.lanternForwardLight = new THREE.SpotLight(0xffca7a, 12.5, 25.0, Math.PI / 2.45, 0.88, 1.15);
    this.lanternForwardLight.position.set(0.18, -0.04, -0.34);
    this.lanternForwardLight.castShadow = true;
    this.lanternForwardLight.shadow.mapSize.set(512, 512);
    this.lanternForwardLight.shadow.camera.near = 0.28;
    this.lanternForwardLight.shadow.camera.far = 22;
    this.lanternForwardLight.shadow.bias = -0.0014;
    this.lanternForwardLight.shadow.normalBias = 0.024;
    this.lanternTarget.position.set(0, -0.18, -6.5);
    camera.add(this.lanternTarget);
    this.lanternForwardLight.target = this.lanternTarget;
    camera.add(this.lanternForwardLight);

    this.smokeTex = this.createSmokeTexture();
    this.glowTex = this.createGlowTexture();
    this.lanternFlameMat = new THREE.MeshBasicMaterial({ color: 0xffd782 });
    this.yantTex = this.texLoader.load('assets/textures/yant_cloth.png');
    this.yantTex.colorSpace = THREE.SRGBColorSpace;

    // Camera-attached cold breath mist sprites (visible when stepping into the freezing haunted room!)
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xd8ecff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      camera.add(sprite);
      this.breathWisps.push({ sprite, age: 99, life: 1.8, vx: 0, vy: 0, vz: 0, rotSpeed: 0.4 });
    }

    this.buildHandModels();
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.lanternForwardLight.castShadow = enabled;
  }

  public updateColdBreath(
    dt: number,
    inHauntedRoom: boolean,
    onBreathExhale?: () => void
  ): void {
    if (inHauntedRoom) {
      this.hauntedExposureSec += dt;
      this.breathCooldown -= dt;
      if (this.hauntedExposureSec > 1.8 && this.breathCooldown <= 0) {
        this.breathCooldown = 3.2 + Math.random() * 1.4;
        // Emit a soft frosty exhale plume drifting from below the mouth forward into the lantern beam!
        for (let i = 0; i < this.breathWisps.length; i++) {
          const b = this.breathWisps[i];
          b.age = -i * 0.085;
          b.life = 1.65 + Math.random() * 0.45;
          b.vx = (Math.random() - 0.5) * 0.09;
          b.vy = 0.075 + Math.random() * 0.05;
          b.vz = -0.34 - Math.random() * 0.14;
          b.rotSpeed = (i % 2 === 0 ? 1 : -1) * (0.35 + Math.random() * 0.35);
          b.sprite.position.set((Math.random() - 0.5) * 0.05, -0.15, -0.32);
          b.sprite.visible = false;
        }
        onBreathExhale?.();
      }
    } else {
      this.hauntedExposureSec = Math.max(0, this.hauntedExposureSec - dt * 1.5);
    }

    for (const b of this.breathWisps) {
      if (b.age > b.life) {
        b.sprite.visible = false;
        continue;
      }
      b.age += dt;
      if (b.age < 0 || b.age > b.life) {
        b.sprite.visible = false;
        continue;
      }
      b.sprite.visible = true;
      const u = b.age / b.life;
      b.sprite.position.x += b.vx * dt;
      b.sprite.position.y += b.vy * dt;
      b.sprite.position.z += b.vz * dt * (1 - u * 0.65);
      const sc = 0.08 + u * 0.36;
      b.sprite.scale.set(sc * 1.15, sc, 1);
      const mat = b.sprite.material as THREE.SpriteMaterial;
      mat.rotation += b.rotSpeed * dt;
      const fadeIn = Math.min(1, u / 0.18);
      const fadeOut = Math.pow(1 - u, 1.5);
      mat.opacity = 0.24 * fadeIn * fadeOut;
    }
  }

  private createSmokeTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    // Layered soft off-center puffs create an organic wispy smoke silhouette
    const blobs: [number, number, number, number][] = [
      [64, 64, 48, 0.36],
      [50, 56, 36, 0.28],
      [78, 60, 34, 0.26],
      [60, 78, 32, 0.24],
      [70, 44, 28, 0.22],
      [44, 72, 26, 0.18],
    ];
    for (const [cx, cy, r, a] of blobs) {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${a})`);
      grad.addColorStop(0.45, `rgba(242, 240, 236, ${a * 0.52})`);
      grad.addColorStop(0.8, `rgba(220, 220, 220, ${a * 0.14})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createGlowTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 248, 214, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 198, 108, 0.55)');
    grad.addColorStop(0.65, 'rgba(255, 146, 54, 0.16)');
    grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public async loadRealLanternModel(): Promise<void> {
    await Promise.all([
      this.loadLantern(),
      this.loadLeftHand(),
      this.loadIncenseBowl(),
      this.loadHolyBowl(),
      this.loadHandMirror(),
      this.loadPowderSack(),
    ]);
  }

  private async loadHolyBowl(): Promise<void> {
    try {
      const gltf = await this.loader.loadAsync('assets/models/holy_bowl.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Floor template (placed holy water bowl)
      const floorScale = 0.2 / Math.max(0.001, size.y);
      const floorModel = model.clone();
      floorModel.scale.setScalar(floorScale);
      floorModel.position.set(-center.x * floorScale, -box.min.y * floorScale, -center.z * floorScale);
      const floorWrap = new THREE.Group();
      floorWrap.add(floorModel);
      this.holyBowlTemplate = floorWrap;

      // Hand model (held in right hand)
      const handScale = 0.13 / Math.max(0.001, size.y);
      model.scale.setScalar(handScale);
      model.position.set(-center.x * handScale, -center.y * handScale - 0.02, -center.z * handScale);
      const container = new THREE.Group();
      container.add(model);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(0.088, 16),
        new THREE.MeshStandardMaterial({ color: 0x5ca4b8, transparent: true, opacity: 0.78, roughness: 0.15 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.022;
      container.add(water);

      const old = this.toolMeshes.get('holy_water');
      if (old) this.handGroup.remove(old);
      this.toolMeshes.set('holy_water', container);
      this.handGroup.add(container);
      this.setActiveTool(this.activeTool);
    } catch {
      // Fallback to procedural brass bowl
    }
  }

  private async loadHandMirror(): Promise<void> {
    try {
      const gltf = await this.loader.loadAsync('assets/models/hand_mirror.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 0.3 / Math.max(0.001, size.y);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      model.rotation.set(0.08, -0.22, 0);

      const container = new THREE.Group();
      container.add(model);
      const old = this.toolMeshes.get('mirror');
      if (old) this.handGroup.remove(old);
      this.toolMeshes.set('mirror', container);
      this.handGroup.add(container);
      this.setActiveTool(this.activeTool);
    } catch {
      // Fallback to procedural mirror
    }
  }

  private async loadPowderSack(): Promise<void> {
    try {
      const gltf = await this.loader.loadAsync('assets/models/powder_sack.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 0.22 / Math.max(0.001, size.y);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -center.y * scale - 0.02, -center.z * scale);
      model.rotation.set(0.12, -0.3, 0.08);

      const container = new THREE.Group();
      container.add(model);
      const old = this.toolMeshes.get('powder');
      if (old) this.handGroup.remove(old);
      this.toolMeshes.set('powder', container);
      this.handGroup.add(container);
      this.setActiveTool(this.activeTool);
    } catch {
      // Fallback to procedural pouch
    }
  }

  private async loadIncenseBowl(): Promise<void> {
    try {
      const gltf = await this.loader.loadAsync('assets/models/incense_bowl.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 0.14 / Math.max(0.001, size.y);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      const wrapper = new THREE.Group();
      wrapper.add(model);
      this.incenseBowlTemplate = wrapper;
    } catch {
      // Fallback to procedural pot if unavailable
    }
  }

  private async loadLeftHand(): Promise<void> {
    try {
      const gltf = await this.loader.loadAsync('assets/models/left_hand.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(0.001, size.x, size.y, size.z);
      const scale = 0.24 / maxDim;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      model.rotation.set(-0.35, 0.55, 0.25);
      this.leftHandGroup.add(model);
    } catch {
      // Optional visual enhancement
    }
  }

  private async loadLantern(): Promise<void> {
    try {
      const gltf = await this.loader.loadAsync('assets/models/lantern.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 0.28 / Math.max(0.001, size.y);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -box.min.y * scale - 0.14, -center.z * scale);

      const container = new THREE.Group();
      container.add(model);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.022, 0.06, 6),
        this.lanternFlameMat
      );
      flame.position.set(0, -0.01, 0);
      container.add(flame);

      const glowSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0xffd078,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glowSprite.position.set(0, 0.0, 0.01);
      glowSprite.scale.set(0.24, 0.24, 1);
      container.add(glowSprite);
      this.lanternGlowSprite = glowSprite;

      const old = this.toolMeshes.get('lantern');
      if (old) this.handGroup.remove(old);
      this.toolMeshes.set('lantern', container);
      this.handGroup.add(container);
      this.setActiveTool(this.activeTool);
    } catch {
      // Keep procedural lantern fallback
    }
  }

  private buildHandModels(): void {
    // 1. Procedural fallback lantern
    const lanternGroup = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: 0x8c6b36, metalness: 0.7, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 10), brass);
    base.position.y = -0.1;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe4b0, transparent: true, opacity: 0.35 })
    );
    glass.position.y = -0.02;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 6), this.lanternFlameMat);
    flame.position.y = -0.03;
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffd078,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowSprite.position.set(0, -0.02, 0.01);
    glowSprite.scale.set(0.22, 0.22, 1);
    this.lanternGlowSprite = glowSprite;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.05, 10), brass);
    cap.position.y = 0.06;
    lanternGroup.add(base, glass, flame, glowSprite, cap);
    this.registerTool('lantern', lanternGroup);

    // 2. Incense bundle (ธูป 3 ดอก) with delicate wispy rising smoke
    const incenseGroup = new THREE.Group();
    const stickMat = new THREE.MeshStandardMaterial({ color: 0x8f7958, roughness: 0.9 });
    const redStemMat = new THREE.MeshStandardMaterial({ color: 0xa6261d, roughness: 0.8 });
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const handStickXs = [-0.016, 0, 0.016];
    for (const dx of handStickXs) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.22, 6), stickMat);
      stick.position.set(dx, 0.03, 0);
      stick.rotation.z = dx * 2.2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 6), redStemMat);
      stem.position.set(dx * 0.7, -0.1, 0);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), tipMat);
      tip.position.set(dx * 1.45, 0.14, 0);
      incenseGroup.add(stick, stem, tip);
    }
    this.handIncenseWisps = [];
    for (let i = 0; i < 9; i++) {
      const stickX = handStickXs[i % 3] * 1.45;
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xdad4ca,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(stickX, 0.15, 0);
      incenseGroup.add(sprite);
      this.handIncenseWisps.push({
        sprite,
        stickX,
        seed: i * 1.37 + Math.random() * 0.5,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.4 + Math.random() * 0.4),
        baseScale: 0.035 + Math.random() * 0.015,
      });
    }
    this.registerTool('incense', incenseGroup);

    // 3. Holy Water Bowl (ขันน้ำมนต์ทองเหลือง)
    const bowlGroup = new THREE.Group();
    const bowlMat = new THREE.MeshStandardMaterial({
      color: 0xc59a3e,
      metalness: 0.78,
      roughness: 0.28,
      side: THREE.DoubleSide,
    });
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      bowlMat
    );
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.098, 14),
      new THREE.MeshStandardMaterial({ color: 0x5ca4b8, transparent: true, opacity: 0.75, roughness: 0.15 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.015;
    bowlGroup.add(bowl, water);
    this.registerTool('holy_water', bowlGroup);

    // 4. Powder & Blessed Rice Pouch (ถุงแป้งและข้าวสารเสก)
    const powderGroup = new THREE.Group();
    const pouch = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 1),
      new THREE.MeshStandardMaterial({ color: 0xded4be, roughness: 0.95 })
    );
    pouch.scale.set(0.95, 1.25, 0.85);
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.01, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x8f2218 })
    );
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.06;
    powderGroup.add(pouch, tie);
    this.registerTool('powder', powderGroup);

    // 5. Antique Mirror (กระจกโบราณ)
    const mirrorGroup = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.014, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x9e7a3b, metalness: 0.75, roughness: 0.3 })
    );
    const glassDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.088, 18),
      new THREE.MeshStandardMaterial({
        color: 0x7ab8a8,
        emissive: 0x163830,
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0x5e3c22, roughness: 0.8 })
    );
    handle.position.y = -0.155;
    mirrorGroup.add(frame, glassDisc, handle);
    this.registerTool('mirror', mirrorGroup);

    // 6. Sacred Yant Cloth (ผ้ายันต์แดงลายไทยแท้!)
    const yantGroup = new THREE.Group();
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.27),
      new THREE.MeshStandardMaterial({
        map: this.yantTex,
        transparent: true,
        alphaTest: 0.15,
        emissive: 0x260804,
        side: THREE.DoubleSide,
        roughness: 0.88,
      })
    );
    yantGroup.add(cloth);
    this.registerTool('yant', yantGroup);

    this.setActiveTool('lantern');
  }

  private registerTool(id: ToolId, obj: THREE.Object3D): void {
    this.toolMeshes.set(id, obj);
    this.handGroup.add(obj);
  }

  private evidenceSpeedMult = 1.0;
  public blessedOilActive = false;
  public blessedOilShieldLeft = 0;

  public setActiveTool(id: ToolId): void {
    this.activeTool = id;
    for (const [key, obj] of this.toolMeshes) {
      obj.visible = key === id;
    }
  }

  public resetAll(
    loadout?: {
      extraIncense: number;
      extraHolyWater: number;
      extraPowder?: number;
      extraYant: number;
      evidenceSpeedMult: number;
      blessedOil?: boolean;
    },
    options?: {
      tablePos?: THREE.Vector3;
      spawnOnTable?: boolean;
    }
  ): void {
    this.evidenceSpeedMult = loadout?.evidenceSpeedMult ?? 1.0;
    this.blessedOilActive = Boolean(loadout?.blessedOil);
    this.blessedOilShieldLeft = this.blessedOilActive ? 1 : 0;
    this.lanternLight.distance = this.blessedOilActive ? 26.0 : 19.5;
    this.lanternForwardLight.distance = this.blessedOilActive ? 32.0 : 25.0;

    const totalIncense = 3 + (loadout?.extraIncense ?? 0);
    const totalHolyWater = 2 + (loadout?.extraHolyWater ?? 0);
    const totalPowder = 3 + (loadout?.extraPowder ?? 0);
    const totalYant = 2 + (loadout?.extraYant ?? 0);

    while (this.tableContainer.children.length > 0) {
      this.tableContainer.remove(this.tableContainer.children[0]);
    }
    this.tablePickups = [];

    if (options?.spawnOnTable && options.tablePos) {
      // Player starts holding only the Oil Lantern [1]; other occult items rest on the camp table!
      this.counts = {
        lantern: 1,
        incense: 0,
        holy_water: 0,
        powder: 0,
        mirror: 0,
        yant: 0,
      };
      this.spawnCampTablePickups(options.tablePos, {
        incense: totalIncense,
        holy_water: totalHolyWater,
        powder: totalPowder,
        mirror: 1,
        yant: totalYant,
      });
    } else {
      this.counts = {
        lantern: 1,
        incense: totalIncense,
        holy_water: totalHolyWater,
        powder: totalPowder,
        mirror: 1,
        yant: totalYant,
      };
    }

    this.lanternLit = true;
    this.flameAnomalyActive = false;
    this.flameExposureTimer = 0;
    this.flameNextTrigger = (5.5 + Math.random() * 3.5) / this.evidenceSpeedMult;
    this.flameBurstRemaining = 0;
    this.flameNotified = false;
    while (this.worldContainer.children.length > 0) {
      this.worldContainer.remove(this.worldContainer.children[0]);
    }
    this.placedIncense = [];
    this.placedHolyWater = [];
    this.placedPowder = [];
    this.placedYants = [];
    this.setActiveTool('lantern');
  }

  private spawnCampTablePickups(
    tablePos: THREE.Vector3,
    amounts: { incense: number; holy_water: number; powder: number; mirror: number; yant: number }
  ): void {
    const specs: {
      id: string;
      tool: ToolId;
      label: string;
      amount: number;
      ox: number;
      oz: number;
      color: number;
    }[] = [
      { id: 'table_incense', tool: 'incense', label: 'ธูป 3 ดอก', amount: amounts.incense, ox: -0.62, oz: 0.14, color: 0xffa852 },
      { id: 'table_holy_water', tool: 'holy_water', label: 'ขันน้ำมนต์', amount: amounts.holy_water, ox: -0.34, oz: -0.22, color: 0x62d6ff },
      { id: 'table_powder', tool: 'powder', label: 'แป้งฝุ่น & ข้าวสารเสก', amount: amounts.powder, ox: 0.04, oz: -0.28, color: 0xf4efe2 },
      { id: 'table_mirror', tool: 'mirror', label: 'กระจกโบราณ', amount: amounts.mirror, ox: 0.36, oz: 0.24, color: 0x9cf5e0 },
      { id: 'table_yant', tool: 'yant', label: 'ผ้ายันต์แดง', amount: amounts.yant, ox: -0.26, oz: 0.26, color: 0xd93829 },
    ];

    const tableY = 0.86;
    for (const s of specs) {
      if (s.amount <= 0) continue;
      const g = new THREE.Group();
      const px = tablePos.x + s.ox;
      const pz = tablePos.z + s.oz;
      g.position.set(px, tableY, pz);

      if (s.tool === 'incense' && this.incenseBowlTemplate) {
        const m = this.incenseBowlTemplate.clone();
        m.scale.multiplyScalar(0.72);
        g.add(m);
      } else if (s.tool === 'holy_water' && this.holyBowlTemplate) {
        const m = this.holyBowlTemplate.clone();
        m.scale.multiplyScalar(0.72);
        g.add(m);
      } else if (s.tool === 'powder') {
        const pouch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 0.14, 10),
          new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 0.85, emissive: 0x453b28, emissiveIntensity: 0.35 })
        );
        pouch.position.y = 0.07;
        g.add(pouch);
      } else if (s.tool === 'mirror') {
        const frame = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.025, 16),
          new THREE.MeshStandardMaterial({ color: 0xb88a42, metalness: 0.6, roughness: 0.35, emissive: 0x3a2a0d, emissiveIntensity: 0.4 })
        );
        frame.position.y = 0.02;
        const glass = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.028, 16),
          new THREE.MeshStandardMaterial({ color: 0x8de8d8, metalness: 0.85, roughness: 0.15, emissive: 0x2a7a6c, emissiveIntensity: 0.5 })
        );
        glass.position.y = 0.022;
        g.add(frame, glass);
      } else if (s.tool === 'yant') {
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.015, 0.16),
          new THREE.MeshStandardMaterial({ color: 0xb81d18, roughness: 0.8, emissive: 0x5c0c08, emissiveIntensity: 0.55 })
        );
        cloth.position.y = 0.012;
        g.add(cloth);
      } else {
        const fallback = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10),
          new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 0.35 })
        );
        fallback.position.y = 0.06;
        g.add(fallback);
      }

      // Subtle glowing halo ring beneath each pickup so players spot items on the camp table easily
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.11, 0.145, 18),
        new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.008;
      g.add(ring);

      g.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData = { interactType: 'table_pickup', pickupId: s.id };
        }
      });

      this.tableContainer.add(g);
      this.tablePickups.push({
        id: s.id,
        tool: s.tool,
        label: s.label,
        amount: s.amount,
        picked: false,
        pos: new THREE.Vector3(px, tableY, pz),
        baseY: tableY,
        group: g,
      });
    }
  }

  public pickUpFromTable(id: string, isRemote = false): TablePickupItem | null {
    const item = this.tablePickups.find((p) => p.id === id && !p.picked);
    if (!item) return null;
    item.picked = true;
    item.group.visible = false;
    if (!isRemote) {
      this.counts[item.tool] += item.amount;
    }
    return item;
  }

  public getNearestTablePickup(playerPos: THREE.Vector3, maxDist = 2.75): TablePickupItem | null {
    let best: TablePickupItem | null = null;
    let bestDist = maxDist;
    for (const item of this.tablePickups) {
      if (item.picked) continue;
      const d = Math.hypot(playerPos.x - item.pos.x, playerPos.z - item.pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }

  public getRemainingTablePickupsCount(): number {
    return this.tablePickups.filter((p) => !p.picked).length;
  }

  public placeIncense(pos: THREE.Vector3, roomId: RoomId): boolean {
    if (this.counts.incense <= 0) return false;
    this.counts.incense--;

    const floorY = pos.y >= 2.2 ? 3.69 : 0.09;
    const group = new THREE.Group();
    group.position.set(pos.x, floorY, pos.z);

    // Real 3D porcelain incense bowl (กระถางธูปลายคราม) with procedural fallback
    if (this.incenseBowlTemplate) {
      const pot = this.incenseBowlTemplate.clone();
      pot.position.y = 0;
      group.add(pot);
    } else {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.07, 0.12, 10),
        new THREE.MeshStandardMaterial({ color: 0x5c3724, roughness: 0.9 })
      );
      pot.position.y = 0.06;
      group.add(pot);
    }

    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });
    const stickMat = new THREE.MeshStandardMaterial({ color: 0x99825c });
    const stickXs = [-0.025, 0, 0.025];
    for (const dx of stickXs) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.34, 6), stickMat);
      stick.position.set(dx, 0.24, 0);
      stick.rotation.z = dx * 2.6;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), emberMat);
      tip.position.set(dx * 1.4, 0.41, 0);
      group.add(stick, tip);
    }

    // Subtle warm ember glow illuminating the incense tips & wisps
    const emberLight = new THREE.PointLight(0xff7733, 0.75, 2.2, 1.35);
    emberLight.position.set(0, 0.44, 0);
    group.add(emberLight);

    // Realistic layered billboarding wispy smoke sprites rising from the 3 burning tips
    const smokeWisps: SmokeWisp[] = [];
    for (let i = 0; i < 26; i++) {
      const stickX = stickXs[i % 3] * 1.4;
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xd9d4ca,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(stickX, 0.42, 0);
      group.add(sprite);
      smokeWisps.push({
        sprite,
        stickX,
        seed: i * 1.73 + Math.random() * 2.0,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.28 + Math.random() * 0.45),
        baseScale: 0.042 + Math.random() * 0.018,
      });
    }

    this.worldContainer.add(group);
    this.placedIncense.push({
      group,
      roomId,
      pos: group.position.clone(),
      smokeWisps,
      emberMat,
      emberLight,
      anomalyTriggered: false,
      notified: false,
      triggerDelay: (8 + Math.random() * 6) / this.evidenceSpeedMult,
      timer: 0,
    });
    return true;
  }

  public placeHolyWater(pos: THREE.Vector3, roomId: RoomId): boolean {
    if (this.counts.holy_water <= 0) return false;
    this.counts.holy_water--;

    const floorY = pos.y >= 2.2 ? 3.69 : 0.09;
    const group = new THREE.Group();
    group.position.set(pos.x, floorY, pos.z);

    if (this.holyBowlTemplate) {
      const bowl = this.holyBowlTemplate.clone();
      bowl.position.y = 0;
      group.add(bowl);
    } else {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.15, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0xc2933a, metalness: 0.72, roughness: 0.3 })
      );
      bowl.position.y = 0.08;
      group.add(bowl);
    }

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x6db5c9,
      emissive: 0x0b2530,
      roughness: 0.12,
      metalness: 0.2,
    });
    const waterMesh = new THREE.Mesh(new THREE.CircleGeometry(0.145, 16), waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = 0.172;
    group.add(waterMesh);

    const bubbles: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.02, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xd99b90, transparent: true, opacity: 0 })
      );
      b.position.set((Math.random() - 0.5) * 0.18, 0.18, (Math.random() - 0.5) * 0.18);
      group.add(b);
      bubbles.push(b);
    }

    this.worldContainer.add(group);
    this.placedHolyWater.push({
      group,
      roomId,
      pos: group.position.clone(),
      waterMesh,
      waterMat,
      bubbles,
      anomalyTriggered: false,
      notified: false,
      triggerDelay: (10 + Math.random() * 7) / this.evidenceSpeedMult,
      timer: 0,
    });
    return true;
  }

  public placePowder(pos: THREE.Vector3, roomId: RoomId): boolean {
    if (this.counts.powder <= 0) return false;
    this.counts.powder--;

    const floorY = pos.y >= 2.2 ? 3.695 : 0.095;
    const group = new THREE.Group();
    group.position.set(pos.x, floorY, pos.z);

    const circle = new THREE.Mesh(
      new THREE.CircleGeometry(0.72, 20),
      new THREE.MeshStandardMaterial({
        color: 0xeae5d5,
        roughness: 0.98,
        transparent: true,
        opacity: 0.82,
      })
    );
    circle.rotation.x = -Math.PI / 2;
    group.add(circle);

    // Scattered blessed rice grains
    const riceGrains: THREE.Mesh[] = [];
    const riceMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.8 });
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.055), riceMat);
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 0.15 + Math.random() * 0.45;
      g.position.set(Math.cos(ang) * rad, 0.01, Math.sin(ang) * rad);
      g.rotation.y = Math.random() * Math.PI;
      group.add(g);
      riceGrains.push(g);
    }

    // Hidden ghost footprints (revealed when powder_prints evidence triggers!)
    const footprints = new THREE.Group();
    footprints.visible = false;
    const fpMat = new THREE.MeshBasicMaterial({ color: 0x2b0a08 });
    for (const [fx, fz, rot] of [[-0.18, -0.12, 0.15], [0.16, 0.18, -0.1]]) {
      const sole = new THREE.Mesh(new THREE.CircleGeometry(0.095, 10), fpMat);
      sole.scale.set(0.65, 1.45, 1);
      sole.rotation.x = -Math.PI / 2;
      sole.rotation.z = rot;
      sole.position.set(fx, 0.014, fz);
      footprints.add(sole);
    }
    group.add(footprints);

    this.worldContainer.add(group);
    this.placedPowder.push({
      group,
      roomId,
      pos: group.position.clone(),
      footprints,
      riceGrains,
      anomalyTriggered: false,
      notified: false,
      triggerDelay: (9 + Math.random() * 6) / this.evidenceSpeedMult,
      timer: 0,
    });
    return true;
  }

  /** Place a tool triggered by a remote Co-op teammate without deducting local counts */
  public placeRemoteTool(
    tool: 'incense' | 'holy_water' | 'powder' | 'yant',
    pos: THREE.Vector3,
    roomId: RoomId
  ): void {
    this.counts[tool]++;
    if (tool === 'incense') this.placeIncense(pos, roomId);
    else if (tool === 'holy_water') this.placeHolyWater(pos, roomId);
    else if (tool === 'powder') this.placePowder(pos, roomId);
    else if (tool === 'yant') this.placeYant(pos);
  }

  public placeYant(pos: THREE.Vector3): boolean {
    if (this.counts.yant <= 0) return false;
    this.counts.yant--;

    const floorY = pos.y >= 2.2 ? 3.698 : 0.098;
    const group = new THREE.Group();
    group.position.set(pos.x, floorY, pos.z);

    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.72),
      new THREE.MeshStandardMaterial({
        map: this.yantTex,
        transparent: true,
        alphaTest: 0.15,
        emissive: 0x3b1006,
        roughness: 0.85,
      })
    );
    cloth.rotation.x = -Math.PI / 2;
    group.add(cloth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.48, 24),
      new THREE.MeshBasicMaterial({ color: 0xf4cc6e, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    group.add(ring);

    const light = new THREE.PointLight(0xffb84d, 1.5, 4.5);
    light.position.y = 0.35;
    group.add(light);

    this.worldContainer.add(group);
    this.placedYants.push({
      group,
      pos: group.position.clone(),
      active: true,
      light,
    });
    return true;
  }

  public findNearbyPlacedTool(
    pos: THREE.Vector3
  ): { type: 'incense' | 'holy_water' | 'yant'; index: number; label: string } | null {
    let bestDist = 1.95;
    let found: { type: 'incense' | 'holy_water' | 'yant'; index: number; label: string } | null = null;

    this.placedIncense.forEach((inc, idx) => {
      const d = Math.hypot(pos.x - inc.pos.x, pos.z - inc.pos.z);
      if (d < bestDist) {
        bestDist = d;
        found = { type: 'incense', index: idx, label: 'เก็บกระถางธูปคืน' };
      }
    });

    this.placedHolyWater.forEach((hw, idx) => {
      const d = Math.hypot(pos.x - hw.pos.x, pos.z - hw.pos.z);
      if (d < bestDist) {
        bestDist = d;
        found = { type: 'holy_water', index: idx, label: 'เก็บขันน้ำมนต์คืน' };
      }
    });

    this.placedYants.forEach((yt, idx) => {
      if (!yt.active) return;
      const d = Math.hypot(pos.x - yt.pos.x, pos.z - yt.pos.z);
      if (d < bestDist) {
        bestDist = d;
        found = { type: 'yant', index: idx, label: 'เก็บผ้ายันต์แดงคืน' };
      }
    });

    return found;
  }

  public pickupPlacedTool(type: 'incense' | 'holy_water' | 'yant', index: number): boolean {
    if (type === 'incense') {
      const item = this.placedIncense[index];
      if (!item) return false;
      this.worldContainer.remove(item.group);
      this.placedIncense.splice(index, 1);
      this.counts.incense++;
      return true;
    }
    if (type === 'holy_water') {
      const item = this.placedHolyWater[index];
      if (!item) return false;
      this.worldContainer.remove(item.group);
      this.placedHolyWater.splice(index, 1);
      this.counts.holy_water++;
      return true;
    }
    if (type === 'yant') {
      const item = this.placedYants[index];
      if (!item || !item.active) return false;
      this.worldContainer.remove(item.group);
      this.placedYants.splice(index, 1);
      this.counts.yant++;
      return true;
    }
    return false;
  }

  public update(
    dt: number,
    time: number,
    ghost: GhostDefinition,
    hauntedRoom: RoomId,
    playerRoom: RoomId,
    playerPos: THREE.Vector3,
    ghostPos: THREE.Vector3,
    playerSanity: number,
    isHunting: boolean,
    isMoving: boolean,
    onEvidenceNoticed: (message: string, logEntry: string) => void
  ): void {
    // Gentle float/bob on unpicked camp table items so they stand out in lantern light
    for (let i = 0; i < this.tablePickups.length; i++) {
      const p = this.tablePickups[i];
      if (!p.picked) {
        p.group.position.y = p.baseY + Math.sin(time * 2.4 + i * 1.1) * 0.015;
      }
    }

    // Hand bobbing + fear trembling animation (both right tool hand & 3D left hand!)
    const bobAmp = isMoving ? 0.016 : 0.004;
    const bobFreq = isMoving ? 8.5 : 2.2;
    const fearTremor =
      isHunting ? 0.0085 : playerSanity <= 45 ? ((45 - playerSanity) / 45) * 0.007 : 0;
    const tx = fearTremor > 0 ? Math.sin(time * 47) * fearTremor : 0;
    const ty = fearTremor > 0 ? Math.cos(time * 53) * fearTremor : 0;

    this.handGroup.position.x = 0.32 + Math.cos(time * bobFreq * 0.5) * bobAmp + tx;
    this.handGroup.position.y = -0.28 + Math.sin(time * bobFreq) * bobAmp + ty;

    this.leftHandGroup.position.x = -0.34 - Math.cos(time * bobFreq * 0.5) * bobAmp * 0.7 - tx * 1.4;
    this.leftHandGroup.position.y = -0.34 - Math.sin(time * bobFreq) * bobAmp * 0.7 + ty * 1.4;
    this.leftHandGroup.rotation.z = fearTremor > 0 ? Math.sin(time * 38) * 0.06 : 0;

    // Lantern / Candle flame behavior (Evidence: flame_blue) — delayed & intermittent!
    const hasFlameBlue = ghost.evidence.includes('flame_blue');
    const inHauntedRoom = playerRoom === hauntedRoom;
    const ghostDistToPlayer = Math.hypot(playerPos.x - ghostPos.x, playerPos.z - ghostPos.z);

    if (hasFlameBlue && inHauntedRoom && this.lanternLit && !isHunting) {
      if (this.flameBurstRemaining > 0) {
        this.flameBurstRemaining -= dt;
        this.flameAnomalyActive = true;
      } else {
        this.flameAnomalyActive = false;
        const speedBoost = ghostDistToPlayer < 3.5 ? 1.6 : 1.0;
        this.flameExposureTimer += dt * speedBoost;
        if (this.flameExposureTimer >= this.flameNextTrigger) {
          this.flameExposureTimer = 0;
          this.flameBurstRemaining = 6.5 + Math.random() * 2.5;
          this.flameNextTrigger = 7.5 + Math.random() * 5.0;
          this.flameAnomalyActive = true;
        }
      }
    } else {
      this.flameAnomalyActive = false;
      this.flameBurstRemaining = Math.max(0, this.flameBurstRemaining - dt * 1.5);
      this.flameExposureTimer = Math.max(0, this.flameExposureTimer - dt * 0.4);
    }

    if (!this.lanternLit) {
      this.lanternLight.intensity = 0.08;
      this.lanternForwardLight.intensity = 0;
      this.lanternFlameMat.color.setHex(0x1a1512);
      if (this.lanternGlowSprite) this.lanternGlowSprite.visible = false;
    } else if (isHunting) {
      // Violent flickering during hunt!
      const litPulse = Math.random() > 0.35;
      this.lanternLight.intensity = litPulse ? 6.8 : 0.4;
      this.lanternForwardLight.intensity = litPulse ? 8.5 : 0.2;
      this.lanternLight.color.setHex(0xff6b42);
      this.lanternForwardLight.color.setHex(0xff7446);
      this.lanternFlameMat.color.setHex(0xff5226);
      if (this.lanternGlowSprite) {
        this.lanternGlowSprite.visible = litPulse;
        (this.lanternGlowSprite.material as THREE.SpriteMaterial).color.setHex(0xff6b38);
      }
    } else if (this.flameAnomalyActive) {
      // Eerie cold cyan-green flame anomaly (still clearly illuminates room!)
      const wave = Math.sin(time * 18) * 1.4 + Math.cos(time * 7.3) * 0.8;
      this.lanternLight.intensity = Math.max(2.5, 7.2 + wave);
      this.lanternForwardLight.intensity = Math.max(3.0, 9.2 + wave * 1.2);
      this.lanternLight.color.setHex(0x4affc9);
      this.lanternForwardLight.color.setHex(0x5affd4);
      this.lanternFlameMat.color.setHex(0x52ffcf);
      if (this.lanternGlowSprite) {
        this.lanternGlowSprite.visible = true;
        (this.lanternGlowSprite.material as THREE.SpriteMaterial).color.setHex(0x4affc9);
        const s = 0.24 + Math.sin(time * 16) * 0.04;
        this.lanternGlowSprite.scale.set(s, s, 1);
      }
      if (!this.flameNotified) {
        this.flameNotified = true;
        onEvidenceNoticed(
          'เปลวตะเกียงเปลี่ยนเป็นสีเขียวเย็นยะเยือกและสั่นรุนแรง!',
          'พบเปลวตะเกียงสีเขียวผิดปกติในห้องผีสิง'
        );
      }
    } else {
      // Warm, bright, clearly readable oil-lantern glow (still spooky outside the light cone!)
      const oilMult = this.blessedOilActive ? 1.28 : 1.0;
      const flicker = Math.sin(time * 8.4) * 0.28 + Math.cos(time * 13.7) * 0.14;
      const basePoint = (this.activeTool === 'lantern' ? 9.5 : 5.8) * oilMult;
      const baseSpot = (this.activeTool === 'lantern' ? 12.8 : 6.8) * oilMult;
      this.lanternLight.intensity = basePoint + flicker;
      this.lanternForwardLight.intensity = baseSpot + flicker * 1.15;
      this.lanternLight.color.setHex(0xffbc68);
      this.lanternForwardLight.color.setHex(0xffcc7e);
      this.lanternFlameMat.color.setHex(0xffd782);
      if (this.lanternGlowSprite) {
        this.lanternGlowSprite.visible = true;
        (this.lanternGlowSprite.material as THREE.SpriteMaterial).color.setHex(0xffd078);
        const s = 0.23 + Math.sin(time * 9.5) * 0.018;
        this.lanternGlowSprite.scale.set(s, s, 1);
      }
    }

    // Subtle rising wisps on handheld incense sticks when holding [2]
    if (this.activeTool === 'incense' && this.handIncenseWisps.length > 0) {
      this.handIncenseWisps.forEach((w, idx) => {
        const u = ((time * 0.42 + idx / this.handIncenseWisps.length) % 1.0 + 1.0) % 1.0;
        const h = u * 0.28;
        const swayX = Math.sin(time * 2.1 + w.seed + u * 4.0) * (0.006 + u * 0.028);
        const swayZ = Math.cos(time * 1.7 + w.seed + u * 3.5) * (0.005 + u * 0.022);
        w.sprite.position.set(w.stickX + swayX, 0.145 + h, swayZ);
        const sc = w.baseScale * (0.65 + u * 3.2);
        w.sprite.scale.set(sc, sc * 1.15, 1);
        const mat = w.sprite.material as THREE.SpriteMaterial;
        mat.rotation = w.seed + time * w.rotSpeed;
        const fadeIn = Math.min(1, u / 0.16);
        const fadeOut = Math.pow(1 - u, 1.45);
        mat.opacity = 0.28 * fadeIn * fadeOut;
      });
    }

    // Update Placed Incense (Evidence: incense_spiral) — wait 8-14s before reacting!
    const hasIncense = ghost.evidence.includes('incense_spiral');
    for (const inc of this.placedIncense) {
      const ghostClose = inc.pos.distanceTo(ghostPos) < 2.6;
      inc.timer += dt * (ghostClose ? 1.5 : 1.0);
      const validRoom = hasIncense && inc.roomId === hauntedRoom;

      if (validRoom && !inc.anomalyTriggered && inc.timer >= inc.triggerDelay) {
        inc.anomalyTriggered = true;
      }

      const active = inc.anomalyTriggered;
      if (active && !inc.notified && inc.pos.distanceTo(playerPos) < 6.5) {
        inc.notified = true;
        onEvidenceNoticed(
          'ควันธูปม้วนเป็นเกลียวเปลี่ยนสีเขียว-แดงผิดธรรมชาติ!',
          'พบควันธูปม้วนและไหม้ผิดปกติ'
        );
      }

      inc.emberMat.color.setHex(active ? (Math.sin(time * 11) > 0 ? 0xff2820 : 0x52ffa8) : 0xff6b2b);
      inc.emberLight.color.setHex(active ? (Math.sin(time * 7) > 0 ? 0x4effa6 : 0xe83326) : 0xff7733);
      inc.emberLight.intensity = active
        ? 1.5 + Math.sin(time * 13) * 0.4
        : 0.72 + Math.sin(time * 6.5) * 0.08;

      const count = inc.smokeWisps.length;
      for (let idx = 0; idx < count; idx++) {
        const w = inc.smokeWisps[idx];
        const speed = active ? 0.56 : 0.25;
        const u = ((time * speed + idx / count) % 1.0 + 1.0) % 1.0;

        const maxH = active ? 1.75 : 1.25;
        const h = u * maxH;

        let ox: number;
        let oz: number;
        if (active) {
          // Haunted double-helix curling spiral rising fast from the incense tips
          const spiralR = (0.025 + Math.pow(u, 0.85) * 0.22) * (1 - u * 0.25);
          const spiralA = u * Math.PI * 5.2 + time * 3.1 + (idx % 2) * Math.PI;
          ox = Math.cos(spiralA) * spiralR;
          oz = Math.sin(spiralA) * spiralR;
        } else {
          // Natural delicate incense thread near tips that gently curls & disperses upward
          const spread = Math.pow(u, 1.35) * 0.17;
          const curl1 = Math.sin(time * 1.15 + w.seed + u * 4.6);
          const curl2 = Math.cos(time * 0.85 + w.seed * 1.3 + u * 3.4);
          ox = w.stickX * (1 - u * 0.55) + curl1 * spread + Math.sin(u * 2.5 + time * 0.4) * 0.02;
          oz = curl2 * spread * 0.85;
        }

        w.sprite.position.set(ox, 0.415 + h, oz);

        // Slender wispy stream at ember tip -> wide gossamer cloud as it rises
        const expand = active ? 0.75 + Math.pow(u, 0.9) * 7.2 : 0.55 + Math.pow(u, 1.1) * 5.8;
        const sc = w.baseScale * expand;
        w.sprite.scale.set(sc * (1 + u * 0.25), sc * (1.18 - u * 0.12), 1);

        const mat = w.sprite.material as THREE.SpriteMaterial;
        mat.rotation = w.seed + time * w.rotSpeed * (active ? 2.2 : 1.0);
        mat.color.setHex(
          active
            ? idx % 2 === 0
              ? 0x58ffb6
              : 0xe63c2e
            : 0xd9d4ca
        );

        const fadeIn = Math.min(1, u / 0.12);
        const fadeOut = Math.pow(1 - u, 1.55);
        const peakOpacity = active ? 0.48 : 0.32;
        mat.opacity = peakOpacity * fadeIn * fadeOut;
      }
    }

    // Update Placed Holy Water Bowls (Evidence: holy_water_boil) — wait 10-17s!
    const hasHolyWater = ghost.evidence.includes('holy_water_boil');
    for (const hw of this.placedHolyWater) {
      const ghostClose = hw.pos.distanceTo(ghostPos) < 2.5;
      hw.timer += dt * (ghostClose ? 1.65 : 1.0);
      const validRoom = hasHolyWater && hw.roomId === hauntedRoom;

      if (validRoom && !hw.anomalyTriggered && hw.timer >= hw.triggerDelay) {
        hw.anomalyTriggered = true;
      }

      const active = hw.anomalyTriggered;
      if (active && !hw.notified && hw.pos.distanceTo(playerPos) < 6.5) {
        hw.notified = true;
        onEvidenceNoticed(
          'ขันน้ำมนต์เริ่มเดือดปุดๆ และเปลี่ยนเป็นสีดำคล้ำ!',
          'พบขันน้ำมนต์เดือดและเปลี่ยนสีดำ'
        );
      }

      if (active) {
        hw.waterMat.color.setHex(0x1f0b0b);
        hw.waterMat.emissive.setHex(0x470e0a);
        hw.bubbles.forEach((b, idx) => {
          const cycle = (time * 2.6 + idx * 0.42) % 1.0;
          b.position.y = 0.16 + cycle * 0.14;
          b.scale.setScalar(0.7 + cycle * 0.9);
          (b.material as THREE.MeshBasicMaterial).opacity = Math.sin(cycle * Math.PI) * 0.85;
        });
      }
    }

    // Update Placed Powder & Rice (Evidence: powder_prints) — wait for ghost to pass near or 9-15s!
    const hasPowder = ghost.evidence.includes('powder_prints');
    for (const pw of this.placedPowder) {
      pw.timer += dt;
      const distToGhost = pw.pos.distanceTo(ghostPos);
      const ghostStepped = hasPowder && distToGhost < 2.2 && pw.timer >= 3.5;
      const roomDelayed = hasPowder && pw.roomId === hauntedRoom && pw.timer >= pw.triggerDelay;

      if (!pw.anomalyTriggered && (ghostStepped || roomDelayed)) {
        pw.anomalyTriggered = true;
        pw.footprints.visible = true;
        // Scatter blessed rice outward!
        pw.riceGrains.forEach((g) => {
          g.position.x *= 1.85;
          g.position.z *= 1.85;
        });
      }

      if (pw.anomalyTriggered && !pw.notified && pw.pos.distanceTo(playerPos) < 6.5) {
        pw.notified = true;
        onEvidenceNoticed(
          'ข้าวสารเสกกระเด็นกระจาย! ปรากฏรอยเท้าประหลาดบนผงแป้ง!',
          'พบรอยเท้าผีบนแป้งและข้าวสารเสกกระเด็น'
        );
      }
    }
  }
}