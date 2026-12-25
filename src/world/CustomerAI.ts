import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { CustomerProfile, ProductDef, ProductKey } from '../types';
import type { CustomTexturePack } from '../assets/CustomTextures';
import type { HumanModelPack } from '../assets/AssetLoader';
import { makeProductMesh, type ShelfPoint } from './SupermarketBuilder';

export const PRODUCT_CATALOG: Record<ProductKey, ProductDef> = {
  choy: { key: 'choy', name: "Toshkent Ko'k Choy", price: 1500, shape: 'box' },
  suv: { key: 'suv', name: 'Chimyon Suvi 1.5L', price: 1000, shape: 'bottle' },
  sut: { key: 'sut', name: 'Sof Sut 3.2%', price: 1500, shape: 'box' },
  konserva: { key: 'konserva', name: "Mol Go'shti Tushonka", price: 3500, shape: 'can' },
  pechenye: { key: 'pechenye', name: 'Shirin Pechenye', price: 2000, shape: 'box' },
  limonad: { key: 'limonad', name: 'Dusses Limonad', price: 1000, shape: 'bottle' },
  non: { key: 'non', name: 'Issiq Patir Non', price: 1000, shape: 'loaf' },
  makaron: { key: 'makaron', name: 'Oliy Nav Makaron', price: 1500, shape: 'box' }
};

export const WAVE_1_CUSTOMERS: CustomerProfile[] = [
  {
    id: 'aziz',
    name: 'Aziz aka (Taksist)',
    faceIndex: 0,
    coatColor: 0x2b231e,
    pantsColor: 0x1b2028,
    hatStyle: 'cap',
    hatColor: 0x1a1c20,
    heightScale: 1.02,
    greeting: "Assalomu alaykum uka! Choy bilan suv oldim, tezroq hisoblab bervor — yo'l uzoq.",
    thanks: "Rahmat uka! Xudo baraka bersin, ehtiyot bo'lib o'tir.",
    shoppingList: ['choy', 'suv'], // 2500
    paidCash: 5000 // change 2500
  },
  {
    id: 'dilnoza',
    name: 'Dilnoza opa (Hamshira)',
    faceIndex: 1,
    coatColor: 0x5c3440,
    pantsColor: 0x22232b,
    hatStyle: 'scarf',
    hatColor: 0x996b77,
    heightScale: 0.94,
    greeting: "Salom o'g'lim. Kasalxonadan smenam tugadi, sut bilan issiq non olib ketay.",
    thanks: "Baraka top o'g'lim! Do'koningiz juda ozoda bo'lib qolibdi.",
    shoppingList: ['sut', 'non'], // 2500
    paidCash: 5000 // change 2500
  }
];

export const WAVE_2_QUEUE_CUSTOMERS: CustomerProfile[] = [
  {
    id: 'rustam',
    name: 'Rustam (Mahalla yigiti)',
    faceIndex: 2,
    coatColor: 0x243848,
    pantsColor: 0x1b222a,
    hatStyle: 'hood',
    hatColor: 0x1a2834,
    heightScale: 0.99,
    counterfeitBill: true,
    greeting: "Salom! Limonad bilan pechenye oldim. Tashqarida yomg'ir rosa quyayapti-ya.",
    thanks: "Rahmat! Tinch o'tsin smenang.",
    shoppingList: ['limonad', 'pechenye'], // 3000
    paidCash: 5000 // change 2000
  },
  {
    id: 'olimjon',
    name: 'Olimjon ota (Qo\'shni)',
    faceIndex: 3,
    coatColor: 0x3a372f,
    pantsColor: 0x202226,
    hatStyle: 'ushanka',
    hatColor: 0x2a2520,
    heightScale: 0.98,
    wantsHotSomsa: true,
    greeting: "Assalomu alaykum bolam. Tushonka bilan makaron oldim. Orqa ko'chada kimdir yurganini ko'rdim, ehtiyot bo'l.",
    thanks: "Rahmat bolam, eshiklarni mahkam qulflab yur.",
    shoppingList: ['konserva', 'makaron'], // 5000
    paidCash: 10000 // change 5000
  },
  {
    id: 'aziz_2',
    name: 'Aziz aka (Qayta keldi)',
    faceIndex: 0,
    coatColor: 0x2b231e,
    pantsColor: 0x1b2028,
    hatStyle: 'cap',
    hatColor: 0x1a1c20,
    heightScale: 1.02,
    greeting: "Yana men uka! Choy bilan non ham olib ketay, uydagilar so'ragan edi.",
    thanks: "Bo'ldi rahmat uka, ko'rishguncha!",
    shoppingList: ['choy', 'non', 'suv'], // 3500
    paidCash: 5000 // change 1500
  }
];

export const PHASE_3_ANOMALY_CUSTOMER: CustomerProfile = {
  id: 'anomaly_rustam',
  name: 'Rustam (?) — SHUBHALI',
  faceIndex: 2,
  coatColor: 0x1c2730,
  pantsColor: 0x14171c,
  hatStyle: 'hood',
  hatColor: 0x141a20,
  heightScale: 1.04,
  isAnomaly: true,
  greeting: "...menga... faqat konserva... to'rtta konserva... ko'zimga qarama... hisobla...",
  thanks: "...xato qilding...",
  rejectLine: "...meni tanib qoldingmi?!... hali qaytaman... eshiklarni tekshir...",
  shoppingList: ['konserva', 'konserva', 'konserva', 'konserva'], // 4 identical cans = Rule #4 violation!
  paidCash: 15000
};

export interface RealisticHumanRig {
  root: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  basketGroup: THREE.Group;
  // Real skeletal GLB animation fields (when powered by downloaded Ready Player Me 3D humans!)
  isSkinned?: boolean;
  mixer?: THREE.AnimationMixer;
  walkAction?: THREE.AnimationAction;
  idleAction?: THREE.AnimationAction;
  currentAnim?: 'idle' | 'walk';
  headBone?: THREE.Object3D;
  leftArmBone?: THREE.Object3D;
  rightArmBone?: THREE.Object3D;
}

interface SkinnedHumanStyle {
  model: THREE.Object3D;
  walkClip: THREE.AnimationClip | null;
  idleClip: THREE.AnimationClip | null;
  heightMeters: number;
  topColor?: number;
  bottomColor?: number;
  hatColor?: number;
  hairColor?: number;
  matteTop?: boolean;
  hideFacewear?: boolean;
  isShadow?: boolean;
  isDoppelganger?: boolean;
}

