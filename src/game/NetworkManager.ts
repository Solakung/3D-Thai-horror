import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import type { GhostSyncSnapshot } from './GhostController';
import type { DifficultyId } from './ProfileManager';
import type { GhostId, MapId, RoomId, ToolId } from './types';

export type CoopRole = 'solo' | 'host' | 'client';

export interface CoopPlayerInfo {
  id: string;
  name: string;
  slotIndex: number; // 0 = host, 1..3 = clients
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: 'hub' | 'playing';
  lanternLit: boolean;
  alive: boolean;
  spectator: boolean;
  activeTool: ToolId;
}

export type CoopMessage =
  | { type: 'hello'; name: string }
  | { type: 'room_full' }
  | { type: 'roster'; roomCode: string; players: CoopPlayerInfo[]; difficulty: DifficultyId; mapId: MapId }
  | {
      type: 'player_state';
      id: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      phase: 'hub' | 'playing';
      lanternLit: boolean;
      alive: boolean;
      spectator: boolean;
      activeTool: ToolId;
    }
  | { type: 'start_night'; ghostId: GhostId; hauntedRoomId: RoomId; difficulty: DifficultyId; mapId: MapId }
  | { type: 'return_hub' }
  | { type: 'ghost_sync'; snapshot: GhostSyncSnapshot }
  | { type: 'door_toggle'; doorId: string; isOpen: boolean }
  | {
      type: 'tool_placed';
      tool: 'incense' | 'holy_water' | 'powder' | 'yant';
      x: number;
      y: number;
      z: number;
      roomId: RoomId;
    }
  | { type: 'chat'; senderId: string; senderName: string; text: string }
  | { type: 'verdict'; guessedGhostId: GhostId; senderName: string }
  | { type: 'player_fallen'; id: string; name: string; slotIndex: number; x: number; z: number; yaw: number }
  | { type: 'table_pickup'; itemId: string }
  | { type: 'radio_toggle'; isOn: boolean }
  | { type: 'ghost_room_shift'; roomId: RoomId }
  | { type: 'exorcism_update'; active: boolean; step: number; done: boolean }
  | { type: 'voice_provoke'; severity: 'taunt' | 'profanity' | 'ghost_name'; senderName: string };

