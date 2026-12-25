import * as THREE from 'three';
import type { AABB, ProductKey } from '../types';
import { cloneNormalizedByLength, cloneNormalizedModel, type LoadedAssets } from '../assets/AssetLoader';
import type { CustomTexturePack } from '../assets/CustomTextures';
import { CleanableSurface } from '../systems/DynamicCleanSystem';

export interface ShelfPoint {
  productKey: ProductKey;
  standPos: THREE.Vector3;
  lookPos: THREE.Vector3;
  items: THREE.Mesh[];
}

export interface DeliveryCrateRef {
  id: string;
  key: 'choy' | 'sut' | 'non' | 'konserva';
  title: string;
  group: THREE.Group;
  collected: boolean;
  hasSecretClue?: boolean;
}

export interface RestockBayRef {
  id: string;
  key: 'choy' | 'sut' | 'non' | 'konserva';
  group: THREE.Group;
  marker: THREE.Mesh;
  stockedGroup: THREE.Group;
  filled: boolean;
}

export interface SupermarketWorld {
  colliders: AABB[];
  cleanFloorSurfaces: CleanableSurface[];
  cleanWindowSurfaces: CleanableSurface[];
  shelfPoints: ShelfPoint[];
  restockBays: RestockBayRef[];
  deliveryCrates: DeliveryCrateRef[];
  // Key interactables
  lightSwitch: THREE.Group;
  lightSwitchLed: THREE.MeshStandardMaterial;
  // Physical world tool stands (player walks up and presses [E] to take / put back!)
  mopStandGroup: THREE.Group;
  mopStandProp: THREE.Group;
  squeegeeStandGroup: THREE.Group;
  squeegeeStandProp: THREE.Group;
  bucketGroup: THREE.Group;
  staffJournalMesh: THREE.Group;
  mirrorShadow: THREE.Mesh;
  trashBagProp: THREE.Group;
  dumpsterGroup: THREE.Group;
  cashRegister: THREE.Group;
  scannerLaser: THREE.Mesh;
  counterBeltItems: THREE.Group;
  rulesBoard: THREE.Mesh;
  phoneGroup: THREE.Group;
  phoneLedMat: THREE.MeshStandardMaterial;
  // v2.5 Interactive Counter & Anomaly Props (Microwave, UV Detector, FM Radio, Anomaly Fridge Door)
  microwaveGroup: THREE.Group;
  uvDetectorGroup: THREE.Group;
  radioGroup: THREE.Group;
  anomalyFridgeDoorPivot: THREE.Group;
  // v3.0 Expanded World Doors & Interactive Props (Manager Office, Walk-In Freezer, West Alley & Bigger Street!)
  officeDoorPivot: THREE.Group;
  freezerDoorPivot: THREE.Group;
  officePcGroup: THREE.Group;
  officeSafeGroup: THREE.Group;
  officeSafeDoor: THREE.Group;
  directorContractMesh: THREE.Group;
  freezerValveGroup: THREE.Group;
  payphoneGroup: THREE.Group;
  coffeeMachineGroup: THREE.Group;
  payTerminalGroup: THREE.Group;
  generatorGroup: THREE.Group;
  alleyGateGroup: THREE.Group;
  cctvMonitorGroup: THREE.Group;
  cctvScreenMat: THREE.MeshBasicMaterial;
  cctvCameras: THREE.PerspectiveCamera[];
  cctvLedMats: THREE.MeshStandardMaterial[];
  // 3-Breaker Electrical Fuse Box
  fuseBreakers: THREE.Mesh[];
  fuseLedMats: THREE.MeshStandardMaterial[];
  fusePointLight: THREE.PointLight;
  // Doors (Front glass + Back steel + Interior swinging)
  frontDoorPivot: THREE.Group;
  frontDoorLockGroup: THREE.Group;
  frontDoorBolt: THREE.Mesh;
  frontDoorSignMat: THREE.MeshStandardMaterial;
  backDoorPivot: THREE.Group;
  backDoorLockGroup: THREE.Group;
  backDoorBolt: THREE.Mesh;
  stockDoorPivot: THREE.Group;
  staffDoorPivot: THREE.Group;
  // Night Delivery Van (Gazel / Damas)
  deliveryVanGroup: THREE.Group;
  vanHeadlightMat: THREE.MeshStandardMaterial;
  vanHazardMat: THREE.MeshStandardMaterial;
  // Police cruiser emergency lights (Secret 02 Ending!)
  policeLightRed: THREE.PointLight;
  policeLightBlue: THREE.PointLight;
  // Lighting & Neon
  neonSignMat: THREE.MeshStandardMaterial;
  // Methods
  setPowerState: (shopLightsOn: boolean, powerAlive: boolean, flicker?: number) => void;
  setDoorLockState: (door: 'front' | 'back', locked: boolean, custom: CustomTexturePack) => void;
  setDawnBlend: (t: number) => void;
  setVanVisible: (visible: boolean) => void;
  setMicrowaveVisual: (running: boolean, hasSomsa: boolean, creepy: boolean, dt?: number) => void;
  setUvLightOn: (on: boolean) => void;
  setRadioOn: (on: boolean, creepy?: boolean) => void;
  setWantedPosterCreepy: (creepy: boolean, custom: CustomTexturePack) => void;
  setAnomalyFridgeOpen: (open: boolean) => void;
  setOfficeSafeOpen: (open: boolean) => void;
  setGeneratorActive: (active: boolean) => void;
  setFreezerTurbo: (turbo: boolean) => void;
  setShadowQuality: (high: boolean) => void;
  highlightRestockBay: (crateKey: 'choy' | 'sut' | 'non' | 'konserva' | null) => void;
  triggerCarStalkStop: (durationSec?: number) => void;
  isCarStalking: () => boolean;
  updateRain: (dt: number) => void;
  updateTraffic: (dt: number, elapsed: number) => void;
  getTrafficAudioStates: () => Array<{ x: number; y: number; z: number; vx: number }>;
  updateWallClock: (shiftMinutes: number) => void;
  updateDoors: (
    dt: number,
    doors: {
      frontOpen: boolean;
      backOpen: boolean;
      stockOpen: boolean;
      staffOpen: boolean;
      officeOpen: boolean;
      freezerOpen: boolean;
    },
    frontLocked: boolean,
    backLocked: boolean,
    npcFrontOpen: boolean
  ) => void;
  updatePoliceLights: (elapsed: number, active: boolean) => void;
}

const productGeoCache: Record<string, THREE.BufferGeometry> = {};
const productMatCache = new WeakMap<CustomTexturePack, Partial<Record<ProductKey, THREE.MeshLambertMaterial>>>();

function getProductGeoAndMat(
  key: ProductKey,
  custom: CustomTexturePack
): { geo: THREE.BufferGeometry; mat: THREE.MeshLambertMaterial } {
  let packMats = productMatCache.get(custom);
  if (!packMats) {
    packMats = {};
    productMatCache.set(custom, packMats);
  }
  let mat = packMats[key];
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ map: custom.products[key] });
    packMats[key] = mat;
  }

  let geoKey = 'box';
  if (key === 'suv' || key === 'limonad') geoKey = 'bottle';
  else if (key === 'konserva') geoKey = 'can';
  else if (key === 'non') geoKey = 'loaf';

  let geo = productGeoCache[geoKey];
  if (!geo) {
    if (geoKey === 'bottle') geo = new THREE.CylinderGeometry(0.055, 0.06, 0.28, 10);
    else if (geoKey === 'can') geo = new THREE.CylinderGeometry(0.066, 0.066, 0.15, 10);
    else if (geoKey === 'loaf') geo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12);
    else geo = new THREE.BoxGeometry(0.14, 0.22, 0.1);
    productGeoCache[geoKey] = geo;
  }
  return { geo, mat };
}