function buildSkinnedRealHuman(style: SkinnedHumanStyle): RealisticHumanRig {
  const root = new THREE.Group();
  const clone = SkeletonUtils.clone(style.model);

  // Normalize real human model cleanly to exact realistic height & feet grounded at y = 0
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const scale = style.heightMeters / Math.max(rawSize.y, 0.01);
  clone.scale.setScalar(scale);
  clone.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  clone.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);

  // Restyle outfits & hair into authentic 2004 Tashkent winter night realism (or horror shadow/doppelganger!)
  const shadowMat = style.isShadow
    ? new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.95, metalness: 0.0 })
    : null;
  const shadowEyeMat = style.isShadow
    ? new THREE.MeshBasicMaterial({ color: 0xc8e4dc })
    : null;

  let headBone: THREE.Object3D | undefined;
  let leftArmBone: THREE.Object3D | undefined;
  let rightArmBone: THREE.Object3D | undefined;
  let leftHandBone: THREE.Object3D | undefined;

  clone.traverse((obj) => {
    if (obj.name === 'Head') headBone = obj;
    else if (obj.name === 'LeftArm') leftArmBone = obj;
    else if (obj.name === 'RightArm') rightArmBone = obj;
    else if (obj.name === 'LeftHand') leftHandBone = obj;

    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // Prevent skinned-mesh frustum culling glitches on CCTV & peripheral angles!
    mesh.frustumCulled = false;

    if (style.hideFacewear && /facewear/i.test(mesh.name)) {
      mesh.visible = false;
      return;
    }

    const applyMat = (orig: THREE.Material): THREE.Material => {
      const tag = `${mesh.name} ${orig.name ?? ''}`.toLowerCase();
      if (style.isShadow && shadowMat && shadowEyeMat) {
        return tag.includes('eye') ? shadowEyeMat : shadowMat;
      }

      const m = orig.clone() as THREE.MeshLambertMaterial;
      if (style.topColor !== undefined && tag.includes('outfit_top')) {
        m.color.setHex(style.topColor);
        if (style.matteTop) {
          m.map = null;
        }
      }
      if (style.bottomColor !== undefined && tag.includes('outfit_bottom')) {
        m.color.setHex(style.bottomColor);
      }
      if (style.hatColor !== undefined && tag.includes('headwear')) {
        m.color.setHex(style.hatColor);
      }
      if (style.hairColor !== undefined && tag.includes('hair')) {
        m.map = null;
        m.color.setHex(style.hairColor);
      }

      if (style.isDoppelganger) {
        if (tag.includes('skin') || tag.includes('head') || tag.includes('body')) {
          m.color.setHex(0xb4bdb5);
          m.emissive = new THREE.Color(0x3a4440);
          m.emissiveIntensity = 0.34;
        }
        if (tag.includes('eye')) {
          m.emissive = new THREE.Color(0xe2faf0);
          m.emissiveIntensity = 0.75;
        }
      } else if (tag.includes('skin') || tag.includes('head')) {
        m.emissive = new THREE.Color(0x1f1712);
        m.emissiveIntensity = 0.16;
      }
      m.needsUpdate = true;
      return m;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(applyMat);
    } else if (mesh.material) {
      mesh.material = applyMat(mesh.material);
    }
  });

  root.add(clone);

  // Clean upright red shopping basket carried beside the left hip while browsing aisles
  // (hidden automatically once the customer places items onto the checkout belt!)
  const basketGroup = new THREE.Group();
  const bMat = new THREE.MeshStandardMaterial({ color: 0x9c2622, roughness: 0.55 });
  const bWallMat = new THREE.MeshStandardMaterial({ color: 0x7d1e1b, roughness: 0.62 });
  const bBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.3), bMat);
  bBase.position.y = -0.08;
  const bRim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.32), bWallMat);
  bRim.position.y = 0.0;
  const bHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.01, 6, 14, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.5 })
  );
  bHandle.position.y = 0.01;
  basketGroup.add(bBase, bRim, bHandle);
  basketGroup.position.set(-0.31, 0.72, 0.08);
  basketGroup.visible = false;
  root.add(basketGroup);
  void leftHandBone;

  // Real skeletal AnimationMixer with official motion-captured Walk & Idle clips!
  const mixer = new THREE.AnimationMixer(clone);
  let walkAction: THREE.AnimationAction | undefined;
  let idleAction: THREE.AnimationAction | undefined;
  if (style.walkClip) {
    walkAction = mixer.clipAction(style.walkClip);
    walkAction.setLoop(THREE.LoopRepeat, Infinity);
  }
  if (style.idleClip) {
    idleAction = mixer.clipAction(style.idleClip);
    idleAction.setLoop(THREE.LoopRepeat, Infinity);
    idleAction.play();
  } else if (walkAction) {
    walkAction.play();
  }
  mixer.update(Math.random() * 0.6);

  // Dummy compatibility groups for shared interface
  const dummy = () => new THREE.Group();
  return {
    root,
    head: dummy(),
    leftShoulder: dummy(),
    rightShoulder: dummy(),
    rightElbow: dummy(),
    leftHip: dummy(),
    rightHip: dummy(),
    leftKnee: dummy(),
    rightKnee: dummy(),
    basketGroup,
    isSkinned: true,
    mixer,
    walkAction,
    idleAction,
    currentAnim: 'idle',
    headBone,
    leftArmBone,
    rightArmBone
  };
}

