import * as THREE from 'three';
import { cloneNormalizedModel, type PolyHavenModels } from '../assets/AssetLoader';

export type HeldItemType = 'none' | 'mop' | 'squeegee' | 'crate' | 'trash';

/**
 * Grounded physical carry & F-key flashlight system:
 * - Hands start 100% EMPTY (no fake arm, no magical hotbar!).
 * - Player physically walks up to the Mop Stand or Window Kit Shelf and presses [E] to pick up / put back.
 * - Pressing [F] toggles a realistic POV volumetric flashlight beam at any time (no blocky held mesh!).
 */
export class HandToolSystem {
  public root: THREE.Group;
  public heldItem: HeldItemType = 'none';
  public flashlightOn = false;

  private mopGroup: THREE.Group;
  private squeegeeGroup: THREE.Group;
  private carryCrateGroup: THREE.Group;
  private carryCrateLabelMat: THREE.MeshLambertMaterial;
  private carryTrashGroup: THREE.Group;
  private flashlightSpot: THREE.SpotLight;
  private flashlightFill: THREE.PointLight;
  private flashlightCone: THREE.Mesh;
  private flashlightTarget: THREE.Object3D;
  private lightsDimmed = false;
  private tmpPos = new THREE.Vector3();

  private swayPhase = 0;
  private actionPhase = 0;

