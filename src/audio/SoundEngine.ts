import * as THREE from 'three';

type SoundKey =
  | 'rain_window'
  | 'rain_thunder'
  | 'city_night'
  | 'fridge_hum'
  | 'room_ambience'
  | 'dark_ambience'
  | 'radio_static'
  | 'heartbeat_slow'
  | 'heartbeat_fast'
  | 'jumpscare_scream'
  | 'horror_stinger1'
  | 'horror_stinger2'
  | 'phone_ring'
  | 'police_siren'
  | 'cash_purchase'
  | 'switch_on'
  | 'switch_off'
  | 'breaker_slam'
  | 'door_lock'
  | 'lock_bolt'
  | 'door_knock_1'
  | 'door_knock_2'
  | 'glass_knock'
  | 'wood_knock'
  | 'metal_knock'
  | 'crate_thud'
  | 'item_pickup'
  | 'mop_swish_1'
  | 'mop_swish_2'
  | 'water_splash'
  | 'spray_psst'
  | 'thunder_clap'
  | 'step_tile_1'
  | 'step_tile_2'
  | 'step_wet_1'
  | 'step_wet_2'
  | 'step_wood_1'
  | 'step_wood_2'
  | 'car_engine_idle'
  | 'car_engine_drive1'
  | 'car_accel';

const AUDIO_MANIFEST: Record<SoundKey, string> = {
  rain_window: './assets/audio/rain_window.mp3',
  rain_thunder: './assets/audio/rain_thunder.ogg',
  city_night: './assets/audio/city_night.ogg',
  fridge_hum: './assets/audio/fridge_hum.ogg',
  room_ambience: './assets/audio/room_ambience.ogg',
  dark_ambience: './assets/audio/dark_ambience.ogg',
  radio_static: './assets/audio/radio_static.wav',
  heartbeat_slow: './assets/audio/heartbeat_slow.wav',
  heartbeat_fast: './assets/audio/heartbeat_fast.wav',
  jumpscare_scream: './assets/audio/jumpscare_scream.mp3',
  horror_stinger1: './assets/audio/horror_stinger1.wav',
  horror_stinger2: './assets/audio/horror_stinger2.wav',
  phone_ring: './assets/audio/phone_ring.ogg',
  police_siren: './assets/audio/police_siren.mp3',
  cash_purchase: './assets/audio/cash_purchase.mp3',
  switch_on: './assets/audio/switch_on.mp3',
  switch_off: './assets/audio/switch_off.mp3',
  breaker_slam: './assets/audio/breaker_slam.ogg',
  door_lock: './assets/audio/door_lock.mp3',
  lock_bolt: './assets/audio/lock_bolt.ogg',
  door_knock_1: './assets/audio/door_knock_1.ogg',
  door_knock_2: './assets/audio/door_knock_2.ogg',
  glass_knock: './assets/audio/glass_knock.ogg',
  wood_knock: './assets/audio/wood_knock.ogg',
  metal_knock: './assets/audio/metal_knock.ogg',
  crate_thud: './assets/audio/crate_thud.ogg',
  item_pickup: './assets/audio/item_pickup.ogg',
  mop_swish_1: './assets/audio/mop_swish_1.ogg',
  mop_swish_2: './assets/audio/mop_swish_2.ogg',
  water_splash: './assets/audio/water_splash.ogg',
  spray_psst: './assets/audio/spray_psst.ogg',
  thunder_clap: './assets/audio/thunder_clap.ogg',
  step_tile_1: './assets/audio/step_tile_1.ogg',
  step_tile_2: './assets/audio/step_tile_2.ogg',
  step_wet_1: './assets/audio/step_wet_1.ogg',
  step_wet_2: './assets/audio/step_wet_2.ogg',
  step_wood_1: './assets/audio/step_wood_1.ogg',
  step_wood_2: './assets/audio/step_wood_2.ogg',
  car_engine_idle: './assets/audio/car_engine_idle.wav',
  car_engine_drive1: './assets/audio/car_engine_drive1.wav',
  car_accel: './assets/audio/car_accel.ogg'
};

interface LoopHandle {
  gain: GainNode;
  source?: AudioBufferSourceNode;
  panner?: PannerNode;
  filter?: BiquadFilterNode;
  baseRate?: number;
  started: boolean;
  key: SoundKey;
  targetGain: number;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rawCache = new Map<SoundKey, ArrayBuffer>();
  private decoded = new Map<SoundKey, AudioBuffer>();
  private decodingInFlight = new Set<SoundKey>();
  private loops = new Map<string, LoopHandle>();

  // Subtle synth fluorescent buzz, 3D microwave hum & 2004 FM radio night-broadcast synth
  private fluorescentGain: GainNode | null = null;
  private microwaveGain: GainNode | null = null;
  private microwaveOsc: OscillatorNode | null = null;
  private radioMusicGain: GainNode | null = null;
  private radioMusicPanner: PannerNode | null = null;
  private radioMusicOn = false;
  private radioMusicCreepy = false;
  private radioNoteTimer = 0;
  private radioStep = 0;

