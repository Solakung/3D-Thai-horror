import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ColliderBox, DoorObject, NpcFriend, RoomId } from './types';

export interface WardrobeHidingSpot {
  id: string;
  label: string;
  roomId: RoomId;
  mesh: THREE.Object3D;
  hidePos: THREE.Vector3;
  exitPos: THREE.Vector3;
  hideYaw: number;
}

export interface WorldHandles {
  colliders: ColliderBox[];
  doors: DoorObject[];
  friends: NpcFriend[];
  wardrobes: WardrobeHidingSpot[];
  rockingChair: THREE.Object3D | null;
  submitTablePos: THREE.Vector3;
  spiritHousePos: THREE.Vector3;
  ouijaPos: THREE.Vector3;
  ouijaCup: THREE.Object3D;
  ghostJar: THREE.Object3D | null;
  ghostJarPos: THREE.Vector3;
  ghostJarLight: THREE.PointLight;
  creepyDoll: THREE.Group;
  radioGroup: THREE.Group;
  radioLight: THREE.PointLight;
  radioOn: boolean;
  houseLights: THREE.PointLight[];
  poltergeistProps: THREE.Object3D[];
  buddhaAltarPos: THREE.Vector3;
  altarUnderLight: THREE.PointLight | null;
  lightningLight: THREE.DirectionalLight;
  rainParticles: THREE.Points;
  fireflyParticles: THREE.Points;
  monkGuide: THREE.Group;
  monkLight: THREE.PointLight;
  monkBeacon: THREE.Mesh;
}

export class WorldBuilder {
  private loader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();