export interface CoopCallbacks {
  onStatusChange: (role: CoopRole, roomCode: string, statusText: string) => void;
  onRosterChange: (players: CoopPlayerInfo[], difficulty?: DifficultyId, mapId?: MapId) => void;
  onRemoteState: (msg: Extract<CoopMessage, { type: 'player_state' }>) => void;
  onStartNight: (ghostId: GhostId, hauntedRoomId: RoomId, difficulty: DifficultyId, mapId: MapId) => void;
  onReturnHub: () => void;
  onGhostSync: (snapshot: GhostSyncSnapshot) => void;
  onDoorToggle: (doorId: string, isOpen: boolean) => void;
  onToolPlaced: (msg: Extract<CoopMessage, { type: 'tool_placed' }>) => void;
  onChat: (senderName: string, text: string, isLocal: boolean) => void;
  onVerdict: (guessedGhostId: GhostId, senderName: string) => void;
  onPlayerFallen: (msg: Extract<CoopMessage, { type: 'player_fallen' }>) => void;
  onRemoteVoiceStream: (peerId: string, stream: MediaStream) => void;
  onRemoteVoiceClosed: (peerId: string) => void;
  onTablePickup?: (itemId: string) => void;
  onRadioToggle?: (isOn: boolean) => void;
  onGhostRoomShift?: (roomId: RoomId) => void;
  onExorcismUpdate?: (active: boolean, step: number, done: boolean) => void;
  onVoiceProvoke?: (severity: 'taunt' | 'profanity' | 'ghost_name', senderName: string) => void;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'ruan-athan-coop-v1-';

// Multi-STUN ICE config to significantly improve WebRTC NAT traversal on 4G/5G mobile networks
const PEER_OPTIONS = {
  debug: 0,
  pingInterval: 5000,
  config: {
    iceCandidatePoolSize: 10,
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
  },
};

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class NetworkManager {
  public role: CoopRole = 'solo';
  public roomCode = '';
  public localId = 'local';
  public players = new Map<string, CoopPlayerInfo>();

  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private clientConns = new Map<string, DataConnection>();
  private voiceCalls = new Map<string, MediaConnection>();
  private localVoiceStream: MediaStream | null = null;
  private currentDifficulty: DifficultyId = 'normal';
  private currentMapId: MapId = 'house';

  constructor(private cb: CoopCallbacks) {}

  public isConnected(): boolean {
    return this.role !== 'solo';
  }

  public isHost(): boolean {
    return this.role === 'host';
  }

  public isClient(): boolean {
    return this.role === 'client';
  }

  public getInviteLink(): string {
    if (!this.roomCode) return '';
    return `${window.location.origin}${window.location.pathname}?room=${this.roomCode}`;
  }

  public getAliveCount(): number {
    return [...this.players.values()].filter((p) => p.alive).length;
  }

  public setHostConfig(diff: DifficultyId, mapId: MapId): void {
    this.currentDifficulty = diff;
    this.currentMapId = mapId;
    if (this.role === 'host') {
      this.broadcastRoster();
    }
  }

  /** Attach or remove local microphone stream for 3D Proximity Voice Chat */
  public setLocalVoiceStream(stream: MediaStream | null): void {
    this.localVoiceStream = stream;
    if (!stream) {
      this.closeAllVoiceCalls();
      return;
    }
    this.callAllPeersForVoice();
  }

  private callAllPeersForVoice(): void {
    if (!this.peer || !this.localVoiceStream) return;
    for (const p of this.players.values()) {
      if (p.id === this.localId) continue;
      if (this.voiceCalls.has(p.id)) continue;
      try {
        const call = this.peer.call(p.id, this.localVoiceStream);
        this.bindVoiceCall(p.id, call);
      } catch {
        // ignore transient call error
      }
    }
  }

  private bindVoiceCall(peerId: string, call: MediaConnection): void {
    const prev = this.voiceCalls.get(peerId);
    if (prev && prev !== call) {
      try {
        prev.close();
      } catch {
        // ignore
      }
    }
    this.voiceCalls.set(peerId, call);
    call.on('stream', (remoteStream) => {
      this.cb.onRemoteVoiceStream(peerId, remoteStream);
    });
    call.on('close', () => {
      if (this.voiceCalls.get(peerId) === call) {
        this.voiceCalls.delete(peerId);
      }
      this.cb.onRemoteVoiceClosed(peerId);
    });
    call.on('error', () => {
      if (this.voiceCalls.get(peerId) === call) {
        this.voiceCalls.delete(peerId);
      }
      this.cb.onRemoteVoiceClosed(peerId);
    });
  }

  private closeAllVoiceCalls(): void {
    for (const [pid, call] of this.voiceCalls.entries()) {
      try {
        call.close();
      } catch {
        // ignore
      }
      this.cb.onRemoteVoiceClosed(pid);
    }
    this.voiceCalls.clear();
  }

  private setupIncomingVoiceHandler(peer: Peer): void {
    peer.on('call', (call) => {
      try {
        call.answer(this.localVoiceStream ?? undefined);
        this.bindVoiceCall(call.peer, call);
      } catch {
        // ignore
      }
    });
  }

  public async hostRoom(playerName: string, difficulty: DifficultyId, mapId: MapId): Promise<string> {
    this.disconnect(false);
    this.currentDifficulty = difficulty;
    this.currentMapId = mapId;
    const code = generateRoomCode();
    const peerId = `${PEER_PREFIX}${code}`;

    this.cb.onStatusChange('solo', code, 'กำลังเปิดห้องตำหนักออนไลน์...');

    return new Promise((resolve, reject) => {
      const peer = new Peer(peerId, PEER_OPTIONS);
      this.peer = peer;
      this.setupIncomingVoiceHandler(peer);

      const timeout = window.setTimeout(() => {
        if (this.role !== 'host') {
          this.disconnect(false);
          const msg = 'เชื่อมต่อเซิร์ฟเวอร์จับคู่ไม่ทันเวลา ลองใหม่อีกครั้ง';
          this.cb.onStatusChange('solo', '', msg);
          reject(new Error(msg));
        }
      }, 12000);

      peer.on('open', (id) => {
        window.clearTimeout(timeout);
        this.role = 'host';
        this.roomCode = code;
        this.localId = id;
        this.players.clear();
        this.players.set(id, {
          id,
          name: playerName || 'หัวหน้าแก๊ง',
          slotIndex: 0,
          isHost: true,
          x: 60,
          y: 1.65,
          z: 2.35,
          yaw: 0,
          phase: 'hub',
          lanternLit: true,
          alive: true,
          spectator: false,
          activeTool: 'lantern',
        });
        this.cb.onStatusChange('host', code, `เปิดห้องแล้ว! รหัสห้อง: ${code} (1/4 คน)`);
        this.cb.onRosterChange([...this.players.values()], this.currentDifficulty, this.currentMapId);
        resolve(code);
      });

      peer.on('connection', (conn) => {
        this.handleIncomingClient(conn);
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg = `สร้างห้องไม่สำเร็จ: ${err.type || 'เครือข่ายขัดข้อง'}`;
        this.cb.onStatusChange(this.role, this.roomCode, msg);
        if (this.role === 'solo') reject(err);
      });
    });
  }

  public async joinRoom(rawCode: string, playerName: string): Promise<void> {
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      throw new Error('กรุณากรอกรหัสห้อง 5 ตัวให้ครบ');
    }
    this.disconnect(false);
    this.cb.onStatusChange('solo', code, `กำลังเข้าร่วมห้อง ${code}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer(PEER_OPTIONS);
      this.peer = peer;
      this.setupIncomingVoiceHandler(peer);

      const timeout = window.setTimeout(() => {
        if (this.role !== 'client') {
          this.disconnect(false);
          const msg = `ไม่พบห้อง ${code} หรือหัวหน้าห้องปิดไปแล้ว`;
          this.cb.onStatusChange('solo', '', msg);
          reject(new Error(msg));
        }
      }, 12000);

      peer.on('open', (id) => {
        this.localId = id;
        const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          window.clearTimeout(timeout);
          this.role = 'client';
          this.roomCode = code;
          conn.send({ type: 'hello', name: playerName || 'ผู้ร่วมทีม' } satisfies CoopMessage);
          this.cb.onStatusChange('client', code, `เชื่อมต่อห้อง ${code} สำเร็จ!`);
          if (this.localVoiceStream) {
            setTimeout(() => this.callAllPeersForVoice(), 600);
          }
          resolve();
        });

        conn.on('data', (raw) => {
          this.handleMessageFromHost(raw as CoopMessage);
        });

        conn.on('close', () => {
          if (this.role === 'client') {
            this.disconnect(false);
            this.cb.onStatusChange('solo', '', 'หัวหน้าห้องปิดการเชื่อมต่อแล้ว — กลับสู่โหมดเล่นคนเดียว');
          }
        });

        conn.on('error', (err) => {
          window.clearTimeout(timeout);
          this.disconnect(false);
          this.cb.onStatusChange('solo', '', `เข้าร่วมห้อง ${code} ไม่สำเร็จ`);
          reject(err);
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        this.disconnect(false);
        this.cb.onStatusChange('solo', '', `ไม่พบห้อง ${code} หรือเชื่อมต่อไม่ได้`);
        reject(err);
      });
    });
  }

  public disconnect(notify = true): void {
    this.closeAllVoiceCalls();
    for (const conn of this.clientConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.clientConns.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = 'solo';
    this.roomCode = '';
    this.localId = 'local';
    this.players.clear();
    if (notify) {
      this.cb.onStatusChange('solo', '', 'ออกจากห้องออนไลน์แล้ว — เล่นคนเดียว');
      this.cb.onRosterChange([]);
    }
  }

  private nextFreeSlot(): number {
    const used = new Set([...this.players.values()].map((p) => p.slotIndex));
    for (let s = 1; s < 4; s++) {
      if (!used.has(s)) return s;
    }
    return -1;
  }

  private handleIncomingClient(conn: DataConnection): void {
    conn.on('data', (raw) => {
      const msg = raw as CoopMessage;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'hello') {
        const slot = this.nextFreeSlot();
        if (slot === -1) {
          conn.send({ type: 'room_full' } satisfies CoopMessage);
          setTimeout(() => conn.close(), 120);
          return;
        }
        this.clientConns.set(conn.peer, conn);
        const info: CoopPlayerInfo = {
          id: conn.peer,
          name: (msg.name || `เพื่อน #${slot}`).slice(0, 18),
          slotIndex: slot,
          isHost: false,
          x: 60 + (slot - 2) * 1.3,
          y: 1.65,
          z: 2.2,
          yaw: 0,
          phase: 'hub',
          lanternLit: true,
          alive: true,
          spectator: false,
          activeTool: 'lantern',
        };
        this.players.set(conn.peer, info);
        this.cb.onStatusChange(
          'host',
          this.roomCode,
          `รหัสห้อง: ${this.roomCode} (${this.players.size}/4 คน)`
        );
        this.broadcastRoster();
        this.cb.onChat('ระบบ', `${info.name} เข้ามาในตำหนักพ่อครูแล้ว!`, false);
        if (this.localVoiceStream) {
          setTimeout(() => this.callAllPeersForVoice(), 350);
        }
        return;
      }