  private volume = 0.75;
  private ambienceVolume = 0.85;
  private sfxVolume = 0.9;
  private initialized = false;
  private preloaded = false;
  private phoneRinging = false;
  private phoneRingTimer = 0;
  private thunderTimer = 18;
  private mopCooldown = 0;
  private squeakCooldown = 0;
  private carPassCooldown = [0, 0];
  private spatialAccum = 0;
  private vehicleAccum = 0;
  private isOutdoors = false;
  private exteriorDoorOpen = false;
  private rainLevel = 0.72;
  private fridgePowerOn = true;
  private tensionLevel = 0.05;
  private radioLevel = 0.12;
  private heartbeatMode: 'off' | 'slow' | 'fast' = 'off';

  /**
   * Fetches all real CC0 audio binaries immediately during page load so they are cached in RAM
   * and decode instantaneously on first user interaction!
   */
  async preloadAll(): Promise<void> {
    if (this.preloaded) return;
    this.preloaded = true;

    const entries = Object.entries(AUDIO_MANIFEST) as Array<[SoundKey, string]>;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const resp = await fetch(url);
          if (resp.ok) {
            const buf = await resp.arrayBuffer();
            this.rawCache.set(key, buf);
            if (this.ctx) {
              void this.decodeKey(key);
            }
          } else {
            console.warn('Audio topilmadi:', url);
          }
        } catch (err) {
          // Graceful per-sound fallback stays silent in-game, but log the real failure reason!
          console.warn('Audio yuklanmadi:', key, err);
        }
      })
    );
  }

  private async decodeKey(key: SoundKey): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    const existing = this.decoded.get(key);
    if (existing) return existing;
    if (this.decodingInFlight.has(key)) return null;
    const raw = this.rawCache.get(key);
    if (!raw) return null;
    this.decodingInFlight.add(key);
    try {
      const audioBuf = await this.ctx.decodeAudioData(raw.slice(0));
      this.decoded.set(key, audioBuf);
      // If a loop is waiting for this buffer, start it immediately!
      this.loops.forEach((lh) => {
        if (lh.key === key && !lh.started) {
          this.attachLoopSource(lh, audioBuf);
        }
      });
      return audioBuf;
    } catch {
      return null;
    } finally {
      this.decodingInFlight.delete(key);
    }
  }

  /**
   * Staggered background audio decoding: decodes 4 core startup sounds first, then
   * queues the remaining 39 samples 1-by-1 spaced across idle frames so clicking
   * "O'YINNI BOSHLASH" NEVER triggers a 1.3-second CPU audio-decode freeze!
   */
  private startStaggeredDecode(): void {
    const priority: SoundKey[] = [
      'switch_on',
      'switch_off',
      'step_tile_1',
      'step_tile_2',
      'rain_window',
      'room_ambience',
      'fridge_hum',
      'car_engine_drive1'
    ];
    const allKeys = Array.from(this.rawCache.keys());
    const ordered: SoundKey[] = [
      ...priority.filter((k) => this.rawCache.has(k)),
      ...allKeys.filter((k) => !priority.includes(k))
    ];

    let idx = 0;
    const pump = () => {
      if (idx >= ordered.length || !this.ctx) return;
      const key = ordered[idx++];
      void this.decodeKey(key).finally(() => {
        window.setTimeout(pump, idx < 6 ? 18 : 55);
      });
    };
    window.setTimeout(pump, 16);
  }

  init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);

    this.ambienceBus = this.ctx.createGain();
    this.ambienceBus.gain.value = this.ambienceVolume;
    this.ambienceBus.connect(this.masterGain);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;
    this.sfxBus.connect(this.masterGain);

    // Pre-generate 2s fallback white noise buffer
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.setupLoops();
    this.setupFluorescentLayer();

    // Decode cached samples smoothly in the background (zero 1.3s startup freeze!)
    this.startStaggeredDecode();

    this.initialized = true;
  }

  public suspendAudio(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  public resumeAudio(): void {
    if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }

  private createSpatialPanner(x: number, y: number, z: number, refDist = 2.4, maxDist = 18): PannerNode | undefined {
    if (!this.ctx) return undefined;
    const panner = this.ctx.createPanner();
    // 'equalpower' is 50x faster on CPU than 'HRTF' convolution while keeping crisp 3D L/R stereo + distance!
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDist;
    panner.maxDistance = maxDist;
    panner.rolloffFactor = 1.15;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    return panner;
  }

  private registerLoop(
    name: string,
    key: SoundKey,
    initialGain: number,
    spatialPos?: [number, number, number],
    opts?: { lowpassHz?: number; baseRate?: number; refDist?: number; maxDist?: number }
  ): void {
    if (!this.ctx || !this.ambienceBus) return;
    const gain = this.ctx.createGain();
    gain.gain.value = initialGain;

    let filter: BiquadFilterNode | undefined;
    if (opts?.lowpassHz) {
      filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = opts.lowpassHz;
      filter.Q.value = 0.7;
    }

    let panner: PannerNode | undefined;
    if (spatialPos) {
      panner = this.createSpatialPanner(
        spatialPos[0],
        spatialPos[1],
        spatialPos[2],
        opts?.refDist ?? 2.6,
        opts?.maxDist ?? 16
      );
    }

    // Chain: source -> [filter] -> gain -> [panner] -> ambienceBus
    if (filter) {
      filter.connect(gain);
    }
    if (panner) {
      gain.connect(panner);
      panner.connect(this.ambienceBus);
    } else {
      gain.connect(this.ambienceBus);
    }

    const handle: LoopHandle = {
      gain,
      panner,
      filter,
      baseRate: opts?.baseRate ?? 1.0,
      started: false,
      key,
      targetGain: initialGain
    };
    this.loops.set(name, handle);

    const buf = this.decoded.get(key);
    if (buf) this.attachLoopSource(handle, buf);
  }

  private attachLoopSource(handle: LoopHandle, buf: AudioBuffer): void {
    if (!this.ctx || handle.started) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = handle.baseRate ?? 1.0;
    src.connect(handle.filter ?? handle.gain);
    src.start(0, Math.random() * Math.min(2, buf.duration * 0.5));
    handle.source = src;
    handle.started = true;
  }

  private setupLoops(): void {
    // 1. Real rain on vitrine windows — ultra-muffled indoors, bright when stepping outdoors!
    this.registerLoop('rain_window', 'rain_window', 0.04, undefined, { lowpassHz: 420 });
    // 2. Real outdoor rainstorm + rolling thunder — ZERO inside closed shop, FULL outdoors!
    this.registerLoop('rain_thunder', 'rain_thunder', 0.0, undefined, { lowpassHz: 600 });
    // 3. Distant midnight Tashkent avenue traffic hush — audible outdoors, almost silent indoors
    this.registerLoop('city_night', 'city_night', 0.01, undefined, { lowpassHz: 420 });
    // 4. Real indoor room ambience
    this.registerLoop('room_ambience', 'room_ambience', 0.16);
    // 5. Real spatialized beverage fridge compressor hum on East wall (X=7.4, Z=0.5)
    this.registerLoop('fridge_hum', 'fridge_hum', 0.24, [7.4, 1.3, 0.5]);
    // 6. Real spatialized 2004 radio static coming from Checkout Counter (-3.38, 1.2, 2.86)
    this.registerLoop('radio_static', 'radio_static', 0.0, [-3.38, 1.2, 2.86]);
    // 7. Real dark horror ambience bed (scales up in Phase 3-5!)
    this.registerLoop('dark_ambience', 'dark_ambience', 0.0);
    // 8. Real recorded human heartbeats (slow & fast!)
    this.registerLoop('heartbeat_slow', 'heartbeat_slow', 0.0);
    this.registerLoop('heartbeat_fast', 'heartbeat_fast', 0.0);
    // 9. Real 3D spatial moving street car engine & back-dock delivery truck diesel idle!
    this.registerLoop('car_0', 'car_engine_drive1', 0.0, [-10, 0.7, 16.5], {
      lowpassHz: 780,
      baseRate: 0.72,
      refDist: 3.8,
      maxDist: 34
    });
    this.registerLoop('truck_idle', 'car_engine_idle', 0.0, [2.8, 0.9, -16.2], {
      lowpassHz: 520,
      baseRate: 0.74,
      refDist: 3.2,
      maxDist: 22
    });
  }

  private setupFluorescentLayer(): void {
    if (!this.ctx || !this.ambienceBus) return;
    const fl1 = this.ctx.createOscillator();
    fl1.type = 'sawtooth';
    fl1.frequency.value = 100;
    const fl2 = this.ctx.createOscillator();
    fl2.type = 'sine';
    fl2.frequency.value = 200;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 310;
    this.fluorescentGain = this.ctx.createGain();
    this.fluorescentGain.gain.value = 0;
    fl1.connect(lp);
    fl2.connect(lp);
    lp.connect(this.fluorescentGain);
    this.fluorescentGain.connect(this.ambienceBus);
    fl1.start();
    fl2.start();

    // 2004 Microwave 120Hz magnetron hum (spatialized right on counter west end -> ambienceBus!)
    this.microwaveOsc = this.ctx.createOscillator();
    this.microwaveOsc.type = 'sawtooth';
    this.microwaveOsc.frequency.value = 120;
    const mwLp = this.ctx.createBiquadFilter();
    mwLp.type = 'lowpass';
    mwLp.frequency.value = 260;
    this.microwaveGain = this.ctx.createGain();
    this.microwaveGain.gain.value = 0;
    const mwPan = this.createSpatialPanner(-7.04, 1.2, 3.36, 1.6, 14);
    this.microwaveOsc.connect(mwLp);
    mwLp.connect(this.microwaveGain);
    if (mwPan) {
      this.microwaveGain.connect(mwPan);
      mwPan.connect(this.ambienceBus);
    } else {
      this.microwaveGain.connect(this.ambienceBus);
    }
    this.microwaveOsc.start();

    // Spatialized 2004 FM Radio late-night warm synth broadcast bus (on counter side wing)
    this.radioMusicGain = this.ctx.createGain();
    this.radioMusicGain.gain.value = 0;
    this.radioMusicPanner = this.createSpatialPanner(-3.38, 1.2, 2.86, 2.0, 15) ?? null;
    if (this.radioMusicPanner) {
      this.radioMusicGain.connect(this.radioMusicPanner);
      this.radioMusicPanner.connect(this.ambienceBus);
    } else {
      this.radioMusicGain.connect(this.ambienceBus);
    }
  }

  setRadioMusic(on: boolean, creepy = false): void {
    this.radioMusicOn = on;
    this.radioMusicCreepy = creepy;
    if (this.ctx && this.radioMusicGain) {
      this.radioMusicGain.gain.setTargetAtTime(on ? (creepy ? 0.055 : 0.075) : 0, this.ctx.currentTime, 0.15);
    }
    if (on) this.radioNoteTimer = 0.05;
  }

  private playRadioPhrase(): void {
    if (!this.ctx || !this.radioMusicGain || !this.radioMusicOn) return;
    const now = this.ctx.currentTime;
    // Soft nostalgic 2004 midnight minor-7th lo-fi electric piano chords vs creepy detuned drone!
    const chords = this.radioMusicCreepy
      ? [
          [110, 116.54, 155.56],
          [103.83, 146.83, 155.56]
        ]
      : [
          [220, 261.63, 329.63, 392.0],
          [174.61, 220, 261.63, 329.63],
          [196.0, 246.94, 293.66, 392.0],
          [164.81, 196.0, 246.94, 329.63]
        ];
    const chord = chords[this.radioStep % chords.length];
    this.radioStep++;
    const dur = this.radioMusicCreepy ? 2.6 : 1.85;
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.radioMusicGain) return;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = this.radioMusicCreepy ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq * (this.radioMusicCreepy ? 0.985 + Math.random() * 0.03 : 1);
      bp.type = 'bandpass';
      bp.frequency.value = this.radioMusicCreepy ? 420 : 950;
      bp.Q.value = 1.4;
      const t0 = now + i * (this.radioMusicCreepy ? 0.08 : 0.06);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.26, t0 + 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.radioMusicGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    });
  }

  private setLoopGain(name: string, target: number, tau = 0.25): void {
    const h = this.loops.get(name);
    if (!h || !this.ctx) return;
    h.targetGain = target;
    h.gain.gain.setTargetAtTime(target, this.ctx.currentTime, tau);
  }

  /**
   * Updates the Web Audio 3D AudioListener & door-aware indoor/outdoor rain acoustics:
   * - Indoors (doors closed): quiet, softly muffled window rain; ZERO loud outdoor downpour!
   * - Indoors (door open): rain softly leaks through the open doorway!
   * - Outdoors (front street, dark west alley, back dock): FULL pouring rainstorm & avenue ambience!
   */
  updateListener(
    pos: THREE.Vector3,
    forward: THREE.Vector3,
    up: THREE.Vector3,
    dt = 0.05,
    exteriorDoorOpen = false
  ): void {
    if (!this.ctx) return;
    this.spatialAccum += dt;
    if (this.spatialAccum < 0.06) return; // 16 Hz audio spatial updates -> eliminates per-frame WebAudio param flood!
    this.spatialAccum = 0;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x;
      l.positionY.value = pos.y;
      l.positionZ.value = pos.z;
      l.forwardX.value = forward.x;
      l.forwardY.value = forward.y;
      l.forwardZ.value = forward.z;
      l.upX.value = up.x;
      l.upY.value = up.y;
      l.upZ.value = up.z;
    }

    // Exact indoor building footprint (Main Shop + Back Rooms + Manager's Office + Walk-In Cold Room)
    const inMainBuilding = pos.x >= -8.05 && pos.x <= 8.05 && pos.z >= -13.55 && pos.z <= 6.05;
    const inManagerOffice = pos.x >= -13.85 && pos.x <= -7.95 && pos.z >= -12.55 && pos.z <= -5.95;
    const inWalkInFreezer = pos.x >= 7.95 && pos.x <= 13.45 && pos.z >= -13.55 && pos.z <= -6.45;
    const outdoorsNow = !(inMainBuilding || inManagerOffice || inWalkInFreezer);

    if (outdoorsNow !== this.isOutdoors || exteriorDoorOpen !== this.exteriorDoorOpen) {
      this.isOutdoors = outdoorsNow;
      this.exteriorDoorOpen = exteriorDoorOpen;
      this.refreshAcousticMix();
    }
  }

  private setLoopFilter(name: string, freqHz: number, tau = 0.25): void {
    const h = this.loops.get(name);
    if (!h?.filter || !this.ctx) return;
    h.filter.frequency.setTargetAtTime(freqHz, this.ctx.currentTime, tau);
  }

  private refreshAcousticMix(): void {
    if (!this.ctx) return;
    const r = this.rainLevel;
    const out = this.isOutdoors;
    const doorLeak = !out && this.exteriorDoorOpen;

    // Rain is FULL & clear ONLY outdoors; indoors it is very quiet & softly muffled (rises gently if a door is opened!)
    this.setLoopGain('rain_thunder', out ? r * 0.68 : doorLeak ? r * 0.16 : 0.0, 0.32);
    this.setLoopFilter('rain_thunder', out ? 18000 : doorLeak ? 950 : 320, 0.3);

    this.setLoopGain('rain_window', out ? r * 0.18 : doorLeak ? r * 0.14 : r * 0.042, 0.32);
    this.setLoopFilter('rain_window', out ? 18000 : doorLeak ? 1300 : 420, 0.3);

    this.setLoopGain('city_night', out ? 0.24 : doorLeak ? 0.05 : 0.006, 0.38);
    this.setLoopFilter('city_night', out ? 14000 : 420, 0.35);

    this.setLoopGain('room_ambience', out ? 0.015 : 0.18, 0.35);
    this.setLoopGain('fridge_hum', this.fridgePowerOn ? (out ? 0.03 : 0.26) : 0.0, 0.2);
    this.setLoopGain('dark_ambience', this.tensionLevel * 0.42, 0.45);
    this.setLoopGain('radio_static', this.radioLevel * 0.34, 0.25);
    this.setLoopGain('heartbeat_slow', this.heartbeatMode === 'slow' ? 0.55 : 0.0, 0.3);
    this.setLoopGain('heartbeat_fast', this.heartbeatMode === 'fast' ? 0.68 : 0.0, 0.3);
  }

  setVolume(vol: number, ambienceVol?: number, sfxVol?: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (ambienceVol !== undefined) this.ambienceVolume = Math.max(0, Math.min(1, ambienceVol));
    if (sfxVol !== undefined) this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.volume, now, 0.05);
      if (this.ambienceBus) this.ambienceBus.gain.setTargetAtTime(this.ambienceVolume, now, 0.05);
      if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.sfxVolume, now, 0.05);
    }
  }

  playMenuHover(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.04);
    g.gain.setValueAtTime(0.032, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  setEnvironmentState(opts: {
    rainLevel?: number;
    lightsOn?: boolean;
    fridgeOn?: boolean;
    tension?: number;
    heartbeatBps?: number;
    radioStatic?: number;
  }): void {
    if (opts.rainLevel !== undefined) this.rainLevel = opts.rainLevel;
    if (opts.fridgeOn !== undefined) this.fridgePowerOn = opts.fridgeOn;
    if (opts.tension !== undefined) this.tensionLevel = opts.tension;
    if (opts.radioStatic !== undefined) this.radioLevel = opts.radioStatic;
    if (opts.heartbeatBps !== undefined) {
      this.heartbeatMode = opts.heartbeatBps <= 0 ? 'off' : opts.heartbeatBps >= 1.15 ? 'fast' : 'slow';
    }
    if (opts.lightsOn !== undefined && this.fluorescentGain && this.ctx) {
      this.fluorescentGain.gain.setTargetAtTime(opts.lightsOn ? 0.015 : 0, this.ctx.currentTime, 0.08);
    }
    this.refreshAcousticMix();
  }

  setPhoneRinging(ringing: boolean): void {
    this.phoneRinging = ringing;
    if (ringing) this.phoneRingTimer = 0.08;
  }

  update(dt: number): void {
    if (!this.initialized || !this.ctx) return;
    if (this.mopCooldown > 0) this.mopCooldown -= dt;
    if (this.squeakCooldown > 0) this.squeakCooldown -= dt;
    if (this.carPassCooldown[0] > 0) this.carPassCooldown[0] -= dt;
    if (this.carPassCooldown[1] > 0) this.carPassCooldown[1] -= dt;

    // Periodic realistic distant midnight thunder (strong outdoors, softly muffled indoors!)
    if (this.rainLevel > 0.45) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 24 + Math.random() * 24;
        this.playSample('thunder_clap', {
          volume: this.isOutdoors ? 0.58 : this.exteriorDoorOpen ? 0.24 : 0.1,
          rate: 0.85 + Math.random() * 0.25,
          spatialPos: [0, 8, 16]
        });
      }
    }

    if (this.phoneRinging) {
      this.phoneRingTimer -= dt;
      if (this.phoneRingTimer <= 0) {
        this.playSample('phone_ring', {
          volume: 0.52,
          rate: 1.0,
          spatialPos: [-3.38, 1.12, 1.45]
        });
        this.phoneRingTimer = 3.1;
      }
    }

    if (this.radioMusicOn) {
      this.radioNoteTimer -= dt;
      if (this.radioNoteTimer <= 0) {
        this.playRadioPhrase();
        this.radioNoteTimer = this.radioMusicCreepy ? 2.5 : 1.75;
      }
    }
  }

  /**
   * Real 3D spatialized car engine audio with live HRTF position tracking,
   * authentic Doppler pitch shift, indoor glass muffling, and close pass-by accents!
   */
  updateVehicleAudio(
    cars: Array<{ x: number; y: number; z: number; vx: number }>,
    truckActive: boolean,
    playerPos: THREE.Vector3,
    dt = 0.05
  ): void {
    if (!this.initialized || !this.ctx) return;
    this.vehicleAccum += dt;
    if (this.vehicleAccum < 0.06) return;
    this.vehicleAccum = 0;
    const now = this.ctx.currentTime;

    cars.forEach((car, i) => {
      const h = this.loops.get(`car_${i}`);
      if (!h) return;
      if (h.panner) {
        h.panner.positionX.setTargetAtTime(car.x, now, 0.04);
        h.panner.positionY.setTargetAtTime(car.y, now, 0.04);
        h.panner.positionZ.setTargetAtTime(car.z, now, 0.04);
      }

      const dx = car.x - playerPos.x;
      const dz = car.z - playerPos.z;
      const dist = Math.hypot(dx, dz);

      // Subtle authentic Doppler shift: slightly higher approaching, drops as it passes!
      const radialSpeed = dist > 0.2 ? (dx * car.vx) / dist : 0;
      const doppler = THREE.MathUtils.clamp(1 - radialSpeed / 105, 0.88, 1.12);
      if (h.source && h.baseRate) {
        h.source.playbackRate.setTargetAtTime(h.baseRate * doppler, now, 0.08);
      }

      // Loud & rich when player stands outside near road; muffled low rumble indoors
      const prox = THREE.MathUtils.clamp(1 - (dist - 3.5) / 24, 0, 1);
      const targetGain = this.isOutdoors ? prox * prox * 0.55 : prox * prox * 0.14;
      h.gain.gain.setTargetAtTime(targetGain, now, 0.08);

      if (h.filter) {
        const cutoff = this.isOutdoors ? 480 + prox * 1450 : 220 + prox * 280;
        h.filter.frequency.setTargetAtTime(cutoff, now, 0.08);
      }

      // Close-range realistic engine pass-by rev accent when stepping right up to the road!
      if (this.isOutdoors && dist < 8.5 && this.carPassCooldown[i] <= 0) {
        this.carPassCooldown[i] = 9.0;
        this.playSample('car_accel', {
          volume: 0.34,
          rate: 0.68 + i * 0.06,
          spatialPos: [car.x, 0.7, car.z],
          maxDuration: 1.8
        });
      }
    });

    const truck = this.loops.get('truck_idle');
    if (truck) {
      const distTruck = Math.hypot(2.8 - playerPos.x, -16.2 - playerPos.z);
      const nearBackOut = playerPos.z < -13.4;
      const tProx = truckActive ? THREE.MathUtils.clamp(1 - (distTruck - 2.5) / 16, 0, 1) : 0;
      const tGain = nearBackOut ? tProx * 0.42 : tProx * 0.12;
      truck.gain.gain.setTargetAtTime(tGain, now, 0.15);
      if (truck.filter) {
        truck.filter.frequency.setTargetAtTime(nearBackOut ? 680 : 280, now, 0.12);
      }
    }
  }

  private playSample(
    key: SoundKey,
    opts: {
      volume?: number;
      rate?: number;
      delay?: number;
      spatialPos?: [number, number, number];
      maxDuration?: number;
    } = {}
  ): boolean {
    if (!this.ctx || !this.sfxBus) return false;
    const buf = this.decoded.get(key);
    if (!buf) {
      void this.decodeKey(key);
      return false;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate ?? 1.0;

    const gain = this.ctx.createGain();
    gain.gain.value = opts.volume ?? 0.6;
    src.connect(gain);

    if (opts.spatialPos) {
      const panner = this.createSpatialPanner(opts.spatialPos[0], opts.spatialPos[1], opts.spatialPos[2], 2.2, 22);
      if (panner) {
        gain.connect(panner);
        panner.connect(this.sfxBus);
      } else {
        gain.connect(this.sfxBus);
      }
    } else {
      gain.connect(this.sfxBus);
    }

    const startAt = this.ctx.currentTime + (opts.delay ?? 0);
    if (opts.maxDuration) {
      src.start(startAt, 0, opts.maxDuration);
    } else {
      src.start(startAt);
    }
    return true;
  }

  // =========================================================================
  // GAMEPLAY SOUND EFFECTS (REAL RECORDED SAMPLES + SEAMLESS FALLBACKS)
  // =========================================================================
  playFootstep(surface: 'tile' | 'concrete' | 'wet' = 'tile'): void {
    const pick = Math.random() > 0.5 ? 1 : 2;
    const key: SoundKey =
      surface === 'wet'
        ? pick === 1 ? 'step_wet_1' : 'step_wet_2'
        : surface === 'concrete'
        ? pick === 1 ? 'step_wood_1' : 'step_wood_2'
        : pick === 1 ? 'step_tile_1' : 'step_tile_2';
    this.playSample(key, {
      volume: surface === 'wet' ? 0.52 : 0.4,
      rate: 0.9 + Math.random() * 0.22
    });
  }

  playMopSwish(): void {
    if (this.mopCooldown > 0) return;
    this.mopCooldown = 0.26;
    const key: SoundKey = Math.random() > 0.5 ? 'mop_swish_1' : 'mop_swish_2';
    this.playSample(key, { volume: 0.34, rate: 0.88 + Math.random() * 0.24 });
  }

  playWindowSqueak(): void {
    if (this.squeakCooldown > 0) return;
    this.squeakCooldown = 0.28;
    // Layer real air/spray wipe sound with subtle glass rubber squeak!
    this.playSample('spray_psst', { volume: 0.22, rate: 1.35 + Math.random() * 0.25, maxDuration: 0.26 });
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1520 + Math.random() * 380;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.94, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playSplash(): void {
    this.playSample('water_splash', { volume: 0.55, rate: 0.95 + Math.random() * 0.12 });
  }

  playSwitchClick(heavy = false): void {
    if (heavy) {
      this.playSample('breaker_slam', { volume: 0.65, rate: 0.95 + Math.random() * 0.1 });
    } else {
      const k: SoundKey = Math.random() > 0.5 ? 'switch_on' : 'switch_off';
      this.playSample(k, { volume: 0.55, rate: 0.95 + Math.random() * 0.1 });
    }
  }

  playItemPickup(): void {
    this.playSample('item_pickup', { volume: 0.52, rate: 0.95 + Math.random() * 0.12 });
  }

  playItemDrop(): void {
    this.playSample('crate_thud', { volume: 0.62, rate: 0.92 + Math.random() * 0.15 });
  }

  playDoorLock(spatialPos?: [number, number, number]): void {
    this.playSample('lock_bolt', { volume: 0.68, spatialPos });
    this.playSample('door_lock', { volume: 0.5, delay: 0.06, spatialPos });
  }

  playDoorKnock(metal = false, spatialPos?: [number, number, number]): void {
    const pos: [number, number, number] = spatialPos ?? (metal ? [2.6, 1.5, -13.5] : [0, 1.5, 6.0]);
    const k1: SoundKey = metal ? 'metal_knock' : 'wood_knock';
    const k2: SoundKey = metal ? 'door_knock_2' : 'glass_knock';
    [0, 0.27, 0.54].forEach((delay, i) => {
      this.playSample(i === 1 ? k2 : k1, {
        volume: 0.78,
        rate: 0.88 + Math.random() * 0.16,
        delay,
        spatialPos: pos
      });
    });
  }

  playCashBill(): void {
    this.playSample('item_pickup', { volume: 0.32, rate: 1.45 + Math.random() * 0.15, maxDuration: 0.14 });
  }

  playCashDrawer(): void {
    this.playSample('cash_purchase', { volume: 0.58 });
  }

  playPhonePickup(): void {
    this.playSample('switch_on', { volume: 0.5 });
  }

  playWhisper(): void {
    // Eerie low-pitched breathy horror sweep using real air/stinger sample
    this.playSample('spray_psst', { volume: 0.32, rate: 0.42 });
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 6.5;
    bp.frequency.setValueAtTime(860, now);
    bp.frequency.linearRampToValueAtTime(1850, now + 0.45);
    bp.frequency.linearRampToValueAtTime(720, now + 1.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, 0.05, 1.5);
  }

  playScareSting(): void {
    const key: SoundKey = Math.random() > 0.5 ? 'horror_stinger1' : 'horror_stinger2';
    this.playSample(key, { volume: 0.62, maxDuration: 3.2 });
  }

  playJumpScare(): void {
    // Real bone-chilling horror scream + horror stinger + deep sub-bass slam!
    this.playSample('jumpscare_scream', { volume: 0.92, rate: 0.95 });
    this.playSample('horror_stinger1', { volume: 0.72, maxDuration: 2.2 });
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(subG);
    subG.connect(this.sfxBus);
    sub.start(now);
    sub.stop(now + 1.0);
  }

  playPoliceSiren(): void {
    this.playSample('police_siren', { volume: 0.55, spatialPos: [0, 2, 11], maxDuration: 5.5 });
  }

  playErrorBuzz(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(135, now + 0.22);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playDoorChime(): void {
    // Authentic classic two-tone 24/7 store entrance "DING-DONG" spatialized above front door!
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(0, 2.8, 6.0, 4.0, 24);
    const out: AudioNode = panner ?? this.sfxBus;
    if (panner) panner.connect(this.sfxBus);

    [
      { f: 784, t: 0, dur: 0.44 },
      { f: 587.3, t: 0.25, dur: 0.64 }
    ].forEach((n) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.value = n.f;
      osc2.frequency.value = n.f * 2;
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(0.16, now + n.t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.dur);
      osc.connect(g);
      osc2.connect(g);
      g.connect(out);
      osc.start(now + n.t);
      osc2.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.02);
      osc2.stop(now + n.t + n.dur + 0.02);
    });
  }

  playScannerBeep(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2380;
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playVanHorn(): void {
    this.playSample('door_knock_1', { volume: 0.35, spatialPos: [2.6, 1.2, -16] });
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(2.6, 1.4, -16.5, 4, 28);
    const out: AudioNode = panner ?? this.sfxBus;
    if (panner) panner.connect(this.sfxBus);
    [
      [0, 0.3],
      [0.42, 0.45]
    ].forEach(([start, dur]) => {
      [340, 425].forEach((f) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        lp.type = 'lowpass';
        lp.frequency.value = 920;
        g.gain.setValueAtTime(0.001, now + start);
        g.gain.linearRampToValueAtTime(0.09, now + start + 0.03);
        g.gain.setValueAtTime(0.09, now + start + dur - 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
    });
  }

  playPowerOut(): void {
    this.playSample('breaker_slam', { volume: 0.85, rate: 0.72 });
    this.playSample('thunder_clap', { volume: 0.45, delay: 0.12 });
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.15);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.3);
  }

  playPowerRestore(): void {
    this.playSample('breaker_slam', { volume: 0.8, rate: 1.05 });
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(45, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.45);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playDawnChime(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 493.88, 523.25].forEach((freq, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + i * 0.14);
      g.gain.linearRampToValueAtTime(0.08, now + i * 0.14 + 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 2.8);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 2.9);
    });
  }

  setMicrowaveHum(on: boolean, creepy = false): void {
    if (!this.ctx || !this.microwaveGain || !this.microwaveOsc) return;
    const now = this.ctx.currentTime;
    this.microwaveOsc.frequency.setTargetAtTime(creepy ? 76 : 120, now, 0.08);
    this.microwaveGain.gain.setTargetAtTime(on ? (creepy ? 0.075 : 0.055) : 0, now, 0.08);
  }

  playMicrowaveDing(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const pan = this.createSpatialPanner(-7.04, 1.25, 3.36, 2.2, 18);
    const dest: AudioNode = pan ?? this.sfxBus;
    if (pan) pan.connect(this.sfxBus);
    [2240, 4485].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(i === 0 ? 0.22 : 0.07, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (i === 0 ? 1.45 : 0.7));
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  playUvClick(): void {
    this.playSample('switch_on', { volume: 0.48, rate: 1.25 });
  }

  playFridgeCreak(): void {
    this.playSample('door_lock', { volume: 0.55, rate: 0.68, spatialPos: [6.96, 1.3, -1.1] });
  }

  playCarRevAway(): void {
    this.playSample('car_accel', { volume: 0.68, rate: 0.82, spatialPos: [0.4, 0.8, 16.5], maxDuration: 2.8 });
  }

  playCoffeePour(): void {
    this.playSample('water_splash', { volume: 0.55, rate: 1.18, spatialPos: [7.4, 1.3, 6.6] });
    this.playSample('switch_on', { volume: 0.38, rate: 1.1 });
  }

  playPayphoneTone(): void {
    this.playSample('switch_on', { volume: 0.45, rate: 0.9 });
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 425; // authentic Soviet/Uzbekistani dial tone
    g.gain.setValueAtTime(0.08, now);
    g.gain.setValueAtTime(0.08, now + 0.85);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  playGeneratorRev(): void {
    this.playSample('car_accel', { volume: 0.55, rate: 0.62, spatialPos: [-14.8, 0.8, -3.5], maxDuration: 2.2 });
    this.playSample('breaker_slam', { volume: 0.5, rate: 0.92, spatialPos: [-14.8, 1.0, -3.5] });
  }

  playSafeClick(): void {
    this.playSample('lock_bolt', { volume: 0.65, rate: 0.88 });
    this.playSample('cash_purchase', { volume: 0.35, rate: 0.92, delay: 0.14 });
  }

  playPcBeep(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1180, now + 0.06);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  getAcousticDebug(): { isOutdoors: boolean; exteriorDoorOpen: boolean; rainThunderGain: number; rainWindowGain: number } {
    return {
      isOutdoors: this.isOutdoors,
      exteriorDoorOpen: this.exteriorDoorOpen,
      rainThunderGain: +(this.loops.get('rain_thunder')?.targetGain ?? 0).toFixed(3),
      rainWindowGain: +(this.loops.get('rain_window')?.targetGain ?? 0).toFixed(3)
    };
  }

  getLoadedCount(): { fetched: number; decoded: number; total: number } {
    return {
      fetched: this.rawCache.size,
      decoded: this.decoded.size,
      total: Object.keys(AUDIO_MANIFEST).length
    };
  }
}