export function makeProductMesh(key: ProductKey, custom: CustomTexturePack): THREE.Mesh {
  const { geo, mat } = getProductGeoAndMat(key, custom);
  const mesh = new THREE.Mesh(geo, mat);
  if (key === 'non') mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function buildSupermarketWorld(
  scene: THREE.Scene,
  assets: LoadedAssets,
  custom: CustomTexturePack
): SupermarketWorld {
  const colliders: AABB[] = [];
  const mats = assets.materials;

  scene.background = new THREE.Color(0x060b14);
  scene.fog = new THREE.FogExp2(0x070d16, 0.018);

  // Crisp moody night-shift hemisphere ambient bounce (sharp & readable, zero white hospital washout!)
  const ambientLight = new THREE.HemisphereLight(0xc2d8ec, 0x5c6670, 0.78);
  scene.add(ambientLight);

  // Soft dawn sun (activates on Good Ending)
  const dawnLight = new THREE.DirectionalLight(0xffcb8a, 0);
  dawnLight.position.set(6, 12, 18);
  scene.add(dawnLight);

  const sharedUnitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const shadowCasterMeshes: THREE.Mesh[] = [];
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = false,
    parent: THREE.Object3D = scene
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(sharedUnitBoxGeo, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (collide) {
      colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
      shadowCasterMeshes.push(mesh);
    }
    return mesh;
  };

  const H = 3.6;
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x2c363e });
  const shelfMetalMat = new THREE.MeshLambertMaterial({ color: 0x7e888e });

  // =========================================================================
  // 1. FLOORS, CEILINGS & WALLS FOR ALL 6 ZONES
  //    Main Shop:   X [-8..8],   Z [-6..6]
  //    Staff Room:  X [-8..-2.5], Z [-12.5..-6]
  //    Stockroom:   X [-2.5..8], Z [-13.5..-6]
  //    Front Yard:  X [-16..16], Z [6..18] (walkable to Z = 12.5!)
  //    Back Dock:   X [-6..10],  Z [-20..-13.5] (walkable to Z = -17.2!)
  // =========================================================================
  const shopFloor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), mats.dirtyTiles);
  shopFloor.rotation.x = -Math.PI / 2;
  shopFloor.receiveShadow = true;
  scene.add(shopFloor);

  const backFloorMat = mats.concreteWall.clone();
  backFloorMat.color.setHex(0x747c7a);
  const backFloor = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 7.8), backFloorMat);
  backFloor.rotation.x = -Math.PI / 2;
  backFloor.position.set(0, 0, -9.8);
  backFloor.receiveShadow = true;
  scene.add(backFloor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 20), mats.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, -3.7);
  scene.add(ceiling);

  // Outer West Wall (X = -8.14) — Split cleanly for Manager's Office doorway Z [-10.0 .. -8.4]!
  addBox(0.28, H, 2.65, -8.14, H / 2, -11.325, mats.damagedPlaster, true);
  addBox(0.28, H, 14.55, -8.14, H / 2, -1.125, mats.damagedPlaster, true);
  addBox(0.28, 1.15, 1.8, -8.14, H - 0.57, -9.2, mats.damagedPlaster, false);

  // Outer East Wall (X = +8.14) — Split cleanly for Walk-In Cold Freezer doorway Z [-11.2 .. -9.4]!
  addBox(0.28, H, 2.45, 8.14, H / 2, -12.425, mats.damagedPlaster, true);
  addBox(0.28, H, 15.55, 8.14, H / 2, -1.625, mats.damagedPlaster, true);
  addBox(0.28, 1.15, 2.0, 8.14, H - 0.57, -10.3, mats.damagedPlaster, false);

  // Divider between Shop & Back rooms at Z = -6.0
  // Doorway 1 (Staff Room): X [-5.3..-3.7]  |  Doorway 2 (Stockroom): X [2.5..4.3]
  addBox(2.9, H, 0.26, -6.75, H / 2, -6.0, mats.damagedPlaster, true); // -8.2..-5.3
  addBox(6.2, H, 0.26, -0.6, H / 2, -6.0, mats.damagedPlaster, true);  // -3.7..2.5
  addBox(3.9, H, 0.26, 6.25, H / 2, -6.0, mats.damagedPlaster, true);  // 4.3..8.2
  addBox(1.8, 1.15, 0.26, -4.5, H - 0.57, -6.0, mats.damagedPlaster, false);
  addBox(2.0, 1.15, 0.26, 3.4, H - 0.57, -6.0, mats.damagedPlaster, false);

  // Divider between Staff Room & Stockroom at X = -2.5 (Z: -13.5..-6.0)
  addBox(0.26, H, 7.6, -2.5, H / 2, -9.8, mats.concreteWall, true);
  // Back wall of Staff Room (Z = -12.5, X: -8.2..-2.4)
  addBox(5.9, H, 0.26, -5.3, H / 2, -12.5, mats.concreteWall, true);

  // Back wall of Stockroom at Z = -13.5 with Back Steel Delivery Door gap X [1.7..3.5]
  addBox(4.3, H, 0.28, -0.45, H / 2, -13.5, mats.concreteWall, true); // -2.6..1.7
  addBox(4.7, H, 0.28, 5.85, H / 2, -13.5, mats.concreteWall, true);  // 3.5..8.2
  addBox(2.0, 1.1, 0.28, 2.6, H - 0.55, -13.5, mats.concreteWall, false);

  // Signs above interior & back doorways
  const addWallSign = (tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshLambertMaterial({ map: tex })
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };
  addWallSign(custom.staffRoomSign, 1.4, 0.42, -4.5, 2.75, -5.85, 0);
  addWallSign(custom.stockroomSign, 1.5, 0.45, 3.4, 2.75, -5.85, 0);
  addWallSign(custom.backDoorSign, 1.45, 0.45, 2.6, 2.75, -13.34, 0);

  // Swinging Interior Doors (Staff Room, Stockroom, Manager Office & Walk-In Cold Freezer — manual [E]!)
  let staffDoorOpenState = false;
  let stockDoorOpenState = false;
  let officeDoorOpenState = false;
  let freezerDoorOpenState = false;
  colliders.push({ minX: -5.32, maxX: -3.68, minZ: -6.16, maxZ: -5.84, active: () => !staffDoorOpenState });
  colliders.push({ minX: 2.48, maxX: 4.32, minZ: -6.16, maxZ: -5.84, active: () => !stockDoorOpenState });
  colliders.push({ minX: -8.32, maxX: -7.94, minZ: -10.02, maxZ: -8.38, active: () => !officeDoorOpenState });
  colliders.push({ minX: 7.94, maxX: 8.32, minZ: -11.22, maxZ: -9.38, active: () => !freezerDoorOpenState });

  const doorWoodMat = mats.plywood.clone();
  doorWoodMat.color.setHex(0x6b5644);
  const makeInteriorDoor = (hx: number, hz: number, w: number): THREE.Group => {
    const piv = new THREE.Group();
    piv.position.set(hx, 0, hz);
    addBox(w, 2.4, 0.08, w / 2, 1.2, 0, doorWoodMat, false, piv);
    addBox(0.14, 0.05, 0.16, w - 0.16, 1.06, 0, frameMat, false, piv);
    scene.add(piv);
    return piv;
  };
  const staffDoorPivot = makeInteriorDoor(-5.3, -6.0, 1.56);
  const stockDoorPivot = makeInteriorDoor(2.52, -6.0, 1.74);

  // Manager's Office wooden door (X = -8.08, doorway Z [-10.0..-8.4])
  const officeDoorPivot = new THREE.Group();
  officeDoorPivot.position.set(-8.08, 0, -10.0);
  addBox(0.08, 2.4, 1.56, 0, 1.2, 0.78, doorWoodMat, false, officeDoorPivot);
  addBox(0.16, 0.05, 0.14, 0, 1.06, 1.4, frameMat, false, officeDoorPivot);
  scene.add(officeDoorPivot);

  // Heavy insulated steel Walk-In Freezer door (X = +8.08, doorway Z [-11.2..-9.4])
  const freezerDoorPivot = new THREE.Group();
  freezerDoorPivot.position.set(8.08, 0, -11.2);
  const freezerSteelMat = new THREE.MeshLambertMaterial({ color: 0xa6bcc7 });
  addBox(0.12, 2.42, 1.76, 0, 1.21, 0.88, freezerSteelMat, false, freezerDoorPivot);
  addBox(0.22, 0.34, 0.08, -0.06, 1.12, 1.56, frameMat, false, freezerDoorPivot);
  scene.add(freezerDoorPivot);

  addWallSign(custom.officeSign, 1.45, 0.44, -7.96, 2.75, -9.2, Math.PI / 2);
  addWallSign(custom.freezerSign, 1.55, 0.46, 7.96, 2.75, -10.3, -Math.PI / 2);

  // =========================================================================
  // 1B. ZONE 7: DIREKTOR XONASI (Manager's Office — X [-13.8..-8.0], Z [-12.5..-6.0])
  // =========================================================================
  const officeFloorMat = mats.plywood.clone();
  officeFloorMat.color.setHex(0xb89674);
  const officeFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 6.6), officeFloorMat);
  officeFloor.rotation.x = -Math.PI / 2;
  officeFloor.position.set(-10.9, 0.004, -9.25);
  scene.add(officeFloor);

  const officeCeiling = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.8), mats.ceiling);
  officeCeiling.rotation.x = Math.PI / 2;
  officeCeiling.position.set(-10.9, H, -9.25);
  scene.add(officeCeiling);
  // Crisp overhead office lamp strip (wired into setPowerState so blackout turns it off!)
  const officeLampMat = new THREE.MeshBasicMaterial({ color: 0xffecc8 });
  addBox(1.5, 0.06, 0.24, -10.9, H - 0.08, -9.2, officeLampMat, false);

  addBox(0.28, H, 6.8, -13.94, H / 2, -9.25, mats.concreteWall, true); // West outer wall
  addBox(6.1, H, 0.28, -10.95, H / 2, -12.64, mats.concreteWall, true); // North outer wall
  addBox(6.1, H, 0.28, -10.95, H / 2, -5.86, mats.concreteWall, true); // South outer wall

  // Executive Desk + Glowing 2004 CRT Computer (interactive [E]!)
  const deskWoodMat = mats.plywood.clone();
  deskWoodMat.color.setHex(0x966e4a);
  addBox(1.05, 0.82, 1.95, -12.55, 0.41, -9.2, deskWoodMat, true);
  const officePcGroup = new THREE.Group();
  officePcGroup.position.set(-12.52, 0.82, -9.15);
  officePcGroup.rotation.y = Math.PI / 2;
  const pcBeigeMat = new THREE.MeshLambertMaterial({ color: 0xd6d1c2 });
  addBox(0.46, 0.38, 0.4, 0, 0.22, 0, pcBeigeMat, false, officePcGroup);
  addBox(0.44, 0.03, 0.16, 0, 0.02, 0.34, pcBeigeMat, false, officePcGroup); // keyboard
  const pcScreenMat = new THREE.MeshBasicMaterial({ map: custom.officePcScreen });
  const pcScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.28), pcScreenMat);
  pcScreen.position.set(0, 0.23, 0.205);
  officePcGroup.add(pcScreen);
  scene.add(officePcGroup);

  // Executive Chair + Filing Cabinet + Bookshelf
  addBox(0.56, 0.96, 0.56, -13.28, 0.48, -9.2, frameMat, true);
  addBox(0.62, 1.45, 0.72, -13.42, 0.725, -11.75, shelfMetalMat, true);
  addBox(1.6, 2.05, 0.45, -10.9, 1.025, -6.28, deskWoodMat, true);

  // Metal Wall Safe on North Office Wall (interactive [E] — holds Boss's Secret Note!)
  const officeSafeGroup = new THREE.Group();
  officeSafeGroup.position.set(-10.55, 1.38, -12.3);
  addBox(0.66, 0.66, 0.42, 0, 0, 0, frameMat, false, officeSafeGroup);
  const officeSafeDoor = new THREE.Group();
  officeSafeDoor.position.set(-0.31, 0, 0.21);
  addBox(0.62, 0.62, 0.04, 0.31, 0, 0, shelfMetalMat, false, officeSafeDoor);
  const safeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), frameMat);
  safeDial.rotation.x = Math.PI / 2;
  safeDial.position.set(0.44, 0, 0.03);
  officeSafeDoor.add(safeDial);
  officeSafeGroup.add(officeSafeDoor);
  const safeNote = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xf4e4b5 })
  );
  safeNote.position.set(0, -0.08, 0.12);
  officeSafeGroup.add(safeNote);
  scene.add(officeSafeGroup);

  // Director's Employment Contract lying on the desk (interactive [E] — 500 000 so'm profit -> 150 000 bonus!)
  const directorContractMesh = new THREE.Group();
  directorContractMesh.position.set(-12.5, 0.826, -9.92);
  const contractPaper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.45),
    new THREE.MeshBasicMaterial({ map: custom.directorContract })
  );
  contractPaper.rotation.x = -Math.PI / 2;
  contractPaper.rotation.z = -0.16;
  directorContractMesh.add(contractPaper);
  const contractPen = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), frameMat);
  contractPen.rotation.set(Math.PI / 2, 0, 0.5);
  contractPen.position.set(0.26, 0.012, 0.1);
  directorContractMesh.add(contractPen);
  scene.add(directorContractMesh);

  // =========================================================================
  // 1C. ZONE 8: MUZLATKICH XONASI (Walk-In Cold Freezer — X [8.0..13.4], Z [-13.5..-6.5])
  // =========================================================================
  const freezerWallMat = new THREE.MeshLambertMaterial({ color: 0xc2d8e4 });
  const freezerFloorMat = new THREE.MeshLambertMaterial({ color: 0x8ea6b5 });
  const freezerFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 7.1), freezerFloorMat);
  freezerFloor.rotation.x = -Math.PI / 2;
  freezerFloor.position.set(10.75, 0.004, -10.0);
  scene.add(freezerFloor);

  const freezerCeiling = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 7.2), freezerWallMat);
  freezerCeiling.rotation.x = Math.PI / 2;
  freezerCeiling.position.set(10.75, H, -10.0);
  scene.add(freezerCeiling);
  const freezerLampMat = new THREE.MeshBasicMaterial({ color: 0x8ce8ff });
  addBox(0.24, 0.06, 2.2, 10.7, H - 0.08, -10.0, freezerLampMat, false);

  addBox(0.28, H, 7.2, 13.54, H / 2, -10.0, freezerWallMat, true); // East outer wall
  addBox(5.6, H, 0.28, 10.75, H / 2, -13.64, freezerWallMat, true); // North outer wall
  addBox(5.6, H, 0.28, 10.75, H / 2, -6.36, freezerWallMat, true); // South outer wall

  // Open Cold Storage Metal Racks + Frosted Blue/White Crates clearly visible on shelves!
  const frostCrateMat = new THREE.MeshLambertMaterial({ color: 0x3b86c4 });
  const iceBoxMat = new THREE.MeshLambertMaterial({ color: 0xe6f4fc });
  [
    [12.75, -12.1],
    [12.75, -8.1]
  ].forEach(([rx, rz]) => {
    colliders.push({ minX: rx - 0.45, maxX: rx + 0.45, minZ: rz - 1.25, maxZ: rz + 1.25 });
    // 4 upright corner steel posts
    [
      [-0.36, -1.16],
      [0.36, -1.16],
      [-0.36, 1.16],
      [0.36, 1.16]
    ].forEach(([px, pz]) => addBox(0.06, 2.25, 0.06, rx + px, 1.125, rz + pz, frameMat, false));
    // 3 open horizontal shelf planks + stacked frosty crates!
    for (let lvl = 0; lvl < 3; lvl++) {
      const sy = 0.16 + lvl * 0.68;
      addBox(0.8, 0.05, 2.38, rx, sy, rz, shelfMetalMat, false);
      addBox(0.62, 0.42, 0.72, rx - 0.04, sy + 0.24, rz - 0.62, lvl % 2 === 0 ? frostCrateMat : iceBoxMat, false);
      addBox(0.62, 0.42, 0.72, rx - 0.04, sy + 0.24, rz + 0.56, lvl % 2 === 0 ? iceBoxMat : frostCrateMat, false);
    }
  });

  // Interactive Cold Room Temperature Valve on North Freezer Wall
  const freezerValveGroup = new THREE.Group();
  freezerValveGroup.position.set(10.6, 1.48, -13.38);
  addBox(0.32, 0.42, 0.14, 0, 0, 0, frameMat, false, freezerValveGroup);
  const valveWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.022, 6, 12),
    new THREE.MeshLambertMaterial({ color: 0xd93838 })
  );
  valveWheel.position.set(0, -0.04, 0.11);
  freezerValveGroup.add(valveWheel);
  const freezerGaugeMat = new THREE.MeshBasicMaterial({ color: 0x6ee8ff });
  const freezerGauge = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), freezerGaugeMat);
  freezerGauge.position.set(0, 0.12, 0.075);
  freezerValveGroup.add(freezerGauge);
  scene.add(freezerValveGroup);

  // =========================================================================
  // 2. FRONT VITRINE STOREFRONT (Z = +6.0) + 2 HUGE WIPEABLE WINDOWS + MANUAL [E] DOOR
  // =========================================================================
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xb6dcf0,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Knee walls under storefront windows (Door gap X [-1.0..1.0])
  addBox(7.2, 0.72, 0.26, -4.6, 0.36, 6.0, mats.damagedPlaster, true);
  addBox(7.2, 0.72, 0.26, 4.6, 0.36, 6.0, mats.damagedPlaster, true);
  // Colliders across the glass windows ONLY (leaving entrance door X [-1.0..1.0] walkable ONLY when opened with [E]!)
  colliders.push({ minX: -8.2, maxX: -1.0, minZ: 5.82, maxZ: 6.18 });
  colliders.push({ minX: 1.0, maxX: 8.2, minZ: 5.82, maxZ: 6.18 });

  // Dynamic Front Door Collider (blocks player whenever CLOSED or LOCKED!)
  let frontDoorLockedState = false;
  let frontDoorOpenState = false;
  colliders.push({
    minX: -1.02,
    maxX: 1.02,
    minZ: 5.82,
    maxZ: 6.18,
    active: () => frontDoorLockedState || !frontDoorOpenState
  });

  // Top header & mullions
  addBox(16.6, 0.65, 0.3, 0, H - 0.32, 6.0, frameMat, false);
  [-7.95, -4.5, -1.02, 1.02, 4.5, 7.95].forEach((mx) => {
    addBox(0.14, H, 0.22, mx, H / 2, 6.0, frameMat, false);
  });

  // Base transparent storefront glass panes + realistic scrolling exterior rain streaks + window sills!
  const rainFlowMat = new THREE.MeshBasicMaterial({
    map: custom.rainGlassFlow,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  [-6.22, -2.76, 2.76, 6.22].forEach((gx) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.38, 2.25), glassMat);
    pane.position.set(gx, 1.85, 6.0);
    pane.rotation.y = Math.PI;
    scene.add(pane);

    const rainOverlay = new THREE.Mesh(new THREE.PlaneGeometry(3.36, 2.22), rainFlowMat);
    rainOverlay.position.set(gx, 1.85, 6.03);
    rainOverlay.rotation.y = Math.PI;
    scene.add(rainOverlay);

    // Realistic brushed dark aluminum interior window sill ledge
    addBox(3.42, 0.06, 0.34, gx, 0.74, 5.95, frameMat, false);
  });

  // Rubber Welcome Mat ("XUSH KELIBSIZ") inside front entrance door
  const welcomeMat = new THREE.Mesh(
    new THREE.PlaneGeometry(1.72, 0.88),
    new THREE.MeshStandardMaterial({ map: custom.welcomeMatTex, roughness: 0.92 })
  );
  welcomeMat.rotation.x = -Math.PI / 2;
  welcomeMat.position.set(0, 0.008, 5.28);
  scene.add(welcomeMat);

  // PHYSICAL WINDOW CLEANING STAND right beside front vitrine ((-1.68, 0, 5.38))
  const squeegeeStandGroup = new THREE.Group();
  squeegeeStandGroup.position.set(-1.68, 0, 5.38);
  addBox(0.58, 0.72, 0.42, 0, 0.36, 0, frameMat, false, squeegeeStandGroup);
  const squeegeeStandProp = new THREE.Group();
  if (assets.models.allPurposeCleaner) {
    const sp = cloneNormalizedModel(assets.models.allPurposeCleaner, 0.28);
    sp.position.set(-0.12, 0.72, 0);
    squeegeeStandProp.add(sp);
  }
  const standSqMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd0, roughness: 0.25, metalness: 0.85 });
  const standSqBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.02), standSqMat);
  standSqBar.position.set(0.12, 0.74, 0.06);
  const standSqGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.018, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.7 })
  );
  standSqGrip.rotation.x = Math.PI / 2;
  standSqGrip.position.set(0.12, 0.74, -0.04);
  squeegeeStandProp.add(standSqBar, standSqGrip);
  squeegeeStandGroup.add(squeegeeStandProp);
  scene.add(squeegeeStandGroup);
  colliders.push({ minX: -2.02, maxX: -1.34, minZ: 5.12, maxZ: 5.65 });

  // 2 HUGE WIPEABLE VITRINE WINDOWS (DynamicCleanSurface — player literally wipes fog/handprints with [3] Squeegee!)
  const winLeft = new CleanableSurface('win-left', 'window', 'Chap vitrina oynasi', 3.25, 2.1);
  winLeft.mesh.position.set(-2.76, 1.85, 5.93);
  winLeft.mesh.rotation.y = Math.PI;
  scene.add(winLeft.mesh);

  const winRight = new CleanableSurface('win-right', 'window', "O'ng vitrina oynasi", 3.25, 2.1);
  winRight.mesh.position.set(2.76, 1.85, 5.93);
  winRight.mesh.rotation.y = Math.PI;
  scene.add(winRight.mesh);
  const cleanWindowSurfaces = [winLeft, winRight];

  // Lockable Front Glass Entrance Door (hinge at X = -0.96, Z = 6.0)
  const frontDoorPivot = new THREE.Group();
  frontDoorPivot.position.set(-0.96, 0, 6.0);
  addBox(1.92, 0.12, 0.08, 0.96, 2.86, 0, frameMat, false, frontDoorPivot);
  addBox(1.92, 0.32, 0.08, 0.96, 0.16, 0, frameMat, false, frontDoorPivot);
  addBox(0.1, 2.9, 0.08, 0.05, 1.45, 0, frameMat, false, frontDoorPivot);
  addBox(0.1, 2.9, 0.08, 1.87, 1.45, 0, frameMat, false, frontDoorPivot);
  const fDoorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 2.42), glassMat);
  fDoorGlass.position.set(0.96, 1.54, 0);
  fDoorGlass.rotation.y = Math.PI;
  frontDoorPivot.add(fDoorGlass);

  const frontDoorSignMat = new THREE.MeshStandardMaterial({
    map: custom.doorOpenSign,
    roughness: 0.45,
    emissive: new THREE.Color(0x164a32),
    emissiveIntensity: 0.55
  });
  const fDoorSign = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.25, 0.025), frontDoorSignMat);
  fDoorSign.position.set(0.96, 1.15, -0.05);
  frontDoorPivot.add(fDoorSign);

  // Front Door Handle on glass leaf
  addBox(0.06, 0.32, 0.16, 1.76, 1.08, 0, frameMat, false, frontDoorPivot);
  scene.add(frontDoorPivot);

  // Static Frame-Mounted Front Door Lock Switch (right beside door frame — never swings away!)
  const frontDoorLockGroup = new THREE.Group();
  frontDoorLockGroup.position.set(1.06, 1.18, 5.86);
  addBox(0.18, 0.34, 0.08, 0, 0, 0, frameMat, false, frontDoorLockGroup);
  const frontDoorBolt = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.06, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xe8ae3c, metalness: 0.85, roughness: 0.25 })
  );
  frontDoorBolt.position.set(-0.05, 0.04, -0.04);
  frontDoorLockGroup.add(frontDoorBolt);
  scene.add(frontDoorLockGroup);

  // Back Steel Delivery Door (hinge at X = 1.74, Z = -13.5) — starts LOCKED & CLOSED!
  let backDoorLockedState = true;
  let backDoorOpenState = false;
  colliders.push({
    minX: 1.7,
    maxX: 3.55,
    minZ: -13.68,
    maxZ: -13.32,
    active: () => backDoorLockedState || !backDoorOpenState
  });
  const backDoorPivot = new THREE.Group();
  backDoorPivot.position.set(1.74, 0, -13.5);
  const steelDoorMat = mats.rustyMetal.clone();
  steelDoorMat.color.setHex(0x495358);
  addBox(1.72, 2.46, 0.1, 0.86, 1.23, 0, steelDoorMat, false, backDoorPivot);
  addBox(0.08, 0.28, 0.18, 1.54, 1.1, 0, frameMat, false, backDoorPivot);
  scene.add(backDoorPivot);

  // Static Frame-Mounted Back Door Lock Switch (on right steel frame jamb!)
  const backDoorLockGroup = new THREE.Group();
  backDoorLockGroup.position.set(3.56, 1.18, -13.32);
  addBox(0.18, 0.34, 0.08, 0, 0, 0, frameMat, false, backDoorLockGroup);
  const backDoorBolt = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.06, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xe03c3c, metalness: 0.75, roughness: 0.3 })
  );
  backDoorBolt.position.set(0.06, 0.04, 0.04);
  backDoorLockGroup.add(backDoorBolt);
  scene.add(backDoorLockGroup);

  // =========================================================================
  // 3. 2x EXPANDED LIVING TASHKENT 2004 NIGHT DISTRICT:
  //    BOULEVARD (X [-20.5..20.5]), DARK WEST ALLEY (360° WRAP TO BACK DOCK!),
  //    APTEKA 24, TANDIR SOMSA 24, BUS STOP, INTERACTIVE PAYPHONE, COFFEE KIOSK & GENERATOR!
  // =========================================================================
  const frontAsphalt = new THREE.Mesh(new THREE.PlaneGeometry(110, 44), mats.wetAsphalt);
  frontAsphalt.rotation.x = -Math.PI / 2;
  frontAsphalt.position.set(0, -0.02, 26.0);
  frontAsphalt.receiveShadow = true;
  scene.add(frontAsphalt);

  // Dark West Alley Wet Asphalt Connecting Front Yard <-> Back Loading Dock!
  const westAlleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), mats.wetAsphalt);
  westAlleyFloor.rotation.x = -Math.PI / 2;
  westAlleyFloor.position.set(-14.5, -0.018, -5.5);
  scene.add(westAlleyFloor);

  // Raised wet concrete sidewalk apron (48m wide!) & road curb markings
  addBox(48, 0.1, 8.2, 0, 0.01, 10.1, mats.concreteWall, false);
  // Dashed white Chilonzor boulevard road lane markings
  const laneMat = new THREE.MeshLambertMaterial({ color: 0xcbd0cc });
  for (let lx = -36; lx <= 36; lx += 5.2) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), laneMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(lx, 0.01, 18.6);
    scene.add(dash);
  }

  // Expanded 360° Walkable Exterior Perimeter Colliders:
  // Front Street X [-20.2 .. +20.2], Z [6.0 .. 14.5] + West Alley X [-19.4 .. -14.2] connecting seamlessly to Back Dock!
  colliders.push({ minX: -20.8, maxX: -19.8, minZ: -18.2, maxZ: 15.0 }); // Full West chain-link perimeter fence
  colliders.push({ minX: 20.4, maxX: 21.4, minZ: 6.0, maxZ: 15.0 }); // East street end
  colliders.push({ minX: -21.0, maxX: 21.4, minZ: 14.4, maxZ: 15.4 }); // Boulevard curb rail

  // Chain-link fence posts along West Alley perimeter (X = -19.6)
  for (let fz = -17; fz <= 12; fz += 4.8) {
    addBox(0.12, 2.4, 0.12, -19.6, 1.2, fz, mats.rustyMetal, false);
  }
  addBox(0.06, 0.08, 30, -19.6, 2.35, -2.5, mats.rustyMetal, false);

  // Neighboring "APTEKA 24" Storefront East of Minimarket with Emerald Green Neon Cross (+)
  addBox(7.2, H + 0.5, 4.5, 11.8, (H + 0.5) / 2, 3.8, mats.concreteWall, true);
  addWallSign(custom.aptSign, 3.4, 1.05, 11.6, H - 0.1, 6.1, 0);
  const crossMat = new THREE.MeshBasicMaterial({ color: 0x26ff8c });
  addBox(0.76, 0.22, 0.12, 8.9, 2.75, 6.22, crossMat, false);
  addBox(0.22, 0.76, 0.12, 8.9, 2.75, 6.22, crossMat, false);

  // NEW Neighboring "TANDIR SOMSA • NONVOYXONA 24" Storefront further East (X = 18.8)
  addBox(6.8, H + 0.5, 4.5, 18.8, (H + 0.5) / 2, 3.8, mats.concreteWall, true);
  addWallSign(custom.somsaShopSign, 3.8, 1.15, 18.6, H - 0.05, 6.1, 0);
  const somsaWin = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.65),
    new THREE.MeshBasicMaterial({ color: 0x452d1a })
  );
  somsaWin.position.set(18.6, 1.65, 6.08);
  scene.add(somsaWin);

  // Distant Glowing "M • CHILONZOR METROSI" Pavilion Landmark on Far East Sidewalk (X = 22.8, Z = 10.6)
  const metroPav = new THREE.Group();
  metroPav.position.set(22.8, 0, 10.6);
  addBox(3.2, 2.9, 3.8, 0, 1.45, 0, frameMat, false, metroPav);
  const mSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.85),
    new THREE.MeshBasicMaterial({ map: custom.metroSign })
  );
  mSign.position.set(-1.62, 2.45, 0);
  mSign.rotation.y = -Math.PI / 2;
  metroPav.add(mSign);
  scene.add(metroPav);

  // NEW Interactive Outdoor Coffee & Gaz-Suv Vending Kiosk (X = 7.55, Z = 6.55)
  const coffeeMachineGroup = new THREE.Group();
  coffeeMachineGroup.position.set(7.55, 0, 6.55);
  addBox(0.95, 1.92, 0.74, 0, 0.96, 0, new THREE.MeshLambertMaterial({ color: 0x4a2f22 }), false, coffeeMachineGroup);
  const cfHeader = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.44),
    new THREE.MeshBasicMaterial({ map: custom.coffeeMachineSign })
  );
  cfHeader.position.set(0, 1.56, 0.38);
  const cfSlot = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.34), new THREE.MeshBasicMaterial({ color: 0x120d0a }));
  cfSlot.position.set(0, 0.86, 0.38);
  coffeeMachineGroup.add(cfHeader, cfSlot);
  scene.add(coffeeMachineGroup);
  colliders.push({ minX: 7.0, maxX: 8.1, minZ: 6.1, maxZ: 7.0 });

  // NEW Interactive 2004 Backup Generator in Dark West Alley (X = -18.2, Z = -3.5)
  const generatorGroup = new THREE.Group();
  generatorGroup.position.set(-18.2, 0, -3.5);
  addBox(1.5, 1.12, 2.1, 0, 0.56, 0, new THREE.MeshLambertMaterial({ color: 0x3f4e3c }), false, generatorGroup);
  addBox(0.14, 0.65, 0.14, -0.45, 1.38, -0.7, mats.rustyMetal, false, generatorGroup); // exhaust stack
  const genPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.45),
    new THREE.MeshBasicMaterial({ map: custom.generatorSign })
  );
  genPlate.position.set(0.76, 0.72, 0);
  genPlate.rotation.y = Math.PI / 2;
  const genLedMat = new THREE.MeshBasicMaterial({ color: 0xff9b26 });
  const genLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), genLedMat);
  genLed.position.set(0.78, 0.98, 0.65);
  generatorGroup.add(genPlate, genLed);
  scene.add(generatorGroup);
  colliders.push({ minX: -19.1, maxX: -17.3, minZ: -4.7, maxZ: -2.3 });

  // Alley wooden pallets, oil drum & PADLOCKED Back-Dock Security Gate (prevents bypassing Back Steel Door!)
  addBox(1.2, 0.18, 1.0, -14.8, 0.09, 2.2, mats.plywood, true);
  addBox(1.2, 0.18, 1.0, -14.8, 0.27, 2.2, mats.plywood, false);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 10), mats.rustyMetal);
  drum.position.set(-14.6, 0.44, -13.2);
  scene.add(drum);
  colliders.push({ minX: -14.94, maxX: -14.26, minZ: -13.54, maxZ: -12.86 });

  const alleyGateGroup = new THREE.Group();
  alleyGateGroup.position.set(-16.9, 0, -12.6);
  addBox(6.0, 0.12, 0.1, 0, 2.35, 0, mats.rustyMetal, false, alleyGateGroup);
  addBox(6.0, 0.12, 0.1, 0, 1.15, 0, mats.rustyMetal, false, alleyGateGroup);
  addBox(6.0, 0.12, 0.1, 0, 0.15, 0, mats.rustyMetal, false, alleyGateGroup);
  for (let gx = -2.8; gx <= 2.81; gx += 0.4) {
    addBox(0.05, 2.35, 0.05, gx, 1.18, 0, mats.rustyMetal, false, alleyGateGroup);
  }
  const gateLock = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.2, 0.09),
    new THREE.MeshLambertMaterial({ color: 0xc92c28 })
  );
  gateLock.position.set(0, 1.15, 0.06);
  const gateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.5),
    new THREE.MeshLambertMaterial({ map: custom.alleyGateSign })
  );
  gateSign.position.set(0, 1.72, 0.07);
  const gateSignBack = gateSign.clone();
  gateSignBack.position.z = -0.07;
  gateSignBack.rotation.y = Math.PI;
  alleyGateGroup.add(gateLock, gateSign, gateSignBack);
  scene.add(alleyGateGroup);
  colliders.push({ minX: -19.9, maxX: -13.85, minZ: -12.8, maxZ: -12.4 });

  // Soviet Bus Stop ("AVTOBUS BEKATI • CHILONZOR") on East Sidewalk (X = 10.6, Z = 10.8)
  const busStop = new THREE.Group();
  busStop.position.set(10.6, 0, 10.8);
  addBox(3.4, 0.12, 1.5, 0, 2.45, 0, frameMat, false, busStop); // canopy roof
  addBox(3.2, 2.4, 0.08, 0, 1.2, -0.7, mats.rustyMetal, false, busStop); // back metal panel
  addBox(0.1, 2.45, 0.1, -1.6, 1.22, 0.65, frameMat, false, busStop);
  addBox(0.1, 2.45, 0.1, 1.6, 1.22, 0.65, frameMat, false, busStop);
  addBox(2.4, 0.12, 0.42, 0, 0.48, -0.32, mats.plywood, false, busStop); // wooden bench
  const busSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.56),
    new THREE.MeshBasicMaterial({ map: custom.busStopSign })
  );
  busSign.position.set(0, 2.02, -0.64);
  busStop.add(busSign);
  scene.add(busStop);
  colliders.push({ minX: 8.85, maxX: 12.35, minZ: 10.0, maxZ: 11.55 });

  // Interactive Post-Soviet Payphone Booth ("TAKSOFON • 02") on West Sidewalk (X = -10.2, Z = 10.2)
  const payphoneGroup = new THREE.Group();
  payphoneGroup.position.set(-10.2, 0, 10.2);
  addBox(1.1, 2.35, 0.08, 0, 1.18, -0.52, frameMat, false, payphoneGroup);
  addBox(0.08, 2.35, 1.1, -0.52, 1.18, 0, frameMat, false, payphoneGroup);
  addBox(0.08, 2.35, 1.1, 0.52, 1.18, 0, frameMat, false, payphoneGroup);
  addBox(1.16, 0.18, 1.16, 0, 2.42, 0, frameMat, false, payphoneGroup);
  addBox(0.32, 0.48, 0.22, 0, 1.38, -0.38, mats.rustyMetal, false, payphoneGroup);
  const ppSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.34),
    new THREE.MeshBasicMaterial({ map: custom.payphoneSign })
  );
  ppSign.position.set(0, 2.24, 0.55);
  payphoneGroup.add(ppSign);
  scene.add(payphoneGroup);
  colliders.push({ minX: -10.85, maxX: -9.55, minZ: 9.6, maxZ: 10.85 });

  // Tashkent Whitewashed Winter Trees (Oqlangan daraxt tanalari) along the expanded avenue curb!
  const whiteBarkMat = new THREE.MeshLambertMaterial({ color: 0xd6d9d5 });
  const upperBarkMat = new THREE.MeshLambertMaterial({ color: 0x3b322a });
  [-18.4, -12.2, -3.6, 4.4, 13.4, 19.2].forEach((tx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, 13.4);
    const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 1.45, 10), whiteBarkMat);
    lowerTrunk.position.y = 0.72;
    const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 2.6, 10), upperBarkMat);
    upperTrunk.position.y = 2.75;
    tree.add(lowerTrunk, upperTrunk);
    // Bare winter branches
    [
      [0.45, 3.8, 0.15, 0.55, -0.45],
      [-0.4, 3.6, -0.1, -0.5, 0.5],
      [0.15, 4.2, 0.4, 0.4, 0.3]
    ].forEach(([bx, by, bz, rx, rz]) => {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.065, 1.6, 7), upperBarkMat);
      br.position.set(bx, by, bz);
      br.rotation.set(rx, 0, rz);
      tree.add(br);
    });
    scene.add(tree);
  });

  // 3D Soviet 5-Story "Panelka" Apartment Block across the boulevard (Instanced windows = 2 draw calls instead of 60!)
  const panelka = new THREE.Group();
  panelka.position.set(0, 0, 29.5);
  const panelMat = mats.concreteWall.clone();
  panelMat.color.setHex(0x4b5359);
  addBox(34, 15, 6, 0, 7.5, 0, panelMat, false, panelka);
  const winGeo = new THREE.PlaneGeometry(1.5, 1.35);
  const litWinMat = new THREE.MeshBasicMaterial({ color: 0xffd284 });
  const dimWinMat = new THREE.MeshBasicMaterial({ color: 0x161f29 });
  const litPos: Array<[number, number]> = [];
  const dimPos: Array<[number, number]> = [];
  for (let floor = 0; floor < 5; floor++) {
    for (let col = 0; col < 12; col++) {
      const isLit = ((floor * 7 + col * 11) % 5 === 0) || (floor === 2 && col === 5);
      (isLit ? litPos : dimPos).push([-14.2 + col * 2.58, 2.4 + floor * 2.65]);
    }
  }
  const winDummy = new THREE.Object3D();
  const buildWinBatch = (coords: Array<[number, number]>, mat: THREE.Material) => {
    const inst = new THREE.InstancedMesh(winGeo, mat, coords.length);
    coords.forEach(([wx, wy], i) => {
      winDummy.position.set(wx, wy, -3.05);
      winDummy.rotation.set(0, Math.PI, 0);
      winDummy.scale.set(1, 1, 1);
      winDummy.updateMatrix();
      inst.setMatrixAt(i, winDummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    panelka.add(inst);
  };
  buildWinBatch(litPos, litWinMat);
  buildWinBatch(dimPos, dimWinMat);
  scene.add(panelka);

  // REAL Poly Haven Parked Covered Car on the west side of the rainy parking yard!
  if (assets.models.coveredCar) {
    const pc = cloneNormalizedByLength(assets.models.coveredCar, 4.35).group;
    pc.position.set(-11.2, 0, 7.6);
    pc.rotation.y = Math.PI / 2 - 0.12;
    scene.add(pc);
    colliders.push({ minX: -13.6, maxX: -8.9, minZ: 6.4, maxZ: 8.8 });
  }

  // 2 REAL 3D PBR PASSING NIGHT CARS (Khronos CarConcept.glb with real spinning wheels & emissive lamps!)
  interface TrafficCar {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    wheelRadius: number;
    dir: 1 | -1;
    speed: number;
    laneZ: number;
  }
  const trafficCars: TrafficCar[] = [];
  const makeTrafficCar = (
    tintHex: number | null,
    dir: 1 | -1,
    laneZ: number,
    startX: number,
    speed: number
  ): TrafficCar => {
    const cg = new THREE.Group();
    cg.position.set(startX, 0, laneZ);
    cg.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;

    const wheels: THREE.Object3D[] = [];

    if (assets.models.carConcept) {
      const norm = cloneNormalizedByLength(assets.models.carConcept, 4.55);

      // 1. Straighten showroom-turned front wheels & attach clean axle-centered spin pivots (excluding stationary BrakePads!)
      const wheelNodes: THREE.Object3D[] = [];
      norm.group.traverse((obj) => {
        if (/^Wheel(Front|Rear)(L|R)$/.test(obj.name)) {
          wheelNodes.push(obj);
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const origMat = mesh.material as THREE.MeshStandardMaterial;
          if (!origMat) return;
          const mName = `${mesh.name} ${origMat.name ?? ''}`;
          if (tintHex !== null && /body|paint|car|color1/i.test(mName)) {
            const clonedMat = origMat.clone();
            clonedMat.color.setHex(tintHex);
            mesh.material = clonedMat;
          } else if (/headlight/i.test(mName)) {
            const hlMat = origMat.clone();
            hlMat.color.setHex(0xfff5d6);
            hlMat.emissive = new THREE.Color(0xfff0c0);
            hlMat.emissiveIntensity = 3.8;
            mesh.material = hlMat;
          } else if (/taillight/i.test(mName)) {
            const tlMat = origMat.clone();
            tlMat.color.setHex(0xff2820);
            tlMat.emissive = new THREE.Color(0xff1e14);
            tlMat.emissiveIntensity = 3.4;
            mesh.material = tlMat;
          }
        }
      });

      for (const wNode of wheelNodes) {
        // Keep exact axle center position, remove showroom 30° steering turn so all 4 wheels roll straight!
        wNode.rotation.set(0, 0, 0);
        const spinPivot = new THREE.Group();
        spinPivot.name = `${wNode.name}_Spin`;
        const rotatingChildren = wNode.children.filter((ch) => !/brakepad/i.test(ch.name));
        for (const ch of rotatingChildren) {
          spinPivot.add(ch);
        }
        wNode.add(spinPivot);
        wheels.push(spinPivot);
      }

      cg.add(norm.group);
    } else {
      const cMat = new THREE.MeshStandardMaterial({ color: tintHex ?? 0x273545, roughness: 0.35, metalness: 0.55 });
      addBox(1.75, 0.7, 4.2, 0, 0.58, 0, cMat, false, cg);
      addBox(1.52, 0.58, 2.05, 0, 1.18, -0.15, cMat, false, cg);
    }

    // Headlight wet-asphalt glow pool on primary foreground car (emissive lamps handle far lane — saves 1 global PointLight!)
    if (dir === 1) {
      const carBeam = new THREE.PointLight(0xffe19c, 22, 22, 1.3);
      carBeam.position.set(0, 0.88, 3.6);
      cg.add(carBeam);
    }

    scene.add(cg);
    return { group: cg, wheels, wheelRadius: 0.34, dir, speed, laneZ };
  };
  // Single crisp passing CarConcept.glb cruising along the boulevard (alternates lane & paint on wrap -> cuts car tris in HALF!)
  trafficCars.push(makeTrafficCar(null, 1, 16.5, -10, 6.8));
  // Reusable per-car audio state cache — fields mutated in place each call, ZERO per-frame array/object allocation!
  const trafficAudioStates = trafficCars.map(() => ({ x: 0, y: 0.72, z: 0, vx: 0 }));

  // Back loading dock concrete apron — seamlessly connected to Dark West Alley!
  const backDockFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 16), mats.wetAsphalt);
  backDockFloor.rotation.x = -Math.PI / 2;
  backDockFloor.position.set(-4.5, -0.02, -20.5);
  backDockFloor.receiveShadow = true;
  scene.add(backDockFloor);
  colliders.push({ minX: 6.8, maxX: 7.6, minZ: -18.5, maxZ: -13.4 });
  colliders.push({ minX: -20.6, maxX: 7.8, minZ: -18.2, maxZ: -17.3 });

  // Huge Iconic "24/7 MINIMARKET • OZIQA • TOSHKENT" Neon Canopy Sign
  addBox(16.8, 0.56, 1.5, 0, H + 0.24, 6.7, frameMat, false);
  const neonSignMat = new THREE.MeshStandardMaterial({
    map: custom.neonSignColor,
    emissiveMap: custom.neonSignEmissive,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.85,
    roughness: 0.32
  });
  const neonBoard = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.38, 0.18), neonSignMat);
  neonBoard.position.set(0, H + 0.72, 7.48);
  scene.add(neonBoard);

  // Combined Neon Canopy + Entrance Porch Light (saves 1 PointLight across every pixel!)
  const neonLight = new THREE.PointLight(0xffad66, 13.5, 22, 1.25);
  neonLight.position.set(0, 3.35, 7.8);
  scene.add(neonLight);

  // Back Dock Security Floodlight
  const backDockLight = new THREE.PointLight(0xffc070, 7.5, 15, 1.35);
  backDockLight.position.set(2.6, 3.2, -14.8);
  scene.add(backDockLight);

  // 4 Authentic Low-Poly Post-Soviet Cobra-Head Streetlamps across the expanded boulevard + Dark West Alley!
  const streetLights: THREE.PointLight[] = [];
  const lampLensMat = new THREE.MeshBasicMaterial({ color: 0xffc872 });
  [
    [-16.2, 10.6, 0],
    [-6.8, 10.6, 0],
    [6.8, 10.6, 0],
    [16.8, 10.6, 0],
    [-19.1, -3.5, -Math.PI / 2]
  ].forEach(([sx, sz, ry]) => {
    const pole = new THREE.Group();
    pole.position.set(sx, 0, sz);
    pole.rotation.y = ry;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 5.6, 8), mats.rustyMetal);
    shaft.position.y = 2.8;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.25), frameMat);
    arm.position.set(0, 5.45, -0.5);
    arm.rotation.x = 0.18;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.56), frameMat);
    head.position.set(0, 5.56, -1.05);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.44), lampLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 5.49, -1.05);
    pole.add(shaft, arm, head, lens);
    scene.add(pole);
  });
  const avenueLight = new THREE.PointLight(0xffa442, 20.0, 32, 1.2);
  avenueLight.position.set(0, 5.4, 11.4);
  scene.add(avenueLight);
  streetLights.push(avenueLight);

  // Single alternating Police Cruiser Red/Blue Strobe Light (Secret 02 Ending — 1 PointLight instead of 2!)
  const policeLightRed = new THREE.PointLight(0xff1a1a, 0, 28, 1.15);
  policeLightRed.position.set(-2.2, 2.2, 12.2);
  scene.add(policeLightRed);
  const policeLightBlue = policeLightRed;

  // Green Soviet Outdoor Dumpster (Axlat konteyneri — player walks outside to toss trash bag!)
  const dumpsterGroup = new THREE.Group();
  dumpsterGroup.position.set(-6.2, 0, 8.6);
  const dumpMat = new THREE.MeshLambertMaterial({ color: 0x346446 });
  addBox(1.45, 1.05, 0.96, 0, 0.54, 0, dumpMat, false, dumpsterGroup);
  addBox(1.52, 0.08, 1.02, 0, 1.1, -0.06, frameMat, false, dumpsterGroup);
  scene.add(dumpsterGroup);
  colliders.push({ minX: -7.05, maxX: -5.35, minZ: 8.0, maxZ: 9.2 });

  // Tashkent 2004 Rainy Panelka Panoramic Vista cleanly behind the 3D Panelka (zero Z-clipping!)
  const vistaMat = new THREE.MeshBasicMaterial({
    map: custom.tashkentVista,
    color: new THREE.Color(0xd2dde8),
    fog: false
  });
  const vistaPlane = new THREE.Mesh(new THREE.PlaneGeometry(74, 28), vistaMat);
  vistaPlane.position.set(0, 9.5, 39.5);
  vistaPlane.rotation.y = Math.PI;
  scene.add(vistaPlane);

  // Realistic Thin Falling 3D Rain Streaks across Expanded Boulevard, Dark West Alley & Back Dock!
  const rainCount = 320;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 6);
  const rainVel = new Float32Array(rainCount);
  const sampleRainXZ = (i: number): [number, number] => {
    if (i >= 270) {
      // Dark West Alley (outside Manager Office & Shop West wall)
      return [-14.2 - Math.random() * 5.2, -16.5 + Math.random() * 22.5];
    }
    if (i >= 220) {
      // Back Loading Dock
      return [-16.0 + Math.random() * 23.0, -14.2 - Math.random() * 5.5];
    }
    // Expanded 42m Front Boulevard
    return [(Math.random() - 0.5) * 42, 6.6 + Math.random() * 14.5];
  };
  for (let i = 0; i < rainCount; i++) {
    const [rx, rz] = sampleRainXZ(i);
    const ry = Math.random() * 9.0;
    const len = 0.28 + Math.random() * 0.24;
    rainPos[i * 6] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.03;
    rainPos[i * 6 + 4] = ry - len;
    rainPos[i * 6 + 5] = rz;
    rainVel[i] = 8.5 + Math.random() * 4.5;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xb0cade, transparent: true, opacity: 0.34 });
  scene.add(new THREE.LineSegments(rainGeo, rainMat));

  // =========================================================================
  // 4. CEILING FLUORESCENTS (CONSOLIDATED POINT LIGHTS — ZERO CUBEMAP SHADOW LAG!)
  // =========================================================================
  const ceilingLights: THREE.PointLight[] = [];
  const fluorescentTubeMats: THREE.MeshStandardMaterial[] = [];
  const fixtureMat = new THREE.MeshLambertMaterial({ color: 0xd0d8da });

  // All 6 ceiling fixture meshes remain visually identical, powered by 3 wide-range PointLights + 1 checkout face key light!
  const shopFixtures: Array<[number, number]> = [
    [-4.5, 2.5],
    [0.8, 2.5],
    [5.2, 2.5],
    [-4.5, -2.5],
    [0.8, -2.5],
    [5.2, -2.5]
  ];
  shopFixtures.forEach(([fx, fz]) => {
    addBox(1.8, 0.08, 0.28, fx, H - 0.06, fz, fixtureMat, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xe3f7f2,
      emissive: new THREE.Color(0xd2f7ee),
      emissiveIntensity: 0.1
    });
    fluorescentTubeMats.push(tubeMat);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.05, 0.16), tubeMat);
    tube.position.set(fx, H - 0.11, fz);
    scene.add(tube);
  });

  [
    [-4.2, 2.4, 0xfff3e2, 19.0],  // Cashier, checkout faces & west half of shop
    [2.6, -0.6, 0xe0f7f2, 21.0]   // Center aisles, east aisles & beverage fridges
  ].forEach(([lx, lz, col, range]) => {
    const pt = new THREE.PointLight(col, 0, range, 1.18);
    pt.position.set(lx, H - 0.42, lz);
    scene.add(pt);
    ceilingLights.push(pt);
  });

  // Subtle warm start guide light before switches are flipped (reuses west shop light when off -> 0 extra PointLights!)
  const startGuideLight = ceilingLights[0];

  // Live Working Analog Wall Clock mounted on back shop wall above aisles!
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-0.6, 2.85, -5.84);
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0xece8da, roughness: 0.5 })
  );
  clockFace.rotation.x = Math.PI / 2;
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.022, 8, 24), frameMat);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.015), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  hourHand.position.set(0, 0.06, 0.03);
  const hourPivot = new THREE.Group();
  hourPivot.add(hourHand);
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.21, 0.015), new THREE.MeshBasicMaterial({ color: 0xaa1c1c }));
  minHand.position.set(0, 0.095, 0.036);
  const minPivot = new THREE.Group();
  minPivot.add(minHand);
  clockGroup.add(clockFace, clockRim, hourPivot, minPivot);
  scene.add(clockGroup);

  // Stockroom & Staff Room Poly Haven Hanging Industrial Lamps (1 unified back-zone PointLight!)
  const backLampMats: THREE.MeshStandardMaterial[] = [];
  const backLights: THREE.PointLight[] = [];
  [
    [-5.2, -9.2, 0xd8eef5],
    [1.0, -9.6, 0xffd088],
    [5.4, -9.6, 0xffd088]
  ].forEach(([lx, lz, col]) => {
    const x = lx as number;
    const z = lz as number;
    const c = col as number;
    if (assets.models.industrialLamp) {
      const lamp = cloneNormalizedModel(assets.models.industrialLamp, 0.72);
      lamp.position.set(x, H - 0.72, z);
      scene.add(lamp);
    } else {
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.18, 12, 1, true),
        new THREE.MeshLambertMaterial({ color: 0x4b565c, side: THREE.DoubleSide })
      );
      shade.position.set(x, H - 0.64, z);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.58, 6), frameMat);
      cord.position.set(x, H - 0.29, z);
      scene.add(shade, cord);
    }
    const bMat = new THREE.MeshStandardMaterial({
      color: c,
      emissive: new THREE.Color(c),
      emissiveIntensity: 0.15
    });
    backLampMats.push(bMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bMat);
    bulb.position.set(x, H - 0.75, z);
    scene.add(bulb);
  });
  const backUnifiedLight = new THREE.PointLight(0xffe4b8, 0, 22.0, 1.15);
  backUnifiedLight.position.set(-0.2, H - 0.85, -9.5);
  scene.add(backUnifiedLight);
  backLights.push(backUnifiedLight);

  // =========================================================================
  // 5. CASHIER COUNTER, REGISTER, 4-CAM CRT MONITOR, PHONE, RADIO, RULES, POSTERS
  // =========================================================================
  const counterMat = mats.plywood.clone();
  counterMat.color.setHex(0xa88a6b);
  const counterTopMat = new THREE.MeshLambertMaterial({ color: 0xe6e2d8 });
  const beltMat = new THREE.MeshLambertMaterial({ color: 0x282d32 });

  // Main Front Checkout Counter (X: -7.4..-3.4, Z: 2.95..3.85)
  addBox(4.0, 0.96, 0.88, -5.4, 0.48, 3.4, counterMat, true);
  addBox(4.1, 0.06, 0.96, -5.4, 0.99, 3.4, counterTopMat, false);
  // Dark rubber checkout belt on customer side
  addBox(1.8, 0.025, 0.56, -4.35, 1.03, 3.44, beltMat, false);

  // Side counter wing (X: -3.75..-3.05, Z: 1.1..3.1)
  addBox(0.72, 0.96, 1.95, -3.4, 0.48, 2.05, counterMat, true);
  addBox(0.8, 0.06, 2.02, -3.4, 0.99, 2.05, counterTopMat, false);

  // Poly Haven SchoolChair tucked neatly behind west end of counter (with collider!)
  if (assets.models.schoolChair) {
    const ch = cloneNormalizedModel(assets.models.schoolChair, 0.88);
    ch.position.set(-6.35, 0, 2.25);
    ch.rotation.y = 0.55;
    scene.add(ch);
    colliders.push({ minX: -6.62, maxX: -6.08, minZ: 1.98, maxZ: 2.52 });
  }
  // 1. Sleek 2004 LG-Style Microwave (Mikroto'lqinli pech) on West End of Counter!
  const microwaveGroup = new THREE.Group();
  microwaveGroup.position.set(-7.04, 1.02, 3.36);
  microwaveGroup.rotation.y = Math.PI;
  const mwBodyMat = new THREE.MeshLambertMaterial({ color: 0xe6e4dc });
  addBox(0.56, 0.34, 0.4, 0, 0.17, 0, mwBodyMat, false, microwaveGroup);
  addBox(0.35, 0.25, 0.025, -0.08, 0.17, 0.2, frameMat, false, microwaveGroup);
  const microwaveInteriorMat = new THREE.MeshBasicMaterial({ color: 0x161c20 });
  const mwGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.2), microwaveInteriorMat);
  mwGlass.position.set(-0.08, 0.17, 0.216);
  microwaveGroup.add(mwGlass);
  // Subtle rotating golden Toshkent Somsa silhouette visible through glass when heating
  const microwaveTurntable = new THREE.Group();
  microwaveTurntable.position.set(-0.08, 0.14, 0.22);
  const somsaMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.045, 3),
    new THREE.MeshLambertMaterial({ color: 0xd99b43 })
  );
  somsaMesh.rotation.x = Math.PI / 2;
  somsaMesh.scale.set(1.1, 0.65, 1.1);
  microwaveTurntable.add(somsaMesh);
  microwaveTurntable.visible = false;
  microwaveGroup.add(microwaveTurntable);
  const mwLcdMat = new THREE.MeshBasicMaterial({ map: custom.microwaveDisplay.texture });
  const mwLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.06), mwLcdMat);
  mwLcd.position.set(0.18, 0.24, 0.205);
  microwaveGroup.add(mwLcd);
  addBox(0.024, 0.18, 0.03, 0.075, 0.17, 0.215, shelfMetalMat, false, microwaveGroup);
  scene.add(microwaveGroup);

  // 2. Compact 2004 UV Counterfeit Banknote Detector beside Cash Register
  const uvDetectorGroup = new THREE.Group();
  uvDetectorGroup.position.set(-6.34, 1.02, 3.66);
  uvDetectorGroup.rotation.y = Math.PI;
  addBox(0.24, 0.04, 0.18, 0, 0.02, 0, frameMat, false, uvDetectorGroup);
  addBox(0.24, 0.14, 0.04, 0, 0.09, -0.07, frameMat, false, uvDetectorGroup);
  addBox(0.24, 0.03, 0.14, 0, 0.15, -0.02, frameMat, false, uvDetectorGroup);
  const uvBulbMat = new THREE.MeshBasicMaterial({ color: 0x3b2c5c });
  const uvBulb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.025), uvBulbMat);
  uvBulb.position.set(0, 0.13, -0.01);
  uvDetectorGroup.add(uvBulb);
  scene.add(uvDetectorGroup);

  // 3. Interactive 2004 Desktop FM Radio on Side Counter Wing
  const radioGroup = new THREE.Group();
  radioGroup.position.set(-3.38, 1.02, 2.86);
  radioGroup.rotation.y = -Math.PI / 2 + 0.25;
  addBox(0.28, 0.16, 0.12, 0, 0.08, 0, frameMat, false, radioGroup);
  const radioDialMat = new THREE.MeshBasicMaterial({ color: 0x26282a });
  const radioDial = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), radioDialMat);
  radioDial.position.set(-0.04, 0.1, 0.062);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.34, 6), shelfMetalMat);
  radioAnt.position.set(0.11, 0.28, -0.02);
  radioAnt.rotation.z = -0.22;
  radioGroup.add(radioDial, radioAnt);
  scene.add(radioGroup);

  // Cash Register + Live LCD Screen + Scanner Laser
  const cashRegister = new THREE.Group();
  cashRegister.position.set(-5.75, 1.02, 3.42);
  const regDark = new THREE.MeshLambertMaterial({ color: 0x363d42 });
  const regLight = new THREE.MeshLambertMaterial({ color: 0xd8d4c8 });
  addBox(0.58, 0.14, 0.48, 0, 0.07, 0, regDark, false, cashRegister);
  addBox(0.48, 0.25, 0.34, 0, 0.25, -0.02, regLight, false, cashRegister);
  const lcdFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshBasicMaterial({ map: custom.cashDisplay.texture })
  );
  lcdFront.position.set(0, 0.3, -0.2);
  lcdFront.rotation.set(0.32, Math.PI, 0);
  cashRegister.add(lcdFront);
  const scannerLaser = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.014, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0 })
  );
  scannerLaser.position.set(0.62, 0.14, 0.08);
  cashRegister.add(scannerLaser);
  scene.add(cashRegister);

  // Counter Belt Items Group (where current customer places scanned items!)
  const counterBeltItems = new THREE.Group();
  counterBeltItems.position.set(-4.45, 1.05, 3.44);
  scene.add(counterBeltItems);

  // "TUNGI SMENA QOIDALARI" Clipboard sitting right beside register!
  const rulesBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.02, 0.44),
    new THREE.MeshStandardMaterial({ map: custom.rulesClipboard, roughness: 0.72 })
  );
  rulesBoard.position.set(-6.4, 1.03, 3.32);
  rulesBoard.rotation.y = 0.22;
  scene.add(rulesBoard);

  // NEW Interactive 2004 Payment Terminal inside Front Right Storefront (X = 6.25, Z = 5.42)
  const payTerminalGroup = new THREE.Group();
  payTerminalGroup.position.set(6.25, 0, 5.42);
  payTerminalGroup.rotation.y = Math.PI;
  addBox(0.56, 1.56, 0.44, 0, 0.78, 0, new THREE.MeshLambertMaterial({ color: 0x1a476e }), false, payTerminalGroup);
  const ptScreenMat = new THREE.MeshBasicMaterial({ map: custom.payTerminalSign });
  const ptScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.34), ptScreenMat);
  ptScreen.position.set(0, 1.18, 0.228);
  payTerminalGroup.add(ptScreen);
  scene.add(payTerminalGroup);
  colliders.push({ minX: 5.9, maxX: 6.6, minZ: 5.12, maxZ: 5.75 });

  // Warm Glass Somsa Warmer Display Case right beside the Microwave on Cashier Counter
  const somsaWarmer = new THREE.Group();
  somsaWarmer.position.set(-7.56, 1.02, 3.36);
  addBox(0.36, 0.32, 0.34, 0, 0.16, 0, new THREE.MeshLambertMaterial({ color: 0x5c3e26 }), false, somsaWarmer);
  const swGlassMat = new THREE.MeshBasicMaterial({ color: 0xffc86e, transparent: true, opacity: 0.24 });
  const swGlass = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.32), swGlassMat);
  swGlass.position.y = 0.18;
  somsaWarmer.add(swGlass);
  const swSomsaMat = new THREE.MeshLambertMaterial({ color: 0xd4923a });
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.036, 3), swSomsaMat);
    sm.position.set((i % 2) * 0.12 - 0.06, 0.1, i < 2 ? -0.06 : 0.06);
    somsaWarmer.add(sm);
  }
  scene.add(somsaWarmer);

  // Landline Telephone on side counter wing
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-3.38, 1.02, 1.45);
  const phoneMat = new THREE.MeshLambertMaterial({ color: 0x31363a });
  addBox(0.24, 0.09, 0.26, 0, 0.045, 0, phoneMat, false, phoneGroup);
  addBox(0.08, 0.06, 0.28, -0.07, 0.11, 0, phoneMat, false, phoneGroup);
  const phoneLedMat = new THREE.MeshStandardMaterial({
    color: 0x330808,
    emissive: new THREE.Color(0xff1e1e),
    emissiveIntensity: 0
  });
  const pLed = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), phoneLedMat);
  pLed.position.set(0.07, 0.098, -0.07);
  phoneGroup.add(pLed);
  scene.add(phoneGroup);

  // Live 3D CRT 4-Cam CCTV Monitor on Counter Wing
  const cctvMonitorGroup = new THREE.Group();
  cctvMonitorGroup.position.set(-3.38, 1.02, 2.28);
  cctvMonitorGroup.rotation.y = -Math.PI / 2 + 0.3;
  const crtMat = new THREE.MeshLambertMaterial({ color: 0x454e50 });
  addBox(0.48, 0.4, 0.42, 0, 0.23, 0, crtMat, false, cctvMonitorGroup);
  addBox(0.28, 0.06, 0.28, 0, 0.03, 0, crtMat, false, cctvMonitorGroup);
  const cctvScreenMat = new THREE.MeshBasicMaterial({ color: 0x9cf8e0 });
  const crtScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.29), cctvScreenMat);
  crtScreen.position.set(0, 0.24, 0.215);
  cctvMonitorGroup.add(crtScreen);
  scene.add(cctvMonitorGroup);

  // Light Switch Panel on West Wall right behind counter (X = -7.96, Y = 1.46, Z = 2.1)
  const lightSwitch = new THREE.Group();
  lightSwitch.position.set(-7.96, 1.46, 2.1);
  lightSwitch.rotation.y = Math.PI / 2;
  addBox(0.28, 0.34, 0.05, 0, 0, 0, new THREE.MeshStandardMaterial({ color: 0xd9d4c5 }), false, lightSwitch);
  const swPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.25, 0.13),
    new THREE.MeshStandardMaterial({ map: custom.lightSwitchPlate })
  );
  swPlate.position.set(0, 0.08, 0.028);
  lightSwitch.add(swPlate);
  addBox(0.06, 0.09, 0.04, 0, -0.05, 0.035, new THREE.MeshStandardMaterial({ color: 0x222526 }), false, lightSwitch);
  const lightSwitchLed = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: new THREE.Color(0xff2b2b),
    emissiveIntensity: 2.0
  });
  const swLed = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), lightSwitchLed);
  swLed.position.set(0.085, -0.05, 0.035);
  lightSwitch.add(swLed);
  scene.add(lightSwitch);

  // Wall Posters: Living Wanted Flyers (x2 — can swap to creepy variant in Phase 3!), Calendar 2004, CCTV Sticker
  const wantedPosterMats: THREE.MeshLambertMaterial[] = [];
  const addWantedPoster = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const pMat = new THREE.MeshLambertMaterial({ map: custom.wantedPoster });
    wantedPosterMats.push(pMat);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pMat);
    pm.position.set(x, y, z);
    pm.rotation.y = ry;
    scene.add(pm);
  };
  addWantedPoster(0.6, 0.84, -7.96, 1.75, 3.6, Math.PI / 2);
  addWantedPoster(0.48, 0.68, -1.48, 1.62, 5.84, Math.PI);
  addWallSign(custom.calendar2004, 0.44, 0.62, -7.96, 1.72, 0.9, Math.PI / 2);
  addWallSign(custom.cctvSticker, 0.54, 0.22, 1.56, 1.75, 5.84, Math.PI);

  // =========================================================================
  // 6. 4 GLOWING GLASS FRIDGES (East Wall — 128 bottles in 1 InstancedMesh!) + BAKERY + ICE CREAM
  // =========================================================================
  const fridgeInteriorMats: THREE.MeshStandardMaterial[] = [];
  const fridgeBodyMat = new THREE.MeshLambertMaterial({ color: 0xeaf0f4 });
  const fridgeGlassMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  });
  const bottleCols = [0x1f82c4, 0x2f9948, 0xd43b2f, 0xe8a82e, 0x4b74c9, 0xe8e8e0];

  const bottleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.045, 0.048, 0.27, 8),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    4 * 4 * 8
  );
  const bDummy = new THREE.Object3D();
  const bColor = new THREE.Color();
  let bIdx = 0;

  // Hinged Glass Door on Beverage Fridge #2 (swings ajar eerily during Phase 3 Anomaly!)
  const anomalyFridgeDoorPivot = new THREE.Group();
  anomalyFridgeDoorPivot.position.set(6.96, 0, -2.18);
  let anomalyFridgeOpenState = false;
  let anomalyFridgeAngle = 0;

  [-3.8, -1.1, 1.6, 4.1].forEach((fz, fIdx) => {
    const fg = new THREE.Group();
    fg.position.set(7.52, 0, fz);
    addBox(0.84, 2.38, 2.35, 0, 1.19, 0, fridgeBodyMat, false, fg);
    const warm = fIdx % 2 === 0;
    const intMat = new THREE.MeshStandardMaterial({
      color: warm ? 0xffe6b8 : 0xdcf4ff,
      emissive: new THREE.Color(warm ? 0xffbb54 : 0x7fd4ff),
      emissiveIntensity: 0.95,
      roughness: 0.35
    });
    fridgeInteriorMats.push(intMat);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 1.88), intMat);
    back.position.set(-0.43, 1.28, 0);
    back.rotation.y = -Math.PI / 2;
    fg.add(back);

    for (let row = 0; row < 4; row++) {
      const y = 0.56 + row * 0.44;
      addBox(0.2, 0.03, 2.12, -0.45, y - 0.02, 0, frameMat, false, fg);
      for (let col = 0; col < 8; col++) {
        bDummy.position.set(7.52 - 0.45, y + 0.14, fz - 0.88 + col * 0.25);
        bDummy.rotation.set(0, 0, 0);
        bDummy.scale.set(1, 1, 1);
        bDummy.updateMatrix();
        bottleInst.setMatrixAt(bIdx, bDummy.matrix);
        bColor.setHex(bottleCols[(row + col + fIdx) % bottleCols.length]);
        bottleInst.setColorAt(bIdx, bColor);
        bIdx++;
      }
    }
    if (fIdx === 1) {
      // Hinged door leaf for Fridge #2!
      addBox(0.05, 1.98, 0.06, 0, 1.28, 0.03, frameMat, false, anomalyFridgeDoorPivot);
      addBox(0.05, 1.98, 0.06, 0, 1.28, 2.14, frameMat, false, anomalyFridgeDoorPivot);
      addBox(0.05, 0.06, 2.18, 0, 2.24, 1.08, frameMat, false, anomalyFridgeDoorPivot);
      addBox(0.05, 0.06, 2.18, 0, 0.32, 1.08, frameMat, false, anomalyFridgeDoorPivot);
      addBox(0.04, 0.34, 0.05, -0.05, 1.24, 2.02, shelfMetalMat, false, anomalyFridgeDoorPivot);
      const fDoorGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 1.88), fridgeGlassMat);
      fDoorGlass.position.set(-0.01, 1.28, 1.08);
      fDoorGlass.rotation.y = -Math.PI / 2;
      anomalyFridgeDoorPivot.add(fDoorGlass);
      scene.add(anomalyFridgeDoorPivot);
    } else {
      const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.94), fridgeGlassMat);
      fGlass.position.set(-0.56, 1.28, 0);
      fGlass.rotation.y = -Math.PI / 2;
      fg.add(fGlass);
    }
    scene.add(fg);
  });
  bottleInst.instanceMatrix.needsUpdate = true;
  if (bottleInst.instanceColor) bottleInst.instanceColor.needsUpdate = true;
  scene.add(bottleInst);

  // Beverage fridges use bright emissive interior panels (saves 1 global PointLight across every shader pixel!)
  colliders.push({ minX: 6.95, maxX: 8.1, minZ: -5.1, maxZ: 5.4 });

  // Frozen Ice Cream Chest (Muzqaymoq lar) near front-right
  const chest = new THREE.Group();
  chest.position.set(4.5, 0, 4.1);
  addBox(1.85, 0.92, 0.95, 0, 0.46, 0, fridgeBodyMat, false, chest);
  const chestGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xc2ecff, transparent: true, opacity: 0.42, roughness: 0.18 })
  );
  chestGlass.rotation.x = -Math.PI / 2;
  chestGlass.position.set(0, 0.93, 0);
  chest.add(chestGlass);
  const iceSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.36),
    new THREE.MeshStandardMaterial({ map: custom.iceCreamSign })
  );
  iceSign.position.set(0, 0.55, 0.485);
  chest.add(iceSign);
  scene.add(chest);
  colliders.push({ minX: 3.52, maxX: 5.48, minZ: 3.58, maxZ: 4.62 });

  // Bakery / Bread Corner (Non burchagi) on West wall
  const bakery = new THREE.Group();
  bakery.position.set(-7.45, 0, -2.2);
  addBox(0.75, 2.0, 3.0, 0, 1.0, 0, counterMat, false, bakery);
  addWallSign(custom.bakerySign, 1.8, 0.52, -7.95, 2.55, -2.2, Math.PI / 2);
  const nonItems: THREE.Mesh[] = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const loaf = makeProductMesh('non', custom);
      loaf.position.set(0.42, 0.85 + row * 0.48, -1.1 + i * 0.44);
      loaf.rotation.y = Math.PI / 2;
      bakery.add(loaf);
      nonItems.push(loaf);
    }
  }
  scene.add(bakery);
  colliders.push({ minX: -8.0, maxX: -6.95, minZ: -3.75, maxZ: -0.65 });

  // =========================================================================
  // 7. 3 LONG SUPERMARKET GONDOLA AISLES + TAKEABLE SHELF POINTS + 4 RESTOCK BAYS
  // =========================================================================
  const shelfPoints: ShelfPoint[] = [
    {
      productKey: 'non',
      standPos: new THREE.Vector3(-5.8, 0, -2.2),
      lookPos: new THREE.Vector3(-7.4, 1.1, -2.2),
      items: nonItems
    }
  ];
  const restockBays: RestockBayRef[] = [];
  const allKeys: ProductKey[] = ['choy', 'suv', 'sut', 'konserva', 'pechenye', 'limonad', 'makaron', 'choy'];
  // Batch ~220 static gondola shelf products into just 8 InstancedMeshes (saves ~210 draw calls!)
  const staticShelfTransforms: Partial<Record<ProductKey, THREE.Matrix4[]>> = {};
  const shelfProdDummy = new THREE.Object3D();

  const buildLongGondola = (
    gx: number,
    gz: number,
    lengthZ: number,
    bayConfigs: Array<{ id: string; key: 'choy' | 'sut' | 'non' | 'konserva'; side: -1 | 1; zOff: number }>
  ) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    const w = 0.68;
    const h = 1.95;
    addBox(0.08, h, lengthZ, 0, h / 2, 0, shelfMetalMat, false, g);
    addBox(w, 0.12, lengthZ, 0, 0.06, 0, shelfMetalMat, false, g);
    const levels = [0.48, 0.96, 1.44, 1.9];
    levels.forEach((ly) => addBox(w, 0.04, lengthZ, 0, ly, 0, shelfMetalMat, false, g));

    const sideItems: Record<string, THREE.Mesh[]> = {};

    levels.forEach((ly, rowIdx) => {
      if (rowIdx === 3) return;
      const count = Math.floor(lengthZ / 0.3);
      for (const side of [-1, 1] as const) {
        const pKey = allKeys[(Math.abs(Math.round(gx)) * 2 + rowIdx + (side > 0 ? 3 : 0)) % allKeys.length];
        const spKey = `${side}_${pKey}`;
        if (!sideItems[spKey]) sideItems[spKey] = [];
        for (let i = 0; i < count; i++) {
          const pz = -lengthZ / 2 + 0.22 + i * 0.29;
          // Skip bay reserved for delivery crate restocking
          const inBay = bayConfigs.some(
            (b) => rowIdx === 1 && b.side === side && Math.abs(pz - b.zOff) < 0.56
          );
          if (inBay) continue;

          const ih = pKey === 'konserva' ? 0.08 : pKey === 'suv' || pKey === 'limonad' ? 0.145 : 0.115;
          // Keep 2 real pickable items per product row so customers physically take them off shelves; batch the rest!
          if (sideItems[spKey].length < 2 && rowIdx === 1) {
            const prod = makeProductMesh(pKey, custom);
            prod.position.set(side * 0.2, ly + ih + 0.02, pz);
            prod.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
            g.add(prod);
            sideItems[spKey].push(prod);
          } else {
            shelfProdDummy.position.set(gx + side * 0.2, ly + ih + 0.02, gz + pz);
            shelfProdDummy.rotation.set(pKey === 'non' ? Math.PI / 2 : 0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
            shelfProdDummy.scale.set(1, 1, 1);
            shelfProdDummy.updateMatrix();
            if (!staticShelfTransforms[pKey]) staticShelfTransforms[pKey] = [];
            staticShelfTransforms[pKey]!.push(shelfProdDummy.matrix.clone());
          }
        }
      }
    });

    // Register customer shopping shelf points strictly in safe center-aisle X positions!
    Object.entries(sideItems).forEach(([k, items]) => {
      const [sideStr, pKey] = k.split('_');
      const side = Number(sideStr);
      const safeX = gx + side * 1.25;
      shelfPoints.push({
        productKey: pKey as ProductKey,
        standPos: new THREE.Vector3(safeX, 0, gz + (Math.random() - 0.5) * 1.4),
        lookPos: new THREE.Vector3(gx, 1.2, gz),
        items
      });
    });

    // Add glowing empty restock bays for delivery crates
    bayConfigs.forEach((b) => {
      const bayGrp = new THREE.Group();
      bayGrp.position.set(b.side * 0.22, 0.98, b.zOff);
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34, 1.05),
        new THREE.MeshBasicMaterial({ color: 0xf5b342, wireframe: true, transparent: true, opacity: 0.78 })
      );
      marker.position.y = 0.18;
      marker.visible = false; // highlighted once Phase 2 delivery begins!
      bayGrp.add(marker);

      const stockedGroup = new THREE.Group();
      stockedGroup.visible = false;
      for (let i = 0; i < 4; i++) {
        const prod = makeProductMesh(b.key, custom);
        prod.position.set(0, 0.13, -0.36 + i * 0.24);
        prod.rotation.y = b.side > 0 ? Math.PI / 2 : -Math.PI / 2;
        stockedGroup.add(prod);
      }
      bayGrp.add(stockedGroup);
      g.add(bayGrp);
      restockBays.push({ id: b.id, key: b.key, group: bayGrp, marker, stockedGroup, filled: false });
    });

    scene.add(g);
    colliders.push({
      minX: gx - w / 2 - 0.05,
      maxX: gx + w / 2 + 0.05,
      minZ: gz - lengthZ / 2 - 0.05,
      maxZ: gz + lengthZ / 2 + 0.05
    });
  };

  buildLongGondola(-1.3, -1.2, 4.2, [
    { id: 'bay-choy', key: 'choy', side: -1, zOff: 0.35 },
    { id: 'bay-non', key: 'non', side: 1, zOff: -0.55 }
  ]);
  buildLongGondola(1.4, -1.2, 4.2, [
    { id: 'bay-sut', key: 'sut', side: -1, zOff: 0.15 }
  ]);
  buildLongGondola(4.1, -1.2, 4.2, [
    { id: 'bay-konserva', key: 'konserva', side: -1, zOff: -0.25 }
  ]);

  // Finalize batched static shelf product InstancedMeshes (~220 products in only 7 draw calls!)
  (Object.entries(staticShelfTransforms) as Array<[ProductKey, THREE.Matrix4[]]>).forEach(([key, matsList]) => {
    if (!matsList || matsList.length === 0) return;
    const { geo, mat } = getProductGeoAndMat(key, custom);
    const inst = new THREE.InstancedMesh(geo, mat, matsList.length);
    matsList.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });

  // =========================================================================
  // 8. 2 DYNAMIC FLOOR SPILLS (Mopped by hand with [2] Shvabra!) + WET FLOOR SIGN
  // =========================================================================
  const floorSpill1 = new CleanableSurface('spill-1', 'floor', "Kirish oldidagi loyqa dog'", 1.35, 1.35);
  floorSpill1.mesh.rotation.x = -Math.PI / 2;
  floorSpill1.mesh.position.set(0.35, 0.01, 3.65);
  scene.add(floorSpill1.mesh);

  const floorSpill2 = new CleanableSurface('spill-2', 'floor', "Muzlatkich yonidagi to'kilgan sharbat", 1.3, 1.3);
  floorSpill2.mesh.rotation.x = -Math.PI / 2;
  floorSpill2.mesh.position.set(5.45, 0.01, 0.65);
  scene.add(floorSpill2.mesh);
  const cleanFloorSurfaces = [floorSpill1, floorSpill2];

  // Real Poly Haven Wet Floor Sign beside spill 1!
  if (assets.models.wetFloorSign) {
    const wfs = cloneNormalizedModel(assets.models.wetFloorSign, 0.65);
    wfs.position.set(1.3, 0, 3.9);
    wfs.rotation.y = -0.5;
    scene.add(wfs);
  }

  // =========================================================================
  // 9. ZONE 4: XODIMLAR XONASI (BUCKET, MIRROR SCARE, SECRET CLUE #1 JOURNAL)
  // =========================================================================
  // Blue Mop Bucket & Rinse Station
  const bucketGroup = new THREE.Group();
  bucketGroup.position.set(-7.1, 0, -7.8);
  const bucketMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.17, 0.36, 14),
    new THREE.MeshStandardMaterial({ color: 0x266c9e, roughness: 0.35 })
  );
  bucketMesh.position.y = 0.18;
  const waterDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.19, 14),
    new THREE.MeshStandardMaterial({ color: 0x6ec3e8, roughness: 0.14, metalness: 0.22 })
  );
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.31;
  bucketGroup.add(bucketMesh, waterDisc);
  scene.add(bucketGroup);

  // PHYSICAL MOP STAND right next to Blue Water Bucket in Xodimlar xonasi!
  const mopStandGroup = new THREE.Group();
  mopStandGroup.position.set(-6.45, 0, -7.8);
  const mopStandBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.06, 12),
    frameMat
  );
  mopStandBase.position.y = 0.03;
  mopStandGroup.add(mopStandBase);
  const mopStandProp = new THREE.Group();
  const standBroomSrc = assets.models.woodenBroom ?? assets.models.plasticBroom;
  if (standBroomSrc) {
    const sb = cloneNormalizedModel(standBroomSrc, 1.42);
    sb.rotation.z = 0.08;
    mopStandProp.add(sb);
  }
  mopStandGroup.add(mopStandProp);
  scene.add(mopStandGroup);

  if (assets.models.bleachBottle) {
    const bb = cloneNormalizedModel(assets.models.bleachBottle, 0.3);
    bb.position.set(-7.45, 0, -7.45);
    scene.add(bb);
  }

  // Ceramic Sink + Reflective Mirror shifted cleanly north of Manager's Office doorway (Z = -11.25)!
  addBox(0.55, 0.86, 0.72, -7.68, 0.43, -11.25, new THREE.MeshLambertMaterial({ color: 0xdce2e4 }), true);
  const mirrorFrame = new THREE.Group();
  mirrorFrame.position.set(-7.95, 1.56, -11.25);
  mirrorFrame.rotation.y = Math.PI / 2;
  addBox(0.86, 1.06, 0.04, 0, 0, 0, frameMat, false, mirrorFrame);

  // Lightweight procedural interior room CubeTexture so the Staff Room mirror gleams realistically!
  const makeMirrorFace = (topHex: string, botHex: string, lampGlow = false): HTMLCanvasElement => {
    const mc = document.createElement('canvas');
    mc.width = 64;
    mc.height = 64;
    const mctx = mc.getContext('2d')!;
    const mg = mctx.createLinearGradient(0, 0, 0, 64);
    mg.addColorStop(0, topHex);
    mg.addColorStop(0.58, '#536264');
    mg.addColorStop(1, botHex);
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 64, 64);
    if (lampGlow) {
      const rg = mctx.createRadialGradient(32, 16, 2, 32, 16, 22);
      rg.addColorStop(0, 'rgba(235, 248, 255, 0.95)');
      rg.addColorStop(1, 'rgba(120, 150, 160, 0)');
      mctx.fillStyle = rg;
      mctx.fillRect(0, 0, 64, 64);
    }
    return mc;
  };
  const mirrorEnv = new THREE.CubeTexture([
    makeMirrorFace('#7b8d8e', '#3c4548', true),
    makeMirrorFace('#68787a', '#353e42', false),
    makeMirrorFace('#9eb2b8', '#6a7c82', true),
    makeMirrorFace('#3b4244', '#262b2d', false),
    makeMirrorFace('#728486', '#394246', true),
    makeMirrorFace('#6a7a7c', '#363f43', false)
  ]);
  mirrorEnv.colorSpace = THREE.SRGBColorSpace;
  mirrorEnv.needsUpdate = true;

  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.96),
    new THREE.MeshStandardMaterial({
      color: 0xb8cdd4,
      metalness: 0.92,
      roughness: 0.08,
      envMap: mirrorEnv,
      envMapIntensity: 1.35
    })
  );
  mirrorGlass.position.z = 0.025;
  mirrorFrame.add(mirrorGlass);
  // Subtle eerie shadowy silhouette inside mirror surface (hidden until blackout mirror scare!)
  const mirrorShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.72),
    new THREE.MeshBasicMaterial({ color: 0x050708, transparent: true, opacity: 0.88 })
  );
  mirrorShadow.position.set(0.12, -0.08, 0.032);
  mirrorShadow.visible = false;
  mirrorFrame.add(mirrorShadow);
  scene.add(mirrorFrame);

  // Staff Room Desk + Secret Clue #1 (Old 2004 Shift Journal!)
  addBox(1.25, 0.8, 0.7, -3.5, 0.4, -11.4, counterMat, true);
  const staffJournalMesh = new THREE.Group();
  staffJournalMesh.position.set(-3.5, 0.82, -11.35);
  const journalCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.04, 0.36),
    new THREE.MeshStandardMaterial({
      color: 0x6e241c,
      roughness: 0.7,
      emissive: new THREE.Color(0x3a100c),
      emissiveIntensity: 0.45
    })
  );
  staffJournalMesh.add(journalCover);
  scene.add(staffJournalMesh);

  // =========================================================================
  // 10. ZONE 5: STOCKROOM (RACKS, CART, TRASH BAG, 3-BREAKER FUSE BOX, DELIVERY VAN!)
  // =========================================================================
  // Sleek low-poly stockroom cart, fire extinguisher & metal trash bin (~260 tris total vs 43k photogrammetry!)
  const cartGrp = new THREE.Group();
  cartGrp.position.set(5.9, 0, -8.4);
  cartGrp.rotation.y = -0.35;
  addBox(1.15, 0.06, 0.68, 0, 0.22, 0, shelfMetalMat, false, cartGrp);
  addBox(1.15, 0.06, 0.68, 0, 0.88, 0, shelfMetalMat, false, cartGrp);
  [[-0.52, -0.29], [0.52, -0.29], [-0.52, 0.29], [0.52, 0.29]].forEach(([px, pz]) => {
    addBox(0.05, 0.96, 0.05, px, 0.48, pz, frameMat, false, cartGrp);
  });
  scene.add(cartGrp);
  colliders.push({ minX: 5.2, maxX: 6.6, minZ: -9.2, maxZ: -7.6 });

  const extGrp = new THREE.Group();
  extGrp.position.set(-2.0, 0, -6.6);
  const extTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.52, 10),
    new THREE.MeshLambertMaterial({ color: 0xc82622 })
  );
  extTank.position.y = 0.26;
  const extNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 8), frameMat);
  extNeck.position.y = 0.56;
  extGrp.add(extTank, extNeck);
  scene.add(extGrp);
  colliders.push({ minX: -2.22, maxX: -1.78, minZ: -6.82, maxZ: -6.38 });

  const binMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.19, 0.68, 12),
    shelfMetalMat
  );
  binMesh.position.set(6.9, 0.34, -12.3);
  scene.add(binMesh);
  colliders.push({ minX: 6.62, maxX: 7.18, minZ: -12.58, maxZ: -12.02 });

  // Pickupable Poly Haven Trash Bag (Phase 2: carry outside front door to green dumpster!)
  const trashBagProp = new THREE.Group();
  trashBagProp.position.set(6.1, 0, -12.2);
  if (assets.models.trashBag) {
    trashBagProp.add(cloneNormalizedModel(assets.models.trashBag, 0.56));
  } else {
    const tb = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.26, 1),
      new THREE.MeshStandardMaterial({ color: 0x161a1e, roughness: 0.4 })
    );
    tb.position.y = 0.26;
    trashBagProp.add(tb);
  }
  trashBagProp.visible = false; // appears in Phase 2
  scene.add(trashBagProp);

  // Lightweight Textured Cardboard Boxes & Blue Crates in Stockroom (saves 104,000+ tris!)
  const decorBoxMat = mats.plywood.clone();
  decorBoxMat.color.setHex(0x9e7d58);
  const decorCrateMat = new THREE.MeshStandardMaterial({ color: 0x2a5478, roughness: 0.65 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xc2ab82, roughness: 0.45 });
  const addDecorBox = (x: number, y: number, z: number, h: number, ry = 0, useCrate = false) => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = ry;
    const w = h * 1.15;
    const d = h * 0.92;
    addBox(w, h, d, 0, h / 2, 0, useCrate ? decorCrateMat : decorBoxMat, false, grp);
    if (!useCrate) {
      addBox(w + 0.01, 0.015, 0.06, 0, h + 0.005, 0, tapeMat, false, grp);
    }
    scene.add(grp);
  };
  addDecorBox(7.0, 0, -7.2, 0.62, 0.15);
  addDecorBox(7.0, 0.62, -7.2, 0.48, -0.2);
  addDecorBox(7.05, 0, -8.25, 0.52, 0.05, true);
  addDecorBox(7.05, 0.52, -8.25, 0.52, 0.08, true);
  addDecorBox(-1.4, 0, -12.6, 0.65, 0.25);
  addDecorBox(-0.4, 0, -12.6, 0.56, -0.1);

  // 3-BREAKER SOVIET ELECTRICAL PANEL (ELEKTR SHCHIT 220V) on West Stockroom Wall (X = -2.35, Z = -9.6)
  const fuseBox = new THREE.Group();
  fuseBox.position.set(-2.32, 1.56, -9.6);
  fuseBox.rotation.y = Math.PI / 2;
  addBox(1.06, 1.12, 0.24, 0, 0, 0, mats.rustyMetal, false, fuseBox);
  const fWarn = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.36),
    new THREE.MeshStandardMaterial({ map: custom.fuseBoxWarning, roughness: 0.52 })
  );
  fWarn.position.set(0, 0.3, 0.13);
  fuseBox.add(fWarn);

  const fuseBreakers: THREE.Mesh[] = [];
  const fuseLedMats: THREE.MeshStandardMaterial[] = [];
  [-0.28, 0, 0.28].forEach((bx) => {
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xcc2b2b, roughness: 0.38 })
    );
    lever.position.set(bx, -0.1, 0.16);
    lever.rotation.x = -0.35;
    fuseBox.add(lever);
    fuseBreakers.push(lever);

    const lMat = new THREE.MeshStandardMaterial({
      color: 0x2de36f,
      emissive: new THREE.Color(0x2de36f),
      emissiveIntensity: 2.2
    });
    fuseLedMats.push(lMat);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), lMat);
    led.position.set(bx, -0.28, 0.135);
    fuseBox.add(led);
  });
  scene.add(fuseBox);

  const fusePointLight = new THREE.PointLight(0x2de36f, 1.2, 5.5, 1.5);
  fusePointLight.position.set(-1.85, 1.52, -9.6);
  scene.add(fusePointLight);

  // =========================================================================
  // 11. REAL 3D NIGHT DELIVERY TRUCK (CesiumMilkTruck.glb) + 4 PICKUPABLE CRATES!
  // =========================================================================
  const deliveryVanGroup = new THREE.Group();
  deliveryVanGroup.position.set(2.6, 0, -18.2);
  const vanHeadlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: new THREE.Color(0xffe090),
    emissiveIntensity: 2.4
  });
  const vanHazardMat = new THREE.MeshStandardMaterial({
    color: 0xff881a,
    emissive: new THREE.Color(0xff881a),
    emissiveIntensity: 2.2
  });

  if (assets.models.deliveryTruck) {
    const truck = cloneNormalizedByLength(assets.models.deliveryTruck, 5.4).group;
    // Back the cargo rear toward the stockroom door (+Z)
    truck.rotation.y = Math.PI;
    deliveryVanGroup.add(truck);
    [-0.82, 0.82].forEach((hx) => {
      const hz = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), vanHazardMat);
      hz.position.set(hx, 0.82, 2.58);
      deliveryVanGroup.add(hz);
    });
  } else {
    const vanWhite = new THREE.MeshStandardMaterial({ color: 0xd6dad8, roughness: 0.48, metalness: 0.2 });
    addBox(2.2, 1.85, 3.6, 0, 1.48, -0.4, vanWhite, false, deliveryVanGroup);
  }
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const pCtx = plateCanvas.getContext('2d')!;
  pCtx.fillStyle = '#edf0ee';
  pCtx.fillRect(0, 0, 256, 64);
  pCtx.strokeStyle = '#111';
  pCtx.lineWidth = 4;
  pCtx.strokeRect(4, 4, 248, 56);
  pCtx.fillStyle = '#111';
  pCtx.font = '900 32px Consolas, monospace';
  pCtx.textAlign = 'center';
  pCtx.fillText('10 A 204 TA', 128, 44);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), new THREE.MeshBasicMaterial({ map: plateTex }));
  plateMesh.position.set(0, 0.72, 2.66);
  deliveryVanGroup.add(plateMesh);
  deliveryVanGroup.visible = false;
  scene.add(deliveryVanGroup);
  // Solid collider for parked delivery truck rear body (crates sit at Z >= -15.25 cleanly in front!)
  colliders.push({
    minX: 1.35,
    maxX: 3.85,
    minZ: -20.8,
    maxZ: -15.55,
    active: () => deliveryVanGroup.visible
  });

  // 4 Delivery Crates placed at Back Loading Dock when Van arrives (Crate #4 has Secret Clue #2!)
  const crateSpecs: Array<{
    id: string;
    key: 'choy' | 'sut' | 'non' | 'konserva';
    title: string;
    x: number;
    z: number;
    hasSecretClue?: boolean;
  }> = [
    { id: 'crate-choy', key: 'choy', title: "Ko'k choy qutisi", x: 1.85, z: -15.1 },
    { id: 'crate-sut', key: 'sut', title: 'Sof sut qutisi', x: 2.65, z: -15.25 },
    { id: 'crate-non', key: 'non', title: 'Issiq non qutisi', x: 3.4, z: -15.05 },
    { id: 'crate-konserva', key: 'konserva', title: 'Tushonka qutisi (G\'alati yozuvli!)', x: 2.6, z: -14.45, hasSecretClue: true }
  ];

  const deliveryCrates: DeliveryCrateRef[] = crateSpecs.map((spec) => {
    const grp = new THREE.Group();
    grp.position.set(spec.x, 0, spec.z);
    // Clean textured cardboard delivery box + packing tape + glowing Uzbek label (saves 67,000 tris!)
    addBox(0.54, 0.48, 0.44, 0, 0.24, 0, decorBoxMat, false, grp);
    addBox(0.55, 0.014, 0.065, 0, 0.485, 0, tapeMat, false, grp);
    const lblMat = new THREE.MeshStandardMaterial({
      map: custom.crateLabels[spec.key],
      emissive: new THREE.Color(spec.hasSecretClue ? 0x521814 : 0x3b2a12),
      emissiveIntensity: 0.38
    });
    const topL = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.24), lblMat);
    topL.rotation.x = -Math.PI / 2;
    topL.position.y = 0.495;
    grp.add(topL);
    grp.visible = false;
    scene.add(grp);
    return {
      id: spec.id,
      key: spec.key,
      title: spec.title,
      group: grp,
      collected: false,
      hasSecretClue: spec.hasSecretClue
    };
  });

  // =========================================================================
  // 12. 4 PHYSICAL CCTV CAMERAS + 4 REAL PERSPECTIVECAMERA RIGS
  // =========================================================================
  const cctvLedMats: THREE.MeshStandardMaterial[] = [];
  const camBodyMat = new THREE.MeshStandardMaterial({ color: 0xcfd4d2, roughness: 0.5, metalness: 0.4 });
  const buildCctv = (pos: THREE.Vector3, lookAt: THREE.Vector3): THREE.PerspectiveCamera => {
    const rig = new THREE.Group();
    rig.position.copy(pos);
    rig.lookAt(lookAt);
    addBox(0.15, 0.13, 0.3, 0, 0, 0, camBodyMat, false, rig);
    const lMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: new THREE.Color(0xff2222), emissiveIntensity: 2.2 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), lMat);
    led.position.set(0.045, 0.04, 0.155);
    rig.add(led);
    cctvLedMats.push(lMat);
    scene.add(rig);

    const pCam = new THREE.PerspectiveCamera(62, 16 / 10, 0.2, 65);
    pCam.position.copy(pos).addScaledVector(new THREE.Vector3().subVectors(lookAt, pos).normalize(), 0.28);
    pCam.lookAt(lookAt);
    return pCam;
  };

  const cctvCameras = [
    // CAM-01 KO'CHA
    buildCctv(new THREE.Vector3(-4.6, 3.1, 6.8), new THREE.Vector3(0.4, 1.15, 8.1)),
    // CAM-02 SAVDO ZALI & NAVBAT
    buildCctv(new THREE.Vector3(7.4, 3.2, -5.4), new THREE.Vector3(-2.0, 1.1, 2.8)),
    // CAM-03 OMBOR & SHCHIT
    buildCctv(new THREE.Vector3(7.3, 3.15, -6.5), new THREE.Vector3(-1.4, 1.2, -10.2)),
    // CAM-04 ORQA YUK ESHIGI
    buildCctv(new THREE.Vector3(-0.6, 3.1, -13.9), new THREE.Vector3(2.8, 1.15, -16.2)),
    // CAM-05 QORONG'I TOR KO'CHA & GENERATOR
    buildCctv(new THREE.Vector3(-13.8, 3.15, -5.6), new THREE.Vector3(-17.8, 1.0, 1.8))
  ];

  // =========================================================================
  // DYNAMIC UPDATE HELPERS
  // =========================================================================
  let frontDoorAngle = 0;
  let backDoorAngle = 0;
  let stockDoorAngle = 0;
  let staffDoorAngle = 0;
  let officeDoorAngle = 0;
  let freezerDoorAngle = 0;
  let officeSafeOpenState = false;
  let officeSafeAngle = 0;

  let freezerTurboState = false;
  let lastPowerAlive = true;

  const setPowerState = (shopLightsOn: boolean, powerAlive: boolean, flicker = 1.0): void => {
    lastPowerAlive = powerAlive;
    const fl = shopLightsOn && powerAlive ? 12.2 * flicker : 0;
    ceilingLights.forEach((l) => (l.intensity = fl));
    if (!shopLightsOn && powerAlive) {
      startGuideLight.intensity = 3.8;
    }
    fluorescentTubeMats.forEach((m) => (m.emissiveIntensity = shopLightsOn && powerAlive ? 2.1 * flicker : 0.1));
    backLights.forEach((l) => (l.intensity = shopLightsOn && powerAlive ? 10.5 * flicker : powerAlive ? 2.4 : 0));
    backLampMats.forEach((m) => (m.emissiveIntensity = shopLightsOn && powerAlive ? 2.0 * flicker : 0.1));

    // Secondary rooms, screens & display cases properly go DARK during total blackout!
    officeLampMat.color.setHex(shopLightsOn && powerAlive ? 0xffecc8 : 0x1b1f22);
    freezerLampMat.color.setHex(powerAlive ? (freezerTurboState ? 0x4fd2ff : 0x8ce8ff) : 0x12191e);
    freezerGaugeMat.color.setHex(powerAlive ? (freezerTurboState ? 0x38b6ff : 0x6ee8ff) : 0x10161a);

    pcScreenMat.map = powerAlive ? custom.officePcScreen : null;
    pcScreenMat.color.setHex(powerAlive ? 0xffffff : 0x070a0b);
    pcScreenMat.needsUpdate = true;

    ptScreenMat.map = powerAlive ? custom.payTerminalSign : null;
    ptScreenMat.color.setHex(powerAlive ? 0xffffff : 0x070a0d);
    ptScreenMat.needsUpdate = true;

    mwLcdMat.color.setHex(powerAlive ? 0xffffff : 0x0b0f0d);
    swGlassMat.color.setHex(powerAlive ? 0xffc86e : 0x1d2224);
    swGlassMat.opacity = powerAlive ? 0.24 : 0.08;

    fridgeInteriorMats.forEach((m) => (m.emissiveIntensity = powerAlive ? 1.15 : 0.05));
    neonLight.intensity = powerAlive ? 15.5 * (0.85 + 0.15 * flicker) : 1.0;
    neonSignMat.emissiveIntensity = powerAlive ? 1.95 * (0.8 + 0.2 * flicker) : 0.1;
    backDockLight.intensity = powerAlive ? 8.5 : 1.4;

    if (!powerAlive) {
      ambientLight.intensity = 0.16;
      mats.ceiling.emissive.setHex(0x000000);
      mats.ceiling.emissiveIntensity = 0;
      fusePointLight.color.setHex(0xff2a2a);
      fusePointLight.intensity = 3.4;
    } else if (!shopLightsOn) {
      ambientLight.intensity = 0.44;
      mats.ceiling.emissive.setHex(0x162026);
      mats.ceiling.emissiveIntensity = 0.08;
      fusePointLight.color.setHex(0x2de36f);
      fusePointLight.intensity = 1.2;
    } else {
      ambientLight.intensity = 0.82 * (0.8 + 0.2 * flicker);
      mats.ceiling.emissive.setHex(0x889ea6);
      mats.ceiling.emissiveIntensity = 0.12 * flicker;
      fusePointLight.color.setHex(0x2de36f);
      fusePointLight.intensity = 1.2;
    }

    lightSwitchLed.color.setHex(shopLightsOn && powerAlive ? 0x2de36f : 0xff2b2b);
    lightSwitchLed.emissive.setHex(shopLightsOn && powerAlive ? 0x2de36f : 0xff2b2b);
  };

  const setDoorLockState = (door: 'front' | 'back', locked: boolean, tex: CustomTexturePack): void => {
    if (door === 'front') {
      frontDoorLockedState = locked;
      frontDoorSignMat.map = locked ? tex.doorLockedSign : tex.doorOpenSign;
      frontDoorSignMat.emissive.setHex(locked ? 0x6b1414 : 0x164a32);
      frontDoorSignMat.needsUpdate = true;
      frontDoorBolt.position.x = locked ? 0.06 : -0.05;
    } else {
      backDoorLockedState = locked;
      backDoorBolt.position.x = locked ? 0.06 : -0.06;
      (backDoorBolt.material as THREE.MeshStandardMaterial).color.setHex(locked ? 0xe03c3c : 0x35db72);
    }
  };

  const setDawnBlend = (t: number): void => {
    const k = THREE.MathUtils.clamp(t, 0, 1);
    scene.background = new THREE.Color(0x050910).lerp(new THREE.Color(0xc29e82), k);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(new THREE.Color(0x070d16).lerp(new THREE.Color(0xe0bea0), k));
      scene.fog.density = THREE.MathUtils.lerp(0.018, 0.008, k);
    }
    dawnLight.intensity = k * 5.2;
    ambientLight.intensity = THREE.MathUtils.lerp(0.98, 1.9, k);
    streetLights.forEach((l) => (l.intensity = THREE.MathUtils.lerp(15.0, 1.0, k)));
    vistaMat.color.copy(new THREE.Color(0xd2dde8).lerp(new THREE.Color(0xffe6cc), k));
    rainMat.opacity = THREE.MathUtils.lerp(0.34, 0.04, k);
  };

  const setVanVisible = (visible: boolean): void => {
    deliveryVanGroup.visible = visible;
    deliveryCrates.forEach((c) => {
      if (!c.collected) c.group.visible = visible;
    });
  };

  const updateRain = (dt: number): void => {
    // Scroll wet raindrop rivulets smoothly down exterior storefront glass!
    custom.rainGlassFlow.offset.y += dt * 0.26;
    const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < rainCount; i++) {
      const dy = rainVel[i] * dt;
      const dx = 0.55 * dt;
      arr[i * 6] -= dx;
      arr[i * 6 + 1] -= dy;
      arr[i * 6 + 3] -= dx;
      arr[i * 6 + 4] -= dy;
      if (arr[i * 6 + 1] < 0.05) {
        const [rx, rz] = sampleRainXZ(i);
        const ry = 8.4 + Math.random() * 1.4;
        const len = 0.28 + Math.random() * 0.24;
        arr[i * 6] = rx;
        arr[i * 6 + 1] = ry;
        arr[i * 6 + 2] = rz;
        arr[i * 6 + 3] = rx - 0.03;
        arr[i * 6 + 4] = ry - len;
        arr[i * 6 + 5] = rz;
      }
    }
    posAttr.needsUpdate = true;
  };

  // Boulevard stalking car-stop state (Phase 3 anomaly: slows down, stops in front of glass, then revs away!)
  let carStalkPhase: 'idle' | 'approaching' | 'stopped' | 'accelerating' = 'idle';
  let carStalkTimer = 0;
  let carCurrentSpeed = 6.8;

  const setMicrowaveVisual = (running: boolean, hasSomsa: boolean, creepy: boolean, dt = 0.016): void => {
    microwaveTurntable.visible = hasSomsa && !creepy;
    if (running) {
      microwaveInteriorMat.color.setHex(creepy ? 0x991818 : 0xffbe5c);
      microwaveTurntable.rotation.z += dt * 2.8;
    } else {
      microwaveInteriorMat.color.setHex(hasSomsa ? 0x453826 : 0x161c20);
    }
  };

  const setUvLightOn = (on: boolean): void => {
    uvBulbMat.color.setHex(on ? 0xaa66ff : 0x3b2c5c);
  };

  const setRadioOn = (on: boolean, creepy = false): void => {
    radioDialMat.color.setHex(!on ? 0x26282a : creepy ? 0xff3b30 : 0xffb354);
  };

  const setWantedPosterCreepy = (creepy: boolean, tex: CustomTexturePack): void => {
    const target = creepy ? tex.wantedPosterCreepy : tex.wantedPoster;
    wantedPosterMats.forEach((m) => {
      m.map = target;
      m.needsUpdate = true;
    });
  };

  const setAnomalyFridgeOpen = (open: boolean): void => {
    anomalyFridgeOpenState = open;
  };

  const setOfficeSafeOpen = (open: boolean): void => {
    officeSafeOpenState = open;
  };

  const setGeneratorActive = (active: boolean): void => {
    genLedMat.color.setHex(active ? 0x38ff7a : 0xff9b26);
  };

  const setFreezerTurbo = (turbo: boolean): void => {
    freezerTurboState = turbo;
    if (lastPowerAlive) {
      freezerLampMat.color.setHex(turbo ? 0x4fd2ff : 0x8ce8ff);
      freezerGaugeMat.color.setHex(turbo ? 0x38b6ff : 0x6ee8ff);
    }
  };

  const setShadowQuality = (high: boolean): void => {
    for (const m of shadowCasterMeshes) {
      m.castShadow = high;
    }
    dawnLight.castShadow = high;
    if (high) {
      dawnLight.shadow.mapSize.set(512, 512);
    }
  };

  const highlightRestockBay = (crateKey: 'choy' | 'sut' | 'non' | 'konserva' | null): void => {
    for (const b of restockBays) {
      if (b.filled) {
        b.marker.visible = false;
        continue;
      }
      const mat = b.marker.material as THREE.MeshBasicMaterial;
      if (crateKey && b.key === crateKey) {
        mat.color.setHex(0x4cff9a);
        mat.opacity = 0.95;
      } else {
        mat.color.setHex(0xf5b342);
        mat.opacity = crateKey ? 0.35 : 0.78;
      }
    }
  };

  const triggerCarStalkStop = (durationSec = 6.5): void => {
    carStalkPhase = 'approaching';
    carStalkTimer = durationSec;
    const car = trafficCars[0];
    if (car) {
      car.group.position.x = -20;
      car.group.visible = true;
    }
  };

  const isCarStalking = (): boolean => carStalkPhase === 'stopped';

  const updateTraffic = (dt: number, elapsed: number): void => {
    for (const car of trafficCars) {
      let targetSpeed = car.speed;
      if (carStalkPhase === 'approaching') {
        const distToStop = 0.4 - car.group.position.x;
        if (distToStop <= 0.15) {
          carStalkPhase = 'stopped';
          targetSpeed = 0;
        } else if (distToStop < 9.5) {
          targetSpeed = Math.max(0.6, (distToStop / 9.5) * car.speed);
        }
      } else if (carStalkPhase === 'stopped') {
        targetSpeed = 0;
        carStalkTimer -= dt;
        if (carStalkTimer <= 0) {
          carStalkPhase = 'accelerating';
        }
      } else if (carStalkPhase === 'accelerating') {
        targetSpeed = 12.8;
        if (car.group.position.x > 26) {
          carStalkPhase = 'idle';
        }
      }
      carCurrentSpeed = THREE.MathUtils.lerp(carCurrentSpeed, targetSpeed, Math.min(1, dt * 4.5));
      const distMoved = carCurrentSpeed * dt;
      car.group.position.x += car.dir * distMoved;
      // Cull off-screen avenue cars to 0 triangles until they approach the store!
      const inViewRange = Math.abs(car.group.position.x) < 25;
      car.group.visible = inViewRange;
      if (inViewRange) {
        const dTheta = distMoved / car.wheelRadius;
        for (const w of car.wheels) {
          w.rotation.x += dTheta;
        }
      }
      if (car.dir === 1 && car.group.position.x > 34) {
        car.group.position.x = -36 - (elapsed % 12);
      } else if (car.dir === -1 && car.group.position.x < -34) {
        car.group.position.x = 36 + (elapsed % 10);
      }
    }
  };

  const getTrafficAudioStates = (): Array<{ x: number; y: number; z: number; vx: number }> => {
    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      const state = trafficAudioStates[i];
      state.x = car.group.position.x;
      state.y = 0.72;
      state.z = car.group.position.z;
      state.vx = car.dir * carCurrentSpeed;
    }
    return trafficAudioStates;
  };

  const updateWallClock = (shiftMinutes: number): void => {
    const mins = shiftMinutes % 60;
    const hrs = shiftMinutes / 60;
    minPivot.rotation.z = -(mins / 60) * Math.PI * 2;
    hourPivot.rotation.z = -(hrs / 12) * Math.PI * 2;
  };

  const updateDoors = (
    dt: number,
    doors: {
      frontOpen: boolean;
      backOpen: boolean;
      stockOpen: boolean;
      staffOpen: boolean;
      officeOpen: boolean;
      freezerOpen: boolean;
    },
    frontLocked: boolean,
    backLocked: boolean,
    npcFrontOpen: boolean
  ): void => {
    frontDoorOpenState = !frontLocked && (doors.frontOpen || npcFrontOpen);
    backDoorOpenState = !backLocked && doors.backOpen;
    stockDoorOpenState = doors.stockOpen;
    staffDoorOpenState = doors.staffOpen;
    officeDoorOpenState = doors.officeOpen;
    freezerDoorOpenState = doors.freezerOpen;

    const frontTarget = frontDoorOpenState ? Math.PI * 0.48 : 0;
    frontDoorAngle = THREE.MathUtils.lerp(frontDoorAngle, frontTarget, Math.min(1, dt * 6.5));
    frontDoorPivot.rotation.y = frontDoorAngle;

    const backTarget = backDoorOpenState ? -Math.PI * 0.5 : 0;
    backDoorAngle = THREE.MathUtils.lerp(backDoorAngle, backTarget, Math.min(1, dt * 6.5));
    backDoorPivot.rotation.y = backDoorAngle;

    const stockTarget = stockDoorOpenState ? -Math.PI * 0.55 : 0;
    stockDoorAngle = THREE.MathUtils.lerp(stockDoorAngle, stockTarget, Math.min(1, dt * 6.5));
    stockDoorPivot.rotation.y = stockDoorAngle;

    const staffTarget = staffDoorOpenState ? -Math.PI * 0.55 : 0;
    staffDoorAngle = THREE.MathUtils.lerp(staffDoorAngle, staffTarget, Math.min(1, dt * 6.5));
    staffDoorPivot.rotation.y = staffDoorAngle;

    const officeTarget = officeDoorOpenState ? Math.PI * 0.52 : 0;
    officeDoorAngle = THREE.MathUtils.lerp(officeDoorAngle, officeTarget, Math.min(1, dt * 6.5));
    officeDoorPivot.rotation.y = officeDoorAngle;

    const freezerTarget = freezerDoorOpenState ? -Math.PI * 0.52 : 0;
    freezerDoorAngle = THREE.MathUtils.lerp(freezerDoorAngle, freezerTarget, Math.min(1, dt * 5.2));
    freezerDoorPivot.rotation.y = freezerDoorAngle;

    const safeTarget = officeSafeOpenState ? -Math.PI * 0.58 : 0;
    officeSafeAngle = THREE.MathUtils.lerp(officeSafeAngle, safeTarget, Math.min(1, dt * 6.0));
    officeSafeDoor.rotation.y = officeSafeAngle;

    const fridgeTarget = anomalyFridgeOpenState ? -Math.PI * 0.42 : 0;
    anomalyFridgeAngle = THREE.MathUtils.lerp(anomalyFridgeAngle, fridgeTarget, Math.min(1, dt * 4.5));
    anomalyFridgeDoorPivot.rotation.y = anomalyFridgeAngle;
  };

  const updatePoliceLights = (elapsed: number, active: boolean): void => {
    if (!active) {
      policeLightRed.intensity = 0;
      return;
    }
    const redPhase = Math.sin(elapsed * 14) > 0;
    policeLightRed.color.setHex(redPhase ? 0xff1a1a : 0x1f6bff);
    policeLightRed.position.x = redPhase ? -2.2 : 2.2;
    policeLightRed.intensity = 28;
  };

  setPowerState(false, true, 1);

  return {
    colliders,
    cleanFloorSurfaces,
    cleanWindowSurfaces,
    shelfPoints,
    restockBays,
    deliveryCrates,
    lightSwitch,
    lightSwitchLed,
    mopStandGroup,
    mopStandProp,
    squeegeeStandGroup,
    squeegeeStandProp,
    bucketGroup,
    staffJournalMesh,
    mirrorShadow,
    trashBagProp,
    dumpsterGroup,
    cashRegister,
    scannerLaser,
    counterBeltItems,
    rulesBoard,
    phoneGroup,
    phoneLedMat,
    microwaveGroup,
    uvDetectorGroup,
    radioGroup,
    anomalyFridgeDoorPivot,
    officeDoorPivot,
    freezerDoorPivot,
    officePcGroup,
    officeSafeGroup,
    officeSafeDoor,
    directorContractMesh,
    freezerValveGroup,
    payphoneGroup,
    coffeeMachineGroup,
    payTerminalGroup,
    generatorGroup,
    alleyGateGroup,
    cctvMonitorGroup,
    cctvScreenMat,
    cctvCameras,
    cctvLedMats,
    fuseBreakers,
    fuseLedMats,
    fusePointLight,
    frontDoorPivot,
    frontDoorLockGroup,
    frontDoorBolt,
    frontDoorSignMat,
    backDoorPivot,
    backDoorLockGroup,
    backDoorBolt,
    stockDoorPivot,
    staffDoorPivot,
    deliveryVanGroup,
    vanHeadlightMat,
    vanHazardMat,
    policeLightRed,
    policeLightBlue,
    neonSignMat,
    setPowerState,
    setDoorLockState,
    setDawnBlend,
    setVanVisible,
    setMicrowaveVisual,
    setUvLightOn,
    setRadioOn,
    setWantedPosterCreepy,
    setAnomalyFridgeOpen,
    setOfficeSafeOpen,
    setGeneratorActive,
    setFreezerTurbo,
    setShadowQuality,
    highlightRestockBay,
    triggerCarStalkStop,
    isCarStalking,
    updateRain,
    updateTraffic,
    getTrafficAudioStates,
    updateWallClock,
    updateDoors,
    updatePoliceLights
  };
}
