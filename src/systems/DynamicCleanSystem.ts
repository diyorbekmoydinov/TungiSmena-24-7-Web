import * as THREE from 'three';

export type CleanSurfaceKind = 'floor' | 'window';

export class CleanableSurface {
  public id: string;
  public kind: CleanSurfaceKind;
  public title: string;
  public mesh: THREE.Mesh;
  public cleaned = false;
  public progress = 0; // 0..100
  public hasHandprints = false;

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private gridSize = 24;
  private dirtyGrid: Uint8Array;
  private initialDirtyCells = 1;

  constructor(
    id: string,
    kind: CleanSurfaceKind,
    title: string,
    width: number,
    height: number
  ) {
    this.id = id;
    this.kind = kind;
    this.title = title;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.dirtyGrid = new Uint8Array(this.gridSize * this.gridSize);

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    const mat = new THREE.MeshLambertMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    this.mesh.receiveShadow = kind === 'floor';

    this.resetDirty(false);
  }

  resetDirty(withHandprints = false): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, 256, 256);
    this.dirtyGrid.fill(0);
    this.cleaned = false;
    this.progress = 0;
    this.hasHandprints = withHandprints;
    this.mesh.visible = true;

    if (this.kind === 'floor') {
      // Realistic muddy bootprint & dark beverage spill puddle
      const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 110);
      g.addColorStop(0, 'rgba(42, 27, 16, 0.94)');
      g.addColorStop(0.55, 'rgba(54, 36, 22, 0.82)');
      g.addColorStop(0.84, 'rgba(62, 44, 28, 0.42)');
      g.addColorStop(1, 'rgba(48, 34, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(128, 128, 108, 92, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(34, 22, 12, 0.78)';
      for (let i = 0; i < 12; i++) {
        const ang = i * 0.55;
        const r = 68 + (i % 3) * 18;
        ctx.beginPath();
        ctx.arc(128 + Math.cos(ang) * r, 128 + Math.sin(ang) * r * 0.82, 10 + (i % 4) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      this.markDirtyRegion(0.14, 0.14, 0.86, 0.86);
    } else {
      // Realistic translucent winter condensation mist & moisture droplets (lets street headlights glow through!)
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, 'rgba(170, 198, 212, 0.36)');
      grad.addColorStop(0.5, 'rgba(156, 186, 202, 0.48)');
      grad.addColorStop(1, 'rgba(142, 172, 188, 0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Soft cloudy fog patches & water condensation spots
      for (let i = 0; i < 42; i++) {
        const cx = (i * 59) % 256;
        const cy = (i * 83) % 256;
        const r = 24 + (i % 4) * 14;
        const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        rg.addColorStop(0, i % 2 === 0 ? 'rgba(218, 236, 246, 0.2)' : 'rgba(84, 108, 118, 0.14)');
        rg.addColorStop(1, 'rgba(175, 200, 214, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle condensation micro-droplets & water rivulets
      for (let i = 0; i < 65; i++) {
        const dx = (i * 43 + 11) % 256;
        const dy = (i * 71 + 7) % 256;
        ctx.fillStyle = 'rgba(232, 246, 255, 0.24)';
        ctx.beginPath();
        ctx.arc(dx, dy, 1.4 + (i % 3) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (withHandprints) {
        // Two eerie wet muddy handprints pressed from outside!
        this.drawHandprint(ctx, 92, 134, 0.14);
        this.drawHandprint(ctx, 168, 124, -0.18);
      }
      this.markDirtyRegion(0.06, 0.08, 0.94, 0.92);
    }

    this.texture.needsUpdate = true;
  }

  private drawHandprint(ctx: CanvasRenderingContext2D, cx: number, cy: number, rot: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(24, 20, 18, 0.82)';
    // Palm
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // 5 fingers
    const fingers = [
      [-18, -6, 5, 16, -0.35],
      [-11, -22, 5, 22, -0.12],
      [-1, -26, 5, 24, 0.0],
      [9, -22, 5, 21, 0.12],
      [18, -12, 4.5, 16, 0.28]
    ];
    fingers.forEach(([fx, fy, rx, ry, fr]) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(fr);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  private markDirtyRegion(u0: number, v0: number, u1: number, v1: number): void {
    let count = 0;
    const gs = this.gridSize;
    for (let gy = 0; gy < gs; gy++) {
      for (let gx = 0; gx < gs; gx++) {
        const u = (gx + 0.5) / gs;
        const v = (gy + 0.5) / gs;
        if (u >= u0 && u <= u1 && v >= v0 && v <= v1) {
          this.dirtyGrid[gy * gs + gx] = 1;
          count++;
        }
      }
    }
    this.initialDirtyCells = Math.max(1, count);
  }

  /**
   * Erases dirt/condensation directly at the raycast UV coordinate on the mesh!
   * Returns true if the surface just reached 100% completion on this stroke.
   */
  wipeAtUV(uv: THREE.Vector2, brushRadiusUV = 0.16): boolean {
    if (this.cleaned) return false;

    const px = uv.x * 256;
    const py = (1 - uv.y) * 256;
    const rPx = brushRadiusUV * 256;

    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(px, py, rPx * 0.25, px, py, rPx);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Update dirty cell grid
    const gs = this.gridSize;
    let remaining = 0;
    for (let gy = 0; gy < gs; gy++) {
      for (let gx = 0; gx < gs; gx++) {
        const idx = gy * gs + gx;
        if (this.dirtyGrid[idx] === 1) {
          const cu = (gx + 0.5) / gs;
          const cv = 1 - (gy + 0.5) / gs;
          const dist = Math.hypot(cu - uv.x, cv - uv.y);
          if (dist < brushRadiusUV * 0.92) {
            this.dirtyGrid[idx] = 0;
          } else {
            remaining++;
          }
        }
      }
    }

    const rawRatio = 1 - remaining / this.initialDirtyCells;
    // Complete cleanly once 82% wiped so player never hunts tiny edge slivers
    this.progress = Math.min(100, Math.round((rawRatio / 0.82) * 100));
    this.texture.needsUpdate = true;

    if (this.progress >= 100) {
      this.cleaned = true;
      this.progress = 100;
      ctx.clearRect(0, 0, 256, 256);
      this.texture.needsUpdate = true;
      this.mesh.visible = false;
      return true;
    }
    return false;
  }

  forceClean(): void {
    this.cleaned = true;
    this.progress = 100;
    this.ctx.clearRect(0, 0, 256, 256);
    this.texture.needsUpdate = true;
    this.mesh.visible = false;
  }
}