export function buildRealisticHuman(opts: {
  faceTex: THREE.Texture;
  coatFabricMat?: THREE.MeshLambertMaterial;
  coatColor: number;
  pantsColor: number;
  hatStyle: 'cap' | 'scarf' | 'hood' | 'ushanka' | 'none';
  hatColor: number;
  heightScale: number;
  isShadow?: boolean;
  isDoppelganger?: boolean;
}): RealisticHumanRig {
  const root = new THREE.Group();

  // Real CC0 woven fabric material on winter coats (fast MeshLambertMaterial, zero shadows!)
  let coatMat: THREE.MeshLambertMaterial;
  if (!opts.isShadow && opts.coatFabricMat) {
    coatMat = opts.coatFabricMat.clone();
    coatMat.color.setHex(opts.coatColor);
  } else {
    coatMat = new THREE.MeshLambertMaterial({
      color: opts.isShadow ? 0x050608 : opts.coatColor
    });
  }
  const pantsMat = new THREE.MeshStandardMaterial({
    color: opts.isShadow ? 0x040507 : opts.pantsColor,
    roughness: 0.88
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.58 });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.isShadow ? 0x06070a : opts.isDoppelganger ? 0xc2beb2 : 0xd6ad8c,
    roughness: 0.68
  });

  // Legs with real Hip -> Thigh -> Knee -> Shin -> Boot articulation!
  const makeLeg = (xSign: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xSign * 0.115, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.42, 12), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.36, 12), pantsMat);
    shin.position.y = -0.18;
    shin.castShadow = true;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.23), bootMat);
    boot.position.set(0, -0.375, 0.04);
    knee.add(boot);

    hip.add(knee);
    root.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Sculpted Tapered Winter Coat Torso (pelvis + waist + broad chest + coat lapels)
  const coatLower = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.34, 14), coatMat);
  coatLower.scale.set(1.12, 1, 0.74);
  coatLower.position.y = 0.92;
  coatLower.castShadow = true;
  root.add(coatLower);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.185, 0.44, 14), coatMat);
  chest.scale.set(1.18, 1, 0.76);
  chest.position.y = 1.26;
  chest.castShadow = true;
  root.add(chest);

  // Shirt / inner collar V + coat lapels
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.036, 8, 16),
    new THREE.MeshStandardMaterial({ color: opts.isShadow ? 0x050608 : 0x1b1f24, roughness: 0.9 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.48, 0.01);
  root.add(collar);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.14, 12), skinMat);
  neck.position.y = 1.53;
  root.add(neck);

  // Realistic winter jacket zipper & front placket detail
  if (!opts.isShadow) {
    const zip = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.72, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x7c848a, metalness: 0.75, roughness: 0.35 })
    );
    zip.position.set(0, 1.12, 0.165);
    root.add(zip);
  }

  // Sculpted Realistic Anatomical Head + ZERO-DISTORTION Curved Photorealistic Uzbek Face Projection!
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0.01);

  // Smooth sculpted skin cranium + tapered jaw/chin
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 18), skinMat);
  cranium.scale.set(0.9, 1.12, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Sculpted back hair dome (so side & rear angles look natural and full!)
  if (!opts.isShadow) {
    const hairMat = new THREE.MeshStandardMaterial({
      color: opts.hatStyle === 'ushanka' ? 0x4b4a48 : 0x1e1a18,
      roughness: 0.9
    });
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.133, 18, 14, Math.PI * 0.25, Math.PI * 1.5, 0, Math.PI * 0.72),
      hairMat
    );
    hairBack.scale.set(0.92, 1.13, 0.99);
    hairBack.rotation.y = Math.PI / 2;
    hairBack.position.set(0, 0.01, -0.008);
    head.add(hairBack);
  }

  // ZERO-DISTORTION Curved Front Face Mask (gentle cylindrical-oval curve matching forehead-to-chin!)
  if (!opts.isShadow) {
    const faceGeo = new THREE.CylinderGeometry(
      0.122,
      0.114,
      0.245,
      20,
      1,
      true,
      -Math.PI * 0.33,
      Math.PI * 0.66
    );
    // Flip horizontal U cleanly if needed & keep exact 1:1 portrait aspect!
    const faceMat = new THREE.MeshStandardMaterial({
      map: opts.faceTex,
      transparent: true,
      roughness: 0.56,
      metalness: 0.02,
      emissive: opts.isDoppelganger ? new THREE.Color(0x525956) : new THREE.Color(0x281e18),
      emissiveIntensity: opts.isDoppelganger ? 0.56 : 0.14
    });
    const facePatch = new THREE.Mesh(faceGeo, faceMat);
    facePatch.position.set(0, -0.004, 0.012);
    head.add(facePatch);
  }

  // Subtle sculpted ears
  [-1, 1].forEach((es) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), skinMat);
    ear.scale.set(0.45, 1.12, 0.72);
    ear.position.set(es * 0.116, -0.005, -0.006);
    head.add(ear);
  });

  // Pale eerie eye glints ONLY for pure Shadow / Doppelganger
  if (opts.isShadow || opts.isDoppelganger) {
    const eyeMat = new THREE.MeshBasicMaterial({ color: opts.isDoppelganger ? 0xeef9f2 : 0xc6ded8 });
    [-0.032, 0.032].forEach((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), eyeMat);
      e.position.set(ex, 0.02, 0.132);
      head.add(e);
    });
  }

  // Sculpted Winter Headgear (Cap / Scarf / Hood / Ushanka — positioned cleanly above brow!)
  const hatMat = new THREE.MeshStandardMaterial({ color: opts.hatColor, roughness: 0.85 });
  if (opts.hatStyle === 'cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.136, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), hatMat);
    crown.scale.set(0.95, 1.04, 1.02);
    crown.position.y = 0.072;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.1), hatMat);
    visor.position.set(0, 0.098, 0.122);
    visor.rotation.x = 0.08;
    head.add(crown, visor);
  } else if (opts.hatStyle === 'scarf') {
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.144, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
    wrap.scale.set(0.98, 1.08, 1.04);
    wrap.position.set(0, 0.056, -0.018);
    const neckScarf = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.042, 8, 16), hatMat);
    neckScarf.rotation.x = Math.PI / 2;
    neckScarf.position.set(0, -0.14, 0.01);
    head.add(wrap, neckScarf);
  } else if (opts.hatStyle === 'hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12, Math.PI * 0.18, Math.PI * 1.64, 0, Math.PI * 0.65), hatMat);
    hood.rotation.y = Math.PI / 2;
    hood.position.set(0, 0.036, -0.025);
    head.add(hood);
  } else if (opts.hatStyle === 'ushanka') {
    const furMat = new THREE.MeshStandardMaterial({ color: opts.hatColor, roughness: 0.96 });
    const topU = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.14, 0.12, 14), furMat);
    topU.position.y = 0.132;
    const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.085), furMat);
    flapL.position.set(-0.138, 0.03, -0.015);
    const flapR = flapL.clone();
    flapR.position.x = 0.138;
    head.add(topU, flapL, flapR);
  }
  root.add(head);

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand!)
  const makeArm = (xSign: number): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xSign * 0.285, 1.43, 0);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), coatMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.3, 10), coatMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.045, 0.28, 10), coatMat);
    fore.position.y = -0.14;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.3;
    elbow.add(hand);

    shoulder.add(elbow);
    root.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Red plastic supermarket shopping basket carried in left hand!
  const basketGroup = new THREE.Group();
  basketGroup.position.set(0, -0.44, 0.04);
  const bMat = new THREE.MeshStandardMaterial({ color: 0xb82e28, roughness: 0.45 });
  const bBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.38), bMat);
  bBox.position.y = -0.1;
  basketGroup.add(bBox);
  basketGroup.visible = false;
  leftArm.elbow.add(basketGroup);

  root.scale.setScalar(opts.heightScale);

  return {
    root,
    head,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    rightHip: rightLeg.hip,
    leftKnee: leftLeg.knee,
    rightKnee: rightLeg.knee,
    basketGroup
  };
}

export interface ActiveShopper {
  profile: CustomerProfile;
  rig: RealisticHumanRig;
  state: 'entering' | 'walking_to_shelf' | 'picking' | 'walking_to_queue' | 'queued' | 'at_register' | 'leaving';
  remainingList: ProductKey[];
  pickedItems: ProductKey[];
  currentShelf: ShelfPoint | null;
  pickTimer: number;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  queueSlot: number; // -1 none, 0 register, 1..2 waiting line
  walkPhase: number;
  stuckTimer: number;
  lastCheckPos: THREE.Vector3;
  lockedDoorKnockTimer: number;
  crossedDoor: boolean;
}

const QUEUE_SLOTS = [
  new THREE.Vector3(-4.45, 0, 4.55),
  new THREE.Vector3(-2.95, 0, 4.68),
  new THREE.Vector3(-1.55, 0, 4.78)
];

function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * alpha;
}

// Hard forbidden Cashier Workspace & Counter zone — NO customer may ever step inside!
const CASHIER_FORBIDDEN = {
  minX: -8.2,
  maxX: -2.75,
  minZ: 0.72,
  maxZ: 4.18
};

/**
 * Builds a guaranteed obstacle-free aisle path between two points in the shop,
 * ALWAYS routing around the Cashier Zone (never behind/through the counter!) and cleanly between shelves.
 */
function buildSafeShopPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const fromInBakery = from.x < -3.0 && from.z < 0.7;
  const toInBakery = to.x < -3.0 && to.z < 0.7;
  const toInQueue = to.z > 4.2 && to.x < -1.0;

  // Step 1: Exit current aisle cleanly onto either North corridor (Z = -4.25) or South corridor (Z = 1.95)
  if (fromInBakery) {
    // Bakery is directly north of Cashier Zone — MUST go east via North corridor (Z = -4.25) or middle gap (Z = -0.2, X = -2.4)!
    if (!toInBakery) {
      pts.push(new THREE.Vector3(-4.2, 0, -4.15));
      pts.push(new THREE.Vector3(-2.45, 0, -4.15));
    }
  } else if (from.z < 1.3 && from.z > -3.6) {
    // Inside a vertical gondola aisle: exit south to Z = 1.95 corridor
    pts.push(new THREE.Vector3(from.x, 0, toInBakery ? -4.15 : 1.95));
  } else if (from.z > 4.2 && from.x < -1.2) {
    // Starting from front queue area: always sweep out east past front of counter first!
    pts.push(new THREE.Vector3(-1.1, 0, 4.85));
  }

  // Step 2: Route cleanly to target zone without ever crossing Cashier Forbidden zone
  if (toInBakery) {
    pts.push(new THREE.Vector3(-2.45, 0, -4.15));
    pts.push(new THREE.Vector3(to.x, 0, -4.15));
    pts.push(to.clone());
  } else if (toInQueue) {
    // Always approach checkout queue from the open front entrance corridor (X = -1.1, Z = 4.85)!
    if (pts.length > 0 && pts[pts.length - 1].z < -3.0) {
      pts.push(new THREE.Vector3(-2.45, 0, 1.95));
    }
    pts.push(new THREE.Vector3(-1.1, 0, 1.95));
    pts.push(new THREE.Vector3(-1.05, 0, 4.86));
    pts.push(to.clone());
  } else {
    // Heading to one of the 3 gondola aisles: travel along Z = 1.95 south corridor to target aisle X!
    if (pts.length > 0 && pts[pts.length - 1].z < -3.0) {
      pts.push(new THREE.Vector3(to.x, 0, -4.15));
      pts.push(to.clone());
    } else {
      pts.push(new THREE.Vector3(Math.max(-2.45, to.x), 0, 1.95));
      pts.push(to.clone());
    }
  }
  return pts;
}

export class CustomerAISystem {
  private scene: THREE.Scene;
  private custom: CustomTexturePack;
  private shelfPoints: ShelfPoint[];
  private coatFabricMat?: THREE.MeshLambertMaterial;
  private humans?: HumanModelPack;
  private tmpDir = new THREE.Vector3();
  private tmpLook = new THREE.Vector3();

  public shoppers: ActiveShopper[] = [];
  public shadowRig: RealisticHumanRig;
  public shadowActive = false;

  public doppelRig: RealisticHumanRig;
  public doppelState:
    | 'hidden'
    | 'window_peek'
    | 'front_door'
    | 'back_door'
    | 'lunging' = 'hidden';

  constructor(
    scene: THREE.Scene,
    custom: CustomTexturePack,
    shelfPoints: ShelfPoint[],
    coatFabricMat?: THREE.MeshLambertMaterial,
    humans?: HumanModelPack
  ) {
    this.scene = scene;
    this.custom = custom;
    this.shelfPoints = shelfPoints;
    this.coatFabricMat = coatFabricMat;
    this.humans = humans;

    // Tall Shadow Figure for yard / street sightings (Real 3D Human Silhouette!)
    this.shadowRig = this.humans?.maleCoat
      ? buildSkinnedRealHuman({
          model: this.humans.maleCoat,
          walkClip: this.humans.clips.maleWalk,
          idleClip: this.humans.clips.maleIdle,
          heightMeters: 2.02,
          isShadow: true
        })
      : buildRealisticHuman({
          faceTex: custom.wantedFaceFlat,
          coatColor: 0x050608,
          pantsColor: 0x040507,
          hatStyle: 'none',
          hatColor: 0x050608,
          heightScale: 1.15,
          isShadow: true
        });
    this.shadowRig.root.visible = false;
    this.scene.add(this.shadowRig.root);

    // The Terrifying Wanted Doppelganger ("Qidiruvdagi shaxs" — Real 3D Pale Trenchcoat Figure!)
    this.doppelRig = this.humans?.maleCoat
      ? buildSkinnedRealHuman({
          model: this.humans.maleCoat,
          walkClip: this.humans.clips.maleWalk,
          idleClip: this.humans.clips.maleIdle,
          heightMeters: 1.9,
          topColor: 0x181c22,
          bottomColor: 0x12151a,
          hatColor: 0x16191e,
          isDoppelganger: true
        })
      : buildRealisticHuman({
          faceTex: custom.wantedFaceFlat,
          coatFabricMat: this.coatFabricMat,
          coatColor: 0x262c30,
          pantsColor: 0x13161a,
          hatStyle: 'none',
          hatColor: 0x14171a,
          heightScale: 1.07,
          isDoppelganger: true
        });
    this.doppelRig.root.visible = false;
    this.scene.add(this.doppelRig.root);
  }

  private createShopperRig(profile: CustomerProfile): RealisticHumanRig {
    const h = this.humans;
    if (h) {
      // Pick distinct realistic 3D rigged human GLB & authentic 2004 Tashkent winter styling per character!
      if (profile.id === 'dilnoza' && h.femaleCoat) {
        return buildSkinnedRealHuman({
          model: h.femaleCoat,
          walkClip: h.clips.femaleWalk,
          idleClip: h.clips.femaleIdle,
          heightMeters: 1.7 * profile.heightScale,
          topColor: 0x6e3142,
          bottomColor: 0x24262e,
          hairColor: 0x231a15,
          matteTop: true
        });
      }
      if ((profile.id === 'rustam' || profile.id === 'anomaly_rustam') && h.hoodie) {
        return buildSkinnedRealHuman({
          model: h.hoodie,
          walkClip: h.clips.femaleWalk ?? h.clips.maleWalk,
          idleClip: h.clips.femaleIdle ?? h.clips.maleIdle,
          heightMeters: 1.77 * profile.heightScale,
          topColor: profile.isAnomaly ? 0x1f2830 : 0x2e4557,
          bottomColor: 0x1e2229,
          hairColor: 0x181412,
          hideFacewear: true,
          isDoppelganger: !!profile.isAnomaly
        });
      }
      if ((profile.id === 'aziz' || profile.id === 'aziz_2') && h.maleCasual) {
        return buildSkinnedRealHuman({
          model: h.maleCasual,
          walkClip: h.clips.maleWalk,
          idleClip: h.clips.maleIdle,
          heightMeters: 1.82 * profile.heightScale,
          topColor: 0x2d3a4a,
          bottomColor: 0x1c2129
        });
      }
      if (profile.id === 'olimjon' && h.maleCoat) {
        return buildSkinnedRealHuman({
          model: h.maleCoat,
          walkClip: h.clips.maleWalk,
          idleClip: h.clips.maleIdle,
          heightMeters: 1.8 * profile.heightScale,
          topColor: 0x4f493f,
          bottomColor: 0x2b2e33,
          hatColor: 0x332d26
        });
      }
      if (h.maleCasual) {
        return buildSkinnedRealHuman({
          model: h.maleCasual,
          walkClip: h.clips.maleWalk,
          idleClip: h.clips.maleIdle,
          heightMeters: 1.8 * profile.heightScale,
          topColor: profile.coatColor,
          bottomColor: profile.pantsColor,
          isDoppelganger: !!profile.isAnomaly
        });
      }
    }

    return buildRealisticHuman({
      faceTex: this.custom.npcFacesFlat[profile.faceIndex],
      coatFabricMat: this.coatFabricMat,
      coatColor: profile.coatColor,
      pantsColor: profile.pantsColor,
      hatStyle: profile.hatStyle,
      hatColor: profile.hatColor,
      heightScale: profile.heightScale,
      isDoppelganger: !!profile.isAnomaly
    });
  }