      if (msg.type === 'player_state') {
        const p = this.players.get(conn.peer);
        if (p) {
          p.x = msg.x;
          p.y = msg.y;
          p.z = msg.z;
          p.yaw = msg.yaw;
          p.phase = msg.phase;
          p.lanternLit = msg.lanternLit;
          p.alive = msg.alive;
          p.spectator = msg.spectator;
          p.activeTool = msg.activeTool;
        }
        const relayed: CoopMessage = { ...msg, id: conn.peer };
        this.cb.onRemoteState(relayed);
        this.broadcastFromHost(relayed, conn.peer);
        return;
      }

      if (msg.type === 'door_toggle') {
        this.cb.onDoorToggle(msg.doorId, msg.isOpen);
        this.broadcastFromHost(msg, conn.peer);
        return;
      }

      if (msg.type === 'tool_placed') {
        this.cb.onToolPlaced(msg);
        this.broadcastFromHost(msg, conn.peer);
        return;
      }

      if (msg.type === 'chat') {
        this.cb.onChat(msg.senderName, msg.text, false);
        this.broadcastFromHost(msg, conn.peer);
        return;
      }

      if (msg.type === 'verdict') {
        this.cb.onVerdict(msg.guessedGhostId, msg.senderName);
        this.broadcastFromHost(msg, conn.peer);
        return;
      }