  constructor(camera: THREE.PerspectiveCamera, models: PolyHavenModels) {
    this.root = new THREE.Group();
    camera.add(this.root);

    // 1. REAL Poly Haven Wooden Broom / Shvabra (only shown when physically picked up!)
    this.mopGroup = new THREE.Group();
    const broomSrc = models.woodenBroom ?? models.plasticBroom;
    if (broomSrc) {
      const broom = cloneNormalizedModel(broomSrc, 1.38);
      broom.rotation.set(1.16, 0.24, -0.14);
      broom.position.set(0.28, -0.56, -1.16);
      this.mopGroup.add(broom);
    }
    this.mopGroup.visible = false;
    this.root.add(this.mopGroup);

    // 2. REAL Window Cleaning Squeegee + Spray (only shown when physically picked up!)
    this.squeegeeGroup = new THREE.Group();
    if (models.allPurposeCleaner) {
      const spray = cloneNormalizedModel(models.allPurposeCleaner, 0.24);
      spray.position.set(-0.34, -0.44, -0.58);
      spray.rotation.set(0.12, 0.52, -0.06);
      this.squeegeeGroup.add(spray);
    }
    const sqRoot = new THREE.Group();
    sqRoot.position.set(0.28, -0.25, -0.64);
    sqRoot.rotation.set(0.18, -0.16, 0.08);
    const rubberMat = new THREE.MeshLambertMaterial({ color: 0x262b30 });
    const chromeMat = new THREE.MeshPhongMaterial({ color: 0xc2cbd0, specular: new THREE.Color(0xffffff), shininess: 90 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.17, 16), rubberMat);
    grip.position.set(0, -0.08, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.065, 12), chromeMat);
    neck.position.set(0, 0.032, -0.01);
    neck.rotation.x = 0.28;
    const clampBack = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.022), chromeMat);
    clampBack.position.set(0, 0.062, -0.022);
    const channel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.016), chromeMat);
    channel.position.set(0, 0.072, -0.03);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.268, 0.018, 0.006), rubberMat);
    blade.position.set(0, 0.09, -0.033);
    sqRoot.add(grip, neck, clampBack, channel, blade);
    this.squeegeeGroup.add(sqRoot);
    this.squeegeeGroup.visible = false;
    this.root.add(this.squeegeeGroup);

    // 3. Lightweight Textured Carried Delivery Crate (zero 17k-tri photogrammetry bloat!)
    this.carryCrateGroup = new THREE.Group();
    this.carryCrateLabelMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.3, 0.3),
      new THREE.MeshLambertMaterial({ color: 0xb08d66 })
    );
    boxMesh.position.set(0, -0.32, -0.62);
    boxMesh.rotation.y = 0.08;
    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.012, 0.055),
      new THREE.MeshLambertMaterial({ color: 0xd4be92 })
    );
    tape.position.set(0, -0.168, -0.62);
    tape.rotation.y = 0.08;
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.14), this.carryCrateLabelMat);
    lbl.rotation.x = -Math.PI / 2;
    lbl.position.set(0, -0.16, -0.62);
    this.carryCrateGroup.add(boxMesh, tape, lbl);
    this.carryCrateGroup.visible = false;
    this.root.add(this.carryCrateGroup);

    // 4. REAL Poly Haven Carried Trash Bag
    this.carryTrashGroup = new THREE.Group();
    if (models.trashBag) {
      const tb = cloneNormalizedModel(models.trashBag, 0.42);
      tb.position.set(0.06, -0.5, -0.64);
      this.carryTrashGroup.add(tb);
    }
    this.carryTrashGroup.visible = false;
    this.root.add(this.carryTrashGroup);

    // 5. Clean [F] Key POV Flashlight Beam (no floating toy mesh blocking viewport!)
    this.flashlightSpot = new THREE.SpotLight(0xfff2d8, 0, 28, Math.PI / 4.6, 0.52, 1.05);
    this.flashlightSpot.position.set(0.14, -0.12, -0.08);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.04, -6);
    camera.add(this.flashlightSpot);
    camera.add(this.flashlightTarget);
    this.flashlightSpot.target = this.flashlightTarget;

    this.flashlightFill = new THREE.PointLight(0xffebd0, 0, 8.5, 1.45);
    this.flashlightFill.position.set(0, -0.04, -0.35);
    camera.add(this.flashlightFill);

    const coneGeo = new THREE.ConeGeometry(1.1, 5.0, 18, 1, true);
    coneGeo.translate(0, -2.5, 0);
    coneGeo.rotateX(Math.PI / 2);
    this.flashlightCone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffecc8,
        transparent: true,
        opacity: 0.032,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    this.flashlightCone.position.set(0.14, -0.14, -0.45);
    this.flashlightCone.visible = false;
    camera.add(this.flashlightCone);
  }

  setHeldItem(item: HeldItemType, crateTex?: THREE.Texture): void {
    this.heldItem = item;
    this.mopGroup.visible = item === 'mop';
    this.squeegeeGroup.visible = item === 'squeegee';
    this.carryCrateGroup.visible = item === 'crate';
    this.carryTrashGroup.visible = item === 'trash';
    if (item === 'crate' && crateTex) {
      this.carryCrateLabelMat.map = crateTex;
      this.carryCrateLabelMat.needsUpdate = true;
    }
  }

  setFlashlightEnabled(on: boolean): void {
    this.flashlightOn = on;
    this.flashlightSpot.intensity = on ? 23.0 : 0;
    this.flashlightFill.intensity = on ? 2.6 : this.lightsDimmed ? 0.14 : 0.45;
    this.flashlightCone.visible = on;
  }

  setFlashlightShadows(enabled: boolean): void {
    this.flashlightSpot.castShadow = enabled;
    if (enabled) {
      this.flashlightSpot.shadow.mapSize.set(512, 512);
      this.flashlightSpot.shadow.camera.near = 0.25;
      this.flashlightSpot.shadow.camera.far = 22;
      this.flashlightSpot.shadow.bias = -0.0008;
    }
  }

  setLightsDimmed(dimmed: boolean): void {
    this.lightsDimmed = dimmed;
    if (!this.flashlightOn) {
      this.flashlightFill.intensity = dimmed ? 0.14 : 0.45;
    }
  }

  setAllWarmupVisible(on: boolean): void {
    this.root.visible = on;
    this.mopGroup.visible = on;
    this.squeegeeGroup.visible = on;
    this.carryCrateGroup.visible = on;
    this.carryTrashGroup.visible = on;
    this.flashlightCone.visible = on;
    if (!on) this.setHeldItem(this.heldItem);
  }

  update(dt: number, moving: boolean, activelyCleaning: boolean): void {
    this.swayPhase += dt * (moving ? 7.2 : 1.5);
    const swayX = Math.cos(this.swayPhase) * (moving ? 0.015 : 0.003);
    const swayY = Math.abs(Math.sin(this.swayPhase)) * (moving ? 0.016 : 0.003);

    if (activelyCleaning) {
      this.actionPhase += dt * 11.5;
      const wipeX = Math.sin(this.actionPhase) * 0.14;
      const wipeY = Math.cos(this.actionPhase * 2) * 0.035;
      this.root.position.set(wipeX, wipeY - 0.015, -0.04);
      this.root.rotation.z = -wipeX * 0.95;
    } else {
      this.tmpPos.set(swayX, -swayY, 0);
      this.root.position.lerp(this.tmpPos, Math.min(1, dt * 10));
      this.root.rotation.z = THREE.MathUtils.lerp(this.root.rotation.z, 0, Math.min(1, dt * 10));
    }
  }
}