  spawnShopper(profile: CustomerProfile): ActiveShopper {
    const rig = this.createShopperRig(profile);
    // Stagger entering shoppers cleanly along Z so two customers never spawn inside each other at the door!
    const enteringCount = this.shoppers.filter((s) => s.state === 'entering' && s.rig.root.position.z > 6.0).length;
    rig.root.position.set((Math.random() - 0.5) * 0.9, 0, 8.8 + enteringCount * 2.2);
    rig.root.rotation.y = Math.PI;
    rig.basketGroup.visible = true;
    this.scene.add(rig.root);

    const shopper: ActiveShopper = {
      profile,
      rig,
      state: 'entering',
      remainingList: [...profile.shoppingList],
      pickedItems: [],
      currentShelf: null,
      pickTimer: 0,
      waypoints: [new THREE.Vector3(0, 0, 6.2), new THREE.Vector3(0, 0, 4.85), new THREE.Vector3(0, 0, 1.95)],
      wpIdx: 0,
      queueSlot: -1,
      walkPhase: Math.random() * 6,
      stuckTimer: 0,
      lastCheckPos: rig.root.position.clone(),
      lockedDoorKnockTimer: 0,
      crossedDoor: false
    };
    this.shoppers.push(shopper);
    return shopper;
  }

  getRegisterCustomer(): ActiveShopper | null {
    return this.shoppers.find((s) => s.state === 'at_register') ?? null;
  }

  dismissRegisterCustomer(onAllQueueDone?: () => void): void {
    const reg = this.getRegisterCustomer();
    if (!reg) return;
    reg.state = 'leaving';
    reg.queueSlot = -1;
    reg.rig.basketGroup.visible = false;
    // Step cleanly south toward window lane (Z = 5.38) so exiting shopper NEVER clips through queued customers!
    reg.waypoints = [
      new THREE.Vector3(reg.rig.root.position.x, 0, 5.38),
      new THREE.Vector3(0, 0, 5.42),
      new THREE.Vector3(0, 0, 7.6),
      new THREE.Vector3(3.8, 0, 11.4)
    ];
    reg.wpIdx = 0;

    // Advance remaining queued shoppers forward one slot!
    this.advanceQueue();
    if (onAllQueueDone && this.shoppers.every((s) => s.state === 'leaving')) {
      onAllQueueDone();
    }
  }

  private advanceQueue(): void {
    const queued = this.shoppers
      .filter((s) => s.state === 'queued' || s.state === 'walking_to_queue')
      .sort((a, b) => a.queueSlot - b.queueSlot);

    queued.forEach((s, idx) => {
      s.queueSlot = idx;
      s.state = 'walking_to_queue';
      const targetSlot = QUEUE_SLOTS[Math.min(idx, QUEUE_SLOTS.length - 1)];
      // Already in front queue line -> step cleanly sideways along customer side; otherwise route safely around counter!
      s.waypoints =
        s.rig.root.position.z > 4.25
          ? [targetSlot.clone()]
          : buildSafeShopPath(s.rig.root.position, targetSlot);
      s.wpIdx = 0;
    });
  }

  /**
   * Ensures the front-most shopper in the checkout lane ALWAYS owns Slot 0 (register),
   * preventing a latecomer assigned Slot 0 from ever deadlocking behind someone already standing in Slot 1!
   */
  private reconcileQueue(): void {
    const hasAtRegister = this.shoppers.some((s) => s.state === 'at_register');
    const inLine = this.shoppers.filter((s) => s.state === 'queued' || s.state === 'walking_to_queue');
    if (inLine.length === 0) return;

    const slot0 = QUEUE_SLOTS[0];
    const startSlot = hasAtRegister ? 1 : 0;

    // Sort strictly by true physical closeness to the checkout register (people already in front lane Z > 4.2 first!)
    const score = (s: ActiveShopper): number => {
      const p = s.rig.root.position;
      const inFrontLane = p.z > 4.15;
      const distToReg = Math.hypot(p.x - slot0.x, p.z - slot0.z);
      return (inFrontLane ? 0 : 20) + distToReg;
    };
    const ordered = [...inLine].sort((a, b) => score(a) - score(b));

    let changed = false;
    ordered.forEach((s, idx) => {
      const desiredSlot = Math.min(startSlot + idx, QUEUE_SLOTS.length - 1);
      if (s.queueSlot !== desiredSlot) {
        changed = true;
      }
      // Also promote any stationary 'queued' shopper who now owns Slot 0 (empty register!)
      if (desiredSlot === 0 && s.state === 'queued') {
        changed = true;
      }
    });

    if (!changed) return;

    ordered.forEach((s, idx) => {
      const desiredSlot = Math.min(startSlot + idx, QUEUE_SLOTS.length - 1);
      const targetSlot = QUEUE_SLOTS[desiredSlot];
      const alreadyThere = s.rig.root.position.distanceTo(targetSlot) < 0.22;
      s.queueSlot = desiredSlot;
      if (desiredSlot === 0 || !alreadyThere) {
        s.state = 'walking_to_queue';
        s.waypoints =
          s.rig.root.position.z > 4.15
            ? [targetSlot.clone()]
            : buildSafeShopPath(s.rig.root.position, targetSlot);
        s.wpIdx = 0;
        s.stuckTimer = 0;
      }
    });
  }

  private nextAvailableQueueSlot(): number {
    const used = new Set(this.shoppers.filter((s) => s.queueSlot >= 0).map((s) => s.queueSlot));
    for (let i = 0; i < QUEUE_SLOTS.length; i++) {
      if (!used.has(i)) return i;
    }
    return QUEUE_SLOTS.length - 1;
  }

  private pickShelfFor(key: ProductKey): ShelfPoint {
    const match = this.shelfPoints.filter((sp) => sp.productKey === key);
    if (match.length > 0) return match[Math.floor(Math.random() * match.length)];
    return this.shelfPoints[Math.floor(Math.random() * this.shelfPoints.length)];
  }

