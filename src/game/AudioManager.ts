export type SfxName =
  | 'whisper_1'
  | 'whisper_2'
  | 'breath_ear'
  | 'manifest'
  | 'scream'
  | 'growl'
  | 'jumpscare'
  | 'stinger'
  | 'presence'
  | 'floor_creak_1'
  | 'floor_creak_2'
  | 'door_creak'
  | 'door_knock'
  | 'object_move'
  | 'object_drop'
  | 'furniture_scrape'
  | 'footstep'
  | 'heartbeat'
  | 'breathing'
  | 'inhale'
  | 'energy_pulse'
  | 'shadow_appear'
  | 'distorted_voice'
  | 'hit';

const SFX_LIST: SfxName[] = [
  'whisper_1',
  'whisper_2',
  'breath_ear',
  'manifest',
  'scream',
  'growl',
  'jumpscare',
  'stinger',
  'presence',
  'floor_creak_1',
  'floor_creak_2',
  'door_creak',
  'door_knock',
  'object_move',
  'object_drop',
  'furniture_scrape',
  'footstep',
  'heartbeat',
  'breathing',
  'inhale',
  'energy_pulse',
  'shadow_appear',
  'distorted_voice',
  'hit',
];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private muted = false;
  private started = false;
  private cricketTimer = 0;

  public async init(): Promise<void> {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.85;
    this.masterGain.connect(this.ctx.destination);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.22;
    this.ambienceGain.connect(this.masterGain);

    this.started = true;
    this.startNightDrone();
    await this.preloadAll();
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const batchSize = 4;
    for (let i = 0; i < SFX_LIST.length; i += batchSize) {
      const slice = SFX_LIST.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async (name) => {
          try {
            const resp = await fetch(`assets/sfx/${name}.mp3`);
            if (!resp.ok) return;
            const arr = await resp.arrayBuffer();
            if (this.ctx) {
              const buf = await this.ctx.decodeAudioData(arr);
              this.buffers.set(name, buf);
            }
          } catch {
            // Non-fatal if a single audio file fails
          }
        })
      );
    }
  }

  private startNightDrone(): void {
    if (!this.ctx || !this.ambienceGain) return;
    // Low eerie Thai-night atmospheric drone using two detuned oscillators + lowpass
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const droneGain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.value = 46;
    osc2.type = 'sine';
    osc2.frequency.value = 69.3;

    filter.type = 'lowpass';
    filter.frequency.value = 135;

    droneGain.gain.value = 0.14;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(droneGain);
    droneGain.connect(this.ambienceGain);

    osc1.start();
    osc2.start();
  }

  public updateAmbience(dt: number, inSafeZone: boolean, sanity: number, isHunting: boolean): void {
    if (!this.ctx || !this.ambienceGain || this.muted) return;
    const targetVol = isHunting ? 0.42 : inSafeZone ? 0.16 : 0.24 + (100 - sanity) * 0.002;
    this.ambienceGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.3);

    // Subtle procedural night cricket chirp outside
    this.cricketTimer -= dt;
    if (this.cricketTimer <= 0 && inSafeZone) {
      this.cricketTimer = 2.4 + Math.random() * 3.5;
      this.playCricketChirp();
    }
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 4150 + Math.random() * 250;
      g.gain.setValueAtTime(0.0001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.018, now + i * 0.09 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.06);
      osc.connect(g);
      g.connect(this.ambienceGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.07);
    }
  }

  public play(name: SfxName, volume = 0.7, pitch = 1.0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch;
    const g = this.ctx.createGain();
    g.gain.value = Math.max(0, Math.min(1.5, volume));
    src.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  public playSpatial(
    name: SfxName,
    sourceX: number,
    sourceZ: number,
    listenerX: number,
    listenerZ: number,
    maxDist = 18,
    baseVol = 0.85
  ): void {
    const dist = Math.hypot(sourceX - listenerX, sourceZ - listenerZ);
    if (dist > maxDist) return;
    const att = Math.max(0.08, 1 - dist / maxDist);
    this.play(name, baseVol * att * att, 0.94 + Math.random() * 0.12);
  }

  public playRitualChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.35);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playDogHowl(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Eerie distant Thai midnight dog howl (b-r-o-o-o-w!)
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    sub.type = 'sine';
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 4.2;

    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.65);
    osc.frequency.exponentialRampToValueAtTime(470, now + 1.5);
    osc.frequency.exponentialRampToValueAtTime(280, now + 2.5);

    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(260, now + 0.65);
    sub.frequency.exponentialRampToValueAtTime(140, now + 2.5);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.45);
    g.gain.setValueAtTime(0.24, now + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.65);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + 2.7);
    sub.stop(now + 2.7);
  }

  public playRadioStatic(duration = 1.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1350;
    bp.Q.value = 2.0;

    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }
}
