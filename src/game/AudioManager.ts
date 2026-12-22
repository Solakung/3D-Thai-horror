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
  | 'hit'
  | 'wood_murmur'
  | 'dead_forest'
  | 'three_knocks'
  | 'lone_door'
  | 'lock_rattle'
  | 'dragged_chain'
  | 'child_laugh'
  | 'creepy_laugh'
  | 'passing_whisper'
  | 'gasp_suckback'
  | 'glass_shatter'
  | 'haunted_musicbox'
  | 'bell_haze'
  | 'spirit_whoosh'
  | 'pmh_jumpscare'
  | 'body_fall'
  | 'dog_howl_1'
  | 'dog_howl_2'
  | 'dog_howl_3'
  | 'thai_pi_mon'
  | 'thai_piphat_mon'
  | 'thunder_rumble'
  | 'jumpscare_scream'
  | 'rain_drips'
  | 'window_slam';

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
  'wood_murmur',
  'dead_forest',
  'three_knocks',
  'lone_door',
  'lock_rattle',
  'dragged_chain',
  'child_laugh',
  'creepy_laugh',
  'passing_whisper',
  'gasp_suckback',
  'glass_shatter',
  'haunted_musicbox',
  'bell_haze',
  'spirit_whoosh',
  'pmh_jumpscare',
  'body_fall',
  'dog_howl_1',
  'dog_howl_2',
  'dog_howl_3',
  'thai_pi_mon',
  'thai_piphat_mon',
  'thunder_rumble',
  'jumpscare_scream',
  'rain_drips',
  'window_slam',
];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private indoorBedGain: GainNode | null = null;
  private outdoorBedGain: GainNode | null = null;
  private rainBedGain: GainNode | null = null;
  private bedsStarted = false;
  private buffers = new Map<SfxName, AudioBuffer>();
  private muted = false;
  private started = false;
  private cricketTimer = 0;
  private thaiMusicTimer = 24;
  private masterVolumeLevel = 0.85;
  private ambienceVolumeLevel = 0.8;
  private remoteVoices = new Map<
    string,
    {
      audioEl: HTMLAudioElement;
      source: MediaStreamAudioSourceNode;
      panner: PannerNode | null;
      gain: GainNode;
    }
  >();
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micData: Uint8Array<ArrayBuffer> | null = null;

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
    this.masterGain.gain.value = this.muted ? 0 : this.masterVolumeLevel;
    this.masterGain.connect(this.ctx.destination);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.22 * this.ambienceVolumeLevel;
    this.ambienceGain.connect(this.masterGain);

    this.started = true;
    this.startNightDrone();
    // Preload atmosphere beds immediately, then stream remaining SFX gently in background
    void this.preloadAll();
  }

  public setMasterVolume(vol: number): void {
    this.masterVolumeLevel = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolumeLevel, this.ctx.currentTime, 0.05);
    }
  }

  public setAmbienceVolume(vol: number): void {
    this.ambienceVolumeLevel = Math.max(0, Math.min(1, vol));
  }

  private async fetchAndDecode(name: SfxName): Promise<void> {
    if (!this.ctx || this.buffers.has(name)) return;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const resp = await fetch(`assets/sfx/${name}.mp3`);
        if (!resp.ok) {
          if (attempt === 0) await new Promise((r) => setTimeout(r, 120));
          continue;
        }
        const arr = await resp.arrayBuffer();
        if (this.ctx) {
          const buf = await this.ctx.decodeAudioData(arr);
          this.buffers.set(name, buf);
        }
        return;
      } catch {
        if (attempt === 0) await new Promise((r) => setTimeout(r, 120));
      }
    }
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    // Prioritize indoor/outdoor ambience & rain loops so beds start immediately
    await Promise.all([
      this.fetchAndDecode('wood_murmur'),
      this.fetchAndDecode('dead_forest'),
      this.fetchAndDecode('rain_drips'),
    ]);
    this.startAtmosphereBeds();

    const remaining = SFX_LIST.filter(
      (n) => n !== 'wood_murmur' && n !== 'dead_forest' && n !== 'rain_drips'
    );
    const batchSize = 3;
    for (let i = 0; i < remaining.length; i += batchSize) {
      const slice = remaining.slice(i, i + batchSize);
      await Promise.all(slice.map((name) => this.fetchAndDecode(name)));
      await new Promise((r) => setTimeout(r, 45));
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

    droneGain.gain.value = 0.1;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(droneGain);
    droneGain.connect(this.ambienceGain);

    osc1.start();
    osc2.start();
  }

  private startAtmosphereBeds(): void {
    if (!this.ctx || !this.ambienceGain || this.bedsStarted) return;
    const woodBuf = this.buffers.get('wood_murmur');
    const forestBuf = this.buffers.get('dead_forest');
    const rainBuf = this.buffers.get('rain_drips');
    if (woodBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = woodBuf;
      src.loop = true;
      this.indoorBedGain = this.ctx.createGain();
      this.indoorBedGain.gain.value = 0.01;
      src.connect(this.indoorBedGain);
      this.indoorBedGain.connect(this.ambienceGain);
      src.start();
    }
    if (forestBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = forestBuf;
      src.loop = true;
      this.outdoorBedGain = this.ctx.createGain();
      this.outdoorBedGain.gain.value = 0.35;
      src.connect(this.outdoorBedGain);
      this.outdoorBedGain.connect(this.ambienceGain);
      src.start();
    }
    if (rainBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = rainBuf;
      src.loop = true;
      this.rainBedGain = this.ctx.createGain();
      this.rainBedGain.gain.value = 0.24;
      src.connect(this.rainBedGain);
      this.rainBedGain.connect(this.ambienceGain);
      src.start();
    }
    this.bedsStarted = true;
  }

  public updateListener(
    posX: number,
    posY: number,
    posZ: number,
    yaw: number,
    pitch: number
  ): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    const cp = Math.cos(pitch);
    const fwdX = -Math.sin(yaw) * cp;
    const fwdY = Math.sin(pitch);
    const fwdZ = -Math.cos(yaw) * cp;

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(posX, now, 0.02);
      listener.positionY.setTargetAtTime(posY, now, 0.02);
      listener.positionZ.setTargetAtTime(posZ, now, 0.02);
      listener.forwardX.setTargetAtTime(fwdX, now, 0.02);
      listener.forwardY.setTargetAtTime(fwdY, now, 0.02);
      listener.forwardZ.setTargetAtTime(fwdZ, now, 0.02);
      listener.upX.setTargetAtTime(0, now, 0.02);
      listener.upY.setTargetAtTime(1, now, 0.02);
      listener.upZ.setTargetAtTime(0, now, 0.02);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(posX, posY, posZ);
      listener.setOrientation(fwdX, fwdY, fwdZ, 0, 1, 0);
    }
  }

  public updateAmbience(
    dt: number,
    inSafeZone: boolean,
    sanity: number,
    isHunting: boolean,
    inHauntedRoom = false
  ): void {
    if (!this.ctx || !this.ambienceGain || this.muted) return;
    const hauntedBonus = inHauntedRoom ? 0.09 : 0;
    const baseTarget = isHunting
      ? 0.45
      : inSafeZone
        ? 0.2
        : 0.28 + hauntedBonus + (100 - sanity) * 0.0022;
    this.ambienceGain.gain.setTargetAtTime(
      baseTarget * this.ambienceVolumeLevel,
      this.ctx.currentTime,
      0.3
    );

    // Crossfade indoor creaking wood murmur vs outdoor dead forest & rain drips
    if (this.indoorBedGain) {
      const indoorTarget = inSafeZone
        ? 0.02
        : isHunting
          ? 0.72
          : (inHauntedRoom ? 0.58 : 0.44) + (100 - sanity) * 0.002;
      this.indoorBedGain.gain.setTargetAtTime(indoorTarget, this.ctx.currentTime, 0.6);
    }
    if (this.outdoorBedGain) {
      const outdoorTarget = inSafeZone ? 0.48 : inHauntedRoom ? 0.02 : 0.06;
      this.outdoorBedGain.gain.setTargetAtTime(outdoorTarget, this.ctx.currentTime, 0.6);
    }
    if (this.rainBedGain) {
      const rainTarget = inSafeZone ? 0.28 : inHauntedRoom ? 0.05 : 0.1;
      this.rainBedGain.gain.setTargetAtTime(rainTarget, this.ctx.currentTime, 0.6);
    }

    // Subtle procedural night cricket chirp outside
    this.cricketTimer -= dt;
    if (this.cricketTimer <= 0 && inSafeZone) {
      this.cricketTimer = 2.4 + Math.random() * 3.5;
      this.playCricketChirp();
    }

    // Haunting distant Thai Pi Mon (ธรณีกรรแสง เดี่ยวปี่มอญ) drifting inside the house at low sanity!
    if (!inSafeZone && !isHunting && sanity < 72 && this.ambienceVolumeLevel > 0.05) {
      this.thaiMusicTimer -= dt;
      if (this.thaiMusicTimer <= 0) {
        this.thaiMusicTimer = 42 + Math.random() * 26;
        const pick = Math.random() < 0.65 ? 'thai_pi_mon' : 'thai_piphat_mon';
        if (this.buffers.has(pick)) {
          this.play(
            pick,
            (0.22 + (72 - sanity) * 0.0025) * this.ambienceVolumeLevel,
            0.96
          );
        }
      }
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
    baseVol = 0.85,
    sourceY = 1.35,
    pitch?: number
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const dist = Math.hypot(sourceX - listenerX, sourceZ - listenerZ);
    if (dist > maxDist) return;
    const buf = this.buffers.get(name);
    if (!buf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch ?? 0.94 + Math.random() * 0.12;

    const g = this.ctx.createGain();
    g.gain.value = Math.max(0, Math.min(1.5, baseVol));

    if (typeof this.ctx.createPanner === 'function') {
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 2.0;
      panner.maxDistance = maxDist;
      panner.rolloffFactor = 1.45;
      if (panner.positionX) {
        panner.positionX.value = sourceX;
        panner.positionY.value = sourceY;
        panner.positionZ.value = sourceZ;
      } else if (typeof panner.setPosition === 'function') {
        panner.setPosition(sourceX, sourceY, sourceZ);
      }
      src.connect(panner);
      panner.connect(g);
    } else {
      const att = Math.max(0.08, 1 - dist / maxDist);
      g.gain.value = Math.max(0, Math.min(1.5, baseVol * att * att));
      src.connect(g);
    }

    g.connect(this.masterGain);
    src.start();
  }

  public playRitualChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.buffers.has('bell_haze')) {
      this.play('bell_haze', 0.34, 1.08);
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.35);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playDogHowl(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Play one of the 3 real haunting wolf/dog howls if loaded!
    const howls: SfxName[] = ['dog_howl_1', 'dog_howl_2', 'dog_howl_3'];
    const available = howls.filter((h) => this.buffers.has(h));
    if (available.length > 0) {
      const pick = available[Math.floor(Math.random() * available.length)];
      this.play(pick, 0.88, 0.95 + Math.random() * 0.1);
      return;
    }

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
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolumeLevel,
        this.ctx.currentTime,
        0.05
      );
    }
    return this.muted;
  }

  public attachLocalMic(stream: MediaStream): void {
    this.detachLocalMic();
    if (!this.ctx) return;
    try {
      this.micSource = this.ctx.createMediaStreamSource(stream);
      this.micAnalyser = this.ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      this.micData = new Uint8Array(new ArrayBuffer(this.micAnalyser.fftSize));
      this.micSource.connect(this.micAnalyser);
    } catch {
      // Ignore if mic stream cannot be analysed
    }
  }

  public detachLocalMic(): void {
    try {
      this.micSource?.disconnect();
    } catch {
      // ignore
    }
    this.micSource = null;
    this.micAnalyser = null;
    this.micData = null;
  }

  /** Returns normalized 0..1 local microphone loudness for Phasmophobia-style ghost voice detection */
  public getLocalMicLevel(): number {
    if (!this.micAnalyser || !this.micData) return 0;
    this.micAnalyser.getByteTimeDomainData(this.micData);
    let sumSq = 0;
    for (let i = 0; i < this.micData.length; i++) {
      const n = (this.micData[i] - 128) / 128;
      sumSq += n * n;
    }
    const rms = Math.sqrt(sumSq / this.micData.length);
    return Math.min(1, rms * 3.2);
  }

  public attachRemoteVoice(peerId: string, stream: MediaStream): void {
    this.removeRemoteVoice(peerId);
    if (!this.ctx || !this.masterGain) return;
    try {
      // Hidden muted <audio> ensures Chromium decodes incoming WebRTC MediaStream tracks
      const audioEl = document.createElement('audio');
      audioEl.srcObject = stream;
      audioEl.muted = true;
      audioEl.autoplay = true;
      void audioEl.play().catch(() => {});

      const source = this.ctx.createMediaStreamSource(stream);
      const gain = this.ctx.createGain();
      gain.gain.value = 1.05;

      let panner: PannerNode | null = null;
      if (typeof this.ctx.createPanner === 'function') {
        panner = this.ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 2.4;
        panner.maxDistance = 24;
        panner.rolloffFactor = 1.35;
        source.connect(panner);
        panner.connect(gain);
      } else {
        source.connect(gain);
      }
      gain.connect(this.masterGain);
      this.remoteVoices.set(peerId, { audioEl, source, panner, gain });
    } catch {
      // Fallback: play non-spatial audio element directly if WebAudio rejects stream
      const audioEl = document.createElement('audio');
      audioEl.srcObject = stream;
      audioEl.autoplay = true;
      void audioEl.play().catch(() => {});
    }
  }

  public updateRemoteVoicePos(peerId: string, x: number, y: number, z: number, audible = true): void {
    const v = this.remoteVoices.get(peerId);
    if (!v || !this.ctx) return;
    const now = this.ctx.currentTime;
    v.gain.gain.setTargetAtTime(audible ? 1.05 : 0.0, now, 0.06);
    if (v.panner) {
      if (v.panner.positionX) {
        v.panner.positionX.setTargetAtTime(x, now, 0.04);
        v.panner.positionY.setTargetAtTime(y, now, 0.04);
        v.panner.positionZ.setTargetAtTime(z, now, 0.04);
      } else if (typeof v.panner.setPosition === 'function') {
        v.panner.setPosition(x, y, z);
      }
    }
  }

  public removeRemoteVoice(peerId: string): void {
    const v = this.remoteVoices.get(peerId);
    if (!v) return;
    try {
      v.source.disconnect();
      v.panner?.disconnect();
      v.gain.disconnect();
      v.audioEl.pause();
      v.audioEl.srcObject = null;
    } catch {
      // ignore
    }
    this.remoteVoices.delete(peerId);
  }

  public isMuted(): boolean {
    return this.muted;
  }
}
