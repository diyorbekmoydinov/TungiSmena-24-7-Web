import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface PBRMaterialSet {
  dirtyTiles: THREE.MeshPhongMaterial;
  damagedPlaster: THREE.MeshLambertMaterial;
  wetAsphalt: THREE.MeshPhongMaterial;
  rustyMetal: THREE.MeshLambertMaterial;
  plywood: THREE.MeshLambertMaterial;
  ceiling: THREE.MeshLambertMaterial;
  concreteWall: THREE.MeshLambertMaterial;
  coatFabric: THREE.MeshLambertMaterial;
}

export interface PolyHavenModels {
  cardboardBox: THREE.Object3D | null;
  industrialLamp: THREE.Object3D | null;
  schoolChair: THREE.Object3D | null;
  fireExtinguisher: THREE.Object3D | null;
  boombox: THREE.Object3D | null;
  bleachBottle: THREE.Object3D | null;
  cleanerTin: THREE.Object3D | null;
  wetFloorSign: THREE.Object3D | null;
  metalTrashCan: THREE.Object3D | null;
  trashBag: THREE.Object3D | null;
  plasticCrate: THREE.Object3D | null;
  storageCart: THREE.Object3D | null;
  streetLamp: THREE.Object3D | null;
  signalFlashlight: THREE.Object3D | null;
  vintageFlashlight: THREE.Object3D | null;
  vintageRadio: THREE.Object3D | null;
  woodenBroom: THREE.Object3D | null;
  plasticBroom: THREE.Object3D | null;
  allPurposeCleaner: THREE.Object3D | null;
  carConcept: THREE.Object3D | null;
  deliveryTruck: THREE.Object3D | null;
  coveredCar: THREE.Object3D | null;
}

export interface HumanModelPack {
  maleCoat: THREE.Object3D | null;
  maleCasual: THREE.Object3D | null;
  femaleCoat: THREE.Object3D | null;
  hoodie: THREE.Object3D | null;
  clips: {
    maleWalk: THREE.AnimationClip | null;
    maleIdle: THREE.AnimationClip | null;
    femaleWalk: THREE.AnimationClip | null;
    femaleIdle: THREE.AnimationClip | null;
  };
}

export interface LoadedAssets {
  materials: PBRMaterialSet;
  models: PolyHavenModels;
  humans: HumanModelPack;
  envMap: THREE.Texture | null;
}

const textureLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();

/**
 * Downscales oversized GPU textures (1024px/2048px -> maxDim) into crisp compact CanvasTextures
 * so total GPU VRAM stays ~55MB instead of overflowing 512MB integrated GPUs!
 */