  setShadow(visible: boolean, pos?: THREE.Vector3): void {
    this.shadowActive = visible;
    this.shadowRig.root.visible = visible;
    if (pos) this.shadowRig.root.position.copy(pos);
  }

  setDoppelState(
    state: 'hidden' | 'window_peek' | 'front_door' | 'back_door' | 'lunging',
    pos?: THREE.Vector3
  ): void {
    this.doppelState = state;
    this.doppelRig.root.visible = state !== 'hidden';
    if (pos) {
      this.doppelRig.root.position.copy(pos);
    } else if (state === 'window_peek') {
      // Pressing right outside the right storefront vitrine window, face centered at eye level!
      this.doppelRig.root.position.set(2.72, 0.14, 6.42);
      this.doppelRig.root.rotation.y = Math.PI;
    } else if (state === 'front_door') {
      this.doppelRig.root.position.set(0.05, 0, 6.58);
      this.doppelRig.root.rotation.y = Math.PI;
    } else if (state === 'back_door') {
      this.doppelRig.root.position.set(2.6, 0, -14.2);
      this.doppelRig.root.rotation.y = 0;
    }
  }

  private disposeRig(rig: RealisticHumanRig): void {
    if (rig.mixer) {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.mixer.getRoot());
    }
    const disposeMat = (m: THREE.Material) => {
      // Never dispose shared cached textures; only dispose per-shopper cloned materials
      m.dispose();
    };
    rig.root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      // Only dispose geometries created exclusively for the basket/procedural rig (never shared GLB or productGeoCache)
      if (obj.parent === rig.basketGroup && obj.name !== 'shared_product') {
        mesh.geometry?.dispose();
      }
      // Skinned GLB rigs share their Lambert materials across ALL clones of the same archetype —
      // disposing one shopper's materials would white-out every other living shopper of that type!
      if (rig.isSkinned) return;
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(disposeMat);
      } else if (mesh.material && obj.name !== 'shared_product') {
        disposeMat(mesh.material);
      }
    });
  }

  resetAll(): void {
    this.shoppers.forEach((s) => {
      this.disposeRig(s.rig);
      this.scene.remove(s.rig.root);
    });
    this.shoppers = [];
    this.setShadow(false);
    this.setDoppelState('hidden');
  }

  /**
   * Forces actual GPU shader compilation AND full texture/mipmap upload for ALL 4 human archetypes,
   * shadow/doppelganger, and scene materials ONCE into a tiny 64x64 offscreen target at startup!
   * Eliminates the 1.8s Start-Shift freeze and mid-game shopper-spawn micro-stutters 100%!
   */
  warmupShaders(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    const prevShadow = this.shadowRig.root.visible;
    const prevDoppel = this.doppelRig.root.visible;
    const prevShadowPos = this.shadowRig.root.position.clone();
    const prevDoppelPos = this.doppelRig.root.position.clone();

    this.shadowRig.root.visible = true;
    this.doppelRig.root.visible = true;
    this.shadowRig.root.position.set(-2.5, 0, 1.5);
    this.doppelRig.root.position.set(2.5, 0, 1.5);

    const dummies = [
      this.createShopperRig(WAVE_1_CUSTOMERS[0]),
      this.createShopperRig(WAVE_1_CUSTOMERS[1]),
      this.createShopperRig(WAVE_2_QUEUE_CUSTOMERS[0]),
      this.createShopperRig(WAVE_2_QUEUE_CUSTOMERS[1])
    ];
    dummies.forEach((d, idx) => {
      d.root.position.set(-1.5 + idx * 1.0, 0, 1.8);
      d.basketGroup.visible = true;
      this.scene.add(d.root);
    });

    const warmCam = new THREE.PerspectiveCamera(75, 1, 0.1, 45);
    warmCam.position.set(0, 1.6, 5.2);
    warmCam.lookAt(0, 1.1, 0);
    const prevTarget = renderer.getRenderTarget();
    // 1. Pre-compile sRGB screen-framebuffer shaders for all 4 skinned humans & scene props!
    renderer.setRenderTarget(null);
    renderer.compile(this.scene, warmCam);
    // 2. Also pre-compile linear RenderTarget shader variants & upload textures into 64x64 target!
    const rt = new THREE.WebGLRenderTarget(64, 64);
    renderer.setRenderTarget(rt);
    renderer.render(this.scene, warmCam);
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(prevTarget);
    rt.dispose();

    dummies.forEach((d) => {
      this.disposeRig(d);
      this.scene.remove(d.root);
    });
    this.shadowRig.root.visible = prevShadow;
    this.doppelRig.root.visible = prevDoppel;
    this.shadowRig.root.position.copy(prevShadowPos);
    this.doppelRig.root.position.copy(prevDoppelPos);
  }

  private animateHuman(
    rig: RealisticHumanRig,
    moving: boolean,
    reaching: boolean,
    phase: number,
    dt: number,
    speed = 1.15
  ): void {
    // Real skeletal AnimationMixer path for downloaded 3D GLB human characters (root-motion stripped!)
    if (rig.isSkinned && rig.mixer) {
      const targetAnim: 'walk' | 'idle' = moving ? 'walk' : 'idle';
      const walkRate = THREE.MathUtils.clamp(speed / 1.32, 0.65, 1.05);
      if (rig.currentAnim !== targetAnim && rig.walkAction && rig.idleAction) {
        if (targetAnim === 'walk') {
          rig.walkAction.reset().setEffectiveTimeScale(walkRate).fadeIn(0.22).play();
          rig.idleAction.fadeOut(0.22);
        } else {
          rig.idleAction.reset().fadeIn(0.25).play();
          rig.walkAction.fadeOut(0.25);
        }
        rig.currentAnim = targetAnim;
      } else if (moving && rig.walkAction) {
        rig.walkAction.setEffectiveTimeScale(walkRate);
      }

      rig.mixer.update(dt);
      rig.root.position.y = 0;

      // Keep upright shopping basket gently swinging alongside hand when walking
      if (rig.basketGroup.visible) {
        rig.basketGroup.rotation.x = moving ? Math.sin(phase) * 0.14 : 0;
        rig.basketGroup.position.y = 0.72 + (moving ? Math.abs(Math.sin(phase)) * 0.025 : 0);
      }
      void reaching;
      return;
    }

    if (moving) {
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      rig.leftHip.rotation.x = s * 0.48;
      rig.rightHip.rotation.x = -s * 0.48;
      rig.leftKnee.rotation.x = Math.max(0, -c * 0.55);
      rig.rightKnee.rotation.x = Math.max(0, c * 0.55);
      rig.leftShoulder.rotation.x = -s * 0.22; // steadier holding basket
      rig.rightShoulder.rotation.x = s * 0.35;
      rig.rightElbow.rotation.x = -0.18;
      rig.root.position.y = Math.abs(s) * 0.032;
    } else {
      rig.leftHip.rotation.x *= 0.85;
      rig.rightHip.rotation.x *= 0.85;
      rig.leftKnee.rotation.x *= 0.85;
      rig.rightKnee.rotation.x *= 0.85;
      rig.leftShoulder.rotation.x *= 0.85;
      rig.root.position.y = 0;
      if (reaching) {
        rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -1.25, 0.14);
        rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.35, 0.14);
      } else {
        rig.rightShoulder.rotation.x *= 0.85;
        rig.rightElbow.rotation.x *= 0.85;
      }
    }
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    frontDoorLocked: boolean,
    onCustomerReachedRegister: (shopper: ActiveShopper) => void,
    onCustomerExited: (shopper: ActiveShopper) => void,
    onLockedDoorKnock?: (shopper: ActiveShopper) => void,
    onCustomerDoorCross?: (shopper: ActiveShopper, entering: boolean) => void
  ): { frontDoorNeeded: boolean } {
    let frontDoorNeeded = false;
    const toRemove: ActiveShopper[] = [];

    // Keep queue order physically consistent so a shopper already at Slot 1 NEVER blocks Slot 0!
    this.reconcileQueue();

    for (const s of this.shoppers) {
      const pos = s.rig.root.position;
      if (!frontDoorLocked && Math.abs(pos.z - 6.0) < 1.35 && Math.abs(pos.x) < 1.5) {
        frontDoorNeeded = true;
      }

      if (
        s.state === 'entering' ||
        s.state === 'walking_to_shelf' ||
        s.state === 'walking_to_queue' ||
        s.state === 'leaving'
      ) {
        const target = s.waypoints[s.wpIdx];
        if (!target) continue;

        // Physically stop entering / leaving shoppers at a LOCKED front glass door & knock!
        if (frontDoorLocked) {
          const blockedEntering =
            s.state === 'entering' && pos.z > 6.18 && pos.z < 7.05 && target.z < 6.3 && Math.abs(pos.x) < 1.35;
          const blockedLeaving =
            s.state === 'leaving' && pos.z < 5.75 && pos.z > 4.95 && target.z > 5.7 && Math.abs(pos.x) < 1.35;
          if (blockedEntering || blockedLeaving) {
            const faceYaw = blockedEntering ? Math.PI : 0;
            s.rig.root.rotation.y = lerpAngle(s.rig.root.rotation.y, faceYaw, Math.min(1, dt * 6));
            this.animateHuman(s.rig, false, false, s.walkPhase, dt);
            s.stuckTimer = 0;
            s.lockedDoorKnockTimer -= dt;
            if (s.lockedDoorKnockTimer <= 0) {
              s.lockedDoorKnockTimer = 4.6;
              onLockedDoorKnock?.(s);
            }
            continue;
          }
        }

        const dir = this.tmpDir.subVectors(target, pos);
        dir.y = 0;
        const dist = dir.length();
        // Calm, realistic indoor minimarket walking pace (matches in-place walk stride with zero skating!)
        const speed = s.profile.isAnomaly ? 0.92 : 1.15;

        if (dist < 0.18) {
          s.wpIdx++;
          s.walkPhase += dt * 5.2;
          this.animateHuman(s.rig, true, false, s.walkPhase, dt, speed);
          if (s.wpIdx >= s.waypoints.length) {
            if (s.state === 'entering') {
              // Go pick first product off shelf via guaranteed Cashier-free safe route!
              const nextKey = s.remainingList[0];
              const shelf = this.pickShelfFor(nextKey);
              s.currentShelf = shelf;
              s.state = 'walking_to_shelf';
              s.waypoints = buildSafeShopPath(pos, shelf.standPos);
              s.wpIdx = 0;
            } else if (s.state === 'walking_to_shelf') {
              s.state = 'picking';
              s.pickTimer = 1.2;
            } else if (s.state === 'walking_to_queue') {
              if (s.queueSlot === 0) {
                s.state = 'at_register';
                s.rig.basketGroup.visible = false; // Placed items onto the checkout belt!
                onCustomerReachedRegister(s);
              } else {
                s.state = 'queued';
              }
            } else if (s.state === 'leaving') {
              toRemove.push(s);
            }
          }
        } else {
          dir.normalize();
          // Non-deadlocking personal-space avoidance (other shoppers + player!)
          let moveSpeed = speed;
          let sidePush = 0;
          const perpX = -dir.z;
          const perpZ = dir.x;
          for (const other of this.shoppers) {
            if (other === s) continue;
            const ox = pos.x - other.rig.root.position.x;
            const oz = pos.z - other.rig.root.position.z;
            const od = Math.hypot(ox, oz);
            if (od > 0.001 && od < 0.78) {
              const ahead = (-ox * dir.x + -oz * dir.z) / od;
              const otherMoving =
                other.state === 'entering' ||
                other.state === 'walking_to_shelf' ||
                other.state === 'walking_to_queue' ||
                other.state === 'leaving';
              if (ahead > 0.45 && otherMoving) {
                moveSpeed *= 0.62;
              }
              const sideDot = ox * perpX + oz * perpZ;
              let sideSign = sideDot >= 0 ? 1 : -1;
              if (pos.z > 4.0 && perpZ * sideSign < 0) {
                sideSign = -sideSign;
              }
              sidePush += sideSign * (0.78 - od) * 1.15 * dt;
            }
          }
          // Gentle sidestep around the player so shoppers don't walk directly through you
          const px = pos.x - playerPos.x;
          const pz = pos.z - playerPos.z;
          const pd = Math.hypot(px, pz);
          if (pd > 0.001 && pd < 0.75) {
            const sideDot = px * perpX + pz * perpZ;
            const sideSign = sideDot >= 0 ? 1 : -1;
            sidePush += sideSign * (0.75 - pd) * 1.3 * dt;
          }
          pos.x += perpX * THREE.MathUtils.clamp(sidePush, -0.8 * dt, 0.8 * dt);
          pos.z += perpZ * THREE.MathUtils.clamp(sidePush, -0.8 * dt, 0.8 * dt);
          pos.addScaledVector(dir, Math.min(dist, moveSpeed * dt));

          // Failsafe anti-stuck watchdog: guarantees NO shopper can EVER permanently freeze anywhere!
          if (pos.distanceTo(s.lastCheckPos) > 0.16) {
            s.lastCheckPos.copy(pos);
            s.stuckTimer = 0;
          } else {
            s.stuckTimer += dt;
            if (s.stuckTimer > 2.0) {
              if (dist < 1.35) {
                pos.copy(target);
              } else {
                pos.addScaledVector(dir, 0.65);
              }
              s.lastCheckPos.copy(pos);
              s.stuckTimer = 0;
            }
          }
          // Hard keep-out guard: mathematically impossible for any customer to enter player's cashier area or clip counter!
          if (
            pos.x > CASHIER_FORBIDDEN.minX &&
            pos.x < CASHIER_FORBIDDEN.maxX &&
            pos.z > CASHIER_FORBIDDEN.minZ &&
            pos.z < CASHIER_FORBIDDEN.maxZ
          ) {
            const dEast = Math.abs(pos.x - CASHIER_FORBIDDEN.maxX);
            const dSouth = Math.abs(pos.z - CASHIER_FORBIDDEN.maxZ);
            const dNorth = Math.abs(pos.z - CASHIER_FORBIDDEN.minZ);
            if (dSouth <= dEast && dSouth <= dNorth) pos.z = CASHIER_FORBIDDEN.maxZ + 0.05;
            else if (dEast <= dNorth) pos.x = CASHIER_FORBIDDEN.maxX + 0.05;
            else pos.z = CASHIER_FORBIDDEN.minZ - 0.05;
          }
          // Smooth corner turning (eliminates abrupt 180-degree snaps!)
          const targetYaw = Math.atan2(dir.x, dir.z);
          s.rig.root.rotation.y = lerpAngle(s.rig.root.rotation.y, targetYaw, Math.min(1, dt * 8.5));
          s.walkPhase += dt * 5.2 * (moveSpeed / speed);
          this.animateHuman(s.rig, moveSpeed > 0.35, false, s.walkPhase, dt, Math.max(0.65, moveSpeed));
        }
      } else if (s.state === 'picking') {
        // Face shelf smoothly, pause naturally to pick product into shopping basket!
        if (s.currentShelf) {
          const toShelf = this.tmpLook.subVectors(s.currentShelf.lookPos, pos);
          s.rig.root.rotation.y = lerpAngle(
            s.rig.root.rotation.y,
            Math.atan2(toShelf.x, toShelf.z),
            Math.min(1, dt * 7.5)
          );
        }
        this.animateHuman(s.rig, false, true, s.walkPhase, dt);
        s.pickTimer -= dt;
        if (s.pickTimer <= 0) {
          const takenKey = s.remainingList.shift();
          if (takenKey) {
            s.pickedItems.push(takenKey);
            // Hide one visible mesh from that shelf & put mini product in customer's basket!
            if (s.currentShelf) {
              const visibleItem = s.currentShelf.items.find((m) => m.visible);
              if (visibleItem) visibleItem.visible = false;
            }
            const mini = makeProductMesh(takenKey, this.custom);
            mini.name = 'shared_product';
            mini.scale.setScalar(0.68);
            mini.position.set(
              (s.pickedItems.length % 2 === 0 ? 0.05 : -0.05),
              -0.02,
              -0.08 + (s.pickedItems.length - 1) * 0.055
            );
            s.rig.basketGroup.add(mini);
          }

          if (s.remainingList.length > 0 && s.pickedItems.length < 2) {
            // Walk to second shelf item via guaranteed Cashier-free safe route!
            const nextShelf = this.pickShelfFor(s.remainingList[0]);
            s.currentShelf = nextShelf;
            s.state = 'walking_to_shelf';
            s.waypoints = buildSafeShopPath(pos, nextShelf.standPos);
            s.wpIdx = 0;
          } else {
            // Finish grabbing remaining items and walk around front of counter into checkout queue!
            while (s.remainingList.length > 0) {
              s.pickedItems.push(s.remainingList.shift()!);
            }
            const slot = this.nextAvailableQueueSlot();
            s.queueSlot = slot;
            s.state = 'walking_to_queue';
            s.waypoints = buildSafeShopPath(pos, QUEUE_SLOTS[slot]);
            s.wpIdx = 0;
          }
        }
      } else if (s.state === 'queued' || s.state === 'at_register') {
        if (s.state === 'at_register') s.rig.basketGroup.visible = false;
        this.animateHuman(s.rig, false, false, s.walkPhase, dt);
        const lookTarget = s.state === 'at_register' ? playerPos : QUEUE_SLOTS[0];
        const toT = this.tmpLook.subVectors(lookTarget, pos);
        const targetYaw = Math.atan2(toT.x, toT.z);
        const diff = Math.atan2(Math.sin(targetYaw - s.rig.root.rotation.y), Math.cos(targetYaw - s.rig.root.rotation.y));
        s.rig.root.rotation.y += diff * Math.min(1, dt * 7.5);
        if (s.profile.isAnomaly) {
          // Uncanny stiff tilted head + jerky nervous twitching!
          const twitch = Math.sin(elapsed * 33) > 0.72 ? (Math.random() - 0.5) * 0.25 : 0;
          if (s.rig.headBone) s.rig.headBone.rotation.z += 0.28 + twitch;
          else s.rig.head.rotation.z = 0.28 + twitch;
        }
      }

      // Physical front-door crossing: the shopper pushes the glass door open, walks through,
      // and it swings shut behind them (fires the shop bell exactly at the doorway!)!
      if (
        s.state === 'entering' ||
        s.state === 'walking_to_shelf' ||
        s.state === 'walking_to_queue' ||
        s.state === 'leaving'
      ) {
        const insideNow = pos.z < 6.0;
        if (!s.crossedDoor && insideNow) {
          s.crossedDoor = true;
          onCustomerDoorCross?.(s, true);
        } else if (s.crossedDoor && !insideNow) {
          s.crossedDoor = false;
          onCustomerDoorCross?.(s, false);
        }
      }
    }

    for (const dead of toRemove) {
      this.disposeRig(dead.rig);
      this.scene.remove(dead.rig.root);
      this.shoppers = this.shoppers.filter((x) => x !== dead);
      onCustomerExited(dead);
    }

    // Shadow subtle breathing + stare
    if (this.shadowActive) {
      this.shadowRig.mixer?.update(dt);
      this.shadowRig.root.lookAt(playerPos.x, 0, playerPos.z);
      if (this.shadowRig.headBone) this.shadowRig.headBone.rotation.z += Math.sin(elapsed * 3.0) * 0.1;
      else this.shadowRig.head.rotation.z = Math.sin(elapsed * 3.0) * 0.1;
    }

    // Doppelganger eerie skeletal animations (natural motionless predator stare + unsettling head twitch!)
    if (this.doppelState === 'front_door' || this.doppelState === 'back_door' || this.doppelState === 'window_peek') {
      this.doppelRig.mixer?.update(dt);
      const twitch = Math.sin(elapsed * 35) > 0.76 ? (Math.random() - 0.5) * 0.28 : 0;
      if (this.doppelRig.headBone) {
        this.doppelRig.headBone.rotation.z += 0.18 + twitch;
      } else {
        this.doppelRig.head.rotation.z = 0.2 + twitch;
        if (this.doppelState !== 'window_peek') {
          this.doppelRig.rightShoulder.rotation.x = -1.25 + Math.sin(elapsed * 8.5) * 0.24;
        } else {
          this.doppelRig.leftShoulder.rotation.x = -1.35;
          this.doppelRig.rightShoulder.rotation.x = -1.35;
        }
      }
    } else if (this.doppelState === 'lunging') {
      frontDoorNeeded = true;
      this.doppelRig.mixer?.update(dt * 1.6);
      if (this.doppelRig.headBone) {
        this.doppelRig.headBone.rotation.z += (Math.random() - 0.5) * 0.35;
      } else {
        this.doppelRig.head.rotation.z = (Math.random() - 0.5) * 0.45;
        this.doppelRig.leftShoulder.rotation.x = -1.7;
        this.doppelRig.rightShoulder.rotation.x = -1.7;
      }
    }

    return { frontDoorNeeded };
  }
}
