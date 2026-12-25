import * as THREE from 'three';
import type { CctvCameraId } from '../types';

export const CCTV_NAMES: Record<CctvCameraId, string> = {
  0: "CAM-01 • KO'CHA & HOVLI",
  1: 'CAM-02 • SAVDO ZALI & NAVBAT',
  2: 'CAM-03 • OMBOR & SHCHIT',
  3: 'CAM-04 • ORQA YUK ESHIGI',
  4: "CAM-05 • QORONG'I TOR KO'CHA"
};

/**
 * Zero-Stall 5-Camera CCTV System:
 * - Fullscreen CCTV renders the live 3D camera directly on GPU via VHSPostProcess night-vision.
 * - Desk CRT monitor shows a live 5-camera security terminal with active-cam indicator & motion alert badges.
 */
export class CCTV4System {
  public activeCam: CctvCameraId = 0;
  public texture: THREE.CanvasTexture;

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private accum = 0;
  private scanY = 0;
  private lastPower = true;
  private alertCams = new Set<CctvCameraId>();

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 192;
    this.canvas.height = 120;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.drawDeskScreen(true);
  }

  setCamera(camId: CctvCameraId): void {
    this.activeCam = camId;
    this.drawDeskScreen(this.lastPower);
  }

  updateDeskIndicator(dt: number, powerAlive: boolean, alertCams?: CctvCameraId[]): void {
    this.lastPower = powerAlive;
    this.alertCams.clear();
    if (alertCams) alertCams.forEach((c) => this.alertCams.add(c));
    this.accum += dt;
    if (this.accum < 0.35) return;
    this.accum = 0;
    this.scanY = (this.scanY + 14) % 120;
    this.drawDeskScreen(powerAlive);
  }

  private drawDeskScreen(powerAlive: boolean): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!powerAlive) {
      ctx.fillStyle = '#050809';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#cc3838';
      ctx.font = 'bold 13px Consolas, monospace';
      ctx.fillText('NO SIGNAL', 58, 64);
      this.texture.needsUpdate = true;
      return;
    }

    ctx.fillStyle = '#071b16';
    ctx.fillRect(0, 0, w, h);

    // 5-camera security terminal layout (3 top + 2 bottom + status panel)
    const cells: Array<{ cam: CctvCameraId; label: string; x: number; y: number; cw: number; ch: number }> = [
      { cam: 0, label: 'CAM-01', x: 5, y: 5, cw: 58, ch: 52 },
      { cam: 1, label: 'CAM-02', x: 67, y: 5, cw: 58, ch: 52 },
      { cam: 2, label: 'CAM-03', x: 129, y: 5, cw: 58, ch: 52 },
      { cam: 3, label: 'CAM-04', x: 5, y: 61, cw: 88, ch: 54 },
      { cam: 4, label: 'CAM-05', x: 97, y: 61, cw: 90, ch: 54 }
    ];
    const blinkOn = Math.floor(this.scanY / 14) % 2 === 0;

    for (const c of cells) {
      const isAlert = this.alertCams.has(c.cam);
      const isActive = this.activeCam === c.cam;
      ctx.fillStyle = isAlert ? (blinkOn ? 'rgba(180, 26, 26, 0.38)' : 'rgba(90, 14, 14, 0.25)') : 'rgba(12, 38, 30, 0.55)';
      ctx.fillRect(c.x, c.y, c.cw, c.ch);
      ctx.strokeStyle = isAlert ? '#ff4646' : isActive ? '#f5b342' : 'rgba(95, 225, 190, 0.38)';
      ctx.lineWidth = isAlert || isActive ? 1.5 : 1;
      ctx.strokeRect(c.x, c.y, c.cw, c.ch);

      ctx.fillStyle = isAlert ? '#ff8e8e' : isActive ? '#ffd67a' : 'rgba(130, 245, 210, 0.85)';
      ctx.font = 'bold 9px Consolas, monospace';
      ctx.fillText(c.label, c.x + 5, c.y + 13);

      if (isAlert && blinkOn) {
        ctx.fillStyle = '#ff3838';
        ctx.font = 'bold 8px Consolas, monospace';
        ctx.fillText('! ALERT', c.x + 5, c.y + c.ch - 8);
      }
    }

    // Moving scan beam
    ctx.fillStyle = 'rgba(120, 255, 220, 0.14)';
    ctx.fillRect(4, this.scanY, w - 8, 9);

    // Blinking REC indicator
    if (blinkOn) {
      ctx.fillStyle = '#ff3838';
      ctx.beginPath();
      ctx.arc(w - 12, 13, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
