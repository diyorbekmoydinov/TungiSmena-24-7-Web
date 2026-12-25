import * as THREE from 'three';
import type { AchievementId, CctvCameraId, GamePhase, GameSettings, GraphicsQuality, Interactable, ProductKey } from '../types';
import { loadAllV2Assets } from '../assets/AssetLoader';
import { createCustomTexturePack, type CustomTexturePack } from '../assets/CustomTextures';
import { VHSPostProcess } from '../graphics/VHSPostProcess';
import { CCTV4System, CCTV_NAMES } from '../graphics/CCTV4System';
import { SoundEngine } from '../audio/SoundEngine';
import { buildSupermarketWorld, makeProductMesh, type SupermarketWorld } from '../world/SupermarketBuilder';
import { HandToolSystem } from '../systems/HandToolSystem';
import {
  CustomerAISystem,
  PHASE_3_ANOMALY_CUSTOMER,
  PRODUCT_CATALOG,
  WAVE_1_CUSTOMERS,
  WAVE_2_QUEUE_CUSTOMERS,
  type ActiveShopper
} from '../world/CustomerAI';

interface ShiftCheckpoint {
  v: number;
  phase: 'PHASE_2_DELIVERY' | 'PHASE_3_ANOMALIES' | 'PHASE_4_BLACKOUT' | 'PHASE_5_FINALE';
  clue1Found: boolean;
  clue2Found: boolean;
  cashierMistakes: number;
  generatorPrimed: boolean;
  aloneAdmitted: boolean;
  customersServed: number;
}

const CRATE_NAMES: Record<'choy' | 'sut' | 'non' | 'konserva', string> = {
  choy: "Ko'k choy",
  sut: 'Sof sut',
  non: 'Issiq non',
  konserva: 'Tushonka'
};

interface HUD {
  loadingScreen: HTMLElement;
  loadingBarFill: HTMLElement;
  loadingStatus: HTMLElement;
  loadingPct: HTMLElement;
  vhsHud: HTMLElement;
  objectiveBar: HTMLElement;
  objectiveText: HTMLElement;
  gameClock: HTMLElement;
  shiftPhase: HTMLElement;
  vhsDate: HTMLElement;
  perfBadge: HTMLElement;
  gpuWarn: HTMLElement;
  statusPills: HTMLElement;
  pillFlashlight: HTMLElement;
  pillFrontDoor: HTMLElement;
  pillBackDoor: HTMLElement;
  pillCarry: HTMLElement;
  pillClues: HTMLElement;
  pillProfit: HTMLElement;
  journalContract: HTMLElement;
  controlsHint: HTMLElement;
  crosshairWrap: HTMLElement;
  crosshair: HTMLElement;
  cleanProgressBox: HTMLElement;
  cleanProgressTitle: HTMLElement;
  cleanBarFill: HTMLElement;
  cleanProgressPct: HTMLElement;
  interactPrompt: HTMLElement;
  interactLabel: HTMLElement;
  changeDrawer: HTMLElement;
  cdCustomerName: HTMLElement;
  cdTotal: HTMLElement;
  cdPaid: HTMLElement;
  cdChangeNeeded: HTMLElement;
  cdChangeGiven: HTMLElement;
  cdBillCard: HTMLElement;
  cdBillDenom: HTMLElement;
  cdBillSer: HTMLElement;
  cdUvStatus: HTMLElement;
  btnUvToggle: HTMLButtonElement;
  btnRejectFake: HTMLButtonElement;
  cdAnomalyRow: HTMLElement;
  phoneChoiceBox: HTMLElement;
  achToast: HTMLElement;
  achToastTitle: HTMLElement;
  achToastDesc: HTMLElement;
  menuAchCount: HTMLElement;
  menuAchPills: HTMLElement;
  dialogueBox: HTMLElement;
  dialogueSpeaker: HTMLElement;
  dialogueText: HTMLElement;
  toastBox: HTMLElement;
  journalOverlay: HTMLElement;
  clue1Status: HTMLElement;
  clue2Status: HTMLElement;
  cctvOverlay: HTMLElement;
  cctvCamName: HTMLElement;
  cctvTime: HTMLElement;
  cctvAlertBadge: HTMLElement;
  cctvButtons: NodeListOf<HTMLButtonElement>;
  mainMenu: HTMLElement;
  btnContinue: HTMLButtonElement;
  btnContinueTxt: HTMLElement;
  btnRetryCheckpoint: HTMLButtonElement;
  settingsModal: HTMLElement;
  controlsModal: HTMLElement;
  pauseMenu: HTMLElement;
  signalLostOverlay: HTMLElement;
  endingScreen: HTMLElement;
  endingPanel: HTMLElement;
  endingTag: HTMLElement;
  endingTitle: HTMLElement;
  endingDesc: HTMLElement;
  endingStats: HTMLElement;
}

export class GameController {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private postProcess: VHSPostProcess;
  private sound: SoundEngine;
  private cctv!: CCTV4System;
  private world!: SupermarketWorld;
  private customTex!: CustomTexturePack;
  private tools!: HandToolSystem;
  private ai!: CustomerAISystem;
  private hud: HUD;

  private settings: GameSettings = {
    volume: 0.75,
    ambienceVolume: 0.85,
    sfxVolume: 0.9,
    sensitivity: 1.0,
    invertY: false,
    headBob: true,
    vhsIntensity: 0.25,
    brightness: 1.08,
    fov: 68,
    graphicsQuality: 'high'
  };
  private gpuRenderer = 'Unknown GPU';
  private isSoftwareGPU = false;
  private fpsFrameCount = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  private phase: GamePhase = 'MENU';
  private shiftRunId = 0;
  private paused = false;
  private pendingShiftTimers: Array<{ remaining: number; fn: () => void; runId: number }> = [];
  private settingsOpen = false;
  private settingsApplyTimer: number | undefined;
  private controlsOpen = false;
  private cctvOpen = false;
  private journalOpen = false;
  private pointerLocked = false;
  private lmbHeld = false;
  private yaw = 0;
  private pitch = 0;
  private keys = new Set<string>();
  private playerPos = new THREE.Vector3(-5.2, 1.68, 2.2);
  private bobTimer = 0;
  private stepAccum = 0;

  // World & progression state
  private shiftMinutes = 0; // 0..360
  private shopLightsOn = false;
  private powerAlive = true;
  private frontDoorLocked = false;
  private backDoorLocked = true;
  private frontDoorOpen = false;
  private backDoorOpen = false;
  private stockDoorOpen = false;
  private staffDoorOpen = false;
  private officeDoorOpen = false;
  private freezerDoorOpen = false;
  private officeSafeOpen = false;
  private generatorPrimed = false;
  private freezerTurbo = false;
  private coffeeBoostTimer = 0;
  private coffeeCooldown = 0;
  private mopSoapy = false;
  private badEndingReason: 'door' | 'anomaly' | 'outside' = 'door';
  private outsideSiegeTimer = 0;
  private lockedDoorToastCooldown = 0;

  // Carry & Tasks
  private carryingCrate: 'choy' | 'sut' | 'non' | 'konserva' | null = null;
  private carryingTrash = false;
  private trashThrown = false;
  private cratesRestocked = 0;
  private floorCleanedCount = 0;
  private windowsCleanedCount = 0;
  private wave1Spawned = false;
  private wave2Spawned = false;
  private customersServed = 0;

  // Checkout & 2004 O'zbek So'mi Change State
  private currentRegisterShopper: ActiveShopper | null = null;
  private beltProducts: Array<{ key: ProductKey; name: string; price: number; mesh: THREE.Object3D }> = [];
  private scannedLines: string[] = [];
  private scannedTotal = 0;
  private changeDrawerOpen = false;
  private changeNeeded = 0;
  private changeGiven = 0;
  private scannerLaserTimer = 0;
  private uvLightOn = false;
  private fakeBillReplaced = false;
  private cashierMistakes = 0;

  // v2.5 Interactive Microwave, FM Radio, Living Anomalies & Phone Choice
  private somsaOrderState: 'none' | 'needed' | 'heating' | 'done' = 'none';
  private microwaveTimer = 0;
  private microwaveCreepyOn = false;
  private radioOn = false;
  private anomalyFridgeOpen = false;
  private phoneChoiceOpen = false;
  private aloneAdmitted = false;
  private carStalkWasStopped = false;
  private achToastTimer = 0;
  private unlockedAchievements = new Set<AchievementId>();

  // Director's Employment Contract №24/7: bring 500 000 so'm total profit -> get 150 000 so'm bonus!
  // Profit accumulates across ALL shifts (persisted) — counterfeit bills NEVER count as profit!
  private totalProfit = 0;
  private contractBonusPaid = false;

  // Phase 3 (Anomalies & Handprint Window Scare)
  private phoneRinging = false;
  private phoneAnswered = false;
  private handprintScareTriggered = false;
  private handprintCleaned = false;
  private anomalyCustomerDone = false;

  // Phase 4 (Blackout + Mirror Scare + 3 Breakers)
  private mirrorScareDone = false;
  private breakersFixed = [true, true, true];
  private blackoutPowerRestored = false;

  // Phase 5 (Finale + 2 Secret Clues -> 3 Endings)
  private clue1Found = false; // Staff room old shift journal
  private clue2Found = false; // Hidden note in crate #4
  private finaleTimer = 0;
  private finaleHudAccum = 0;
  private finaleKnockTimer = 0;
  private doppelTargetDoor: 'front' | 'back' = 'front';
  private policeCalled = false;
  private policeTimer = 0;
  private jumpscareTimer = 0;
  private dawnTimer = 0;
  private goodEndingStarted = false;

