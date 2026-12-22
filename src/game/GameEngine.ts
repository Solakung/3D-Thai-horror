import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { GhostController, type GhostSyncSnapshot } from './GhostController';
import { NetworkManager, type CoopPlayerInfo } from './NetworkManager';
import {
  EVIDENCES,
  getEvidenceById,
  getGhostById,
  getMapById,
  getRoomAt,
  GHOSTS,
  HAUNTABLE_ROOMS,
  MAPS,
  setActiveMapRooms,
  TOOL_ORDER,
} from './ghostData';
import { OccultToolsManager } from './OccultTools';
import {
  DIFFICULTIES,
  getDifficultyConfig,
  getLoadoutConfig,
  LOADOUTS,
  ProfileManager,
  TAMNAK_CHARMS,
  TAMNAK_CONSUMABLES,
  type DifficultyId,
} from './ProfileManager';
import type {
  EvidenceId,
  GhostId,
  MapId,
  MultiplayerReadyGameState,
  RoomId,
  ToolId,
} from './types';
import { WorldBuilder, type WardrobeHidingSpot, type WorldHandles } from './WorldBuilder';

interface TutorialStepDef {
  dialogue: string;
  taskDesktop: string;
  taskTouch: string;
  monkPos: [number, number, number];
}

const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    dialogue:
      '“เจริญพรโยม... คืนนี้หลวงพี่พาโยมมาช่วยทำพิธีตรวจเรือนร้างหลังนี้ อย่าตกใจไปนะ ตั้งสติให้ดี ทำตามที่หลวงพี่บอกทุกอย่างแล้วจะไม่เป็นไร เริ่มจากเดินไปไหว้ขอขมาเจ้าที่ตรงศาลพระภูมิก่อนเข้าบ้าน”',
    taskDesktop: 'เดินไปหน้าศาลพระภูมิ (ซ้ายมือของลาน) แล้วกด [E] ไหว้ขอขมาเจ้าที่',
    taskTouch: 'เดินไปหน้าศาลพระภูมิ แล้วแตะปุ่ม "ไหว้ศาล"',
    monkPos: [-3.1, 0, 11.4],
  },
  {
    dialogue:
      '“ดีมากโยม เจ้าที่รับรู้แล้ว... เดินตามแสงตะเกียงหลวงพี่เข้ามาที่ห้องโถงกลางเถอะ ค่อยๆ เปิดประตูหน้าบ้านเข้ามา ทำตามหลวงพี่บอกไว้”',
    taskDesktop: 'เดินขึ้นชานหน้าบ้าน เปิดประตูหน้า [E] แล้วเดินเข้า "ห้องโถงกลาง"',
    taskTouch: 'เดินขึ้นชานหน้าบ้าน แตะ "เปิดประตู" แล้วเข้า "ห้องโถงกลาง"',
    monkPos: [-1.7, 0.08, 1.6],
  },
  {
    dialogue:
      '“จำคำหลวงพี่ไว้ให้มั่นนะโยม... หากได้ยินเสียงหมาหอนเมื่อไหร่ ดวงวิญญาณจะเริ่มอาละวาดออกล่า โยมต้องรีบดับตะเกียงทันที อย่าให้แสงไฟล่อมัน ลองฝึกดับตะเกียงดูสักครั้ง”',
    taskDesktop: 'เลือกตะเกียง [1] แล้วคลิกซ้าย หรือกด [F] เพื่อดับ/จุดตะเกียง',
    taskTouch: 'เลือกช่องตะเกียง แล้วแตะปุ่ม "ดับตะเกียง"',
    monkPos: [-2.0, 0.08, 0.4],
  },
  {
    dialogue:
      '“ดีแล้วโยม... หลวงพี่สัมผัสได้ถึงจิตอาฆาตแถวห้องโถงนี้ ลองนำธูป 3 ดอก [2] ปักลงพื้นแล้วคอยสังเกตควันธูปดูสิ ว่ามันลอยผิดธรรมชาติหรือไม่ หากวางผิดห้องก็กด [E] เก็บย้ายได้นะ”',
    taskDesktop: 'กด [2] เลือกธูป 3 ดอก แล้วคลิกซ้ายหรือกด [F] ปักลงพื้นห้องโถง',
    taskTouch: 'แตะช่อง "ธูป 3 ดอก" แล้วแตะปุ่ม "ปักธูป" กลางห้องโถง',
    monkPos: [-1.9, 0.08, -1.2],
  },
  {
    dialogue:
      '“เห็นควันธูปม้วนผิดธรรมดาไหมโยม? นั่นแหละลางสังเกตอย่างแรก... ทีนี้ค่อยๆ ยกกระจกโบราณส่องดู หรือลองก้มมองลอดหว่างขา [C] ตั้งสติไว้ ทำตามหลวงพี่บอกแล้วจะไม่เป็นไร”',
    taskDesktop: 'กดคลิกขวาค้างเพื่อส่องกระจก หรือกด [C] ก้มมองลอดหว่างขา ค้างไว้สักครู่',
    taskTouch: 'แตะปุ่ม "ส่องกระจก" หรือ "ลอดหว่างขา" กลางห้องโถง',
    monkPos: [1.9, 0.08, -1.1],
  },
  {
    dialogue:
      '“เห็นดวงไฟวิญญาณแล้วใช่ไหมโยม... ทีนี้ตามหลวงพี่มาดูตู้เสื้อผ้าเก่าในห้องเก็บของด้านขวา ลองเข้าไปซ่อนตัวดูสักครั้ง เผื่อคืนไหนผีออกล่าจริงจะได้รู้ทางหนีทีไล่”',
    taskDesktop: 'เดินเข้าห้องเก็บของด้านขวา แล้วกด [E] เข้าหลบในตู้เสื้อผ้าโบราณ',
    taskTouch: 'เดินเข้าห้องเก็บของ แล้วแตะ "หลบในตู้" หน้าตู้เสื้อผ้าโบราณ',
    monkPos: [4.8, 0.08, 0.85],
  },
  {
    dialogue:
      '“ทำตามหลวงพี่ได้ดีมากเลยโยม... ครบกระบวนพิธีตรวจเรือนแล้ว ลองเปิดสมุดบันทึกดูแผนผังบ้าน ติ๊กหลักฐานของ “ผีนางตานี” ทั้งควันธูปม้วน เงาผ่านกระจก และไฟตะเกียงเขียว แล้วส่งคำตอบเพื่อปิดพิธีเถอะ”',
    taskDesktop: 'กด [J] เปิดสมุดบันทึก ติ๊กหลักฐาน แล้วเลือก “ผีนางตานี” กดส่งคำตอบ',
    taskTouch: 'แตะปุ่ม "สมุด [J]" มุมขวาบน เลือก “ผีนางตานี” แล้วกดส่งคำตอบ',
    monkPos: [1.6, 0.08, 2.0],
  },
];

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();

  private audio = new AudioManager();
  private profileMgr = new ProfileManager();
  private worldBuilder = new WorldBuilder();
  private world!: WorldHandles;
  private tools: OccultToolsManager;
  private ghostCtrl: GhostController;

  // Player state (Local player #1, ready for up to 4 players in GameState)
  private playerPos = new THREE.Vector3(0, 1.65, 13.8);
  private playerFloorBase = 0;
  private yaw = 0;
  private pitch = 0;
  private sanity = 100;
  private playerRoom: RoomId = 'yard';
  private stepTimer = 0;
  private isSprinting = false;
  private stamina = 100;
  private staminaExhausted = false;
  private exhaustBreathCooldown = 0;

  // Thai Voice Provocation (Web Speech API: detects taunts, profanity & calling ghost name)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private speechRec: any = null;
  private speechRestartTimer: number | null = null;
  private lastVoiceProvokeAt = 0;

  // Bonus Objectives (3 random per night for extra merit coins)
  private bonusObjectives: { id: string; label: string; done: boolean }[] = [];
  private toolsPlacedInHaunted = 0;

  // Optional Exorcism Phase (after identifying ghost correctly, x2 reward!)
  private exorcismActive = false;
  private exorcismStep = 0;
  private exorcismDone = false;
  private exorcismCooldown = 0;

  // Dynamically injected upgrade HUD elements (no index.html/style.css edit needed!)
  private elStaminaWrap: HTMLDivElement | null = null;
  private elStaminaFill: HTMLDivElement | null = null;
  private elObjectivesBox: HTMLDivElement | null = null;
  private elExorcismBanner: HTMLDivElement | null = null;
  private elExorcismChoiceModal: HTMLDivElement | null = null;
  private elSoundEdges: Record<'top' | 'bottom' | 'left' | 'right', HTMLDivElement> | null = null;
  private soundEdgeTimers: Record<'top' | 'bottom' | 'left' | 'right', number> = {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  private mirrorHeldRight = false;
  private mirrorToggleTool = false;
  private mobileMirrorActive = false;
  private isBetweenLegs = false;
  private legsRoll = 0;
  private isFainting = false;
  private faintTimer = 0;
  private lowSanityWarned = false;
  private panicBreathCooldown = 0;
  private spiritPrayLeft = 2;
  private prayedBeforeEntering = false;
  private enteredHouseOnce = false;
  private blessingTimer = 0;
  private disrespectedShrine = false;
  private ouijaUses = 0;
  private ouijaBroken = false;
  private ouijaBusy = false;
  private ghostJarSealed = false;
  private buddhaPrayed = false;
  private altarCandlesSnuffed = false;
  private hidingWardrobe: WardrobeHidingSpot | null = null;
  private isJumpscaring = false;
  private jumpscareTimer = 0;
  private jumpscareFallPlayed = false;
  private lightningCooldown = 16 + Math.random() * 14;
  private lightningFlashTimer = 0;
  private thunderPendingTimer = 0;

  // Active Tamnak consumables & permanent charms for current night
  private elixirLeft = 0;
  private takrutActive = false;
  private hubModalOpen = false;

  // Luang Phi Story Tutorial Mode state
  private isTutorial = false;
  private tutorialStep = 0;
  private tutorialMirrorTimer = 0;
  private monkTargetPos = new THREE.Vector3(-3.1, 0, 11.4);

  // Mobile / Touch Input
  private isTouchDevice = false;
  private joyX = 0;
  private joyY = 0;
  private joystickTouchId: number | null = null;
  private lookTouchId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;

  // Input
  private keys = new Set<string>();
  private pointerLocked = false;
  private raycaster = new THREE.Raycaster();
  private screenCenter = new THREE.Vector2(0, 0);
  private currentInteractTarget: {
    type:
      | 'door'
      | 'friend'
      | 'submit_table'
      | 'spirit_house'
      | 'ouija'
      | 'radio'
      | 'ghost_jar'
      | 'wardrobe'
      | 'buddha_altar'
      | 'pickup_tool'
      | 'table_pickup'
      | 'exorcism_spot'
      | 'monk_guide'
      | 'tamnak_shop'
      | 'tamnak_board'
      | 'tamnak_bestiary'
      | 'tamnak_depart'
      | 'tamnak_tutorial'
      | 'tamnak_friend';
    id?: string;
    toolType?: 'incense' | 'holy_water' | 'yant';
    toolIndex?: number;
    prompt: string;
    shortLabel: string;
  } | null = null;

  // Serializable multiplayer-ready state
  private state: MultiplayerReadyGameState;
  private assetsReady = false;

  // DOM References
  private elMainMenu = document.getElementById('main-menu-screen')!;
  private elMenuNameInput = document.getElementById('menu-player-name') as HTMLInputElement;
  private elMenuStatCoins = document.getElementById('menu-stat-coins')!;
  private elMenuStatBestiary = document.getElementById('menu-stat-bestiary')!;
  private elMenuCoopDrawer = document.getElementById('menu-coop-drawer')!;
  private elMenuCoopCodeInput = document.getElementById('menu-coop-code-input') as HTMLInputElement;
  private elMenuCoopStatus = document.getElementById('menu-coop-status')!;
  private elBtnMenuSolo = document.getElementById('btn-menu-solo') as HTMLButtonElement;
  private elBtnMenuCoopToggle = document.getElementById('btn-menu-coop-toggle') as HTMLButtonElement;
  private elBtnMenuCoopHost = document.getElementById('btn-menu-coop-host') as HTMLButtonElement;
  private elBtnMenuCoopJoin = document.getElementById('btn-menu-coop-join') as HTMLButtonElement;
  private elBtnHubCopyInvite = document.getElementById('btn-hub-copy-invite') as HTMLButtonElement;
  private elTitle = document.getElementById('title-screen')!;
  private elHud = document.getElementById('hud')!;
  private elPause = document.getElementById('pause-overlay')!;
  private elJournal = document.getElementById('journal-overlay')!;
  private elOuija = document.getElementById('ouija-overlay')!;
  private elOuijaAnswer = document.getElementById('ouija-answer')!;
  private elOuijaCup = document.getElementById('ouija-ui-cup')!;
  private elOuijaSanityVal = document.getElementById('ouija-sanity-val')!;
  private elOuijaSanityFill = document.getElementById('ouija-sanity-fill')!;
  private elOuijaTrembleWarn = document.getElementById('ouija-tremble-warn')!;
  private elResult = document.getElementById('result-overlay')!;
  private elBestiary = document.getElementById('bestiary-overlay')!;
  private elBestiaryGrid = document.getElementById('bestiary-grid')!;
  private elSettings = document.getElementById('settings-overlay')!;
  private elGuideModal = document.getElementById('guide-modal')!;
  private elTamnakShop = document.getElementById('tamnak-shop-modal')!;
  private elShopCoinsPill = document.getElementById('shop-coins-pill')!;
  private elShopQuote = document.getElementById('shop-pho-khru-quote')!;
  private elShopConsumables = document.getElementById('tamnak-consumables-grid')!;
  private elShopCharms = document.getElementById('tamnak-charms-grid')!;
  private elTamnakHubBar = document.getElementById('tamnak-hub-bar')!;
  private elHubCoinsPill = document.getElementById('hub-coins-pill')!;
  private elBootLoader = document.getElementById('boot-loader')!;
  private elBootLoadingStatus = document.getElementById('boot-loading-status')!;
  private elHudHubCoins = document.getElementById('hud-hub-coins')!;
  private elBtnHudHubMenu = document.getElementById('btn-hud-hub-menu')!;
  private elEnterTamnakBtn = document.getElementById('btn-enter-tamnak') as HTMLButtonElement;
  private elUseElixirBtn = document.getElementById('btn-use-elixir') as HTMLButtonElement;
  private elElixirCount = document.getElementById('elixir-count')!;
  private elTakrutBadge = document.getElementById('hud-takrut-badge')!;
  private elOilBadge = document.getElementById('hud-oil-badge')!;
  private elHotbar = document.getElementById('hotbar')!;
  private elSanityBox = document.querySelector<HTMLElement>('.sanity-box')!;
  private elHudJournalBtn = document.getElementById('btn-hud-journal')!;
  private elHudControlsTip = document.querySelector<HTMLElement>('.hud-controls-tip')!;
  private elTutorialBanner = document.getElementById('tutorial-banner')!;
  private elTutorialStepPill = document.getElementById('tutorial-step-pill')!;
  private elTutorialDialogue = document.getElementById('tutorial-dialogue')!;
  private elTutorialTask = document.getElementById('tutorial-task')!;
  private elStartTutorialBtn = document.getElementById('btn-start-tutorial') as HTMLButtonElement;
  private elOptSensitivity = document.getElementById('opt-sensitivity') as HTMLInputElement;
  private elValSensitivity = document.getElementById('val-sensitivity')!;
  private elOptMasterVol = document.getElementById('opt-master-vol') as HTMLInputElement;
  private elValMasterVol = document.getElementById('val-master-vol')!;
  private elOptAmbienceVol = document.getElementById('opt-ambience-vol') as HTMLInputElement;
  private elValAmbienceVol = document.getElementById('val-ambience-vol')!;
  private elOptLowGraphics = document.getElementById('opt-low-graphics') as HTMLInputElement;
  private elMapPlayerDot = document.getElementById('map-player-dot')!;
  private elLobbyNameInput = document.getElementById('lobby-player-name') as HTMLInputElement;
  private elLobbyLocalSlotName = document.getElementById('lobby-local-slot-name')!;
  private elLobbyLoadoutList = document.getElementById('lobby-loadout-list')!;
  private elLobbyMapList = document.getElementById('lobby-map-list')!;
  private elLobbyDifficultyList = document.getElementById('lobby-difficulty-list')!;
  private elBtnMicToggle = document.getElementById('btn-mic-toggle') as HTMLButtonElement;
  private elLoading = document.getElementById('loading-status')!;
  private elRoomName = document.getElementById('room-name')!;
  private elRoomDot = document.getElementById('room-dot')!;
  private elObjective = document.getElementById('objective-hint')!;
  private elSanityVal = document.getElementById('sanity-value')!;
  private elSanityFill = document.getElementById('sanity-fill')!;
  private elClock = document.getElementById('clock-display')!;
  private elPrompt = document.getElementById('interact-prompt')!;
  private elToastFeed = document.getElementById('toast-feed')!;
  private toastQueue: { msg: string; spooky: boolean; urgent: boolean }[] = [];
  private toastDrainTimer: number | null = null;
  private lastToastMsg = '';
  private lastToastAt = 0;
  private elMirrorOverlay = document.getElementById('mirror-overlay')!;
  private elHuntOverlay = document.getElementById('hunt-overlay')!;
  private elColdOverlay = document.getElementById('cold-overlay')!;
  private elSpectatorBanner = document.getElementById('spectator-banner')!;
  private elPanicOverlay = document.getElementById('panic-overlay')!;
  private elDamageFlash = document.getElementById('damage-flash')!;
  private elJumpscareOverlay = document.getElementById('jumpscare-overlay')!;
  private elFaintOverlay = document.getElementById('faint-overlay')!;
  private elWardrobeOverlay = document.getElementById('wardrobe-overlay')!;
  private elCoopDisconnectedRow = document.getElementById('coop-disconnected-row')!;
  private elCoopConnectedRow = document.getElementById('coop-connected-row')!;
  private elCoopRoomBadge = document.getElementById('coop-room-badge')!;
  private elCoopStatusLine = document.getElementById('coop-status-line')!;
  private elCoopCodeInput = document.getElementById('coop-code-input') as HTMLInputElement;
  private elHudCoopPill = document.getElementById('hud-coop-pill')!;
  private elCoopChatBox = document.getElementById('coop-chat-box')!;
  private elCoopChatFeed = document.getElementById('coop-chat-feed')!;
  private elCoopChatForm = document.getElementById('coop-chat-form') as HTMLFormElement;
  private elCoopChatInput = document.getElementById('coop-chat-input') as HTMLInputElement;
  private elSquadSlots = document.getElementById('squad-slots')!;
  private elEvidenceList = document.getElementById('evidence-checklist')!;
  private elGhostCards = document.getElementById('ghost-cards-list')!;
  private elEventLog = document.getElementById('event-log-list')!;
  private elSelectedGhost = document.getElementById('selected-ghost-label')!;
  private elSubmitVerdict = document.getElementById('btn-submit-verdict') as HTMLButtonElement;
  private elStartBtn = document.getElementById('btn-start-game') as HTMLButtonElement;
  private elMobileControls = document.getElementById('mobile-controls')!;
  private elJoystickZone = document.getElementById('joystick-zone')!;
  private elJoystickKnob = document.getElementById('joystick-knob')!;
  private elBtnMobileUse = document.getElementById('btn-mobile-use') as HTMLButtonElement;
  private elBtnMobileInteract = document.getElementById('btn-mobile-interact') as HTMLButtonElement;
  private elBtnMobileMirror = document.getElementById('btn-mobile-mirror') as HTMLButtonElement;
  private elBtnMobileLegs = document.getElementById('btn-mobile-legs') as HTMLButtonElement;
  private elBtnHudPause = document.getElementById('btn-hud-pause') as HTMLButtonElement;

  // Co-op 4-Player Online State, 3D Voice Chat & Remote 3D Avatars
  private net!: NetworkManager;
  private micStream: MediaStream | null = null;
  private fallenBodiesGroup = new THREE.Group();
  private remoteAvatars = new Map<
    string,
    {
      group: THREE.Group;
      bodyRoot: THREE.Group;
      light: THREE.PointLight;
      targetPos: THREE.Vector3;
      targetYaw: number;
      slotIndex: number;
      spectator: boolean;
      walkPhase: number;
      stepTimer: number;
    }
  >();
  private netSyncAccum = 0;
  private ghostSyncAccum = 0;
  private latestRemoteGhost: GhostSyncSnapshot | null = null;
  private coldBreathNoticed = false;
  private isSpectator = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.isTouchDevice, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isTouchDevice ? 1.35 : 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      70,
      window.innerWidth / window.innerHeight,
      0.08,
      90
    );
    this.scene.add(this.camera);
    this.scene.add(this.fallenBodiesGroup);

    this.tools = new OccultToolsManager(this.scene, this.camera);
    this.ghostCtrl = new GhostController(this.scene);

    this.net = new NetworkManager({
      onStatusChange: (role, code, text) => this.handleCoopStatus(role, code, text),
      onRosterChange: (players, diff, mapId) => this.handleCoopRoster(players, diff, mapId),
      onRemoteState: (msg) => this.handleRemotePlayerState(msg),
      onStartNight: (ghostId, roomId, diff, mapId) => {
        this.profileMgr.setDifficulty(diff);
        this.profileMgr.setMap(mapId);
        this.renderLobbyUI();
        void this.startNewNight(true, false, {
          forcedGhostId: ghostId,
          forcedRoomId: roomId,
          forcedMapId: mapId,
          skipBroadcast: true,
        });
      },
      onReturnHub: () => {
        void this.enterTamnakHub(false);
      },
      onGhostSync: (snap) => {
        this.latestRemoteGhost = snap;
      },
      onDoorToggle: (doorId, isOpen) => {
        const door = this.world?.doors.find((d) => d.id === doorId);
        if (door && !door.lockedForHunt) {
          door.isOpen = isOpen;
          const dPos = new THREE.Vector3();
          door.pivot.getWorldPosition(dPos);
          this.audio.playSpatial('door_creak', dPos.x, dPos.z, this.playerPos.x, this.playerPos.z, 20, 0.72);
        }
      },
      onToolPlaced: (msg) => {
        this.tools.placeRemoteTool(msg.tool, new THREE.Vector3(msg.x, msg.y, msg.z), msg.roomId);
        this.audio.playSpatial('bell_haze', msg.x, msg.z, this.playerPos.x, this.playerPos.z, 18, 0.4);
      },
      onPlayerFallen: (msg) => this.spawnFallenBody(msg),
      onRemoteVoiceStream: (peerId, stream) => this.audio.attachRemoteVoice(peerId, stream),
      onRemoteVoiceClosed: (peerId) => this.audio.removeRemoteVoice(peerId),
      onTablePickup: (itemId) => {
        const item = this.tools.pickUpFromTable(itemId, true);
        if (item) {
          this.showToast(`เพื่อนหยิบ${item.label}จากโต๊ะไปแล้ว`, false);
        }
      },
      onRadioToggle: (isOn) => {
        if (this.world) {
          this.world.radioOn = isOn;
          this.showToast(isOn ? 'เพื่อนเปิดวิทยุโบราณ' : 'เพื่อนปิดวิทยุโบราณแล้ว', false);
        }
      },
      onGhostRoomShift: (roomId) => {
        this.ghostCtrl.setHauntedRoomById(roomId);
        this.showToast('อากาศในเรือนเปลี่ยนทิศ... วิญญาณอาจย้ายห้องสิงแล้ว!', true);
        this.addLog('สัมผัสได้ว่าวิญญาณย้ายห้องสิง');
      },
      onExorcismUpdate: (active, step, done) => {
        this.exorcismActive = active;
        this.exorcismStep = step;
        this.exorcismDone = done;
        this.updateExorcismHud();
      },
      onVoiceProvoke: (severity) => {
        // When a Co-op Client taunts/swears by mic, anger the Host's authoritative Ghost!
        if (this.net.isHost() && this.state.phase === 'playing') {
          this.ghostCtrl.provokeByVoice(severity, this.audio, this.playerPos, {
            onHaptic: (p) => this.triggerHaptic(p),
            onSoundCue: (wx, wz, intensity) => this.flashSoundDirection(wx, wz, intensity),
          });
        }
      },
      onChat: (sender, text, isLocal) => {
        this.appendCoopChat(sender, text, isLocal);
        if (!isLocal && this.net.isHost()) {
          this.handleVoiceTranscript(text.toLowerCase());
        }
      },
      onVerdict: (guessedGhostId, senderName) => {
        if (this.state.phase === 'playing' || this.state.phase === 'journal') {
          this.state.selectedGhostGuess = guessedGhostId;
          this.showToast(`${senderName} ส่งคำตอบสรุปผลของทีมแล้ว!`, false);
          this.finishInvestigation('submitted', true);
        }
      },
    });

    this.state = this.createInitialState();
    if (this.isTouchDevice) {
      this.enableTouchMode();
    }
    this.bindUI();
    this.bindInputs();
    this.bindTouchControls();
    this.applySettings();
    this.renderLobbyUI();
    this.renderJournalUI();
  }

  private enableTouchMode(): void {
    this.isTouchDevice = true;
    document.body.classList.add('is-touch');
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
    this.elMobileControls.classList.toggle('hidden', this.state.phase !== 'playing');
  }

  private resetTouchState(): void {
    this.joyX = 0;
    this.joyY = 0;
    this.joystickTouchId = null;
    this.lookTouchId = null;
    this.elJoystickKnob.style.transform = 'translate(0px, 0px)';
  }

  private createInitialState(): MultiplayerReadyGameState {
    const picked = GHOSTS[Math.floor(Math.random() * GHOSTS.length)];
    return {
      sessionId: `night-${Date.now()}`,
      maxPlayers: 4,
      phase: 'menu',
      elapsedSeconds: 0,
      ghostId: picked.id,
      hauntedRoom: 'hall',
      isHunting: false,
      players: {
        local: {
          id: 'local',
          name: 'ผู้ล่าท้าผี #1',
          isLocal: true,
          x: 0,
          y: 1.65,
          z: 13.8,
          yaw: 0,
          sanity: 100,
          alive: true,
          currentRoom: 'yard',
          activeTool: 'lantern',
          lanternLit: true,
          isUsingMirror: false,
        },
      },
      checkedEvidence: {
        incense_spiral: false,
        holy_water_boil: false,
        powder_prints: false,
        mirror_vision: false,
        flame_blue: false,
        poltergeist: false,
      },
      selectedGhostGuess: null,
      discoveredEvents: [],
    };
  }

  public async boot(): Promise<void> {
    this.elStartBtn.disabled = true;
    this.elStartTutorialBtn.disabled = true;
    this.elEnterTamnakBtn.disabled = true;
    this.elBtnMenuSolo.disabled = true;
    this.elBtnMenuCoopToggle.disabled = true;
    this.elBtnMenuCoopHost.disabled = true;
    this.elBtnMenuCoopJoin.disabled = true;
    const setLoadMsg = (msg: string) => {
      this.elLoading.textContent = msg;
      this.elBootLoadingStatus.textContent = msg;
    };
    this.initUpgradeHud();
    this.world = await this.worldBuilder.build(this.scene, setLoadMsg);
    this.applySettings();
    setLoadMsg('กำลังเตรียมตะเกียงน้ำมันและอัญเชิญดวงวิญญาณ...');
    await this.tools.loadRealLanternModel();
    await this.startNewNight(false, false);

    this.assetsReady = true;
    setLoadMsg('ตำหนักพ่อครูและเรือนร้างพร้อมแล้ว');
    this.elStartBtn.disabled = false;
    this.elStartTutorialBtn.disabled = false;
    this.elEnterTamnakBtn.disabled = false;
    this.elBtnMenuSolo.disabled = false;
    this.elBtnMenuCoopToggle.disabled = false;
    this.elBtnMenuCoopHost.disabled = false;
    this.elBtnMenuCoopJoin.disabled = false;

    // Unlock WebAudio seamlessly on first tap/click/key
    const unlockAudioOnce = () => {
      void this.audio.init().then(() => this.applySettings());
      window.removeEventListener('pointerdown', unlockAudioOnce);
      window.removeEventListener('keydown', unlockAudioOnce);
      window.removeEventListener('touchstart', unlockAudioOnce);
    };
    window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
    window.addEventListener('keydown', unlockAudioOnce, { passive: true });
    window.addEventListener('touchstart', unlockAudioOnce, { passive: true });

    this.applyActiveMap(this.profileMgr.profile.selectedMap);
    this.renderLobbyUI();

    // If opened via 1-Click Invite Link (?room=XXXXX), auto-join room & enter 3D Tamnak Hub directly!
    const inviteCode = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase();
    if (inviteCode && inviteCode.length >= 4) {
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch {
        // Ignore history restrictions in sandboxed frames
      }
      this.elCoopCodeInput.value = inviteCode;
      this.elMenuCoopCodeInput.value = inviteCode;
      await this.enterTamnakHub(true);
      this.elBootLoader.classList.add('hidden');
      this.showToast(`กำลังเชื่อมต่อเข้าตำหนักห้องเพื่อน (${inviteCode})...`, false);
      void this.net
        .joinRoom(inviteCode, this.profileMgr.profile.playerName)
        .then(() => {
          this.showToast(`เข้าร่วมห้องเพื่อน ${inviteCode} สำเร็จ! รอหัวหน้าห้องออกล่าพร้อมกัน`, false);
        })
        .catch((err) => {
          this.showToast(
            err instanceof Error ? err.message : `ไม่พบห้อง ${inviteCode} — ลองตรวจสอบลิงก์อีกครั้ง`,
            true
          );
        });
    } else {
      // Standard launch: show clean Main Menu (Solo / Multiplayer Co-op) first!
      this.setPhase('menu');
      this.elBootLoader.classList.add('hidden');
    }

    this.animate();
  }

  private applyActiveMap(mapId: MapId): void {
    setActiveMapRooms(mapId);
    this.world?.setActiveMap(mapId);

    const isTemple = mapId === 'temple';
    const setTxt = (id: string, text: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setTxt(
      'journal-map-subtitle',
      isTemple ? 'คืนวันโกน • ศาลาวัดร้าง & เมรุเก่า' : 'คืนวันโกน • บ้านไม้ท้ายสวน'
    );
    setTxt(
      'journal-floorplan-heading',
      isTemple ? '2. แผนผังวัดร้าง & เมรุเก่า' : '2. แผนผังเรือนไม้ & ตำแหน่งปัจจุบัน'
    );
    setTxt('fp-txt-veranda', isTemple ? 'ป่าช้า & เจดีย์อัฐิ' : 'ชานหลังบ้าน');
    setTxt('fp-txt-shrine', isTemple ? 'โบสถ์เก่า' : 'ห้องพระ');
    setTxt('fp-txt-shrine-marker', isTemple ? 'พระประธาน' : 'หิ้งพระ');
    setTxt('fp-txt-bedroom', isTemple ? 'เมรุเผาศพเก่า' : 'ห้องนอนยาย');
    setTxt('fp-txt-kitchen', isTemple ? 'โรงครัววัด' : 'ห้องครัว');
    setTxt('fp-txt-hall', isTemple ? 'ศาลาสวดอภิธรรม' : 'ห้องโถงกลาง');
    setTxt('fp-txt-storage', isTemple ? 'ห้องเก็บโลง' : 'ห้องเก็บของ');
    setTxt('fp-txt-porch', isTemple ? 'บันไดขึ้นศาลา' : 'ชานหน้าบ้าน');
    setTxt('fp-txt-yard', isTemple ? 'ลานซุ้มประตูวัด' : 'ลานหน้าบ้าน');
    setTxt('fp-txt-yard-marker', isTemple ? 'ศาลเจ้าที่วัด' : 'ศาลพระภูมิ');
  }

  private updateCharmHud(): void {
    const showInPlay = this.state.phase === 'playing';
    this.elElixirCount.textContent = String(this.elixirLeft);
    this.elUseElixirBtn.classList.toggle('hidden', !showInPlay || this.elixirLeft <= 0);
    this.elTakrutBadge.classList.toggle('hidden', !showInPlay || !this.takrutActive);
    this.elOilBadge.classList.toggle('hidden', !showInPlay || !this.tools.blessedOilActive);
  }

  public async enterTamnakHub(autoBoot = false): Promise<void> {
    if (!this.assetsReady) return;
    this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
    this.renderLobbyUI();
    if (!autoBoot) {
      await this.audio.init();
      this.applySettings();
    }

    this.isTutorial = false;
    this.hubModalOpen = false;
    this.world.monkGuide.visible = false;
    this.world.tamnakGroup.visible = true;
    this.playerPos.set(this.world.tamnakOrigin.x, 1.65, this.world.tamnakOrigin.z + 2.35);
    this.yaw = 0;
    this.pitch = 0;
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    this.tools.handGroup.visible = false;
    this.tools.leftHandGroup.visible = false;
    this.tools.lanternLight.intensity = 0;
    this.tools.lanternForwardLight.intensity = 0;

    this.elRoomName.textContent = '🏛️ ตำหนักพ่อครู';
    this.elRoomDot.classList.remove('danger');
    this.elObjective.classList.add('hidden');
    this.elHubCoinsPill.textContent = `🐚 ${this.profileMgr.profile.meritCoins} เบี้ยแก้`;
    this.elHudHubCoins.textContent = `🐚 ${this.profileMgr.profile.meritCoins}`;
    this.setInteractTarget(null);
    this.setPhase('hub');
    if (!autoBoot) {
      this.lockPointer();
      this.audio.playRitualChime();
    }
    this.showToast('ยินดีต้อนรับสู่ตำหนักพ่อครู — เดินไปที่โต๊ะขันครูกลางห้องเพื่อเช่าบูชาของขลังได้เลย!', false);
  }

  private setTutorialStep(step: number): void {
    this.tutorialStep = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, step));
    const def = TUTORIAL_STEPS[this.tutorialStep];
    this.elTutorialStepPill.textContent = `ขั้นที่ ${this.tutorialStep + 1} / ${TUTORIAL_STEPS.length}`;
    this.elTutorialDialogue.textContent = def.dialogue;
    this.elTutorialTask.textContent = `ภารกิจ: ${this.isTouchDevice ? def.taskTouch : def.taskDesktop}`;
    this.monkTargetPos.set(def.monkPos[0], def.monkPos[1], def.monkPos[2]);

    // When Luang Phi leads player to Storage Room wardrobe (step 5), gently open the storage door!
    if (this.tutorialStep === 5) {
      const storageDoor = this.world.doors.find((d) => d.id === 'storage');
      if (storageDoor) storageDoor.isOpen = true;
    }
  }

  private advanceTutorialStep(expectedStep: number): void {
    if (!this.isTutorial || this.tutorialStep !== expectedStep) return;
    if (expectedStep + 1 < TUTORIAL_STEPS.length) {
      this.audio.playRitualChime();
      this.setTutorialStep(expectedStep + 1);
    }
  }

  public async startNewNight(
    enterPlaying = true,
    tutorialMode = false,
    coopOpts?: { forcedGhostId?: GhostId; forcedRoomId?: RoomId; forcedMapId?: MapId; skipBroadcast?: boolean }
  ): Promise<void> {
    const activeMap: MapId = tutorialMode
      ? 'house'
      : coopOpts?.forcedMapId ?? this.profileMgr.profile.selectedMap;
    const mapDef = getMapById(activeMap);

    // Show atmospheric loading curtain when launching a hunt so GLB & shader prep never feels frozen!
    if (enterPlaying) {
      this.elBootLoadingStatus.textContent = tutorialMode
        ? 'กำลังเดินทางตามหลวงพี่สู่เรือนอาถรรพ์ 2 ชั้น...'
        : `กำลังเข้าสู่${mapDef.name} (2 ชั้น)... ระวังเสียงฝีเท้าบนชั้นสอง`;
      this.elBootLoader.classList.remove('hidden');
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    }

    try {
      this.applyActiveMap(activeMap);

      const diff = getDifficultyConfig(this.profileMgr.profile.difficulty);
      const loadout = getLoadoutConfig(this.profileMgr.profile.loadout);
      const charms = this.profileMgr.getCharmModifiers();
      const stash =
        enterPlaying && !tutorialMode
          ? this.profileMgr.consumeStashForRun()
          : {
              extraIncense: 0,
              extraHolyWater: 0,
              extraPowder: 0,
              extraYant: 0,
              holyElixir: 0,
              blessedOil: 0,
            };

      this.isTutorial = tutorialMode;
      this.hubModalOpen = false;
      this.isSpectator = false;
      this.coldBreathNoticed = false;
      this.latestRemoteGhost = null;
      this.fallenBodiesGroup.clear();
      this.tutorialStep = 0;
      this.tutorialMirrorTimer = 0;
      this.elixirLeft = tutorialMode ? 0 : stash.holyElixir;
      this.takrutActive = !tutorialMode && charms.hasTakrut;
      this.world.tamnakGroup.visible = false;
      this.world.setZoneLighting(false);
      this.world.clearTraces();

      this.state = this.createInitialState();
      if (tutorialMode) {
        this.state.ghostId = 'nang_tani';
      } else if (coopOpts?.forcedGhostId) {
        this.state.ghostId = coopOpts.forcedGhostId;
      }
      this.state.players.local.name = this.profileMgr.profile.playerName;
      const slotOffset = this.net.isConnected() ? (this.net.players.get(this.net.localId)?.slotIndex ?? 0) * 1.15 - 1.5 : 0;
      this.playerFloorBase = 0;
      this.playerPos.set(slotOffset, 1.65, 13.8);
      this.yaw = 0;
      this.pitch = 0;
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
      this.sanity = tutorialMode ? 100 : diff.startSanity;
      this.playerRoom = 'yard';
      this.mirrorHeldRight = false;
      this.mirrorToggleTool = false;
      this.mobileMirrorActive = false;
      this.isBetweenLegs = false;
      this.legsRoll = 0;
      this.isFainting = false;
      this.faintTimer = 0;
      this.isJumpscaring = false;
      this.jumpscareTimer = 0;
      this.jumpscareFallPlayed = false;
      this.lowSanityWarned = false;
      this.panicBreathCooldown = 0;
      this.spiritPrayLeft = tutorialMode ? 5 : diff.spiritPrays + loadout.extraSpiritPrays;
      this.prayedBeforeEntering = false;
      this.enteredHouseOnce = false;
      this.blessingTimer = 0;
      this.disrespectedShrine = false;
      this.ouijaUses = 0;
      this.ouijaBroken = false;
      this.ouijaBusy = false;
      this.ghostJarSealed = false;
      this.buddhaPrayed = false;
      this.altarCandlesSnuffed = false;
      this.hidingWardrobe = null;
      this.isSprinting = false;
      this.tools.handGroup.visible = true;
      this.tools.leftHandGroup.visible = true;
      this.elBtnMobileMirror.classList.remove('active');
      this.elBtnMobileLegs.classList.remove('active');
      this.elPanicOverlay.classList.remove('active');
      this.elColdOverlay.classList.remove('active');
      this.elSpectatorBanner.classList.add('hidden');
      this.elFaintOverlay.classList.remove('active');
      this.elJumpscareOverlay.classList.remove('active');
      this.elWardrobeOverlay.classList.remove('active');
      this.elTutorialBanner.classList.toggle('hidden', !tutorialMode);
      this.elOuijaCup.classList.remove('shattered', 'tipped', 'trembling');
      this.elOuijaTrembleWarn.classList.add('hidden');
      this.elOuijaCup.style.left = '50%';
      this.elOuijaCup.style.top = '50%';
      this.resetTouchState();
      this.clearToastQueue();

      // Reset props & doors for a fresh night
      this.world.ouijaCup.visible = true;
      this.world.ouijaCup.rotation.set(Math.PI, 0, 0);
      this.world.ouijaCup.position.set(this.world.ouijaPos.x, this.world.ouijaPos.y + 0.135, this.world.ouijaPos.z);
      this.world.ghostJarLight.color.setHex(0xd93a26);
      this.world.ghostJarLight.intensity = 1.1;
      if (this.world.altarUnderLight) this.world.altarUnderLight.intensity = 1.35;
      if (this.world.ghostJar) this.world.ghostJar.rotation.z = 0;
      this.world.radioOn = false;
      this.world.radioLight.intensity = 0;
      this.world.creepyDoll.rotation.y = 0;
      for (const d of this.world.doors) {
        d.isOpen = false;
        d.lockedForHunt = false;
        d.currentAngle = d.closedAngle;
        d.pivot.rotation.y = d.closedAngle;
      }

      // Show & place Luang Phi 3D Monk Guide only in Tutorial Mode
      this.world.monkGuide.visible = tutorialMode;
      if (tutorialMode) {
        const startPos = TUTORIAL_STEPS[0].monkPos;
        this.world.monkGuide.position.set(startPos[0], startPos[1], startPos[2]);
        this.setTutorialStep(0);
      }

      this.applySettings();

      this.tools.resetAll(
        tutorialMode
          ? { extraIncense: 2, extraHolyWater: 1, extraYant: 1, evidenceSpeedMult: 3.2 }
          : {
              extraIncense: loadout.extraIncense + charms.bonusIncense + stash.extraIncense,
              extraHolyWater: loadout.extraHolyWater + charms.bonusHolyWater + stash.extraHolyWater,
              extraPowder: stash.extraPowder,
              extraYant: loadout.extraYant + charms.bonusYant + stash.extraYant,
              evidenceSpeedMult: loadout.evidenceSpeedMult * charms.evidenceSpeedMult,
              blessedOil: stash.blessedOil > 0,
            },
        {
          tablePos: this.world.submitTablePos,
          spawnOnTable: !tutorialMode,
        }
      );

      // Reset Stamina, Bonus Objectives & Exorcism Phase for the new night
      this.stamina = 100;
      this.staminaExhausted = false;
      this.exhaustBreathCooldown = 0;
      this.toolsPlacedInHaunted = 0;
      this.exorcismActive = false;
      this.exorcismStep = 0;
      this.exorcismDone = false;
      this.exorcismCooldown = 0;
      this.rollBonusObjectives(tutorialMode);
      this.updateExorcismHud();
      if (this.elExorcismChoiceModal) {
        this.elExorcismChoiceModal.classList.add('hidden');
      }
      this.ghostCtrl.tutorialSafeMode = tutorialMode;
      this.ghostCtrl.configureRun(
        diff.huntDurationSec,
        diff.huntSpeedMult,
        tutorialMode ? 2.6 : loadout.mirrorSpeedMult * charms.mirrorSpeedMult
      );
      const ghostDef = getGhostById(this.state.ghostId);
      const fixedRoom = tutorialMode
        ? HAUNTABLE_ROOMS.find((r) => r.id === 'hall')
        : coopOpts?.forcedRoomId
          ? HAUNTABLE_ROOMS.find((r) => r.id === coopOpts.forcedRoomId)
          : undefined;
      await this.ghostCtrl.spawnForNight(ghostDef, fixedRoom);
      this.state.hauntedRoom = this.ghostCtrl.hauntedRoom.id;

      // Broadcast shared night seed (same ghost + haunted room + difficulty + map) to all Co-op teammates!
      if (enterPlaying && !tutorialMode && !coopOpts?.skipBroadcast && this.net.isHost()) {
        this.net.sendStartNight(
          this.state.ghostId,
          this.ghostCtrl.hauntedRoom.id,
          this.profileMgr.profile.difficulty,
          activeMap
        );
      }

      this.elHuntOverlay.classList.remove('active');
      this.elMirrorOverlay.classList.remove('active');
      this.elRoomName.textContent = getRoomAt(0, 13.8, 1.65).name;
      this.elRoomDot.classList.remove('danger');
      this.updateHotbarUI();
      this.renderJournalUI();
      this.renderEventLog();

      if (enterPlaying) {
        this.camera.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
        this.renderer.compile(this.scene, this.camera);
        this.setPhase('playing');
        this.updateCharmHud();
        this.renderLobbyUI();
        this.lockPointer();
        if (tutorialMode) {
          this.audio.playRitualChime();
          this.showToast(
            'คืนฝึกทำพิธีกับหลวงพี่ — เดินตามหลวงพี่ (แสงไฟสีทอง) ไปทีละขั้นได้เลย!',
            false
          );
        } else {
          const perks: string[] = [];
          if (this.takrutActive) perks.push('🧿 ตะกรุดกันตาย');
          if (this.elixirLeft > 0) perks.push(`🧪 น้ำมนต์ x${this.elixirLeft}`);
          if (this.tools.blessedOilActive) perks.push('🪔 น้ำมันเสก');
          const perkSuffix = perks.length > 0 ? ` • พกติดตัว: ${perks.join(' ')}` : '';
          this.showToast(
            `${mapDef.icon} ${mapDef.name} • ${diff.name} (${diff.badge})${perkSuffix} — หยิบของขลังจากโต๊ะหน้าบ้านได้เลย!`,
            false
          );
        }
      }
    } finally {
      if (enterPlaying) {
        this.elBootLoader.classList.add('hidden');
      }
    }
  }

  private setPhase(phase: MultiplayerReadyGameState['phase']): void {
    this.state.phase = phase;
    const inHub = phase === 'hub';
    const inPlay = phase === 'playing';
    const active3d = inHub || inPlay;

    this.elMainMenu.classList.toggle('hidden', phase !== 'menu');
    this.elTitle.classList.toggle('hidden', phase !== 'title');
    this.elHud.classList.toggle('hidden', !active3d);
    this.elPause.classList.toggle('hidden', phase !== 'paused');
    this.elJournal.classList.toggle('hidden', phase !== 'journal');
    this.elOuija.classList.toggle('hidden', phase !== 'ouija');
    this.elResult.classList.toggle('hidden', phase !== 'ended');
    this.elMobileControls.classList.toggle('hidden', !this.isTouchDevice || !active3d);

    // Toggle Hub-specific vs Investigation-specific HUD elements
    const coopOnline = this.net.isConnected();
    this.elTamnakHubBar.classList.toggle('hidden', !inHub);
    this.elBtnHubCopyInvite.classList.toggle('hidden', !coopOnline || !inHub);
    this.elHudHubCoins.classList.toggle('hidden', !inHub);
    this.elBtnHudHubMenu.classList.toggle('hidden', !inHub);
    this.elHudCoopPill.classList.toggle('hidden', !coopOnline || !active3d);
    this.elCoopChatBox.classList.toggle('hidden', !(inPlay || (coopOnline && inHub)));
    this.elSpectatorBanner.classList.toggle('hidden', !inPlay || !this.isSpectator);
    if (!inPlay) {
      this.elColdOverlay.classList.remove('active');
    }
    this.elHotbar.classList.toggle('hidden', !inPlay || this.isSpectator);
    this.elSanityBox.classList.toggle('hidden', !inPlay || this.isSpectator);
    this.elClock.classList.toggle('hidden', !inPlay);
    this.elHudJournalBtn.classList.toggle('hidden', !inPlay);
    this.elHudControlsTip.classList.toggle('hidden', !inPlay);
    this.elBtnMobileUse.classList.toggle('hidden', !inPlay);
    this.elBtnMobileMirror.classList.toggle('hidden', !inPlay);
    this.elBtnMobileLegs.classList.toggle('hidden', !inPlay);
    if (!inPlay) {
      this.elTutorialBanner.classList.add('hidden');
    } else if (this.isTutorial) {
      this.elTutorialBanner.classList.remove('hidden');
    }
    if (this.world) {
      this.world.tamnakGroup.visible = inHub;
      this.world.setZoneLighting(inHub);
    }
    this.updateCharmHud();

    if (!active3d) {
      this.mirrorHeldRight = false;
      this.mobileMirrorActive = false;
      this.isBetweenLegs = false;
      this.elBtnMobileMirror.classList.remove('active');
      this.elBtnMobileLegs.classList.remove('active');
      this.elMirrorOverlay.classList.remove('active');
      this.resetTouchState();
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
  }

  private lockPointer(): void {
    if (this.isTouchDevice) return;
    try {
      this.canvas.requestPointerLock();
    } catch {
      // Headless or browser restriction fallback
    }
  }

  private getOuijaCoord(token: string): [number, number] {
    // Exact 10x8 grid matching assets/textures/pi_thuay_khaew.jpg
    const col = (c: number) => 8.2 + c * 9.3;
    const row = (r: number) => 11.5 + r * 11.0;
    const map: Record<string, [number, number]> = {
      'ที่พัก': [50, 50],
      'ใช่': [col(3), row(3)],
      'ไม่ใช่': [col(6), row(3)],
      ก: [col(0), row(0)], ข: [col(1), row(0)], ค: [col(2), row(0)], ฆ: [col(3), row(0)], ง: [col(4), row(0)],
      จ: [col(5), row(0)], ฉ: [col(6), row(0)], ช: [col(7), row(0)], ซ: [col(8), row(0)], ฌ: [col(9), row(0)],
      ญ: [col(0), row(1)], ฎ: [col(1), row(1)], ฏ: [col(2), row(1)], ฐ: [col(3), row(1)], ฑ: [col(4), row(1)],
      ฒ: [col(5), row(1)], ณ: [col(6), row(1)], ด: [col(7), row(1)], ต: [col(8), row(1)], ถ: [col(9), row(1)],
      ท: [col(0), row(2)], ธ: [col(1), row(2)], น: [col(2), row(2)], บ: [col(3), row(2)], ป: [col(4), row(2)],
      ผ: [col(5), row(2)], ฝ: [col(6), row(2)], พ: [col(7), row(2)], ฟ: [col(8), row(2)], ภ: [col(9), row(2)],
      ม: [col(0), row(3)], ย: [col(1), row(3)], ร: [col(2), row(3)], ล: [col(7), row(3)], ว: [col(8), row(3)], ศ: [col(9), row(3)],
      ษ: [col(0), row(4)], ส: [col(1), row(4)], ห: [col(2), row(4)], ฬ: [col(3), row(4)], อ: [col(6), row(4)], ฮ: [col(7), row(4)],
      ะ: [col(8), row(4)], า: [col(9), row(4)], แ: [col(4), row(6)], เ: [col(6), row(6)], โ: [col(0), row(7)], ไ: [col(2), row(7)], ใ: [col(3), row(7)],
    };
    return map[token] ?? [50, 50];
  }

  private setOuijaButtonsDisabled(disabled: boolean): void {
    document
      .querySelectorAll<HTMLButtonElement>('.ouija-questions button')
      .forEach((b) => (b.disabled = disabled));
  }

  private async triggerOuijaTippedHunt(reason: 'tipped' | 'shattered'): Promise<void> {
    if (this.ouijaBroken) return;
    this.ouijaBroken = true;
    this.ouijaBusy = false;
    this.setOuijaButtonsDisabled(true);

    if (reason === 'tipped') {
      // Knock/tip the 3D glass cup sideways onto the board!
      this.world.ouijaCup.rotation.set(Math.PI / 2, 0.35, 0.55);
      this.world.ouijaCup.position.y = this.world.ouijaPos.y + 0.055;
      this.elOuijaCup.classList.remove('trembling');
      this.elOuijaCup.classList.add('tipped');
      this.elOuijaAnswer.textContent = 'แกรก! มือสั่นจนทำแก้วล้มคว่ำ!! ผีหลุดออกจากถ้วยแล้ว!';
      this.audio.play('object_drop', 0.95);
      this.audio.play('glass_shatter', 0.72);
    } else {
      this.world.ouijaCup.visible = false;
      this.elOuijaCup.classList.remove('trembling');
      this.elOuijaCup.classList.add('shattered');
      this.elOuijaAnswer.textContent = 'เพล้ง!! ถ้วยแก้วแตกคาฝ่ามือ!!';
      this.audio.play('glass_shatter', 0.98);
    }

    this.audio.play('pmh_jumpscare', 0.92);
    this.elDamageFlash.classList.add('flash');
    setTimeout(() => this.elDamageFlash.classList.remove('flash'), 350);

    await new Promise((r) => setTimeout(r, 850));
    this.setPhase('playing');
    this.lockPointer();
    this.ghostCtrl.triggerCursedHunt(this.audio, {
      onToast: (m, sp, urgent) => this.showToast(m, sp, urgent),
      onLog: (e) => this.addLog(e),
    });
  }

  private async glideOuijaCup(tokens: string[], finalSummary: string): Promise<void> {
    this.ouijaBusy = true;
    this.setOuijaButtonsDisabled(true);
    let spelled = '';

    for (const tok of tokens) {
      if (this.state.phase !== 'ouija' || this.ouijaBroken) break;

      // Gradual fear drain per letter as the cup moves!
      this.sanity = Math.max(4, this.sanity - 2.6);

      // If sanity dropped below threshold (<= 45%), trembling hand risks knocking the cup over!
      if (this.sanity <= 45) {
        const tipChance = this.sanity <= 28 ? 0.34 : 0.16;
        if (Math.random() < tipChance) {
          await this.triggerOuijaTippedHunt('tipped');
          return;
        }
      }

      const [lx, ty] = this.getOuijaCoord(tok);
      this.elOuijaCup.style.left = `${lx}%`;
      this.elOuijaCup.style.top = `${ty}%`;

      // Mirror cup movement onto the 3D inverted glass on the hall table!
      this.world.ouijaCup.position.set(
        this.world.ouijaPos.x + ((lx - 50) / 100) * 0.78,
        this.world.ouijaPos.y + 0.135,
        this.world.ouijaPos.z + ((ty - 50) / 100) * 0.56
      );

      this.audio.play('object_move', 0.55, 0.85 + Math.random() * 0.25);
      if (tok !== 'ที่พัก') {
        spelled += spelled && tok.length > 1 ? ` ${tok}` : tok;
        this.elOuijaAnswer.textContent = `ถ้วยแก้วกำลังเลื่อน... “${spelled}”`;
      }
      await new Promise((r) => setTimeout(r, 640));
    }

    if (this.state.phase === 'ouija' && !this.ouijaBroken) {
      // Return cup to rest ("ที่พัก")
      this.elOuijaCup.style.left = '50%';
      this.elOuijaCup.style.top = '50%';
      this.world.ouijaCup.position.set(this.world.ouijaPos.x, this.world.ouijaPos.y + 0.135, this.world.ouijaPos.z);
      this.elOuijaAnswer.textContent = finalSummary;
    }

    this.ouijaBusy = false;
    this.setOuijaButtonsDisabled(false);
  }

  private async askOuija(question: 'near' | 'room' | 'evidence' | 'reveal'): Promise<void> {
    if (this.ouijaBroken || this.ouijaBusy) return;
    this.ouijaUses++;
    if (!this.ouijaBroken) {
      this.completeBonusObjective('ouija_safe');
    }

    // Modest upfront chill; bulk of fear builds gradually during spelling & sitting!
    this.sanity = Math.max(4, this.sanity - 4);
    this.audio.play('whisper_2', 0.85);

    if (this.ouijaUses >= 4 && Math.random() < 0.45) {
      await this.triggerOuijaTippedHunt('shattered');
      return;
    }

    if (question === 'near') {
      const dist = this.playerPos.distanceTo(this.ghostCtrl.root.position);
      const isNear = dist < 6.5 || this.ghostCtrl.hauntedRoom.id === 'hall';
      const token = isNear ? 'ใช่' : 'ไม่ใช่';
      this.addLog(`ถามผีถ้วยแก้วว่าอยู่ใกล้หรือไม่: "${token}"`);
      await this.glideOuijaCup(
        [token],
        isNear ? 'ถ้วยแก้วพุ่งไปชี้ที่ “ใช่”... มันอยู่ใกล้มาก!' : 'ถ้วยแก้วเลื่อนไปที่ “ไม่ใช่”'
      );
    } else if (question === 'room') {
      const roomSpells: Record<string, string[]> = {
        hall: ['โ', 'ถ', 'ง'],
        shrine: ['ห', 'อ', 'ง', 'พ', 'ร', 'ะ'],
        bedroom: ['ห', 'อ', 'ง', 'น', 'อ', 'น'],
        kitchen: ['ค', 'ร', 'ว'],
        storage: ['เ', 'ก', 'บ', 'ข', 'อ', 'ง'],
        veranda: ['ช', 'า', 'น', 'ห', 'ล', 'ง'],
      };
      const rName = this.ghostCtrl.hauntedRoom.name;
      const tokens = roomSpells[this.ghostCtrl.hauntedRoom.id] ?? ['ห', 'อ', 'ง'];
      this.addLog(`ผีถ้วยแก้วสะกดชื่อห้องสิง: ${rName}`);
      await this.glideOuijaCup(tokens, `ถ้วยแก้วสะกดว่า... “${rName}”`);
    } else if (question === 'evidence') {
      const evId =
        this.ghostCtrl.ghost.evidence[Math.floor(Math.random() * this.ghostCtrl.ghost.evidence.length)];
      const evSpells: Record<string, string[]> = {
        incense_spiral: ['ธ', 'ป'],
        holy_water_boil: ['น', 'า', 'ม', 'น', 'ต'],
        powder_prints: ['ร', 'อ', 'ย', 'เ', 'ท', 'า'],
        mirror_vision: ['ก', 'ร', 'ะ', 'จ', 'ก'],
        flame_blue: ['ไ', 'ฟ', 'เ', 'ข', 'ย', 'ว'],
        poltergeist: ['ข', 'อ', 'ง', 'ข', 'ย', 'บ'],
      };
      const evName = getEvidenceById(evId).name;
      this.addLog(`ผีถ้วยแก้วเผยหลักฐาน 1 อย่าง: ${evName}`);
      await this.glideOuijaCup(evSpells[evId] ?? ['ใช่'], `ถ้วยแก้วชี้ลักษณะอาถรรพ์... “${evName}”`);
    } else {
      this.ghostCtrl.forceRevealForOuija(this.audio);
      this.addLog('อัญเชิญผีเผยร่างผ่านกระดานผีถ้วยแก้ว');
      await this.glideOuijaCup(['ใช่', 'ม', 'า', 'แ', 'ล', 'ว'], '“ข้ามาแล้ว... จงมองหาข้าในห้องที่ข้าสถิต”');
    }
  }

  private bindUI(): void {
    // --- Main Menu Screen (Solo / Multiplayer Co-op -> 3D Tamnak Lobby) ---
    this.elMenuNameInput.addEventListener('input', () => {
      const val = this.elMenuNameInput.value.trim().slice(0, 20);
      this.elLobbyNameInput.value = this.elMenuNameInput.value;
      this.elLobbyLocalSlotName.textContent = val || 'ผู้ล่าท้าผี #1';
    });
    this.elMenuNameInput.addEventListener('change', () => {
      this.profileMgr.setPlayerName(this.elMenuNameInput.value);
      this.renderLobbyUI();
    });

    this.elBtnMenuSolo.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      this.profileMgr.setPlayerName(this.elMenuNameInput.value);
      if (this.net.isConnected()) {
        this.net.disconnect(true);
        this.clearAllRemoteAvatars();
      }
      await this.enterTamnakHub(false);
    });

    this.elBtnMenuCoopToggle.addEventListener('click', () => {
      this.elMenuCoopDrawer.classList.toggle('hidden');
    });

    this.elBtnMenuCoopHost.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      this.profileMgr.setPlayerName(this.elMenuNameInput.value);
      this.elMenuCoopStatus.textContent = 'กำลังสร้างห้อง Co-op และเปิดประตูตำหนักพ่อครู...';
      try {
        const code = await this.net.hostRoom(
          this.profileMgr.profile.playerName,
          this.profileMgr.profile.difficulty,
          this.profileMgr.profile.selectedMap
        );
        await this.enterTamnakHub(false);
        this.showToast(`เปิดห้อง Co-op (${code}) แล้ว! กด "🔗 คัดลอกลิงก์ชวน" ส่งให้เพื่อนได้เลย`, false);
      } catch (err) {
        this.elMenuCoopStatus.textContent =
          err instanceof Error ? err.message : 'สร้างห้องไม่สำเร็จ ลองใหม่อีกครั้ง';
      }
    });

    this.elBtnMenuCoopJoin.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      const code = this.elMenuCoopCodeInput.value.trim().toUpperCase();
      if (!code) {
        this.elMenuCoopStatus.textContent = 'กรุณากรอกรหัสห้อง 5 ตัวจากเพื่อนก่อนเข้าร่วม';
        return;
      }
      this.profileMgr.setPlayerName(this.elMenuNameInput.value);
      this.elMenuCoopStatus.textContent = `กำลังเชื่อมต่อเข้าห้อง ${code}...`;
      try {
        await this.net.joinRoom(code, this.profileMgr.profile.playerName);
        this.elCoopCodeInput.value = code;
        await this.enterTamnakHub(false);
        this.showToast(`เข้าร่วมตำหนักห้อง ${this.net.roomCode} สำเร็จ!`, false);
      } catch (err) {
        this.elMenuCoopStatus.textContent =
          err instanceof Error ? err.message : 'ไม่พบห้องดังกล่าว กรุณาตรวจสอบรหัสอีกครั้ง';
      }
    });

    document.getElementById('btn-menu-tutorial')!.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      this.profileMgr.setPlayerName(this.elMenuNameInput.value);
      this.renderLobbyUI();
      await this.audio.init();
      this.applySettings();
      await this.startNewNight(true, true);
    });

    document.getElementById('btn-menu-bestiary')!.addEventListener('click', () => {
      this.renderBestiaryUI();
      this.elBestiary.classList.remove('hidden');
    });

    document.getElementById('btn-menu-guide')!.addEventListener('click', () => {
      this.elGuideModal.classList.remove('hidden');
    });

    document.getElementById('btn-menu-settings')!.addEventListener('click', () => {
      this.syncSettingsUI();
      this.elSettings.classList.remove('hidden');
    });

    this.elStartBtn.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      this.renderLobbyUI();
      await this.audio.init();
      this.applySettings();
      await this.startNewNight(true);
    });

    this.elLobbyNameInput.addEventListener('input', () => {
      const val = this.elLobbyNameInput.value.trim().slice(0, 20);
      this.elMenuNameInput.value = this.elLobbyNameInput.value;
      this.elLobbyLocalSlotName.textContent = val || 'ผู้ล่าท้าผี #1';
    });

    this.elLobbyNameInput.addEventListener('change', () => {
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      this.renderLobbyUI();
    });

    this.elEnterTamnakBtn.addEventListener('click', () => {
      void this.enterTamnakHub();
    });

    document.getElementById('btn-open-tamnak-shop')!.addEventListener('click', () => {
      this.openTamnakShop();
    });

    document.getElementById('btn-close-tamnak-shop')!.addEventListener('click', () => {
      this.closeTamnakShop();
    });

    document.getElementById('btn-close-tamnak-shop-bottom')!.addEventListener('click', () => {
      this.closeTamnakShop();
    });

    document.getElementById('btn-shop-start-hunt')!.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      this.closeTamnakShop(false);
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      this.renderLobbyUI();
      await this.audio.init();
      this.applySettings();
      await this.startNewNight(true, false);
    });

    // Inside Tamnak Hub: HUD "📋 บอร์ดคดี" opens Case Board ('title'); Hub bar "กลับหน้าเมนูหลัก" returns to Main Menu ('menu')!
    this.elBtnHudHubMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hubModalOpen = false;
      this.renderLobbyUI();
      this.setPhase('title');
    });
    document.getElementById('btn-hub-to-menu')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hubModalOpen = false;
      this.renderLobbyUI();
      this.setPhase('menu');
    });
    this.elBtnHubCopyInvite.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!this.net.roomCode) return;
      const inviteUrl = this.net.getInviteLink();
      try {
        await navigator.clipboard.writeText(inviteUrl);
        this.showToast(`คัดลอกลิงก์ชวนห้อง ${this.net.roomCode} แล้ว! ส่งให้เพื่อนคลิกเข้าได้ทันที`, false);
      } catch {
        this.showToast(`ลิงก์ชวนเพื่อน: ${inviteUrl}`, false);
      }
    });

    this.elUseElixirBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.useHolyElixir();
    });

    document.getElementById('btn-result-tamnak')!.addEventListener('click', () => {
      void this.enterTamnakHub();
    });

    document.getElementById('btn-open-bestiary')!.addEventListener('click', () => {
      this.renderBestiaryUI();
      this.elBestiary.classList.remove('hidden');
    });

    document.getElementById('btn-close-bestiary')!.addEventListener('click', () => {
      this.elBestiary.classList.add('hidden');
      if (this.state.phase === 'hub') {
        this.hubModalOpen = false;
        this.lockPointer();
      }
    });

    const openSettings = () => {
      this.syncSettingsUI();
      this.elSettings.classList.remove('hidden');
    };
    const closeSettings = () => {
      this.elSettings.classList.add('hidden');
    };
    document.getElementById('btn-open-settings-lobby')!.addEventListener('click', openSettings);
    document.getElementById('btn-open-settings-pause')!.addEventListener('click', openSettings);
    document.getElementById('btn-close-settings')!.addEventListener('click', closeSettings);
    document.getElementById('btn-close-settings-done')!.addEventListener('click', closeSettings);

    this.elOptSensitivity.addEventListener('input', () => {
      const pct = Number(this.elOptSensitivity.value);
      this.profileMgr.updateSettings({ sensitivity: pct / 100 });
      this.elValSensitivity.textContent = `${pct}%`;
    });

    this.elOptMasterVol.addEventListener('input', () => {
      const pct = Number(this.elOptMasterVol.value);
      this.profileMgr.updateSettings({ masterVolume: pct / 100 });
      this.elValMasterVol.textContent = `${pct}%`;
      this.applySettings();
    });

    this.elOptAmbienceVol.addEventListener('input', () => {
      const pct = Number(this.elOptAmbienceVol.value);
      this.profileMgr.updateSettings({ ambienceVolume: pct / 100 });
      this.elValAmbienceVol.textContent = `${pct}%`;
      this.applySettings();
    });

    this.elOptLowGraphics.addEventListener('change', () => {
      this.profileMgr.updateSettings({ lowGraphics: this.elOptLowGraphics.checked });
      this.applySettings();
    });

    document.getElementById('btn-reset-stats')!.addEventListener('click', () => {
      if (window.confirm('ยืนยันล้างสถิติการล่าผีและทำเนียบผีทั้งหมดในเครื่องนี้หรือไม่?')) {
        this.profileMgr.resetStats();
        this.renderLobbyUI();
        this.renderBestiaryUI();
      }
    });

    document.getElementById('btn-ouija-near')!.addEventListener('click', () => void this.askOuija('near'));
    document.getElementById('btn-ouija-room')!.addEventListener('click', () => void this.askOuija('room'));
    document.getElementById('btn-ouija-evidence')!.addEventListener('click', () => void this.askOuija('evidence'));
    document.getElementById('btn-ouija-reveal')!.addEventListener('click', () => void this.askOuija('reveal'));
    document.getElementById('btn-ouija-leave')!.addEventListener('click', () => {
      if (this.ouijaBusy) return;
      this.audio.playRitualChime();
      this.setPhase('playing');
      this.lockPointer();
    });

    this.elStartTutorialBtn.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      this.renderLobbyUI();
      await this.audio.init();
      this.applySettings();
      await this.startNewNight(true, true);
    });

    const openGuide = () => {
      this.elGuideModal.classList.remove('hidden');
    };
    const closeGuide = () => {
      this.elGuideModal.classList.add('hidden');
    };
    document.getElementById('btn-toggle-guide')!.addEventListener('click', openGuide);
    document.getElementById('btn-pause-guide')!.addEventListener('click', openGuide);
    document.getElementById('btn-close-guide')!.addEventListener('click', closeGuide);
    document.getElementById('btn-close-guide-bottom')!.addEventListener('click', closeGuide);
    document.getElementById('btn-guide-start-tutorial')!.addEventListener('click', async () => {
      if (!this.assetsReady) return;
      closeGuide();
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      this.renderLobbyUI();
      await this.audio.init();
      this.applySettings();
      await this.startNewNight(true, true);
    });

    document.getElementById('btn-exit-tutorial')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.isTutorial = false;
      this.world.monkGuide.visible = false;
      this.elTutorialBanner.classList.add('hidden');
      this.renderLobbyUI();
      this.setPhase('menu');
    });

    document.getElementById('btn-resume')!.addEventListener('click', () => {
      this.setPhase('playing');
      this.lockPointer();
    });

    document.getElementById('btn-pause-journal')!.addEventListener('click', () => {
      this.openJournal();
    });

    document.getElementById('btn-restart-pause')!.addEventListener('click', () => {
      void this.startNewNight(true, this.isTutorial);
    });

    document.getElementById('btn-pause-lobby')!.addEventListener('click', () => {
      this.isTutorial = false;
      this.world.monkGuide.visible = false;
      this.elTutorialBanner.classList.add('hidden');
      this.renderLobbyUI();
      this.setPhase('menu');
    });

    document.getElementById('btn-hud-journal')!.addEventListener('click', () => {
      this.openJournal();
    });

    this.elBtnHudPause.addEventListener('click', () => {
      if (this.state.phase === 'playing') {
        this.setPhase('paused');
      }
    });

    document.getElementById('btn-close-journal')!.addEventListener('click', () => {
      this.closeJournal();
    });

    document.getElementById('btn-close-journal-top')?.addEventListener('click', () => {
      this.closeJournal();
    });

    const muteBtn = document.getElementById('btn-mute')!;
    muteBtn.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      muteBtn.textContent = muted ? 'เสียง: ปิด' : 'เสียง: เปิด';
    });

    this.elBtnMicToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      void this.toggleMicrophone();
    });

    this.elSubmitVerdict.addEventListener('click', () => {
      if (!this.state.selectedGhostGuess) return;
      const isCorrectGuess = this.state.selectedGhostGuess === this.state.ghostId;
      if (!this.isTutorial && isCorrectGuess && !this.exorcismActive && !this.exorcismDone && this.elExorcismChoiceModal) {
        this.elExorcismChoiceModal.classList.remove('hidden');
        return;
      }
      if (this.net.isConnected()) {
        this.net.send({
          type: 'verdict',
          guessedGhostId: this.state.selectedGhostGuess,
          senderName: this.profileMgr.profile.playerName,
        });
      }
      this.finishInvestigation('submitted');
    });

    // Co-op 4-Player Online Room Controls (Serverless WebRTC via PeerJS)
    document.getElementById('btn-coop-host')!.addEventListener('click', async () => {
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      try {
        const code = await this.net.hostRoom(
          this.profileMgr.profile.playerName,
          this.profileMgr.profile.difficulty,
          this.profileMgr.profile.selectedMap
        );
        this.showToast(`เปิดห้อง Co-op (${code}) แล้ว! กดคัดลอกลิงก์ชวนส่งให้เพื่อนได้เลย`, false);
      } catch {
        // Status already shown in panel
      }
    });

    document.getElementById('btn-coop-join')!.addEventListener('click', async () => {
      this.profileMgr.setPlayerName(this.elLobbyNameInput.value);
      try {
        await this.net.joinRoom(this.elCoopCodeInput.value, this.profileMgr.profile.playerName);
        this.showToast(`เข้าร่วมห้อง ${this.net.roomCode} สำเร็จ!`, false);
      } catch (err) {
        this.showToast(err instanceof Error ? err.message : 'เข้าร่วมห้องไม่สำเร็จ', true);
      }
    });

    document.getElementById('btn-coop-copy')!.addEventListener('click', async () => {
      if (!this.net.roomCode) return;
      const inviteUrl = this.net.getInviteLink();
      try {
        await navigator.clipboard.writeText(inviteUrl);
        this.showToast(`คัดลอกลิงก์ชวนห้อง ${this.net.roomCode} แล้ว! ส่งให้เพื่อนคลิกเข้าได้ทันที`, false);
      } catch {
        this.showToast(`ลิงก์ชวนเพื่อน: ${inviteUrl}`, false);
      }
    });

    document.getElementById('btn-coop-leave')!.addEventListener('click', () => {
      this.net.disconnect(true);
      this.clearAllRemoteAvatars();
      this.showToast('ออกจากห้องออนไลน์แล้ว — กลับสู่โหมดเล่นคนเดียว', false);
    });

    this.elCoopChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.elCoopChatInput.value.trim();
      if (!text) return;
      this.elCoopChatInput.value = '';
      this.elCoopChatInput.blur();
      this.net.sendChat(this.profileMgr.profile.playerName, text);
      this.handleVoiceTranscript(text.toLowerCase());
    });

    document.querySelectorAll<HTMLButtonElement>('.coop-quick-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const msg = btn.dataset.msg;
        if (msg) this.net.sendChat(this.profileMgr.profile.playerName, msg);
      });
    });

    document.getElementById('btn-play-again')!.addEventListener('click', () => {
      void this.startNewNight(true, false);
    });

    document.getElementById('btn-back-lobby')!.addEventListener('click', () => {
      this.isTutorial = false;
      this.world.monkGuide.visible = false;
      this.elTutorialBanner.classList.add('hidden');
      this.renderLobbyUI();
      this.setPhase('menu');
    });

    // Hotbar slot click / tap support
    document.querySelectorAll<HTMLElement>('.hotbar-slot').forEach((slotEl) => {
      slotEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(slotEl.dataset.slot);
        if (!Number.isNaN(idx) && TOOL_ORDER[idx]) {
          this.selectTool(TOOL_ORDER[idx]);
        }
      });
    });

    // Click canvas to re-acquire pointer lock during desktop gameplay or 3D Tamnak Hub
    this.canvas.addEventListener('click', () => {
      if (
        (this.state.phase === 'playing' || (this.state.phase === 'hub' && !this.hubModalOpen)) &&
        !this.pointerLocked &&
        !this.isTouchDevice
      ) {
        this.lockPointer();
      }
    });
  }

  private openTamnakShop(): void {
    if (this.state.phase === 'hub') {
      this.hubModalOpen = true;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
    this.renderTamnakShopUI();
    this.elTamnakShop.classList.remove('hidden');
  }

  private closeTamnakShop(relockIfHub = true): void {
    this.elTamnakShop.classList.add('hidden');
    if (this.state.phase === 'hub') {
      this.hubModalOpen = false;
      this.elHubCoinsPill.textContent = `🐚 ${this.profileMgr.profile.meritCoins} เบี้ยแก้`;
      this.elHudHubCoins.textContent = `🐚 ${this.profileMgr.profile.meritCoins}`;
      if (relockIfHub) this.lockPointer();
    }
  }

  private renderTamnakShopUI(): void {
    const p = this.profileMgr.profile;
    this.elShopCoinsPill.textContent = `🐚 ${p.meritCoins} เบี้ยแก้`;
    this.elHubCoinsPill.textContent = `🐚 ${p.meritCoins} เบี้ยแก้`;
    this.elHudHubCoins.textContent = `🐚 ${p.meritCoins}`;

    this.elShopConsumables.innerHTML = '';
    for (const item of TAMNAK_CONSUMABLES) {
      const count = p.stash[item.id];
      const full = count >= item.maxStack;
      const canAfford = p.meritCoins >= item.cost;
      const card = document.createElement('div');
      card.className = `tamnak-item-card${count > 0 ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="tamnak-item-head">
          <span class="tamnak-item-name">${item.icon} ${item.name}</span>
          <span class="tamnak-item-badge">ในย่าม: ${count}/${item.maxStack}</span>
        </div>
        <div class="tamnak-item-desc">${item.desc}</div>
        <button type="button" class="tamnak-buy-btn" ${full || !canAfford ? 'disabled' : ''}>
          ${full ? '✓ เต็มย่ามแล้ว' : `เช่าบูชา • 🐚 ${item.cost} เบี้ยแก้`}
        </button>
      `;
      card.querySelector('button')!.addEventListener('click', () => {
        const res = this.profileMgr.buyConsumable(item.id);
        if (res.ok) {
          this.audio.playRitualChime();
          this.elShopQuote.textContent = `“สาธุ... พ่อครูลงอาคมกำกับ ${item.name} ใส่ย่ามไว้ให้แล้ว พกติดกายไปให้ดี”`;
          this.renderLobbyUI();
          this.renderTamnakShopUI();
        }
      });
      this.elShopConsumables.appendChild(card);
    }

    this.elShopCharms.innerHTML = '';
    for (const charm of TAMNAK_CHARMS) {
      const lv = this.profileMgr.getCharmLevel(charm.id);
      const maxed = lv >= charm.maxLevel;
      const nextCost = maxed ? 0 : charm.costs[lv];
      const canAfford = p.meritCoins >= nextCost;
      const badgeText =
        charm.maxLevel === 1
          ? maxed
            ? '✓ บูชาติดตัวแล้ว'
            : 'ยังไม่ครอบครอง'
          : `Lv.${lv} / ${charm.maxLevel}`;
      const card = document.createElement('div');
      card.className = `tamnak-item-card${lv > 0 ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="tamnak-item-head">
          <span class="tamnak-item-name">${charm.icon} ${charm.name}</span>
          <span class="tamnak-item-badge">${badgeText}</span>
        </div>
        <div class="tamnak-item-desc">${charm.desc}</div>
        <button type="button" class="tamnak-buy-btn" ${maxed || !canAfford ? 'disabled' : ''}>
          ${maxed ? '✓ ลงอาคมสูงสุดแล้ว' : `ยกขันครูบูชา • 🐚 ${nextCost} เบี้ยแก้`}
        </button>
      `;
      card.querySelector('button')!.addEventListener('click', () => {
        const res = this.profileMgr.buyCharm(charm.id);
        if (res.ok) {
          this.audio.playRitualChime();
          this.elShopQuote.textContent = `“ดีมากลูกหลาน... ${charm.name} จะคุ้มครองโยมติดตัวไปทุกคืนนับจากนี้!”`;
          this.renderLobbyUI();
          this.renderTamnakShopUI();
        }
      });
      this.elShopCharms.appendChild(card);
    }
  }

  private useHolyElixir(): void {
    if (this.state.phase !== 'playing' || this.elixirLeft <= 0 || this.isFainting || this.isJumpscaring) {
      return;
    }
    this.elixirLeft--;
    this.sanity = Math.min(100, this.sanity + 35);
    this.lowSanityWarned = false;
    this.audio.playRitualChime();
    this.updateCharmHud();
    this.showToast(
      `คุณพรมน้ำมนต์ปลอบขวัญ... จิตใจสงบนิ่งขึ้นทันที (+35% ขวัญ • เหลือ ${this.elixirLeft} ขวด)`,
      false
    );
    this.addLog('ใช้น้ำมนต์ปลอบขวัญฟื้นสติฉุกเฉิน (+35% ขวัญ)');
  }

  private syncSettingsUI(): void {
    const s = this.profileMgr.profile.settings;
    const sensPct = Math.round(s.sensitivity * 100);
    const masterPct = Math.round(s.masterVolume * 100);
    const ambPct = Math.round(s.ambienceVolume * 100);
    this.elOptSensitivity.value = String(sensPct);
    this.elValSensitivity.textContent = `${sensPct}%`;
    this.elOptMasterVol.value = String(masterPct);
    this.elValMasterVol.textContent = `${masterPct}%`;
    this.elOptAmbienceVol.value = String(ambPct);
    this.elValAmbienceVol.textContent = `${ambPct}%`;
    this.elOptLowGraphics.checked = s.lowGraphics;
  }

  private applySettings(): void {
    const s = this.profileMgr.profile.settings;
    this.audio.setMasterVolume(s.masterVolume);
    this.audio.setAmbienceVolume(s.ambienceVolume);
    const maxDpr = s.lowGraphics ? 0.85 : this.isTouchDevice ? 1.25 : 1.55;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    this.renderer.shadowMap.enabled = !s.lowGraphics;
    this.renderer.shadowMap.needsUpdate = true;
    this.tools.setShadowsEnabled(!s.lowGraphics);
    if (this.world) {
      this.world.rainParticles.visible = !s.lowGraphics;
      this.world.fireflyParticles.visible = !s.lowGraphics;
    }
  }

  // --- Co-op 4-Player Online Helpers & 3D Proximity Voice ---
  private async toggleMicrophone(): Promise<void> {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      this.stopVoiceRecognition();
      this.audio.detachLocalMic();
      this.net.setLocalVoiceStream(null);
      this.elBtnMicToggle.textContent = '🎙️ ไมค์: ปิด';
      this.elBtnMicToggle.classList.remove('mic-live', 'mic-talking');
      this.showToast('ปิดไมโครโฟนแล้ว', false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      this.showToast('เบราว์เซอร์นี้ไม่รองรับการใช้ไมโครโฟน', true);
      return;
    }
    try {
      await this.audio.init();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.micStream = stream;
      this.audio.attachLocalMic(stream);
      this.net.setLocalVoiceStream(stream);
      this.startVoiceRecognition();
      this.elBtnMicToggle.textContent = '🎙️ ไมค์: เปิด';
      this.elBtnMicToggle.classList.add('mic-live');
      this.showToast(
        'เปิดไมค์พูดคุย 3D แล้ว! เพื่อนจะได้ยินตามระยะ — ระวังอย่าส่งเสียงตอนผีออกล่า!',
        false
      );
    } catch {
      this.showToast('ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน — กรุณาอนุญาตสิทธิ์ไมค์ในเบราว์เซอร์', true);
    }
  }

  private handleCoopStatus(role: 'solo' | 'host' | 'client', code: string, statusText: string): void {
    const connected = role !== 'solo';
    this.elCoopDisconnectedRow.classList.toggle('hidden', connected);
    this.elCoopConnectedRow.classList.toggle('hidden', !connected);
    this.elCoopStatusLine.textContent = statusText;
    this.elMenuCoopStatus.textContent = statusText;
    if (connected) {
      this.elCoopRoomBadge.textContent = `🌐 ห้อง ${code}`;
      this.elHudCoopPill.textContent = `🌐 ${code} • ${Math.max(1, this.net.players.size)}/4`;
    }
    const active3d = this.state.phase === 'hub' || this.state.phase === 'playing';
    this.elBtnHubCopyInvite.classList.toggle('hidden', !connected || this.state.phase !== 'hub');
    this.elHudCoopPill.classList.toggle('hidden', !connected || !active3d);
    this.elCoopChatBox.classList.toggle('hidden', !(this.state.phase === 'playing' || (connected && this.state.phase === 'hub')));
    if (!connected) {
      this.clearAllRemoteAvatars();
      this.restoreNpcFriendsVisibility();
    }
  }

  private handleCoopRoster(players: CoopPlayerInfo[], diff?: DifficultyId, mapId?: MapId): void {
    let lobbyNeedsRefresh = false;
    if (diff && this.net.isClient()) {
      this.profileMgr.setDifficulty(diff);
      lobbyNeedsRefresh = true;
    }
    if (mapId && this.net.isClient()) {
      this.profileMgr.setMap(mapId);
      this.applyActiveMap(mapId);
      lobbyNeedsRefresh = true;
    }
    if (lobbyNeedsRefresh) {
      this.renderLobbyUI();
    }
    if (this.net.isConnected()) {
      this.elHudCoopPill.textContent = `🌐 ${this.net.roomCode} • ${players.length}/4`;
    }

    // Update 4-slot squad cards in Case Board
    const defaultNpcs: [string, string][] = [
      ['จัดย่าม', 'น้ำฟ้า'],
      ['เฝ้าของขลัง', 'บาส'],
      ['อ่านตำรา', 'มายด์'],
    ];
    this.elSquadSlots.innerHTML = '';
    for (let slot = 0; slot < 4; slot++) {
      const real = players.find((p) => p.slotIndex === slot);
      const card = document.createElement('div');
      if (real) {
        card.className = 'squad-slot filled';
        card.innerHTML = `
          <span class="slot-role">${real.isHost ? 'หัวหน้าห้อง' : `ผู้เล่น #${slot + 1}`}</span>
          <span class="slot-name">${real.name}${real.id === this.net.localId ? ' (คุณ)' : ''}</span>
        `;
      } else if (slot === 0 && !this.net.isConnected()) {
        card.className = 'squad-slot filled';
        card.innerHTML = `
          <span class="slot-role">หัวหน้าแก๊ง</span>
          <span class="slot-name" id="lobby-local-slot-name">${this.profileMgr.profile.playerName}</span>
        `;
      } else {
        const [role, name] = defaultNpcs[Math.max(0, slot - 1)];
        card.className = 'squad-slot npc';
        card.innerHTML = `<span class="slot-role">${role}</span><span class="slot-name">${name}</span>`;
      }
      this.elSquadSlots.appendChild(card);
    }

    // Sync 3D remote player avatars and hide replaced NPC slots
    const activeIds = new Set(players.filter((p) => p.id !== this.net.localId).map((p) => p.id));
    for (const [id, av] of this.remoteAvatars.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(av.group);
        this.audio.removeRemoteVoice(id);
        this.remoteAvatars.delete(id);
      }
    }
    for (const p of players) {
      if (p.id === this.net.localId) continue;
      if (!this.remoteAvatars.has(p.id)) {
        this.createRemoteAvatar(p);
      }
    }
    this.updateNpcVisibilityForCoop(players.length);
  }

  private updateNpcVisibilityForCoop(realPlayerCount: number): void {
    if (!this.world) return;
    // Hide NPCs starting from slot 0 as real teammates join!
    const hideCount = Math.max(0, realPlayerCount - 1);
    this.world.tamnakFriends.forEach((f, idx) => {
      f.group.visible = idx >= hideCount;
    });
    this.world.friends.forEach((f, idx) => {
      f.group.visible = idx >= hideCount;
    });
  }

  private restoreNpcFriendsVisibility(): void {
    if (!this.world) return;
    this.world.tamnakFriends.forEach((f) => (f.group.visible = true));
    this.world.friends.forEach((f) => (f.group.visible = true));
  }

  private clearAllRemoteAvatars(): void {
    for (const [id, av] of this.remoteAvatars.entries()) {
      this.scene.remove(av.group);
      this.audio.removeRemoteVoice(id);
    }
    this.remoteAvatars.clear();
  }

  private createNameplateSprite(name: string, subtle = false): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = subtle ? 'rgba(32, 12, 10, 0.8)' : 'rgba(14, 10, 8, 0.78)';
    ctx.beginPath();
    ctx.roundRect(8, 10, 240, 44, 12);
    ctx.fill();
    ctx.strokeStyle = subtle ? 'rgba(220, 96, 82, 0.75)' : 'rgba(240, 194, 104, 0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = subtle ? '#ffd5cc' : '#fff2d2';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 18), 128, 32);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    sprite.scale.set(1.05, 0.26, 1);
    sprite.position.set(0, 2.02, 0);
    return sprite;
  }

  private createRemoteAvatar(info: CoopPlayerInfo): void {
    if (!this.world) return;
    const group = new THREE.Group();
    const bodyRoot = new THREE.Group();
    const tpl = this.world.friendModelTemplates[info.slotIndex % this.world.friendModelTemplates.length];
    if (tpl) {
      const clone = tpl.clone();
      clone.position.set(0, 0, 0);
      bodyRoot.add(clone);
    } else {
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 1.0, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x6b7c8e, roughness: 0.85 })
      );
      body.position.y = 0.85;
      bodyRoot.add(body);
    }
    group.add(bodyRoot);

    // Floating Thai nameplate above teammate's head
    group.add(this.createNameplateSprite(info.name));

    // Real 3D warm lantern carried by teammate so you see their light moving through dark rooms!
    const light = new THREE.PointLight(0xffbc66, 5.5, 13, 1.3);
    light.position.set(0.22, 1.15, 0.32);
    group.add(light);

    group.position.set(info.x, 0.08, info.z);
    this.scene.add(group);
    this.remoteAvatars.set(info.id, {
      group,
      bodyRoot,
      light,
      targetPos: new THREE.Vector3(info.x, 0.08, info.z),
      targetYaw: info.yaw,
      slotIndex: info.slotIndex,
      spectator: info.spectator,
      walkPhase: Math.random() * Math.PI * 2,
      stepTimer: 0.25,
    });
  }

  private spawnFallenBody(msg: {
    id: string;
    name: string;
    slotIndex: number;
    x: number;
    z: number;
    yaw: number;
  }): void {
    if (!this.world) return;
    const fallen = new THREE.Group();
    const tpl = this.world.friendModelTemplates[msg.slotIndex % this.world.friendModelTemplates.length];
    if (tpl) {
      const clone = tpl.clone();
      clone.rotation.set(-Math.PI / 2, 0, 0);
      clone.position.set(0, 0.2, 0);
      fallen.add(clone);
    } else {
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.95, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.92 })
      );
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.22;
      fallen.add(body);
    }

    // Dim fallen oil lantern lying beside the unconscious teammate!
    const lanternMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a1f16, roughness: 0.85, metalness: 0.35 })
    );
    lanternMesh.rotation.z = Math.PI / 2.2;
    lanternMesh.position.set(0.45, 0.14, 0.3);
    fallen.add(lanternMesh);

    const emberLight = new THREE.PointLight(0x9e4c1d, 0.95, 3.2, 1.8);
    emberLight.position.set(0.45, 0.28, 0.3);
    fallen.add(emberLight);

    const tag = this.createNameplateSprite(`💀 ${msg.name} (หมดสติ)`, true);
    tag.position.set(0, 0.85, 0);
    fallen.add(tag);

    fallen.position.set(msg.x, 0.08, msg.z);
    fallen.rotation.y = msg.yaw;
    this.fallenBodiesGroup.add(fallen);
  }

  private handleRemotePlayerState(msg: {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    phase: 'hub' | 'playing';
    lanternLit: boolean;
    alive: boolean;
    spectator: boolean;
  }): void {
    const av = this.remoteAvatars.get(msg.id);
    if (!av) return;
    av.targetPos.set(msg.x, msg.spectator ? 0.45 : 0.08, msg.z);
    av.targetYaw = msg.yaw + Math.PI;
    av.spectator = msg.spectator;
    av.light.intensity = msg.phase === 'playing' && msg.lanternLit && !msg.spectator ? 5.5 : 0;
    const samePhase =
      (this.state.phase === 'hub' && msg.phase === 'hub') ||
      (this.state.phase !== 'hub' && msg.phase === 'playing');
    const canSeeGhostlyFriend = this.isSpectator || this.state.players.local.isUsingMirror;
    av.group.visible = samePhase && (msg.alive || (msg.spectator && canSeeGhostlyFriend));
  }

  private updateRemoteAvatars(dt: number, time: number): void {
    const alpha = Math.min(1, dt * 12);
    for (const [peerId, av] of this.remoteAvatars.entries()) {
      const prevX = av.group.position.x;
      const prevZ = av.group.position.z;
      av.group.position.lerp(av.targetPos, alpha);

      // Smooth angular interpolation
      let diff = av.targetYaw - av.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      av.group.rotation.y += diff * alpha;

      // Feature #4: Procedural walking bob, shoulder sway & 3D spatial footsteps!
      const moveDist = Math.hypot(av.group.position.x - prevX, av.group.position.z - prevZ);
      const speed = moveDist / Math.max(0.008, dt);

      if (av.spectator) {
        // Gentle ghostly float for fallen spectator teammates
        av.bodyRoot.position.y = Math.sin(time * 2.4 + av.slotIndex) * 0.1;
        av.bodyRoot.rotation.z = Math.sin(time * 1.4) * 0.04;
        av.bodyRoot.rotation.x = 0.06;
      } else if (speed > 0.25) {
        const strideRate = speed > 3.2 ? 12.5 : 8.8;
        av.walkPhase += dt * strideRate;
        av.bodyRoot.position.y = Math.abs(Math.sin(av.walkPhase)) * 0.055;
        av.bodyRoot.rotation.z = THREE.MathUtils.lerp(
          av.bodyRoot.rotation.z,
          Math.sin(av.walkPhase) * 0.045,
          Math.min(1, dt * 14)
        );
        av.bodyRoot.rotation.x = THREE.MathUtils.lerp(av.bodyRoot.rotation.x, 0.055, Math.min(1, dt * 10));

        // 3D spatial footsteps when teammate walks nearby!
        if (av.group.visible) {
          av.stepTimer -= dt;
          if (av.stepTimer <= 0) {
            av.stepTimer = speed > 3.2 ? 0.34 : 0.48;
            this.audio.playSpatial(
              'footstep',
              av.group.position.x,
              av.group.position.z,
              this.playerPos.x,
              this.playerPos.z,
              16,
              0.42,
              0.28,
              0.96 + (av.slotIndex % 3) * 0.06
            );
          }
        }
      } else {
        // Subtle idle breathing bob
        av.bodyRoot.position.y = THREE.MathUtils.lerp(
          av.bodyRoot.position.y,
          Math.sin(time * 2.0 + av.slotIndex) * 0.012,
          Math.min(1, dt * 8)
        );
        av.bodyRoot.rotation.z = THREE.MathUtils.lerp(av.bodyRoot.rotation.z, 0, Math.min(1, dt * 8));
        av.bodyRoot.rotation.x = THREE.MathUtils.lerp(av.bodyRoot.rotation.x, 0, Math.min(1, dt * 8));
      }

      // Sync 3D HRTF proximity voice position to teammate's live world coordinates!
      this.audio.updateRemoteVoicePos(
        peerId,
        av.group.position.x,
        1.5,
        av.group.position.z,
        av.group.visible || !av.spectator
      );
    }
  }

  private appendCoopChat(sender: string, text: string, isLocal: boolean): void {
    const row = document.createElement('div');
    row.className = 'coop-chat-msg';
    row.innerHTML = `<strong>${sender}:</strong> ${text.replace(/</g, '&lt;')}`;
    this.elCoopChatFeed.appendChild(row);
    while (this.elCoopChatFeed.children.length > 24) {
      this.elCoopChatFeed.removeChild(this.elCoopChatFeed.firstChild!);
    }
    this.elCoopChatFeed.scrollTop = this.elCoopChatFeed.scrollHeight;
    if (!isLocal && sender !== 'ระบบ') {
      this.audio.playRitualChime();
    }
  }

  private enterSpectatorMode(reason: 'caught' | 'fainted'): void {
    this.isSpectator = true;
    this.isJumpscaring = false;
    this.isFainting = false;
    this.hidingWardrobe = null;
    this.tools.lanternLit = false;
    this.tools.handGroup.visible = false;
    this.tools.leftHandGroup.visible = false;
    this.elJumpscareOverlay.classList.remove('active');
    this.elFaintOverlay.classList.remove('active');
    this.elHuntOverlay.classList.remove('active');
    this.elPanicOverlay.classList.remove('active');
    this.elWardrobeOverlay.classList.remove('active');
    this.elSpectatorBanner.classList.remove('hidden');
    this.elHotbar.classList.add('hidden');
    this.elSanityBox.classList.add('hidden');

    // Leave unconscious fallen body at exact spot of collapse & broadcast to teammates!
    const localSlot = this.net.players.get(this.net.localId)?.slotIndex ?? 0;
    const fallPayload = {
      id: this.net.localId,
      name: this.profileMgr.profile.playerName,
      slotIndex: localSlot,
      x: this.playerPos.x,
      z: this.playerPos.z,
      yaw: this.yaw,
    };
    this.spawnFallenBody(fallPayload);
    this.net.send({ type: 'player_fallen', ...fallPayload });

    this.showToast(
      reason === 'caught'
        ? 'คุณถูกผีเล่นงานแล้ว — เข้าสู่โหมดวิญญาณ สามารถลอยดูเพื่อนร่วมทีมสืบสวนต่อได้!'
        : 'คุณขวัญกระเจิงหมดสติ — เข้าสู่โหมดวิญญาณ เฝ้าดูเพื่อนที่เหลือต่อไป!',
      true
    );
    this.net.sendChat('ระบบ', `${this.profileMgr.profile.playerName} สิ้นท่าหมดสติแล้ว กำลังลอยเฝ้าดูเพื่อนในโหมดวิญญาณ...`);
  }

  private renderLobbyUI(): void {
    const p = this.profileMgr.profile;

    // Name input & local squad slot
    if (document.activeElement !== this.elLobbyNameInput) {
      this.elLobbyNameInput.value = p.playerName;
    }
    if (document.activeElement !== this.elMenuNameInput) {
      this.elMenuNameInput.value = p.playerName;
    }
    this.elLobbyLocalSlotName.textContent = p.playerName;
    this.elMenuStatCoins.textContent = `🐚 ${p.meritCoins} เบี้ยแก้`;
    this.elMenuStatBestiary.textContent = `📖 ${p.discoveredGhosts.length}/${GHOSTS.length} ตน`;

    // Stats bar
    const elCoins = document.getElementById('stat-coins');
    const elNights = document.getElementById('stat-nights');
    const elWins = document.getElementById('stat-wins');
    const elStreak = document.getElementById('stat-streak');
    const elBestiary = document.getElementById('stat-bestiary');
    const elBestiaryBtnCount = document.getElementById('btn-bestiary-count');

    if (elCoins) elCoins.textContent = `🐚 ${p.meritCoins}`;
    if (elNights) elNights.textContent = `${p.nightsPlayed} คืน`;
    if (elWins) elWins.textContent = `${p.nightsWon} คืน`;
    if (elStreak) elStreak.textContent = `${p.currentStreak}`;
    if (elBestiary) elBestiary.textContent = `${p.discoveredGhosts.length} / ${GHOSTS.length} ตน`;
    if (elBestiaryBtnCount) elBestiaryBtnCount.textContent = `${p.discoveredGhosts.length}/${GHOSTS.length}`;

    // Map selector cards (Map #1 Haunted House vs Map #2 Abandoned Temple & Crematorium)
    this.elLobbyMapList.innerHTML = '';
    for (const m of MAPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lobby-option-card${p.selectedMap === m.id ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="lobby-opt-top">
          <span class="lobby-opt-title">${m.icon} ${m.name}</span>
          <span class="lobby-opt-badge">${m.badge}</span>
        </div>
        <div class="lobby-opt-desc">${m.subtitle}</div>
      `;
      btn.addEventListener('click', () => {
        if (this.net.isClient()) {
          this.showToast('หัวหน้าห้องเป็นผู้เลือกสถานที่สำหรับทีม', false);
          return;
        }
        this.profileMgr.setMap(m.id);
        this.applyActiveMap(m.id);
        if (this.net.isHost()) {
          this.net.setHostConfig(this.profileMgr.profile.difficulty, m.id);
        }
        this.renderLobbyUI();
      });
      this.elLobbyMapList.appendChild(btn);
    }

    // Loadout cards
    this.elLobbyLoadoutList.innerHTML = '';
    for (const lo of LOADOUTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lobby-option-card${p.loadout === lo.id ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="lobby-opt-top">
          <span class="lobby-opt-title">${lo.icon} ${lo.name}</span>
          <span class="lobby-opt-badge">${lo.shortPerk}</span>
        </div>
        <div class="lobby-opt-desc">${lo.desc}</div>
      `;
      btn.addEventListener('click', () => {
        this.profileMgr.setLoadout(lo.id);
        this.renderLobbyUI();
      });
      this.elLobbyLoadoutList.appendChild(btn);
    }

    // Difficulty cards
    this.elLobbyDifficultyList.innerHTML = '';
    for (const d of DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lobby-option-card${p.difficulty === d.id ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="lobby-opt-top">
          <span class="lobby-opt-title">${d.name}</span>
          <span class="lobby-opt-badge diff-${d.id}">${d.badge}</span>
        </div>
        <div class="lobby-opt-desc">${d.desc}</div>
      `;
      btn.addEventListener('click', () => {
        if (this.net.isClient()) {
          this.showToast('หัวหน้าห้องเป็นผู้เลือกระดับความยากสำหรับทีม', false);
          return;
        }
        this.profileMgr.setDifficulty(d.id);
        if (this.net.isHost()) {
          this.net.setHostConfig(d.id, this.profileMgr.profile.selectedMap);
        }
        this.renderLobbyUI();
      });
      this.elLobbyDifficultyList.appendChild(btn);
    }
  }

  private renderBestiaryUI(): void {
    const p = this.profileMgr.profile;
    const unlockedCount = p.discoveredGhosts.length;
    const pct = Math.round((unlockedCount / GHOSTS.length) * 100);

    const elProgText = document.getElementById('bestiary-progress-text');
    const elProgFill = document.getElementById('bestiary-progress-fill');
    const elPlayed = document.getElementById('bstat-played');
    const elSurvived = document.getElementById('bstat-survived');
    const elWon = document.getElementById('bstat-won');
    const elBest = document.getElementById('bstat-best');

    if (elProgText) elProgText.textContent = `${unlockedCount} / ${GHOSTS.length} ตน`;
    if (elProgFill) elProgFill.style.width = `${pct}%`;
    if (elPlayed) elPlayed.textContent = `${p.nightsPlayed}`;
    if (elSurvived) elSurvived.textContent = `${p.nightsSurvived}`;
    if (elWon) elWon.textContent = `${p.nightsWon}`;
    if (elBest) elBest.textContent = `${p.bestStreak}`;

    this.elBestiaryGrid.innerHTML = '';
    for (const ghost of GHOSTS) {
      const unlocked = p.discoveredGhosts.includes(ghost.id);
      const card = document.createElement('article');
      card.className = `bestiary-entry${unlocked ? '' : ' locked'}`;
      if (unlocked) {
        const evHtml = ghost.evidence
          .map((eid) => `<span class="bestiary-ev-tag">${getEvidenceById(eid).shortName}</span>`)
          .join('');
        card.innerHTML = `
          <div class="bestiary-entry-head">
            <span class="bestiary-entry-name">${ghost.name}</span>
            <span class="bestiary-status-pill">✓ บันทึกแล้ว</span>
          </div>
          <div class="bestiary-entry-title">${ghost.title}</div>
          <p class="bestiary-entry-lore">${ghost.lore}</p>
          <div class="bestiary-entry-hint">${ghost.behaviorHint}</div>
          <div class="bestiary-ev-row">${evHtml}</div>
        `;
      } else {
        card.innerHTML = `
          <div class="bestiary-entry-head">
            <span class="bestiary-entry-name">??? (ยังไม่เปิดเผย)</span>
            <span class="bestiary-status-pill">🔒 ล็อกอยู่</span>
          </div>
          <div class="bestiary-entry-title">${ghost.title}</div>
          <p class="bestiary-entry-lore">ระบุชนิดดวงวิญญาณตนนี้ให้ถูกต้องในคืนล่าท้าผี เพื่อปลดล็อกประวัติตำนานและหลักฐานอาถรรพ์ทั้งหมด</p>
          <div class="bestiary-ev-row">
            <span class="bestiary-ev-tag">???</span>
            <span class="bestiary-ev-tag">???</span>
            <span class="bestiary-ev-tag">???</span>
          </div>
        `;
      }
      this.elBestiaryGrid.appendChild(card);
    }
  }

  private bindTouchControls(): void {
    // Auto-enable touch HUD on first touch event (supports hybrid laptops & mobile devtools)
    window.addEventListener(
      'touchstart',
      () => {
        if (!this.isTouchDevice) {
          this.enableTouchMode();
        }
      },
      { passive: true }
    );

    const maxRadius = 40;
    const updateKnob = (clientX: number, clientY: number) => {
      const rect = this.elJoystickZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joyX = dx / maxRadius;
      this.joyY = -dy / maxRadius; // up is forward (+1)
      this.elJoystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    };

    // Left virtual joystick
    this.elJoystickZone.addEventListener(
      'touchstart',
      (e) => {
        if (this.state.phase !== 'playing' && this.state.phase !== 'hub') return;
        e.preventDefault();
        e.stopPropagation();
        const t = e.changedTouches[0];
        if (!t) return;
        this.joystickTouchId = t.identifier;
        updateKnob(t.clientX, t.clientY);
      },
      { passive: false }
    );

    this.elJoystickZone.addEventListener(
      'touchmove',
      (e) => {
        if (this.joystickTouchId === null) return;
        e.preventDefault();
        e.stopPropagation();
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === this.joystickTouchId) {
            updateKnob(t.clientX, t.clientY);
            break;
          }
        }
      },
      { passive: false }
    );

    const endJoystick = (e: TouchEvent) => {
      if (this.joystickTouchId === null) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.joystickTouchId) {
          this.joystickTouchId = null;
          this.joyX = 0;
          this.joyY = 0;
          this.elJoystickKnob.style.transform = 'translate(0px, 0px)';
          break;
        }
      }
    };
    this.elJoystickZone.addEventListener('touchend', endJoystick, { passive: true });
    this.elJoystickZone.addEventListener('touchcancel', endJoystick, { passive: true });

    // Touch-drag anywhere on canvas to look around (multi-touch friendly!)
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (this.state.phase !== 'playing' && this.state.phase !== 'hub') return;
        e.preventDefault();
        for (const t of Array.from(e.changedTouches)) {
          if (this.lookTouchId === null && t.identifier !== this.joystickTouchId) {
            this.lookTouchId = t.identifier;
            this.lookLastX = t.clientX;
            this.lookLastY = t.clientY;
            break;
          }
        }
      },
      { passive: false }
    );

    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if ((this.state.phase !== 'playing' && this.state.phase !== 'hub') || this.lookTouchId === null) return;
        e.preventDefault();
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === this.lookTouchId) {
            const dx = t.clientX - this.lookLastX;
            const dy = t.clientY - this.lookLastY;
            this.lookLastX = t.clientX;
            this.lookLastY = t.clientY;
            const ts = this.profileMgr.profile.settings.sensitivity;
            this.yaw -= dx * 0.0052 * ts;
            this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0042 * ts, -1.2, 1.2);
            break;
          }
        }
      },
      { passive: false }
    );

    const endLook = (e: TouchEvent) => {
      if (this.lookTouchId === null) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
      }
    };
    this.canvas.addEventListener('touchend', endLook, { passive: true });
    this.canvas.addEventListener('touchcancel', endLook, { passive: true });

    // Mobile action buttons
    this.elBtnMobileUse.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.state.phase === 'playing') {
        this.useActiveTool();
      }
    });

    this.elBtnMobileInteract.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.state.phase === 'playing' || this.state.phase === 'hub') {
        this.handleInteract();
      }
    });

    this.elBtnMobileMirror.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.state.phase !== 'playing') return;
      this.mobileMirrorActive = !this.mobileMirrorActive;
      this.elBtnMobileMirror.classList.toggle('active', this.mobileMirrorActive);
      this.audio.playRitualChime();
      this.updateHotbarUI();
    });

    this.elBtnMobileLegs.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.state.phase !== 'playing' || this.isFainting || this.isJumpscaring) return;
      this.toggleBetweenLegs();
    });
  }

  private toggleBetweenLegs(): void {
    this.isBetweenLegs = !this.isBetweenLegs;
    this.elBtnMobileLegs.classList.toggle('active', this.isBetweenLegs);
    this.audio.playRitualChime();
    if (this.isBetweenLegs) {
      this.showToast('ก้มมองลอดหว่างขา (กลับหัว 180°) — เห็นร่างวิญญาณไวขึ้น แต่ขวัญจะลดเร็วมาก!', true);
    }
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      if (!this.pointerLocked && !this.isTouchDevice && this.state.phase === 'playing' && !this.isJumpscaring) {
        this.setPhase('paused');
      }
    });

    document.addEventListener('mousemove', (e) => {
      const canLook =
        (this.state.phase === 'playing' && !this.isJumpscaring) ||
        (this.state.phase === 'hub' && !this.hubModalOpen);
      if (!canLook || !this.pointerLocked) return;
      const sens = 0.0022 * this.profileMgr.profile.settings.sensitivity;
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.25, 1.25);
    });

    document.addEventListener('mousedown', (e) => {
      if (this.state.phase !== 'playing' || this.isJumpscaring) return;
      if (!this.pointerLocked || e.target !== this.canvas) return;
      if (e.button === 0) {
        this.useActiveTool();
      } else if (e.button === 2) {
        this.mirrorHeldRight = true;
      }
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        this.mirrorHeldRight = false;
      }
    });

    document.addEventListener('contextmenu', (e) => {
      if (this.state.phase === 'playing' || this.state.phase === 'hub') e.preventDefault();
    });

    document.addEventListener('keydown', (e) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        if (e.code === 'Escape') {
          document.activeElement.blur();
        }
        return;
      }

      if (
        e.code === 'KeyT' &&
        (this.state.phase === 'playing' || (this.net.isConnected() && this.state.phase === 'hub'))
      ) {
        e.preventDefault();
        if (document.pointerLockElement === this.canvas) {
          document.exitPointerLock();
        }
        this.elCoopChatInput.focus();
        return;
      }

      this.keys.add(e.code);

      if (e.code === 'KeyJ' || e.code === 'Tab') {
        if (this.state.phase === 'playing' && !this.isJumpscaring) {
          e.preventDefault();
          this.openJournal();
        } else if (this.state.phase === 'journal') {
          e.preventDefault();
          this.closeJournal();
        }
        return;
      }

      if (e.code === 'Escape') {
        if (!this.elTamnakShop.classList.contains('hidden')) {
          this.closeTamnakShop();
          return;
        }
        if (!this.elGuideModal.classList.contains('hidden')) {
          this.elGuideModal.classList.add('hidden');
          return;
        }
        if (!this.elSettings.classList.contains('hidden')) {
          this.elSettings.classList.add('hidden');
          return;
        }
        if (!this.elBestiary.classList.contains('hidden')) {
          this.elBestiary.classList.add('hidden');
          if (this.state.phase === 'hub') {
            this.hubModalOpen = false;
            this.lockPointer();
          }
          return;
        }
        if (this.state.phase === 'journal') {
          this.closeJournal();
        } else if (this.state.phase === 'ouija') {
          this.setPhase('playing');
          this.lockPointer();
        } else if (this.state.phase === 'paused') {
          this.setPhase('playing');
          this.lockPointer();
        }
        return;
      }

      if (this.state.phase === 'hub' && !this.hubModalOpen) {
        if (e.code === 'KeyE') {
          this.handleInteract();
        }
        return;
      }

      if (this.state.phase !== 'playing') return;

      if (e.code.startsWith('Digit')) {
        const num = Number(e.code.replace('Digit', ''));
        if (num >= 1 && num <= 6) {
          this.selectTool(TOOL_ORDER[num - 1]);
        }
      } else if (e.code === 'KeyE') {
        this.handleInteract();
      } else if (e.code === 'KeyF') {
        this.useActiveTool();
      } else if (e.code === 'KeyH') {
        this.useHolyElixir();
      } else if (e.code === 'KeyC') {
        if (!this.isFainting) this.toggleBetweenLegs();
      }
    });

    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private selectTool(tool: ToolId): void {
    this.tools.setActiveTool(tool);
    if (tool !== 'mirror') {
      this.mirrorToggleTool = false;
    }
    this.updateHotbarUI();
  }

  private useActiveTool(): void {
    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const placePos = this.playerPos.clone().addScaledVector(forward, 1.15);
    const targetRoom = getRoomAt(placePos.x, placePos.z, this.playerPos.y).id;

    switch (this.tools.activeTool) {
      case 'lantern': {
        this.tools.lanternLit = !this.tools.lanternLit;
        this.audio.playRitualChime();
        this.showToast(this.tools.lanternLit ? 'จุดไฟตะเกียงน้ำมันแล้ว' : 'ดับไฟตะเกียง (ระวังความมืด!)', false);
        this.advanceTutorialStep(2);
        break;
      }
      case 'incense': {
        if (this.tools.placeIncense(placePos, targetRoom)) {
          this.audio.playRitualChime();
          this.showToast('ปักธูป 3 ดอกลงพื้นแล้ว — สังเกตควันและปลายธูปให้ดี', false);
          if (this.net.isConnected()) {
            this.net.send({ type: 'tool_placed', tool: 'incense', x: placePos.x, y: placePos.y, z: placePos.z, roomId: targetRoom });
          }
          if (targetRoom === this.ghostCtrl.hauntedRoom.id) {
            this.toolsPlacedInHaunted++;
            if (this.toolsPlacedInHaunted >= 2) this.completeBonusObjective('place_two');
          }
          if (targetRoom !== 'yard') this.advanceTutorialStep(3);
        } else {
          this.showToast('ธูปหมดแล้ว! (ลองเช็กบนโต๊ะหน้าบ้าน)', false);
        }
        break;
      }
      case 'holy_water': {
        if (this.tools.placeHolyWater(placePos, targetRoom)) {
          this.audio.playRitualChime();
          this.showToast('วางขันน้ำมนต์แล้ว — คอยดูว่าน้ำเดือดหรือเปลี่ยนสีหรือไม่', false);
          if (this.net.isConnected()) {
            this.net.send({ type: 'tool_placed', tool: 'holy_water', x: placePos.x, y: placePos.y, z: placePos.z, roomId: targetRoom });
          }
          if (targetRoom === this.ghostCtrl.hauntedRoom.id) {
            this.toolsPlacedInHaunted++;
            if (this.toolsPlacedInHaunted >= 2) this.completeBonusObjective('place_two');
          }
          if (targetRoom !== 'yard') this.advanceTutorialStep(3);
        } else {
          this.showToast('ไม่มีขันน้ำมนต์เหลือแล้ว! (ลองเช็กบนโต๊ะหน้าบ้าน)', false);
        }
        break;
      }
      case 'powder': {
        if (this.tools.placePowder(placePos, targetRoom)) {
          this.audio.playRitualChime();
          this.showToast('โรยแป้งฝุ่นและข้าวสารเสกไว้บนพื้นแล้ว', false);
          if (this.net.isConnected()) {
            this.net.send({ type: 'tool_placed', tool: 'powder', x: placePos.x, y: placePos.y, z: placePos.z, roomId: targetRoom });
          }
          if (targetRoom !== 'yard') this.advanceTutorialStep(3);
        } else {
          this.showToast('แป้งและข้าวสารเสกหมดแล้ว!', false);
        }
        break;
      }
      case 'mirror': {
        this.mirrorToggleTool = !this.mirrorToggleTool;
        this.audio.playRitualChime();
        break;
      }
      case 'yant': {
        if (this.ghostCtrl.isHunting && this.tools.counts.yant > 0) {
          this.tools.counts.yant--;
          this.ghostCtrl.repelHunt(this.world, this.audio);
          this.elHuntOverlay.classList.remove('active');
          this.showToast('คุณชูผ้ายันต์ท่องคาถา! วิญญาณร้ายกรีดร้องถอยหนี ประตูหน้าปลดล็อกแล้ว!', false);
          this.addLog('ใช้ผ้ายันต์ขับไล่ผีขณะออกล่าสำเร็จ');
          this.completeBonusObjective('repel_hunt');
          this.triggerHaptic([40, 30, 80]);
        } else if (this.tools.placeYant(placePos)) {
          this.audio.playRitualChime();
          this.showToast('วางผ้ายันต์ลงพื้นเพื่อกางเขตป้องกันอาถรรพ์แล้ว', false);
          if (this.net.isConnected()) {
            this.net.send({ type: 'tool_placed', tool: 'yant', x: placePos.x, y: placePos.y, z: placePos.z, roomId: targetRoom });
          }
        } else {
          this.showToast('ผ้ายันต์หมดแล้ว!', false);
        }
        break;
      }
    }
    this.updateHotbarUI();
  }

  private handleInteract(): void {
    if (!this.currentInteractTarget || this.isFainting || this.isSpectator) return;

    if (this.currentInteractTarget.type === 'door' && this.currentInteractTarget.id) {
      const door = this.world.doors.find((d) => d.id === this.currentInteractTarget?.id);
      if (door) {
        if (door.lockedForHunt) {
          this.audio.play('lock_rattle', 0.92);
          this.showToast(
            'ประตูหน้าบ้านถูกล็อกแน่นด้วยแรงอาถรรพ์! เปิดไม่ออก — รีบหนีเข้าห้องอื่นแล้วดับตะเกียง!',
            true
          );
          return;
        }
        door.isOpen = !door.isOpen;
        this.audio.play(Math.random() < 0.5 ? 'lone_door' : 'door_creak', 0.72);
        if (this.net.isConnected()) {
          this.net.send({ type: 'door_toggle', doorId: door.id, isOpen: door.isOpen });
        }
      }
    } else if (this.currentInteractTarget.type === 'monk_guide') {
      const def = TUTORIAL_STEPS[this.tutorialStep];
      this.audio.playRitualChime();
      this.showToast(`หลวงพี่: ${def.dialogue}`, false);
    } else if (this.currentInteractTarget.type === 'friend' && this.currentInteractTarget.id) {
      const friend = this.world.friends.find((f) => f.id === this.currentInteractTarget?.id);
      if (friend) {
        const line = friend.lines[friend.lineIndex % friend.lines.length];
        friend.lineIndex++;
        this.showToast(line, false);
      }
    } else if (this.currentInteractTarget.type === 'spirit_house') {
      if (!this.enteredHouseOnce && !this.prayedBeforeEntering) {
        this.prayedBeforeEntering = true;
        this.blessingTimer = 90;
        this.audio.playRitualChime();
        this.showToast(
          'คุณพนมมือไหว้ขอขมาเจ้าที่ก่อนเข้าบ้าน! ได้รับบัฟ “เจ้าที่คุ้มครอง” ขวัญลดช้าลง 90 วินาที',
          false
        );
        this.addLog('ไหว้ขอขมาศาลพระภูมิก่อนเข้าเรือน (เจ้าที่คุ้มครอง)');
      } else if (this.spiritPrayLeft > 0) {
        this.spiritPrayLeft--;
        this.sanity = Math.min(100, this.sanity + 30);
        this.lowSanityWarned = false;
        this.audio.playRitualChime();
        this.showToast(
          `คุณพนมมือไหว้ศาลพระภูมิ... จิตใจสงบลง ขวัญฟื้นคืน +30% (เหลือ ${this.spiritPrayLeft} ครั้ง)`,
          false
        );
      } else {
        this.showToast('ธูปเทียนหน้าศาลมอดลงแล้ว — พักยืนรอที่ลานศาลเพื่อให้ขวัญค่อยๆ ฟื้นแทน', false);
      }
      this.advanceTutorialStep(0);
    } else if (this.currentInteractTarget.type === 'ouija') {
      if (this.ouijaBroken) {
        this.showToast('ถ้วยแก้วแตกเป็นเสี่ยงๆ แล้ว... ใช้งานกระดานผีถ้วยแก้วไม่ได้อีก', true);
        return;
      }
      if (this.ghostCtrl.isHunting || this.ghostCtrl.huntWarningActive) {
        this.showToast('ตอนนี้ผีกำลังพิโรธ! ไม่ใช่เวลาเล่นผีถ้วยแก้ว!', true);
        return;
      }
      this.elOuijaAnswer.textContent = 'ถ้วยแก้วสั่นไหวเบาๆ รอรับคำถาม...';
      this.setPhase('ouija');
    } else if (this.currentInteractTarget.type === 'ghost_jar') {
      if (this.ghostJarSealed) {
        this.showToast('ผ้ายันต์บนหม้อแม่นาคสะกดพลังอาถรรพ์ไปหมดแล้ว (ใช้ได้ 1 ครั้งต่อคืน)', false);
        return;
      }
      this.ghostJarSealed = true;
      this.ghostCtrl.sealInGhostJar(this.world, this.audio);
      this.elHuntOverlay.classList.remove('active');
      this.sanity = Math.min(100, this.sanity + 15);
      this.world.ghostJarLight.color.setHex(0xf2c96b);
      this.world.ghostJarLight.intensity = 1.6;
      this.showToast(
        'คุณบริกรรมคาถาสะกดวิญญาณลงหม้อแม่นาค! พลังอาถรรพ์ถูกกดให้นิ่ง 45 วินาที (+15% ขวัญ)',
        false
      );
      this.addLog('บริกรรมคาถาสะกดวิญญาณลงหม้อแม่นาค (ผีสงบ 45 วิ)');
    } else if (this.currentInteractTarget.type === 'radio') {
      this.world.radioOn = !this.world.radioOn;
      if (this.net.isConnected()) {
        this.net.send({ type: 'radio_toggle', isOn: this.world.radioOn });
      }
      this.audio.playRitualChime();
      this.showToast(
        this.world.radioOn ? 'เปิดวิทยุทรานซิสเตอร์เก่า...' : 'ปิดวิทยุทรานซิสเตอร์เก่าแล้ว',
        false
      );
    } else if (this.currentInteractTarget.type === 'wardrobe') {
      if (this.hidingWardrobe) {
        this.exitWardrobe();
      } else {
        const w = this.world.wardrobes.find((item) => item.id === this.currentInteractTarget?.id);
        if (w) this.enterWardrobe(w);
      }
    } else if (this.currentInteractTarget.type === 'buddha_altar') {
      if (this.buddhaPrayed) {
        this.showToast('คุณกราบไหว้พระไม้สักไปแล้วในคืนนี้', false);
        return;
      }
      this.buddhaPrayed = true;
      const highWrath =
        !this.isTutorial &&
        (this.state.ghostId === 'phi_tai_hong' ||
          this.state.ghostId === 'phi_pop' ||
          (this.profileMgr.profile.difficulty === 'nightmare' && Math.random() < 0.5));
      if (highWrath) {
        this.altarCandlesSnuffed = true;
        if (this.world.altarUnderLight) this.world.altarUnderLight.intensity = 0;
        this.audio.play('window_slam', 0.94);
        this.audio.play('creepy_laugh', 0.85);
        this.sanity = Math.max(4, this.sanity - 10);
        this.elDamageFlash.classList.add('flash');
        setTimeout(() => this.elDamageFlash.classList.remove('flash'), 280);
        this.showToast(
          'วูบ!! เทียนหน้าหิ้งพระดับพรึบลงต่อหน้าพร้อมเสียงหัวเราะเย็นเยือก! แรงอาฆาตของผีแรงเกินหิ้งพระจะต้าน (-10% ขวัญ)',
          true
        );
        this.addLog('ไหว้พระในห้องพระแต่เทียนหน้าหิ้งดับพรึบลงเอง! (แรงอาฆาตสูง)');
      } else {
        this.sanity = Math.min(100, this.sanity + 22);
        this.lowSanityWarned = false;
        this.ghostCtrl.delayHuntCooldown(25);
        this.audio.playRitualChime();
        this.showToast(
          'คุณพนมมือกราบพระไม้สักในห้องพระ... จิตใจสงบลง (+22% ขวัญ • ชะลอผีออกล่า 25 วิ)',
          false
        );
        this.addLog('กราบไหว้พระไม้สักในห้องพระ (+22% ขวัญ • ชะลอ Hunt 25 วิ)');
      }
    } else if (
      this.currentInteractTarget.type === 'pickup_tool' &&
      this.currentInteractTarget.toolType !== undefined &&
      this.currentInteractTarget.toolIndex !== undefined
    ) {
      const tt = this.currentInteractTarget.toolType;
      if (this.tools.pickupPlacedTool(tt, this.currentInteractTarget.toolIndex)) {
        this.audio.play('object_move', 0.55, 1.05);
        this.updateHotbarUI();
        const names: Record<'incense' | 'holy_water' | 'yant', string> = {
          incense: 'กระถางธูป',
          holy_water: 'ขันน้ำมนต์',
          yant: 'ผ้ายันต์แดง',
        };
        this.showToast(`เก็บ${names[tt]}คืนใส่ย่ามแล้ว — นำไปวางห้องอื่นต่อได้`, false);
      }
    } else if (this.currentInteractTarget.type === 'tamnak_shop') {
      this.openTamnakShop();
    } else if (this.currentInteractTarget.type === 'tamnak_board') {
      this.hubModalOpen = false;
      this.renderLobbyUI();
      this.setPhase('title');
      this.showToast('เลือกคืนความยากหรือสายความถนัด แล้วกดกลับเข้าตำหนักหรือออกล่าได้เลย!', false);
    } else if (this.currentInteractTarget.type === 'tamnak_bestiary') {
      this.hubModalOpen = true;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
      this.renderBestiaryUI();
      this.elBestiary.classList.remove('hidden');
    } else if (this.currentInteractTarget.type === 'tamnak_depart') {
      void this.startNewNight(true, false);
    } else if (this.currentInteractTarget.type === 'tamnak_tutorial') {
      void this.startNewNight(true, true);
    } else if (this.currentInteractTarget.type === 'tamnak_friend' && this.currentInteractTarget.id) {
      const friend = this.world.tamnakFriends.find((f) => f.id === this.currentInteractTarget?.id);
      if (friend) {
        const line = friend.lines[friend.lineIndex % friend.lines.length];
        friend.lineIndex++;
        this.showToast(line, false);
      }
    } else if (this.currentInteractTarget.type === 'table_pickup' && this.currentInteractTarget.id) {
      const picked = this.tools.pickUpFromTable(this.currentInteractTarget.id, false);
      if (picked) {
        this.audio.playRitualChime();
        this.triggerHaptic(25);
        this.showToast(`หยิบ${picked.label}จากบนโต๊ะเข้าย่ามแล้ว (+${picked.amount})`, false);
        if (this.net.isConnected()) {
          this.net.send({ type: 'table_pickup', itemId: picked.id });
        }
        this.updateHotbarUI();
      }
    } else if (this.currentInteractTarget.type === 'exorcism_spot') {
      this.performExorcismStep();
    } else if (this.currentInteractTarget.type === 'submit_table') {
      this.openJournal();
    }
  }

  private enterWardrobe(wardrobe: WardrobeHidingSpot): void {
    this.hidingWardrobe = wardrobe;
    this.isBetweenLegs = false;
    this.elBtnMobileLegs.classList.remove('active');
    this.playerPos.copy(wardrobe.hidePos);
    this.yaw = wardrobe.hideYaw;
    this.pitch = 0;
    this.tools.handGroup.visible = false;
    this.tools.leftHandGroup.visible = false;
    this.elWardrobeOverlay.classList.add('active');
    this.audio.play('lone_door', 0.78);

    if (this.tools.lanternLit) {
      this.tools.lanternLit = false;
      this.showToast(
        'คุณแอบเข้าไปซ่อนในตู้เสื้อผ้าโบราณแล้ว (ดับตะเกียงอัตโนมัติ) — กลั้นหายใจไว้ อย่าเปิดไฟ!',
        false
      );
    } else {
      this.showToast('คุณแอบเข้าไปซ่อนในตู้เสื้อผ้าโบราณแล้ว — กลั้นหายใจไว้!', false);
    }
    this.addLog(`เข้าไปหลบใน${wardrobe.label}`);
    this.advanceTutorialStep(5);
  }

  private exitWardrobe(): void {
    if (!this.hidingWardrobe) return;
    const exitPos = this.hidingWardrobe.exitPos;
    this.hidingWardrobe = null;
    this.playerFloorBase = exitPos.y >= 3.2 ? 3.6 : 0;
    this.playerPos.copy(exitPos);
    this.tools.handGroup.visible = true;
    this.tools.leftHandGroup.visible = true;
    this.elWardrobeOverlay.classList.remove('active');
    this.audio.play('lone_door', 0.72);
    this.showToast('คุณแง้มบานตู้เสื้อผ้าแล้วค่อยๆ ก้าวออกมา', false);
  }

  private updateFloorplanDot(): void {
    const sx = THREE.MathUtils.clamp((this.playerPos.x + 12) * 10, 12, 228);
    const sy = THREE.MathUtils.clamp((this.playerPos.z + 14) * 9, 10, 268);
    this.elMapPlayerDot.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`);
  }

  private openJournal(): void {
    this.updateFloorplanDot();
    this.renderJournalUI();
    this.renderEventLog();
    this.setPhase('journal');
  }

  private closeJournal(): void {
    this.setPhase('playing');
    this.lockPointer();
  }

  private renderJournalUI(): void {
    this.elEvidenceList.innerHTML = '';
    for (const ev of EVIDENCES) {
      const checked = this.state.checkedEvidence[ev.id];
      const label = document.createElement('label');
      label.className = `evidence-item${checked ? ' checked' : ''}`;
      label.innerHTML = `
        <input type="checkbox" ${checked ? 'checked' : ''} data-ev="${ev.id}" />
        <div>
          <span class="evidence-title">${ev.name}</span>
          <span class="evidence-desc">${ev.toolHint} — ${ev.description}</span>
        </div>
      `;
      const input = label.querySelector('input')!;
      input.addEventListener('change', () => {
        this.state.checkedEvidence[ev.id] = input.checked;
        this.renderJournalUI();
      });
      this.elEvidenceList.appendChild(label);
    }

    const activeChecked = (Object.keys(this.state.checkedEvidence) as EvidenceId[]).filter(
      (k) => this.state.checkedEvidence[k]
    );

    this.elGhostCards.innerHTML = '';
    for (const ghost of GHOSTS) {
      const matchesAll = activeChecked.every((ev) => ghost.evidence.includes(ev));
      const isSelected = this.state.selectedGhostGuess === ghost.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ghost-card${isSelected ? ' selected' : ''}${!matchesAll ? ' eliminated' : ''}`;
      card.innerHTML = `
        <div class="ghost-card-name">${ghost.name}</div>
        <div class="ghost-card-lore">${ghost.behaviorHint}</div>
        <div class="ghost-tags">
          ${ghost.evidence
            .map((eid) => {
              const eDef = getEvidenceById(eid);
              const matched = this.state.checkedEvidence[eid];
              return `<span class="ghost-tag${matched ? ' matched' : ''}">${eDef.shortName}</span>`;
            })
            .join('')}
        </div>
      `;
      card.addEventListener('click', () => {
        this.state.selectedGhostGuess = ghost.id;
        this.renderJournalUI();
      });
      this.elGhostCards.appendChild(card);
    }

    if (this.state.selectedGhostGuess) {
      const g = getGhostById(this.state.selectedGhostGuess);
      this.elSelectedGhost.textContent = g.name;
      this.elSubmitVerdict.disabled = false;
    } else {
      this.elSelectedGhost.textContent = 'ยังไม่เลือก';
      this.elSubmitVerdict.disabled = true;
    }
  }

  private renderEventLog(): void {
    if (this.state.discoveredEvents.length === 0) {
      this.elEventLog.innerHTML = '<li>ยังไม่มีบันทึกเหตุการณ์... ลองเข้าไปในเรือนไม้แล้ววางของขลัง</li>';
      return;
    }
    this.elEventLog.innerHTML = this.state.discoveredEvents
      .slice(-8)
      .reverse()
      .map((item) => `<li>• ${item}</li>`)
      .join('');
  }

  private addLog(entry: string): void {
    const mins = Math.floor(this.state.elapsedSeconds / 60);
    const secs = Math.floor(this.state.elapsedSeconds % 60);
    const stamp = `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const full = `[${stamp}] ${entry}`;
    if (!this.state.discoveredEvents.includes(full)) {
      this.state.discoveredEvents.push(full);
    }
  }

  private clearToastQueue(): void {
    this.toastQueue = [];
    if (this.toastDrainTimer !== null) {
      window.clearTimeout(this.toastDrainTimer);
      this.toastDrainTimer = null;
    }
    this.elToastFeed.innerHTML = '';
    this.lastToastMsg = '';
    this.lastToastAt = 0;
  }

  private renderToastElement(msg: string, spooky: boolean, urgent: boolean): void {
    const el = document.createElement('div');
    el.className = `toast-msg${spooky ? ' spooky' : ''}`;
    el.textContent = msg;
    if (urgent) {
      el.dataset.urgent = '1';
      this.elToastFeed.prepend(el);
    } else {
      this.elToastFeed.appendChild(el);
    }
    while (this.elToastFeed.children.length > 2) {
      // Remove oldest non-urgent toast first so urgent warnings stay readable
      const nonUrgent = Array.from(this.elToastFeed.children).find(
        (child) => (child as HTMLElement).dataset.urgent !== '1'
      );
      if (nonUrgent) {
        nonUrgent.remove();
      } else {
        this.elToastFeed.removeChild(this.elToastFeed.lastChild!);
      }
    }
    const durationMs = urgent ? 5600 : 4800;
    window.setTimeout(() => {
      el.remove();
    }, durationMs);
  }

  private scheduleNextToastDrain(delayMs: number): void {
    if (this.toastDrainTimer !== null) {
      window.clearTimeout(this.toastDrainTimer);
    }
    this.toastDrainTimer = window.setTimeout(() => {
      this.toastDrainTimer = null;
      const next = this.toastQueue.shift();
      if (!next) return;
      this.renderToastElement(next.msg, next.spooky, next.urgent);
      if (this.toastQueue.length > 0) {
        this.scheduleNextToastDrain(1800);
      }
    }, delayMs);
  }

  private showToast(msg: string, spooky = false, urgent = false): void {
    // No in-game hint/notification toast boxes during active gameplay for pure horror immersion
    if (this.state.phase === 'playing' || this.state.phase === 'ouija') {
      return;
    }
    const now = performance.now();
    if (msg === this.lastToastMsg && now - this.lastToastAt < 2500) {
      return;
    }
    this.lastToastMsg = msg;
    this.lastToastAt = now;

    if (urgent) {
      this.renderToastElement(msg, spooky, true);
      // Pause queued ambient toasts briefly so the urgent warning is not immediately crowded
      if (this.toastQueue.length > 0) {
        this.scheduleNextToastDrain(2400);
      }
      return;
    }

    if (this.toastDrainTimer === null && this.elToastFeed.children.length === 0) {
      this.renderToastElement(msg, spooky, false);
      this.toastDrainTimer = window.setTimeout(() => {
        this.toastDrainTimer = null;
        if (this.toastQueue.length > 0) {
          this.scheduleNextToastDrain(0);
        }
      }, 1700);
      return;
    }

    // Queue non-urgent toasts and cap backlog to 4 so old stale notices never pile up
    if (!this.toastQueue.some((item) => item.msg === msg)) {
      this.toastQueue.push({ msg, spooky, urgent: false });
      if (this.toastQueue.length > 4) {
        this.toastQueue.shift();
      }
    }
    if (this.toastDrainTimer === null) {
      this.scheduleNextToastDrain(1700);
    }
  }

  private updateHotbarUI(): void {
    const activeIdx = TOOL_ORDER.indexOf(this.tools.activeTool);
    document.querySelectorAll<HTMLElement>('.hotbar-slot').forEach((el, idx) => {
      el.classList.toggle('active', idx === activeIdx);
    });
    document.getElementById('slot-sub-0')!.textContent = this.tools.lanternLit ? 'ติดไฟ' : 'ไฟดับ';
    document.getElementById('slot-sub-1')!.textContent = `เหลือ ${this.tools.counts.incense}`;
    document.getElementById('slot-sub-2')!.textContent = `เหลือ ${this.tools.counts.holy_water}`;
    document.getElementById('slot-sub-3')!.textContent = `เหลือ ${this.tools.counts.powder}`;
    document.getElementById('slot-sub-4')!.textContent =
      this.tools.counts.mirror <= 0
        ? 'อยู่บนโต๊ะ'
        : this.mirrorHeldRight || this.mirrorToggleTool || this.mobileMirrorActive
          ? 'กำลังส่อง'
          : 'ส่องวิญญาณ';
    document.getElementById('slot-sub-5')!.textContent = `เหลือ ${this.tools.counts.yant}`;

    const useLabels: Record<ToolId, string> = {
      lantern: this.tools.lanternLit ? 'ดับตะเกียง' : 'จุดตะเกียง',
      incense: 'ปักธูป',
      holy_water: 'วางขันน้ำ',
      powder: 'โรยแป้ง',
      mirror: 'ส่องกระจก',
      yant: this.ghostCtrl.isHunting ? 'ชูผ้ายันต์!' : 'วางผ้ายันต์',
    };
    const span = this.elBtnMobileUse.querySelector('span');
    if (span) span.textContent = useLabels[this.tools.activeTool];
  }

  private finishInvestigation(
    outcome: 'submitted' | 'caught' | 'fainted',
    fromRemote = false
  ): void {
    if (
      !fromRemote &&
      (outcome === 'caught' || outcome === 'fainted') &&
      this.net.isConnected() &&
      this.net.getAliveCount() > 1
    ) {
      this.enterSpectatorMode(outcome);
      return;
    }
    this.isSpectator = false;
    this.elSpectatorBanner.classList.add('hidden');
    this.elColdOverlay.classList.remove('active');
    this.hidingWardrobe = null;
    this.isJumpscaring = false;
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    this.tools.handGroup.visible = true;
    this.tools.leftHandGroup.visible = true;
    this.elWardrobeOverlay.classList.remove('active');
    this.elFaintOverlay.classList.remove('active');
    this.elJumpscareOverlay.classList.remove('active');
    this.elPanicOverlay.classList.remove('active');
    this.elHuntOverlay.classList.remove('active');

    const actualGhost = getGhostById(this.state.ghostId);
    const guessedGhost = this.state.selectedGhostGuess
      ? getGhostById(this.state.selectedGhostGuess)
      : null;
    const isCorrect = outcome === 'submitted' && guessedGhost?.id === actualGhost.id;
    const diff = getDifficultyConfig(this.profileMgr.profile.difficulty);
    const loadout = getLoadoutConfig(this.profileMgr.profile.loadout);
    const wasTutorial = this.isTutorial;
    this.isTutorial = false;
    this.world.monkGuide.visible = false;
    this.elTutorialBanner.classList.add('hidden');

    const rewardResult = wasTutorial
      ? {
          newlyDiscovered: false,
          earnedCoins: this.profileMgr.grantTutorialReward(),
          rewardNote: 'เบี้ยแก้ต้อนรับจากหลวงพี่',
        }
      : this.profileMgr.recordNightResult(outcome, isCorrect, actualGhost.id);
    let { newlyDiscovered, earnedCoins, rewardNote } = rewardResult;
    let bonusCoins = 0;
    const completedObjs = this.bonusObjectives.filter((o) => o.done).length;
    if (!wasTutorial && completedObjs > 0) {
      bonusCoins += completedObjs * 15;
    }
    if (!wasTutorial && isCorrect && this.exorcismDone) {
      bonusCoins += earnedCoins; // Double base reward for completing Exorcism!
      rewardNote = `${rewardNote} + สะกดวิญญาณสำเร็จ (×2!)`;
    }
    if (bonusCoins > 0) {
      this.profileMgr.profile.meritCoins += bonusCoins;
      this.profileMgr.save();
      earnedCoins += bonusCoins;
      if (completedObjs > 0) {
        rewardNote = `${rewardNote} + ภารกิจรอง ${completedObjs}/3`;
      }
    }
    this.exorcismActive = false;
    this.updateExorcismHud();
    if (this.elExorcismChoiceModal) this.elExorcismChoiceModal.classList.add('hidden');
    this.renderLobbyUI();

    const badge = document.getElementById('result-badge')!;
    const title = document.getElementById('result-title')!;
    const summary = document.getElementById('result-summary')!;
    const details = document.getElementById('result-details')!;

    if (wasTutorial) {
      badge.textContent = '🕯️ คืนฝึกทำพิธีกับหลวงพี่';
      title.innerHTML = isCorrect
        ? 'สำเร็จพิธีฝึกหัดกับหลวงพี่!'
        : `จบคืนฝึกหัด — ผีจำลองคืนนี้คือ <span style="white-space:nowrap">"${actualGhost.name}"</span>`;
      summary.textContent = isCorrect
        ? 'หลวงพี่พยักหน้ายิ้มด้วยความเมตตา: “เก่งมากโยม ตอนนี้เรียนรู้วิธีใช้ของขลัง จับหลักฐาน และซ่อนตัวครบถ้วนแล้ว พร้อมออกล่าท้าผีจริงได้ทุกเมื่อ!”'
        : 'หลวงพี่: “ไม่เป็นไรนะโยม คืนนี้เป็นการฝึกซ้อม ตอนนี้คุ้นมือกับของขลังและแผนผังเรือนแล้ว ลองออกล่าท้าผีคืนจริงได้เลย!”';
    } else if (outcome === 'fainted') {
      badge.textContent = `ภารกิจล้มเหลว • ${diff.name}`;
      title.innerHTML = `${this.profileMgr.profile.playerName} สติแตกจนสลบไปในเรือนร้าง!`;
      summary.textContent = `ความหวาดกลัวถาโถมจนขวัญหมดเกลี้ยง... เพื่อนๆ หน้าศาลต้องเสี่ยงชีวิตวิ่งฝ่าความมืดเข้าไปหามตัวออกมา โดยวิญญาณในบ้านคือ "${actualGhost.name}"`;
    } else if (outcome === 'caught') {
      badge.textContent = `ภารกิจล้มเหลว • ${diff.name}`;
      title.innerHTML = `คุณถูก <span style="white-space:nowrap">"${actualGhost.name}"</span> เล่นงาน!`;
      summary.textContent =
        'เพื่อนๆ หน้าศาลพระภูมิได้ยินเสียงกรีดร้องก่อนที่ไฟตะเกียงในบ้านจะดับมืดลงทั้งหมด...';
    } else if (isCorrect) {
      badge.textContent = `ภารกิจสำเร็จ • ${diff.name}`;
      title.innerHTML = `ระบุตัวตน <span style="white-space:nowrap">"${actualGhost.name}"</span> ถูกต้อง!`;
      summary.textContent =
        `${this.profileMgr.profile.playerName} และเพื่อนๆ รีบพากันวิ่งหนีออกจากเรือนไม้ร้างได้ทันก่อนรุ่งสาง พร้อมหลักฐานอาถรรพ์ครบถ้วน!`;
    } else {
      badge.textContent = `ระบุชนิดผีผิดพลาด • ${diff.name}`;
      title.innerHTML = `คำตอบยังไม่ถูก — ความจริงคือ <span style="white-space:nowrap">"${actualGhost.name}"</span>`;
      summary.textContent = `คุณทายว่าเป็น "${guessedGhost?.name ?? 'ไม่ได้เลือก'}" แต่ดวงวิญญาณที่สิงอยู่ในบ้านหลังนี้แท้จริงแล้วคือ ${actualGhost.name}`;
    }

    const evNames = actualGhost.evidence.map((id) => getEvidenceById(id).name).join(' • ');
    const mins = Math.floor(this.state.elapsedSeconds / 60);
    const secs = Math.floor(this.state.elapsedSeconds % 60);
    const coinBannerHtml =
      earnedCoins > 0
        ? `<div class="result-unlock-banner">🐚 ได้รับเบี้ยแก้ +${earnedCoins} • ${rewardNote} • รวมในย่าม ${this.profileMgr.profile.meritCoins} เบี้ยแก้</div>`
        : '';
    const unlockHtml = newlyDiscovered
      ? `<div class="result-unlock-banner">📖 ปลดล็อกทำเนียบผีใหม่: "${actualGhost.name}" — ครบ ${this.profileMgr.profile.discoveredGhosts.length}/${GHOSTS.length} ตน</div>`
      : '';

    details.innerHTML = `
      <div><strong>นักล่า:</strong> ${this.profileMgr.profile.playerName} • ${loadout.icon} ${loadout.name} • <strong>ระดับ:</strong> ${diff.name}</div>
      <div><strong>ชนิดผีที่แท้จริง:</strong> ${actualGhost.name} — ${actualGhost.title}</div>
      <div><strong>ห้องที่ผีสิงอยู่:</strong> ${this.ghostCtrl.hauntedRoom.name}</div>
      <div><strong>หลักฐานทั้ง 3 อย่าง:</strong> ${evNames}</div>
      <div><strong>เวลาที่ใช้:</strong> ${mins} นาที ${secs} วินาที • <strong>ขวัญคงเหลือ:</strong> ${Math.round(this.sanity)}%</div>
      ${coinBannerHtml}
      ${unlockHtml}
    `;

    this.setPhase('ended');
  }

  private checkCollision(nx: number, nz: number): boolean {
    const r = 0.34;
    const onStairRamp = this.playerFloorBase > 0.15 && this.playerFloorBase < 3.45;
    if (onStairRamp) {
      // Keep player cleanly between the wooden staircase handrails while climbing/descending
      if (nx < 2.62 || nx > 3.68) return true;
      return false;
    }

    const activeFloor: 1 | 2 = this.playerFloorBase >= 1.8 ? 2 : 1;
    for (const box of this.world.colliders) {
      if ((box.floor ?? 1) !== activeFloor) continue;
      // Skip open door colliders
      if (box.id && box.id.startsWith('door-')) {
        const doorId = box.id.replace('door-', '');
        const door = this.world.doors.find((d) => d.id === doorId);
        if (door && door.isOpen) continue;
      }
      if (nx + r > box.minX && nx - r < box.maxX && nz + r > box.minZ && nz - r < box.maxZ) {
        return true;
      }
    }
    return false;
  }

  private updatePlayer(dt: number, time: number): boolean {
    // Handle dramatic 0%-sanity fainting collapse!
    if (this.isFainting) {
      this.faintTimer -= dt;
      this.playerPos.y = THREE.MathUtils.lerp(
        this.playerPos.y,
        this.playerFloorBase + 0.34,
        Math.min(1, dt * 2.4)
      );
      this.camera.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const progress = Math.min(1, (3.2 - this.faintTimer) / 2.2);
      const roll = progress * 0.72 + Math.sin(time * 18) * 0.03 * (1 - progress);
      this.camera.quaternion.setFromEuler(
        new THREE.Euler(this.pitch - progress * 0.25, this.yaw, roll, 'YXZ')
      );
      if (this.faintTimer <= 0) {
        this.isFainting = false;
        this.finishInvestigation('fainted');
      }
      return false;
    }

    // Optional keyboard look fallback (ArrowLeft / ArrowRight)
    const turnSpeed = 1.9;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD')) moveR += 1;
    if (this.keys.has('KeyA')) moveR -= 1;

    // Combine virtual joystick input (deadzone 0.12)
    const joyMag = Math.hypot(this.joyX, this.joyY);
    if (joyMag > 0.12) {
      moveF += this.joyY;
      moveR += this.joyX;
    }

    const isMoving =
      !this.hidingWardrobe && (Math.abs(moveF) > 0.05 || Math.abs(moveR) > 0.05);
    const hasMirror = this.tools.counts.mirror > 0;
    const isUsingMirror =
      hasMirror &&
      !this.hidingWardrobe &&
      (this.mirrorHeldRight ||
        this.mobileMirrorActive ||
        (this.tools.activeTool === 'mirror' && this.mirrorToggleTool));

    const wantsSprint =
      isMoving &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || joyMag > 0.88) &&
      !isUsingMirror;
    const sprinting = wantsSprint && !this.staminaExhausted && this.stamina > 1;
    this.isSprinting = sprinting;

    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - 25 * dt);
      if (this.stamina <= 0.5) {
        this.staminaExhausted = true;
        this.audio.play('breathing', 0.6);
        this.triggerHaptic(35);
      }
    } else {
      this.stamina = Math.min(100, this.stamina + (this.staminaExhausted ? 15 : 20) * dt);
      if (this.staminaExhausted && this.stamina >= 28) {
        this.staminaExhausted = false;
      }
    }
    if (this.staminaExhausted) {
      this.exhaustBreathCooldown -= dt;
      if (this.exhaustBreathCooldown <= 0) {
        this.exhaustBreathCooldown = 2.6;
        this.audio.play('breathing', 0.5);
      }
    }
    this.updateStaminaHud();

    if (this.hidingWardrobe) {
      this.playerPos.copy(this.hidingWardrobe.hidePos);
      this.playerFloorBase = this.hidingWardrobe.hidePos.y >= 3.2 ? 3.6 : 0;
      // Allow subtle peeking left/right/up/down through the wooden wardrobe slats
      const baseYaw = this.hidingWardrobe.hideYaw;
      let diff = ((this.yaw - baseYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      diff = THREE.MathUtils.clamp(diff, -0.42, 0.42);
      this.yaw = baseYaw + diff;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.26, 0.26);
    } else if (isMoving) {
      const moveScale = joyMag > 0.12 && this.keys.size === 0 ? Math.min(1, joyMag) : 1;
      const speed = (isUsingMirror ? 1.85 : sprinting ? 4.4 : 2.95) * moveScale;
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const dir = new THREE.Vector3()
        .addScaledVector(fwd, moveF)
        .addScaledVector(right, moveR)
        .normalize();

      const nextX = this.playerPos.x + dir.x * speed * dt;
      if (!this.checkCollision(nextX, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      const nextZ = this.playerPos.z + dir.z * speed * dt;
      if (!this.checkCollision(this.playerPos.x, nextZ)) {
        this.playerPos.z = nextZ;
      }

      // Smooth 2-story wooden staircase elevation (X: 2.35..3.95, Z: 1.30 -> -1.90, Y base: 0 -> 3.60)
      const inStairX = this.playerPos.x >= 2.35 && this.playerPos.x <= 3.95;
      const inStairZ = this.playerPos.z >= -1.95 && this.playerPos.z <= 1.35;
      if (inStairX && inStairZ) {
        const st = THREE.MathUtils.clamp((1.3 - this.playerPos.z) / 3.2, 0, 1);
        this.playerFloorBase = st * 3.6;
      } else {
        this.playerFloorBase = this.playerFloorBase >= 1.8 ? 3.6 : 0;
      }

      const onStairsNow = this.playerFloorBase > 0.15 && this.playerFloorBase < 3.45;
      this.stepTimer -= dt * (sprinting ? 1.45 : 1.0);
      if (this.stepTimer <= 0) {
        this.stepTimer = onStairsNow ? 0.42 : 0.52;
        if (this.playerRoom !== 'yard') {
          if (onStairsNow) {
            this.audio.play(Math.random() > 0.4 ? 'floor_creak_1' : 'footstep', 0.36, 0.85 + Math.random() * 0.2);
          } else {
            this.audio.play(Math.random() > 0.45 ? 'footstep' : 'floor_creak_2', 0.28, 0.9 + Math.random() * 0.2);
          }
        }
      }
    }

    // Room detection (2-story floor-aware!) + Thai Shrine Respect / Disrespect Rule
    const room = getRoomAt(this.playerPos.x, this.playerPos.z, this.playerFloorBase + 0.1);
    if (room.id !== this.playerRoom) {
      this.playerRoom = room.id;
      this.elRoomName.textContent = room.name;
      this.elRoomDot.classList.toggle('danger', !room.safe);

      if (!this.enteredHouseOnce && !room.safe && room.id !== 'porch') {
        this.enteredHouseOnce = true;
        if (!this.prayedBeforeEntering && !this.isTutorial) {
          this.disrespectedShrine = true;
          this.ghostCtrl.spiritDisrespected = true;
          this.audio.play('presence', 0.75);
          this.showToast(
            'คุณเข้าเรือนร้างโดยไม่ไหว้ขอขมาศาลพระภูมิ! อาถรรพ์แรงขึ้นและขวัญจะตกเร็วกว่าปกติ',
            true,
            true
          );
          this.addLog('เข้าเรือนโดยไม่ไหว้ขอขมาเจ้าที่ (ผีดุขึ้น)');
        }
      }
      if (this.isTutorial && room.id === 'hall') {
        this.advanceTutorialStep(1);
      }
    }

    if (this.isTutorial && this.tutorialStep === 4 && (isUsingMirror || this.isBetweenLegs)) {
      this.tutorialMirrorTimer += dt;
      if (this.tutorialMirrorTimer >= 1.5) {
        this.advanceTutorialStep(4);
      }
    }

    if (this.blessingTimer > 0) {
      this.blessingTimer = Math.max(0, this.blessingTimer - dt);
    }

    // Sanity (ขวัญ) drain inside house / faster in darkness, mirror, or 180° between-legs!
    if (room.safe) {
      this.sanity = Math.min(100, this.sanity + dt * 1.8);
    } else {
      const diff = getDifficultyConfig(this.profileMgr.profile.difficulty);
      const loadout = getLoadoutConfig(this.profileMgr.profile.loadout);
      const charms = this.profileMgr.getCharmModifiers();
      let drain = this.tools.lanternLit ? 0.58 : 1.5;
      if (room.id === this.ghostCtrl.hauntedRoom.id) drain += 0.5;
      if (isUsingMirror) drain += 1.65;
      if (this.isBetweenLegs) drain += 2.35;
      if (this.blessingTimer > 0) drain *= 0.72;
      if (this.disrespectedShrine) drain *= 1.25;
      drain *= diff.sanityDrainMult * loadout.sanityDrainMult * charms.sanityDrainMult;
      const minSanity = this.isTutorial ? 48 : 0;
      this.sanity = Math.max(minSanity, this.sanity - drain * dt);
    }

    // Low sanity panic (<= 25%) & 0% Mental Breakdown Fainting!
    const lowSanity = this.sanity <= 25;
    this.elPanicOverlay.classList.toggle('active', lowSanity && !this.isFainting);
    if (lowSanity && !this.lowSanityWarned) {
      this.lowSanityWarned = true;
      this.showToast(
        'ขวัญใกล้หมดแล้ว! รีบออกไปไหว้ศาลพระภูมิหน้าบ้าน ก่อนจะสติแตกจนสลบ!',
        true,
        true
      );
    }
    if (lowSanity && this.sanity > 0) {
      this.panicBreathCooldown -= dt;
      if (this.panicBreathCooldown <= 0) {
        this.panicBreathCooldown = 3.8 + Math.random() * 2.2;
        this.audio.play('breathing', 0.55);
      }
    }
    if (this.sanity <= 0 && !this.isFainting) {
      this.isFainting = true;
      this.isBetweenLegs = false;
      this.faintTimer = 3.2;
      this.elFaintOverlay.classList.add('active');
      this.elMirrorOverlay.classList.remove('active');
      this.audio.play('gasp_suckback', 0.95);
      this.audio.play('body_fall', 0.9);
      this.audio.play('heartbeat', 0.95);
      this.audio.play('distorted_voice', 0.8);
      return false;
    }

    // Update camera position + 2-story height + 180° upside-down "ก้มมองลอดหว่างขา" roll & panic tremor!
    const bob = isMoving ? Math.sin(time * 8.5) * 0.045 : 0;
    const panicShake = lowSanity ? Math.sin(time * 16) * 0.014 : 0;
    const targetEyeY =
      this.playerFloorBase + (this.isBetweenLegs ? 0.92 : isUsingMirror ? 1.18 : 1.65);
    this.playerPos.y = THREE.MathUtils.lerp(this.playerPos.y, targetEyeY, Math.min(1, dt * 14));
    this.camera.position.set(this.playerPos.x, this.playerPos.y + bob, this.playerPos.z);

    const targetLegsRoll = this.isBetweenLegs ? Math.PI : 0;
    this.legsRoll = THREE.MathUtils.lerp(this.legsRoll, targetLegsRoll, Math.min(1, dt * 7.5));

    const euler = new THREE.Euler(
      this.pitch + panicShake * 0.5,
      this.yaw,
      this.legsRoll + (isUsingMirror ? Math.sin(time * 2.2) * 0.04 : 0) + panicShake,
      'YXZ'
    );
    this.camera.quaternion.setFromEuler(euler);

    // Mirror / between-legs overlay visual
    const mirrorLabel = this.elMirrorOverlay.querySelector('.mirror-label');
    if (mirrorLabel) {
      mirrorLabel.textContent = this.isBetweenLegs
        ? 'ก้มมองลอดหว่างขา (กลับหัว 180°) — กด [C] เพื่อยืนขึ้น'
        : 'มองผ่านกระจกโบราณ';
    }
    this.elMirrorOverlay.classList.toggle('active', isUsingMirror || this.isBetweenLegs);

    // Sync serializable local player state
    const lp = this.state.players.local;
    lp.x = this.playerPos.x;
    lp.y = this.playerPos.y;
    lp.z = this.playerPos.z;
    lp.yaw = this.yaw;
    lp.sanity = this.sanity;
    lp.currentRoom = this.playerRoom;
    lp.activeTool = this.tools.activeTool;
    lp.lanternLit = this.tools.lanternLit;
    lp.isUsingMirror = isUsingMirror || this.isBetweenLegs;

    return isMoving;
  }

  private updateDoors(dt: number): void {
    for (const door of this.world.doors) {
      const target = door.isOpen ? door.openAngle : door.closedAngle;
      door.currentAngle = THREE.MathUtils.lerp(door.currentAngle, target, Math.min(1, dt * 7));
      door.pivot.rotation.y = door.currentAngle;
    }
  }

  private setInteractTarget(
    target: {
      type:
        | 'door'
        | 'friend'
        | 'submit_table'
        | 'spirit_house'
        | 'ouija'
        | 'radio'
        | 'ghost_jar'
        | 'wardrobe'
        | 'buddha_altar'
        | 'pickup_tool'
        | 'table_pickup'
        | 'exorcism_spot'
        | 'monk_guide'
        | 'tamnak_shop'
        | 'tamnak_board'
        | 'tamnak_bestiary'
        | 'tamnak_depart'
        | 'tamnak_tutorial'
        | 'tamnak_friend';
      id?: string;
      toolType?: 'incense' | 'holy_water' | 'yant';
      toolIndex?: number;
      prompt: string;
      shortLabel: string;
    } | null
  ): void {
    this.currentInteractTarget = target;
    if (target) {
      this.elPrompt.textContent = target.prompt;
      this.elPrompt.classList.remove('hidden');
      this.elBtnMobileInteract.classList.remove('hidden');
      const span = this.elBtnMobileInteract.querySelector('span');
      if (span) span.textContent = target.shortLabel;
    } else {
      this.elPrompt.classList.add('hidden');
      this.elBtnMobileInteract.classList.add('hidden');
    }
  }

  private updateInteractRaycast(): void {
    if (this.isFainting || this.isJumpscaring) {
      this.setInteractTarget(null);
      return;
    }

    if (this.hidingWardrobe) {
      this.setInteractTarget({
        type: 'wardrobe',
        id: this.hidingWardrobe.id,
        prompt: this.isTouchDevice
          ? 'แตะปุ่ม "ออกจากตู้" เพื่อแง้มประตูตู้เสื้อผ้าออก'
          : '[E] ออกจากตู้เสื้อผ้าโบราณ',
        shortLabel: 'ออกจากตู้',
      });
      return;
    }

    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    this.raycaster.far = 3.2;

    const interactables: THREE.Object3D[] = [
      ...this.world.doors.map((d) => d.mesh),
      ...this.world.friends.map((f) => f.group),
      ...this.world.wardrobes.map((w) => w.mesh),
      this.world.radioGroup,
      this.world.ouijaCup,
    ];
    if (this.isTutorial && this.world.monkGuide.visible) {
      interactables.push(this.world.monkGuide);
    }

    // Exorcism Ritual Spot (when Exorcism Phase is active inside Haunted Room!)
    if (this.exorcismActive && !this.exorcismDone && this.playerRoom === this.ghostCtrl.hauntedRoom.id) {
      const distHaunt = Math.hypot(
        this.playerPos.x - this.ghostCtrl.hauntedRoom.centerX,
        this.playerPos.z - this.ghostCtrl.hauntedRoom.centerZ
      );
      if (distHaunt < 3.4) {
        this.setInteractTarget({
          type: 'exorcism_spot',
          prompt: this.isTouchDevice
            ? `แตะปุ่ม "สะกดผี" ทำพิธีขั้นที่ ${this.exorcismStep + 1}/3`
            : `[E] บริกรรมคาถาสะกดวิญญาณ (ขั้นที่ ${this.exorcismStep + 1}/3)`,
          shortLabel: `สะกดผี ${this.exorcismStep + 1}/3`,
        });
        return;
      }
    }

    // Floor-1 proximity interactables (never trigger through Floor 2 floorboards!)
    if (this.playerFloorBase < 1.8) {
      // Prioritize unpicked occult items resting on the camp table!
      const nearestPickup = this.tools.getNearestTablePickup(this.playerPos, 2.7);
      if (nearestPickup) {
        const rem = this.tools.getRemainingTablePickupsCount();
        this.setInteractTarget({
          type: 'table_pickup',
          id: nearestPickup.id,
          prompt: this.isTouchDevice
            ? `แตะ "หยิบของ" — ${nearestPickup.label} (บนโต๊ะเหลือ ${rem} อย่าง)`
            : `[E] หยิบ${nearestPickup.label}จากบนโต๊ะ (+${nearestPickup.amount}) • [J] สมุดบันทึก`,
          shortLabel: 'หยิบของ',
        });
        return;
      }

      // Check proximity to camp submit table
      const distTable = Math.hypot(
        this.playerPos.x - this.world.submitTablePos.x,
        this.playerPos.z - this.world.submitTablePos.z
      );
      if (distTable < 2.6) {
        this.setInteractTarget({
          type: 'submit_table',
          prompt: this.isTouchDevice
            ? 'แตะปุ่ม "ส่งคำตอบ" เพื่อเปิดสมุดบันทึก'
            : '[E] เปิดสมุดบันทึก / ส่งคำตอบชนิดผีที่จุดรวมพล',
          shortLabel: 'ส่งคำตอบ',
        });
        return;
      }

      // Check proximity to Spirit House (ศาลพระภูมิหน้าบ้าน — ขอขมาก่อนเข้าบ้าน / เรียกขวัญ!)
      const distSpirit = Math.hypot(
        this.playerPos.x - this.world.spiritHousePos.x,
        this.playerPos.z - this.world.spiritHousePos.z
      );
      if (distSpirit < 2.75) {
        const preEntry = !this.enteredHouseOnce && !this.prayedBeforeEntering;
        this.setInteractTarget({
          type: 'spirit_house',
          prompt: preEntry
            ? this.isTouchDevice
              ? 'ไหว้ขอขมาเจ้าที่ก่อนเข้าบ้าน — คุ้มครองขวัญ 90 วิ'
              : '[E] ไหว้ขอขมาเจ้าที่ก่อนเข้าบ้าน — คุ้มครองขวัญ 90 วิ'
            : this.spiritPrayLeft > 0
              ? this.isTouchDevice
                ? `ไหว้ศาลพระภูมิ — เรียกขวัญ +30% • เหลือ ${this.spiritPrayLeft}`
                : `[E] ไหว้ศาลพระภูมิ — เรียกขวัญ +30% • เหลือ ${this.spiritPrayLeft} ครั้ง`
              : 'ศาลพระภูมิ — ธูปเทียนหน้าศาลมอดลงแล้ว',
          shortLabel: 'ไหว้ศาล',
        });
        return;
      }

      // Check proximity to Buddha Altar (หิ้งพระไม้สัก) vs Ghost Jar (หม้อแม่นาค) in Shrine Room
      const distAltar = Math.hypot(
        this.playerPos.x - this.world.buddhaAltarPos.x,
        this.playerPos.z - this.world.buddhaAltarPos.z
      );
      const distJar = Math.hypot(
        this.playerPos.x - this.world.ghostJarPos.x,
        this.playerPos.z - this.world.ghostJarPos.z
      );
      if (distAltar < 2.15 && distAltar <= distJar) {
        this.setInteractTarget({
          type: 'buddha_altar',
          prompt: this.buddhaPrayed
            ? 'หิ้งพระไม้สัก — กราบไหว้ไปแล้วในคืนนี้'
            : this.isTouchDevice
              ? 'กราบไหว้พระไม้สัก — ฟื้นขวัญ +22%'
              : '[E] กราบไหว้พระไม้สัก — ฟื้นขวัญ +22% และชะลอผีออกล่า',
          shortLabel: 'ไหว้พระ',
        });
        return;
      }
      if (distJar < 2.1) {
        this.setInteractTarget({
          type: 'ghost_jar',
          prompt: this.ghostJarSealed
            ? 'หม้อแม่นาค — สะกดวิญญาณไปแล้วในคืนนี้'
            : this.isTouchDevice
              ? 'บริกรรมคาถาสะกดวิญญาณลงหม้อแม่นาค — ผีสงบ 45 วิ'
              : '[E] บริกรรมคาถาสะกดวิญญาณลงหม้อแม่นาค — ผีสงบ 45 วิ',
          shortLabel: 'สะกดหม้อ',
        });
        return;
      }
      // Check proximity to Phi Thuai Kaeo cursed board in Main Hall
      const distOuija = Math.hypot(
        this.playerPos.x - this.world.ouijaPos.x,
        this.playerPos.z - this.world.ouijaPos.z
      );
      if (distOuija < 2.15) {
        this.setInteractTarget({
          type: 'ouija',
          prompt: this.ouijaBroken
            ? 'กระดานผีถ้วยแก้ว — ถ้วยแก้วแตกไปแล้ว!'
            : this.isTouchDevice
              ? 'เล่นกระดานผีถ้วยแก้ว — เสี่ยงถ้วยแตก!'
              : '[E] เล่นกระดานผีถ้วยแก้ว — ถามคำใบ้ เสี่ยงถ้วยแตก!',
          shortLabel: 'ผีถ้วยแก้ว',
        });
        return;
      }
    }

    const hits = this.raycaster.intersectObjects(interactables, true);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      if (ud.interactType === 'door') {
        const door = this.world.doors.find((d) => d.id === ud.doorId);
        if (door) {
          const lockedText = door.lockedForHunt ? ' — ถูกล็อกด้วยอาถรรพ์!' : '';
          this.setInteractTarget({
            type: 'door',
            id: door.id,
            prompt: this.isTouchDevice
              ? `${door.isOpen ? 'ปิด' : 'เปิด'}${door.label}${lockedText}`
              : `[E] ${door.isOpen ? 'ปิด' : 'เปิด'}${door.label}${lockedText}`,
            shortLabel: door.lockedForHunt ? 'ล็อกอยู่!' : door.isOpen ? 'ปิดประตู' : 'เปิดประตู',
          });
          return;
        }
      } else if (ud.interactType === 'friend') {
        const friend = this.world.friends.find((f) => f.id === ud.friendId);
        if (friend) {
          this.setInteractTarget({
            type: 'friend',
            id: friend.id,
            prompt: this.isTouchDevice
              ? `คุยกับ ${friend.name} (${friend.role})`
              : `[E] คุยกับ ${friend.name} (${friend.role})`,
            shortLabel: `คุย${friend.name}`,
          });
          return;
        }
      } else if (ud.interactType === 'radio') {
        this.setInteractTarget({
          type: 'radio',
          prompt: this.isTouchDevice
            ? `${this.world.radioOn ? 'ปิด' : 'เปิด'}วิทยุทรานซิสเตอร์เก่า`
            : `[E] ${this.world.radioOn ? 'ปิด' : 'เปิด'}วิทยุทรานซิสเตอร์เก่า`,
          shortLabel: this.world.radioOn ? 'ปิดวิทยุ' : 'เปิดวิทยุ',
        });
        return;
      } else if (ud.interactType === 'wardrobe') {
        const w = this.world.wardrobes.find((item) => item.id === ud.wardrobeId);
        if (w) {
          this.setInteractTarget({
            type: 'wardrobe',
            id: w.id,
            prompt: this.isTouchDevice
              ? `เข้าไปหลบใน${w.label}`
              : `[E] เข้าไปหลบใน${w.label}`,
            shortLabel: 'หลบในตู้',
          });
          return;
        }
      } else if (ud.interactType === 'monk_guide') {
        this.setInteractTarget({
          type: 'monk_guide',
          prompt: this.isTouchDevice ? 'ฟังคำแนะนำจากหลวงพี่' : '[E] ฟังคำแนะนำจากหลวงพี่',
          shortLabel: 'คุยหลวงพี่',
        });
        return;
      } else if (ud.interactType === 'ouija') {
        this.setInteractTarget({
          type: 'ouija',
          prompt: '[E] ลองของเล่นกระดานผีถ้วยแก้ว',
          shortLabel: 'ผีถ้วยแก้ว',
        });
        return;
      }
    }

    // Check nearby placed occult tool (Incense, Holy Water, Active Yant) to pick up & relocate!
    const nearbyTool = this.tools.findNearbyPlacedTool(this.playerPos);
    if (nearbyTool) {
      this.setInteractTarget({
        type: 'pickup_tool',
        toolType: nearbyTool.type,
        toolIndex: nearbyTool.index,
        prompt: this.isTouchDevice ? nearbyTool.label : `[E] ${nearbyTool.label}`,
        shortLabel: 'เก็บของ',
      });
      return;
    }

    this.setInteractTarget(null);
  }

  private updateMonkGuide(dt: number, time: number): void {
    if (!this.isTutorial || !this.world?.monkGuide.visible) return;
    const monk = this.world.monkGuide;
    const dx = this.monkTargetPos.x - monk.position.x;
    const dz = this.monkTargetPos.z - monk.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.12) {
      const step = Math.min(dist, dt * 2.45);
      monk.position.x += (dx / dist) * step;
      monk.position.z += (dz / dist) * step;
      monk.position.y = this.monkTargetPos.y + Math.abs(Math.sin(time * 7.2)) * 0.055;
      monk.rotation.y = Math.atan2(dx, dz);
    } else {
      monk.position.y = this.monkTargetPos.y;
      // Gently turn toward the player when waiting at the ritual station
      const toPlayerAngle = Math.atan2(
        this.playerPos.x - monk.position.x,
        this.playerPos.z - monk.position.z
      );
      let diff = ((toPlayerAngle - monk.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      monk.rotation.y += diff * Math.min(1, dt * 4.5);
    }

    // Soft pulsing lantern warmth & golden floor beacon
    this.world.monkLight.intensity = 2.2 + Math.sin(time * 7.5) * 0.18;
    const pulse = 1.0 + Math.sin(time * 3.2) * 0.14;
    this.world.monkBeacon.scale.set(pulse, pulse, 1);
  }

  private startJumpscare(): void {
    if (this.isJumpscaring) return;
    this.isJumpscaring = true;
    this.jumpscareTimer = 1.25;
    this.jumpscareFallPlayed = false;
    this.hidingWardrobe = null;
    this.isBetweenLegs = false;
    this.tools.handGroup.visible = false;
    this.tools.leftHandGroup.visible = false;
    this.elWardrobeOverlay.classList.remove('active');
    this.elMirrorOverlay.classList.remove('active');
    this.elHuntOverlay.classList.remove('active');
    this.elJumpscareOverlay.classList.add('active');
    this.elDamageFlash.classList.add('flash');
    setTimeout(() => this.elDamageFlash.classList.remove('flash'), 450);

    this.audio.play('jumpscare_scream', 1.0);
    this.audio.play('pmh_jumpscare', 0.95);
    this.ghostCtrl.showJumpscarePose(this.camera.position, this.yaw);
  }

  private updateJumpscare(dt: number, time: number): void {
    this.jumpscareTimer -= dt;
    this.ghostCtrl.tickMixer(dt);

    if (this.jumpscareTimer <= 0.35 && !this.jumpscareFallPlayed) {
      this.jumpscareFallPlayed = true;
      this.audio.play('body_fall', 0.96);
      this.audio.play('hit', 0.85);
    }

    // Dramatic zoom-in & violent camera shake locked right onto the ghost's face!
    const progress = THREE.MathUtils.clamp((1.25 - this.jumpscareTimer) / 1.25, 0, 1);
    this.camera.fov = THREE.MathUtils.lerp(70, 44, Math.min(1, progress * 2.2));
    this.camera.updateProjectionMatrix();

    const shake = 0.085 * (1 - progress * 0.25);
    this.camera.quaternion.setFromEuler(
      new THREE.Euler(
        Math.sin(time * 74) * shake,
        this.yaw + Math.cos(time * 63) * shake,
        Math.sin(time * 52) * shake * 1.4,
        'YXZ'
      )
    );
    this.ghostCtrl.showJumpscarePose(this.camera.position, this.yaw);

    if (this.jumpscareTimer <= 0) {
      this.isJumpscaring = false;
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
      this.elJumpscareOverlay.classList.remove('active');
      this.finishInvestigation('caught');
    }
  }

  private updateWeather(dt: number, time: number): void {
    if (!this.world) return;

    // 1. Falling outdoor rain drizzle (skipped in Low Graphics mode)
    if (this.world.rainParticles.visible) {
      const posAttr = this.world.rainParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 13.5;
        if (arr[i] < 0.2) {
          arr[i] = 14.5 + Math.random() * 2.0;
        }
      }
      posAttr.needsUpdate = true;
    }

    // 2. Gentle drifting banana-grove fireflies (skipped in Low Graphics mode)
    if (this.world.fireflyParticles.visible) {
      const ffAttr = this.world.fireflyParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ffArr = ffAttr.array as Float32Array;
      for (let i = 0; i < ffArr.length; i += 3) {
        ffArr[i + 1] += Math.sin(time * 1.6 + i * 0.7) * dt * 0.24;
      }
      ffAttr.needsUpdate = true;
      const ffMat = this.world.fireflyParticles.material as THREE.PointsMaterial;
      ffMat.opacity = 0.58 + Math.sin(time * 2.4) * 0.24;
    }

    // 3. Buddha altar under-light flickering (stays 0 if snuffed out by high-wrath twist!)
    if (this.world.altarUnderLight) {
      this.world.altarUnderLight.intensity = this.altarCandlesSnuffed
        ? 0
        : this.ghostCtrl.isHunting
          ? Math.random() > 0.5 ? 1.8 : 0.1
          : 1.25 + Math.sin(time * 9.5) * 0.16;
    }

    // 3b. Map #2 Abandoned Temple Crematorium dying ember pulse!
    if (this.world.crematoriumLight && this.world.templeGroup.visible) {
      this.world.crematoriumLight.intensity = this.ghostCtrl.isHunting
        ? Math.random() > 0.45 ? 4.8 : 0.4
        : 2.3 + Math.sin(time * 5.2) * 0.48 + Math.sin(time * 13.7) * 0.22;
    }

    // 4. Periodic double-flash cold blue-white lightning + delayed thunder rumble (no harsh red screen!)
    if (this.lightningFlashTimer > 0) {
      this.lightningFlashTimer = Math.max(0, this.lightningFlashTimer - dt);
      const t = this.lightningFlashTimer;
      // Crisp pale blue-white double-strike flicker
      if (t > 0.34) {
        this.world.lightningLight.intensity = 3.1;
      } else if (t > 0.24) {
        this.world.lightningLight.intensity = 0.25;
      } else if (t > 0.12) {
        this.world.lightningLight.intensity = 2.2;
      } else {
        this.world.lightningLight.intensity = (t / 0.12) * 1.4;
      }
    } else {
      this.world.lightningLight.intensity = 0;
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 22 + Math.random() * 16;
        this.lightningFlashTimer = 0.44;
        this.thunderPendingTimer = 0.52;
      }
    }

    if (this.thunderPendingTimer > 0) {
      this.thunderPendingTimer -= dt;
      if (this.thunderPendingTimer <= 0 && this.state.phase === 'playing') {
        const vol = this.playerRoom === 'yard' ? 0.92 : 0.56;
        this.audio.play('thunder_rumble', vol, 0.92 + Math.random() * 0.14);
      }
    }
  }

  private updateHudCounters(): void {
    const s = Math.round(this.sanity);
    const buffTag = this.blessingTimer > 0 ? ' • เจ้าที่คุ้มครอง' : '';
    this.elSanityVal.textContent = s <= 25 ? `${s}% (ขวัญผวา!)` : `${s}%${buffTag}`;
    this.elSanityFill.style.width = `${s}%`;

    const mins = Math.floor(this.state.elapsedSeconds / 60);
    const secs = Math.floor(this.state.elapsedSeconds % 60);
    this.elClock.textContent = `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} น.`;

    // Keep in-game objective hint box hidden for pure horror immersion
    this.elObjective.classList.add('hidden');
  }

  public getStateSnapshot(): MultiplayerReadyGameState {
    return structuredClone(this.state);
  }

  private checkHubCollision(nx: number, nz: number): boolean {
    const r = 0.34;
    for (const box of this.world.tamnakColliders) {
      if (nx + r > box.minX && nx - r < box.maxX && nz + r > box.minZ && nz - r < box.maxZ) {
        return true;
      }
    }
    return false;
  }

  private updateHubPlayer(dt: number, time: number): void {
    if (this.hubModalOpen) return;

    const turnSpeed = 1.9;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD')) moveR += 1;
    if (this.keys.has('KeyA')) moveR -= 1;

    const joyMag = Math.hypot(this.joyX, this.joyY);
    if (joyMag > 0.12) {
      moveF += this.joyY;
      moveR += this.joyX;
    }

    const isMoving = Math.abs(moveF) > 0.05 || Math.abs(moveR) > 0.05;
    if (isMoving) {
      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || joyMag > 0.88;
      const speed = sprinting ? 4.2 : 2.95;
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const dir = new THREE.Vector3()
        .addScaledVector(fwd, moveF)
        .addScaledVector(right, moveR)
        .normalize();

      const nextX = this.playerPos.x + dir.x * speed * dt;
      if (!this.checkHubCollision(nextX, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      const nextZ = this.playerPos.z + dir.z * speed * dt;
      if (!this.checkHubCollision(this.playerPos.x, nextZ)) {
        this.playerPos.z = nextZ;
      }
    }

    const bob = isMoving ? Math.sin(time * 8.5) * 0.038 : 0;
    this.camera.position.set(this.playerPos.x, 1.65 + bob, this.playerPos.z);
    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
  }

  private updateHubInteractRaycast(): void {
    if (this.hubModalOpen) {
      this.setInteractTarget(null);
      return;
    }

    // Helper: check proximity + ensure player is generally facing the station (not behind their back)
    const lookX = -Math.sin(this.yaw);
    const lookZ = -Math.cos(this.yaw);
    const isNearAndFacing = (pos: THREE.Vector3, maxDist: number, minDot = 0.25): boolean => {
      const dx = pos.x - this.playerPos.x;
      const dz = pos.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist) return false;
      if (d < 0.35) return true;
      return (dx * lookX + dz * lookZ) / d >= minDot;
    };

    // Distance + facing checks for the 5 key Tamnak Pho Khru stations
    if (isNearAndFacing(this.world.tamnakShopPos, 2.35, 0.2)) {
      this.setInteractTarget({
        type: 'tamnak_shop',
        prompt: this.isTouchDevice
          ? 'เปิดโต๊ะขันครู — เช่าบูชาของขลัง & เครื่องรางพ่อครู'
          : '[E] โต๊ะขันครูพ่อครู — เช่าบูชาของขลัง & เครื่องรางถาวร',
        shortLabel: 'เช่าบูชา',
      });
      return;
    }

    if (isNearAndFacing(this.world.tamnakBoardPos, 2.25, 0.2)) {
      this.setInteractTarget({
        type: 'tamnak_board',
        prompt: this.isTouchDevice
          ? 'ดูบอร์ดคดีอาถรรพ์ — ปรับคืนและสายความถนัด'
          : '[E] บอร์ดคดีอาถรรพ์ — เลือกคืนและสายความถนัด',
        shortLabel: 'บอร์ดคดี',
      });
      return;
    }

    if (isNearAndFacing(this.world.tamnakBestiaryPos, 2.2, 0.2)) {
      this.setInteractTarget({
        type: 'tamnak_bestiary',
        prompt: this.isTouchDevice
          ? 'เปิดสมุดทำเนียบผี 6 ตน'
          : '[E] เปิดสมุดทำเนียบผี 6 ตน',
        shortLabel: 'ทำเนียบผี',
      });
      return;
    }

    if (isNearAndFacing(this.world.tamnakMonkPos, 2.05, 0.2)) {
      this.setInteractTarget({
        type: 'tamnak_tutorial',
        prompt: this.isTouchDevice
          ? 'ฝึกทำพิธีกับหลวงพี่'
          : '[E] คุยหลวงพี่ — เข้าคืนฝึกทำพิธีตรวจเรือน',
        shortLabel: 'ฝึกหลวงพี่',
      });
      return;
    }

    if (isNearAndFacing(this.world.tamnakDepartPos, 2.0, 0.35)) {
      const destName = getMapById(this.profileMgr.profile.selectedMap).name;
      this.setInteractTarget({
        type: 'tamnak_depart',
        prompt: this.isTouchDevice
          ? `เปิดประตูออกเดินทางสู่${destName}!`
          : `[E] เปิดประตูออกเดินทางสู่${destName}!`,
        shortLabel: 'ออกล่า!',
      });
      return;
    }

    // Raycast against Tamnak props & friends
    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    this.raycaster.far = 3.5;
    const hits = this.raycaster.intersectObjects(this.world.tamnakGroup.children, true);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      if (ud.interactType === 'tamnak_shop') {
        this.setInteractTarget({
          type: 'tamnak_shop',
          prompt: '[E] โต๊ะขันครูพ่อครู — เช่าบูชาของขลัง & เครื่องรางถาวร',
          shortLabel: 'เช่าบูชา',
        });
        return;
      } else if (ud.interactType === 'tamnak_board') {
        this.setInteractTarget({
          type: 'tamnak_board',
          prompt: '[E] บอร์ดคดีอาถรรพ์ — เลือกคืนและสายความถนัด',
          shortLabel: 'บอร์ดคดี',
        });
        return;
      } else if (ud.interactType === 'tamnak_bestiary') {
        this.setInteractTarget({
          type: 'tamnak_bestiary',
          prompt: '[E] เปิดสมุดทำเนียบผี 6 ตน',
          shortLabel: 'ทำเนียบผี',
        });
        return;
      } else if (ud.interactType === 'tamnak_depart') {
        const destName = getMapById(this.profileMgr.profile.selectedMap).name;
        this.setInteractTarget({
          type: 'tamnak_depart',
          prompt: `[E] เปิดประตูออกเดินทางสู่${destName}!`,
          shortLabel: 'ออกล่า!',
        });
        return;
      } else if (ud.interactType === 'tamnak_tutorial') {
        this.setInteractTarget({
          type: 'tamnak_tutorial',
          prompt: '[E] คุยหลวงพี่ — เข้าคืนฝึกทำพิธีตรวจเรือน',
          shortLabel: 'ฝึกหลวงพี่',
        });
        return;
      } else if (ud.interactType === 'tamnak_friend') {
        const fr = this.world.tamnakFriends.find((f) => f.id === ud.friendId);
        if (fr) {
          this.setInteractTarget({
            type: 'tamnak_friend',
            id: fr.id,
            prompt: this.isTouchDevice
              ? `คุยกับ ${fr.name}`
              : `[E] คุยกับ ${fr.name} — ${fr.role}`,
            shortLabel: `คุย${fr.name}`,
          });
          return;
        }
      }
    }

    this.setInteractTarget(null);
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const time = this.clock.elapsedTime;

    // Live local microphone activity meter (pulsates HUD button & alerts hunting ghost!)
    const micLevel = this.micStream ? this.audio.getLocalMicLevel() : 0;
    const playerTalking = micLevel > 0.14;
    this.elBtnMicToggle.classList.toggle('mic-talking', playerTalking);

    if (this.state.phase === 'menu' || this.state.phase === 'title') {
      this.updateWeather(dt, time);
      // Slow moody cinematic orbit framing the towering 2-story haunted Thai house on the right of the left-rail menu
      this.camera.position.set(
        Math.sin(time * 0.12) * 4.5 - 2.2,
        3.8 + Math.sin(time * 0.22) * 0.22,
        18.2 + Math.cos(time * 0.12) * 1.4
      );
      this.camera.lookAt(-1.6, 3.4, 0.5);
    } else if (this.state.phase === 'hub') {
      this.updateHubPlayer(dt, time);
      this.updateHubInteractRaycast();
      this.audio.updateListener(this.playerPos.x, this.camera.position.y, this.playerPos.z, this.yaw, this.pitch);
      this.audio.updateAmbience(dt, true, 100, false, false);
      if (this.net.isConnected()) {
        this.updateRemoteAvatars(dt, time);
        this.netSyncAccum += dt;
        if (this.netSyncAccum >= 0.065) {
          this.netSyncAccum = 0;
          this.net.sendLocalPlayerState({
            x: this.playerPos.x,
            y: this.playerPos.y,
            z: this.playerPos.z,
            yaw: this.yaw,
            phase: 'hub',
            lanternLit: false,
            alive: true,
            spectator: false,
            activeTool: 'lantern',
          });
        }
      }
    } else if (this.state.phase === 'playing') {
      this.updateWeather(dt, time);

      if (this.isJumpscaring) {
        this.updateJumpscare(dt, time);
        this.renderer.render(this.scene, this.camera);
        return;
      }

      this.state.elapsedSeconds += dt;
      const isMoving = this.updatePlayer(dt, time);
      this.updateDoors(dt);
      this.updateMonkGuide(dt, time);
      this.updateInteractRaycast();
      this.audio.updateListener(this.playerPos.x, this.camera.position.y, this.playerPos.z, this.yaw, this.pitch);

      // Freezing Cold Breath & Frost Vignette inside the Haunted Room!
      const inHauntedRoom =
        !this.isSpectator &&
        this.playerRoom !== 'yard' &&
        this.ghostCtrl.hauntedRoom &&
        this.playerRoom === this.ghostCtrl.hauntedRoom.id;
      this.elColdOverlay.classList.toggle('active', inHauntedRoom);
      this.tools.updateColdBreath(dt, inHauntedRoom, () => {
        this.audio.play('inhale', 0.24, 0.92 + Math.random() * 0.12);
        if (!this.coldBreathNoticed) {
          this.coldBreathNoticed = true;
          this.showToast('ลมหายใจของคุณกลายเป็นไอเย็น... ห้องนี้เย็นยะเยือกผิดปกติ!', true);
          this.addLog(`สัมผัสได้ถึงไอเย็นผิดปกติใน${this.ghostCtrl.hauntedRoom.name}`);
        }
      });

      // Eerie rattling on Thai Ghost Jar (หม้อแม่นาค) when ghost is angry or nearby
      if (this.world.ghostJar) {
        const rattle =
          !this.ghostJarSealed &&
          (this.ghostCtrl.isHunting || this.ghostCtrl.huntWarningActive || this.playerRoom === 'shrine');
        this.world.ghostJar.rotation.z = rattle ? Math.sin(time * 24) * 0.065 : 0;
        this.world.ghostJarLight.intensity = this.ghostJarSealed
          ? 1.4
          : 0.9 + Math.sin(time * 6) * 0.35;
      }

      if (!this.isFainting && !this.isSpectator) {
        const isUsingMirror = this.state.players.local.isUsingMirror;
        this.tools.update(
          dt,
          time,
          this.ghostCtrl.ghost,
          this.ghostCtrl.hauntedRoom.id,
          this.playerRoom,
          this.playerPos,
          this.ghostCtrl.root.position,
          this.sanity,
          this.ghostCtrl.isHunting,
          isMoving,
          (msg, logEntry) => {
            this.audio.play('energy_pulse', 0.65);
            this.showToast(msg, true);
            this.addLog(logEntry);
            this.completeBonusObjective('evidence_tool');
          }
        );

        // Co-op Client follows Host-authoritative Ghost snapshot; Solo & Host run full Ghost AI!
        if (this.net.isClient()) {
          if (this.latestRemoteGhost) {
            const wasHunting = this.ghostCtrl.isHunting;
            this.ghostCtrl.applyRemoteSnapshot(this.latestRemoteGhost, dt, time, this.playerPos, this.audio);
            if (wasHunting !== this.ghostCtrl.isHunting) {
              this.state.isHunting = this.ghostCtrl.isHunting;
              this.elHuntOverlay.classList.toggle('active', this.ghostCtrl.isHunting);
              const front = this.world.doors.find((d) => d.id === 'front');
              if (front) front.lockedForHunt = this.ghostCtrl.isHunting;
            }
            // Local catch check for Co-op Clients during Host's Hunt
            if (
              this.ghostCtrl.isHunting &&
              this.playerRoom !== 'yard' &&
              !(this.hidingWardrobe && !this.tools.lanternLit && !playerTalking)
            ) {
              const distG = Math.hypot(
                this.playerPos.x - this.ghostCtrl.root.position.x,
                this.playerPos.z - this.ghostCtrl.root.position.z
              );
              if (distG < 1.25) {
                if (this.takrutActive) {
                  this.takrutActive = false;
                  this.sanity = Math.min(100, this.sanity + 20);
                  this.updateCharmHud();
                  this.showToast('เปรี๊ยะ!! ตะกรุดโทนพ่อครูรับเคราะห์แทนคุณไว้ได้ (+20% ขวัญ)!', false);
                } else {
                  this.startJumpscare();
                }
              }
            }
          }
        } else {
          const diffCfg = getDifficultyConfig(this.profileMgr.profile.difficulty);
          const activityMult = (this.disrespectedShrine ? 1.25 : 1.0) * diffCfg.activityMult;
          this.ghostCtrl.update(
            dt,
            time,
            this.playerPos,
            this.yaw,
            this.playerRoom,
            this.sanity,
            this.isSprinting,
            isUsingMirror,
            this.isBetweenLegs,
            this.hidingWardrobe !== null,
            activityMult,
            this.world,
            this.tools,
            this.audio,
            {
              onToast: (m, sp, urgent) => this.showToast(m, sp, urgent),
              onLog: (entry) => this.addLog(entry),
              onSanityDrop: (amt) => {
                const lo = getLoadoutConfig(this.profileMgr.profile.loadout);
                const ch = this.profileMgr.getCharmModifiers();
                const minS = this.isTutorial ? 48 : 0;
                this.sanity = Math.max(minS, this.sanity - amt * lo.sanityDrainMult * ch.sanityDrainMult);
                this.elDamageFlash.classList.add('flash');
                setTimeout(() => this.elDamageFlash.classList.remove('flash'), 220);
              },
              onPlayerCaught: () => {
                if (this.takrutActive) {
                  this.takrutActive = false;
                  this.ghostCtrl.repelHunt(this.world, this.audio);
                  this.elHuntOverlay.classList.remove('active');
                  this.sanity = Math.min(100, this.sanity + 20);
                  this.elDamageFlash.classList.add('flash');
                  setTimeout(() => this.elDamageFlash.classList.remove('flash'), 360);
                  this.updateCharmHud();
                  this.showToast(
                    'เปรี๊ยะ!! ตะกรุดโทนพ่อครูขาดรับเคราะห์แทน! พลังอาคมดีดวิญญาณร้ายกระเด็นถอยไป (+20% ขวัญ)',
                    false
                  );
                  this.addLog('ตะกรุดโทนพ่อครูรับเคราะห์แทนตอนโดนผีจับ!');
                  return;
                }
                this.startJumpscare();
              },
              onHuntStateChange: (hunting) => {
                const wasHunting = this.state.isHunting;
                this.state.isHunting = hunting;
                if (hunting) {
                  this.isBetweenLegs = false;
                  this.elBtnMobileLegs.classList.remove('active');
                  this.triggerHaptic([80, 60, 120]);
                } else if (wasHunting && !this.isJumpscaring && !this.isFainting) {
                  this.completeBonusObjective('repel_hunt');
                }
                this.elHuntOverlay.classList.toggle('active', hunting);
              },
              onSoundCue: (wx, wz, intensity) => this.flashSoundDirection(wx, wz, intensity),
              onRoomShift: (newRoom) => {
                this.showToast('ลมเย็นเปลี่ยนทิศ... วิญญาณอาจย้ายห้องสิงในเรือนแล้ว!', true);
                this.addLog(`สัมผัสได้ว่าวิญญาณย้ายห้องสิง`);
                if (this.net.isHost()) {
                  this.net.send({ type: 'ghost_room_shift', roomId: newRoom.id });
                }
              },
              onHaptic: (pattern) => this.triggerHaptic(pattern),
            },
            playerTalking || this.staminaExhausted,
            diffCfg.id === 'hard' || diffCfg.id === 'nightmare',
            [...this.net.players.values()].filter((p) => p.id !== this.net.localId)
          );

          if (this.net.isHost()) {
            this.ghostSyncAccum += dt;
            if (this.ghostSyncAccum >= 0.07) {
              this.ghostSyncAccum = 0;
              this.net.sendGhostSync(this.ghostCtrl.getSyncSnapshot());
            }
          }
        }
      } else if (this.isSpectator && this.net.isClient() && this.latestRemoteGhost) {
        this.ghostCtrl.applyRemoteSnapshot(this.latestRemoteGhost, dt, time, this.playerPos, this.audio);
      }

      if (this.net.isConnected()) {
        this.updateRemoteAvatars(dt, time);
        this.netSyncAccum += dt;
        if (this.netSyncAccum >= 0.065) {
          this.netSyncAccum = 0;
          this.net.sendLocalPlayerState({
            x: this.playerPos.x,
            y: this.playerPos.y,
            z: this.playerPos.z,
            yaw: this.yaw,
            phase: 'playing',
            lanternLit: this.tools.lanternLit,
            alive: !this.isSpectator && !this.isFainting,
            spectator: this.isSpectator,
            activeTool: this.tools.activeTool,
          });
        }
      }

      this.audio.updateAmbience(
        dt,
        this.playerRoom === 'yard',
        this.sanity,
        this.ghostCtrl.isHunting,
        inHauntedRoom
      );
      if (this.ghostCtrl.spiritOrbsGroup.visible) {
        this.completeBonusObjective('mirror_sight');
      }
      if (this.exorcismCooldown > 0) {
        this.exorcismCooldown = Math.max(0, this.exorcismCooldown - dt);
      }
      this.updateSoundEdges(dt);
      this.updateHotbarUI();
      this.updateHudCounters();
    } else if (this.state.phase === 'ouija') {
      // Gradual fear increase while sitting at the Phi Thuai Kaeo board!
      this.state.elapsedSeconds += dt;
      if (!this.ouijaBroken) {
        const diffCfg = getDifficultyConfig(this.profileMgr.profile.difficulty);
        const loCfg = getLoadoutConfig(this.profileMgr.profile.loadout);
        const drainRate =
          (this.ouijaBusy ? 3.2 : 2.3) * diffCfg.sanityDrainMult * loCfg.sanityDrainMult;
        this.sanity = Math.max(4, this.sanity - drainRate * dt);
        const s = Math.round(this.sanity);
        this.elOuijaSanityVal.textContent = s <= 45 ? `${s}% (มือสั่น!)` : `${s}%`;
        this.elOuijaSanityFill.style.width = `${s}%`;

        const trembling = this.sanity <= 45;
        this.elOuijaCup.classList.toggle('trembling', trembling);
        this.elOuijaTrembleWarn.classList.toggle('hidden', !trembling);

        if (trembling) {
          this.world.ouijaCup.rotation.z = Math.sin(time * 42) * 0.09;
          this.panicBreathCooldown -= dt;
          if (this.panicBreathCooldown <= 0) {
            this.panicBreathCooldown = 2.4 + Math.random() * 1.4;
            this.audio.play(Math.random() > 0.45 ? 'heartbeat' : 'breathing', 0.65);
          }
          // Hesitating too long with very low sanity risks knocking the glass over!
          if (!this.ouijaBusy && this.sanity <= 32 && Math.random() < dt * 0.16) {
            void this.triggerOuijaTippedHunt('tipped');
          }
        } else {
          this.world.ouijaCup.rotation.z = 0;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  // --- UPGRADE SYSTEMS: Stamina HUD, Bonus Objectives, Exorcism Phase, Visual Sound & Haptics ---
  private triggerHaptic(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  private initUpgradeHud(): void {
    if (document.getElementById('upgrade-hud-styles')) return;
    const style = document.createElement('style');
    style.id = 'upgrade-hud-styles';
    style.textContent = `
      #stamina-bar-wrap {
        position: fixed;
        bottom: 92px;
        left: 50%;
        transform: translateX(-50%);
        width: min(210px, 48vw);
        height: 7px;
        background: rgba(12, 10, 9, 0.72);
        border: 1px solid rgba(226, 162, 74, 0.35);
        border-radius: 999px;
        overflow: hidden;
        pointer-events: none;
        z-index: 24;
        opacity: 0;
        transition: opacity 0.25s ease;
      }
      #stamina-bar-wrap.visible { opacity: 1; }
      #stamina-bar-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #e2a24a, #7fe3a8);
        transition: width 0.08s linear;
      }
      #stamina-bar-wrap.exhausted #stamina-bar-fill {
        background: linear-gradient(90deg, #d4372c, #ff7a59);
      }
      #bonus-objectives-panel {
        position: fixed;
        top: 136px;
        left: 14px;
        width: min(245px, 44vw);
        background: rgba(14, 10, 9, 0.76);
        border: 1px solid rgba(226, 162, 74, 0.28);
        border-radius: 8px;
        padding: 8px 10px;
        color: #f3e4cb;
        font-size: 0.74rem;
        line-height: 1.35;
        pointer-events: none;
        z-index: 22;
      }
      #bonus-objectives-panel .obj-title {
        font-weight: 700;
        color: #f2c96b;
        margin-bottom: 4px;
        font-size: 0.76rem;
      }
      #bonus-objectives-panel .obj-item.done {
        color: #7ee3a6;
        text-decoration: line-through;
        opacity: 0.82;
      }
      #exorcism-banner {
        position: fixed;
        top: 52px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(66, 14, 12, 0.92);
        border: 1px solid rgba(255, 198, 92, 0.75);
        color: #ffe9be;
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 700;
        z-index: 28;
        pointer-events: none;
        white-space: nowrap;
      }
      #exorcism-choice-modal {
        position: fixed;
        inset: 0;
        background: rgba(6, 4, 4, 0.82);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 95;
        padding: 16px;
      }
      #exorcism-choice-modal.hidden { display: none !important; }
      .exorcism-card {
        max-width: 420px;
        width: 100%;
        background: #17100e;
        border: 1px solid rgba(242, 201, 107, 0.55);
        border-radius: 12px;
        padding: 20px;
        color: #f6e7ce;
        text-align: center;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.65);
      }
      .exorcism-card h3 { margin: 0 0 8px; color: #f5ca6d; font-size: 1.15rem; }
      .exorcism-card p { margin: 0 0 16px; font-size: 0.9rem; line-height: 1.5; color: #e2d2b8; }
      .exorcism-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
      .exorcism-actions button {
        padding: 10px 16px;
        border-radius: 8px;
        border: 1px solid rgba(242, 201, 107, 0.5);
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }
      .exorcism-actions .btn-exorcise {
        background: linear-gradient(135deg, #b8291e, #7a140d);
        color: #fff2d6;
      }
      .exorcism-actions .btn-finish {
        background: rgba(34, 26, 22, 0.95);
        color: #f0dec0;
      }
      .sound-edge {
        position: fixed;
        pointer-events: none;
        z-index: 21;
        opacity: 0;
        transition: opacity 0.14s ease-out;
      }
      .sound-edge.top { top: 0; left: 15%; right: 15%; height: 22px; background: linear-gradient(to bottom, rgba(255, 110, 72, 0.72), transparent); }
      .sound-edge.bottom { bottom: 0; left: 15%; right: 15%; height: 22px; background: linear-gradient(to top, rgba(255, 110, 72, 0.72), transparent); }
      .sound-edge.left { left: 0; top: 18%; bottom: 18%; width: 22px; background: linear-gradient(to right, rgba(255, 110, 72, 0.72), transparent); }
      .sound-edge.right { right: 0; top: 18%; bottom: 18%; width: 22px; background: linear-gradient(to left, rgba(255, 110, 72, 0.72), transparent); }
      @media (max-width: 768px) {
        #bonus-objectives-panel { top: 112px; left: 8px; width: 175px; font-size: 0.68rem; padding: 6px 8px; }
        #stamina-bar-wrap { bottom: 116px; }
      }
    `;
    document.head.appendChild(style);

    const hudRoot = document.getElementById('hud') ?? document.body;

    const stWrap = document.createElement('div');
    stWrap.id = 'stamina-bar-wrap';
    const stFill = document.createElement('div');
    stFill.id = 'stamina-bar-fill';
    stWrap.appendChild(stFill);
    hudRoot.appendChild(stWrap);
    this.elStaminaWrap = stWrap;
    this.elStaminaFill = stFill;

    const objBox = document.createElement('div');
    objBox.id = 'bonus-objectives-panel';
    objBox.className = 'hidden';
    hudRoot.appendChild(objBox);
    this.elObjectivesBox = objBox;

    const exoBanner = document.createElement('div');
    exoBanner.id = 'exorcism-banner';
    exoBanner.className = 'hidden';
    hudRoot.appendChild(exoBanner);
    this.elExorcismBanner = exoBanner;

    const edges = {
      top: document.createElement('div'),
      bottom: document.createElement('div'),
      left: document.createElement('div'),
      right: document.createElement('div'),
    };
    (Object.keys(edges) as ('top' | 'bottom' | 'left' | 'right')[]).forEach((dir) => {
      edges[dir].className = `sound-edge ${dir}`;
      hudRoot.appendChild(edges[dir]);
    });
    this.elSoundEdges = edges;

    const modal = document.createElement('div');
    modal.id = 'exorcism-choice-modal';
    modal.className = 'hidden';
    modal.innerHTML = `
      <div class="exorcism-card">
        <h3>⚡ ระบุชนิดผีถูกต้อง! ต้องการทำพิธีสะกดวิญญาณไหม?</h3>
        <p>เข้าไปที่ห้องผีสิงแล้วกด [E] (หรือปุ่ม "สะกดผี") บริกรรมคาถาให้ครบ 3 ขั้น เพื่อสะกดวิญญาณและรับ <strong>เบี้ยแก้คูณ 2</strong> (เสี่ยงผีพิโรธ!)</p>
        <div class="exorcism-actions">
          <button type="button" class="btn-exorcise" id="btn-start-exorcism">⚡ ทำพิธีสะกดผี (×2 เบี้ยแก้)</button>
          <button type="button" class="btn-finish" id="btn-skip-exorcism">✓ จบงานรับรางวัลเลย</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    this.elExorcismChoiceModal = modal;

    modal.querySelector('#btn-start-exorcism')?.addEventListener('click', () => {
      modal.classList.add('hidden');
      this.closeJournal();
      this.exorcismActive = true;
      this.exorcismStep = 0;
      this.exorcismDone = false;
      this.updateExorcismHud();
      this.showToast(
        `เริ่มพิธีสะกดวิญญาณ! กลับไปที่ "${this.ghostCtrl.hauntedRoom.name}" แล้วกด [E] สะกดให้ครบ 3 ขั้น`,
        true,
        true
      );
      if (this.net.isConnected()) {
        this.net.send({ type: 'exorcism_update', active: true, step: 0, done: false });
      }
    });

    modal.querySelector('#btn-skip-exorcism')?.addEventListener('click', () => {
      modal.classList.add('hidden');
      if (this.net.isConnected() && this.state.selectedGhostGuess) {
        this.net.send({
          type: 'verdict',
          guessedGhostId: this.state.selectedGhostGuess,
          senderName: this.profileMgr.profile.playerName,
        });
      }
      this.finishInvestigation('submitted');
    });
  }

  private updateStaminaHud(): void {
    if (!this.elStaminaWrap || !this.elStaminaFill) return;
    this.elStaminaFill.style.width = `${Math.round(this.stamina)}%`;
    this.elStaminaWrap.classList.toggle('visible', this.stamina < 99 || this.staminaExhausted);
    this.elStaminaWrap.classList.toggle('exhausted', this.staminaExhausted);
  }

  private rollBonusObjectives(tutorialMode: boolean): void {
    if (tutorialMode) {
      this.bonusObjectives = [];
      this.renderBonusObjectives();
      return;
    }
    const pool = [
      { id: 'place_two', label: 'วางของขลังในห้องผีสิง 2 ชิ้น' },
      { id: 'evidence_tool', label: 'พบหลักฐานจากอุปกรณ์อาคม' },
      { id: 'mirror_sight', label: 'เห็นเงาผ่านกระจก/ลอดหว่างขา' },
      { id: 'repel_hunt', label: 'รอดจากการออกล่าหรือใช้ผ้ายันต์ไล่' },
      { id: 'ouija_safe', label: 'สื่อสารผ่านผีถ้วยแก้วโดยถ้วยไม่แตก' },
    ];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.bonusObjectives = pool.slice(0, 3).map((o) => ({ ...o, done: false }));
    this.renderBonusObjectives();
  }

  private completeBonusObjective(id: string): void {
    const obj = this.bonusObjectives.find((o) => o.id === id && !o.done);
    if (!obj) return;
    obj.done = true;
    this.renderBonusObjectives();
    this.showToast(`✓ สำเร็จภารกิจรอง: ${obj.label} (+15 เบี้ยแก้)`, false);
  }

  private renderBonusObjectives(): void {
    if (!this.elObjectivesBox) return;
    if (this.bonusObjectives.length === 0) {
      this.elObjectivesBox.classList.add('hidden');
      return;
    }
    this.elObjectivesBox.classList.remove('hidden');
    this.elObjectivesBox.innerHTML =
      `<div class="obj-title">📜 ภารกิจรอง (+15 เบี้ยแก้/ข้อ)</div>` +
      this.bonusObjectives
        .map((o) => `<div class="obj-item${o.done ? ' done' : ''}">${o.done ? '☑' : '☐'} ${o.label}</div>`)
        .join('');
  }

  private updateExorcismHud(): void {
    if (!this.elExorcismBanner) return;
    if (!this.exorcismActive || this.exorcismDone) {
      this.elExorcismBanner.classList.add('hidden');
      return;
    }
    this.elExorcismBanner.classList.remove('hidden');
    this.elExorcismBanner.textContent = `⚡ พิธีสะกดวิญญาณ (${this.exorcismStep}/3) — ไปที่${this.ghostCtrl.hauntedRoom.name}`;
  }

  private performExorcismStep(): void {
    if (!this.exorcismActive || this.exorcismDone || this.exorcismCooldown > 0) return;
    this.exorcismCooldown = 2.4;
    this.exorcismStep++;
    this.audio.playRitualChime();
    this.audio.play('energy_pulse', 0.85);
    this.triggerHaptic([60, 40, 100]);
    this.sanity = Math.max(8, this.sanity - 10);

    if (this.exorcismStep >= 3) {
      this.exorcismDone = true;
      this.exorcismActive = false;
      this.updateExorcismHud();
      this.audio.play('scream', 0.9, 1.25);
      this.showToast('เปรี้ยง!! วิญญาณร้ายถูกสะกดเรียบร้อยแล้ว! (รับเบี้ยแก้ ×2)', false, true);
      if (this.net.isConnected()) {
        this.net.send({ type: 'exorcism_update', active: false, step: 3, done: true });
        if (this.state.selectedGhostGuess) {
          this.net.send({
            type: 'verdict',
            guessedGhostId: this.state.selectedGhostGuess,
            senderName: this.profileMgr.profile.playerName,
          });
        }
      }
      window.setTimeout(() => this.finishInvestigation('submitted'), 1200);
    } else {
      this.updateExorcismHud();
      this.audio.play('growl', 0.85);
      this.showToast(
        `บริกรรมคาถาขั้นที่ ${this.exorcismStep}/3 สำเร็จ! วิญญาณกำลังดิ้นรน — กดสะกดต่อให้ครบ!`,
        true,
        true
      );
      if (this.net.isConnected()) {
        this.net.send({ type: 'exorcism_update', active: true, step: this.exorcismStep, done: false });
      }
    }
  }

  private flashSoundDirection(wx: number, wz: number, intensity = 0.85): void {
    if (!this.elSoundEdges) return;
    const dx = wx - this.playerPos.x;
    const dz = wz - this.playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.4 || dist > 22) return;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const nx = dx / dist;
    const nz = dz / dist;
    const dotFwd = nx * fwdX + nz * fwdZ;
    const dotRight = nx * rightX + nz * rightZ;

    let edge: 'top' | 'bottom' | 'left' | 'right';
    if (Math.abs(dotRight) >= Math.abs(dotFwd)) {
      edge = dotRight > 0 ? 'right' : 'left';
    } else {
      edge = dotFwd > 0 ? 'top' : 'bottom';
    }
    this.soundEdgeTimers[edge] = Math.max(this.soundEdgeTimers[edge], 0.95);
    this.elSoundEdges[edge].style.opacity = String(Math.min(1, 0.35 + intensity * 0.65));
  }

  private updateSoundEdges(dt: number): void {
    if (!this.elSoundEdges) return;
    for (const dir of ['top', 'bottom', 'left', 'right'] as const) {
      if (this.soundEdgeTimers[dir] > 0) {
        this.soundEdgeTimers[dir] = Math.max(0, this.soundEdgeTimers[dir] - dt);
        if (this.soundEdgeTimers[dir] <= 0) {
          this.elSoundEdges[dir].style.opacity = '0';
        }
      }
    }
  }

  // --- THAI VOICE PROVOCATION (Web Speech API) ---
  private startVoiceRecognition(): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SpeechRecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecCtor) return;

    this.stopVoiceRecognition();
    try {
      const rec = new SpeechRecCtor();
      rec.lang = 'th-TH';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        if (!event?.results) return;
        let latestText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          latestText += ' ' + (event.results[i]?.[0]?.transcript ?? '');
        }
        const cleaned = latestText.trim().toLowerCase();
        if (cleaned) {
          this.handleVoiceTranscript(cleaned);
        }
      };

      rec.onerror = () => {
        // Ignore transient no-speech / network errors gracefully
      };

      rec.onend = () => {
        // Auto-restart while player's microphone remains enabled
        if (this.micStream && this.speechRec === rec) {
          this.speechRestartTimer = window.setTimeout(() => {
            if (this.micStream && this.speechRec === rec) {
              try {
                rec.start();
              } catch {
                // Ignore if already started
              }
            }
          }, 350);
        }
      };

      this.speechRec = rec;
      rec.start();
    } catch {
      this.speechRec = null;
    }
  }

  private stopVoiceRecognition(): void {
    if (this.speechRestartTimer !== null) {
      window.clearTimeout(this.speechRestartTimer);
      this.speechRestartTimer = null;
    }
    if (this.speechRec) {
      const rec = this.speechRec;
      this.speechRec = null;
      try {
        rec.onend = null;
        rec.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }

  private handleVoiceTranscript(text: string): void {
    if (
      this.state.phase !== 'playing' ||
      this.playerRoom === 'yard' ||
      this.isSpectator ||
      this.isFainting ||
      !this.ghostCtrl.ghost
    ) {
      return;
    }

    const now = performance.now();
    if (now - this.lastVoiceProvokeAt < 3500) return;

    // 1. Check if player spoke the active ghost's name!
    const ghostNameKeywords: Record<string, string[]> = {
      krasue: ['กระสือ'],
      nang_tani: ['นางตานี', 'ตานี'],
      phi_pop: ['ผีปอบ', 'ปอบ'],
      phi_tai_hong: ['ตายโหง'],
      kuman: ['กุมาร', 'กุมารทอง'],
      nang_ram: ['นางรำ'],
    };
    const activeNames = ghostNameKeywords[this.ghostCtrl.ghost.id] ?? [];

    // 2. Thai & English profanity / aggressive insults
    const profanityWords = [
      'ไอ้ผี', 'อีผี', 'สัส', 'สัด', 'เหี้ย', 'เชี่ย', 'ควย', 'แม่ง',
      'เย็ด', 'ชิบหาย', 'ฉิบหาย', 'มึง', 'กู', 'กระจอก', 'กาก', 'ห่วย',
      'ไม่กลัวมึง', 'fuck', 'bitch', 'shit', 'bastard',
    ];

    // 3. Thai & English taunts / challenges
    const tauntWords = [
      'ออกมา', 'แน่จริง', 'กลัวที่ไหน', 'ผีไม่มีจริง', 'เก่งจริง', 'มาดิ',
      'มาเลย', 'อยู่ไหน', 'โผล่มา', 'ท้า', 'ขี้ขลาด', 'หลอกสิ', 'แน่ก็มา',
      'ไม่กลัว', 'เก่งนัก', 'come out', 'show yourself', 'scared', 'fight me',
    ];

    let severity: 'taunt' | 'profanity' | 'ghost_name' | null = null;
    if (activeNames.some((kw) => text.includes(kw))) {
      severity = 'ghost_name';
    } else if (profanityWords.some((kw) => text.includes(kw))) {
      severity = 'profanity';
    } else if (tauntWords.some((kw) => text.includes(kw))) {
      severity = 'taunt';
    }

    if (!severity) return;
    this.lastVoiceProvokeAt = now;

    // Provoke ghost (if Co-op Client, relay provocation to Host so Host's authoritative Ghost gets angry!)
    if (this.net.isClient()) {
      this.net.send({
        type: 'voice_provoke',
        severity,
        senderName: this.profileMgr.profile.playerName,
      });
    }
    this.ghostCtrl.provokeByVoice(severity, this.audio, this.playerPos, {
      onHaptic: (p) => this.triggerHaptic(p),
      onSoundCue: (wx, wz, intensity) => this.flashSoundDirection(wx, wz, intensity),
    });

    // Small immediate sanity shock & red flash when provoking the spirit
    const drop = severity === 'taunt' ? 4 : 8;
    this.sanity = Math.max(this.isTutorial ? 48 : 0, this.sanity - drop);
    this.elDamageFlash.classList.add('flash');
    window.setTimeout(() => this.elDamageFlash.classList.remove('flash'), 240);
    this.addLog(
      severity === 'ghost_name'
        ? 'เอ่ยชื่อวิญญาณกลางเรือน! อาถรรพ์ปะทุรุนแรง'
        : severity === 'profanity'
          ? 'พูดคำหยาบหลบหลู่ในเรือน — วิญญาณพิโรธหนัก!'
          : 'พูดท้าทายวิญญาณในเรือน — บรรยากาศตึงเครียดขึ้น!'
    );
  }
}