  public async build(
    scene: THREE.Scene,
    onProgress?: (msg: string) => void
  ): Promise<WorldHandles> {
    const colliders: ColliderBox[] = [];
    const doors: DoorObject[] = [];
    const friends: NpcFriend[] = [];
    const wardrobes: WardrobeHidingSpot[] = [];
    const houseLights: THREE.PointLight[] = [];
    const poltergeistProps: THREE.Object3D[] = [];

    // Night atmosphere & fog
    scene.background = new THREE.Color(0x070a0f);
    scene.fog = new THREE.FogExp2(0x080b10, 0.048);

    // Subtle cool moonlight + faint ambient so darkness feels dread-inducing yet readable
    const hemi = new THREE.HemisphereLight(0x3f5873, 0x1a130e, 0.68);
    scene.add(hemi);

    const moon = new THREE.DirectionalLight(0x88acd4, 0.88);
    moon.position.set(-14, 24, 18);
    scene.add(moon);

    // Glowing pale moon in the night sky
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xe6e0c8, fog: false })
    );
    moonMesh.position.set(-34, 38, -42);
    scene.add(moonMesh);

    // Load user PBR textures
    onProgress?.('กำลังปูพื้นดินและผนังไม้เรือนเก่า...');
    const woodTex = this.loadTiledTexture('assets/textures/wood_diff.jpg', 3, 2);
    const floorWoodTex = this.loadTiledTexture('assets/textures/wood_diff.jpg', 6, 5);
    const groundTex = this.loadTiledTexture('assets/textures/forest_ground_diff.jpg', 18, 18);
    const gravelTex = this.loadTiledTexture('assets/textures/gravel_diff.jpg', 3, 6);

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.95,
      metalness: 0.02,
      color: 0x6b7060,
    });
    const gravelMat = new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.92,
      color: 0x7b756b,
    });
    const wallWoodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.88,
      metalness: 0.05,
      color: 0x5c4232,
    });
    const darkBeamMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.92,
      color: 0x2a1c14,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorWoodTex,
      roughness: 0.82,
      metalness: 0.04,
      color: 0x684b36,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x221611,
      roughness: 0.95,
    });

    // Ground & Yard path
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 15), gravelMat);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.015, 12.2);
    scene.add(path);

    // Perimeter fence colliders (keep player within haunted grounds)
    const addBoundary = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      colliders.push({ minX, maxX, minZ, maxZ });
    };
    addBoundary(-18, 18, 18.5, 20);
    addBoundary(-18, 18, -16, -14.8);
    addBoundary(-17.5, -16.5, -16, 20);
    addBoundary(16.5, 17.5, -16, 20);

    // Helper for adding walls with automatic collision boxes
    const wallH = 3.5;
    const addWall = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      thickness = 0.24,
      height = wallH,
      mat: THREE.Material = wallWoodMat
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, height, thickness), mat);
      mesh.position.set(cx, height / 2 + 0.08, cz);
      mesh.rotation.y = -Math.atan2(dz, dx);
      scene.add(mesh);

      const isHoriz = Math.abs(dx) >= Math.abs(dz);
      if (isHoriz) {
        colliders.push({
          minX: Math.min(x1, x2) - 0.1,
          maxX: Math.max(x1, x2) + 0.1,
          minZ: cz - thickness / 2 - 0.15,
          maxZ: cz + thickness / 2 + 0.15,
        });
      } else {
        colliders.push({
          minX: cx - thickness / 2 - 0.15,
          maxX: cx + thickness / 2 + 0.15,
          minZ: Math.min(z1, z2) - 0.1,
          maxZ: Math.max(z1, z2) + 0.1,
        });
      }
    };

    // Helper for interactive wooden swinging doors
    const addDoor = (
      id: string,
      label: string,
      hingeX: number,
      hingeZ: number,
      axis: 'x' | 'z',
      width = 1.55,
      openDir = 1
    ) => {
      const pivot = new THREE.Group();
      pivot.position.set(hingeX, 0.08, hingeZ);
      const doorHeight = 2.55;
      const doorMat = new THREE.MeshStandardMaterial({
        map: woodTex,
        color: 0x472e20,
        roughness: 0.85,
      });
      const doorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, doorHeight, 0.12),
        doorMat
      );
      doorMesh.position.set(width / 2, doorHeight / 2, 0);
      doorMesh.userData = { interactType: 'door', doorId: id };

      // Brass handle
      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xb88f46, metalness: 0.7, roughness: 0.35 })
      );
      handle.position.set(width - 0.16, 1.12, 0.09);
      doorMesh.add(handle);

      // Lintels above doorway
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.25, wallH - doorHeight, 0.26),
        darkBeamMat
      );
      if (axis === 'x') {
        lintel.position.set(hingeX + width / 2, doorHeight + (wallH - doorHeight) / 2 + 0.08, hingeZ);
      } else {
        lintel.rotation.y = Math.PI / 2;
        lintel.position.set(hingeX, doorHeight + (wallH - doorHeight) / 2 + 0.08, hingeZ - width / 2);
      }
      scene.add(lintel);

      pivot.add(doorMesh);
      const closedAngle = axis === 'x' ? 0 : Math.PI / 2;
      pivot.rotation.y = closedAngle;
      scene.add(pivot);

      const collider: ColliderBox =
        axis === 'x'
          ? {
              id: `door-${id}`,
              minX: hingeX,
              maxX: hingeX + width,
              minZ: hingeZ - 0.16,
              maxZ: hingeZ + 0.16,
            }
          : {
              id: `door-${id}`,
              minX: hingeX - 0.16,
              maxX: hingeX + 0.16,
              minZ: hingeZ - width,
              maxZ: hingeZ,
            };
      colliders.push(collider);

      doors.push({
        id,
        label,
        pivot,
        mesh: doorMesh,
        isOpen: false,
        lockedForHunt: false,
        closedAngle,
        openAngle: closedAngle + (Math.PI * 0.52) * openDir,
        currentAngle: closedAngle,
        collider,
      });
    };

    // --- HOUSE FLOOR & PORCH ---
    const houseFloor = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.16, 13.6), floorMat);
    houseFloor.position.set(0, 0, -3.2);
    scene.add(houseFloor);

    const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 3.0), floorMat);
    porchFloor.position.set(0, 0, 4.9);
    scene.add(porchFloor);

    const backVeranda = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.16, 3.6), floorMat);
    backVeranda.position.set(0, 0, -11.6);
    scene.add(backVeranda);

    // Ceiling + Traditional Thai Gable Roof (ทรงไทยจั่วสูง)
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.2, 17.2), darkBeamMat);
    ceiling.position.set(0, wallH + 0.15, -4.6);
    scene.add(ceiling);

    // Gable roof slopes
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.25, 19.6), roofMat);
    leftSlope.position.set(-5.6, wallH + 2.35, -3.2);
    leftSlope.rotation.z = 0.38;
    scene.add(leftSlope);

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.25, 19.6), roofMat);
    rightSlope.position.set(5.6, wallH + 2.35, -3.2);
    rightSlope.rotation.z = -0.38;
    scene.add(rightSlope);

    // Porch roof & wooden pillars
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.18, 3.6), roofMat);
    porchRoof.position.set(0, wallH + 0.15, 4.9);
    porchRoof.rotation.x = 0.12;
    scene.add(porchRoof);

    for (const px of [-5.8, -2.2, 2.2, 5.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 0.24), darkBeamMat);
      pillar.position.set(px, wallH / 2 + 0.08, 6.2);
      scene.add(pillar);
    }

    // Back veranda railings + pillars
    for (const px of [-9.8, -5, 0, 5, 9.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH, 0.22), darkBeamMat);
      pillar.position.set(px, wallH / 2 + 0.08, -13.2);
      scene.add(pillar);
    }
    addWall(-10, -13.2, 10, -13.2, 0.16, 1.05, darkBeamMat);
    addWall(-10, -13.2, -10, -9.8, 0.16, 1.05, darkBeamMat);
    addWall(10, -13.2, 10, -9.8, 0.16, 1.05, darkBeamMat);

    // --- OUTER WALLS ---
    // Front wall (Z = 3.4) with front door opening at X: -0.8 .. 0.8
    addWall(-10, 3.4, -0.8, 3.4);
    addWall(0.8, 3.4, 10, 3.4);
    addDoor('front', 'ประตูหน้าเรือนไม้', -0.78, 3.4, 'x', 1.56, -1);

    // West outer wall (X = -10)
    addWall(-10, -9.8, -10, 3.4);
    // East outer wall (X = 10)
    addWall(10, -9.8, 10, 3.4);
    // Back outer wall (Z = -9.8) with door to back veranda at X: -0.8 .. 0.8
    addWall(-10, -9.8, -0.8, -9.8);
    addWall(0.8, -9.8, 10, -9.8);
    addDoor('veranda', 'ประตูออกชานหลังบ้าน', -0.78, -9.8, 'x', 1.56, 1);

    // --- INTERIOR PARTITION WALLS & DOORS ---
    // Hall <-> Kitchen (X = -4.2, door at Z = -0.8 .. 0.8)
    addWall(-4.2, -3.2, -4.2, -0.8);
    addWall(-4.2, 0.8, -4.2, 3.4);
    addDoor('kitchen', 'ประตูห้องครัวโบราณ', -4.2, 0.78, 'z', 1.56, 1);

    // Hall <-> Storage (X = 4.2, door at Z = -0.8 .. 0.8)
    addWall(4.2, -3.2, 4.2, -0.8);
    addWall(4.2, 0.8, 4.2, 3.4);
    addDoor('storage', 'ประตูห้องเก็บของเก่า', 4.2, 0.78, 'z', 1.56, -1);

    // North dividing wall (Z = -3.2) separating Hall/Kitchen/Storage from Shrine & Bedroom
    // Door to Shrine at X: -3.2 .. -1.65; Door to Bedroom at X: 1.65 .. 3.2
    addWall(-10, -3.2, -3.2, -3.2);
    addWall(-1.65, -3.2, 1.65, -3.2);
    addWall(3.2, -3.2, 10, -3.2);
    addDoor('shrine', 'ประตูห้องพระเก่า', -3.2, -3.2, 'x', 1.55, -1);
    addDoor('bedroom', 'ประตูห้องนอนยาย', 1.65, -3.2, 'x', 1.55, -1);

    // Shrine <-> Bedroom divider (X = -0.2, Z = -9.8 .. -3.2)
    addWall(-0.2, -9.8, -0.2, -3.2);

    // --- THAI ATMOSPHERIC DECOR (Yant Cloths, Framed Ancestor Portraits, Altar, Dim Lamps) ---
    this.addYantBanner(scene, 0, 2.95, 3.55, 0); // Above front entrance!
    this.addYantBanner(scene, -5.2, 2.3, -9.62, 0); // Inside shrine room
    this.addOldPortrait(scene, -4.02, 2.0, -1.6, Math.PI / 2, 'assets/textures/portrait_grandma.jpg');
    this.addOldPortrait(scene, 4.02, 2.0, -1.6, -Math.PI / 2, 'assets/textures/portrait_patriarch.jpg');
    this.addOldPortrait(scene, 7.6, 2.15, -9.62, 0, 'assets/textures/portrait_grandma.jpg'); // Above Grandma's bed!
    this.addThaiAltar(scene, -6.5, -8.5);

    // Dim eerie interior warm lamps (flicker during ghost events/hunts!)
    const lampSpecs: [number, number, number, number][] = [
      [0, 3.1, 4.7, 0xffaa55], // Porch lamp
      [0, 3.1, 0.2, 0xd88e42], // Main hall
      [-6.5, 2.6, -7.5, 0xff6b35], // Shrine amber candle glow
      [5.5, 3.0, -6.5, 0xc99156], // Bedroom dim bulb
    ];
    for (const [lx, ly, lz, color] of lampSpecs) {
      const pl = new THREE.PointLight(color, 1.15, 9.5, 1.8);
      pl.position.set(lx, ly, lz);
      scene.add(pl);
      houseLights.push(pl);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshBasicMaterial({ color })
      );
      bulb.position.set(lx, ly + 0.08, lz);
      scene.add(bulb);
    }

    // --- LOAD USER'S REAL 3D MODELS ---
    onProgress?.('กำลังจัดวางศาลพระภูมิ ดงกล้วย และเฟอร์นิเจอร์เก่า...');

    const spiritHousePos = new THREE.Vector3(-4.8, 0, 11.2);
    const submitTablePos = new THREE.Vector3(4.2, 0, 11.5);

    const spiritLamp = new THREE.PointLight(0xff8f3d, 2.2, 10, 1.5);
    spiritLamp.position.set(spiritHousePos.x + 0.6, 1.8, spiritHousePos.z + 0.8);
    scene.add(spiritLamp);

    const campLamp = new THREE.PointLight(0xffbe73, 2.4, 12, 1.4);
    campLamp.position.set(submitTablePos.x, 2.4, submitTablePos.z);
    scene.add(campLamp);

    // Load models concurrently with graceful error resilience
    const [
      spiritModel,
      bananaModel,
      rockingModel,
      woodenTableModel,
      paintedChairModel,
      gallineraChairModel,
      picnicTableModel,
      candleModel,
      lanternModel,
      deliaModel,
      theoModel,
      noraModel,
      ghostJarModel,
      glassModel,
      buddhaWoodModel,
      incenseBowlModel,
      thaiDollModel,
      vintageRadioModel,
      wardrobeModel,
      oldBedModel,
      antiqueChestModel,
    ] = await Promise.all([
      this.loadNormalized('assets/models/spirit_house.glb', 2.45),
      this.loadNormalized('assets/models/banana_tree.glb', 3.4),
      this.loadNormalized('assets/models/rocking_chair.glb', 1.15),
      this.loadNormalized('assets/models/wooden_table.glb', 0.85),
      this.loadNormalized('assets/models/painted_chair.glb', 0.92),
      this.loadNormalized('assets/models/gallinera_chair.glb', 0.92),
      this.loadNormalized('assets/models/picnic_table.glb', 0.85),
      this.loadNormalized('assets/models/candle.glb', 0.34),
      this.loadNormalized('assets/models/lantern.glb', 0.42),
      this.loadNormalized('assets/models/friend_delia.glb', 1.65),
      this.loadNormalized('assets/models/friend_theo.glb', 1.72),
      this.loadNormalized('assets/models/friend_nora.glb', 1.62),
      this.loadNormalized('assets/models/ghost_jar.glb', 0.68),
      this.loadNormalized('assets/models/glass.glb', 0.13),
      this.loadNormalized('assets/models/buddha_wood.glb', 0.84),
      this.loadNormalized('assets/models/incense_bowl.glb', 0.15),
      this.loadNormalized('assets/models/thai_doll.glb', 0.56),
      this.loadNormalized('assets/models/vintage_radio.glb', 0.24),
      this.loadNormalized('assets/models/wardrobe.glb', 2.25),
      this.loadNormalized('assets/models/old_bed.glb', 1.16),
      this.loadNormalized('assets/models/antique_chest.glb', 0.72),
    ]);

    // 1. Spirit House (ศาลพระภูมิเก่าหน้าบ้าน — กด E ไหว้เรียกขวัญได้!)
    if (spiritModel) {
      spiritModel.position.copy(spiritHousePos);
      spiritModel.rotation.y = Math.PI * 0.25;
      spiritModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'spirit_house' };
        }
      });
      scene.add(spiritModel);
      colliders.push({
        minX: spiritHousePos.x - 0.9,
        maxX: spiritHousePos.x + 0.9,
        minZ: spiritHousePos.z - 0.9,
        maxZ: spiritHousePos.z + 0.9,
      });
    }

    // 2. Picnic Table Safe Camp (โต๊ะจุดรวมพล & ส่งคำตอบ!)
    if (picnicTableModel) {
      picnicTableModel.position.copy(submitTablePos);
      picnicTableModel.rotation.y = -0.25;
      picnicTableModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'submit_table' };
        }
      });
      scene.add(picnicTableModel);
      colliders.push({
        minX: submitTablePos.x - 1.0,
        maxX: submitTablePos.x + 1.0,
        minZ: submitTablePos.z - 0.8,
        maxZ: submitTablePos.z + 0.8,
      });
    }

    // Add interactive glowing journal marker on the camp table
    const campBook = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.08, 0.34),
      new THREE.MeshStandardMaterial({
        color: 0xd9c298,
        emissive: 0x523112,
        emissiveIntensity: 0.6,
        roughness: 0.7,
      })
    );
    campBook.position.set(submitTablePos.x, 0.88, submitTablePos.z);
    campBook.userData = { interactType: 'submit_table' };
    scene.add(campBook);

    if (lanternModel) {
      const tableLantern = lanternModel.clone();
      tableLantern.position.set(submitTablePos.x + 0.52, 0.84, submitTablePos.z - 0.15);
      scene.add(tableLantern);
    }

    // 3. Banana Tree Grove (ดงกล้วยรอบบ้านและชานหลังบ้าน!)
    if (bananaModel) {
      const bananaSpots: [number, number, number, number][] = [
        [-12.2, 8.5, 1.1, 0.3],
        [-13.0, 2.5, 1.25, 1.4],
        [-12.4, -5.5, 1.0, 2.2],
        [-11.8, -12.5, 1.2, 0.8],
        [-6.5, -14.8, 1.15, 2.7],
        [0.8, -15.0, 1.3, 1.1],
        [7.2, -14.6, 1.1, 0.4],
        [12.2, -8.5, 1.2, 1.9],
        [12.5, 1.5, 1.05, 2.5],
        [11.8, 9.0, 1.15, 0.7],
        [-9.2, 14.2, 1.2, 1.5],
        [9.8, 14.5, 1.1, 2.9],
      ];
      for (const [bx, bz, sc, rot] of bananaSpots) {
        const tree = bananaModel.clone();
        tree.position.set(bx, 0, bz);
        tree.scale.multiplyScalar(sc);
        tree.rotation.y = rot;
        scene.add(tree);
      }
    }

    // 4. Interior Furniture
    // Rocking Chair in Bedroom (เก้าอี้โยกที่โยกเองได้!)
    let rockingChair: THREE.Object3D | null = null;
    if (rockingModel) {
      rockingChair = rockingModel;
      rockingChair.position.set(2.4, 0.08, -7.2);
      rockingChair.rotation.y = 0.65;
      scene.add(rockingChair);
      poltergeistProps.push(rockingChair);
    }

    // Hall wooden table + chairs
    if (woodenTableModel) {
      const hallTable = woodenTableModel.clone();
      hallTable.position.set(0, 0.08, -0.2);
      scene.add(hallTable);
      colliders.push({ minX: -0.95, maxX: 0.95, minZ: -0.95, maxZ: 0.55 });

      // Kitchen table
      const kitchenTable = woodenTableModel.clone();
      kitchenTable.position.set(-7.6, 0.08, 0.5);
      kitchenTable.rotation.y = Math.PI / 2;
      scene.add(kitchenTable);
      colliders.push({ minX: -8.3, maxX: -6.9, minZ: -0.4, maxZ: 1.4 });
    }

    if (paintedChairModel) {
      const c1 = paintedChairModel.clone();
      c1.position.set(-1.35, 0.08, -0.2);
      c1.rotation.y = Math.PI / 2;
      scene.add(c1);
      poltergeistProps.push(c1);

      const c2 = paintedChairModel.clone();
      c2.position.set(1.35, 0.08, -0.2);
      c2.rotation.y = -Math.PI / 2;
      scene.add(c2);
      poltergeistProps.push(c2);
    }

    if (gallineraChairModel) {
      const k1 = gallineraChairModel.clone();
      k1.position.set(-6.1, 0.08, 0.5);
      k1.rotation.y = -Math.PI / 2;
      scene.add(k1);
      poltergeistProps.push(k1);

      const s1 = gallineraChairModel.clone();
      s1.position.set(7.2, 0.08, 1.5);
      s1.rotation.y = 2.4;
      scene.add(s1);
      poltergeistProps.push(s1);
    }

    // Candles, Real Wooden Buddha Statue & Porcelain Dragon Incense Bowl on Shrine Altar
    if (candleModel) {
      const cAltar = candleModel.clone();
      cAltar.position.set(-6.98, 1.11, -8.25);
      scene.add(cAltar);

      const cAltarR = candleModel.clone();
      cAltarR.position.set(-6.02, 1.11, -8.25);
      scene.add(cAltarR);

      const cHall = candleModel.clone();
      cHall.position.set(0.2, 0.92, -0.15);
      scene.add(cHall);
    }

    const buddhaAltarPos = new THREE.Vector3(-6.5, 1.5, -8.25);
    let altarUnderLight: THREE.PointLight | null = null;
    if (buddhaWoodModel) {
      buddhaWoodModel.position.set(-6.5, 1.53, -8.62);
      buddhaWoodModel.rotation.y = Math.PI; // Face +Z toward Shrine Room doorway
      buddhaWoodModel.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          // Aged dark teak patina so the altar looks eerie under flickering candlelight
          mat.color.multiplyScalar(0.62);
          mat.roughness = 0.78;
          mesh.material = mat;
          mesh.userData = { interactType: 'buddha_altar' };
        }
      });
      scene.add(buddhaWoodModel);

      // Dramatic eerie amber-red under-glow casting shadows up across the carved wooden face
      altarUnderLight = new THREE.PointLight(0xff5b24, 1.35, 3.8, 1.7);
      altarUnderLight.position.set(-6.5, 1.58, -8.12);
      scene.add(altarUnderLight);
    }

    if (incenseBowlModel) {
      const altarBowl = incenseBowlModel.clone();
      altarBowl.position.set(-6.5, 1.11, -8.22);
      scene.add(altarBowl);

      // 3 smoldering joss sticks planted inside the altar dragon bowl
      const stickMat = new THREE.MeshStandardMaterial({ color: 0x8c7554, roughness: 0.9 });
      const emberMat = new THREE.MeshBasicMaterial({ color: 0xff541f });
      for (const dx of [-0.025, 0, 0.025]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 6), stickMat);
        st.position.set(-6.5 + dx, 1.34, -8.22);
        st.rotation.z = dx * 2.2;
        const em = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), emberMat);
        em.position.set(-6.5 + dx * 1.4, 1.48, -8.22);
        scene.add(st, em);
      }

      // Second porcelain incense bowl offering at the Spirit House outside
      const spiritBowl = incenseBowlModel.clone();
      spiritBowl.position.set(spiritHousePos.x + 0.58, 0.04, spiritHousePos.z + 0.72);
      scene.add(spiritBowl);
    }

    // 5. Teen Squad Friends waiting outside at safe camp (Multiplayer-ready avatars!)
    const friendSpecs: [THREE.Object3D | null, string, string, string, number, number, number, string[]][] = [
      [
        deliaModel,
        'delia',
        'น้ำฟ้า',
        'เฝ้าศาลพระภูมิ',
        -3.2,
        12.4,
        2.7,
        [
          'น้ำฟ้า: "ไหว้ศาลก่อนเข้านะแก! เมื่อกี้ฉันเห็นเงาแวบๆ ตรงหน้าต่างห้องนอนยาย..."',
          'น้ำฟ้า: "ถ้าไฟตะเกียงเปลี่ยนเป็นสีเขียว รีบจดลงสมุด [J] เลยนะ ไม่ปกติแน่ๆ"',
          'น้ำฟ้า: "ถ้าผีมันเริ่มไล่ รีบวิ่งออกมาที่ลานศาลนี่ หรือกดใช้ผ้ายันต์ [6] ไล่มัน!"',
        ],
      ],
      [
        theoModel,
        'theo',
        'บาส',
        'ดูแลของขลัง',
        3.2,
        12.8,
        -2.6,
        [
          'บาส: "เฮ้ย อย่าลืมปักธูป [2] กับวางขันน้ำมนต์ [3] ในห้องที่รู้สึกขนลุกนะ"',
          'บาส: "ลองโรยแป้งกับข้าวสารเสก [4] ไว้กลางห้อง ถ้ามันเดินผ่านจะมีรอยเท้าโผล่!"',
          'บาส: "ได้หลักฐานครบ 3 อย่างแล้ว มาส่งคำตอบที่โต๊ะนี้ [E] หรือกดในสมุดได้เลย"',
        ],
      ],
      [
        noraModel,
        'nora',
        'มายด์',
        'ดูต้นทาง',
        5.5,
        10.2,
        -2.2,
        [
          'มายด์: "รุ่นพี่เล่าว่าถ้าก้มมองลอดหว่างขา หรือส่องกระจกโบราณ [5] จะเห็นร่างจริงของผี..."',
          'มายด์: "แต่ระวังนะ มองผ่านกระจกนานๆ ขวัญจะเสียเร็วมาก!"',
          'มายด์: "ได้ยินเสียงเก้าอี้โยกหรือของตกในบ้านไหม? นั่นก็เป็นหลักฐานหนึ่งเหมือนกันนะ"',
        ],
      ],
    ];

    for (const [model, id, name, role, fx, fz, rot, lines] of friendSpecs) {
      if (!model) continue;
      const group = new THREE.Group();
      group.position.set(fx, 0, fz);
      group.rotation.y = rot;
      group.add(model);
      group.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'friend', friendId: id };
        }
      });
      scene.add(group);
      friends.push({ id, name, role, group, lines, lineIndex: 0 });
    }

    // 6. Thai Folklore Props: Phi Thuai Kaeo Board (real image + inverted 3D glass), Ghost Jar, Creepy Doll, Old Radio
    const ouijaPos = new THREE.Vector3(-0.22, 0.94, -0.2);
    const ouijaCup = this.addPhiThuaiKaeoBoard(scene, ouijaPos, glassModel);

    // Extra real 3D glass cups on kitchen table and near altar for rich atmosphere
    if (glassModel) {
      const kitchenGlass = glassModel.clone();
      kitchenGlass.position.set(-7.45, 0.93, 0.35);
      scene.add(kitchenGlass);

      const altarGlass = glassModel.clone();
      altarGlass.position.set(-6.1, 1.12, -8.25);
      scene.add(altarGlass);
    }

    const ghostJarPos = new THREE.Vector3(-4.6, 0.08, -7.2);
    const ghostJarLight = new THREE.PointLight(0xd93a26, 1.1, 4.2);
    ghostJarLight.position.set(ghostJarPos.x, 0.72, ghostJarPos.z);
    scene.add(ghostJarLight);
    if (ghostJarModel) {
      ghostJarModel.position.copy(ghostJarPos);
      ghostJarModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'ghost_jar' };
        }
      });
      scene.add(ghostJarModel);
    }
    const creepyDoll = this.addCreepyThaiDoll(scene, -3.2, 0.08, -2.4, thaiDollModel);
    const { group: radioGroup, light: radioLight } = this.addVintageRadio(
      scene,
      0.52,
      0.94,
      -0.35,
      vintageRadioModel
    );

    // 7. Antique Wooden Wardrobes (ตู้เสื้อผ้าไม้โบราณสำหรับเข้าไปหลบตอนผีออกล่า!)
    const wardrobeSpecs: {
      id: string;
      label: string;
      roomId: RoomId;
      x: number;
      z: number;
      rotY: number;
      hidePos: THREE.Vector3;
      exitPos: THREE.Vector3;
      hideYaw: number;
      halfX: number;
      halfZ: number;
    }[] = [
      {
        id: 'wardrobe_bedroom',
        label: 'ตู้เสื้อผ้าโบราณ (ห้องนอนยาย)',
        roomId: 'bedroom',
        x: 0.45,
        z: -6.4,
        rotY: -Math.PI / 2, // Front faces East (+X) into bedroom
        hidePos: new THREE.Vector3(0.56, 1.55, -6.4),
        exitPos: new THREE.Vector3(1.52, 1.65, -6.4),
        hideYaw: -Math.PI / 2,
        halfX: 0.48,
        halfZ: 0.66,
      },
      {
        id: 'wardrobe_storage',
        label: 'ตู้เสื้อผ้าโบราณ (ห้องเก็บของ)',
        roomId: 'storage',
        x: 5.6,
        z: 2.74,
        rotY: 0, // Front faces North (-Z) into storage room
        hidePos: new THREE.Vector3(5.6, 1.55, 2.62),
        exitPos: new THREE.Vector3(5.6, 1.65, 1.66),
        hideYaw: 0,
        halfX: 0.66,
        halfZ: 0.48,
      },
    ];

    for (const ws of wardrobeSpecs) {
      let mesh: THREE.Object3D;
      if (wardrobeModel) {
        mesh = wardrobeModel.clone();
        mesh.position.set(ws.x, 0.08, ws.z);
        mesh.rotation.y = ws.rotY;
      } else {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 2.2, 0.85),
          new THREE.MeshStandardMaterial({ color: 0x3a2315, roughness: 0.85 })
        );
        mesh.position.set(ws.x, 1.18, ws.z);
        mesh.rotation.y = ws.rotY;
      }
      mesh.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'wardrobe', wardrobeId: ws.id };
        }
      });
      scene.add(mesh);
      colliders.push({
        minX: ws.x - ws.halfX,
        maxX: ws.x + ws.halfX,
        minZ: ws.z - ws.halfZ,
        maxZ: ws.z + ws.halfZ,
      });
      wardrobes.push({
        id: ws.id,
        label: ws.label,
        roomId: ws.roomId,
        mesh,
        hidePos: ws.hidePos,
        exitPos: ws.exitPos,
        hideYaw: ws.hideYaw,
      });
    }

    // 8. Real Old Dirty Bed in Grandma's Bedroom & Antique Wooden Chests in Storage Room
    this.addOldBed(scene, 7.6, -7.8, colliders, oldBedModel);
    this.addStorageCrates(scene, 8.2, -1.8, colliders, poltergeistProps, antiqueChestModel);

    // 9. Atmospheric Weather: Outdoor Rain Drizzle, Banana-Grove Fireflies & Periodic Lightning!
    const lightningLight = new THREE.DirectionalLight(0xcce2ff, 0);
    lightningLight.position.set(16, 26, 12);
    scene.add(lightningLight);

    const rainCount = 420;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      let rx = (Math.random() - 0.5) * 40;
      let rz = (Math.random() - 0.5) * 38;
      // Keep raindrops outside the roofed wooden house footprint so rain never leaks through ceiling!
      if (rx > -10.4 && rx < 10.4 && rz > -10.2 && rz < 3.7) {
        rz = rz < -3 ? -10.8 - Math.random() * 6 : 4.2 + Math.random() * 12;
      }
      rainPositions[i * 3] = rx;
      rainPositions[i * 3 + 1] = 0.4 + Math.random() * 14.5;
      rainPositions[i * 3 + 2] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xaac4de,
      size: 0.085,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const rainParticles = new THREE.Points(rainGeo, rainMat);
    scene.add(rainParticles);

    const fireflyCount = 44;
    const ffPositions = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      let fx = (Math.random() - 0.5) * 30;
      let fz = (Math.random() - 0.5) * 30;
      if (fx > -10.6 && fx < 10.6 && fz > -10.5 && fz < 4.5) {
        fx = fx < 0 ? -11.2 - Math.random() * 4 : 11.2 + Math.random() * 4;
      }
      ffPositions[i * 3] = fx;
      ffPositions[i * 3 + 1] = 0.7 + Math.random() * 2.4;
      ffPositions[i * 3 + 2] = fz;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPositions, 3));
    const ffMat = new THREE.PointsMaterial({
      color: 0xd9ff73,
      size: 0.14,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const fireflyParticles = new THREE.Points(ffGeo, ffMat);
    scene.add(fireflyParticles);

    // 10. Luang Ta (หลวงตา) 3D Monk Guide NPC for Story Tutorial Mode (hidden during normal nights)
    const { monkGuide, monkLight, monkBeacon } = this.buildMonkGuideNPC(scene, lanternModel);

    return {
      colliders,
      doors,
      friends,
      wardrobes,
      rockingChair,
      submitTablePos,
      spiritHousePos,
      ouijaPos,
      ouijaCup,
      ghostJar: ghostJarModel,
      ghostJarPos,
      ghostJarLight,
      creepyDoll,
      radioGroup,
      radioLight,
      radioOn: false,
      houseLights,
      poltergeistProps,
      buddhaAltarPos,
      altarUnderLight,
      lightningLight,
      rainParticles,
      fireflyParticles,
      monkGuide,
      monkLight,
      monkBeacon,
    };
  }

  private buildMonkGuideNPC(
    scene: THREE.Scene,
    lanternModel: THREE.Group | null
  ): { monkGuide: THREE.Group; monkLight: THREE.PointLight; monkBeacon: THREE.Mesh } {
    const monkGuide = new THREE.Group();
    monkGuide.visible = false;

    const robeMat = new THREE.MeshStandardMaterial({ color: 0x8e4814, roughness: 0.88 });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0x672d09, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936a, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd1a243, metalness: 0.72, roughness: 0.3 });

    // Lower robe (สบง)
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.9, 14), robeMat);
    skirt.position.y = 0.45;
    monkGuide.add(skirt);

    // Upper torso draped in ochre jiwon robe (จีวร)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.56, 14), robeMat);
    torso.position.y = 1.15;
    monkGuide.add(torso);

    // Folded Sanghati shoulder sash across left shoulder
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.46), sashMat);
    sash.position.set(-0.1, 1.18, 0);
    sash.rotation.z = -0.22;
    monkGuide.add(sash);

    // Shaved head & neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
    neck.position.y = 1.47;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
    head.position.y = 1.62;
    head.scale.set(0.95, 1.05, 0.98);
    monkGuide.add(neck, head);

    // Subtle calm eyes facing +Z
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c120b });
    for (const ex of [-0.048, 0.048]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
      eye.position.set(ex, 1.63, 0.132);
      monkGuide.add(eye);
    }

    // Left arm draped in robe holding brass holy-water bowl
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 10), robeMat);
    leftArm.position.set(-0.27, 1.15, 0.12);
    leftArm.rotation.x = -0.65;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), brassMat);
    bowl.position.set(-0.22, 1.0, 0.34);
    monkGuide.add(leftArm, bowl);

    // Right bare arm holding glowing oil lantern forward
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.46, 10), skinMat);
    rightArm.position.set(0.26, 1.15, 0.16);
    rightArm.rotation.x = -0.85;
    monkGuide.add(rightArm);

    const lanternHolder = new THREE.Group();
    lanternHolder.position.set(0.28, 0.96, 0.42);
    if (lanternModel) {
      const lClone = lanternModel.clone();
      lClone.scale.multiplyScalar(0.85);
      lClone.position.y = -0.18;
      lanternHolder.add(lClone);
    } else {
      const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 10), brassMat);
      lanternHolder.add(lBody);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.025, 0.07, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd37a })
    );
    flame.position.y = -0.02;
    lanternHolder.add(flame);
    monkGuide.add(lanternHolder);

    // Warm comforting golden aura light so Luang Ta is always clearly visible as a guide
    const monkLight = new THREE.PointLight(0xffb85c, 2.3, 8.0, 1.6);
    monkLight.position.set(0.22, 1.28, 0.45);
    monkGuide.add(monkLight);

    // Gentle golden floor ring beacon
    const monkBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.56, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf4c868,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    monkBeacon.rotation.x = -Math.PI / 2;
    monkBeacon.position.y = 0.03;
    monkGuide.add(monkBeacon);

    monkGuide.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData = { interactType: 'monk_guide' };
      }
    });

    scene.add(monkGuide);
    return { monkGuide, monkLight, monkBeacon };
  }

  private addPhiThuaiKaeoBoard(
    scene: THREE.Scene,
    pos: THREE.Vector3,
    glassModel: THREE.Group | null
  ): THREE.Object3D {
    const tex = this.texLoader.load('assets/textures/pi_thuay_khaew.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;

    // 4:3 board matching real pi_thuay_khaew.jpg proportions
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.63),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
        emissive: 0x26160c,
        emissiveIntensity: 0.25,
      })
    );
    board.rotation.x = -Math.PI / 2;
    board.position.copy(pos);
    board.userData = { interactType: 'ouija' };
    scene.add(board);

    // Inverted real 3D glass cup (คว่ำแก้วบนช่อง "ที่พัก"!)
    let cup: THREE.Object3D;
    if (glassModel) {
      cup = glassModel.clone();
      cup.rotation.x = Math.PI; // Flip glass upside down!
      cup.position.set(pos.x, pos.y + 0.135, pos.z);
      cup.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'ouija' };
        }
      });
    } else {
      cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.068, 0.085, 14),
        new THREE.MeshStandardMaterial({
          color: 0xdff5f0,
          transparent: true,
          opacity: 0.65,
          roughness: 0.12,
          metalness: 0.15,
        })
      );
      cup.position.set(pos.x, pos.y + 0.045, pos.z);
      cup.userData = { interactType: 'ouija' };
    }
    scene.add(cup);
    return cup;
  }

  private addCreepyThaiDoll(
    scene: THREE.Scene,
    x: number,
    y: number,
    z: number,
    dollModel: THREE.Group | null
  ): THREE.Group {
    // Pedestal stand
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.85, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x321d14, roughness: 0.88 })
    );
    stand.position.set(x, y + 0.425, z);
    scene.add(stand);

    // Thai Dancer Doll (ตุ๊กตานางรำอาถรรพ์ — turns toward player when they look away!)
    const doll = new THREE.Group();
    doll.position.set(x, y + 0.85, z);

    if (dollModel) {
      const m = dollModel.clone();
      // Sink 1.4 cm into pedestal to hide thin scan base margin cleanly
      m.position.y = -0.014;
      doll.add(m);
    } else {
      const dress = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: 0x9c2017, roughness: 0.78 })
      );
      dress.position.y = 0.21;
      const sabai = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xd4a442, metalness: 0.55, roughness: 0.4 })
      );
      sabai.position.y = 0.38;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xe6dac8, roughness: 0.7 })
      );
      head.position.y = 0.54;
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x100807 });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
      eyeL.position.set(-0.028, 0.55, 0.075);
      const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
      eyeR.position.set(0.028, 0.55, 0.075);
      const chada = new THREE.Mesh(
        new THREE.ConeGeometry(0.068, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9ad3c, metalness: 0.75, roughness: 0.28 })
      );
      chada.position.y = 0.71;
      doll.add(dress, sabai, head, eyeL, eyeR, chada);
    }

    scene.add(doll);
    return doll;
  }

  private addVintageRadio(
    scene: THREE.Scene,
    x: number,
    y: number,
    z: number,
    radioModel: THREE.Group | null
  ): { group: THREE.Group; light: THREE.PointLight } {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = -0.45;

    if (radioModel) {
      const m = radioModel.clone();
      // Rotate -90 deg around Y so the front grille & knobs face +Z (bloody handprint on side!)
      m.rotation.y = -Math.PI / 2;
      m.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'radio' };
        }
      });
      group.add(m);
    } else {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.2, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x3d2416, roughness: 0.82 })
      );
      body.position.y = 0.1;
      body.userData = { interactType: 'radio' };

      const grille = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.95 })
      );
      grille.position.set(-0.05, 0.1, 0.082);
      grille.userData = { interactType: 'radio' };

      const dial = new THREE.Mesh(
        new THREE.PlaneGeometry(0.09, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x2e4d3a })
      );
      dial.position.set(0.085, 0.12, 0.082);
      dial.userData = { interactType: 'radio' };
      group.add(body, grille, dial);
    }

    const light = new THREE.PointLight(0x4eff9c, 0, 2.8);
    light.position.set(0.06, 0.13, 0.22);
    group.add(light);

    scene.add(group);
    return { group, light };
  }

  private loadTiledTexture(path: string, rx: number, ry: number): THREE.Texture {
    const tex = this.texLoader.load(path);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public async loadNormalized(path: string, targetHeight: number): Promise<THREE.Group | null> {
    try {
      const gltf = await this.loader.loadAsync(path);
      const root = new THREE.Group();
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const h = Math.max(0.001, size.y);
      const scale = targetHeight / h;
      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale
      );
      root.add(model);
      return root;
    } catch (e) {
      console.warn(`Could not load model ${path}:`, e);
      return null;
    }
  }

  private addYantBanner(scene: THREE.Scene, x: number, y: number, z: number, rotY: number): void {
    const tex = this.texLoader.load('assets/textures/yant_cloth.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.92),
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.15,
        side: THREE.DoubleSide,
        roughness: 0.9,
      })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    scene.add(mesh);
  }

  private addOldPortrait(
    scene: THREE.Scene,
    x: number,
    y: number,
    z: number,
    rotY: number,
    imagePath: string
  ): void {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    // 3D dark teak antique frame
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x26170f, roughness: 0.82 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.045), frameMat);
    group.add(frame);

    // Vintage sepia photograph
    const tex = this.texLoader.load(imagePath);
    tex.colorSpace = THREE.SRGBColorSpace;
    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.86),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86 })
    );
    photo.position.z = 0.026;
    group.add(photo);

    scene.add(group);
  }

  private addThaiAltar(scene: THREE.Scene, x: number, z: number): void {
    const altarWoodTex = this.loadTiledTexture('assets/textures/wood_diff.jpg', 2, 1);
    const wood = new THREE.MeshStandardMaterial({
      map: altarWoodTex,
      color: 0x4b2416,
      roughness: 0.72,
    });
    const goldTrim = new THREE.MeshStandardMaterial({
      color: 0xb88934,
      metalness: 0.65,
      roughness: 0.38,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 0.9), wood);
    base.position.set(x, 0.58, z);
    scene.add(base);

    const trim1 = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.06, 0.95), goldTrim);
    trim1.position.set(x, 1.08, z);
    scene.add(trim1);

    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.62), wood);
    tier2.position.set(x, 1.32, z - 0.1);
    scene.add(tier2);

    const trim2 = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.05, 0.66), goldTrim);
    trim2.position.set(x, 1.51, z - 0.1);
    scene.add(trim2);
  }

  private addOldBed(
    scene: THREE.Scene,
    x: number,
    z: number,
    colliders: ColliderBox[],
    bedModel: THREE.Group | null
  ): void {
    if (bedModel) {
      const m = bedModel.clone();
      m.position.set(x, 0.08, z);
      m.scale.set(1.35, 1.08, 1.2); // Full size old wooden bed in Grandma's bedroom
      scene.add(m);
    } else {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.88 });
      const matMat = new THREE.MeshStandardMaterial({ color: 0x877b68, roughness: 0.95 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.38, 2.4), frameMat);
      frame.position.set(x, 0.28, z);
      scene.add(frame);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.2, 2.2), matMat);
      mattress.position.set(x, 0.54, z);
      scene.add(mattress);
    }
    colliders.push({ minX: x - 1.0, maxX: x + 1.0, minZ: z - 1.3, maxZ: z + 1.3 });
  }

  private addStorageCrates(
    scene: THREE.Scene,
    x: number,
    z: number,
    colliders: ColliderBox[],
    poltergeistProps: THREE.Object3D[],
    chestModel: THREE.Group | null
  ): void {
    if (chestModel) {
      const c1 = chestModel.clone();
      c1.position.set(x, 0.08, z);
      c1.rotation.y = -0.35;
      scene.add(c1);
      colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.5, maxZ: z + 0.5 });

      const c2 = chestModel.clone();
      c2.scale.setScalar(0.78);
      c2.position.set(x - 0.95, 0.08, z - 0.35);
      c2.rotation.y = 0.55;
      scene.add(c2);
      poltergeistProps.push(c2);
    } else {
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x4b3524, roughness: 0.9 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), crateMat);
      c1.position.set(x, 0.55, z);
      scene.add(c1);
      colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6 });

      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), crateMat);
      c2.position.set(x - 0.1, 1.38, z + 0.05);
      c2.rotation.y = 0.35;
      scene.add(c2);
      poltergeistProps.push(c2);
    }
  }
}