  // FX & UI timers
  private glitchAmount = 0;
  private staticAmount = 0;
  private redPulse = 0;
  private dialogueTimer = 0;
  private toastTimer = 0;
  private interactables: Interactable[] = [];
  private currentTarget: Interactable | null = null;
  private raycaster = new THREE.Raycaster();
  private screenCenter = new THREE.Vector2(0, 0);
  private raycastAccum = 0;
  private cctvAlertCache: CctvCameraId[] = [];
  private shadowFrameCount = 0;
  private tmpMove = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpCamDir = new THREE.Vector3();
  private tmpObjPos = new THREE.Vector3();
  private tmpToObj = new THREE.Vector3();
  private tmpListenerFwd = new THREE.Vector3();
  private tmpListenerUp = new THREE.Vector3();
  private clock = new THREE.Clock();
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.detectGpuRenderer();
    this.renderer.setPixelRatio(this.isSoftwareGPU ? 0.72 : Math.min(window.devicePixelRatio, 1.0));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    // WebGL context-loss recovery: hard overlay on loss + auto-reload once the driver recovers!
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:rgba(5,8,10,0.95);color:#ff8f8f;font:700 18px Consolas,monospace;text-align:center;padding:20px';
      el.textContent = 'GRAFIKA KONTEKSTI YO\'QOLDI — sahifani yangilang [F5]';
      document.body.appendChild(el);
    });
    this.canvas.addEventListener('webglcontextrestored', () => window.location.reload());

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 68);
    this.scene.add(this.camera);

    this.postProcess = new VHSPostProcess(window.innerWidth, window.innerHeight);
    this.sound = new SoundEngine();
    this.hud = this.queryHUD();
    if (this.isSoftwareGPU && this.hud.gpuWarn) {
      this.hud.gpuWarn.hidden = false;
    }
  }

  private detectGpuRenderer(): void {
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const raw = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      this.gpuRenderer = raw || 'Unknown GPU';
      this.isSoftwareGPU = /swiftshader|llvmpipe|software|microsoft basic render|mesa offscreen/i.test(this.gpuRenderer);
    } catch {
      this.gpuRenderer = 'WebGL';
      this.isSoftwareGPU = false;
    }
  }

  private queryHUD(): HUD {
    const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
    return {
      loadingScreen: byId('loading-screen'),
      loadingBarFill: byId('loading-bar-fill'),
      loadingStatus: byId('loading-status'),
      loadingPct: byId('loading-pct'),
      vhsHud: byId('vhs-hud'),
      objectiveBar: byId('objective-bar'),
      objectiveText: byId('objective-text'),
      gameClock: byId('game-clock'),
      shiftPhase: byId('shift-phase'),
      vhsDate: byId('vhs-date'),
      perfBadge: byId('perf-badge'),
      gpuWarn: byId('gpu-warn'),
      statusPills: byId('status-pills'),
      pillFlashlight: byId('pill-flashlight'),
      pillFrontDoor: byId('pill-front-door'),
      pillBackDoor: byId('pill-back-door'),
      pillCarry: byId('pill-carry'),
      pillClues: byId('pill-clues'),
      pillProfit: byId('pill-profit'),
      journalContract: byId('journal-contract'),
      controlsHint: byId('controls-hint'),
      crosshairWrap: byId('crosshair-wrap'),
      crosshair: byId('crosshair'),
      cleanProgressBox: byId('clean-progress-box'),
      cleanProgressTitle: byId('clean-progress-title'),
      cleanBarFill: byId('clean-bar-fill'),
      cleanProgressPct: byId('clean-progress-pct'),
      interactPrompt: byId('interact-prompt'),
      interactLabel: byId('interact-label'),
      changeDrawer: byId('change-drawer'),
      cdCustomerName: byId('cd-customer-name'),
      cdTotal: byId('cd-total'),
      cdPaid: byId('cd-paid'),
      cdChangeNeeded: byId('cd-change-needed'),
      cdChangeGiven: byId('cd-change-given'),
      cdBillCard: byId('cd-bill-card'),
      cdBillDenom: byId('cd-bill-denom'),
      cdBillSer: byId('cd-bill-ser'),
      cdUvStatus: byId('cd-uv-status'),
      btnUvToggle: byId<HTMLButtonElement>('btn-uv-toggle'),
      btnRejectFake: byId<HTMLButtonElement>('btn-reject-fake'),
      cdAnomalyRow: byId('cd-anomaly-row'),
      phoneChoiceBox: byId('phone-choice-box'),
      achToast: byId('ach-toast'),
      achToastTitle: byId('ach-toast-title'),
      achToastDesc: byId('ach-toast-desc'),
      menuAchCount: byId('menu-ach-count'),
      menuAchPills: byId('menu-ach-pills'),
      dialogueBox: byId('dialogue-box'),
      dialogueSpeaker: byId('dialogue-speaker'),
      dialogueText: byId('dialogue-text'),
      toastBox: byId('toast-box'),
      journalOverlay: byId('journal-overlay'),
      clue1Status: byId('clue-1-status'),
      clue2Status: byId('clue-2-status'),
      cctvOverlay: byId('cctv-overlay'),
      cctvCamName: byId('cctv-cam-name'),
      cctvTime: byId('cctv-time'),
      cctvAlertBadge: byId('cctv-alert-badge'),
      cctvButtons: document.querySelectorAll<HTMLButtonElement>('.cctv-btn[data-cam]'),
      mainMenu: byId('main-menu'),
      btnContinue: byId<HTMLButtonElement>('btn-continue'),
      btnContinueTxt: byId('btn-continue-txt'),
      btnRetryCheckpoint: byId<HTMLButtonElement>('btn-retry-checkpoint'),
      settingsModal: byId('settings-modal'),
      controlsModal: byId('controls-modal'),
      pauseMenu: byId('pause-menu'),
      signalLostOverlay: byId('signal-lost-overlay'),
      endingScreen: byId('ending-screen'),
      endingPanel: byId('ending-panel'),
      endingTag: byId('ending-tag'),
      endingTitle: byId('ending-title'),
      endingDesc: byId('ending-desc'),
      endingStats: byId('ending-stats')
    };
  }

  private setLoadingProgress(pct: number, status: string): void {
    if (this.hud.loadingBarFill) this.hud.loadingBarFill.style.width = `${pct}%`;
    if (this.hud.loadingPct) this.hud.loadingPct.textContent = `${pct}%`;
    if (this.hud.loadingStatus) this.hud.loadingStatus.textContent = status;
  }

  private scheduleShiftTimeout(fn: () => void, ms: number): void {
    this.pendingShiftTimers.push({ remaining: ms, fn, runId: this.shiftRunId });
  }

  private isPlayerIndoors(): boolean {
    const p = this.playerPos;
    const inMain = p.x >= -8.05 && p.x <= 8.05 && p.z >= -13.55 && p.z <= 6.05;
    const inOffice = p.x >= -13.85 && p.x <= -7.95 && p.z >= -12.55 && p.z <= -5.95;
    const inFreezer = p.x >= 7.95 && p.x <= 13.45 && p.z >= -13.55 && p.z <= -6.45;
    return inMain || inOffice || inFreezer;
  }

  private nudgeOutOfDoorway(axis: 'x' | 'z', planeCoord: number, spanMin: number, spanMax: number): void {
    const p = this.playerPos;
    const clearance = 0.56;
    if (axis === 'z') {
      if (p.x >= spanMin - 0.35 && p.x <= spanMax + 0.35 && Math.abs(p.z - planeCoord) < clearance) {
        const side = p.z >= planeCoord ? 1 : -1;
        const targetZ = planeCoord + side * clearance;
        if (!this.collides(p.x, targetZ, 0.3)) {
          p.z = targetZ;
        } else {
          // Fallback side must ALSO pass a collision check — if both sides are blocked, stay put!
          const fallbackZ = planeCoord - side * clearance;
          if (!this.collides(p.x, fallbackZ, 0.3)) p.z = fallbackZ;
        }
      }
    } else {
      if (p.z >= spanMin - 0.35 && p.z <= spanMax + 0.35 && Math.abs(p.x - planeCoord) < clearance) {
        const side = p.x >= planeCoord ? 1 : -1;
        const targetX = planeCoord + side * clearance;
        if (!this.collides(targetX, p.z, 0.3)) {
          p.x = targetX;
        } else {
          // Fallback side must ALSO pass a collision check — if both sides are blocked, stay put!
          const fallbackX = planeCoord - side * clearance;
          if (!this.collides(fallbackX, p.z, 0.3)) p.x = fallbackX;
        }
      }
    }
  }

  async init(): Promise<void> {
    try {
      this.setLoadingProgress(18, '3D modellar, teksturalar va audio yuklanmoqda...');
      const [assets, custom] = await Promise.all([
        loadAllV2Assets(this.renderer),
        createCustomTexturePack(),
        this.sound.preloadAll()
      ]);
      this.setLoadingProgress(64, "Minimarket va Chilonzor kvartali qurilmoqda...");
      this.customTex = custom;
      this.world = buildSupermarketWorld(this.scene, assets, custom);
      this.tools = new HandToolSystem(this.camera, assets.models);
      this.ai = new CustomerAISystem(
        this.scene,
        custom,
        this.world.shelfPoints,
        assets.materials.coatFabric,
        assets.humans
      );
      this.cctv = new CCTV4System();

      this.world.cctvScreenMat.map = this.cctv.texture;
      this.world.cctvScreenMat.needsUpdate = true;

      this.loadSavedSettings();
      this.loadAchievements();
      this.loadContract();
      this.registerInteractables();
      this.bindEvents();
      this.syncSettingsUI();
      this.applySettings();
      this.refreshCheckpointUI();

      // Only expose QA/debug hooks in local development or explicit ?qa=1 mode!
      if (import.meta.env.DEV || new URLSearchParams(window.location.search).get('qa') === '1') {
        this.exposeDebugHooks();
      }

      this.setLoadingProgress(86, 'Shaderlar va kameralar tayyorlanmoqda...');
      // Pre-compile ALL scene, tool, delivery van, skinned human & CCTV linear-target shaders ONCE at startup!
      this.world.setPowerState(true, true, 1);
      this.tools.setAllWarmupVisible(true);
      this.world.setVanVisible(true);
      this.world.trashBagProp.visible = true;
      this.world.mirrorShadow.visible = true;
      this.ai.warmupShaders(this.renderer, this.camera);
      this.postProcess.warmup(this.renderer, this.scene, this.world.cctvCameras[1]);
      this.postProcess.warmup(this.renderer, this.scene, this.camera);
      this.tools.setAllWarmupVisible(false);
      this.world.setVanVisible(false);
      this.world.trashBagProp.visible = false;
      this.world.mirrorShadow.visible = false;

      this.setLoadingProgress(100, 'Tayyor!');
      if (this.hud.loadingScreen) {
        this.hud.loadingScreen.classList.add('fade-out');
        window.setTimeout(() => {
          this.hud.loadingScreen.hidden = true;
        }, 360);
      }
      this.animate();
    } catch (err) {
      // Failed asset load must NEVER hang the loading screen forever — show a hard error!
      this.hud.loadingStatus.textContent = 'XATO: Fayllar yuklanmadi — sahifani yangilang [F5]';
      this.hud.loadingStatus.style.color = '#ff6b6b';
      console.error(err);
    }
  }

  private registerInteractables(): void {
    this.interactables = [];

    // 1. Light Switch
    this.interactables.push({
      id: 'light-switch',
      object: this.world.lightSwitch,
      maxDistance: 3.2,
      getLabel: () => (this.shopLightsOn ? "Do'kon chiroqlarini o'chirish" : "Do'kon chiroqlarini yoqish"),
      canInteract: () => this.powerAlive && this.phase !== 'PHASE_4_BLACKOUT',
      onInteract: () => {
        this.sound.playSwitchClick(true);
        this.shopLightsOn = !this.shopLightsOn;
        this.world.setPowerState(this.shopLightsOn, this.powerAlive);
        this.sound.setEnvironmentState({ lightsOn: this.shopLightsOn && this.powerAlive });
        if (this.shopLightsOn && this.phase === 'PHASE_1_PREP' && this.shiftMinutes < 10) {
          this.shiftMinutes = 10;
          this.updateObjective();
        }
      }
    });

    // 2. Physical Mop Stand in Xodimlar xonasi (Pick up / Put back with [E]!)
    this.interactables.push({
      id: 'mop-stand',
      object: this.world.mopStandGroup,
      maxDistance: 3.2,
      getLabel: () =>
        this.tools.heldItem === 'mop'
          ? "Shvabrani joyiga qo'yish"
          : 'Shvabrani olish',
      canInteract: () =>
        this.phase !== 'MENU' && (this.tools.heldItem === 'none' || this.tools.heldItem === 'mop'),
      onInteract: () => {
        if (this.tools.heldItem === 'mop') {
          this.tools.setHeldItem('none');
          this.world.mopStandProp.visible = true;
          this.sound.playItemDrop();
        } else {
          this.tools.setHeldItem('mop');
          this.world.mopStandProp.visible = false;
          this.sound.playItemPickup();
        }
        this.updateHUDStatus();
        this.updateObjective();
      }
    });

    // 2b. Physical Window Cleaning Stand beside Front Vitrine (Pick up / Put back with [E]!)
    this.interactables.push({
      id: 'squeegee-stand',
      object: this.world.squeegeeStandGroup,
      maxDistance: 3.2,
      getLabel: () =>
        this.tools.heldItem === 'squeegee'
          ? "Oyna artgichni joyiga qo'yish"
          : 'Oyna artgichni olish',
      canInteract: () =>
        this.phase !== 'MENU' && (this.tools.heldItem === 'none' || this.tools.heldItem === 'squeegee'),
      onInteract: () => {
        if (this.tools.heldItem === 'squeegee') {
          this.tools.setHeldItem('none');
          this.world.squeegeeStandProp.visible = true;
          this.sound.playItemDrop();
        } else {
          this.tools.setHeldItem('squeegee');
          this.world.squeegeeStandProp.visible = false;
          this.sound.playItemPickup();
        }
        this.updateHUDStatus();
        this.updateObjective();
      }
    });

    // 2c. Mop Rinse Bucket (Staff Room — wets & soaps mop for 45% faster floor cleaning!)
    this.interactables.push({
      id: 'mop-bucket',
      object: this.world.bucketGroup,
      maxDistance: 3.0,
      getLabel: () => (this.mopSoapy ? 'Shvabra namlangan ✓' : 'Shvabrani chayish (tezroq artish)'),
      canInteract: () => this.phase !== 'MENU' && this.tools.heldItem === 'mop',
      onInteract: () => {
        this.mopSoapy = true;
        this.sound.playSplash();
        this.showToast("Shvabra sovunli suvda namlandi — endi tezroq artadi ✓", 2.6);
      }
    });

    // 3. Secret Clue #1: Old 2004 Shift Journal in Staff Room
    this.interactables.push({
      id: 'staff-journal',
      object: this.world.staffJournalMesh,
      maxDistance: 3.0,
      getLabel: () => 'Smena jurnali (1-Dalil)',
      canInteract: () => !this.clue1Found && this.phase !== 'MENU',
      onInteract: () => {
        this.clue1Found = true;
        this.persistClueProgress();
        this.sound.playCashBill();
        this.updateClueUI();
        this.showDialogue('1-DALIL', "05:00 da 02 ga qo'ng'iroq qil.", 3.5, true);
      }
    });

    // 4. Night Shift Rules Clipboard on Counter
    this.interactables.push({
      id: 'rules-board',
      object: this.world.rulesBoard,
      maxDistance: 3.0,
      getLabel: () => 'Qoidalar [J]',
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => this.toggleJournal(true)
    });

    // 5. Delivery Crates at Back Loading Dock (Phase 2 — auto-stows mop/squeegee if held!)
    this.world.deliveryCrates.forEach((crate) => {
      this.interactables.push({
        id: crate.id,
        object: crate.group,
        maxDistance: 3.2,
        getLabel: () => `${crate.title}ni ko'tarish`,
        canInteract: () =>
          this.phase === 'PHASE_2_DELIVERY' &&
          crate.group.visible &&
          !crate.collected &&
          this.carryingCrate === null &&
          !this.carryingTrash,
        onInteract: () => {
          this.stowCleaningTool();
          crate.collected = true;
          crate.group.visible = false;
          this.carryingCrate = crate.key;
          this.tools.setHeldItem('crate', this.customTex.crateLabels[crate.key]);
          this.world.highlightRestockBay(crate.key);
          this.sound.playItemPickup();
          if (crate.hasSecretClue && !this.clue2Found) {
            this.clue2Found = true;
            this.persistClueProgress();
            this.updateClueUI();
            this.showDialogue('2-DALIL', "Orqa eshikdan kiraman.", 3.5, true);
          }
          this.updateHUDStatus();
          this.updateObjective();
        }
      });
    });

    // 6. Restock Bays on Supermarket Shelves (strictly matches crate product type!)
    this.world.restockBays.forEach((bay) => {
      this.interactables.push({
        id: bay.id,
        object: bay.group,
        maxDistance: 3.2,
        getLabel: () => `Tokcha (${CRATE_NAMES[bay.key]})ni to'ldirish`,
        canInteract: () => !bay.filled && this.carryingCrate !== null,
        onInteract: () => {
          if (this.carryingCrate !== bay.key) {
            this.sound.playErrorBuzz();
            this.showToast(
              `Noto'g'ri tokcha! Bu yer ${CRATE_NAMES[bay.key]} uchun, qo'lingizda esa ${CRATE_NAMES[this.carryingCrate!]} qutisi bor.`,
              3.2
            );
            return;
          }
          bay.filled = true;
          bay.marker.visible = false;
          bay.stockedGroup.visible = true;
          this.carryingCrate = null;
          this.tools.setHeldItem('none');
          this.world.highlightRestockBay(null);
          this.cratesRestocked++;
          this.sound.playItemDrop();
          this.updateHUDStatus();
          if (this.cratesRestocked >= 4) {
            this.world.setVanVisible(false);
            this.world.trashBagProp.visible = true;
            this.shiftMinutes = Math.max(this.shiftMinutes, 105);
          }
          this.updateObjective();
        }
      });
    });

    // 7. Trash Bag in Stockroom -> Outdoor Green Dumpster!
    this.interactables.push({
      id: 'trash-bag',
      object: this.world.trashBagProp,
      maxDistance: 3.1,
      getLabel: () => 'Axlat paketini olish',
      canInteract: () =>
        this.phase === 'PHASE_2_DELIVERY' &&
        this.world.trashBagProp.visible &&
        this.carryingCrate === null &&
        !this.carryingTrash,
      onInteract: () => {
        this.stowCleaningTool();
        this.world.trashBagProp.visible = false;
        this.carryingTrash = true;
        this.tools.setHeldItem('trash');
        this.sound.playItemPickup();
        this.ai.setShadow(true, new THREE.Vector3(5.6, 0, 11.4));
        this.updateHUDStatus();
        this.updateObjective();
      }
    });

    this.interactables.push({
      id: 'outdoor-dumpster',
      object: this.world.dumpsterGroup,
      maxDistance: 3.5,
      getLabel: () => 'Axlatni tashlash',
      canInteract: () => this.carryingTrash,
      onInteract: () => {
        this.carryingTrash = false;
        this.trashThrown = true;
        this.tools.setHeldItem('none');
        this.sound.playItemDrop();
        this.sound.playWhisper();
        this.glitchAmount = 0.45;
        this.scheduleShiftTimeout(() => this.ai.setShadow(false), 3200);
        this.shiftMinutes = Math.max(this.shiftMinutes, 120); // 02:00
        if (!this.wave2Spawned) {
          this.spawnWave2Queue();
        }
        this.updateHUDStatus();
        this.updateObjective();
      }
    });

    // 8. Cash Register & Counter Belt Product Scanning (+ Change Drawer re-open after Esc cancel!)
    const scanInteract = () => this.scanNextBeltProduct();
    this.interactables.push({
      id: 'cash-register',
      object: this.world.cashRegister,
      maxDistance: 3.4,
      getLabel: () =>
        this.beltProducts.length > 0
          ? `Skanerlash: ${this.beltProducts[0].name} (${this.beltProducts[0].price} so'm)`
          : this.currentRegisterShopper !== null && !this.changeDrawerOpen
          ? 'Qaytim drawerini ochish'
          : 'Kassa apparati',
      canInteract: () =>
        (this.beltProducts.length > 0 && !this.changeDrawerOpen) ||
        (this.currentRegisterShopper !== null && this.beltProducts.length === 0 && !this.changeDrawerOpen),
      onInteract: () => {
        if (this.beltProducts.length > 0) {
          scanInteract();
        } else if (this.currentRegisterShopper !== null && !this.changeDrawerOpen) {
          this.openChangeDrawer(this.currentRegisterShopper);
        }
      }
    });
    this.interactables.push({
      id: 'belt-items',
      object: this.world.counterBeltItems,
      maxDistance: 3.4,
      getLabel: () =>
        this.beltProducts.length > 0 ? `Skanerlash: ${this.beltProducts[0].name}` : 'Mahsulotlar',
      canInteract: () => this.beltProducts.length > 0 && !this.changeDrawerOpen,
      onInteract: scanInteract
    });

    // 9. Landline Phone (Phase 3 warning call + Phase 5 Secret 02 Police Call!)
    this.interactables.push({
      id: 'phone',
      object: this.world.phoneGroup,
      maxDistance: 3.2,
      getLabel: () => {
        if (this.phase === 'PHASE_5_FINALE' && this.clue1Found && this.clue2Found && !this.policeCalled) {
          return "02 MILITSIYAGA QO'NG'IROQ QILISH (2 DALIL BILAN!)";
        }
        return 'Telefonga javob berish';
      },
      canInteract: () =>
        this.phoneRinging ||
        (this.phase === 'PHASE_5_FINALE' && this.clue1Found && this.clue2Found && !this.policeCalled),
      onInteract: () => {
        if (this.phase === 'PHASE_5_FINALE' && this.clue1Found && this.clue2Found && !this.policeCalled) {
          this.triggerSecretPoliceEnding();
          return;
        }
        this.phoneRinging = false;
        this.sound.setPhoneRinging(false);
        this.sound.playPhonePickup();
        this.world.phoneLedMat.emissiveIntensity = 0;
        this.openPhoneChoice();
      }
    });

    // 9b. v2.5 2004 Microwave (Issiq Toshkent Somsa + Phase 3 Haunted 06:66 Anomaly!)
    this.interactables.push({
      id: 'microwave',
      object: this.world.microwaveGroup,
      maxDistance: 3.1,
      getLabel: () => {
        if (this.microwaveCreepyOn) return "Mikroto'lqinli pechni o'chirish";
        if (this.somsaOrderState === 'needed') return "Toshkent somsasini qizdirish (5 soniya)";
        if (this.somsaOrderState === 'heating') return "Somsa qizimoqda...";
        return "Mikroto'lqinli pech";
      },
      canInteract: () =>
        this.powerAlive &&
        (this.microwaveCreepyOn || this.somsaOrderState === 'needed' || (this.microwaveTimer <= 0 && this.phase !== 'MENU')),
      onInteract: () => {
        if (this.microwaveCreepyOn) {
          this.microwaveCreepyOn = false;
          this.sound.setMicrowaveHum(false);
          this.sound.playSwitchClick(false);
          this.customTex.microwaveDisplay.update('00:00', '#4cff9a');
          this.world.setMicrowaveVisual(false, false, false);
          return;
        }
        if (this.microwaveTimer > 0) return;
        this.sound.playSwitchClick(false);
        this.microwaveTimer = this.somsaOrderState === 'needed' ? 4.5 : 2.5;
        if (this.somsaOrderState === 'needed') {
          this.somsaOrderState = 'heating';
        }
        this.sound.setMicrowaveHum(true, false);
        this.updateObjective();
      }
    });

    // 9c. v2.5 3D UV Money Detector on Counter
    this.interactables.push({
      id: 'uv-detector',
      object: this.world.uvDetectorGroup,
      maxDistance: 3.0,
      getLabel: () => (this.uvLightOn ? "UV chiroqni o'chirish" : 'UV pul tekshirgichni yoqish'),
      canInteract: () => this.powerAlive && this.phase !== 'MENU',
      onInteract: () => this.toggleUvLight()
    });

    // 9d. v2.5 Interactive 2004 FM Radio on Counter (plays late-night 2004 synth + static!)
    this.interactables.push({
      id: 'fm-radio',
      object: this.world.radioGroup,
      maxDistance: 3.0,
      getLabel: () => (this.radioOn ? "FM radioni o'chirish" : 'FM radioni yoqish'),
      canInteract: () => this.powerAlive && this.phase !== 'MENU',
      onInteract: () => {
        this.radioOn = !this.radioOn;
        const eerie = this.phase === 'PHASE_3_ANOMALIES' || this.phase === 'PHASE_4_BLACKOUT' || this.phase === 'PHASE_5_FINALE';
        this.sound.playSwitchClick(false);
        this.world.setRadioOn(this.radioOn, eerie);
        this.sound.setEnvironmentState({ radioStatic: this.radioOn ? (eerie ? 0.42 : 0.14) : 0.0 });
        this.sound.setRadioMusic(this.radioOn, eerie);
      }
    });

    // 9e. v2.5 Self-Opening Beverage Fridge #2 Door Anomaly
    this.interactables.push({
      id: 'anomaly-fridge-door',
      object: this.world.anomalyFridgeDoorPivot,
      maxDistance: 3.2,
      getLabel: () => 'Muzlatkich eshigini yopish',
      canInteract: () => this.anomalyFridgeOpen,
      onInteract: () => {
        this.anomalyFridgeOpen = false;
        this.world.setAnomalyFridgeOpen(false);
        this.sound.playFridgeCreak();
        this.glitchAmount = 0.25;
      }
    });

    // 10. 4-Cam Live CCTV Monitor
    this.interactables.push({
      id: 'cctv-monitor',
      object: this.world.cctvMonitorGroup,
      maxDistance: 3.2,
      getLabel: () => 'CCTV',
      canInteract: () => this.phase !== 'MENU' && this.phase !== 'ENDING_GOOD' && this.phase !== 'ENDING_BAD' && this.phase !== 'ENDING_SECRET',
      onInteract: () => this.openCCTV()
    });

    // 11. 3 Individual Breakers on Electrical Panel (Phase 4 Blackout!)
    this.world.fuseBreakers.forEach((lever, idx) => {
      this.interactables.push({
        id: `breaker-${idx}`,
        object: lever,
        maxDistance: 3.2,
        getLabel: () => `Rubilnik #${idx + 1}`,
        canInteract: () => this.phase === 'PHASE_4_BLACKOUT' && !this.breakersFixed[idx],
        onInteract: () => this.flipBreaker(idx)
      });
    });

    // 12a. Front Glass Door Panel — Manual [E] Open / Close ONLY!
    this.interactables.push({
      id: 'front-door-panel',
      object: this.world.frontDoorPivot,
      maxDistance: 3.2,
      getLabel: () =>
        this.frontDoorLocked
          ? 'Old eshik (Qulfli)'
          : this.frontDoorOpen
          ? 'Old eshikni yopish'
          : 'Old eshikni ochish',
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        if (this.frontDoorLocked) {
          this.sound.playDoorLock([0, 1.2, 6.0]);
          this.showToast('Eshik qulflangan!', 1.5);
          return;
        }
        this.frontDoorOpen = !this.frontDoorOpen;
        if (!this.frontDoorOpen) this.nudgeOutOfDoorway('z', 6.0, -1.02, 1.02);
        this.sound.playSwitchClick(false);
      }
    });

    // 12b. Front Glass Door Lock Switch (interior deadbolt — only accessible from inside the shop!)
    this.interactables.push({
      id: 'front-door-lock',
      object: this.world.frontDoorLockGroup,
      maxDistance: 3.0,
      getLabel: () => (this.frontDoorLocked ? 'Old eshik qulfini ochish' : 'Old eshikni qulflash'),
      canInteract: () => this.phase !== 'MENU' && this.playerPos.z < 6.02,
      onInteract: () => {
        if (this.phase === 'PHASE_5_FINALE' && this.frontDoorLocked && this.doppelTargetDoor === 'front') {
          this.frontDoorLocked = false;
          this.frontDoorOpen = true;
          this.world.setDoorLockState('front', false, this.customTex);
          this.sound.playDoorLock();
          this.triggerBadEnding('door');
          return;
        }
        this.frontDoorLocked = !this.frontDoorLocked;
        if (this.frontDoorLocked) {
          this.frontDoorOpen = false;
          this.nudgeOutOfDoorway('z', 6.0, -1.02, 1.02);
          // Soft-lock fix: never strand the player OUTSIDE after locking — force to interior side!
          if (this.playerPos.z > 5.9) this.playerPos.z = 5.42;
        }
        this.world.setDoorLockState('front', this.frontDoorLocked, this.customTex);
        this.sound.playDoorLock([0, 1.2, 6.0]);
        this.updateHUDStatus();
        this.updateObjective();
      }
    });

    // 13a. Back Steel Delivery Door Panel — Manual [E] Open / Close ONLY!
    this.interactables.push({
      id: 'back-door-panel',
      object: this.world.backDoorPivot,
      maxDistance: 3.2,
      getLabel: () =>
        this.backDoorLocked
          ? 'Orqa eshik (Qulfli)'
          : this.backDoorOpen
          ? 'Orqa eshikni yopish'
          : 'Orqa eshikni ochish',
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        if (this.backDoorLocked) {
          this.sound.playDoorLock([2.6, 1.2, -13.5]);
          this.showToast('Orqa eshik qulflangan!', 1.5);
          return;
        }
        this.backDoorOpen = !this.backDoorOpen;
        if (!this.backDoorOpen) this.nudgeOutOfDoorway('z', -13.5, 1.7, 3.55);
        this.sound.playSwitchClick(true);
      }
    });

    // 13b. Back Steel Delivery Door Lock Switch (interior steel bolt — only accessible from inside stockroom!)
    this.interactables.push({
      id: 'back-door-lock',
      object: this.world.backDoorLockGroup,
      maxDistance: 3.0,
      getLabel: () => (this.backDoorLocked ? 'Orqa eshik qulfini ochish' : 'Orqa eshikni qulflash'),
      canInteract: () => this.phase !== 'MENU' && this.playerPos.z > -13.52,
      onInteract: () => {
        if (this.phase === 'PHASE_5_FINALE' && this.backDoorLocked && this.doppelTargetDoor === 'back') {
          this.backDoorLocked = false;
          this.backDoorOpen = true;
          this.world.setDoorLockState('back', false, this.customTex);
          this.sound.playDoorLock();
          this.triggerBadEnding('door');
          return;
        }
        this.backDoorLocked = !this.backDoorLocked;
        if (this.backDoorLocked) {
          this.backDoorOpen = false;
          this.nudgeOutOfDoorway('z', -13.5, 1.7, 3.55);
          // Soft-lock fix: never strand the player OUTSIDE after locking — force to interior side!
          if (this.playerPos.z < -13.05) this.playerPos.z = -12.85;
        }
        this.world.setDoorLockState('back', this.backDoorLocked, this.customTex);
        this.sound.playDoorLock([2.6, 1.2, -13.5]);
        this.updateHUDStatus();
        this.updateObjective();
      }
    });

    // 14. Interior Stockroom & Staff Room Doors — Manual [E] Open / Close ONLY!
    this.interactables.push({
      id: 'stock-door-panel',
      object: this.world.stockDoorPivot,
      maxDistance: 3.1,
      getLabel: () => (this.stockDoorOpen ? 'Ombor eshigini yopish' : 'Ombor eshigini ochish'),
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.stockDoorOpen = !this.stockDoorOpen;
        if (!this.stockDoorOpen) this.nudgeOutOfDoorway('z', -6.0, 2.48, 4.32);
        this.sound.playSwitchClick(false);
      }
    });

    this.interactables.push({
      id: 'staff-door-panel',
      object: this.world.staffDoorPivot,
      maxDistance: 3.1,
      getLabel: () => (this.staffDoorOpen ? 'Xodimlar eshigini yopish' : 'Xodimlar eshigini ochish'),
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.staffDoorOpen = !this.staffDoorOpen;
        if (!this.staffDoorOpen) this.nudgeOutOfDoorway('z', -6.0, -5.32, -3.68);
        this.sound.playSwitchClick(false);
      }
    });

    // 15. v3.0 Expanded World: Manager's Office Door, Walk-In Freezer Door & New Interactive Props!
    this.interactables.push({
      id: 'office-door-panel',
      object: this.world.officeDoorPivot,
      maxDistance: 3.1,
      getLabel: () => (this.officeDoorOpen ? 'Direktor xonasi eshigini yopish' : 'Direktor xonasini ochish'),
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.officeDoorOpen = !this.officeDoorOpen;
        if (!this.officeDoorOpen) this.nudgeOutOfDoorway('x', -8.13, -10.02, -8.38);
        this.sound.playSwitchClick(false);
      }
    });

    this.interactables.push({
      id: 'freezer-door-panel',
      object: this.world.freezerDoorPivot,
      maxDistance: 3.1,
      getLabel: () => (this.freezerDoorOpen ? 'Muzlatkich eshigini yopish' : 'Muzlatkich xonasini ochish'),
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.freezerDoorOpen = !this.freezerDoorOpen;
        if (!this.freezerDoorOpen) this.nudgeOutOfDoorway('x', 8.13, -11.22, -9.38);
        this.sound.playFridgeCreak();
      }
    });

    this.interactables.push({
      id: 'office-pc',
      object: this.world.officePcGroup,
      maxDistance: 3.0,
      getLabel: () => 'Direktor kompyuterini tekshirish',
      canInteract: () => this.powerAlive && this.phase !== 'MENU',
      onInteract: () => {
        this.sound.playPcBeep();
        const clues = (this.clue1Found ? 1 : 0) + (this.clue2Found ? 1 : 0);
        const genTxt = this.generatorPrimed ? 'TAYYOR' : "O'CHIQ";
        const frzTxt = this.freezerTurbo ? '-24°C' : '-18°C';
        this.showToast(
          `TOSHKENT-24 OS: Xaridorlar: ${this.customersServed} • Xatolar: ${this.cashierMistakes} • Dalil: ${clues}/2 • Generator: ${genTxt} • Muzlatkich: ${frzTxt} • CCTV: 5/5`,
          5.0
        );
      }
    });

    this.interactables.push({
      id: 'office-safe',
      object: this.world.officeSafeGroup,
      maxDistance: 3.0,
      getLabel: () => (this.officeSafeOpen ? 'Seyf ochiq (Direktor eslatmasi)' : 'Direktor seyfini ochish'),
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.officeSafeOpen = !this.officeSafeOpen;
        this.world.setOfficeSafeOpen(this.officeSafeOpen);
        this.sound.playSafeClick();
        if (this.officeSafeOpen) {
          this.unlockAchievement('boss_secret');
          this.showToast("Direktor xati: «Soat 02:30 dan keyin tor ko'chaga va 5-kameraga qara! Generator elektr uzilishida yordam beradi.»", 5.0);
        }
      }
    });

    // 15c. Director's Employment Contract №24/7 on office desk (500 000 so'm profit -> 150 000 bonus!)
    this.interactables.push({
      id: 'director-contract',
      object: this.world.directorContractMesh,
      maxDistance: 3.0,
      getLabel: () => "Direktor shartnomasini o'qish №24/7",
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.sound.playCashBill();
        const progress = `${this.totalProfit.toLocaleString('ru-RU')} / 500 000`;
        this.showDialogue(
          'MEHNAT SHARTNOMASI №24/7',
          this.contractBonusPaid
            ? `«500 000 so'm foyda — 150 000 so'm mukofot.» — Shartnoma BAJARILDI ✓ Mukofot to'langan! (Jami foyda: ${this.totalProfit.toLocaleString('ru-RU')} so'm)`
            : `«Tungi smena xodimi do'konga jami 500 000 so'm foyda keltirganda, direktor unga 150 000 so'm mukofot to'laydi.» — Hozirgi foyda: ${progress} so'm`,
          7.0
        );
        if (!this.contractBonusPaid) {
          this.showToast(`Shartnoma: ${progress} so'm foyda to'plandi`, 3.4);
        }
        this.updateClueUI();
      }
    });

    this.interactables.push({
      id: 'freezer-valve',
      object: this.world.freezerValveGroup,
      maxDistance: 3.0,
      getLabel: () => (this.freezerTurbo ? 'Muzlatkich: -24°C (Normalga qaytarish)' : 'Muzlatkich haroratini pasaytirish (-24°C)'),
      canInteract: () => this.powerAlive && this.phase !== 'MENU',
      onInteract: () => {
        this.freezerTurbo = !this.freezerTurbo;
        this.world.setFreezerTurbo(this.freezerTurbo);
        this.sound.playSwitchClick(true);
        if (this.freezerTurbo && this.anomalyFridgeOpen) {
          this.anomalyFridgeOpen = false;
          this.world.setAnomalyFridgeOpen(false);
          this.showToast('Muzlatkich -24°C rejimga o‘tdi — bosim tiklanib zaldagi muzlatkich eshigi yopildi ✓', 3.4);
        } else {
          this.showToast(
            this.freezerTurbo
              ? 'Muzlatkich -24°C sovuq rejimda (bosim barqarorlashtirildi)'
              : 'Muzlatkich -18°C normal rejimda',
            2.6
          );
        }
      }
    });

    this.interactables.push({
      id: 'outdoor-payphone',
      object: this.world.payphoneGroup,
      maxDistance: 3.2,
      // Finale: stepping OUTSIDE starts the 2.5s siege death timer — the payphone must NOT lure the player out!
      getLabel: () => (this.phase === 'PHASE_5_FINALE' ? 'TASHQARIGA CHIQISH XAVFLI!' : 'Taksofon go‘shagini ko‘tarish'),
      canInteract: () => this.phase !== 'MENU' && this.phase !== 'PHASE_5_FINALE',
      onInteract: () => {
        if (this.phase === 'PHASE_5_FINALE' && this.clue1Found && this.clue2Found && !this.policeCalled) {
          this.triggerSecretPoliceEnding();
          return;
        }
        this.sound.playPayphoneTone();
        this.showToast("Taksofon: 'Guuuud...' — tarmoq band, faqat 02 ishlaydi.", 3.2);
      }
    });

    this.interactables.push({
      id: 'outdoor-coffee',
      object: this.world.coffeeMachineGroup,
      maxDistance: 3.2,
      getLabel: () =>
        this.coffeeCooldown > 0 ? `Kofe (kutish: ${Math.ceil(this.coffeeCooldown)}s)` : 'Issiq kofe olish (tezlik +25%)',
      canInteract: () => this.phase !== 'MENU' && this.coffeeCooldown <= 0,
      onInteract: () => {
        this.coffeeBoostTimer = 25;
        this.coffeeCooldown = 60;
        this.sound.playCoffeePour();
        this.showToast('Issiq kofe ichdingiz! 25 soniya tezroq yurasiz.', 3.0);
      }
    });

    this.interactables.push({
      id: 'shop-pay-terminal',
      object: this.world.payTerminalGroup,
      maxDistance: 3.0,
      getLabel: () => "To'lov terminalini tekshirish",
      canInteract: () => this.powerAlive && this.phase !== 'MENU',
      onInteract: () => {
        this.sound.playPcBeep();
        this.showToast("2004 TO'LOV TERMINALI: Aloqa yo'q — texnik tanaffus (00:00–06:00)", 3.0);
      }
    });

    this.interactables.push({
      id: 'alley-generator',
      object: this.world.generatorGroup,
      maxDistance: 3.4,
      getLabel: () => (this.generatorPrimed ? 'Zaxira generator 220V (Tayyor ✓)' : 'Zaxira generatorni ishga tayyorlash'),
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        const wasPrimed = this.generatorPrimed;
        this.generatorPrimed = true;
        this.world.setGeneratorActive(true);
        this.sound.playGeneratorRev();
        this.unlockAchievement('night_explorer');
        if (this.phase === 'PHASE_4_BLACKOUT' && !wasPrimed && !this.blackoutPowerRestored) {
          const trippedIdx = this.breakersFixed.findIndex((ok) => !ok);
          if (trippedIdx >= 0) {
            this.flipBreaker(trippedIdx);
            this.showToast('⚡ Zaxira generator 1 ta rubilnikni avtomatik tikladi!', 3.8);
            return;
          }
        }
        this.showToast('Zaxira 220V generator tayyorlandi — elektr uzilishida 1 ta rubilnikni himoya qiladi ✓', 3.8);
      }
    });

    this.interactables.push({
      id: 'alley-gate',
      object: this.world.alleyGateGroup,
      maxDistance: 3.2,
      getLabel: () => 'Orqa maydon darvozasi (Qulfli)',
      canInteract: () => this.phase !== 'MENU',
      onInteract: () => {
        this.sound.playDoorLock([-16.9, 1.2, -12.6]);
        this.showToast('Darvoza qulflangan — yuk maydoniga ombor orqa eshigidan chiqing.', 2.8);
      }
    });
  }

  private stowCleaningTool(): void {
    if (this.tools.heldItem === 'mop') {
      this.tools.setHeldItem('none');
      this.world.mopStandProp.visible = true;
    } else if (this.tools.heldItem === 'squeegee') {
      this.tools.setHeldItem('none');
      this.world.squeegeeStandProp.visible = true;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.applySettings();
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.phase === 'MENU' || this.phase === 'ENDING_GOOD' || this.phase === 'ENDING_BAD' || this.phase === 'ENDING_SECRET') {
        return;
      }

      if (e.code === 'Tab' || e.code === 'Escape') {
        e.preventDefault();
        if (this.changeDrawerOpen) {
          // Esc = cancel transaction (drawer re-opens at the cash register [E]) — never pause on top of it!
          this.closeChangeDrawer();
        } else if (this.phoneChoiceOpen) {
          // Story choice is mandatory — Esc does NOT skip the phone choice!
        } else if (this.settingsOpen) this.setSettingsModalOpen(false);
        else if (this.controlsOpen) this.setControlsModalOpen(false);
        else if (this.cctvOpen) this.closeCCTV();
        else if (this.journalOpen) this.toggleJournal(false);
        else this.togglePause();
        return;
      }

      if (e.code === 'KeyJ' && !this.paused && !this.cctvOpen && !this.changeDrawerOpen && !this.phoneChoiceOpen) {
        this.toggleJournal();
        return;
      }

      if (this.paused || this.journalOpen) return;

      if (this.cctvOpen) {
        if (e.code === 'Digit1') this.selectCCTV(0);
        else if (e.code === 'Digit2') this.selectCCTV(1);
        else if (e.code === 'Digit3') this.selectCCTV(2);
        else if (e.code === 'Digit4') this.selectCCTV(3);
        else if (e.code === 'Digit5') this.selectCCTV(4);
        else if (e.code === 'KeyE') this.closeCCTV();
        return;
      }

      // Interactive 2-Choice Phone Call keyboard shortcuts [1] / [2]
      if (this.phoneChoiceOpen) {
        if (e.code === 'Digit1') this.resolvePhoneChoice(1);
        else if (e.code === 'Digit2') this.resolvePhoneChoice(2);
        return;
      }

      // Reject suspicious anomaly customer directly with [R]!
      if (e.code === 'KeyR' && this.currentRegisterShopper?.profile.isAnomaly) {
        this.rejectAnomalyCustomer();
        return;
      }

      if (this.changeDrawerOpen) {
        if (e.code === 'KeyU') this.toggleUvLight();
        else if (e.code === 'Digit1') this.addChangeBill(500);
        else if (e.code === 'Digit2') this.addChangeBill(1000);
        else if (e.code === 'Digit3') this.addChangeBill(5000);
        else if (e.code === 'Enter' || e.code === 'Space') this.submitChange();
        return;
      }

      // [F] flashlight, [Q] stow cleaning tool, [E] interact / open-close doors!
      if (e.code === 'KeyF') {
        this.tools.setFlashlightEnabled(!this.tools.flashlightOn);
        this.sound.playSwitchClick(false);
        this.updateHUDStatus();
        this.updateObjective();
      } else if (e.code === 'KeyQ' && (this.tools.heldItem === 'mop' || this.tools.heldItem === 'squeegee')) {
        this.stowCleaningTool();
        this.sound.playItemDrop();
        this.updateHUDStatus();
        this.updateObjective();
      } else if (e.code === 'KeyE') {
        if (this.currentTarget && this.currentTarget.canInteract()) {
          this.currentTarget.onInteract();
        }
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.isPlayingActive()) {
        this.sound.init();
        this.lmbHeld = true;
        if (!this.pointerLocked && !this.changeDrawerOpen) {
          this.lockPointer();
        }
      }
    });
    window.addEventListener('mouseup', () => (this.lmbHeld = false));
    window.addEventListener('mousemove', (e) => {
      if (!this.isPlayingActive() || this.changeDrawerOpen) return;
      if (!this.pointerLocked && !this.lmbHeld) return;
      const sens = 0.0022 * this.settings.sensitivity;
      // Clamp Chrome Windows pointer-lock movement spikes so camera never jerks!
      const dx = THREE.MathUtils.clamp(e.movementX, -90, 90);
      const dy = THREE.MathUtils.clamp(e.movementY, -90, 90);
      this.yaw -= dx * sens;
      const ySign = this.settings.invertY ? 1 : -1;
      this.pitch = THREE.MathUtils.clamp(this.pitch + ySign * dy * sens, -1.35, 1.35);
    });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      // Chrome consumes Esc to exit pointer lock — treat that as Pause so the game never keeps running unlocked!
      if (
        document.pointerLockElement === null &&
        this.isPlayingActive() &&
        !this.paused &&
        !this.settingsOpen &&
        !this.controlsOpen &&
        !this.cctvOpen &&
        !this.journalOpen &&
        !this.phoneChoiceOpen &&
        !this.changeDrawerOpen
      ) {
        this.togglePause(true);
      }
    });

    // Stuck keys & droning audio fix: clear input + auto-pause on window blur / hidden tab!
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.lmbHeld = false;
      if (this.isPlayingActive() && !this.paused) this.togglePause(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.keys.clear();
        this.lmbHeld = false;
        if (this.isPlayingActive() && !this.paused) this.togglePause(true);
        this.sound.suspendAudio();
      } else {
        this.sound.resumeAudio();
      }
    });

    // Menu, Settings, Controls, Pause, Journal, CCTV, Change Drawer Buttons
    document.querySelectorAll('.gm-menu-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => this.sound.playMenuHover());
    });
    document.getElementById('btn-menu-fullscreen')?.addEventListener('click', () => {
      this.sound.init();
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
      else void document.exitFullscreen?.();
      this.sound.playSwitchClick(false);
    });

    document.getElementById('btn-continue')?.addEventListener('click', () => {
      this.sound.init();
      this.resumeFromCheckpoint();
    });
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.sound.init();
      this.clearCheckpoint();
      this.startNewShift();
    });
    document.getElementById('btn-open-settings')?.addEventListener('click', () => {
      this.sound.init();
      this.setSettingsModalOpen(true);
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => this.setSettingsModalOpen(true));
    document.getElementById('btn-close-settings')?.addEventListener('click', () => this.setSettingsModalOpen(false));
    document.getElementById('btn-settings-x')?.addEventListener('click', () => this.setSettingsModalOpen(false));

    document.getElementById('btn-open-controls')?.addEventListener('click', () => {
      this.sound.init();
      this.setControlsModalOpen(true);
    });
    document.getElementById('btn-pause-controls')?.addEventListener('click', () => this.setControlsModalOpen(true));
    document.getElementById('btn-close-controls')?.addEventListener('click', () => this.setControlsModalOpen(false));
    document.getElementById('btn-controls-x')?.addEventListener('click', () => this.setControlsModalOpen(false));

    document.getElementById('btn-resume')?.addEventListener('click', () => this.togglePause(false));
    document.getElementById('btn-restart-pause')?.addEventListener('click', () => {
      this.paused = false;
      this.hud.pauseMenu.hidden = true;
      this.clearCheckpoint();
      this.startNewShift();
    });
    document.getElementById('btn-to-menu-pause')?.addEventListener('click', () => this.returnToMenu());
    document.getElementById('btn-retry-checkpoint')?.addEventListener('click', () => this.resumeFromCheckpoint());
    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      this.clearCheckpoint();
      this.startNewShift();
    });
    document.getElementById('btn-ending-menu')?.addEventListener('click', () => this.returnToMenu());
    document.getElementById('btn-close-journal')?.addEventListener('click', () => this.toggleJournal(false));

    this.hud.cctvButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.selectCCTV(Number(btn.dataset.cam) as CctvCameraId));
    });
    document.getElementById('btn-close-cctv')?.addEventListener('click', () => this.closeCCTV());

    document.querySelectorAll<HTMLButtonElement>('.bill-btn').forEach((b) => {
      b.addEventListener('click', () => this.addChangeBill(Number(b.dataset.val)));
    });
    document.getElementById('btn-change-clear')?.addEventListener('click', () => {
      this.changeGiven = 0;
      this.updateChangeDrawerUI();
    });
    document.getElementById('btn-change-submit')?.addEventListener('click', () => this.submitChange());
    document.getElementById('btn-reject-customer')?.addEventListener('click', () => this.rejectAnomalyCustomer());
    this.hud.btnUvToggle?.addEventListener('click', () => this.toggleUvLight());
    this.hud.btnRejectFake?.addEventListener('click', () => this.rejectCounterfeitBill());
    document.getElementById('btn-phone-choice-1')?.addEventListener('click', () => this.resolvePhoneChoice(1));
    document.getElementById('btn-phone-choice-2')?.addEventListener('click', () => this.resolvePhoneChoice(2));

    // Settings Modal Tabs
    document.querySelectorAll<HTMLButtonElement>('.gm-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        document.querySelectorAll('.gm-tab').forEach((t) => t.classList.toggle('active', t === tab));
        ['graphics', 'audio', 'controls'].forEach((name) => {
          const pane = document.getElementById(`tab-${name}`);
          if (pane) pane.hidden = name !== target;
        });
        this.sound.playMenuHover();
      });
    });

    // Graphics Quality Segmented Control
    document.querySelectorAll<HTMLButtonElement>('#seg-quality .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.graphicsQuality = (btn.dataset.q as GraphicsQuality) ?? 'high';
        this.syncSettingsUI();
        this.applySettings();
        this.saveSettings();
        this.sound.playMenuHover();
      });
    });

    // Pro Sliders (applySettings recreates render targets — debounce it off the per-tick input path!)
    const bindProSlider = (id: string, onChange: (v: number) => void) => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (!el) return;
      el.addEventListener('input', () => {
        onChange(Number(el.value));
        this.syncSettingsUI();
        this.scheduleSettingsApply();
      });
      // Releasing the slider always lands the final value immediately (no debounce)!
      el.addEventListener('change', () => {
        if (this.settingsApplyTimer !== undefined) {
          window.clearTimeout(this.settingsApplyTimer);
          this.settingsApplyTimer = undefined;
        }
        onChange(Number(el.value));
        this.syncSettingsUI();
        this.applySettings();
        this.saveSettings();
      });
    };
    bindProSlider('set-brightness', (v) => (this.settings.brightness = v / 100));
    bindProSlider('set-vhs', (v) => (this.settings.vhsIntensity = v / 100));
    bindProSlider('set-fov', (v) => (this.settings.fov = v));
    bindProSlider('set-volume', (v) => (this.settings.volume = v / 100));
    bindProSlider('set-ambience', (v) => (this.settings.ambienceVolume = v / 100));
    bindProSlider('set-sfx', (v) => (this.settings.sfxVolume = v / 100));
    bindProSlider('set-sens', (v) => (this.settings.sensitivity = v / 100));

    // Toggle Buttons
    document.getElementById('btn-invert-y')?.addEventListener('click', () => {
      this.settings.invertY = !this.settings.invertY;
      this.syncSettingsUI();
      this.saveSettings();
      this.sound.playMenuHover();
    });
    document.getElementById('btn-head-bob')?.addEventListener('click', () => {
      this.settings.headBob = !this.settings.headBob;
      this.syncSettingsUI();
      this.saveSettings();
      this.sound.playMenuHover();
    });
    document.getElementById('btn-fullscreen')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
      this.sound.playMenuHover();
    });
    document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
      this.settings = {
        volume: 0.75,
        ambienceVolume: 0.85,
        sfxVolume: 0.9,
        sensitivity: 1.0,
        invertY: false,
        headBob: true,
        vhsIntensity: 0.25,
        brightness: 1.08,
        fov: 68,
        graphicsQuality: 'high'
      };
      this.syncSettingsUI();
      this.applySettings();
      this.saveSettings();
      this.sound.playSwitchClick(false);
    });
  }

  private loadSavedSettings(): void {
    try {
      const raw = localStorage.getItem('tungi_smena_v2_settings_v5');
      if (raw) {
        this.settings = { ...this.settings, ...JSON.parse(raw) };
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('tungi_smena_v2_settings_v5', JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  private syncSettingsUI(): void {
    const setVal = (id: string, v: number, labelId: string, text: string) => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) el.value = String(Math.round(v));
      const sp = document.getElementById(labelId);
      if (sp) sp.textContent = text;
    };
    setVal('set-brightness', this.settings.brightness * 100, 'val-brightness', `${Math.round(this.settings.brightness * 100)}%`);
    setVal('set-vhs', this.settings.vhsIntensity * 100, 'val-vhs', `${Math.round(this.settings.vhsIntensity * 100)}%`);
    setVal('set-fov', this.settings.fov, 'val-fov', `${Math.round(this.settings.fov)}°`);
    setVal('set-volume', this.settings.volume * 100, 'val-volume', `${Math.round(this.settings.volume * 100)}%`);
    setVal('set-ambience', this.settings.ambienceVolume * 100, 'val-ambience', `${Math.round(this.settings.ambienceVolume * 100)}%`);
    setVal('set-sfx', this.settings.sfxVolume * 100, 'val-sfx', `${Math.round(this.settings.sfxVolume * 100)}%`);
    setVal('set-sens', this.settings.sensitivity * 100, 'val-sens', `${this.settings.sensitivity.toFixed(1)}x`);

    document.querySelectorAll<HTMLButtonElement>('#seg-quality .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.q === this.settings.graphicsQuality);
    });
    const inv = document.getElementById('btn-invert-y');
    if (inv) {
      inv.textContent = this.settings.invertY ? 'YONIQ' : "O'CHIQ";
      inv.classList.toggle('active', this.settings.invertY);
    }
    const bob = document.getElementById('btn-head-bob');
    if (bob) {
      bob.textContent = this.settings.headBob ? 'YONIQ' : "O'CHIQ";
      bob.classList.toggle('active', this.settings.headBob);
    }
  }

  private setSettingsModalOpen(open: boolean): void {
    this.settingsOpen = open;
    this.hud.settingsModal.hidden = !open;
    if (open) {
      this.syncSettingsUI();
      this.hud.controlsModal.hidden = true;
      this.controlsOpen = false;
    }
  }

  private setControlsModalOpen(open: boolean): void {
    this.controlsOpen = open;
    this.hud.controlsModal.hidden = !open;
    if (open) {
      this.hud.settingsModal.hidden = true;
      this.settingsOpen = false;
    }
  }

  // Shared trailing 150 ms debounce for slider-driven applySettings + saveSettings calls!
  private scheduleSettingsApply(): void {
    if (this.settingsApplyTimer !== undefined) window.clearTimeout(this.settingsApplyTimer);
    this.settingsApplyTimer = window.setTimeout(() => {
      this.settingsApplyTimer = undefined;
      this.applySettings();
      this.saveSettings();
    }, 150);
  }

  private applySettings(): void {
    this.sound.setVolume(this.settings.volume, this.settings.ambienceVolume, this.settings.sfxVolume);
    this.postProcess.setIntensity(this.settings.vhsIntensity);
    this.renderer.toneMappingExposure = this.settings.brightness;
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();

    const isHigh = this.settings.graphicsQuality === 'high' && !this.isSoftwareGPU;
    const targetPr = this.isSoftwareGPU
      ? 0.72
      : this.settings.graphicsQuality === 'low'
      ? 0.78
      : this.settings.graphicsQuality === 'medium'
      ? Math.min(window.devicePixelRatio, 1.0)
      : Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(targetPr);
    const fxMaxW = this.settings.graphicsQuality === 'low' ? 960 : this.settings.graphicsQuality === 'medium' ? 1280 : 1920;
    const fxScale = Math.min(1.0, fxMaxW / Math.max(1, window.innerWidth));
    this.postProcess.resize(
      Math.max(320, Math.floor(window.innerWidth * fxScale)),
      Math.max(180, Math.floor(window.innerHeight * fxScale))
    );
    // Real dynamic flashlight & dawn shadows on HIGH quality; disabled on LOW/MEDIUM for max FPS!
    this.renderer.shadowMap.enabled = isHigh;
    if (this.tools) this.tools.setFlashlightShadows(isHigh);
    if (this.world) this.world.setShadowQuality(isHigh);
    if (isHigh) this.renderer.shadowMap.needsUpdate = true;
  }

  private static readonly CHECKPOINT_KEY = 'tungi_smena_v3_checkpoint';

  private loadCheckpoint(): ShiftCheckpoint | null {
    let parsed: ShiftCheckpoint | null = null;
    try {
      const raw = localStorage.getItem(GameController.CHECKPOINT_KEY);
      if (!raw) return null;
      parsed = JSON.parse(raw) as ShiftCheckpoint;
    } catch (err) {
      // Corrupt JSON entry -> purge it; a storage ACCESS failure must not trigger a purge loop!
      if (err instanceof SyntaxError) this.clearCheckpoint();
      return null;
    }
    // Strictly versioned & fully validated: a stale/corrupt entry can never soft-lock a fresh shift!
    const validPhase =
      parsed?.phase === 'PHASE_2_DELIVERY' ||
      parsed?.phase === 'PHASE_3_ANOMALIES' ||
      parsed?.phase === 'PHASE_4_BLACKOUT' ||
      parsed?.phase === 'PHASE_5_FINALE';
    if (
      !parsed ||
      parsed.v !== 1 ||
      !validPhase ||
      typeof parsed.clue1Found !== 'boolean' ||
      typeof parsed.clue2Found !== 'boolean' ||
      typeof parsed.generatorPrimed !== 'boolean' ||
      typeof parsed.aloneAdmitted !== 'boolean' ||
      !Number.isFinite(parsed.cashierMistakes) ||
      !Number.isFinite(parsed.customersServed)
    ) {
      this.clearCheckpoint();
      return null;
    }
    return parsed;
  }

  private saveCheckpoint(phase: ShiftCheckpoint['phase']): void {
    const cp: ShiftCheckpoint = {
      v: 1,
      phase,
      clue1Found: this.clue1Found,
      clue2Found: this.clue2Found,
      cashierMistakes: this.cashierMistakes,
      generatorPrimed: this.generatorPrimed,
      aloneAdmitted: this.aloneAdmitted,
      customersServed: this.customersServed
    };
    try {
      localStorage.setItem(GameController.CHECKPOINT_KEY, JSON.stringify(cp));
    } catch {
      // ignore storage errors
    }
    this.refreshCheckpointUI();
  }

  // Clue pickups persist mid-phase: re-save the current checkpoint so [DAVOM ETTIRISH] keeps found clues!
  private persistClueProgress(): void {
    if (
      this.phase === 'PHASE_2_DELIVERY' ||
      this.phase === 'PHASE_3_ANOMALIES' ||
      this.phase === 'PHASE_4_BLACKOUT' ||
      this.phase === 'PHASE_5_FINALE'
    ) {
      this.saveCheckpoint(this.phase);
    }
  }

  private clearCheckpoint(): void {
    try {
      localStorage.removeItem(GameController.CHECKPOINT_KEY);
    } catch {
      // ignore
    }
    this.refreshCheckpointUI();
  }

  private refreshCheckpointUI(): void {
    const cp = this.loadCheckpoint();
    const phaseClock: Record<ShiftCheckpoint['phase'], string> = {
      PHASE_2_DELIVERY: '01:00',
      PHASE_3_ANOMALIES: '02:30',
      PHASE_4_BLACKOUT: '04:00',
      PHASE_5_FINALE: '05:00'
    };
    if (this.hud.btnContinue) {
      this.hud.btnContinue.hidden = !cp;
      if (cp && this.hud.btnContinueTxt) {
        this.hud.btnContinueTxt.textContent = `DAVOM ETTIRISH (${phaseClock[cp.phase]})`;
      }
    }
  }

  public resumeFromCheckpoint(): void {
    const cp = this.loadCheckpoint();
    if (!cp) {
      this.startNewShift();
      return;
    }
    this.startNewShift();
    this.clue1Found = cp.clue1Found;
    this.clue2Found = cp.clue2Found;
    this.cashierMistakes = cp.cashierMistakes;
    this.generatorPrimed = cp.generatorPrimed;
    this.aloneAdmitted = cp.aloneAdmitted;
    this.world.setGeneratorActive(this.generatorPrimed);

    // Pre-complete Phase 1 prep cleanly for any checkpoint >= Phase 2
    this.shopLightsOn = true;
    this.world.setPowerState(true, true, 1);
    this.sound.setEnvironmentState({ lightsOn: true });
    this.floorCleanedCount = 2;
    this.windowsCleanedCount = 2;
    this.wave1Spawned = true;
    this.world.cleanFloorSurfaces.forEach((s) => s.forceClean());
    this.world.cleanWindowSurfaces.forEach((s) => s.forceClean());
    this.customersServed = Math.max(2, cp.customersServed);

    if (cp.phase === 'PHASE_2_DELIVERY') {
      this.customersServed = 2;
      this.enterPhase2Delivery();
    } else if (cp.phase === 'PHASE_3_ANOMALIES') {
      this.cratesRestocked = 4;
      this.trashThrown = true;
      this.wave2Spawned = true;
      this.customersServed = 5;
      this.world.restockBays.forEach((b) => {
        b.filled = true;
        b.marker.visible = false;
        b.stockedGroup.visible = true;
      });
      this.enterPhase3Anomalies();
    } else if (cp.phase === 'PHASE_4_BLACKOUT') {
      this.cratesRestocked = 4;
      this.trashThrown = true;
      this.wave2Spawned = true;
      this.customersServed = 5;
      this.phoneAnswered = true;
      this.handprintCleaned = true;
      this.anomalyCustomerDone = true;
      this.world.restockBays.forEach((b) => {
        b.filled = true;
        b.marker.visible = false;
        b.stockedGroup.visible = true;
      });
      this.enterPhase4Blackout();
    } else if (cp.phase === 'PHASE_5_FINALE') {
      this.cratesRestocked = 4;
      this.trashThrown = true;
      this.wave2Spawned = true;
      this.customersServed = 5;
      this.phoneAnswered = true;
      this.handprintCleaned = true;
      this.anomalyCustomerDone = true;
      this.blackoutPowerRestored = true;
      this.world.restockBays.forEach((b) => {
        b.filled = true;
        b.marker.visible = false;
        b.stockedGroup.visible = true;
      });
      this.enterPhase5Finale();
    }
    this.updateClueUI();
    this.updateObjective();
  }

  private isPlayingActive(): boolean {
    return (
      !this.paused &&
      !this.settingsOpen &&
      !this.controlsOpen &&
      !this.cctvOpen &&
      !this.journalOpen &&
      !this.phoneChoiceOpen &&
      this.phase !== 'MENU' &&
      this.phase !== 'ENDING_GOOD' &&
      this.phase !== 'ENDING_SECRET' &&
      this.phase !== 'ENDING_BAD' &&
      this.jumpscareTimer <= 0
    );
  }

  public startNewShift(): void {
    this.shiftRunId++;
    this.sound.init();
    this.paused = false;
    this.cctvOpen = false;
    this.journalOpen = false;
    this.phase = 'PHASE_1_PREP';
    this.shiftMinutes = 0;

    // Spawn behind counter looking toward glowing red light switch & wide supermarket!
    this.playerPos.set(-5.3, 1.68, 2.05);
    this.yaw = 0.85;
    this.pitch = -0.05;

    this.shopLightsOn = false;
    this.powerAlive = true;
    this.frontDoorLocked = false;
    this.backDoorLocked = true;
    this.frontDoorOpen = false;
    this.backDoorOpen = false;
    this.stockDoorOpen = false;
    this.staffDoorOpen = false;
    this.officeDoorOpen = false;
    this.freezerDoorOpen = false;
    this.officeSafeOpen = false;
    this.generatorPrimed = false;
    this.freezerTurbo = false;
    this.coffeeBoostTimer = 0;
    this.mopSoapy = false;
    this.badEndingReason = 'door';
    this.outsideSiegeTimer = 0;
    this.lockedDoorToastCooldown = 0;
    this.world.setOfficeSafeOpen(false);
    this.world.setGeneratorActive(false);
    this.world.setFreezerTurbo(false);
    this.world.highlightRestockBay(null);
    this.sound.setRadioMusic(false);
    this.carryingCrate = null;
    this.carryingTrash = false;
    this.trashThrown = false;
    this.cratesRestocked = 0;
    this.floorCleanedCount = 0;
    this.windowsCleanedCount = 0;
    this.wave1Spawned = false;
    this.wave2Spawned = false;
    this.customersServed = 0;

    this.currentRegisterShopper = null;
    this.clearBeltItems();
    this.closeChangeDrawer();
    this.uvLightOn = false;
    this.fakeBillReplaced = false;
    this.cashierMistakes = 0;
    this.somsaOrderState = 'none';
    this.microwaveTimer = 0;
    this.microwaveCreepyOn = false;
    this.radioOn = false;
    this.anomalyFridgeOpen = false;
    this.phoneChoiceOpen = false;
    this.aloneAdmitted = false;
    this.carStalkWasStopped = false;
    this.hud.phoneChoiceBox.hidden = true;
    this.world.setUvLightOn(false);
    this.world.setRadioOn(false);
    this.world.setWantedPosterCreepy(false, this.customTex);
    this.world.setAnomalyFridgeOpen(false);
    this.world.setMicrowaveVisual(false, false, false);
    this.customTex.microwaveDisplay.update('00:00', '#4cff9a');
    this.sound.setMicrowaveHum(false);
    this.customTex.cashDisplay.update(['NAVBAT KUTILMOQDA...'], 0, 'SMENA OCHIQ');

    this.phoneRinging = false;
    this.phoneAnswered = false;
    this.handprintScareTriggered = false;
    this.handprintCleaned = false;
    this.anomalyCustomerDone = false;
    this.mirrorScareDone = false;
    this.breakersFixed = [true, true, true];
    this.blackoutPowerRestored = false;
    this.clue1Found = false;
    this.clue2Found = false;
    this.finaleTimer = 0;
    this.finaleKnockTimer = 0;
    this.doppelTargetDoor = 'front';
    this.policeCalled = false;
    this.policeTimer = 0;
    this.jumpscareTimer = 0;
    this.dawnTimer = 0;
    this.goodEndingStarted = false;
    this.glitchAmount = 0;
    this.staticAmount = 0;
    this.redPulse = 0;
    this.toastTimer = 0;
    this.hud.toastBox.hidden = true;

    // Reset world objects
    this.world.cleanFloorSurfaces.forEach((s) => s.resetDirty(false));
    this.world.cleanWindowSurfaces.forEach((s) => s.resetDirty(false));
    this.world.shelfPoints.forEach((sp) => sp.items.forEach((m) => (m.visible = true)));
    this.world.restockBays.forEach((b) => {
      b.filled = false;
      b.marker.visible = false;
      b.stockedGroup.visible = false;
    });
    this.world.deliveryCrates.forEach((c) => {
      c.collected = false;
      c.group.visible = false;
    });
    this.world.setVanVisible(false);
    this.world.trashBagProp.visible = false;
    this.world.mirrorShadow.visible = false;
    this.world.fuseBreakers.forEach((l, i) => {
      l.rotation.x = -0.35;
      this.world.fuseLedMats[i].color.setHex(0x2de36f);
      this.world.fuseLedMats[i].emissive.setHex(0x2de36f);
    });

    this.ai.resetAll();
    this.world.setDawnBlend(0);
    this.world.updatePoliceLights(0, false);
    this.world.setDoorLockState('front', false, this.customTex);
    this.world.setDoorLockState('back', true, this.customTex);
    this.world.setPowerState(false, true, 1);
    this.world.phoneLedMat.emissiveIntensity = 0;

    this.tools.root.visible = true;
    this.tools.setHeldItem('none');
    this.tools.setFlashlightEnabled(false);
    this.world.mopStandProp.visible = true;
    this.world.squeegeeStandProp.visible = true;

    this.sound.setPhoneRinging(false);
    this.sound.setEnvironmentState({
      rainLevel: 0.72,
      lightsOn: false,
      fridgeOn: true,
      tension: 0.05,
      heartbeatBps: 0,
      radioStatic: 0.12
    });

    this.hud.vhsHud.hidden = false;
    this.hud.mainMenu.hidden = true;
    this.hud.settingsModal.hidden = true;
    this.hud.controlsModal.hidden = true;
    this.settingsOpen = false;
    this.controlsOpen = false;
    this.hud.pauseMenu.hidden = true;
    this.hud.endingScreen.hidden = true;
    this.hud.signalLostOverlay.hidden = true;
    this.hud.cctvOverlay.hidden = true;
    this.hud.journalOverlay.hidden = true;
    this.hud.objectiveBar.hidden = false;
    this.hud.statusPills.hidden = false;
    this.hud.controlsHint.hidden = false;
    this.hud.crosshairWrap.hidden = false;

    this.updateClueUI();
    this.updateHUDClock();
    this.updateHUDStatus();
    this.updateObjective();
    this.hud.dialogueBox.hidden = true;
    this.dialogueTimer = 0;
    this.lockPointer();
  }

  public returnToMenu(): void {
    this.shiftRunId++;
    document.exitPointerLock?.();
    this.phase = 'MENU';
    this.paused = false;
    this.cctvOpen = false;
    this.journalOpen = false;
    this.phoneChoiceOpen = false;
    this.hud.phoneChoiceBox.hidden = true;
    this.microwaveTimer = 0;
    this.microwaveCreepyOn = false;
    this.sound.setMicrowaveHum(false);
    this.sound.setRadioMusic(false);
    this.world.setWantedPosterCreepy(false, this.customTex);
    this.world.setAnomalyFridgeOpen(false);
    this.world.setMicrowaveVisual(false, false, false);
    this.renderMenuAchievements();
    this.refreshCheckpointUI();
    this.ai.resetAll();
    this.tools.root.visible = false;
    this.world.setDawnBlend(0);
    this.world.updatePoliceLights(0, false);
    this.world.setPowerState(true, true, 1);
    this.sound.setPhoneRinging(false);
    this.sound.setEnvironmentState({ rainLevel: 0.55, lightsOn: false, fridgeOn: false, tension: 0, heartbeatBps: 0, radioStatic: 0 });
    this.closeChangeDrawer();

    this.hud.vhsHud.hidden = true;
    this.hud.mainMenu.hidden = false;
    this.hud.settingsModal.hidden = true;
    this.hud.controlsModal.hidden = true;
    this.settingsOpen = false;
    this.controlsOpen = false;
    this.hud.pauseMenu.hidden = true;
    this.redPulse = 0;
    this.glitchAmount = 0;
    this.staticAmount = 0;
    this.hud.endingScreen.hidden = true;
    this.hud.signalLostOverlay.hidden = true;
    this.hud.cctvOverlay.hidden = true;
    this.hud.journalOverlay.hidden = true;
    this.hud.objectiveBar.hidden = true;
    this.hud.statusPills.hidden = true;
    this.hud.controlsHint.hidden = true;
    this.hud.crosshairWrap.hidden = true;
    this.hud.dialogueBox.hidden = true;
    this.hud.gameClock.textContent = '00:00';
    this.hud.shiftPhase.textContent = 'TUNGI SMENA';
  }

  // Safe pointer lock: Chrome rejects/throws when called without a user gesture or too soon after exit!
  private lockPointer(): void {
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => {});
    } catch {
      // ignore
    }
  }

  private togglePause(force?: boolean): void {
    this.paused = force !== undefined ? force : !this.paused;
    this.hud.pauseMenu.hidden = !this.paused;
    if (this.paused) {
      document.exitPointerLock?.();
    } else if (!this.changeDrawerOpen && !this.phoneChoiceOpen && !this.cctvOpen && !this.journalOpen) {
      this.lockPointer();
    }
  }

  private toggleJournal(force?: boolean): void {
    this.journalOpen = force !== undefined ? force : !this.journalOpen;
    this.hud.journalOverlay.hidden = !this.journalOpen;
    if (this.journalOpen) {
      document.exitPointerLock?.();
      this.sound.playCashBill();
    } else {
      this.lockPointer();
    }
  }

  private openCCTV(): void {
    this.cctvOpen = true;
    document.exitPointerLock?.();
    this.hud.cctvOverlay.hidden = false;
    this.hud.vhsHud.hidden = true;
    this.hud.crosshairWrap.hidden = true;
    this.sound.playSwitchClick(false);
    this.selectCCTV(this.cctv.activeCam);
  }

  private closeCCTV(): void {
    this.cctvOpen = false;
    this.hud.cctvOverlay.hidden = true;
    this.hud.vhsHud.hidden = false;
    this.hud.crosshairWrap.hidden = false;
    this.sound.playSwitchClick(false);
    this.lockPointer();
  }

  private selectCCTV(camId: CctvCameraId): void {
    this.cctv.setCamera(camId);
    this.hud.cctvCamName.textContent = CCTV_NAMES[camId];
    this.hud.cctvButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.cam) === camId));
    this.sound.playSwitchClick(false);
    this.updateCCTVAlert();
  }

  private getCctvAlertCams(): CctvCameraId[] {
    // Reusable cached array (zero per-call allocation) — updateDeskIndicator copies ids into a Set, so sharing is safe!
    const alerts = this.cctvAlertCache;
    alerts.length = 0;
    if (this.ai.doppelState === 'front_door' || this.ai.doppelState === 'window_peek' || (this.ai.shadowActive && this.ai.shadowRig.root.position.z > 6)) {
      alerts.push(0);
    }
    if (this.ai.shoppers.some((s) => s.profile.isAnomaly)) {
      alerts.push(1);
    }
    if (this.phase === 'PHASE_4_BLACKOUT' && !this.blackoutPowerRestored) {
      alerts.push(2);
    }
    if (this.ai.doppelState === 'back_door' || this.world.deliveryVanGroup.visible) {
      alerts.push(3);
    }
    if (this.ai.shadowActive && this.ai.shadowRig.root.position.x < -12) {
      alerts.push(4);
    }
    return alerts;
  }

  private updateCCTVAlert(): void {
    let msg = '';
    if (this.cctv.activeCam === 0 && (this.ai.doppelState === 'front_door' || this.ai.doppelState === 'window_peek' || (this.ai.shadowActive && this.ai.shadowRig.root.position.z > 6))) {
      msg = "⚠ XAVF! OLD ESHIK / KO'CHADA SHAXS ANIQLANDI!";
    } else if (this.cctv.activeCam === 1 && this.ai.shoppers.some((s) => s.profile.isAnomaly)) {
      msg = '⚠ ANOMALIYA: 4-QOIDA BUZILGAN MIJOZ ZALDA!';
    } else if (this.cctv.activeCam === 2 && this.phase === 'PHASE_4_BLACKOUT' && !this.blackoutPowerRestored) {
      msg = '⚡ ELEKTR SHCHITDA NOSOZLIK — 3 RUBILNIKNI TIKLANG!';
    } else if (this.cctv.activeCam === 3 && this.ai.doppelState === 'back_door') {
      msg = '⚠ XAVF! ORQA YUK ESHIGIDA QIDIRUVDAGI SHAXS!';
    } else if (this.cctv.activeCam === 3 && this.world.deliveryVanGroup.visible) {
      msg = 'YUK MASHINASI ORQA ESHIKDA KUTMOQDA';
    } else if (this.cctv.activeCam === 4 && this.ai.shadowActive && this.ai.shadowRig.root.position.x < -12) {
      msg = "⚠ HARAKAT! QORONG'I TOR KO'CHADA SOYA KUZATMOQDA!";
    }
    this.hud.cctvAlertBadge.hidden = !msg;
    if (msg) this.hud.cctvAlertBadge.textContent = msg;
  }

  // =========================================================================
  // REAL-TIME HAND CLEANING SYSTEM (MOP ON FLOOR & SQUEEGEE ON WINDOWS!)
  // =========================================================================
  private updateHandCleaning(): boolean {
    const held = this.tools.heldItem;
    const surfaces =
      held === 'mop'
        ? this.world.cleanFloorSurfaces
        : held === 'squeegee'
        ? this.world.cleanWindowSurfaces
        : [];

    if (surfaces.length === 0) {
      this.hud.cleanProgressBox.hidden = true;
      this.hud.crosshair.classList.remove('cleaning');
      return false;
    }

    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    let aimedSurface = null;
    let aimedUV: THREE.Vector2 | null = null;

    for (const surf of surfaces) {
      if (surf.cleaned || !surf.mesh.visible) continue;
      const hits = this.raycaster.intersectObject(surf.mesh, false);
      if (hits.length > 0 && hits[0].distance <= 3.6 && hits[0].uv) {
        aimedSurface = surf;
        aimedUV = hits[0].uv;
        break;
      }
    }

    if (!aimedSurface || !aimedUV) {
      this.hud.cleanProgressBox.hidden = true;
      this.hud.crosshair.classList.remove('cleaning');
      return false;
    }

    // Show crisp cleaning gauge!
    this.hud.cleanProgressBox.hidden = false;
    this.hud.crosshair.classList.add('cleaning');
    this.hud.cleanProgressTitle.textContent = `${aimedSurface.title} — Chap tugmani bosib suring`;
    this.hud.cleanBarFill.style.width = `${aimedSurface.progress}%`;
    this.hud.cleanProgressPct.textContent = `${aimedSurface.progress}%`;

    const activelyWiping = this.lmbHeld || this.keys.has('KeyE');
    if (activelyWiping) {
      const brushRadius = held === 'mop' ? (this.mopSoapy ? 0.26 : 0.19) : 0.17;
      const finished = aimedSurface.wipeAtUV(aimedUV, brushRadius);
      if (held === 'mop') this.sound.playMopSwish();
      else this.sound.playWindowSqueak();

      this.hud.cleanBarFill.style.width = `${aimedSurface.progress}%`;
      this.hud.cleanProgressPct.textContent = `${aimedSurface.progress}%`;

      // ICONIC PHASE 3 WINDOW HANDPRINT SCARE!
      // When wiping past 42% on the steamed right window, reveal Doppelganger staring straight back!
      if (
        this.phase === 'PHASE_3_ANOMALIES' &&
        aimedSurface.hasHandprints &&
        !this.handprintScareTriggered &&
        aimedSurface.progress >= 42
      ) {
        this.handprintScareTriggered = true;
        this.sound.playScareSting();
        this.glitchAmount = 0.82;
        this.showDialogue(
          'SIZ',
          "VOY! Oynaning narigi tomonida kimdir qarab turibdi!! U QIDIRUVDAGI SHAXS!",
          5.0,
          true
        );
        this.scheduleShiftTimeout(() => {
          if (this.phase === 'PHASE_3_ANOMALIES') {
            this.ai.setDoppelState('hidden');
          }
        }, 1700);
      }

      if (finished) {
        if (held === 'mop') this.mopSoapy = false;
        this.onSurfaceCleaned(aimedSurface.kind, aimedSurface.hasHandprints);
      }
      return true;
    }

    return false;
  }

  private onSurfaceCleaned(kind: 'floor' | 'window', wasHandprints: boolean): void {
    this.hud.cleanProgressBox.hidden = true;
    if (wasHandprints && this.phase === 'PHASE_3_ANOMALIES') {
      this.handprintCleaned = true;
      this.shiftMinutes = Math.max(this.shiftMinutes, 195); // 03:15
      this.ai.spawnShopper(PHASE_3_ANOMALY_CUSTOMER);
      this.updateObjective();
      return;
    }

    if (kind === 'floor') {
      this.floorCleanedCount++;
    } else {
      this.windowsCleanedCount++;
    }

    // Once all 2 floor spills & 2 vitrine windows are cleaned -> spawn first wave of AI shoppers!
    if (
      this.phase === 'PHASE_1_PREP' &&
      this.floorCleanedCount >= 2 &&
      this.windowsCleanedCount >= 2 &&
      !this.wave1Spawned
    ) {
      this.wave1Spawned = true;
      this.unlockAchievement('clean_master');
      this.shiftMinutes = Math.max(this.shiftMinutes, 30);
      this.ai.spawnShopper(WAVE_1_CUSTOMERS[0]);
      this.scheduleShiftTimeout(() => {
        if (this.phase === 'PHASE_1_PREP') {
          this.ai.spawnShopper(WAVE_1_CUSTOMERS[1]);
        }
      }, 4500);
    }
    this.updateObjective();
  }

  // =========================================================================
  // CHECKOUT BELT + 2004 O'ZBEK SO'MI CHANGE DRAWER
  // =========================================================================
  private clearBeltItems(): void {
    while (this.world.counterBeltItems.children.length > 0) {
      this.world.counterBeltItems.remove(this.world.counterBeltItems.children[0]);
    }
    this.beltProducts = [];
    this.scannedLines = [];
    this.scannedTotal = 0;
  }

  private setupCheckoutForShopper(shopper: ActiveShopper): void {
    this.currentRegisterShopper = shopper;
    this.clearBeltItems();
    this.fakeBillReplaced = false;
    this.somsaOrderState = shopper.profile.wantsHotSomsa ? 'needed' : 'none';
    this.world.setMicrowaveVisual(false, this.somsaOrderState === 'needed', false);

    shopper.pickedItems.forEach((key, idx) => {
      const def = PRODUCT_CATALOG[key];
      const mesh = makeProductMesh(key, this.customTex);
      mesh.position.set(-0.48 + idx * 0.28, 0.11, (idx % 2) * 0.08 - 0.04);
      this.world.counterBeltItems.add(mesh);
      this.beltProducts.push({ key, name: def.name, price: def.price, mesh });
    });

    this.customTex.cashDisplay.update(
      this.somsaOrderState === 'needed' ? ['+ ISSIQ SOMSA (PECH [E])'] : ['SKANERLASH KUTILMOQDA...'],
      0,
      shopper.profile.name.split(' ')[0].toUpperCase()
    );

    // Show each shopper's authentic Uzbek greeting dialogue!
    this.showDialogue(
      shopper.profile.name,
      shopper.profile.greeting,
      shopper.profile.isAnomaly ? 5.2 : 4.5,
      !!shopper.profile.isAnomaly
    );
    this.updateObjective();
  }

  private scanNextBeltProduct(): void {
    const item = this.beltProducts.shift();
    if (!item || !this.currentRegisterShopper) return;

    this.world.counterBeltItems.remove(item.mesh);
    this.sound.playScannerBeep();
    this.scannerLaserTimer = 0.16;
    this.scannedTotal += item.price;
    this.scannedLines.push(`${item.name.slice(0, 14)} ${item.price}`);
    this.customTex.cashDisplay.update(this.scannedLines, this.scannedTotal, 'BIP! SKANER');

    if (this.beltProducts.length === 0) {
      if (this.somsaOrderState === 'needed' || this.somsaOrderState === 'heating') {
        this.showToast("Xaridor issiq somsa so'radi — mikroto'lqinli pechda qizdiring [E]!", 3.2);
      } else {
        this.openChangeDrawer(this.currentRegisterShopper);
      }
    }
    this.updateObjective();
  }

  private openChangeDrawer(shopper: ActiveShopper): void {
    this.changeDrawerOpen = true;
    this.currentTarget = null;
    this.hud.interactPrompt.hidden = true;
    this.hud.crosshair.classList.remove('active');
    document.exitPointerLock?.();
    this.changeNeeded = Math.max(0, shopper.profile.paidCash - this.scannedTotal);
    this.changeGiven = 0;

    this.hud.changeDrawer.hidden = false;
    this.hud.cdCustomerName.textContent = shopper.profile.name;
    this.hud.cdTotal.textContent = `${this.scannedTotal.toLocaleString('ru-RU')} so'm`;
    this.hud.cdPaid.textContent = `${shopper.profile.paidCash.toLocaleString('ru-RU')} so'm`;
    this.hud.cdChangeNeeded.textContent = `${this.changeNeeded.toLocaleString('ru-RU')} so'm`;
    this.hud.cdAnomalyRow.hidden = !shopper.profile.isAnomaly;
    this.refreshUvBillUI();
    this.updateChangeDrawerUI();
  }

  private closeChangeDrawer(): void {
    this.changeDrawerOpen = false;
    this.hud.changeDrawer.hidden = true;
  }

  private toggleUvLight(): void {
    this.uvLightOn = !this.uvLightOn;
    this.world.setUvLightOn(this.uvLightOn);
    this.sound.playUvClick();
    this.refreshUvBillUI();
  }

  private refreshUvBillUI(): void {
    const shopper = this.currentRegisterShopper;
    const isFake = Boolean(shopper?.profile.counterfeitBill && !this.fakeBillReplaced);
    const paid = shopper?.profile.paidCash ?? 5000;
    this.hud.cdBillDenom.textContent = `${paid.toLocaleString('ru-RU')} SO'M`;
    this.hud.cdBillSer.textContent = isFake ? 'XX 000404' : 'AA 408129';
    this.hud.btnUvToggle.classList.toggle('active', this.uvLightOn);
    this.hud.btnUvToggle.textContent = this.uvLightOn ? 'UV: YONIQ [U]' : 'UV CHIROQ [U]';
    this.hud.cdBillCard.classList.toggle('uv-on', this.uvLightOn);
    this.hud.cdBillCard.classList.toggle('fake', this.uvLightOn && isFake);
    this.hud.cdBillCard.classList.toggle('real', this.uvLightOn && !isFake);
    if (!this.uvLightOn) {
      this.hud.cdUvStatus.textContent = this.fakeBillReplaced
        ? "ALMASHTIRILGAN HAQIQIY KUPYURA ✓"
        : "O‘ZBEKISTON MARKAZIY BANKI • 2004";
      this.hud.btnRejectFake.hidden = true;
    } else if (isFake) {
      this.hud.cdUvStatus.textContent = "⚠ QALBAKI PUL! HIMOYA IPI YO'Q!";
      this.hud.btnRejectFake.hidden = false;
    } else {
      this.hud.cdUvStatus.textContent = "✓ HAQIQIY KUPYURA • HIMOYA IPI BOR";
      this.hud.btnRejectFake.hidden = true;
    }
  }

  private rejectCounterfeitBill(): void {
    if (!this.currentRegisterShopper?.profile.counterfeitBill || this.fakeBillReplaced) return;
    this.fakeBillReplaced = true;
    this.sound.playScannerBeep();
    this.unlockAchievement('uv_detective');
    this.showToast("Qalbaki 5 000 so'm ushlandi! Xaridor haqiqiy pul berdi ✓", 3.4);
    this.refreshUvBillUI();
  }

  private openPhoneChoice(): void {
    this.phoneChoiceOpen = true;
    this.hud.phoneChoiceBox.hidden = false;
    this.hud.interactPrompt.hidden = true;
    document.exitPointerLock?.();
  }

  private resolvePhoneChoice(choice: 1 | 2): void {
    if (!this.phoneChoiceOpen) return;
    this.phoneChoiceOpen = false;
    this.phoneAnswered = true;
    this.aloneAdmitted = choice === 1;
    this.hud.phoneChoiceBox.hidden = true;
    this.lockPointer();
    this.shiftMinutes = Math.max(this.shiftMinutes, 160); // 02:40

    if (choice === 1) {
      this.sound.playWhisper();
      this.showDialogue('TELEFON', "...yaxshi. O'ng oynaga qara...", 3.8, true);
    } else {
      this.sound.playScareSting();
      this.showDialogue('TELEFON', "...yolg'on gapirma. Kameralardan ko'ryapman...", 4.2, true);
    }

    // Trigger Phase 3 signature horror sequence: handprints + peeking Doppelganger + living anomalies!
    this.world.cleanWindowSurfaces[1].resetDirty(true);
    this.ai.setDoppelState('window_peek');
    this.world.setWantedPosterCreepy(true, this.customTex);

    this.scheduleShiftTimeout(() => {
      if (this.phase !== 'PHASE_3_ANOMALIES') return;
      // Living Anomaly Combo: Stalking Car stops outside vitrine + Fridge door opens + Haunted 06:66 Microwave + Radio + CAM-05 Alley Shadow!
      this.world.triggerCarStalkStop(6.5);
      if (!this.freezerTurbo) {
        this.anomalyFridgeOpen = true;
        this.world.setAnomalyFridgeOpen(true);
        this.sound.playFridgeCreak();
      }
      this.microwaveCreepyOn = true;
      this.customTex.microwaveDisplay.update('06:66', '#ff3b30');
      this.world.setMicrowaveVisual(true, false, true);
      this.sound.setMicrowaveHum(true, true);
      this.radioOn = true;
      this.world.setRadioOn(true, true);
      this.sound.setEnvironmentState({ radioStatic: 0.48 });
      this.sound.setRadioMusic(true, true);
      // Fulfill Director's Safe hint: eerie Shadow figure lurking in Dark West Alley right in CAM-05 view!
      this.ai.setShadow(true, new THREE.Vector3(-17.1, 0, -0.8));
      this.glitchAmount = 0.42;
      this.updateCCTVAlert();
    }, 3500);

    this.updateObjective();
  }

  private updateChangeDrawerUI(): void {
    this.hud.cdChangeGiven.textContent = `${this.changeGiven.toLocaleString('ru-RU')} so'm`;
  }

  private addChangeBill(val: number): void {
    this.changeGiven += val;
    this.sound.playCashBill();
    this.updateChangeDrawerUI();
  }

  private submitChange(): void {
    if (!this.currentRegisterShopper) return;
    if (this.changeGiven !== this.changeNeeded) {
      this.cashierMistakes++;
      this.showToast(`Qaytim noto'g'ri! Aniq ${this.changeNeeded.toLocaleString('ru-RU')} so'm bering.`);
      this.sound.playSwitchClick(true);
      return;
    }

    const shopper = this.currentRegisterShopper;
    let fakeMissed = false;
    if (shopper.profile.counterfeitBill && !this.fakeBillReplaced) {
      this.cashierMistakes++;
      fakeMissed = true;
    }
    this.somsaOrderState = 'none';
    this.world.setMicrowaveVisual(false, false, false);
    this.closeChangeDrawer();
    if (fakeMissed) {
      this.sound.playErrorBuzz();
      this.showToast("⚠ DIQQAT! Qalbaki 5 000 so'mni o'tkazib yubordingiz! Keyingi safar [U] UV chiroq bilan tekshiring!", 4.4);
      this.customTex.cashDisplay.update(this.scannedLines, this.scannedTotal, 'QALBAKI PUL!');
    } else {
      this.sound.playCashDrawer();
      this.customTex.cashDisplay.update(this.scannedLines, this.scannedTotal, "TO'LANDI ✓");
    }

    // Rule #4 ENFORCED: serving the Phase 3 Anomaly customer triggers real horror consequence!
    if (shopper.profile.isAnomaly) {
      this.cashierMistakes++;
      this.glitchAmount = 0.92;
      this.redPulse = 0.95;
      this.sound.playScareSting();
      this.showDialogue(shopper.profile.name, shopper.profile.thanks, 2.5, true);
      this.currentRegisterShopper = null;
      this.scheduleShiftTimeout(() => {
        if (this.phase === 'PHASE_3_ANOMALIES') {
          this.triggerBadEnding('anomaly');
        }
      }, 1250);
      return;
    }

    // Show shopper's warm thank-you line!
    this.showDialogue(shopper.profile.name, shopper.profile.thanks, 3.6, false);

    this.customersServed++;
    // Director's Contract №24/7: count REAL revenue only — a missed counterfeit bill brings the shop zero profit!
    if (!fakeMissed) this.addProfit(this.scannedTotal);
    this.currentRegisterShopper = null;
    this.ai.dismissRegisterCustomer();
    this.lockPointer();

    // Phase transitions after finishing customer waves (protected by shiftRunId!)
    if (this.phase === 'PHASE_1_PREP' && this.customersServed >= 2) {
      this.shiftMinutes = 60; // 01:00 -> Phase 2 Night Delivery Van!
      this.scheduleShiftTimeout(() => {
        if (this.phase === 'PHASE_1_PREP') this.enterPhase2Delivery();
      }, 3200);
    } else if (this.phase === 'PHASE_2_DELIVERY' && this.customersServed >= 5) {
      if (this.cashierMistakes === 0) {
        this.unlockAchievement('perfect_cashier');
      }
      this.shiftMinutes = 150; // 02:30 -> Phase 3 Anomalies!
      this.scheduleShiftTimeout(() => {
        if (this.phase === 'PHASE_2_DELIVERY') this.enterPhase3Anomalies();
      }, 3200);
    }
    this.updateObjective();
  }

  private rejectAnomalyCustomer(): void {
    const shopper = this.currentRegisterShopper;
    if (!shopper || !shopper.profile.isAnomaly) return;
    this.closeChangeDrawer();
    this.clearBeltItems();
    this.sound.playWhisper();
    this.glitchAmount = 0.65;
    this.showDialogue(
      shopper.profile.name,
      shopper.profile.rejectLine ?? '...meni tanib qoldingmi?!... hali qaytaman...',
      4.4,
      true
    );
    this.anomalyCustomerDone = true;
    this.currentRegisterShopper = null;
    this.ai.dismissRegisterCustomer();
    this.lockPointer();
    this.scheduleShiftTimeout(() => {
      if (this.phase === 'PHASE_3_ANOMALIES') this.enterPhase4Blackout();
    }, 3600);
    this.updateObjective();
  }

  // =========================================================================
  // PHASE TRANSITIONS (01:00 DELIVERY -> 02:30 ANOMALIES -> 04:00 BLACKOUT -> 05:00 FINALE)
  // =========================================================================
  private enterPhase2Delivery(): void {
    this.phase = 'PHASE_2_DELIVERY';
    this.shiftMinutes = 60; // 01:00
    this.saveCheckpoint('PHASE_2_DELIVERY');
    this.world.setVanVisible(true);
    this.world.restockBays.forEach((b) => (b.marker.visible = true));
    this.world.highlightRestockBay(null);
    this.sound.playVanHorn();
    this.updateObjective();
  }

  private spawnWave2Queue(): void {
    this.wave2Spawned = true;
    WAVE_2_QUEUE_CUSTOMERS.forEach((prof, idx) => {
      this.scheduleShiftTimeout(() => {
        if (this.phase === 'PHASE_2_DELIVERY') {
          this.ai.spawnShopper(prof);
        }
      }, idx * 4200);
    });
  }

  private enterPhase3Anomalies(): void {
    this.phase = 'PHASE_3_ANOMALIES';
    this.shiftMinutes = 150; // 02:30
    this.saveCheckpoint('PHASE_3_ANOMALIES');
    this.phoneRinging = true;
    this.sound.setPhoneRinging(true);
    this.sound.setEnvironmentState({ tension: 0.34, rainLevel: 0.88, radioStatic: 0.35 });
    this.updateObjective();
  }

  private enterPhase4Blackout(): void {
    this.phase = 'PHASE_4_BLACKOUT';
    this.shiftMinutes = 240; // 04:00
    this.saveCheckpoint('PHASE_4_BLACKOUT');
    this.powerAlive = false;
    this.ai.setShadow(false);

    // Shut down ALL electrical appliances cleanly on blackout!
    this.microwaveCreepyOn = false;
    this.microwaveTimer = 0;
    this.sound.setMicrowaveHum(false);
    this.world.setMicrowaveVisual(false, false, false);
    this.customTex.microwaveDisplay.update('00:00', '#18241c');
    this.radioOn = false;
    this.sound.setRadioMusic(false);
    this.world.setRadioOn(false, false);
    this.uvLightOn = false;
    this.world.setUvLightOn(false);

    // If player primed the Dark West Alley 220V Backup Generator -> Breaker #1 stays protected!
    if (this.generatorPrimed) {
      this.breakersFixed = [true, false, false];
      this.showToast('⚡ Zaxira 220V generator 1-rubilnikni saqlab qoldi! Faqat 2 ta rubilnikni yoqing.', 4.5);
    } else {
      this.breakersFixed = [false, false, false];
    }
    this.world.fuseBreakers.forEach((l, i) => {
      const ok = this.breakersFixed[i];
      l.rotation.x = ok ? -0.35 : 0.65;
      this.world.fuseLedMats[i].color.setHex(ok ? 0x2de36f : 0xff2626);
      this.world.fuseLedMats[i].emissive.setHex(ok ? 0x2de36f : 0xff2222);
    });
    this.world.setPowerState(false, false, 0);
    this.sound.playPowerOut();
    this.sound.setEnvironmentState({
      lightsOn: false,
      fridgeOn: false,
      tension: 0.72,
      heartbeatBps: 1.0,
      rainLevel: 0.95,
      radioStatic: 0.0
    });
    this.glitchAmount = 0.9;
    this.updateObjective();
  }

  private flipBreaker(idx: number): void {
    if (this.breakersFixed[idx]) return;
    this.breakersFixed[idx] = true;
    this.world.fuseBreakers[idx].rotation.x = -0.35;
    this.world.fuseLedMats[idx].color.setHex(0x2de36f);
    this.world.fuseLedMats[idx].emissive.setHex(0x2de36f);
    this.sound.playSwitchClick(true);

    const fixedCount = this.breakersFixed.filter(Boolean).length;
    if (fixedCount === 1) {
      this.sound.playDoorKnock(true);
    } else if (fixedCount === 2) {
      this.sound.playDoorChime();
    } else {
      this.powerAlive = true;
      this.blackoutPowerRestored = true;
      this.shopLightsOn = true;
      this.world.setPowerState(true, true, 1);
      this.sound.playPowerRestore();
      this.sound.setEnvironmentState({ lightsOn: true, fridgeOn: true, tension: 0.55, heartbeatBps: 0.95 });
      this.shiftMinutes = 290; // 04:50
    }
    this.updateObjective();
  }

  private enterPhase5Finale(): void {
    this.phase = 'PHASE_5_FINALE';
    this.shiftMinutes = 300; // 05:00
    this.saveCheckpoint('PHASE_5_FINALE');
    this.finaleTimer = 0;
    this.outsideSiegeTimer = 0;
    this.finaleKnockTimer = 3.0;
    this.doppelTargetDoor = 'front';
    this.ai.setDoppelState('front_door');
    this.sound.setEnvironmentState({ tension: 0.9, heartbeatBps: 1.32, rainLevel: 1.0, radioStatic: 0.45 });
    this.sound.playDoorKnock(false);
    this.glitchAmount = 0.6;
    this.updateObjective();
  }

  private triggerBadEnding(reason: 'door' | 'anomaly' | 'outside' = 'door'): void {
    // Never override an already-earned good/secret ending (door unlock during dawn blend or police arrival)!
    if (this.phase === 'ENDING_BAD' || this.jumpscareTimer > 0 || this.goodEndingStarted || this.policeCalled) return;
    this.badEndingReason = reason;
    if (this.cctvOpen) this.closeCCTV();
    if (this.journalOpen) this.toggleJournal(false);
    this.jumpscareTimer = 1.65;
    this.ai.setDoppelState('lunging');
    this.sound.playJumpScare();
    this.sound.setRadioMusic(false);
    this.sound.setMicrowaveHum(false);
    this.sound.setEnvironmentState({ heartbeatBps: 0, tension: 0, radioStatic: 0 });
    this.glitchAmount = 1.0;
    this.redPulse = 1.0;
    document.exitPointerLock?.();

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    forward.y = 0;
    forward.normalize();
    this.ai.doppelRig.root.position.copy(this.playerPos).addScaledVector(forward, 0.72);
    this.ai.doppelRig.root.position.y = 0.05;
    this.ai.doppelRig.root.lookAt(this.playerPos.x, 0.05, this.playerPos.z);
  }

  private showBadEndingScreen(): void {
    this.phase = 'ENDING_BAD';
    this.hud.signalLostOverlay.hidden = false;
    this.hud.objectiveBar.hidden = true;
    this.hud.crosshairWrap.hidden = true;
    this.hud.dialogueBox.hidden = true;
    this.hud.statusPills.hidden = true;
    this.updateHUDClock();

    this.scheduleShiftTimeout(() => {
      if (this.phase !== 'ENDING_BAD') return;
      this.hud.signalLostOverlay.hidden = true;
      this.hud.endingScreen.hidden = false;
      this.hud.btnRetryCheckpoint.hidden = !this.loadCheckpoint();
      this.hud.endingPanel.className = 'menu-panel ending-panel bad';
      this.hud.endingTag.textContent = "QO'RQINCHLI YAKUN • KASETA UZILDI";
      this.hud.endingTitle.textContent = 'ALOQA UZILDI';
      if (this.badEndingReason === 'anomaly') {
        this.hud.endingDesc.textContent =
          "4-qoidani buzdingiz! Bir xil 4 ta konserva olgan shubhali mijozga xizmat ko'rsatdingiz — u kassa ortiga sakrab o'tdi. 5-kamerali VHS yozuvi o'sha zahoti uzildi...";
      } else if (this.badEndingReason === 'outside') {
        this.hud.endingDesc.textContent =
          "Qamal paytida xavfsiz do'kondan tashqariga chiqib ketdingiz! Qorong'i yomg'irli ko'chada Qidiruvdagi shaxs sizni kutib turgan edi. 5-kamerali VHS yozuvi uzildi...";
      } else {
        this.hud.endingDesc.textContent =
          "Eshiklardan biri ochiq qoldi. Qidiruvdagi shaxs minimarketga bostirib kirdi. Ertalabki smena kelganida kassa bo'sh, faqat 5-kamerali VHS yozuvi 05:30 da uzilgan edi...";
      }
      const causeLabel =
        this.badEndingReason === 'anomaly'
          ? "4-qoida buzildi (Anomaliyaga xizmat ko'rsatildi)"
          : this.badEndingReason === 'outside'
          ? 'Qamal paytida tashqariga chiqildi'
          : 'Eshik xavfsizligi buzildi';
      this.hud.endingStats.innerHTML =
        `<div>• Yakun: <b>Qo'rqinchli yakun (${causeLabel})</b></div>` +
        `<div>• Xizmat ko'rsatilgan xaridorlar: <b>${this.customersServed}</b></div>` +
        `<div>• Topilgan yashirin dalillar: <b>${(this.clue1Found ? 1 : 0) + (this.clue2Found ? 1 : 0)} / 2</b></div>` +
        this.contractStatsLine();
    }, 1450);
  }

  private triggerGoodEnding(): void {
    if (this.goodEndingStarted) return;
    this.goodEndingStarted = true;
    if (this.cctvOpen) this.closeCCTV();
    this.shiftMinutes = 360;
    this.ai.setDoppelState('hidden');
    this.sound.playDawnChime();
    this.sound.setEnvironmentState({ tension: 0, heartbeatBps: 0, rainLevel: 0.12, radioStatic: 0 });
    this.glitchAmount = 0;
    this.redPulse = 0;
    this.dawnTimer = 0.01;
    this.updateHUDClock();
  }

  private showGoodEndingScreen(): void {
    this.phase = 'ENDING_GOOD';
    this.clearCheckpoint();
    this.unlockAchievement('dawn_survivor');
    document.exitPointerLock?.();
    this.hud.objectiveBar.hidden = true;
    this.hud.crosshairWrap.hidden = true;
    this.hud.statusPills.hidden = true;
    this.hud.btnRetryCheckpoint.hidden = true;
    this.hud.endingScreen.hidden = false;
    this.hud.endingPanel.className = 'menu-panel ending-panel good';
    this.hud.endingTag.textContent = 'YAXSHI YAKUN • 20.12.2004 • 06:00';
    this.hud.endingTitle.textContent = 'ERTALABKI SMENA';
    this.hud.endingDesc.textContent =
      "Siz barcha tungi ishlarni (pol, oyna, yuk mashinasi, issiq somsa, UV kassa, 3 rubilnik) bajarib, ikkala eshikni qulflab 06:00 gacha chidadingiz!";
    this.hud.endingStats.innerHTML =
      `<div>• Yakun: <b>Yaxshi yakun (Mukammal smena ✓)</b></div>` +
      `<div>• Tozalangan pol & oyna: <b>${this.floorCleanedCount}/2 pol • ${this.windowsCleanedCount}/2 oyna</b></div>` +
      `<div>• Yuk qutilari & xaridorlar: <b>${this.cratesRestocked}/4 quti • ${this.customersServed} xaridor (Xatolar: ${this.cashierMistakes})</b></div>` +
      this.contractStatsLine() +
      `<div>• Yutuqlar: <b>${this.unlockedAchievements.size} / ${Object.keys(GameController.ACHIEVEMENTS).length} ★</b></div>`;
    this.updateHUDClock();
  }

  private triggerSecretPoliceEnding(): void {
    this.policeCalled = true;
    this.policeTimer = 0.01;
    if (this.cctvOpen) this.closeCCTV();
    this.ai.setDoppelState('hidden');
    this.sound.playPhonePickup();
    this.sound.playPoliceSiren();
    this.sound.setEnvironmentState({ tension: 0, heartbeatBps: 0, radioStatic: 0 });
    this.redPulse = 0;
  }

  private showSecretEndingScreen(): void {
    this.phase = 'ENDING_SECRET';
    this.clearCheckpoint();
    this.unlockAchievement('secret_02');
    document.exitPointerLock?.();
    this.hud.objectiveBar.hidden = true;
    this.hud.crosshairWrap.hidden = true;
    this.hud.statusPills.hidden = true;
    this.hud.btnRetryCheckpoint.hidden = true;
    this.hud.endingScreen.hidden = false;
    this.hud.endingPanel.className = 'menu-panel ending-panel secret';
    this.hud.endingTag.textContent = 'MAXFIY YAKUN • 02 MILITSIYA • 20.12.2004';
    this.hud.endingTitle.textContent = '02 — HAQIQAT OCHILDI';
    this.hud.endingDesc.textContent =
      "Tabriklaymiz! Siz xodimlar xonasidagi eski smena jurnalini va 4-yuk qutisidagi yashirin xatni topib, Chilonzor IIB (02) ga aniq dalil bilan xabar berdingiz. Qidiruvdagi shaxs qo'lga olindi va tungi smena abadiy tinchidi!";
    this.hud.endingStats.innerHTML =
      `<div>• Yakun: <b>MAXFIY YAKUN (Eng kamyob 100% yakun ★)</b></div>` +
      `<div>• Topilgan yashirin dalillar: <b>2 / 2 ✓</b></div>` +
      this.contractStatsLine() +
      `<div>• Xizmat ko'rsatilgan xaridorlar: <b>${this.customersServed} • Yutuqlar: ${this.unlockedAchievements.size}/${Object.keys(GameController.ACHIEVEMENTS).length} ★</b></div>`;
    this.updateHUDClock();
  }

  private static readonly ACHIEVEMENTS: Record<AchievementId, { title: string; desc: string }> = {
    clean_master: { title: 'TOZALIK USTASI', desc: 'Pol va vitrina oynalari mukammal tozalandi' },
    perfect_cashier: { title: 'XATOSIZ KASSIR', desc: 'Barcha xaridorlarga xatosiz qaytim berildi' },
    uv_detective: { title: 'UV DETEKTIV', desc: "Qalbaki 2004 so'm kupyurasi UV bilan ushlandi" },
    hot_service: { title: 'ISSIQ XIZMAT', desc: "Mikroto'lqinli pechda issiq Toshkent somsasi tayyorlandi" },
    night_explorer: { title: 'KECHA SAYOHATCHISI', desc: "Qorong'i tor ko'chadagi 220V generator tekshirildi" },
    boss_secret: { title: 'DIREKTOR SIRI', desc: 'Direktor xonasidagi temir seyf ochildi' },
    dawn_survivor: { title: 'TONG QAHRAMONI', desc: '06:00 gacha omon qolib smenani yakunladingiz' },
    secret_02: { title: '02 HAQIQAT', desc: '2 ta maxfiy dalil bilan militsiyani chaqirdingiz' },
    contract_bonus: {
      title: 'SHARTNOMA QAHREMONI',
      desc: "Direktorga 500 000 so'm foyda keltirib, 150 000 so'm mukofot olindi"
    }
  };

  private loadAchievements(): void {
    try {
      const raw = localStorage.getItem('tungi_smena_v2_achievements_v1');
      if (raw) {
        // Drop unknown/stale ids from older builds — only ids defined in ACHIEVEMENTS are restored!
        (JSON.parse(raw) as AchievementId[])
          .filter((id) => id in GameController.ACHIEVEMENTS)
          .forEach((id) => this.unlockedAchievements.add(id));
      }
    } catch {
      // ignore
    }
    this.renderMenuAchievements();
  }

  // =========================================================================
  // DIRECTOR'S CONTRACT №24/7 (500 000 so'm profit -> 150 000 so'm bonus)
  // =========================================================================
  private loadContract(): void {
    try {
      const raw = localStorage.getItem('tungi_smena_v2_contract_v1');
      if (raw) {
        const data = JSON.parse(raw) as { profit?: number; bonusPaid?: boolean };
        this.totalProfit = Math.max(0, data.profit ?? 0);
        this.contractBonusPaid = data.bonusPaid === true;
      }
    } catch {
      // ignore
    }
    this.updateHUDStatus();
    this.updateClueUI();
  }

  private saveContract(): void {
    try {
      localStorage.setItem(
        'tungi_smena_v2_contract_v1',
        JSON.stringify({ profit: this.totalProfit, bonusPaid: this.contractBonusPaid })
      );
    } catch {
      // ignore
    }
  }

  private addProfit(amount: number): void {
    if (amount <= 0) return;
    this.totalProfit += amount;
    if (!this.contractBonusPaid && this.totalProfit >= 500000) {
      this.contractBonusPaid = true;
      this.unlockAchievement('contract_bonus');
      this.sound.playCashDrawer();
      this.sound.playDawnChime();
      this.showDialogue(
        'DIREKTOR SHARTNOMASI №24/7',
        "🎉 TABRIKLAYMIZ! Siz do'konga 500 000 so'm foyda keltirdingiz — shartnoma bo'yicha 150 000 so'm mukofot SIZNIKI!",
        7.5
      );
    }
    this.saveContract();
    this.updateHUDStatus();
    this.updateClueUI();
  }

  private unlockAchievement(id: AchievementId): void {
    if (this.unlockedAchievements.has(id)) return;
    this.unlockedAchievements.add(id);
    try {
      localStorage.setItem('tungi_smena_v2_achievements_v1', JSON.stringify(Array.from(this.unlockedAchievements)));
    } catch {
      // ignore
    }
    const meta = GameController.ACHIEVEMENTS[id];
    if (meta && this.hud.achToast) {
      this.hud.achToastTitle.textContent = meta.title;
      this.hud.achToastDesc.textContent = meta.desc;
      this.hud.achToast.hidden = false;
      this.achToastTimer = 4.2;
    }
    this.renderMenuAchievements();
  }

  private contractStatsLine(): string {
    const status = this.contractBonusPaid
      ? "BAJARILDI ✓ (+150 000 so'm mukofot)"
      : `${this.totalProfit.toLocaleString('ru-RU')} / 500 000 so'm`;
    return `<div>• Direktor shartnomasi №24/7: <b>${status}</b></div>`;
  }

  private renderMenuAchievements(): void {
    if (!this.hud.menuAchCount || !this.hud.menuAchPills) return;
    const allIds = Object.keys(GameController.ACHIEVEMENTS) as AchievementId[];
    this.hud.menuAchCount.textContent = `${this.unlockedAchievements.size} / ${allIds.length}`;
    this.hud.menuAchPills.innerHTML = allIds
      .map((id) => {
        const on = this.unlockedAchievements.has(id);
        return `<span class="ach-pill${on ? ' unlocked' : ''}">${on ? '★ ' : ''}${GameController.ACHIEVEMENTS[id].title}</span>`;
      })
      .join('');
  }

  // =========================================================================
  // UI & MOVEMENT HELPERS
  // =========================================================================
  private showDialogue(speaker: string, text: string, dur = 5.5, creepy = false): void {
    this.hud.dialogueSpeaker.textContent = speaker;
    this.hud.dialogueText.textContent = text;
    this.hud.dialogueBox.classList.toggle('creepy', creepy);
    this.hud.dialogueBox.hidden = false;
    this.dialogueTimer = dur;
  }

  private showToast(msg: string, dur = 3.4): void {
    this.hud.toastBox.textContent = msg;
    this.hud.toastBox.hidden = false;
    this.toastTimer = dur;
  }

  private updateClueUI(): void {
    const cnt = (this.clue1Found ? 1 : 0) + (this.clue2Found ? 1 : 0);
    this.hud.pillClues.hidden = cnt === 0;
    this.hud.pillClues.textContent = `DALILLAR: ${cnt}/2`;
    this.hud.pillClues.classList.toggle('on', cnt === 2);
    this.hud.clue1Status.textContent = this.clue1Found
      ? '☑ 1-dalil: Eski smena jurnali (TOPILDI ✓)'
      : '☐ 1-dalil: Xodimlar xonasidagi eski smena jurnali (topilmadi)';
    this.hud.clue2Status.textContent = this.clue2Found
      ? '☑ 2-dalil: Yuk qutisidagi yashirin xat (TOPILDI ✓)'
      : '☐ 2-dalil: Yuk qutisi ichidagi yashirin xat (topilmadi)';
    this.hud.journalContract.textContent = this.contractBonusPaid
      ? "📄 DIREKTOR SHARTNOMASI №24/7: BAJARILDI ✓ — 150 000 SO'M MUKOFOT OLINDI!"
      : `📄 DIREKTOR SHARTNOMASI №24/7: ${this.totalProfit.toLocaleString('ru-RU')} / 500 000 SO'M FOYDA → +150 000 BONUS`;
    this.hud.journalContract.classList.toggle('done', this.contractBonusPaid);
  }

  private formatClock(mins: number): string {
    const c = Math.max(0, Math.min(360, Math.floor(mins)));
    return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
  }

  private updateHUDClock(): void {
    const str = this.formatClock(this.shiftMinutes);
    this.hud.gameClock.textContent = str;
    this.hud.vhsDate.textContent = this.shiftMinutes >= 360 ? '20.12.2004' : '19.12.2004';
    this.hud.cctvTime.textContent = `${this.hud.vhsDate.textContent} • ${str}`;
    const map: Record<GamePhase, string> = {
      MENU: 'TUNGI SMENA v3.0',
      PHASE_1_PREP: 'TOZALASH & KASSA',
      PHASE_2_DELIVERY: 'YUK & NAVBAT',
      PHASE_3_ANOMALIES: 'QOIDALAR & ANOMALIYA',
      PHASE_4_BLACKOUT: 'ELEKTR UZILISHI',
      PHASE_5_FINALE: 'FINAL • 2 ESHIK QAMALI',
      ENDING_GOOD: '06:00 • TONG OTDI',
      ENDING_SECRET: '02 • HAQIQAT',
      ENDING_BAD: 'SIGNAL UZILDI'
    };
    this.hud.shiftPhase.textContent = map[this.phase];
  }

  private updateHUDStatus(): void {
    this.hud.pillFlashlight.textContent = `[F] FONAR: ${this.tools.flashlightOn ? 'YONIQ' : "O'CHIQ"}`;
    this.hud.pillFlashlight.classList.toggle('on', this.tools.flashlightOn);

    this.hud.pillFrontDoor.textContent = `OLD ESHIK: ${this.frontDoorLocked ? 'QULFLI' : 'OCHIQ'}`;
    this.hud.pillFrontDoor.classList.toggle('locked', this.frontDoorLocked);
    this.hud.pillFrontDoor.classList.toggle('danger', this.phase === 'PHASE_5_FINALE' && !this.frontDoorLocked);

    this.hud.pillBackDoor.textContent = `ORQA ESHIK: ${this.backDoorLocked ? 'QULFLI' : 'OCHIQ'}`;
    this.hud.pillBackDoor.classList.toggle('locked', this.backDoorLocked);
    this.hud.pillBackDoor.classList.toggle('danger', this.phase === 'PHASE_5_FINALE' && !this.backDoorLocked);

    this.hud.pillProfit.textContent = this.contractBonusPaid
      ? 'FOYDA: 500 000 ✓ (+150 000 BONUS)'
      : `FOYDA: ${this.totalProfit.toLocaleString('ru-RU')} / 500 000`;
    this.hud.pillProfit.classList.toggle('on', this.contractBonusPaid);

    const held = this.tools.heldItem;
    if (held === 'mop') {
      this.hud.pillCarry.hidden = false;
      this.hud.pillCarry.textContent = "QO'LDA: SHVABRA ([Q])";
      this.hud.pillCarry.classList.add('on');
    } else if (held === 'squeegee') {
      this.hud.pillCarry.hidden = false;
      this.hud.pillCarry.textContent = "QO'LDA: OYNA ARTGICH ([Q])";
      this.hud.pillCarry.classList.add('on');
    } else if (this.carryingCrate) {
      this.hud.pillCarry.hidden = false;
      this.hud.pillCarry.textContent = `QO'LDA: ${this.carryingCrate.toUpperCase()} QUTI`;
      this.hud.pillCarry.classList.add('on');
    } else if (this.carryingTrash) {
      this.hud.pillCarry.hidden = false;
      this.hud.pillCarry.textContent = "QO'LDA: AXLAT";
      this.hud.pillCarry.classList.add('on');
    } else {
      this.hud.pillCarry.hidden = true;
    }
  }

  private updateObjective(): void {
    let t = '';
    if (this.phase === 'PHASE_1_PREP') {
      if (!this.shopLightsOn) {
        t = 'Chiroqlarni yoqing [E]';
      } else if (this.floorCleanedCount < 2) {
        t =
          this.tools.heldItem === 'mop'
            ? `Poldagi dog'larni arting (${this.floorCleanedCount}/2)`
            : `Shvabrani olib polni arting (${this.floorCleanedCount}/2)`;
      } else if (this.windowsCleanedCount < 2) {
        t =
          this.tools.heldItem === 'squeegee'
            ? `Vitrina oynalarini arting (${this.windowsCleanedCount}/2)`
            : `Oyna artgichni olib vitrinani tozalang (${this.windowsCleanedCount}/2)`;
      } else if (this.beltProducts.length > 0) {
        t = `Mahsulotlarni skanerlang [E] (${this.beltProducts.length})`;
      } else if (this.changeDrawerOpen) {
        t = "To'g'ri qaytim bering";
      } else {
        t = `Xaridorlarga xizmat ko'rsating (${this.customersServed}/2)`;
      }
    } else if (this.phase === 'PHASE_2_DELIVERY') {
      if (this.cratesRestocked < 4) {
        t = this.carryingCrate
          ? `${CRATE_NAMES[this.carryingCrate]} qutisini yashil tokchaga joylang (${this.cratesRestocked}/4)`
          : `Orqa eshikdan 4 qutini tokchalarga tering (${this.cratesRestocked}/4)`;
      } else if (!this.trashThrown) {
        t = this.carryingTrash
          ? 'Axlatni tashqi konteynerga tashlang [E]'
          : 'Ombordagi axlat paketini chiqaring [E]';
      } else if (this.beltProducts.length > 0) {
        t =
          this.somsaOrderState === 'needed'
            ? `Skanerlang [E] (${this.beltProducts.length}) + Pechda somsa qizdiring [E]`
            : `Mahsulotlarni skanerlang [E] (${this.beltProducts.length})`;
      } else if (this.somsaOrderState === 'needed') {
        t = "Mikroto'lqinli pechda somsa qizdiring [E]";
      } else if (this.somsaOrderState === 'heating') {
        t = "Somsa qizimoqda (pech tayyor bo'lishini kuting)...";
      } else if (this.changeDrawerOpen) {
        t = "UV [U] bilan tekshirib to'g'ri qaytim bering";
      } else {
        t = `Navbatdagilarga xizmat ko'rsating (${this.customersServed}/5)`;
      }
    } else if (this.phase === 'PHASE_3_ANOMALIES') {
      if (!this.phoneAnswered) {
        t = 'Telefonga javob bering [E]';
      } else if (!this.handprintCleaned) {
        t =
          this.tools.heldItem === 'squeegee'
            ? "O'ng vitrinadagi qo'l izlarini arting"
            : "Oyna artgich bilan o'ng vitrinani tozalang";
      } else if (!this.anomalyCustomerDone) {
        t = 'Shubhali mijozni [R] bilan rad eting';
      } else {
        t = 'Diqqat...';
      }
    } else if (this.phase === 'PHASE_4_BLACKOUT') {
      const done = this.breakersFixed.filter(Boolean).length;
      if (!this.blackoutPowerRestored) {
        t = this.tools.flashlightOn
          ? `Elektr shchit: 3 ta rubilnikni yoqing (${done}/3)`
          : `[F] Fonar bilan elektr shchitni tiklang (${done}/3)`;
      } else {
        t = 'Savdo zaliga qayting';
      }
    } else if (this.phase === 'PHASE_5_FINALE') {
      const bothLocked = this.frontDoorLocked && this.backDoorLocked;
      const canCall02 = this.clue1Found && this.clue2Found;
      if (!this.isPlayerIndoors()) {
        t = "⚠ DARHOL DO'KON ICHIGA KIRING VA ESHIKLARNI QULFLANG!";
      } else if (!bothLocked) {
        t = '⚠ OLD VA ORQA ESHIKLARNI QULFLANG [E]';
      } else if (canCall02) {
        t = `06:00 gacha chidang (${this.formatClock(this.shiftMinutes)}) yoki 02 ga qo'ng'iroq qiling`;
      } else {
        t = `Eshiklar qulfli — 06:00 gacha chidang (${this.formatClock(this.shiftMinutes)})`;
      }
    }
    this.hud.objectiveText.textContent = t;
    this.updateHUDClock();
    this.updateHUDStatus();
  }

  private updateMovement(dt: number): boolean {
    const moveDir = this.tmpMove.set(0, 0, 0);
    const fwd = this.tmpFwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = this.tmpRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveDir.add(fwd);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveDir.sub(fwd);
    if (this.keys.has('KeyD')) moveDir.add(right);
    if (this.keys.has('KeyA')) moveDir.sub(right);
    if (this.keys.has('ArrowLeft')) this.yaw += 1.9 * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= 1.9 * dt;

    const moving = moveDir.lengthSq() > 0.001;
    if (moving) {
      moveDir.normalize();
      if (this.coffeeBoostTimer > 0) this.coffeeBoostTimer = Math.max(0, this.coffeeBoostTimer - dt);
      const boost = this.coffeeBoostTimer > 0 ? 1.25 : 1.0;
      const speed = (this.keys.has('ShiftLeft') ? 3.85 : 2.85) * boost;
      const r = 0.34;
      const wasStuck = this.collides(this.playerPos.x, this.playerPos.z, r);
      const nx = this.playerPos.x + moveDir.x * speed * dt;
      if ((!this.collides(nx, this.playerPos.z, r) && !this.collidesShopperCloser(nx, this.playerPos.z)) || (wasStuck && !this.collides(nx, this.playerPos.z, r * 0.6))) {
        this.playerPos.x = nx;
      }
      const nz = this.playerPos.z + moveDir.z * speed * dt;
      if ((!this.collides(this.playerPos.x, nz, r) && !this.collidesShopperCloser(this.playerPos.x, nz)) || (wasStuck && !this.collides(this.playerPos.x, nz, r * 0.6))) {
        this.playerPos.z = nz;
      }

      this.bobTimer += dt * speed * 3.0;
      this.stepAccum += dt * speed;
      if (this.stepAccum >= 1.32) {
        this.stepAccum = 0;
        const inMain = this.playerPos.x >= -8.0 && this.playerPos.x <= 8.0 && this.playerPos.z >= -13.5 && this.playerPos.z <= 6.0;
        const inOffice = this.playerPos.x >= -13.8 && this.playerPos.x < -8.0 && this.playerPos.z >= -12.5 && this.playerPos.z <= -6.0;
        const inFreezer = this.playerPos.x > 8.0 && this.playerPos.x <= 13.4 && this.playerPos.z >= -13.5 && this.playerPos.z <= -6.5;
        const surf = !(inMain || inOffice || inFreezer)
          ? 'wet'
          : inFreezer || this.playerPos.z < -6
          ? 'concrete'
          : 'tile';
        this.sound.playFootstep(surf);
      }
    }

    const bobY = this.settings.headBob
      ? moving
        ? Math.sin(this.bobTimer) * 0.036
        : Math.sin(this.elapsed * 1.4) * 0.005
      : 0;
    this.camera.position.set(this.playerPos.x, 1.68 + bobY, this.playerPos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    return moving;
  }

  private collides(x: number, z: number, r: number): boolean {
    for (const c of this.world.colliders) {
      if (c.active && !c.active()) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  private collidesShopperCloser(nx: number, nz: number): boolean {
    const minDist = 0.56;
    for (const s of this.ai.shoppers) {
      const sx = s.rig.root.position.x;
      const sz = s.rig.root.position.z;
      const newD = Math.hypot(nx - sx, nz - sz);
      const curD = Math.hypot(this.playerPos.x - sx, this.playerPos.z - sz);
      if (newD < minDist && newD < curD) return true;
    }
    return false;
  }

  private isLineBlockedByWall(ax: number, az: number, bx: number, bz: number): boolean {
    // Sample 5 interior points along segment A -> B against solid static walls (prevents interacting through closed walls!)
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      for (const c of this.world.colliders) {
        if (c.active && !c.active()) continue;
        // Skip small props; check thin/tall wall barriers (walls span >= 2.2m along one axis)
        const spanX = c.maxX - c.minX;
        const spanZ = c.maxZ - c.minZ;
        if (Math.max(spanX, spanZ) < 2.2) continue;
        if (px > c.minX && px < c.maxX && pz > c.minZ && pz < c.maxZ) return true;
      }
    }
    return false;
  }

  private updateRaycast(dt: number): void {
    // 20 Hz + squared-distance pre-culling so high-poly props never eat CPU every frame!
    this.raycastAccum += dt;
    if (this.raycastAccum < 0.05) return;
    this.raycastAccum = 0;

    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    let best: Interactable | null = null;
    let bestD = Infinity;

    for (const item of this.interactables) {
      if (!item.canInteract()) continue;
      const maxD = item.maxDistance ?? 3.1;
      item.object.getWorldPosition(this.tmpObjPos);
      const roughMax = maxD + 2.6;
      if (this.camera.position.distanceToSquared(this.tmpObjPos) > roughMax * roughMax) continue;

      const hits = this.raycaster.intersectObject(item.object, true);
      if (
        hits.length > 0 &&
        hits[0].distance <= maxD &&
        hits[0].distance < bestD &&
        !this.isLineBlockedByWall(this.playerPos.x, this.playerPos.z, hits[0].point.x, hits[0].point.z)
      ) {
        best = item;
        bestD = hits[0].distance;
      }
    }

    if (!best) {
      this.camera.getWorldDirection(this.tmpCamDir);
      for (const item of this.interactables) {
        if (!item.canInteract()) continue;
        item.object.getWorldPosition(this.tmpObjPos);
        this.tmpToObj.subVectors(this.tmpObjPos, this.camera.position);
        const dist = this.tmpToObj.length();
        const maxD = item.maxDistance ?? 3.1;
        if (
          dist <= maxD &&
          dist > 0.001 &&
          this.tmpCamDir.dot(this.tmpToObj.divideScalar(dist)) > 0.88 &&
          dist < bestD &&
          !this.isLineBlockedByWall(this.camera.position.x, this.camera.position.z, this.tmpObjPos.x, this.tmpObjPos.z)
        ) {
          best = item;
          bestD = dist;
        }
      }
    }

    this.currentTarget = best;
    if (best) {
      this.hud.crosshair.classList.add('active');
      this.hud.interactPrompt.hidden = false;
      this.hud.interactLabel.textContent = best.getLabel();
    } else {
      this.hud.crosshair.classList.remove('active');
      this.hud.interactPrompt.hidden = true;
    }
  }

  private updateStoryTick(dt: number): void {
    if (this.coffeeCooldown > 0) this.coffeeCooldown -= dt;
    if (this.scannerLaserTimer > 0) {
      this.scannerLaserTimer -= dt;
      (this.world.scannerLaser.material as THREE.MeshBasicMaterial).opacity = this.scannerLaserTimer > 0 ? 0.92 : 0;
    }
    if (this.phoneRinging) {
      this.world.phoneLedMat.emissiveIntensity = Math.sin(this.elapsed * 14) > 0 ? 2.4 : 0.1;
    }
    // Van hazard blinkers when parked at back dock
    if (this.world.deliveryVanGroup.visible) {
      this.world.vanHazardMat.emissiveIntensity = Math.sin(this.elapsed * 7) > 0 ? 2.4 : 0.15;
    }
    const ledBlink = Math.sin(this.elapsed * 4.5) > 0 ? 2.2 : 0.25;
    this.world.cctvLedMats.forEach((m) => (m.emissiveIntensity = this.powerAlive ? ledBlink : 0));

    // v2.5 Microwave countdown + classic "DING!" bell
    if (this.microwaveTimer > 0 && this.powerAlive) {
      this.microwaveTimer -= dt;
      this.world.setMicrowaveVisual(true, this.somsaOrderState === 'heating', false, dt);
      const secLeft = Math.max(0, Math.ceil(this.microwaveTimer));
      this.customTex.microwaveDisplay.update(`00:0${secLeft}`, '#4cff9a');
      if (this.microwaveTimer <= 0) {
        this.microwaveTimer = 0;
        this.sound.setMicrowaveHum(false);
        this.sound.playMicrowaveDing();
        this.customTex.microwaveDisplay.update('ISSIQ!', '#ffd46a');
        if (this.somsaOrderState === 'heating') {
          this.somsaOrderState = 'done';
          this.world.setMicrowaveVisual(false, true, false);
          this.unlockAchievement('hot_service');
          // Auto-open the change drawer ONLY when the player is still near the register (<= 3.6 m)!
          const regDist = Math.hypot(
            this.playerPos.x - this.world.cashRegister.position.x,
            this.playerPos.z - this.world.cashRegister.position.z
          );
          if (regDist <= 3.6 && this.currentRegisterShopper && this.beltProducts.length === 0 && !this.changeDrawerOpen) {
            this.openChangeDrawer(this.currentRegisterShopper);
          }
          this.updateObjective();
        } else {
          this.world.setMicrowaveVisual(false, false, false);
        }
      }
    }

    // v2.5 Detect when stalking boulevard car finishes stopping and revs away!
    const stalkingNow = this.world.isCarStalking();
    if (this.carStalkWasStopped && !stalkingNow) {
      this.sound.playCarRevAway();
    }
    this.carStalkWasStopped = stalkingNow;

    if (this.achToastTimer > 0) {
      this.achToastTimer -= dt;
      if (this.achToastTimer <= 0 && this.hud.achToast) {
        this.hud.achToast.hidden = true;
      }
    }

    // Phase 4 Blackout: Mirror Scare in Staff Room + Return to Shop triggers Finale!
    if (this.phase === 'PHASE_4_BLACKOUT') {
      if (!this.powerAlive) {
        this.world.fusePointLight.intensity = 1.8 + Math.sin(this.elapsed * 6.5) * 1.1;
      }
      if (!this.mirrorScareDone && this.playerPos.x < -4.2 && this.playerPos.z < -8.2) {
        this.mirrorScareDone = true;
        this.world.mirrorShadow.visible = true;
        this.sound.playScareSting();
        this.glitchAmount = 0.68;
        this.scheduleShiftTimeout(() => (this.world.mirrorShadow.visible = false), 1400);
      }
      if (this.blackoutPowerRestored && this.playerPos.z > -4.2) {
        this.enterPhase5Finale();
      }
    }

    // Phase 5 Finale: Front & Back Door Siege (45s survival 05:00 -> 06:00 OR Secret 02 Police!)
    if (this.phase === 'PHASE_5_FINALE' && !this.goodEndingStarted && !this.policeCalled && this.jumpscareTimer <= 0) {
      this.finaleTimer += dt;
      this.shiftMinutes = Math.min(360, 300 + (this.finaleTimer / 45) * 60);
      // Throttle finale HUD DOM writes to 4 Hz (was: 2 DOM writes every rendered frame)!
      this.finaleHudAccum += dt;
      if (this.finaleHudAccum >= 0.25) {
        this.finaleHudAccum = 0;
        this.updateHUDClock();
        this.updateCCTVAlert();
      }

      const indoors = this.isPlayerIndoors();
      if (!indoors) {
        if (this.outsideSiegeTimer === 0) this.updateObjective();
        this.outsideSiegeTimer += dt;
        if (this.outsideSiegeTimer > 2.5) {
          this.triggerBadEnding('outside');
          return;
        }
      } else if (this.outsideSiegeTimer > 0) {
        this.outsideSiegeTimer = 0;
        this.updateObjective();
      }

      const bothSafe = indoors && this.frontDoorLocked && this.backDoorLocked;
      this.redPulse = (Math.sin(this.elapsed * 7.5) * 0.5 + 0.5) * (bothSafe ? 0.22 : 0.65);

      this.finaleKnockTimer -= dt;
      if (this.finaleKnockTimer <= 0) {
        this.finaleKnockTimer = 6.0;
        // Alternate stalking between FRONT glass door (CAM-01) and BACK steel door (CAM-04)!
        this.doppelTargetDoor = this.doppelTargetDoor === 'front' ? 'back' : 'front';
        this.ai.setDoppelState(this.doppelTargetDoor === 'front' ? 'front_door' : 'back_door');
        this.sound.playDoorKnock(this.doppelTargetDoor === 'back');
        this.glitchAmount = 0.45;

        // If the door he's currently attacking is UNLOCKED after grace window -> bursts right in!
        const graceSec = this.aloneAdmitted ? 12 : 20;
        if (this.finaleTimer > graceSec) {
          if (
            (this.doppelTargetDoor === 'front' && !this.frontDoorLocked) ||
            (this.doppelTargetDoor === 'back' && !this.backDoorLocked)
          ) {
            this.triggerBadEnding('door');
            return;
          }
        }
      }

      if (bothSafe && this.shiftMinutes >= 360) {
        this.triggerGoodEnding();
      }
    }

    // Secret 02 Police Arrival animation
    if (this.policeCalled && this.phase === 'PHASE_5_FINALE') {
      this.policeTimer += dt;
      this.world.updatePoliceLights(this.elapsed, true);
      if (this.policeTimer >= 3.8) {
        this.showSecretEndingScreen();
      }
    }

    // Jumpscare animation
    if (this.jumpscareTimer > 0) {
      this.jumpscareTimer -= dt;
      this.camera.position.set(
        this.playerPos.x + (Math.random() - 0.5) * 0.14,
        1.68 + (Math.random() - 0.5) * 0.14,
        this.playerPos.z + (Math.random() - 0.5) * 0.14
      );
      const facePos = this.ai.doppelRig.root.position.clone().add(new THREE.Vector3(0, 1.62, 0));
      this.camera.lookAt(facePos);
      this.glitchAmount = 0.96;
      this.staticAmount = Math.max(0, 1 - this.jumpscareTimer / 0.65);
      if (this.jumpscareTimer <= 0) this.showBadEndingScreen();
    }

    // Good Ending Dawn Sunrise Blend
    if (this.dawnTimer > 0 && this.phase === 'PHASE_5_FINALE') {
      this.dawnTimer += dt;
      this.world.setDawnBlend(Math.min(1, this.dawnTimer / 3.8));
      if (this.dawnTimer >= 4.2) this.showGoodEndingScreen();
    }
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    this.world.updateRain(dt);
    this.world.updateTraffic(dt, this.elapsed);
    this.world.updateWallClock(this.shiftMinutes);
    this.glitchAmount = Math.max(0, this.glitchAmount - dt * 1.15);
    if (this.jumpscareTimer <= 0) this.staticAmount = Math.max(0, this.staticAmount - dt * 1.5);

    if (this.phase === 'MENU') {
      // Sweeping rainy exterior view of our huge 24/7 Minimarket glowing on the right!
      const sway = Math.sin(this.elapsed * 0.32) * 0.6;
      this.camera.position.set(-3.2 + sway, 2.25, 13.8);
      this.camera.lookAt(-1.6, 2.15, 6.0);
      this.redPulse = 0;
      const nf = Math.sin(this.elapsed * 19) > 0.96 ? 0.45 : 1.0;
      this.world.neonSignMat.emissiveIntensity = 1.85 * nf;
    } else if (!this.paused) {
      // Game-time shift timers (pause-safe): stale runIds purged, live ones tick by clamped dt — wall-clock setTimeout would fire while paused!
      for (let i = this.pendingShiftTimers.length - 1; i >= 0; i--) {
        const timer = this.pendingShiftTimers[i];
        if (timer.runId !== this.shiftRunId) {
          this.pendingShiftTimers.splice(i, 1);
          continue;
        }
        timer.remaining -= dt * 1000;
        if (timer.remaining <= 0) {
          this.pendingShiftTimers.splice(i, 1);
          timer.fn();
        }
      }

      // Update 3D spatial AudioListener orientation, door-aware indoor/outdoor rain acoustics & live 3D car audio!
      const listenerFwd = this.tmpListenerFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const listenerUp = this.tmpListenerUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      const anyExtDoorOpen = this.frontDoorOpen || this.backDoorOpen;
      this.sound.updateListener(this.camera.position, listenerFwd, listenerUp, dt, anyExtDoorOpen);
      this.sound.updateVehicleAudio(
        this.world.getTrafficAudioStates(),
        this.world.deliveryVanGroup.visible,
        this.camera.position,
        dt
      );
      this.sound.update(dt);

      let moving = false;
      let cleaning = false;
      if (this.isPlayingActive()) {
        if (!this.changeDrawerOpen) {
          moving = this.updateMovement(dt);
          cleaning = this.updateHandCleaning();
          this.updateRaycast(dt);
        }
      }
      this.tools.setLightsDimmed(!this.powerAlive || !this.shopLightsOn);
      this.tools.update(dt, moving, cleaning);

      if (this.lockedDoorToastCooldown > 0) this.lockedDoorToastCooldown -= dt;
      const aiStatus = this.ai.update(
        dt,
        this.elapsed,
        this.playerPos,
        this.frontDoorLocked,
        (shopper) => this.setupCheckoutForShopper(shopper),
        () => {},
        (shopper) => {
          this.sound.playDoorKnock(false, [0, 1.4, 6.0]);
          if (this.lockedDoorToastCooldown <= 0) {
            this.lockedDoorToastCooldown = 5.0;
            this.showToast(`${shopper.profile.name} qulfli old eshikni taqillatmoqda — qulfni oching [E]!`, 3.4);
          }
        },
        (_shopper, entering) => {
          // Customer physically pushed the front glass door open & it swung shut behind them!
          this.sound.playDoorChime();
          if (entering) this.glitchAmount = Math.max(this.glitchAmount, 0.06);
        }
      );

      this.world.updateDoors(
        dt,
        {
          frontOpen: this.frontDoorOpen,
          backOpen: this.backDoorOpen,
          stockOpen: this.stockDoorOpen,
          staffOpen: this.staffDoorOpen,
          officeOpen: this.officeDoorOpen,
          freezerOpen: this.freezerDoorOpen
        },
        this.frontDoorLocked,
        this.backDoorLocked,
        aiStatus.frontDoorNeeded
      );

      if (this.renderer.shadowMap.enabled) {
        this.shadowFrameCount++;
        if (this.shadowFrameCount >= 2) {
          this.shadowFrameCount = 0;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }

      this.updateStoryTick(dt);

      if (!this.cctvOpen) {
        this.cctv.updateDeskIndicator(dt, this.powerAlive, this.getCctvAlertCams());
      }

      if (this.dialogueTimer > 0) {
        this.dialogueTimer -= dt;
        if (this.dialogueTimer <= 0) this.hud.dialogueBox.hidden = true;
      }
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.hud.toastBox.hidden = true;
      }
    }

    const activeCam =
      this.cctvOpen && this.world.cctvCameras[this.cctv.activeCam]
        ? this.world.cctvCameras[this.cctv.activeCam]
        : this.camera;
    this.postProcess.setCctvMode(this.cctvOpen);
    this.postProcess.setGlitch(this.glitchAmount);
    this.postProcess.setStatic(this.cctvOpen && !this.powerAlive ? 0.94 : this.staticAmount);
    this.postProcess.setRedPulse(this.cctvOpen ? 0 : this.redPulse);
    this.postProcess.render(this.renderer, this.scene, activeCam, this.elapsed);

    // Lightweight 2 Hz live FPS counter in top-left HUD (zero per-frame DOM thrashing)
    this.fpsFrameCount++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrameCount / this.fpsAccum);
      this.fpsFrameCount = 0;
      this.fpsAccum = 0;
      if (this.hud.perfBadge) {
        this.hud.perfBadge.textContent = `${this.currentFps} FPS`;
        this.hud.perfBadge.classList.toggle('low', this.currentFps < 30);
      }
    }
  };

  // QA verification hooks for automated real-Chrome inspection of every new v2.0 feature!
  private exposeDebugHooks(): void {
    (window as unknown as Record<string, unknown>).__TUNGI_V2__ = {
      getState: () => ({
        phase: this.phase,
        clock: this.formatClock(this.shiftMinutes),
        held: this.tools.heldItem,
        flashlight: this.tools.flashlightOn,
        floorCleaned: this.floorCleanedCount,
        windowsCleaned: this.windowsCleanedCount,
        winRightPct: this.world.cleanWindowSurfaces[1].progress,
        spill1Pct: this.world.cleanFloorSurfaces[0].progress,
        shoppers: this.ai.shoppers.length,
        changeDrawerOpen: this.changeDrawerOpen,
        clues: (this.clue1Found ? 1 : 0) + (this.clue2Found ? 1 : 0),
        profit: this.totalProfit,
        contractBonus: this.contractBonusPaid,
        audio: this.sound.getLoadedCount(),
        cars: this.world.getTrafficAudioStates(),
        perf: {
          fps: this.currentFps,
          gpu: this.gpuRenderer,
          softwareGPU: this.isSoftwareGPU,
          calls: this.postProcess.lastSceneCalls,
          triangles: this.postProcess.lastSceneTriangles,
          geometries: this.renderer.info.memory.geometries,
          textures: this.renderer.info.memory.textures,
          programs: this.renderer.info.programs?.length ?? 0
        },
        doors: {
          frontOpen: this.frontDoorOpen,
          backOpen: this.backDoorOpen,
          stockOpen: this.stockDoorOpen,
          staffOpen: this.staffDoorOpen
        },
        dialogueVisible: !this.hud.dialogueBox.hidden,
        promptText: this.hud.interactPrompt.hidden ? '' : this.hud.interactLabel.textContent
      }),
      spawnWalkTest: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.ai.spawnShopper(WAVE_1_CUSTOMERS[0]);
        this.ai.spawnShopper(WAVE_1_CUSTOMERS[1]);
        this.playerPos.set(-1.5, 1.68, 3.6);
        this.yaw = Math.PI - 0.35;
        this.pitch = -0.04;
      },
      getShopperCoords: () =>
        this.ai.shoppers.map((s) => ({
          id: s.profile.id,
          state: s.state,
          slot: s.queueSlot,
          x: +s.rig.root.position.x.toFixed(2),
          z: +s.rig.root.position.z.toFixed(2),
          hipsZ: +(s.rig.root.getObjectByName('Hips')?.position.z ?? 0).toFixed(3)
        })),
      spawnWave2Test: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.phase = 'PHASE_2_DELIVERY';
        this.customersServed = 2;
        this.cratesRestocked = 4;
        this.trashThrown = true;
        this.spawnWave2Queue();
        this.playerPos.set(-5.2, 1.68, 2.2);
        this.yaw = -2.4;
        this.pitch = -0.05;
        this.updateObjective();
      },
      serveCurrentQuick: () => {
        if (!this.currentRegisterShopper) return false;
        if (this.somsaOrderState === 'needed' || this.somsaOrderState === 'heating') {
          this.somsaOrderState = 'done';
          this.microwaveTimer = 0;
          this.sound.setMicrowaveHum(false);
        }
        while (this.beltProducts.length > 0) this.scanNextBeltProduct();
        if (this.currentRegisterShopper.profile.counterfeitBill && !this.fakeBillReplaced) {
          this.rejectCounterfeitBill();
        }
        this.changeGiven = this.changeNeeded;
        this.submitChange();
        return true;
      },
      demoV25CounterAndUv: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.phase = 'PHASE_2_DELIVERY';
        const s0 = this.ai.spawnShopper(WAVE_2_QUEUE_CUSTOMERS[0]);
        s0.rig.root.position.set(-4.45, 0, 4.42);
        s0.rig.root.rotation.y = Math.PI;
        s0.state = 'at_register';
        s0.pickedItems = ['limonad', 'pechenye'];
        this.setupCheckoutForShopper(s0);
        this.scannedTotal = 3000;
        this.beltProducts = [];
        this.openChangeDrawer(s0);
        this.uvLightOn = false;
        this.toggleUvLight();
        this.playerPos.set(-5.3, 1.68, 2.05);
        this.yaw = -2.75;
        this.pitch = -0.14;
      },
      demoV25Phase3Anomalies: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.phase = 'PHASE_3_ANOMALIES';
        this.world.setWantedPosterCreepy(true, this.customTex);
        this.world.triggerCarStalkStop(8);
        this.anomalyFridgeOpen = true;
        this.world.setAnomalyFridgeOpen(true);
        this.microwaveCreepyOn = true;
        this.customTex.microwaveDisplay.update('06:66', '#ff3b30');
        this.world.setMicrowaveVisual(true, false, true);
        this.radioOn = true;
        this.world.setRadioOn(true, true);
        this.playerPos.set(-5.8, 1.68, 2.0);
        this.yaw = 0.72;
        this.pitch = -0.04;
      },
      getAudioAcoustics: () => this.sound.getAcousticDebug(),
      demoV30Rooms: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.staffDoorOpen = true;
        this.stockDoorOpen = true;
        this.officeDoorOpen = true;
        this.freezerDoorOpen = true;
        this.officeSafeOpen = true;
        this.world.setOfficeSafeOpen(true);
      },
      demoPhoneChoice: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.phase = 'PHASE_3_ANOMALIES';
        this.openPhoneChoice();
      },
      startShift: () => this.startNewShift(),
      setView: (x: number, z: number, yaw: number, pitch = 0) => {
        this.playerPos.set(x, 1.68, z);
        this.yaw = yaw;
        this.pitch = pitch;
      },
      demoWindowWipe: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.tools.setHeldItem('squeegee');
        this.world.squeegeeStandProp.visible = false;
        // Partially wipe right window with realistic strokes so QA screenshot shows live clear streaks through fog!
        const w = this.world.cleanWindowSurfaces[1];
        w.resetDirty(true);
        w.wipeAtUV(new THREE.Vector2(0.38, 0.58), 0.18);
        w.wipeAtUV(new THREE.Vector2(0.52, 0.56), 0.18);
        w.wipeAtUV(new THREE.Vector2(0.62, 0.48), 0.17);
        this.ai.setDoppelState('window_peek');
        this.playerPos.set(2.7, 1.68, 3.6);
        this.yaw = Math.PI;
        this.pitch = 0.04;
        this.updateObjective();
      },
      demoFloorMop: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.tools.setHeldItem('mop');
        this.world.mopStandProp.visible = false;
        const sp = this.world.cleanFloorSurfaces[0];
        sp.wipeAtUV(new THREE.Vector2(0.45, 0.5), 0.22);
        this.playerPos.set(0.35, 1.68, 1.85);
        this.yaw = Math.PI;
        this.pitch = -0.58;
        this.updateObjective();
      },
      demoSupermarketAndQueue: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.world.cleanFloorSurfaces.forEach((s) => s.forceClean());
        this.world.cleanWindowSurfaces.forEach((s) => s.forceClean());
        this.shiftMinutes = 125;
        // Spawn 3 realistic 3D Uzbek shoppers: 1 at register, 1 in queue behind, 1 browsing aisle!
        const s0 = this.ai.spawnShopper(WAVE_1_CUSTOMERS[0]);
        s0.rig.root.position.set(-4.45, 0, 4.42);
        s0.rig.root.rotation.y = Math.PI;
        s0.rig.basketGroup.visible = false;
        s0.state = 'at_register';
        s0.queueSlot = 0;
        s0.pickedItems = ['choy', 'suv'];
        this.setupCheckoutForShopper(s0);

        const s1 = this.ai.spawnShopper(WAVE_1_CUSTOMERS[1]);
        s1.rig.root.position.set(-2.85, 0, 4.72);
        s1.rig.root.rotation.y = -Math.PI * 0.55;
        s1.state = 'queued';
        s1.queueSlot = 1;

        const s2 = this.ai.spawnShopper(WAVE_2_QUEUE_CUSTOMERS[1]);
        s2.rig.root.position.set(0.25, 0, 1.65);
        s2.rig.root.rotation.y = Math.PI * 0.75;
        s2.state = 'picking';

        this.playerPos.set(-5.25, 1.68, 2.25);
        this.yaw = -2.55;
        this.pitch = -0.06;
        this.updateObjective();
      },
      demoChangeDrawer: () => {
        this.shiftMinutes = 40;
        if (!this.currentRegisterShopper) {
          const s0 = this.ai.spawnShopper(WAVE_1_CUSTOMERS[0]);
          s0.rig.root.position.set(-4.45, 0, 4.42);
          s0.state = 'at_register';
          s0.pickedItems = ['choy', 'suv'];
          this.setupCheckoutForShopper(s0);
        }
        this.scannedTotal = 2500;
        this.beltProducts = [];
        this.openChangeDrawer(this.currentRegisterShopper!);
      },
      demoDeliveryVan: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.enterPhase2Delivery();
        this.backDoorLocked = false;
        this.backDoorOpen = true;
        this.world.setDoorLockState('back', false, this.customTex);
        this.playerPos.set(2.5, 1.68, -11.4);
        this.yaw = 0;
        this.pitch = -0.1;
        this.updateObjective();
      },
      demoCCTV: (camId: CctvCameraId = 3) => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.world.setVanVisible(true);
        this.ai.setDoppelState('back_door');
        this.openCCTV();
        this.selectCCTV(camId);
      },
      demoBlackout3Breakers: () => {
        this.startNewShift();
        this.enterPhase4Blackout();
        this.tools.setFlashlightEnabled(true);
        this.playerPos.set(1.1, 1.68, -9.6);
        this.yaw = Math.PI / 2;
        this.pitch = -0.04;
        this.updateHUDStatus();
        this.updateObjective();
      },
      demoExpandedStreet: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.playerPos.set(-1.2, 1.68, 9.8);
        this.yaw = -0.55;
        this.pitch = 0.04;
        this.updateObjective();
      },
      demoSecretPoliceEnding: () => {
        this.startNewShift();
        this.shopLightsOn = true;
        this.world.setPowerState(true, true, 1);
        this.clue1Found = true;
        this.clue2Found = true;
        this.phase = 'PHASE_5_FINALE';
        this.world.updatePoliceLights(0.2, true);
        this.playerPos.set(0, 1.68, 2.8);
        this.yaw = Math.PI;
        this.showSecretEndingScreen();
      }
    };
  }
}
