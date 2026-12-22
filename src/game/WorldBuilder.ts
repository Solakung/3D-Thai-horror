import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ColliderBox, DoorObject, MapId, NpcFriend, RoomId } from './types';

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
  tamnakGroup: THREE.Group;
  tamnakOrigin: THREE.Vector3;
  tamnakColliders: ColliderBox[];
  tamnakShopPos: THREE.Vector3;
  tamnakBoardPos: THREE.Vector3;
  tamnakBestiaryPos: THREE.Vector3;
  tamnakDepartPos: THREE.Vector3;
  tamnakMonkPos: THREE.Vector3;
  tamnakFriends: NpcFriend[];
  tracesGroup: THREE.Group;
  addHandprintTrace: (pos: THREE.Vector3, rotY: number, bloody?: boolean) => void;
  clearTraces: () => void;
  friendModelTemplates: (THREE.Group | null)[];
  templeGroup: THREE.Group;
  crematoriumLight: THREE.PointLight;
  tamnakLights: THREE.PointLight[];
  setZoneLighting: (inHub: boolean) => void;
  setActiveMap: (mapId: MapId) => void;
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

    // Deep suffocating Thai midnight horror atmosphere & creeping fog
    scene.background = new THREE.Color(0x05070b);
    scene.fog = new THREE.FogExp2(0x06090e, 0.046);

    // Dim cold moonlight so outdoor yard is readable while indoor rooms stay pitch-dark & terrifying!
    const hemi = new THREE.HemisphereLight(0x283b54, 0x0e0a07, 0.26);
    scene.add(hemi);

    const moon = new THREE.DirectionalLight(0x6e90b8, 0.48);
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
    onProgress?.('กำลังสร้างเรือนไม้ร้าง 2 ชั้น และจัดวางของขลัง...');
    const woodTex = this.loadTiledTexture('assets/textures/wood_diff.jpg', 3, 2);
    const floorWoodTex = this.loadTiledTexture('assets/textures/wood_diff.jpg', 6, 5);
    const groundTex = this.loadTiledTexture('assets/textures/forest_ground_diff.jpg', 18, 18);
    const gravelTex = this.loadTiledTexture('assets/textures/gravel_diff.jpg', 3, 6);

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.95,
      metalness: 0.02,
      color: 0x5c6152,
    });
    const gravelMat = new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.92,
      color: 0x6b655c,
    });
    const wallWoodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.88,
      metalness: 0.05,
      color: 0x4c3628,
    });
    const darkBeamMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.92,
      color: 0x241710,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorWoodTex,
      roughness: 0.82,
      metalness: 0.04,
      color: 0x573e2c,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x1b120e,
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

    // Perimeter fence colliders (keep player within haunted grounds on Floor 1)
    const addBoundary = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      colliders.push({ minX, maxX, minZ, maxZ, floor: 1 });
    };
    addBoundary(-18, 18, 18.5, 20);
    addBoundary(-18, 18, -16, -14.8);
    addBoundary(-17.5, -16.5, -16, 20);
    addBoundary(16.5, 17.5, -16, 20);

    // Helper for adding floor-aware walls with automatic collision boxes
    const wallH = 3.5;
    const FLOOR2_Y = 3.68;
    const addWall = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      thickness = 0.24,
      height = wallH,
      mat: THREE.Material = wallWoodMat,
      floor: 1 | 2 = 1
    ) => {
      const baseY = floor === 2 ? FLOOR2_Y : 0.08;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, height, thickness), mat);
      mesh.position.set(cx, baseY + height / 2, cz);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      const isHoriz = Math.abs(dx) >= Math.abs(dz);
      if (isHoriz) {
        colliders.push({
          minX: Math.min(x1, x2) - 0.1,
          maxX: Math.max(x1, x2) + 0.1,
          minZ: cz - thickness / 2 - 0.15,
          maxZ: cz + thickness / 2 + 0.15,
          floor,
        });
      } else {
        colliders.push({
          minX: cx - thickness / 2 - 0.15,
          maxX: cx + thickness / 2 + 0.15,
          minZ: Math.min(z1, z2) - 0.1,
          maxZ: Math.max(z1, z2) + 0.1,
          floor,
        });
      }
    };

    // Shared materials for authentic Antique Thai Paneled Teak Doors (ประตูไม้สักลูกฟักโบราณ)
    const doorWoodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x3f271a,
      roughness: 0.84,
    });
    const doorPanelMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x2b1a11,
      roughness: 0.9,
    });
    const doorBrassMat = new THREE.MeshStandardMaterial({
      color: 0xc2984b,
      metalness: 0.72,
      roughness: 0.34,
    });
    const doorIronMat = new THREE.MeshStandardMaterial({
      color: 0x1b1a1c,
      metalness: 0.65,
      roughness: 0.55,
    });

    // Helper for authentic Thai paneled swinging wooden doors with jamb frames, louvers & double-sided handles
    const addDoor = (
      id: string,
      label: string,
      hingeX: number,
      hingeZ: number,
      axis: 'x' | 'z',
      width = 1.55,
      openDir = 1,
      floor: 1 | 2 = 1
    ) => {
      const baseY = floor === 2 ? FLOOR2_Y : 0.08;
      const pivot = new THREE.Group();
      pivot.position.set(hingeX, baseY, hingeZ);
      const doorHeight = 2.48;

      // Main teak door slab
      const doorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, doorHeight, 0.09),
        doorWoodMat
      );
      doorMesh.position.set(width / 2, doorHeight / 2, 0);
      doorMesh.castShadow = true;
      doorMesh.receiveShadow = true;
      doorMesh.userData = { interactType: 'door', doorId: id };

      // Authentic carved recessed panels (ลูกฟักประตูไม้โบราณ) on BOTH faces
      const panelW = width * 0.34;
      for (const side of [-1, 1]) {
        for (const px of [-width * 0.22, width * 0.22]) {
          // Upper & lower recessed wooden panels
          const topPanel = new THREE.Mesh(
            new THREE.BoxGeometry(panelW, 0.82, 0.024),
            doorPanelMat
          );
          topPanel.position.set(px, 0.52, side * 0.048);
          topPanel.userData = { interactType: 'door', doorId: id };
          doorMesh.add(topPanel);

          const botPanel = new THREE.Mesh(
            new THREE.BoxGeometry(panelW, 0.78, 0.024),
            doorPanelMat
          );
          botPanel.position.set(px, -0.54, side * 0.048);
          botPanel.userData = { interactType: 'door', doorId: id };
          doorMesh.add(botPanel);
        }
        // Horizontal center lock rail & antique brass doorknob + backplate on BOTH sides!
        const rail = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.14, 0.022), darkBeamMat);
        rail.position.set(0, -0.02, side * 0.048);
        rail.userData = { interactType: 'door', doorId: id };
        doorMesh.add(rail);

        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.015), doorIronMat);
        plate.position.set(width / 2 - 0.16, -0.08, side * 0.052);
        doorMesh.add(plate);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 6), doorBrassMat);
        stem.rotation.x = Math.PI / 2;
        stem.position.set(width / 2 - 0.16, -0.08, side * 0.072);
        doorMesh.add(stem);

        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), doorBrassMat);
        knob.position.set(width / 2 - 0.16, -0.08, side * 0.105);
        doorMesh.add(knob);
      }

      // Iron strap hinges near pivot edge
      for (const hy of [-0.82, 0.82]) {
        const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.115), doorIronMat);
        hinge.position.set(-width / 2 + 0.09, hy, 0);
        doorMesh.add(hinge);
      }

      // Fixed 3D Wooden Door Frame (วงกบประตู ซ้าย-ขวา-บน + ช่องลมไม้ฉลุโบราณเหนือประตู!)
      const frameGroup = new THREE.Group();
      frameGroup.position.set(hingeX, baseY, hingeZ);
      frameGroup.rotation.y = axis === 'x' ? 0 : Math.PI / 2;

      const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, doorHeight + 0.12, 0.28), darkBeamMat);
      leftJamb.position.set(-0.04, doorHeight / 2 + 0.04, 0);
      const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, doorHeight + 0.12, 0.28), darkBeamMat);
      rightJamb.position.set(width + 0.04, doorHeight / 2 + 0.04, 0);
      const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.14, 0.3), darkBeamMat);
      headerBeam.position.set(width / 2, doorHeight + 0.07, 0);

      // Traditional Thai wooden transom ventilation slats above door!
      const transomH = wallH - doorHeight - 0.14;
      const topFill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.14, 0.26), darkBeamMat);
      topFill.position.set(width / 2, wallH - 0.07, 0);
      frameGroup.add(leftJamb, rightJamb, headerBeam, topFill);
      const slatCount = 7;
      for (let s = 1; s <= slatCount; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, Math.max(0.2, transomH), 0.08), darkBeamMat);
        slat.position.set((width / (slatCount + 1)) * s, doorHeight + 0.14 + transomH / 2, 0);
        frameGroup.add(slat);
      }
      scene.add(frameGroup);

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
              floor,
            }
          : {
              id: `door-${id}`,
              minX: hingeX - 0.16,
              maxX: hingeX + 0.16,
              minZ: hingeZ - width,
              maxZ: hingeZ,
              floor,
            };
      colliders.push(collider);

      doors.push({
        id,
        label,
        floor,
        pivot,
        mesh: doorMesh,
        isOpen: false,
        lockedForHunt: false,
        closedAngle,
        openAngle: closedAngle + Math.PI * 0.52 * openDir,
        currentAngle: closedAngle,
        collider,
      });
    };

    // --- FLOOR 1 FLOORING & PORCH ---
    const houseFloor = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.16, 13.6), floorMat);
    houseFloor.position.set(0, 0, -3.2);
    houseFloor.receiveShadow = true;
    scene.add(houseFloor);

    const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 3.0), floorMat);
    porchFloor.position.set(0, 0, 4.9);
    porchFloor.receiveShadow = true;
    scene.add(porchFloor);

    const backVeranda = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.16, 3.6), floorMat);
    backVeranda.position.set(0, 0, -11.6);
    backVeranda.receiveShadow = true;
    scene.add(backVeranda);

    // --- FLOOR 2 SLAB (Split cleanly into 4 sections leaving Stairwell Opening at X: 2.25..4.05, Z: -1.90..1.55!) ---
    const addFloor2Slab = (x1: number, x2: number, z1: number, z2: number) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, 0.18, z2 - z1), floorMat);
      slab.position.set((x1 + x2) / 2, FLOOR2_Y - 0.09, (z1 + z2) / 2);
      slab.receiveShadow = true;
      slab.castShadow = true;
      scene.add(slab);
    };
    addFloor2Slab(-10.2, 2.25, -13.4, 3.5); // West & center main deck + back balcony
    addFloor2Slab(4.05, 10.2, -13.4, 3.5);  // East wing + back balcony
    addFloor2Slab(2.25, 4.05, -13.4, -1.9); // Spacious 1.18m north landing behind top of stairs!
    addFloor2Slab(2.25, 4.05, 1.55, 3.5);   // South edge in front of stairwell

    // --- GRAND CREAKING WOODEN STAIRCASE (X: 2.35..3.95, Z: 1.30 -> -1.90, Y: 0.08 -> 3.68) ---
    const stairSteps = 14;
    const stairStartZ = 1.3;
    const stairRun = 3.2;
    for (let s = 0; s < stairSteps; s++) {
      const t = (s + 0.5) / stairSteps;
      const stepY = 0.08 + t * (FLOOR2_Y - 0.08);
      const stepZ = stairStartZ - t * stairRun;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 0.30), floorMat);
      tread.position.set(3.15, stepY - 0.05, stepZ);
      tread.receiveShadow = true;
      tread.castShadow = true;
      scene.add(tread);
    }
    // Diagonal wooden stair stringers & handrail posts along both sides of stairs
    const stairRunLen = Math.hypot(stairRun, FLOOR2_Y - 0.08);
    const stairPitch = Math.atan2(FLOOR2_Y - 0.08, stairRun);
    const stairMidZ = stairStartZ - stairRun / 2;
    for (const sx of [2.32, 3.98]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, stairRunLen), darkBeamMat);
      stringer.position.set(sx, (0.08 + FLOOR2_Y) / 2 - 0.08, stairMidZ);
      stringer.rotation.x = stairPitch;
      scene.add(stringer);

      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, stairRunLen), darkBeamMat);
      handrail.position.set(sx, (0.08 + FLOOR2_Y) / 2 + 0.88, stairMidZ);
      handrail.rotation.x = stairPitch;
      scene.add(handrail);

      for (let p = 0; p <= 4; p++) {
        const pt = p / 4;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.08), darkBeamMat);
        post.position.set(sx, 0.08 + pt * (FLOOR2_Y - 0.08) + 0.48, stairStartZ - pt * stairRun);
        scene.add(post);
      }
    }
    // Floor 1 stair side rail & under-stair blocker (prevents clipping sideways through stairs)
    colliders.push({ minX: 2.24, maxX: 2.42, minZ: -1.95, maxZ: 1.25, floor: 1 });
    colliders.push({ minX: 2.28, maxX: 4.02, minZ: -2.05, maxZ: -1.78, floor: 1 });
    // Floor 2 stairwell guardrails (keeps player from walking off into the stairwell hole!)
    addWall(2.22, -1.9, 2.22, 1.56, 0.12, 1.05, darkBeamMat, 2);
    addWall(2.22, 1.56, 4.06, 1.56, 0.12, 1.05, darkBeamMat, 2);
    addWall(4.06, -1.9, 4.06, 1.56, 0.12, 1.05, darkBeamMat, 2);

    // --- FLOOR 2 CEILING + TOWERING 2-STORY THAI GABLE ROOF (ทรงไทยจั่วสูง 2 ชั้น!) ---
    const upperCeilY = FLOOR2_Y + wallH;
    const upperCeiling = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.2, 17.2), darkBeamMat);
    upperCeiling.position.set(0, upperCeilY + 0.08, -4.6);
    scene.add(upperCeiling);

    // Fallback procedural 2nd-story gable roof (automatically hidden once real Wat Hongsaram twin-gable terracotta roof GLB loads!)
    const proceduralRoofGroup = new THREE.Group();
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.26, 20.0), roofMat);
    leftSlope.position.set(-5.6, upperCeilY + 2.3, -3.2);
    leftSlope.rotation.z = 0.39;
    proceduralRoofGroup.add(leftSlope);

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.26, 20.0), roofMat);
    rightSlope.position.set(5.6, upperCeilY + 2.3, -3.2);
    rightSlope.rotation.z = -0.39;
    proceduralRoofGroup.add(rightSlope);

    // Front & Back triangular Thai wooden gables (หน้าจั่วไม้สัก)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-10.2, 0);
    gableShape.lineTo(10.2, 0);
    gableShape.lineTo(0, 4.25);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false });
    const frontGable = new THREE.Mesh(gableGeo, darkBeamMat);
    frontGable.position.set(0, upperCeilY, 3.28);
    const backGable = new THREE.Mesh(gableGeo, darkBeamMat);
    backGable.position.set(0, upperCeilY, -13.3);
    proceduralRoofGroup.add(frontGable, backGable);
    scene.add(proceduralRoofGroup);

    // Porch roof & wooden pillars (Floor 1 front porch)
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.18, 3.6), roofMat);
    porchRoof.position.set(0, wallH + 0.15, 4.9);
    porchRoof.rotation.x = 0.12;
    scene.add(porchRoof);

    for (const px of [-5.8, -2.2, 2.2, 5.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 0.24), darkBeamMat);
      pillar.position.set(px, wallH / 2 + 0.08, 6.2);
      scene.add(pillar);
    }

    // Back veranda railings + full 2-story rear pillars
    for (const px of [-9.8, -5, 0, 5, 9.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH * 2 + 0.15, 0.22), darkBeamMat);
      pillar.position.set(px, wallH + 0.15, -13.2);
      scene.add(pillar);
    }
    addWall(-10, -13.2, 10, -13.2, 0.16, 1.05, darkBeamMat, 1);
    addWall(-10, -13.2, -10, -9.8, 0.16, 1.05, darkBeamMat, 1);
    addWall(10, -13.2, 10, -9.8, 0.16, 1.05, darkBeamMat, 1);

    // Floor 2 back balcony railings
    addWall(-10, -13.2, 10, -13.2, 0.16, 1.1, darkBeamMat, 2);
    addWall(-10, -13.2, -10, -9.8, 0.16, 1.1, darkBeamMat, 2);
    addWall(10, -13.2, 10, -9.8, 0.16, 1.1, darkBeamMat, 2);

    // --- FLOOR 1 OUTER WALLS ---
    addWall(-10, 3.4, -0.8, 3.4, 0.24, wallH, wallWoodMat, 1);
    addWall(0.8, 3.4, 10, 3.4, 0.24, wallH, wallWoodMat, 1);
    addDoor('front', 'ประตูหน้าเรือนไม้', -0.78, 3.4, 'x', 1.56, -1, 1);

    addWall(-10, -9.8, -10, 3.4, 0.24, wallH, wallWoodMat, 1);
    addWall(10, -9.8, 10, 3.4, 0.24, wallH, wallWoodMat, 1);
    addWall(-10, -9.8, -0.8, -9.8, 0.24, wallH, wallWoodMat, 1);
    addWall(0.8, -9.8, 10, -9.8, 0.24, wallH, wallWoodMat, 1);
    addDoor('veranda', 'ประตูออกชานหลังบ้าน', -0.78, -9.8, 'x', 1.56, 1, 1);

    // --- FLOOR 1 INTERIOR PARTITION WALLS & DOORS ---
    // Hall <-> Kitchen (X = -4.2, door at Z = -0.8 .. 0.8)
    addWall(-4.2, -3.2, -4.2, -0.8, 0.24, wallH, wallWoodMat, 1);
    addWall(-4.2, 0.8, -4.2, 3.4, 0.24, wallH, wallWoodMat, 1);
    addDoor('kitchen', 'ประตูห้องครัวโบราณ', -4.2, 0.78, 'z', 1.56, 1, 1);

    // Hall <-> Storage (X = 4.2, door shifted cleanly to Z = 1.45 .. 3.00 so staircase has full clearance!)
    addWall(4.2, -3.2, 4.2, 1.45, 0.24, wallH, wallWoodMat, 1);
    addWall(4.2, 3.0, 4.2, 3.4, 0.24, wallH, wallWoodMat, 1);
    addDoor('storage', 'ประตูห้องเก็บของเก่า', 4.2, 3.0, 'z', 1.55, -1, 1);

    // North dividing wall (Z = -3.2): Shrine door at X: -3.2..-1.65; Bedroom door at X: 0.45..2.00 (clear of stairs!)
    addWall(-10, -3.2, -3.2, -3.2, 0.24, wallH, wallWoodMat, 1);
    addWall(-1.65, -3.2, 0.45, -3.2, 0.24, wallH, wallWoodMat, 1);
    addWall(2.0, -3.2, 10, -3.2, 0.24, wallH, wallWoodMat, 1);
    addDoor('shrine', 'ประตูห้องพระเก่า', -3.2, -3.2, 'x', 1.55, -1, 1);
    addDoor('bedroom', 'ประตูห้องนอนยาย', 0.45, -3.2, 'x', 1.55, -1, 1);

    // Shrine <-> Bedroom divider (X = -0.2, Z = -9.8 .. -3.2)
    addWall(-0.2, -9.8, -0.2, -3.2, 0.24, wallH, wallWoodMat, 1);

    // --- FLOOR 2 OUTER WALLS, WINDOWS & 4 HAUNTED UPPER ROOMS ---
    addWall(-10, 3.4, 10, 3.4, 0.24, wallH, wallWoodMat, 2);   // Front facade Wall (Floor 2)
    addWall(-10, -9.8, -10, 3.4, 0.24, wallH, wallWoodMat, 2); // West Wall (Floor 2)
    addWall(10, -9.8, 10, 3.4, 0.24, wallH, wallWoodMat, 2);   // East Wall (Floor 2)
    // Back Wall (Floor 2) with doorway out to 2nd-story Balcony
    addWall(-10, -9.8, -0.8, -9.8, 0.24, wallH, wallWoodMat, 2);
    addWall(0.8, -9.8, 10, -9.8, 0.24, wallH, wallWoodMat, 2);
    addDoor('upper_balcony', 'ประตูออกระเบียงชั้น 2', -0.78, -9.8, 'x', 1.56, 1, 2);

    // Floor 2 North Divider (Z = -3.2) -> Upper Master Bedroom (W) & Forbidden Attic (E)
    addWall(-10, -3.2, -3.2, -3.2, 0.24, wallH, wallWoodMat, 2);
    addWall(-1.65, -3.2, 0.45, -3.2, 0.24, wallH, wallWoodMat, 2);
    addWall(2.0, -3.2, 10, -3.2, 0.24, wallH, wallWoodMat, 2);
    addDoor('upper_master', 'ประตูห้องนอนเจ้าเรือน (ชั้น 2)', -3.2, -3.2, 'x', 1.55, -1, 2);
    addDoor('upper_attic', 'ประตูห้องเก็บของต้องห้าม (ชั้น 2)', 0.45, -3.2, 'x', 1.55, -1, 2);
    addWall(-0.2, -9.8, -0.2, -3.2, 0.24, wallH, wallWoodMat, 2);

    // Eerie dark front shuttered windows on Floor 2 facade (gives towering Thai haunted house silhouette!)
    for (const wx of [-6.4, 0, 6.4]) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 0.3), darkBeamMat);
      winFrame.position.set(wx, FLOOR2_Y + 1.65, 3.42);
      const winPane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 1.3),
        new THREE.MeshBasicMaterial({ color: 0x090b10 })
      );
      winPane.position.set(wx, FLOOR2_Y + 1.65, 3.58);
      scene.add(winFrame, winPane);
    }

    // --- THAI ATMOSPHERIC DECOR (Floor 1 + Floor 2 Yant Cloths, Portraits, Altar, Dim Bulbs) ---
    this.addYantBanner(scene, 0, 2.95, 3.55, 0); // Above front entrance
    this.addYantBanner(scene, -5.2, 2.3, -9.62, 0); // Floor 1 shrine room
    this.addYantBanner(scene, 0, FLOOR2_Y + 2.3, 3.22, Math.PI); // Floor 2 hall front wall
    this.addOldPortrait(scene, -4.02, 2.0, -1.6, Math.PI / 2, 'assets/textures/portrait_grandma.jpg');
    this.addOldPortrait(scene, 4.02, 2.0, -1.6, -Math.PI / 2, 'assets/textures/portrait_patriarch.jpg');
    this.addOldPortrait(scene, 7.6, 2.15, -9.62, 0, 'assets/textures/portrait_grandma.jpg');
    this.addOldPortrait(scene, -5.0, FLOOR2_Y + 2.05, -9.62, 0, 'assets/textures/portrait_patriarch.jpg'); // Floor 2 master bedroom!
    this.addOldPortrait(scene, 5.2, FLOOR2_Y + 2.05, -9.62, 0, 'assets/textures/portrait_grandma.jpg'); // Floor 2 attic!
    this.addThaiAltar(scene, -6.5, -8.5);

    // Very dim dying interior tungsten bulbs (so lantern is essential & darkness feels terrifying!)
    const lampSpecs: [number, number, number, number][] = [
      [0, 3.1, 4.7, 0xffaa55], // Porch lamp
      [0, 3.1, 0.2, 0xd88e42], // Floor 1 Main hall
      [-6.5, 2.6, -7.5, 0xff6b35], // Floor 1 Shrine candle glow
      [5.5, 3.0, -6.5, 0xc99156], // Floor 1 Bedroom dim bulb
      [-0.8, FLOOR2_Y + 3.05, 0.2, 0xc77d38], // Floor 2 Upper Hall dim bulb
      [-5.1, FLOOR2_Y + 3.05, -6.5, 0xba6e34], // Floor 2 Master Bedroom dim bulb
    ];
    for (const [lx, ly, lz, color] of lampSpecs) {
      const pl = new THREE.PointLight(color, 0.34, 8.2, 1.85);
      pl.position.set(lx, ly, lz);
      scene.add(pl);
      houseLights.push(pl);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 8),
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
      thaiMonkModel,
      phoKhruModel,
      ruesiHeadModel,
      pedestalTrayModel,
      thaiGarlandModel,
      flowerDecorModel,
      holyBowlPropModel,
      mirrorPropModel,
      powderPropModel,
      thaiTwinRoofModel,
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
      this.loadNormalized('assets/models/thai_monk.glb', 1.72),
      this.loadNormalized('assets/models/pho_khru.glb', 1.74),
      this.loadNormalized('assets/models/ruesi_head.glb', 0.56),
      this.loadNormalized('assets/models/pedestal_tray.glb', 0.26),
      this.loadNormalized('assets/models/thai_garland.glb', 0.075),
      this.loadNormalized('assets/models/flower_decor.glb', 0.55),
      this.loadNormalized('assets/models/holy_bowl.glb', 0.2),
      this.loadNormalized('assets/models/hand_mirror.glb', 0.3),
      this.loadNormalized('assets/models/powder_sack.glb', 0.24),
      this.loader
        .loadAsync('assets/models/thai_twin_roof.glb')
        .then((gltf) => gltf.scene)
        .catch(() => null),
    ]);

    // 0. Authentic Wat Hongsaram Twin-Gable Thai Terracotta Roof crowning the 2-Story Haunted Mansion!
    if (thaiTwinRoofModel) {
      thaiTwinRoofModel.position.set(0, upperCeilY - 0.36, -4.95);
      thaiTwinRoofModel.scale.set(1.22, 0.86, 1.16);
      thaiTwinRoofModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.castShadow = false;
          c.receiveShadow = false;
        }
      });
      scene.add(thaiTwinRoofModel);
      proceduralRoofGroup.visible = false;
    }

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
      buddhaWoodModel.rotation.y = 0; // Face +Z toward Shrine Room doorway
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

    // 7. Antique Wooden Wardrobes (Floor 1 + Floor 2 hiding spots for escaping Hunts!)
    const wardrobeSpecs: {
      id: string;
      label: string;
      roomId: RoomId;
      floor: 1 | 2;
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
        floor: 1,
        x: 0.45,
        z: -6.4,
        rotY: -Math.PI / 2,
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
        floor: 1,
        x: 7.4,
        z: 2.74,
        rotY: 0,
        hidePos: new THREE.Vector3(7.4, 1.55, 2.62),
        exitPos: new THREE.Vector3(7.4, 1.65, 1.66),
        hideYaw: 0,
        halfX: 0.66,
        halfZ: 0.48,
      },
      {
        id: 'wardrobe_upper_master',
        label: 'ตู้เสื้อผ้าโบราณ (ห้องนอนเจ้าเรือน ชั้น 2)',
        roomId: 'upper_master',
        floor: 2,
        x: -9.35,
        z: -6.2,
        rotY: -Math.PI / 2,
        hidePos: new THREE.Vector3(-9.2, FLOOR2_Y + 1.48, -6.2),
        exitPos: new THREE.Vector3(-8.2, FLOOR2_Y + 1.57, -6.2),
        hideYaw: -Math.PI / 2,
        halfX: 0.48,
        halfZ: 0.66,
      },
      {
        id: 'wardrobe_upper_attic',
        label: 'ตู้เสื้อผ้าโบราณ (ห้องเก็บของต้องห้าม ชั้น 2)',
        roomId: 'upper_attic',
        floor: 2,
        x: 9.35,
        z: -6.0,
        rotY: Math.PI / 2,
        hidePos: new THREE.Vector3(9.2, FLOOR2_Y + 1.48, -6.0),
        exitPos: new THREE.Vector3(8.2, FLOOR2_Y + 1.57, -6.0),
        hideYaw: Math.PI / 2,
        halfX: 0.48,
        halfZ: 0.66,
      },
    ];

    for (const ws of wardrobeSpecs) {
      const baseY = ws.floor === 2 ? FLOOR2_Y : 0.08;
      let mesh: THREE.Object3D;
      if (wardrobeModel) {
        mesh = wardrobeModel.clone();
        mesh.position.set(ws.x, baseY, ws.z);
        mesh.rotation.y = ws.rotY;
      } else {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 2.2, 0.85),
          new THREE.MeshStandardMaterial({ color: 0x3a2315, roughness: 0.85 })
        );
        mesh.position.set(ws.x, baseY + 1.1, ws.z);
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
        floor: ws.floor,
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

    // 8. Floor 1 + Floor 2 Haunted Antique Furniture
    this.addOldBed(scene, 7.6, -7.8, colliders, oldBedModel);
    this.addStorageCrates(scene, 8.2, -1.8, colliders, poltergeistProps, antiqueChestModel);

    if (oldBedModel) {
      const upperBed = oldBedModel.clone();
      upperBed.position.set(-5.2, FLOOR2_Y, -7.8);
      upperBed.rotation.y = Math.PI;
      scene.add(upperBed);
      colliders.push({ minX: -6.4, maxX: -4.0, minZ: -9.1, maxZ: -6.5, floor: 2 });
    }
    if (woodenTableModel) {
      const upperTable = woodenTableModel.clone();
      upperTable.position.set(-5.5, FLOOR2_Y, 0.6);
      scene.add(upperTable);
      colliders.push({ minX: -6.4, maxX: -4.6, minZ: -0.1, maxZ: 1.3, floor: 2 });
    }
    if (antiqueChestModel) {
      for (const [cx, cz, ry] of [
        [3.6, -8.2, 0.2],
        [6.4, -8.0, -0.45],
        [7.2, 1.4, 0.8],
      ]) {
        const ch = antiqueChestModel.clone();
        ch.position.set(cx, FLOOR2_Y, cz);
        ch.rotation.y = ry;
        scene.add(ch);
        poltergeistProps.push(ch);
      }
    }
    if (rockingModel) {
      const upperRock = rockingModel.clone();
      upperRock.position.set(-2.4, FLOOR2_Y, -5.2);
      upperRock.rotation.y = 0.7;
      scene.add(upperRock);
      poltergeistProps.push(upperRock);
    }
    if (thaiDollModel) {
      const atticDoll = thaiDollModel.clone();
      atticDoll.position.set(5.4, FLOOR2_Y, -7.4);
      atticDoll.rotation.y = -0.35;
      scene.add(atticDoll);
      poltergeistProps.push(atticDoll);
    }

    // 9. Atmospheric Weather: Outdoor Rain Drizzle, Banana-Grove Fireflies & Periodic Cold Lightning!
    const lightningLight = new THREE.DirectionalLight(0xdbeaff, 0);
    lightningLight.position.set(16, 26, 12);
    scene.add(lightningLight);

    const rainCount = 300;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      let rx = (Math.random() - 0.5) * 40;
      let rz = (Math.random() - 0.5) * 38;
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
      opacity: 0.42,
      depthWrite: false,
    });
    const rainParticles = new THREE.Points(rainGeo, rainMat);
    scene.add(rainParticles);

    const fireflyCount = 34;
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
      opacity: 0.75,
      depthWrite: false,
    });
    const fireflyParticles = new THREE.Points(ffGeo, ffMat);
    scene.add(fireflyParticles);

    // 10. Luang Phi (หลวงพี่) Real 3D Monk Guide NPC for Story Tutorial Mode (hidden during normal nights)
    const { monkGuide, monkLight, monkBeacon } = this.buildMonkGuideNPC(
      scene,
      lanternModel,
      thaiMonkModel
    );

    // Bonus garland offering at the outdoor Spirit House
    if (thaiGarlandModel) {
      const spGarland = thaiGarlandModel.clone();
      spGarland.position.set(spiritHousePos.x + 0.32, 1.38, spiritHousePos.z + 0.56);
      spGarland.rotation.y = 0.6;
      scene.add(spGarland);
    }

    // 11. Walkable 3D Tamnak Pho Khru (ตำหนักพ่อครู — Safe-House & Co-op Gathering Hub!)
    const tamnak = this.buildTamnakHub(scene, wallWoodMat, darkBeamMat, floorMat, {
      phoKhruModel,
      ruesiHeadModel,
      pedestalTrayModel,
      thaiGarlandModel,
      flowerDecorModel,
      buddhaWoodModel,
      incenseBowlModel,
      candleModel,
      lanternModel,
      woodenTableModel,
      paintedChairModel,
      antiqueChestModel,
      vintageRadioModel,
      ghostJarModel,
      holyBowlPropModel,
      mirrorPropModel,
      powderPropModel,
      thaiMonkModel,
      deliaModel,
      theoModel,
      noraModel,
    });

    // Environmental ghost traces group (dark/bloody smudged handprints on walls & doors!)
    const tracesGroup = new THREE.Group();
    scene.add(tracesGroup);

    const makeHandprintTex = (bloody: boolean): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, 128, 128);
      const col = bloody ? 'rgba(128, 18, 14, 0.78)' : 'rgba(20, 16, 18, 0.72)';
      const smudge = bloody ? 'rgba(92, 12, 10, 0.35)' : 'rgba(18, 14, 16, 0.32)';
      ctx.fillStyle = smudge;
      ctx.beginPath();
      ctx.ellipse(64, 78, 30, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      // Palm
      ctx.beginPath();
      ctx.ellipse(64, 80, 22, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      // 5 elongated eerie fingers
      const fingers: [number, number, number, number, number][] = [
        [37, 68, 7, 17, -0.55],
        [48, 42, 6, 22, -0.18],
        [63, 35, 6, 25, 0.0],
        [78, 40, 6, 23, 0.16],
        [90, 52, 5, 18, 0.34],
      ];
      for (const [fx, fy, rx, ry, rot] of fingers) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const darkHandTex = makeHandprintTex(false);
    const bloodHandTex = makeHandprintTex(true);

    const addHandprintTrace = (pos: THREE.Vector3, rotY: number, bloody = false): void => {
      if (tracesGroup.children.length >= 14) {
        tracesGroup.remove(tracesGroup.children[0]);
      }
      const mat = new THREE.MeshStandardMaterial({
        map: bloody ? bloodHandTex : darkHandTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.45,
        emissive: bloody ? 0x2a0504 : 0x050809,
        emissiveIntensity: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.34), mat);
      mesh.position.copy(pos);
      mesh.rotation.y = rotY;
      mesh.rotation.z = (Math.random() - 0.5) * 0.45;
      tracesGroup.add(mesh);
    };

    const clearTraces = (): void => {
      while (tracesGroup.children.length > 0) {
        tracesGroup.remove(tracesGroup.children[0]);
      }
    };

    // Map #2: Abandoned Thai Temple Pavilion & Old Crematorium (ศาลาวัดร้าง & เมรุเก่า)
    const templeGroup = new THREE.Group();
    templeGroup.visible = false;
    scene.add(templeGroup);

    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x5c1813, roughness: 0.72, metalness: 0.12 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xc89933, roughness: 0.38, metalness: 0.72 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4c4a46, roughness: 0.94, metalness: 0.04 });
    const darkBrickMat = new THREE.MeshStandardMaterial({ color: 0x352824, roughness: 0.92 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a191a, roughness: 0.65, metalness: 0.65 });

    // 1. ซุ้มประตูวัดร้าง (Ancient Thai Temple Archway over front entrance path z = 9.0)
    for (const sx of [-2.35, 2.35]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.58, 3.8, 0.58), stoneMat);
      col.position.set(sx, 1.9, 9.0);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.45, 0.84), stoneMat);
      base.position.set(sx, 0.22, 9.0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.76), goldMat);
      cap.position.set(sx, 3.85, 9.0);
      templeGroup.add(col, base, cap);

      // Hanging red temple lantern on archway pillar
      const lan = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: 0xaa1f16, emissive: 0x8f1a10, emissiveIntensity: 0.85 })
      );
      lan.position.set(sx * 0.78, 3.18, 9.0);
      templeGroup.add(lan);
    }
    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.52, 0.64), crimsonMat);
    archBeam.position.set(0, 3.95, 9.0);
    const archRoof1 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.35, 4), crimsonMat);
    archRoof1.position.set(0, 4.85, 9.0);
    archRoof1.rotation.y = Math.PI / 4;
    archRoof1.scale.set(1.15, 1.0, 0.42);
    const archSpire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.05, 6), goldMat);
    archSpire.position.set(0, 5.85, 9.0);
    templeGroup.add(archBeam, archRoof1, archSpire);

    const archLight = new THREE.PointLight(0xff7d3a, 3.6, 12, 1.3);
    archLight.position.set(0, 3.4, 9.2);
    templeGroup.add(archLight);

    // ใบเสมา (Ancient stone temple boundary markers flanking courtyard)
    for (const [bx, bz] of [[-4.8, 9.2], [4.8, 9.2], [-6.8, 6.6], [6.8, 6.6]]) {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.45, 0.36), stoneMat);
      ped.position.set(bx, 0.22, bz);
      const slab = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 4), stoneMat);
      slab.position.set(bx, 0.92, bz);
      slab.scale.set(1.0, 1.0, 0.32);
      slab.rotation.y = Math.PI / 4;
      templeGroup.add(ped, slab);
    }

    // 2. ศาลาสวดอภิธรรม (Central Funeral Pavilion crimson pillars, red runner, marigold drapes)
    for (const [px, pz] of [[-3.85, 2.8], [3.85, 2.8], [-3.85, -2.6], [3.85, -2.6]]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.35, 10), crimsonMat);
      pillar.position.set(px, 1.75, pz);
      const ringTop = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.22, 10), goldMat);
      ringTop.position.set(px, 3.3, pz);
      const ringBot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.26, 10), goldMat);
      ringBot.position.set(px, 0.2, pz);
      templeGroup.add(pillar, ringTop, ringBot);
    }
    const templeRunner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 6.0),
      new THREE.MeshStandardMaterial({ color: 0x5c1412, roughness: 0.92 })
    );
    templeRunner.rotation.x = -Math.PI / 2;
    templeRunner.position.set(0, 0.092, 0.2);
    templeGroup.add(templeRunner);

    for (const [fx, fz] of [[-1.95, 2.85], [1.95, 2.85], [0, -2.65]]) {
      const drape = this.createMarigoldDrape(2.2);
      drape.position.set(fx, 3.25, fz);
      templeGroup.add(drape);
    }

    // 3. ห้องเก็บโลง & เครื่องสังฆทาน (West wing — 3 weathered Thai teak funeral coffins!)
    const addThaiCoffin = (cx: number, cy: number, cz: number, rotY: number) => {
      const cf = new THREE.Group();
      cf.position.set(cx, cy, cz);
      cf.rotation.y = rotY;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 2.08), darkBeamMat);
      body.position.y = 0.28;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 2.18), crimsonMat);
      lid.position.y = 0.62;
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 2.2), goldMat);
      goldTrim.position.y = 0.56;
      const stand1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, 0.18), darkBeamMat);
      stand1.position.set(0, -0.18, -0.7);
      const stand2 = stand1.clone();
      stand2.position.z = 0.7;
      cf.add(body, lid, goldTrim, stand1, stand2);
      templeGroup.add(cf);
    };
    addThaiCoffin(-8.4, 0.44, 0.8, 0.05);
    addThaiCoffin(-8.35, 0.44, -1.7, -0.08);
    addThaiCoffin(-6.6, 0.08, -2.35, Math.PI / 2 + 0.06);
    if (candleModel) {
      for (const [cx, cz] of [[-7.6, 1.55], [-7.6, -0.25]]) {
        const c = candleModel.clone();
        c.position.set(cx, 0.08, cz);
        templeGroup.add(c);
      }
    }

    // 4. โบสถ์เก่าพระประธาน (Northwest wing — grand golden throne backdrop behind Buddha altar!)
    const throneBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.75, 0.18), crimsonMat);
    throneBack.position.set(-6.5, 1.45, -9.45);
    const throneTrim = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.16, 0.24), goldMat);
    throneTrim.position.set(-6.5, 2.86, -9.42);
    templeGroup.add(throneBack, throneTrim);
    if (pedestalTrayModel) {
      for (const tx of [-7.55, -5.45]) {
        const tr = pedestalTrayModel.clone();
        tr.position.set(tx, 1.11, -8.35);
        templeGroup.add(tr);
        if (thaiGarlandModel) {
          const g = thaiGarlandModel.clone();
          g.position.set(tx, 1.32, -8.35);
          templeGroup.add(g);
        }
      }
    }

    // 5. ลานเมรุเผาศพเก่า (Northeast wing — towering Thai Crematorium Furnace & Chimney!)
    const cremBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.25, 2.1), darkBrickMat);
    cremBase.position.set(7.4, 1.2, -7.8);
    const cremTrim = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.18, 2.24), goldMat);
    cremTrim.position.set(7.4, 2.38, -7.8);
    const cremChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 5.2, 8), darkBrickMat);
    cremChimney.position.set(7.4, 4.6, -8.1);
    const ovenFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.25, 0.18), ironMat);
    ovenFrame.position.set(7.4, 0.92, -6.72);
    const ovenEmber = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.92),
      new THREE.MeshBasicMaterial({ color: 0xc93514 })
    );
    ovenEmber.position.set(7.4, 0.9, -6.61);
    // Ceremonial ash urns beside crematorium
    for (const ux of [5.85, 8.85]) {
      const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.56, 10), goldMat);
      urn.position.set(ux, 0.36, -6.85);
      const urnCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 10), goldMat);
      urnCap.position.set(ux, 0.81, -6.85);
      templeGroup.add(urn, urnCap);
    }
    const crematoriumLight = new THREE.PointLight(0xff4c1e, 3.2, 8.5, 1.35);
    crematoriumLight.position.set(7.4, 1.15, -6.2);
    templeGroup.add(cremBase, cremTrim, cremChimney, ovenFrame, ovenEmber, crematoriumLight);

    // 6. ป่าช้า & เจดีย์เก็บอัฐิหลังเมรุ (North graveyard — 6 ancient bell-shaped Thai Chedi stupas!)
    for (const [jx, jz, sc] of [
      [-7.5, -11.9, 1.0],
      [-4.2, -12.3, 0.88],
      [-1.1, -12.0, 1.08],
      [2.2, -12.4, 0.92],
      [5.4, -11.9, 1.05],
      [8.2, -12.2, 0.85],
    ]) {
      const chedi = new THREE.Group();
      chedi.position.set(jx, 0.08, jz);
      chedi.scale.setScalar(sc);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.95), stoneMat);
      b1.position.y = 0.21;
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.65, 10), stoneMat);
      b2.position.y = 0.74;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 8), stoneMat);
      spire.position.y = 1.62;
      chedi.add(b1, b2, spire);
      templeGroup.add(chedi);
    }

    // 7. Full Historic Wat Hongsaram Monk's Residence (streamed asynchronously so boot stays instant!)
    const houseLandmarkGroup = new THREE.Group();
    scene.add(houseLandmarkGroup);
    this.loader.load(
      'assets/models/thai_monk_residence.glb',
      (gltf) => {
        const baseRes = gltf.scene;
        baseRes.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            c.castShadow = false;
            c.receiveShadow = false;
          }
        });

        // Map #2: Towering Abandoned Wat Hongsaram Monk's Residence (กุฏิร้างวัดหงษาราม) beside the temple courtyard!
        const templeKuti = baseRes.clone();
        templeKuti.position.set(-22.8, 0, 4.5);
        templeKuti.rotation.y = Math.PI * 0.36;
        templeKuti.scale.setScalar(0.92);
        templeGroup.add(templeKuti);

        // Map #1: Eerie Neighboring Abandoned Thai Stilt House (เรือนร้างท้ายสวน) lurking in the banana grove mist!
        const neighborHouse = baseRes.clone();
        neighborHouse.position.set(24.5, 0, -3.5);
        neighborHouse.rotation.y = -Math.PI * 0.42;
        neighborHouse.scale.setScalar(0.88);
        houseLandmarkGroup.add(neighborHouse);
      },
      undefined,
      () => {
        // Optional landmark fallback if network fails
      }
    );

    const houseDoorLabels: Record<string, string> = {};
    for (const d of doors) {
      houseDoorLabels[d.id] = d.label;
    }
    const templeDoorLabels: Record<string, string> = {
      front: 'ประตูศาลาสวดอภิธรรม',
      kitchen: 'ประตูห้องเก็บโลง',
      storage: 'ประตูกุฏิร้าง',
      shrine: 'ประตูโบสถ์เก่า',
      bedroom: 'ประตูลานเมรุ',
      veranda: 'ประตูสู่ป่าช้าหลังเมรุ',
      upper_master: 'ประตูกุฏิเจ้าอาวาส (ชั้น 2)',
      upper_attic: 'ประตูห้องเก็บอัฐิ (ชั้น 2)',
      upper_balcony: 'ประตูระเบียงหอระฆัง (ชั้น 2)',
    };

    const setActiveMap = (mapId: MapId): void => {
      const isTemple = mapId === 'temple';
      templeGroup.visible = isTemple;
      houseLandmarkGroup.visible = !isTemple;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(isTemple ? 0x09060d : 0x06090e);
      }
      for (const d of doors) {
        d.label = isTemple ? templeDoorLabels[d.id] ?? houseDoorLabels[d.id] : houseDoorLabels[d.id];
      }
    };

    const houseZoneLights: THREE.PointLight[] = [
      ...houseLights,
      spiritLamp,
      campLamp,
      ghostJarLight,
      archLight,
      crematoriumLight,
    ];
    if (altarUnderLight) houseZoneLights.push(altarUnderLight);

    const setZoneLighting = (inHub: boolean): void => {
      for (const l of tamnak.tamnakLights) {
        l.visible = inHub;
      }
      for (const l of houseZoneLights) {
        l.visible = !inHub;
      }
      hemi.intensity = inHub ? 0.55 : 0.26;
      moon.intensity = inHub ? 0.2 : 0.48;
    };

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
      tracesGroup,
      addHandprintTrace,
      clearTraces,
      friendModelTemplates: [deliaModel, theoModel, noraModel],
      templeGroup,
      crematoriumLight,
      setZoneLighting,
      setActiveMap,
      ...tamnak,
    };
  }

  private buildTamnakHub(
    scene: THREE.Scene,
    wallWoodMat: THREE.Material,
    darkBeamMat: THREE.Material,
    floorMat: THREE.Material,
    models: {
      phoKhruModel: THREE.Group | null;
      ruesiHeadModel: THREE.Group | null;
      pedestalTrayModel: THREE.Group | null;
      thaiGarlandModel: THREE.Group | null;
      flowerDecorModel: THREE.Group | null;
      buddhaWoodModel: THREE.Group | null;
      incenseBowlModel: THREE.Group | null;
      candleModel: THREE.Group | null;
      lanternModel: THREE.Group | null;
      woodenTableModel: THREE.Group | null;
      paintedChairModel: THREE.Group | null;
      antiqueChestModel: THREE.Group | null;
      vintageRadioModel: THREE.Group | null;
      ghostJarModel: THREE.Group | null;
      holyBowlPropModel: THREE.Group | null;
      mirrorPropModel: THREE.Group | null;
      powderPropModel: THREE.Group | null;
      thaiMonkModel: THREE.Group | null;
      deliaModel: THREE.Group | null;
      theoModel: THREE.Group | null;
      noraModel: THREE.Group | null;
    }
  ): {
    tamnakGroup: THREE.Group;
    tamnakOrigin: THREE.Vector3;
    tamnakColliders: ColliderBox[];
    tamnakShopPos: THREE.Vector3;
    tamnakBoardPos: THREE.Vector3;
    tamnakBestiaryPos: THREE.Vector3;
    tamnakDepartPos: THREE.Vector3;
    tamnakMonkPos: THREE.Vector3;
    tamnakFriends: NpcFriend[];
    tamnakLights: THREE.PointLight[];
  } {
    const ox = 60;
    const oz = 0;
    const tamnakOrigin = new THREE.Vector3(ox, 0, oz);
    const tamnakGroup = new THREE.Group();
    tamnakGroup.position.set(ox, 0, oz);
    tamnakGroup.visible = false;

    const tamnakColliders: ColliderBox[] = [
      // Outer teak room walls (10m wide x 9m deep: local X -5..5, Z -4.5..4.5)
      { minX: ox - 5.4, maxX: ox + 5.4, minZ: oz - 4.8, maxZ: oz - 4.25 }, // North
      { minX: ox - 5.4, maxX: ox + 5.4, minZ: oz + 4.25, maxZ: oz + 4.8 }, // South
      { minX: ox - 5.4, maxX: ox - 4.75, minZ: oz - 4.8, maxZ: oz + 4.8 }, // West
      { minX: ox + 4.75, maxX: ox + 5.4, minZ: oz - 4.8, maxZ: oz + 4.8 }, // East
      // Altar & central offering table colliders
      { minX: ox - 2.4, maxX: ox + 2.4, minZ: oz - 4.4, maxZ: oz - 2.35 },
      { minX: ox - 1.05, maxX: ox + 1.05, minZ: oz - 1.75, maxZ: oz - 0.55 },
      // East bestiary study table
      { minX: ox + 3.2, maxX: ox + 4.8, minZ: oz - 1.35, maxZ: oz + 0.75 },
    ];

    // Floor, Ceiling, & Dark Teak Walls
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.16, 9.2), floorMat);
    floor.position.y = 0;
    tamnakGroup.add(floor);

    const ceil = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.16, 9.2), darkBeamMat);
    ceil.position.y = 3.65;
    tamnakGroup.add(ceil);

    // Traditional crimson & gold Thai ritual carpet runner down the center
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 6.8),
      new THREE.MeshStandardMaterial({ color: 0x5c1410, roughness: 0.92 })
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.088, 0.5);
    tamnakGroup.add(carpet);

    const carpetTrim = new THREE.Mesh(
      new THREE.PlaneGeometry(2.44, 6.94),
      new THREE.MeshStandardMaterial({ color: 0xc29336, roughness: 0.65, metalness: 0.35 })
    );
    carpetTrim.rotation.x = -Math.PI / 2;
    carpetTrim.position.set(0, 0.084, 0.5);
    tamnakGroup.add(carpetTrim);

    const mkWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallWoodMat);
      m.position.set(x, y, z);
      tamnakGroup.add(m);
    };
    mkWall(10.2, 3.6, 0.22, 0, 1.85, -4.5);
    mkWall(10.2, 3.6, 0.22, 0, 1.85, 4.5);
    mkWall(0.22, 3.6, 9.2, -5.0, 1.85, 0);
    mkWall(0.22, 3.6, 9.2, 5.0, 1.85, 0);

    // Teak corner & ceiling beams
    for (const bx of [-4.8, 0, 4.8]) {
      for (const bz of [-4.3, 4.3]) {
        if (bx === 0) continue;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.6, 0.26), darkBeamMat);
        pillar.position.set(bx, 1.85, bz);
        tamnakGroup.add(pillar);
      }
    }
    for (const bz of [-2.4, 0.2, 2.8]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.2, 0.22), darkBeamMat);
      beam.position.set(0, 3.45, bz);
      tamnakGroup.add(beam);
    }

    // Warm, cozy candlelit Tamnak lighting (culled automatically when leaving Tamnak!)
    const mainWarm = new THREE.PointLight(0xffbd6b, 5.2, 18, 1.2);
    mainWarm.position.set(0, 3.1, 0.4);
    tamnakGroup.add(mainWarm);

    const altarGlow = new THREE.PointLight(0xff9a3c, 5.8, 11, 1.2);
    altarGlow.position.set(0, 2.15, -2.85);
    tamnakGroup.add(altarGlow);

    const boardLamp = new THREE.PointLight(0xffd28a, 3.4, 8, 1.25);
    boardLamp.position.set(-3.9, 2.45, 0.2);
    tamnakGroup.add(boardLamp);

    const eastLamp = new THREE.PointLight(0xffc478, 3.2, 8, 1.25);
    eastLamp.position.set(3.5, 2.35, -0.3);
    tamnakGroup.add(eastLamp);

    const doorLamp = new THREE.PointLight(0xffbe6b, 3.2, 8, 1.25);
    doorLamp.position.set(0, 2.65, 3.6);
    tamnakGroup.add(doorLamp);
    const tamnakLights = [mainWarm, altarGlow, boardLamp, eastLamp, doorLamp];

    // Smooth lush 3D Thai Marigold & Jasmine Garlands (พวงมาลัยดอกดาวเรืองร้อยอุบะห้อยคาน)
    for (const [fx, fz] of [
      [-2.35, -2.35],
      [0, -2.35],
      [2.35, -2.35],
      [0, 2.8],
    ]) {
      const drape = this.createMarigoldDrape(2.25);
      drape.position.set(fx, 3.38, fz);
      tamnakGroup.add(drape);
    }

    // --- STATION 1 (NORTH): หิ้งเศียรพระฤาษี & พ่อครู & โต๊ะขันครูเช่าบูชาของขลัง ---
    const altarBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 1.15), darkBeamMat);
    altarBase.position.set(0, 0.55, -3.72);
    const altarTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.52, 0.72), darkBeamMat);
    altarTop.position.set(0, 1.28, -3.9);
    tamnakGroup.add(altarBase, altarTop);

    // Framed Sacred Red Yant Cloth banner behind the Ruesi altar
    const yantTex = this.texLoader.load('assets/textures/yant_cloth.png');
    yantTex.colorSpace = THREE.SRGBColorSpace;
    const yantWall = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 1.65),
      new THREE.MeshStandardMaterial({
        map: yantTex,
        transparent: true,
        alphaTest: 0.15,
        emissive: 0x380c06,
        roughness: 0.85,
      })
    );
    yantWall.position.set(0, 2.45, -4.36);
    tamnakGroup.add(yantWall);

    // Real 3D เศียรพระฤาษี (Ruesi Head / Pho Kae Mask) on top center of the master altar!
    if (models.ruesiHeadModel) {
      const ruesi = models.ruesiHeadModel.clone();
      ruesi.position.set(0, 1.54, -3.88);
      ruesi.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_shop' };
      });
      tamnakGroup.add(ruesi);
    }

    // Wooden Buddha & Sealed Ghost Jar flanking the Ruesi altar
    if (models.buddhaWoodModel) {
      const bClone = models.buddhaWoodModel.clone();
      bClone.position.set(-1.12, 1.03, -3.82);
      bClone.rotation.y = 0;
      bClone.scale.multiplyScalar(0.82);
      tamnakGroup.add(bClone);
    }
    if (models.ghostJarModel) {
      const jarClone = models.ghostJarModel.clone();
      jarClone.position.set(1.18, 1.03, -3.78);
      jarClone.scale.multiplyScalar(0.8);
      tamnakGroup.add(jarClone);
    }

    // Gleaming Gold Pedestal Trays (พานทองขันครู) + Thai Garlands + Incense & Candles on altar
    if (models.pedestalTrayModel) {
      for (const tx of [-0.52, 0.52]) {
        const tr = models.pedestalTrayModel.clone();
        tr.position.set(tx, 1.03, -3.42);
        tamnakGroup.add(tr);
      }
    }
    if (models.thaiGarlandModel) {
      for (const [gx, gz, rot] of [
        [-0.52, -3.42, 0.3],
        [0.52, -3.42, -0.4],
      ]) {
        const g = models.thaiGarlandModel.clone();
        g.position.set(gx, 1.24, gz);
        g.rotation.y = rot;
        tamnakGroup.add(g);
      }
    }
    if (models.incenseBowlModel) {
      const ab = models.incenseBowlModel.clone();
      ab.position.set(0, 1.03, -3.38);
      tamnakGroup.add(ab);
    }
    if (models.candleModel) {
      for (const [cx, cy, cz] of [
        [-1.35, 1.03, -3.32],
        [1.35, 1.03, -3.32],
        [-0.78, 1.54, -3.75],
        [0.78, 1.54, -3.75],
      ]) {
        const cd = models.candleModel.clone();
        cd.position.set(cx, cy, cz);
        tamnakGroup.add(cd);
      }
    }

    // Real 3D พ่อครู (Pho Khru) standing beside the Ruesi Altar!
    if (models.phoKhruModel) {
      const phoKhru = models.phoKhruModel.clone();
      phoKhru.position.set(-1.95, 0.08, -2.55);
      phoKhru.rotation.y = 0.42;
      phoKhru.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_shop' };
      });
      tamnakGroup.add(phoKhru);
    }

    // Central Offering & Occult Shop Table (โต๊ะขันครู & เช่าบูชาของขลัง)
    if (models.woodenTableModel) {
      const shopTable = models.woodenTableModel.clone();
      shopTable.position.set(0, 0.08, -1.15);
      shopTable.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_shop' };
      });
      tamnakGroup.add(shopTable);
    }
    if (models.pedestalTrayModel) {
      const mainTray = models.pedestalTrayModel.clone();
      mainTray.position.set(0, 0.93, -1.15);
      mainTray.scale.multiplyScalar(1.22);
      mainTray.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_shop' };
      });
      tamnakGroup.add(mainTray);
    }
    if (models.thaiGarlandModel) {
      const tableGarland = models.thaiGarlandModel.clone();
      tableGarland.position.set(0, 1.19, -1.15);
      tableGarland.rotation.y = 0.5;
      tamnakGroup.add(tableGarland);
    }
    // Display real 3D occult tools for sale right on the offering table!
    if (models.lanternModel) {
      const tl = models.lanternModel.clone();
      tl.position.set(-0.62, 0.93, -1.25);
      tamnakGroup.add(tl);
    }
    if (models.holyBowlPropModel) {
      const tb = models.holyBowlPropModel.clone();
      tb.position.set(0.56, 0.93, -1.25);
      tamnakGroup.add(tb);
    }
    if (models.powderPropModel) {
      const tp = models.powderPropModel.clone();
      tp.position.set(0.45, 0.93, -0.92);
      tamnakGroup.add(tp);
    }
    if (models.mirrorPropModel) {
      const tm = models.mirrorPropModel.clone();
      tm.position.set(-0.46, 0.95, -0.92);
      tm.rotation.x = Math.PI / 2;
      tamnakGroup.add(tm);
    }

    // --- STATION 2 (WEST WALL): บอร์ดคดีอาถรรพ์พร้อมภาพถ่ายและแฟ้มสืบสวนครบชุด ---
    const boardGroup = new THREE.Group();
    boardGroup.position.set(-4.84, 1.75, 0.2);
    boardGroup.rotation.y = Math.PI / 2;
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.5, 0.08), darkBeamMat);
    const boardCork = new THREE.Mesh(
      new THREE.PlaneGeometry(2.26, 1.34),
      new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.95 })
    );
    boardCork.position.z = 0.045;

    const loadBoardTex = (path: string): THREE.Texture => {
      const t = this.texLoader.load(path);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    // Main haunted house photograph (top-left)
    const photoHouse = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.56),
      new THREE.MeshStandardMaterial({ map: loadBoardTex('assets/textures/lobby_cover.jpg'), roughness: 0.7 })
    );
    photoHouse.position.set(-0.56, 0.28, 0.052);
    photoHouse.rotation.z = 0.03;

    // Pinned old resident portraits & evidence sketch (bottom-left)
    const photoGrandma = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.44),
      new THREE.MeshStandardMaterial({ map: loadBoardTex('assets/textures/portrait_grandma.jpg'), roughness: 0.72 })
    );
    photoGrandma.position.set(-0.79, -0.32, 0.054);
    photoGrandma.rotation.z = -0.06;

    const photoPatriarch = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.44),
      new THREE.MeshStandardMaterial({ map: loadBoardTex('assets/textures/portrait_patriarch.jpg'), roughness: 0.72 })
    );
    photoPatriarch.position.set(-0.34, -0.34, 0.054);
    photoPatriarch.rotation.z = 0.05;

    // Illustrated evidence reference photo (center-top)
    const photoEvidence = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.34),
      new THREE.MeshStandardMaterial({ map: loadBoardTex('assets/textures/guide_evidence.jpg'), roughness: 0.72 })
    );
    photoEvidence.position.set(0.14, 0.37, 0.054);
    photoEvidence.rotation.z = -0.04;

    // Detailed handwritten Thai Case File parchment note (right side — replaces blank square!)
    const caseNoteCanvas = document.createElement('canvas');
    caseNoteCanvas.width = 512;
    caseNoteCanvas.height = 600;
    const cctx = caseNoteCanvas.getContext('2d')!;
    cctx.fillStyle = '#e4d3ae';
    cctx.fillRect(0, 0, 512, 600);
    // Aged paper border & subtle coffee stains
    const stain = cctx.createRadialGradient(420, 510, 10, 420, 510, 120);
    stain.addColorStop(0, 'rgba(115, 76, 38, 0.22)');
    stain.addColorStop(1, 'rgba(115, 76, 38, 0)');
    cctx.fillStyle = stain;
    cctx.fillRect(0, 0, 512, 600);
    cctx.strokeStyle = '#7c5c36';
    cctx.lineWidth = 6;
    cctx.strokeRect(16, 16, 480, 568);
    // Ruled notebook lines
    cctx.strokeStyle = 'rgba(110, 84, 52, 0.22)';
    cctx.lineWidth = 2;
    for (let ly = 110; ly < 560; ly += 36) {
      cctx.beginPath();
      cctx.moveTo(36, ly);
      cctx.lineTo(476, ly);
      cctx.stroke();
    }
    // Red case header & Thai investigation checklist
    cctx.fillStyle = '#8b1c12';
    cctx.font = 'bold 34px serif';
    cctx.fillText('แฟ้มคดี: เรือนไม้ร้าง', 42, 68);
    cctx.fillStyle = '#3b2416';
    cctx.font = 'bold 24px sans-serif';
    cctx.fillText('พิกัด: บ้านไม้ท้ายสวนกล้วย', 42, 104);
    cctx.font = '22px sans-serif';
    const noteLines = [
      '• ไหว้ศาลพระภูมิก่อนก้าวเข้าเรือน',
      '• วางธูป 3 ดอก / ขันน้ำมนต์ / แป้ง',
      '• สังเกตไฟตะเกียงเปลี่ยนสีเขียว',
      '• ส่องกระจกหรือก้มลอดหว่างขา',
      '• หมาหอน = รีบดับตะเกียงซ่อนตู้!',
    ];
    noteLines.forEach((line, idx) => {
      cctx.fillText(line, 42, 148 + idx * 36);
    });
    // Hand-drawn miniature floorplan box at bottom of note
    cctx.strokeStyle = '#4a2e1a';
    cctx.lineWidth = 3;
    cctx.strokeRect(52, 344, 408, 175);
    cctx.strokeRect(52, 344, 195, 86);
    cctx.strokeRect(247, 344, 213, 86);
    cctx.strokeRect(168, 430, 175, 89);
    cctx.fillStyle = '#4a2e1a';
    cctx.font = 'bold 20px sans-serif';
    cctx.fillText('ห้องพระ', 112, 394);
    cctx.fillText('ห้องนอนยาย', 298, 394);
    cctx.fillText('ครัว', 88, 480);
    cctx.fillText('โถงกลาง', 216, 480);
    cctx.fillText('เก็บของ', 366, 480);
    // Red danger stamp
    cctx.save();
    cctx.translate(345, 545);
    cctx.rotate(-0.14);
    cctx.strokeStyle = '#a81c14';
    cctx.lineWidth = 5;
    cctx.strokeRect(-110, -24, 220, 44);
    cctx.fillStyle = '#a81c14';
    cctx.font = 'bold 24px serif';
    cctx.fillText('อาถรรพ์ระดับสูง!', -95, 7);
    cctx.restore();

    const caseNoteTex = new THREE.CanvasTexture(caseNoteCanvas);
    caseNoteTex.colorSpace = THREE.SRGBColorSpace;
    const notePaper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.88),
      new THREE.MeshStandardMaterial({ map: caseNoteTex, roughness: 0.86 })
    );
    notePaper.position.set(0.64, -0.06, 0.053);
    notePaper.rotation.z = -0.025;

    // Red thumbtacks & investigation red string linking photos to the case note
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xc9241b, roughness: 0.35, metalness: 0.25 });
    const pinGeom = new THREE.SphereGeometry(0.022, 8, 8);
    const pinCoords: [number, number][] = [
      [-0.56, 0.54],
      [-0.79, -0.11],
      [-0.34, -0.13],
      [0.14, 0.52],
      [0.64, 0.36],
    ];
    for (const [px, py] of pinCoords) {
      const pin = new THREE.Mesh(pinGeom, pinMat);
      pin.position.set(px, py, 0.062);
      boardGroup.add(pin);
    }
    const yarnMat = new THREE.LineBasicMaterial({ color: 0xb81d13 });
    const yarnPts = [
      new THREE.Vector3(-0.79, -0.11, 0.058),
      new THREE.Vector3(-0.56, 0.54, 0.058),
      new THREE.Vector3(0.14, 0.52, 0.058),
      new THREE.Vector3(0.64, 0.36, 0.058),
      new THREE.Vector3(-0.34, -0.13, 0.058),
    ];
    boardGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(yarnPts), yarnMat));

    boardGroup.add(boardFrame, boardCork, photoHouse, photoGrandma, photoPatriarch, photoEvidence, notePaper);
    boardGroup.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_board' };
    });
    tamnakGroup.add(boardGroup);

    // --- STATION 3 (EAST WALL): โต๊ะตำราทำเนียบผี & วิทยุเก่า ---
    if (models.woodenTableModel) {
      const studyTable = models.woodenTableModel.clone();
      studyTable.position.set(4.0, 0.08, -0.3);
      studyTable.rotation.y = Math.PI / 2;
      studyTable.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_bestiary' };
      });
      tamnakGroup.add(studyTable);
    }
    const grimoire = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.07, 0.34),
      new THREE.MeshStandardMaterial({
        color: 0xdcc59b,
        emissive: 0x4d2e10,
        emissiveIntensity: 0.65,
        roughness: 0.7,
      })
    );
    grimoire.position.set(3.92, 0.96, -0.3);
    grimoire.rotation.y = -0.25;
    grimoire.userData = { interactType: 'tamnak_bestiary' };
    tamnakGroup.add(grimoire);

    if (models.vintageRadioModel) {
      const rClone = models.vintageRadioModel.clone();
      rClone.position.set(4.05, 0.93, 0.25);
      rClone.rotation.y = -Math.PI / 2 - 0.3;
      tamnakGroup.add(rClone);
    }
    if (models.antiqueChestModel) {
      const ch = models.antiqueChestModel.clone();
      ch.position.set(4.1, 0.08, -2.5);
      ch.rotation.y = -Math.PI / 2;
      tamnakGroup.add(ch);
    }
    if (models.candleModel) {
      const cs = models.candleModel.clone();
      cs.position.set(3.92, 0.93, -0.78);
      tamnakGroup.add(cs);
    }

    // --- STATION 4 (SOUTH WALL): ประตูไม้ออกเดินทางสู่เรือนร้าง & หลวงพี่ ---
    const exitDoorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 2.55, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x3e2212, roughness: 0.82 })
    );
    exitDoorMesh.position.set(0, 1.35, 4.34);
    exitDoorMesh.userData = { interactType: 'tamnak_depart' };
    tamnakGroup.add(exitDoorMesh);

    // Golden handle & protective red yant above exit doorway
    const doorYant = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.6),
      new THREE.MeshStandardMaterial({
        map: yantTex,
        transparent: true,
        alphaTest: 0.15,
        emissive: 0x380c06,
      })
    );
    doorYant.position.set(0, 2.98, 4.35);
    doorYant.rotation.y = Math.PI;
    tamnakGroup.add(doorYant);

    // Luang Phi (หลวงพี่) waiting inside Tamnak to offer ritual training!
    const tamnakMonkPos = new THREE.Vector3(ox + 2.05, 0.08, oz + 2.95);
    if (models.thaiMonkModel) {
      const hubMonk = models.thaiMonkModel.clone();
      hubMonk.position.set(2.05, 0.08, 2.95);
      hubMonk.rotation.y = -2.45;
      hubMonk.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.userData = { interactType: 'tamnak_tutorial' };
      });
      tamnakGroup.add(hubMonk);
    }

    // Teen Squad hanging out inside Tamnak Pho Khru (Co-op-ready hangout!)
    const tamnakFriends: NpcFriend[] = [];
    const hubFriendSpecs: [THREE.Object3D | null, string, string, string, number, number, number, string[]][] = [
      [
        models.deliaModel,
        'hub_delia',
        'น้ำฟ้า',
        'จัดย่ามของขลัง',
        -2.65,
        2.35,
        2.35,
        [
          'น้ำฟ้า: "พ่อครูให้เบี้ยแก้ติดตัวไว้ตั้งแต่แรกเลยนะ ไปดูโต๊ะขันครูกลางตำหนักสิ มีน้ำมนต์ปลอบขวัญกับตะกรุดด้วย!"',
          'น้ำฟ้า: "ถ้าอยากเปลี่ยนระดับความยากหรือสายความถนัด เดินไปดูที่บอร์ดคดีฝั่งซ้ายมือได้เลยนะ"',
        ],
      ],
      [
        models.theoModel,
        'hub_theo',
        'บาส',
        'เตรียมตัวออกล่า',
        -3.1,
        -1.9,
        0.95,
        [
          'บาส: "ตะกรุดโทนพ่อครูโคตรเจ๋ง! พกติดตัวไว้ถาวร ถ้าโดนผีจับตอน Hunt มันจะขาดรับเคราะห์แทน 1 ครั้งต่อคืนเลยนะเว้ย!"',
          'บาส: "พร้อมออกลุยเมื่อไหร่ก็เดินไปที่ประตูไม้ด้านหลังเลย!"',
        ],
      ],
      [
        models.noraModel,
        'hub_nora',
        'มายด์',
        'อ่านทำเนียบผี',
        2.65,
        -1.65,
        -1.05,
        [
          'มายด์: "ถ้าอยากทบทวนวิธีใช้ของขลังก่อนไปลุยจริง คุยกับหลวงพี่ตรงข้างประตูได้เลยนะ"',
          'มายด์: "แวะเปิดตำราบนโต๊ะฝั่งขวาดูได้นะ ว่าพวกเราปลดล็อกผีไปกี่ตนแล้ว"',
        ],
      ],
    ];

    for (const [m, id, name, role, fx, fz, rot, lines] of hubFriendSpecs) {
      if (!m) continue;
      const g = new THREE.Group();
      g.position.set(fx, 0.08, fz);
      g.rotation.y = rot;
      g.add(m.clone());
      g.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { interactType: 'tamnak_friend', friendId: id };
        }
      });
      tamnakGroup.add(g);
      tamnakFriends.push({ id, name, role, group: g, lines, lineIndex: 0 });
    }

    scene.add(tamnakGroup);

    return {
      tamnakGroup,
      tamnakOrigin,
      tamnakColliders,
      tamnakShopPos: new THREE.Vector3(ox, 0.9, oz - 1.15),
      tamnakBoardPos: new THREE.Vector3(ox - 4.4, 1.6, oz + 0.2),
      tamnakBestiaryPos: new THREE.Vector3(ox + 3.9, 0.9, oz - 0.3),
      tamnakDepartPos: new THREE.Vector3(ox, 1.4, oz + 4.15),
      tamnakMonkPos,
      tamnakFriends,
      tamnakLights,
    };
  }

  private createMarigoldDrape(spanWidth: number): THREE.Group {
    const group = new THREE.Group();
    const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf09c1e, roughness: 0.78 });
    const deepOrangeMat = new THREE.MeshStandardMaterial({ color: 0xd96b14, roughness: 0.8 });
    const jasmineMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e4, roughness: 0.72 });
    const redRoseMat = new THREE.MeshStandardMaterial({ color: 0xb01e1c, roughness: 0.75 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2a5c28, roughness: 0.85 });

    const beadGeo = new THREE.DodecahedronGeometry(0.058, 0);
    const smallGeo = new THREE.DodecahedronGeometry(0.042, 0);
    const steps = 16;

    // Graceful catenary garland swag (พวงดอกดาวเรือง + มะลิร้อยสลับโค้งสวย)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = (t - 0.5) * spanWidth;
      const sag = Math.sin(t * Math.PI) * 0.42;
      const isWhite = i % 4 === 0;
      const mat = isWhite ? jasmineMat : i % 2 === 0 ? marigoldMat : deepOrangeMat;
      const bead = new THREE.Mesh(isWhite ? smallGeo : beadGeo, mat);
      bead.position.set(x, -sag, 0);
      bead.rotation.set(i * 0.4, i * 0.7, 0);
      group.add(bead);
    }

    // Hanging Thai Uba tassels (อุบะพวงมาลัยดอกดาวเรือง-รัก-กุหลาบ) at ends and center!
    for (const tx of [-spanWidth * 0.48, 0, spanWidth * 0.48]) {
      const baseSag = tx === 0 ? 0.44 : 0.04;
      const tasselCount = tx === 0 ? 5 : 4;
      for (let k = 0; k < tasselCount; k++) {
        const mat =
          k === tasselCount - 1
            ? redRoseMat
            : k === 0
              ? leafMat
              : k % 2 === 1
                ? jasmineMat
                : marigoldMat;
        const b = new THREE.Mesh(k === tasselCount - 1 ? beadGeo : smallGeo, mat);
        b.position.set(tx, -(baseSag + k * 0.088), 0);
        group.add(b);
      }
    }

    return group;
  }

  private buildMonkGuideNPC(
    scene: THREE.Scene,
    lanternModel: THREE.Group | null,
    thaiMonkModel: THREE.Group | null
  ): { monkGuide: THREE.Group; monkLight: THREE.PointLight; monkBeacon: THREE.Mesh } {
    const monkGuide = new THREE.Group();
    monkGuide.visible = false;

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd1a243, metalness: 0.72, roughness: 0.3 });

    if (thaiMonkModel) {
      monkGuide.add(thaiMonkModel);
    } else {
      // Procedural fallback if GLB unavailable
      const robeMat = new THREE.MeshStandardMaterial({ color: 0x8e4814, roughness: 0.88 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936a, roughness: 0.72 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.31, 1.4, 14), robeMat);
      body.position.y = 0.7;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
      head.position.y = 1.62;
      monkGuide.add(body, head);
    }

    // Glowing brass oil lantern held beside Luang Ta's outstretched right hand
    const lanternHolder = new THREE.Group();
    lanternHolder.position.set(-0.26, 0.88, 0.28);
    if (lanternModel) {
      const lClone = lanternModel.clone();
      lClone.scale.multiplyScalar(0.8);
      lClone.position.y = -0.16;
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

    // Warm comforting golden candlelight illuminating Luang Ta in the dark house
    const monkLight = new THREE.PointLight(0xffb85c, 2.6, 8.5, 1.5);
    monkLight.position.set(-0.2, 1.38, 0.55);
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