      if (msg.type === 'player_fallen') {
        this.cb.onPlayerFallen(msg);
        this.broadcastFromHost(msg, conn.peer);
      }
    });

    conn.on('close', () => {
      const left = this.players.get(conn.peer);
      this.clientConns.delete(conn.peer);
      this.players.delete(conn.peer);
      const vc = this.voiceCalls.get(conn.peer);
      if (vc) {
        try {
          vc.close();
        } catch {
          // ignore
        }
        this.voiceCalls.delete(conn.peer);
        this.cb.onRemoteVoiceClosed(conn.peer);
      }
      if (this.role === 'host') {
        this.cb.onStatusChange(
          'host',
          this.roomCode,
          `รหัสห้อง: ${this.roomCode} (${this.players.size}/4 คน)`
        );
        this.broadcastRoster();
        if (left) {
          this.cb.onChat('ระบบ', `${left.name} ออกจากตำหนักไปแล้ว`, false);
        }
      }
    });
  }

  private handleMessageFromHost(msg: CoopMessage): void {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'room_full':
        this.disconnect(false);
        this.cb.onStatusChange('solo', '', 'ห้องเต็มแล้ว (ครบ 4 คน)');
        break;
      case 'roster':
        this.players.clear();
        for (const p of msg.players) {
          this.players.set(p.id, p);
        }
        this.cb.onStatusChange(
          'client',
          msg.roomCode,
          `ห้อง ${msg.roomCode} (${this.players.size}/4 คน)`
        );
        this.cb.onRosterChange(msg.players, msg.difficulty, msg.mapId);
        if (this.localVoiceStream) {
          this.callAllPeersForVoice();
        }
        break;
      case 'player_state':
        if (msg.id !== this.localId) {
          const p = this.players.get(msg.id);
          if (p) {
            p.x = msg.x;
            p.y = msg.y;
            p.z = msg.z;
            p.yaw = msg.yaw;
            p.phase = msg.phase;
            p.lanternLit = msg.lanternLit;
            p.alive = msg.alive;
            p.spectator = msg.spectator;
            p.activeTool = msg.activeTool;
          }
          this.cb.onRemoteState(msg);
        }
        break;
      case 'start_night':
        this.cb.onStartNight(msg.ghostId, msg.hauntedRoomId, msg.difficulty, msg.mapId);
        break;
      case 'return_hub':
        this.cb.onReturnHub();
        break;
      case 'ghost_sync':
        this.cb.onGhostSync(msg.snapshot);
        break;
      case 'door_toggle':
        this.cb.onDoorToggle(msg.doorId, msg.isOpen);
        break;
      case 'tool_placed':
        this.cb.onToolPlaced(msg);
        break;
      case 'chat':
        this.cb.onChat(msg.senderName, msg.text, msg.senderId === this.localId);
        break;
      case 'verdict':
        this.cb.onVerdict(msg.guessedGhostId, msg.senderName);
        break;
      case 'player_fallen':
        this.cb.onPlayerFallen(msg);
        break;
      case 'table_pickup':
        this.cb.onTablePickup?.(msg.itemId);
        break;
      case 'radio_toggle':
        this.cb.onRadioToggle?.(msg.isOn);
        break;
      case 'ghost_room_shift':
        this.cb.onGhostRoomShift?.(msg.roomId);
        break;
      case 'exorcism_update':
        this.cb.onExorcismUpdate?.(msg.active, msg.step, msg.done);
        break;
      case 'voice_provoke':
        this.cb.onVoiceProvoke?.(msg.severity, msg.senderName);
        break;
    }
  }

  private broadcastRoster(): void {
    const list = [...this.players.values()];
    this.cb.onRosterChange(list, this.currentDifficulty, this.currentMapId);
    this.broadcastFromHost({
      type: 'roster',
      roomCode: this.roomCode,
      players: list,
      difficulty: this.currentDifficulty,
      mapId: this.currentMapId,
    });
  }

  private broadcastFromHost(msg: CoopMessage, excludePeerId?: string): void {
    if (this.role !== 'host') return;
    for (const [pid, conn] of this.clientConns.entries()) {
      if (pid === excludePeerId) continue;
      if (conn.open) {
        try {
          conn.send(msg);
        } catch {
          // ignore transient drop
        }
      }
    }
  }

  public send(msg: CoopMessage): void {
    if (this.role === 'host') {
      this.broadcastFromHost(msg);
    } else if (this.role === 'client' && this.hostConn?.open) {
      try {
        this.hostConn.send(msg);
      } catch {
        // ignore
      }
    }
  }

  public sendLocalPlayerState(state: Omit<Extract<CoopMessage, { type: 'player_state' }>, 'type' | 'id'>): void {
    if (this.role === 'solo') return;
    const me = this.players.get(this.localId);
    if (me) {
      me.x = state.x;
      me.y = state.y;
      me.z = state.z;
      me.yaw = state.yaw;
      me.phase = state.phase;
      me.lanternLit = state.lanternLit;
      me.alive = state.alive;
      me.spectator = state.spectator;
      me.activeTool = state.activeTool;
    }
    this.send({ type: 'player_state', id: this.localId, ...state });
  }

  public sendStartNight(ghostId: GhostId, hauntedRoomId: RoomId, difficulty: DifficultyId, mapId: MapId): void {
    if (this.role !== 'host') return;
    this.broadcastFromHost({ type: 'start_night', ghostId, hauntedRoomId, difficulty, mapId });
  }

  public sendReturnHub(): void {
    if (this.role !== 'host') return;
    this.broadcastFromHost({ type: 'return_hub' });
  }

  public sendGhostSync(snapshot: GhostSyncSnapshot): void {
    if (this.role !== 'host') return;
    this.broadcastFromHost({ type: 'ghost_sync', snapshot });
  }

  public sendChat(senderName: string, text: string): void {
    const clean = text.trim().slice(0, 120);
    if (!clean) return;
    this.cb.onChat(senderName, clean, true);
    if (this.role !== 'solo') {
      this.send({ type: 'chat', senderId: this.localId, senderName, text: clean });
    }
  }
}