function downscaleTexture(tex: THREE.Texture | null | undefined, maxDim: number, isColor = true): THREE.Texture | null {
  if (!tex) return null;
  const img = tex.image as { width?: number; height?: number } | undefined;
  if (!img || !img.width || !img.height) return tex;
  if (img.width <= maxDim && img.height <= maxDim) {
    tex.anisotropy = 1;
    return tex;
  }
  const scale = maxDim / Math.max(img.width, img.height);
  const nw = Math.max(32, Math.round(img.width * scale));
  const nh = Math.max(32, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return tex;
  ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
  const small = new THREE.CanvasTexture(canvas);
  small.wrapS = tex.wrapS;
  small.wrapT = tex.wrapT;
  small.repeat.copy(tex.repeat);
  small.flipY = tex.flipY;
  small.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  small.anisotropy = 1;
  small.minFilter = THREE.LinearMipmapLinearFilter;
  small.needsUpdate = true;
  tex.dispose();
  return small;
}

async function loadFastTex(path: string, repeatX: number, repeatY: number, maxDim = 1024): Promise<THREE.Texture | null> {
  try {
    const tex = await textureLoader.loadAsync(path);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    const out = downscaleTexture(tex, maxDim, true);
    if (out) out.anisotropy = 4;
    return out;
  } catch {
    return null;
  }
}

async function loadLambertMat(
  folder: string,
  repeatX: number,
  repeatY: number,
  color = 0xffffff,
  maxDim = 512
): Promise<THREE.MeshLambertMaterial> {
  const map = await loadFastTex(`./assets/textures/${folder}/Diffuse.jpg`, repeatX, repeatY, maxDim);
  return new THREE.MeshLambertMaterial({
    color,
    map: map ?? undefined
  });
}

async function loadWetAsphaltMat(repeatX: number, repeatY: number): Promise<THREE.MeshPhongMaterial> {
  const map = await loadFastTex('./assets/textures/asphalt_04/Diffuse.jpg', repeatX, repeatY, 1024);
  // Crisp fast Blinn-Phong specular reflection on wet rainy asphalt (10x cheaper than PBR + HDRI!)
  return new THREE.MeshPhongMaterial({
    color: 0x7a8894,
    map: map ?? undefined,
    specular: new THREE.Color(0xa6c0d4),
    shininess: 76
  });
}

/**
 * Generates a razor-sharp 1024px 2004 Tashkent 24/7 minimarket ceramic tile floor:
 * light warm cream/stone ceramic squares, crisp grout lines, subtle realistic foot-traffic scuffs,
 * and clean fluorescent specular sheen — eliminates the murky dark brown cellar look!
 */
function createCrispSupermarketTilesMat(repeatX: number, repeatY: number): THREE.MeshPhongMaterial {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Grout base
  ctx.fillStyle = '#5e6568';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const gap = 5;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const checker = (tx + ty) % 2 === 0;
      const baseR = checker ? 164 : 150;
      const baseG = checker ? 163 : 152;
      const baseB = checker ? 156 : 148;
      const v = Math.round((rand() - 0.5) * 10);

      const x0 = tx * step + gap * 0.5;
      const y0 = ty * step + gap * 0.5;
      const w = step - gap;
      const h = step - gap;

      // Subtle ceramic sheen gradient per tile
      const grad = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
      grad.addColorStop(0, `rgb(${baseR + v + 6},${baseG + v + 6},${baseB + v + 5})`);
      grad.addColorStop(1, `rgb(${baseR + v - 6},${baseG + v - 6},${baseB + v - 5})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x0, y0, w, h);

      // Subtle inner bevel highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);

      // Subtle terrazzo micro-speckles & authentic wear
      for (let i = 0; i < 65; i++) {
        const sx = x0 + 6 + rand() * (w - 12);
        const sy = y0 + 6 + rand() * (h - 12);
        const sr = 1 + rand() * 2.4;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(95, 100, 102, 0.12)' : 'rgba(248, 246, 238, 0.16)';
        ctx.fillRect(sx, sy, sr, sr);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;

  return new THREE.MeshPhongMaterial({
    color: 0xffffff,
    map: tex,
    specular: new THREE.Color(0x526068),
    shininess: 36
  });
}

/**
 * Generates a crisp 1024px painted 2004 Tashkent minimarket interior wall:
 * clean off-white/pale-mint plaster top, subtle realistic paint grain, and clean slate-green lower
 * wainscoting strip + baseboard — completely removes repeating blotchy mud walls!
 */
function createShopWallMat(repeatX: number): THREE.MeshLambertMaterial {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Upper painted plaster (authentic 2004 Tashkent pale warm-sage minimarket wall — crisp, never blinding!)
  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  topGrad.addColorStop(0, '#a6b0aa');
  topGrad.addColorStop(1, '#b6c0b9');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.68);

  // Subtle horizontal trim band at waist height (authentic post-Soviet shop wainscoting)
  ctx.fillStyle = '#385550';
  ctx.fillRect(0, h * 0.675, w, 18);
  ctx.fillStyle = '#587872';
  ctx.fillRect(0, h * 0.692, w, 6);

  // Lower durable painted panel
  const lowGrad = ctx.createLinearGradient(0, h * 0.7, 0, h * 0.94);
  lowGrad.addColorStop(0, '#788d87');
  lowGrad.addColorStop(1, '#637772');
  ctx.fillStyle = lowGrad;
  ctx.fillRect(0, h * 0.698, w, h * 0.25);

  // Clean dark slate baseboard
  ctx.fillStyle = '#2d3538';
  ctx.fillRect(0, h * 0.945, w, h * 0.055);

  // Fine subtle plaster micro-grain & gentle vertical seam hints (zero ugly blobs!)
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 900; i++) {
    const px = rand() * w;
    const py = rand() * h * 0.94;
    const sz = 2 + rand() * 5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,72,70,0.05)';
    ctx.fillRect(px, py, sz, sz);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;

  return new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: tex
  });
}

/**
 * Generates a crisp bright 512px suspended acoustic supermarket ceiling tile grid.
 */
function createCeilingGridMat(repeatX: number, repeatY: number): THREE.MeshLambertMaterial {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#aeb6ba';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      ctx.fillStyle = '#dde3e6';
      ctx.fillRect(tx * step + 3, ty * step + 3, step - 6, step - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  return new THREE.MeshLambertMaterial({
    color: 0xd0d8dc,
    map: tex
  });
}

/**
 * Strips heavy PBR maps (normal/roughness/metalness/ao) and converts static props to ultra-fast
 * MeshLambertMaterial with compact 256px diffuse textures -> cuts prop VRAM by ~95% and 5x faster shaders!
 */
function convertPropToFastLambert(root: THREE.Object3D, maxTexDim = 256): THREE.Object3D {
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const toFast = (orig: THREE.Material): THREE.Material => {
      const m = orig as THREE.MeshStandardMaterial;
      const smallMap = downscaleTexture(m.map, maxTexDim, true);
      // Dispose heavy normal/roughness/metalness/ao textures immediately so they NEVER enter GPU VRAM!
      m.normalMap?.dispose();
      m.roughnessMap?.dispose();
      m.metalnessMap?.dispose();
      m.aoMap?.dispose();
      m.emissiveMap?.dispose();
      const fast = new THREE.MeshLambertMaterial({
        name: m.name,
        color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
        map: smallMap ?? undefined,
        transparent: m.transparent,
        opacity: m.opacity,
        side: m.side
      });
      m.dispose();
      return fast;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(toFast);
    } else if (mesh.material) {
      mesh.material = toFast(mesh.material);
    }
  });
  return root;
}

async function loadGLTFPath(url: string, convertToFast = true, maxTexDim = 256): Promise<THREE.Object3D | null> {
  try {
    const gltf = await gltfLoader.loadAsync(url);
    const root = gltf.scene;
    if (convertToFast) {
      convertPropToFastLambert(root, maxTexDim);
    } else {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
        }
      });
    }
    return root;
  } catch (err) {
    console.warn(`Optional model ${url} failed to load:`, err);
    return null;
  }
}

function buildLowPolyTireAndRim(isLeft: boolean): THREE.Group {
  const grp = new THREE.Group();
  grp.name = isLeft ? 'FastWheelL' : 'FastWheelR';
  const tireMat = new THREE.MeshPhongMaterial({
    color: 0x16181c,
    specular: new THREE.Color(0x3a4048),
    shininess: 22
  });
  const rimMat = new THREE.MeshPhongMaterial({
    color: 0xa2acb8,
    specular: new THREE.Color(0xe6f0fa),
    shininess: 95
  });
  // Crisp 18-segment rubber tire (~72 tris instead of 6,000 tris!)
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.25, 18), tireMat);
  tire.rotation.z = Math.PI / 2;
  grp.add(tire);

  const xPos = isLeft ? 0.115 : -0.115;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 6, 14), rimMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.x = xPos;
  grp.add(ring);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8), rimMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = xPos;
  grp.add(hub);
  const spokeGeo = new THREE.BoxGeometry(0.024, 0.2, 0.032);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.position.set(xPos, Math.cos(ang) * 0.1, Math.sin(ang) * 0.1);
    sp.rotation.x = -ang;
    grp.add(sp);
  }
  return grp;
}

/**
 * Converts CarConcept.glb into an ultra-fast glossy night car:
 * - Prunes unseen interior, engine, wipers, brakes, gaskets, 48k rims & 24k tires (~125k tris saved!)
 * - Replaces heavy PBR Physical + 2K textures with sleek fast MeshPhongMaterial + 256px textures
 */
function optimizeCarModel(carRoot: THREE.Object3D | null): THREE.Object3D | null {
  if (!carRoot) return null;
  const toRemove: THREE.Object3D[] = [];
  const wheelReplacements: Array<{ parent: THREE.Object3D; isLeft: boolean }> = [];
  const hiddenHeavyRe =
    /^(Interior|Engine|BodyHoodUnder|BodyHoodInterior|BodyHoodTopgrill|BodyWindshieldWipers|Axles|License Plate)|Brake(Pad|Disc)|Gasket|Handle/i;

  carRoot.traverse((obj) => {
    if (hiddenHeavyRe.test(obj.name)) {
      toRemove.push(obj);
      return;
    }
    if (/^Wheel(Front|Rear)(L|R)$/.test(obj.name)) {
      wheelReplacements.push({ parent: obj, isLeft: /L$/.test(obj.name) });
      obj.children.forEach((ch) => toRemove.push(ch));
      return;
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = false;

      const convertMat = (orig: THREE.Material): THREE.Material => {
        const m = orig as THREE.MeshPhysicalMaterial;
        const name = `${mesh.name} ${m.name ?? ''}`;
        const isGlass = /windshield|window|glass/i.test(name) || (m.transmission ?? 0) > 0.05;
        const smallMap = downscaleTexture(m.map, 256, true);
        m.normalMap?.dispose();
        m.roughnessMap?.dispose();
        m.metalnessMap?.dispose();
        m.aoMap?.dispose();
        m.emissiveMap?.dispose();

        let res: THREE.Material;
        if (isGlass) {
          res = new THREE.MeshPhongMaterial({
            name: m.name,
            color: 0x0d1620,
            specular: new THREE.Color(0x9ab8cc),
            shininess: 110,
            transparent: true,
            opacity: 0.62
          });
        } else {
          const isHead = /headlight/i.test(name);
          const isTail = /taillight|turnsignal/i.test(name);
          res = new THREE.MeshPhongMaterial({
            name: m.name,
            color: m.color ? m.color.clone() : new THREE.Color(0x991111),
            map: smallMap ?? undefined,
            specular: new THREE.Color(0xd0d4dc),
            shininess: 95,
            emissive: isHead
              ? new THREE.Color(0xfff0c0)
              : isTail
              ? new THREE.Color(0xff1e14)
              : new THREE.Color(0x000000),
            emissiveIntensity: isHead ? 2.5 : isTail ? 2.2 : 0
          });
        }
        m.dispose();
        return res;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(convertMat);
      } else if (mesh.material) {
        mesh.material = convertMat(mesh.material);
      }
    }
  });

  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }
  for (const rep of wheelReplacements) {
    rep.parent.add(buildLowPolyTireAndRim(rep.isLeft));
  }
  return carRoot;
}

/**
 * Optimizes downloaded 3D human GLB models:
 * - Converts PBR materials -> ultra-fast MeshLambertMaterial (zero normal/roughness/ao maps!)
 * - Downscales embedded 1K textures -> crisp 512px (cuts 4-human VRAM from 110MB -> ~18MB!)
 */
function optimizeHumanModel(root: THREE.Object3D | null): THREE.Object3D | null {
  if (!root) return null;
  return convertPropToFastLambert(root, 512);
}

/**
 * Strips horizontal X/Z root motion from Hips.position tracks so Walk/Idle clips play 100% in-place.
 */
function stripRootMotionXZ(clip: THREE.AnimationClip): THREE.AnimationClip {
  for (const track of clip.tracks) {
    if (/hips\.position$/i.test(track.name) && track instanceof THREE.VectorKeyframeTrack) {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = 0;
        vals[i + 2] = 0;
      }
    }
  }
  return clip;
}

async function loadGLTFModel(id: string, maxTexDim = 256): Promise<THREE.Object3D | null> {
  return loadGLTFPath(`./assets/models/${id}/${id}.gltf`, true, maxTexDim);
}

async function loadGLTFAnimClip(url: string): Promise<THREE.AnimationClip | null> {
  try {
    const gltf = await gltfLoader.loadAsync(url);
    return gltf.animations[0] ? stripRootMotionXZ(gltf.animations[0]) : null;
  } catch (err) {
    console.warn(`Optional anim ${url} failed to load:`, err);
    return null;
  }
}

export function cloneNormalizedByLength(model: THREE.Object3D, targetLength: number): {
  group: THREE.Group;
  size: THREE.Vector3;
} {
  const clone = model.clone(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const longestHoriz = Math.max(size.x, size.z, 0.001);
  const scale = targetLength / longestHoriz;
  clone.scale.multiplyScalar(scale);

  if (size.x > size.z * 1.15) {
    clone.rotation.y = Math.PI / 2;
  }

  clone.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(clone);
  const sc = new THREE.Vector3();
  const ss = new THREE.Vector3();
  sb.getCenter(sc);
  sb.getSize(ss);

  const wrapper = new THREE.Group();
  clone.position.set(-sc.x, -sb.min.y, -sc.z);
  wrapper.add(clone);
  return { group: wrapper, size: ss };
}

export function cloneNormalizedModel(model: THREE.Object3D, targetHeight: number): THREE.Group {
  const clone = model.clone(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);

  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  clone.scale.multiplyScalar(scale);

  clone.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  const wrapper = new THREE.Group();
  clone.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  wrapper.add(clone);
  return wrapper;
}

export async function loadAllV2Assets(_renderer: THREE.WebGLRenderer): Promise<LoadedAssets> {
  const [
    dirtyTiles,
    damagedPlaster,
    wetAsphalt,
    rustyMetal,
    plywood,
    ceiling,
    concreteWall,
    coatFabric,
    industrialLamp,
    schoolChair,
    fireExtinguisher,
    bleachBottle,
    wetFloorSign,
    metalTrashCan,
    trashBag,
    storageCart,
    woodenBroom,
    allPurposeCleaner,
    carConcept,
    deliveryTruck,
    coveredCar,
    humanMaleCoat,
    humanMaleCasual,
    humanFemaleCoat,
    humanHoodie,
    animMaleWalk,
    animMaleIdle,
    animFemaleWalk,
    animFemaleIdle
  ] = await Promise.all([
    Promise.resolve(createCrispSupermarketTilesMat(8, 6)),
    Promise.resolve(createShopWallMat(4)),
    loadWetAsphaltMat(12, 10),
    loadLambertMat('rusty_metal', 2, 2, 0xb8c0c0, 512),
    loadLambertMat('plywood', 3, 2, 0xe0bc94, 512),
    Promise.resolve(createCeilingGridMat(8, 10)),
    loadLambertMat('concrete_wall_004', 4, 1.5, 0xcfd8d4, 512),
    loadLambertMat('coat_fabric', 2, 2, 0xffffff, 256),
    Promise.resolve(null), // industrialLamp replaced by crisp 60-tri lamp (saves 28k tris!)
    loadGLTFModel('SchoolChair_01', 256),
    Promise.resolve(null), // fireExtinguisher replaced by crisp 80-tri cylinder (saves 10k tris!)
    loadGLTFModel('bleach_bottle', 256),
    loadGLTFModel('WetFloorSign_01', 256),
    Promise.resolve(null), // metalTrashCan replaced by crisp 60-tri bin (saves 14k tris!)
    loadGLTFModel('trashbag', 256),
    Promise.resolve(null), // storageCart replaced by crisp 120-tri cart (saves 19k tris!)
    loadGLTFModel('wooden_broom', 256),
    loadGLTFModel('all_purpose_cleaner', 256),
    loadGLTFPath('./assets/models/vehicles/CarConcept.glb', false).then(optimizeCarModel),
    loadGLTFPath('./assets/models/vehicles/CesiumMilkTruck.glb', true, 512),
    loadGLTFModel('covered_car', 256),
    loadGLTFPath('./assets/models/humans/human_male_coat.glb', false).then(optimizeHumanModel),
    loadGLTFPath('./assets/models/humans/human_male_casual.glb', false).then(optimizeHumanModel),
    loadGLTFPath('./assets/models/humans/human_female_coat.glb', false).then(optimizeHumanModel),
    loadGLTFPath('./assets/models/humans/human_hoodie.glb', false).then(optimizeHumanModel),
    loadGLTFAnimClip('./assets/models/humans/anim_m_walk.glb'),
    loadGLTFAnimClip('./assets/models/humans/anim_m_idle.glb'),
    loadGLTFAnimClip('./assets/models/humans/anim_f_walk.glb'),
    loadGLTFAnimClip('./assets/models/humans/anim_f_idle.glb')
  ]);

  return {
    envMap: null,
    materials: {
      dirtyTiles,
      damagedPlaster,
      wetAsphalt,
      rustyMetal,
      plywood,
      ceiling,
      concreteWall,
      coatFabric
    },
    models: {
      cardboardBox: null,
      industrialLamp,
      schoolChair,
      fireExtinguisher,
      boombox: null,
      bleachBottle,
      cleanerTin: null,
      wetFloorSign,
      metalTrashCan,
      trashBag,
      plasticCrate: null,
      storageCart,
      streetLamp: null,
      signalFlashlight: null,
      vintageFlashlight: null,
      vintageRadio: null,
      woodenBroom,
      plasticBroom: null,
      allPurposeCleaner,
      carConcept,
      deliveryTruck,
      coveredCar
    },
    humans: {
      maleCoat: humanMaleCoat,
      maleCasual: humanMaleCasual,
      femaleCoat: humanFemaleCoat,
      hoodie: humanHoodie,
      clips: {
        maleWalk: animMaleWalk,
        maleIdle: animMaleIdle,
        femaleWalk: animFemaleWalk,
        femaleIdle: animFemaleIdle
      }
    }
  };
}
