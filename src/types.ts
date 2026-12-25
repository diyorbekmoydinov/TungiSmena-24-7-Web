import type * as THREE from 'three';

export type GamePhase =
  | 'MENU'
  | 'PHASE_1_PREP'
  | 'PHASE_2_DELIVERY'
  | 'PHASE_3_ANOMALIES'
  | 'PHASE_4_BLACKOUT'
  | 'PHASE_5_FINALE'
  | 'ENDING_GOOD'
  | 'ENDING_SECRET'
  | 'ENDING_BAD';

export type ToolId = 'hand' | 'mop' | 'squeegee' | 'flashlight';
export type CctvCameraId = 0 | 1 | 2 | 3 | 4;
export type ProductKey = 'choy' | 'suv' | 'sut' | 'konserva' | 'pechenye' | 'limonad' | 'non' | 'makaron';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type AchievementId =
  | 'clean_master'
  | 'perfect_cashier'
  | 'uv_detective'
  | 'hot_service'
  | 'night_explorer'
  | 'boss_secret'
  | 'dawn_survivor'
  | 'secret_02'
  | 'contract_bonus';

export interface GameSettings {
  volume: number;          // 0..1 Master
  ambienceVolume: number;  // 0..1 Ambience & Rain
  sfxVolume: number;       // 0..1 SFX
  sensitivity: number;     // 0.2..2.0
  invertY: boolean;
  headBob: boolean;
  vhsIntensity: number;    // 0..1
  brightness: number;      // 0.9..1.9
  fov: number;             // 60..90
  graphicsQuality: GraphicsQuality;
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  active?: () => boolean;
}

export interface Interactable {
  id: string;
  object: THREE.Object3D;
  getLabel: () => string;
  canInteract: () => boolean;
  onInteract: () => void;
  maxDistance?: number;
}

export interface ProductDef {
  key: ProductKey;
  name: string;
  price: number;
  shape: 'box' | 'bottle' | 'can' | 'loaf';
}

export interface CustomerProfile {
  id: string;
  name: string;
  faceIndex: 0 | 1 | 2 | 3;
  coatColor: number;
  pantsColor: number;
  hatStyle: 'cap' | 'scarf' | 'hood' | 'ushanka';
  hatColor: number;
  heightScale: number;
  isAnomaly?: boolean;
  counterfeitBill?: boolean;
  wantsHotSomsa?: boolean;
  greeting: string;
  thanks: string;
  rejectLine?: string;
  shoppingList: ProductKey[];
  paidCash: number;
}
