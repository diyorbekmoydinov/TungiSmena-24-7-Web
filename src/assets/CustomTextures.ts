import * as THREE from 'three';
import type { ProductKey } from '../types';

export interface CashRegisterDisplay {
  texture: THREE.CanvasTexture;
  update: (lines: string[], total: number, status?: string) => void;
}

export interface MicrowaveDisplay {
  texture: THREE.CanvasTexture;
  update: (text: string, color?: string) => void;
}

export interface CustomTexturePack {
  neonSignColor: THREE.CanvasTexture;
  neonSignEmissive: THREE.CanvasTexture;
  wantedPoster: THREE.CanvasTexture;
  wantedPosterCreepy: THREE.CanvasTexture;
  wantedFaceFlat: THREE.CanvasTexture;
  npcFacesFlat: THREE.CanvasTexture[];
  rainGlassFlow: THREE.CanvasTexture;
  aptSign: THREE.CanvasTexture;
  busStopSign: THREE.CanvasTexture;
  payphoneSign: THREE.CanvasTexture;
  welcomeMatTex: THREE.CanvasTexture;
  tashkentVista: THREE.Texture;
  calendar2004: THREE.CanvasTexture;
  rulesClipboard: THREE.CanvasTexture;
  directorContract: THREE.CanvasTexture;
  cctvSticker: THREE.CanvasTexture;
  fuseBoxWarning: THREE.CanvasTexture;
  lightSwitchPlate: THREE.CanvasTexture;
  doorOpenSign: THREE.CanvasTexture;
  doorLockedSign: THREE.CanvasTexture;
  stockroomSign: THREE.CanvasTexture;
  staffRoomSign: THREE.CanvasTexture;
  backDoorSign: THREE.CanvasTexture;
  bakerySign: THREE.CanvasTexture;
  iceCreamSign: THREE.CanvasTexture;
  officeSign: THREE.CanvasTexture;
  freezerSign: THREE.CanvasTexture;
  somsaShopSign: THREE.CanvasTexture;
  coffeeMachineSign: THREE.CanvasTexture;
  generatorSign: THREE.CanvasTexture;
  payTerminalSign: THREE.CanvasTexture;
  metroSign: THREE.CanvasTexture;
  officePcScreen: THREE.CanvasTexture;
  alleyGateSign: THREE.CanvasTexture;
  products: Record<ProductKey, THREE.CanvasTexture>;
  crateLabels: Record<'choy' | 'sut' | 'non' | 'konserva', THREE.CanvasTexture>;
  cashDisplay: CashRegisterDisplay;
  microwaveDisplay: MicrowaveDisplay;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function loadImage(url: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(undefined);
    img.src = url;
  });
}

function createFlatFacePatch(
  img: HTMLImageElement | undefined,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  creepy = false
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, sx, sy, sw, sh, 8, 4, 240, 248);
    if (creepy) {
      ctx.fillStyle = 'rgba(20, 26, 28, 0.18)';
      ctx.fillRect(0, 0, 256, 256);
    }
    ctx.globalCompositeOperation = 'destination-in';
    const g = ctx.createRadialGradient(128, 128, 72, 128, 128, 122);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.76, 'rgba(0,0,0,0.96)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'source-over';
  }
  return finalizeTexture(c, true);
}

function createRainGlassFlowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const x = (i * 53 + (i % 7) * 13) % 512;
    const y = (i * 97) % 512;
    const len = 28 + (i % 5) * 15;
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(200, 232, 248, 0)');
    g.addColorStop(0.7, 'rgba(218, 242, 255, 0.28)');
    g.addColorStop(1, 'rgba(242, 252, 255, 0.58)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6 + (i % 2) * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (i % 3 === 0 ? 2 : -1), y + len);
    ctx.stroke();

    ctx.fillStyle = 'rgba(238, 250, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(x + (i % 3 === 0 ? 2 : -1), y + len, 2.4, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finalizeTexture(c, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

function createNeonSign(): { color: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const [c1, ctx1] = makeCanvas(1024, 256);
  const grad = ctx1.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#102128');
  grad.addColorStop(1, '#081217');
  ctx1.fillStyle = grad;
  ctx1.fillRect(0, 0, 1024, 256);

  ctx1.fillStyle = 'rgba(0,0,0,0.28)';
  for (let i = 0; i < 65; i++) {
    ctx1.fillRect((i * 37) % 1024, 0, 3 + (i % 5), 110 + ((i * 19) % 146));
  }

  const drawNeon = (ctx: CanvasRenderingContext2D) => {
    ctx.strokeStyle = '#ff5e33';
    ctx.shadowColor = '#ff4f22';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, 992, 224);

    ctx.strokeStyle = '#4ff3dc';
    ctx.shadowColor = '#3cf0d6';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 30, 964, 196);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ff8c3a';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffe6b8';
    ctx.font = '900 82px Consolas, "Courier New", monospace';
    ctx.fillText('24/7 MINIMARKET', 512, 102);

    ctx.shadowColor = '#4ef2da';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#99fff0';
    ctx.font = '700 40px Consolas, "Courier New", monospace';
    ctx.fillText('•  O Z I Q A  •  T O S H K E N T  •', 512, 184);
  };
  drawNeon(ctx1);

  const [c2, ctx2] = makeCanvas(1024, 256);
  ctx2.fillStyle = '#000000';
  ctx2.fillRect(0, 0, 1024, 256);
  drawNeon(ctx2);

  return { color: finalizeTexture(c1, true), emissive: finalizeTexture(c2, true) };
}

function createWantedPoster(portraitImg?: HTMLImageElement): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 720);
  ctx.fillStyle = '#ddd4bd';
  ctx.fillRect(0, 0, 512, 720);
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(85,70,48,0.08)' : 'rgba(255,250,235,0.12)';
    ctx.fillRect((i * 97) % 512, (i * 173) % 720, 4 + (i % 9), 3 + (i % 7));
  }
  ctx.fillStyle = '#8b1616';
  ctx.fillRect(20, 20, 472, 74);
  ctx.strokeStyle = '#1d1917';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 680);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8f2e4';
  ctx.font = '900 40px Consolas, monospace';
  ctx.fillText('QIDIRUVDAGI SHAXS', 256, 70);
  ctx.fillStyle = '#1b1715';
  ctx.font = '700 20px Consolas, monospace';
  ctx.fillText("DIQQAT! O'TA XAVFLI • MILITSIYA 02", 256, 122);

  ctx.fillStyle = '#181818';
  ctx.fillRect(88, 138, 336, 378);
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, 94, 144, 324, 366);
  }
  ctx.fillStyle = 'rgba(225, 212, 162, 0.72)';
  ctx.fillRect(40, 8, 86, 24);
  ctx.fillRect(386, 8, 86, 24);

  ctx.fillStyle = '#171311';
  ctx.font = '700 20px Consolas, monospace';
  ctx.fillText('OXIRGI MARTA: CHILONZOR TUMANI', 256, 552);
  ctx.font = '700 17px Consolas, monospace';
  ctx.fillText("OLD VA ORQA ESHIKLARDA KO'RINGAN.", 256, 586);
  ctx.fillStyle = '#8b1616';
  ctx.font = '900 21px Consolas, monospace';
  ctx.fillText('ESHIKNI OCHMANG! 02 GA XABAR BERING!', 256, 626);
  ctx.fillStyle = '#332d28';
  ctx.font = '600 15px Consolas, monospace';
  ctx.fillText('TOSHKENT SH. IIB • 18.12.2004', 256, 672);
  return finalizeTexture(c, true);
}

function createWantedPosterCreepy(portraitImg?: HTMLImageElement): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 720);
  ctx.fillStyle = '#cfc5ae';
  ctx.fillRect(0, 0, 512, 720);
  ctx.fillStyle = '#680808';
  ctx.fillRect(20, 20, 472, 74);
  ctx.strokeStyle = '#140c0c';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 680);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe5e5';
  ctx.font = '900 40px Consolas, monospace';
  ctx.fillText("SENI KO'RYAPMAN", 256, 70);
  ctx.fillStyle = '#5c0a0a';
  ctx.font = '700 20px Consolas, monospace';
  ctx.fillText('ESHIKNI OCH • MEN SHU YERDAMAN', 256, 122);

  ctx.fillStyle = '#0e0e0e';
  ctx.fillRect(88, 138, 336, 378);
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, 94, 144, 324, 366);
  }
  // Eerie high-contrast shadow vignette + hollow black eyes with pinpoint pale stare + unnatural wide grin
  ctx.fillStyle = 'rgba(10, 6, 8, 0.34)';
  ctx.fillRect(94, 144, 324, 366);
  ctx.fillStyle = '#040404';
  ctx.beginPath();
  ctx.ellipse(215, 294, 24, 15, -0.05, 0, Math.PI * 2);
  ctx.ellipse(298, 294, 24, 15, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2f8f5';
  ctx.beginPath();
  ctx.arc(217, 294, 3.2, 0, Math.PI * 2);
  ctx.arc(296, 294, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#070404';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 344, 52, 0.16 * Math.PI, 0.84 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = '#400808';
  ctx.font = '900 22px Consolas, monospace';
  ctx.fillText("ORQANGGA QARA...", 256, 565);
  ctx.font = '700 18px Consolas, monospace';
  ctx.fillText('02 YORDAM BEROLMAYDI', 256, 610);
  return finalizeTexture(c, true);
}

function createMicrowaveDisplay(): MicrowaveDisplay {
  const [c, ctx] = makeCanvas(256, 96);
  const texture = finalizeTexture(c, true);
  const update = (text: string, color = '#4cff9a') => {
    ctx.fillStyle = '#09110d';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#253b31';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 88);
    ctx.fillStyle = color;
    ctx.font = '900 54px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 50);
    texture.needsUpdate = true;
  };
  update('00:00');
  return { texture, update };
}

function createRulesClipboard(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 640);
  ctx.fillStyle = '#3d2a1b';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#e8e1cc';
  ctx.fillRect(28, 48, 456, 564);
  ctx.fillStyle = '#8d9699';
  ctx.fillRect(166, 16, 180, 44);

  ctx.fillStyle = '#141414';
  ctx.textAlign = 'center';
  ctx.font = '900 28px Consolas, monospace';
  ctx.fillText('TUNGI SMENA QOIDALARI', 256, 102);
  ctx.fillStyle = '#8b1616';
  ctx.fillRect(54, 118, 404, 4);

  ctx.textAlign = 'left';
  ctx.font = '700 18px Consolas, monospace';
  const rules = [
    '1. Xodimlar xonasidan shvabra,',
    '   vitrinadan oyna artgichni ol.',
    '2. Artib bo\'lgach, asboblarni',
    '   o\'z joyiga qaytarib qo\'y!',
    '3. 01:00 da orqa yuk eshigidan',
    '   yuk qutilarini qabul qil.',
    '4. 02:30+ shubhali mijozni',
    '   kassada [R] bilan rad et!',
    '5. 05:00+ 5 ta CCTV ni kuzat,',
    '   ikkala eshikni QULFLA!'
  ];
  rules.forEach((line, i) => {
    ctx.fillStyle = i >= 6 ? '#7d1616' : '#1c1b18';
    ctx.fillText(line, 52, 168 + i * 42);
  });
  return finalizeTexture(c, true);
}

function createDirectorContract(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 680);
  // Aged 2004 office paper with subtle stains & folded edges
  ctx.fillStyle = '#e9e2cd';
  ctx.fillRect(0, 0, 512, 680);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120,98,60,0.06)' : 'rgba(255,252,240,0.1)';
    ctx.fillRect((i * 89) % 512, (i * 157) % 680, 4 + (i % 8), 3 + (i % 6));
  }
  ctx.strokeStyle = '#8a7d5c';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 484, 652);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e1b16';
  ctx.font = '900 30px Consolas, monospace';
  ctx.fillText('MEHNAT SHARTNOMASI', 256, 66);
  ctx.font = '700 19px Consolas, monospace';
  ctx.fillText('№ 24/7 • TOSHKENT MINIMARKET', 256, 96);
  ctx.fillStyle = '#8b1616';
  ctx.fillRect(60, 112, 392, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#25221c';
  ctx.font = '700 19px Consolas, monospace';
  const lines = [
    'Ushbu shartnomaga binoan, tungi',
    "smena xodimi do'konga jami",
    '',
    '500 000 SO\'M FOYDA',
    '',
    'keltirganda, direktor unga',
    '',
    '150 000 SO\'M MUKOFOT',
    '',
    "pulini to'lash majburiyatini oladi.",
    '',
    'Foyda kassadagi haqiqiy tushum',
    "bo'yicha hisoblanadi (qalbaki",
    'kupyuralar hisobga olinmaydi).'
  ];
  let y = 162;
  for (const line of lines) {
    if (line.includes("SO'M")) {
      ctx.fillStyle = '#7d1616';
      ctx.font = '900 24px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(line, 256, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#25221c';
      ctx.font = '700 19px Consolas, monospace';
    } else {
      ctx.fillText(line, 56, y);
    }
    y += 33;
  }

  // Signature & red round office stamp
  ctx.fillStyle = '#1c2a4a';
  ctx.font = 'italic 700 22px Consolas, monospace';
  ctx.fillText('Direktor: A. Tursunov', 56, 604);
  ctx.strokeStyle = 'rgba(160, 22, 22, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(386, 592, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(386, 592, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(160, 22, 22, 0.68)';
  ctx.textAlign = 'center';
  ctx.font = '900 15px Consolas, monospace';
  ctx.fillText('24/7 MChJ', 386, 588);
  ctx.font = '700 12px Consolas, monospace';
  ctx.fillText('01.12.2004', 386, 608);
  return finalizeTexture(c, true);
}

function createProductTexture(
  bgHex: string,
  bandHex: string,
  title: string,
  subtitle: string,
  priceText: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = bandHex;
  ctx.fillRect(0, 46, 256, 122);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px Consolas, monospace';
  ctx.fillText(title, 128, 100);
  ctx.fillStyle = '#f8ebc6';
  ctx.font = '700 18px Consolas, monospace';
  ctx.fillText(subtitle, 128, 138);

  ctx.fillStyle = '#f4f4ee';
  ctx.fillRect(54, 182, 148, 50);
  ctx.fillStyle = '#111';
  for (let i = 0; i < 24; i++) ctx.fillRect(62 + i * 5.2, 188, i % 3 === 0 ? 3 : 1.5, 24);
  ctx.font = '700 13px Consolas, monospace';
  ctx.fillText(priceText, 128, 226);
  return finalizeTexture(c, true);
}

function createSignPlate(
  w: number,
  h: number,
  bg: string,
  border: string,
  textColor: string,
  line1: string,
  line2?: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  if (line2) {
    ctx.font = `900 ${Math.floor(h * 0.27)}px Consolas, monospace`;
    ctx.fillText(line1, w / 2, h * 0.36);
    ctx.font = `700 ${Math.floor(h * 0.19)}px Consolas, monospace`;
    ctx.fillText(line2, w / 2, h * 0.7);
  } else {
    ctx.font = `900 ${Math.floor(h * 0.4)}px Consolas, monospace`;
    ctx.fillText(line1, w / 2, h * 0.52);
  }
  return finalizeTexture(c, true);
}

function createCalendarTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 360);
  ctx.fillStyle = '#ece6d5';
  ctx.fillRect(0, 0, 256, 360);
  ctx.fillStyle = '#1e4a6b';
  ctx.fillRect(0, 0, 256, 118);
  ctx.fillStyle = '#f5d27b';
  ctx.textAlign = 'center';
  ctx.font = '900 24px Consolas, monospace';
  ctx.fillText('TOSHKENT 2004', 128, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px Consolas, monospace';
  ctx.fillText('DEKABR', 128, 92);

  const days = ['DU', 'SE', 'CH', 'PA', 'JU', 'SH', 'YA'];
  ctx.font = '700 16px Consolas, monospace';
  days.forEach((d, idx) => {
    ctx.fillStyle = idx >= 5 ? '#9d2020' : '#222';
    ctx.fillText(d, 26 + idx * 34, 150);
  });
  for (let day = 1; day <= 31; day++) {
    const col = (day + 1) % 7;
    const row = Math.floor((day + 1) / 7);
    const x = 26 + col * 34;
    const y = 184 + row * 34;
    if (day === 19) {
      ctx.strokeStyle = '#c41e1e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 5, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = col >= 5 ? '#9d2020' : '#1d1d1d';
    ctx.fillText(String(day), x, y);
  }
  return finalizeTexture(c, true);
}

function createCashRegisterDisplay(): CashRegisterDisplay {
  const [c, ctx] = makeCanvas(512, 256);
  const texture = finalizeTexture(c, true);
  const update = (lines: string[], total: number, status = 'KASSA TAYYOR') => {
    ctx.fillStyle = '#0c2319';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#36c98e';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 240);
    ctx.fillStyle = '#53f2ae';
    ctx.font = '700 21px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('KASSA 24/7 • TOSHKENT', 24, 42);
    ctx.fillStyle = '#a0ffd6';
    ctx.font = '700 18px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(status, 488, 42);
    ctx.strokeStyle = 'rgba(83,242,174,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 58);
    ctx.lineTo(492, 58);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '700 21px Consolas, monospace';
    lines.slice(-3).forEach((line, i) => {
      ctx.fillStyle = '#d4ffea';
      ctx.fillText(line, 24, 96 + i * 34);
    });
    ctx.fillStyle = '#ffd66b';
    ctx.font = '900 29px Consolas, monospace';
    ctx.fillText(`JAMI: ${total.toLocaleString('ru-RU')} SO'M`, 24, 224);
    texture.needsUpdate = true;
  };
  update(['NAVBAT KUTILMOQDA...'], 0, 'SMENA OCHIQ');
  return { texture, update };
}

export async function createCustomTexturePack(): Promise<CustomTexturePack> {
  const loader = new THREE.TextureLoader();
  const [portraitImg, npcSheetImg, tashkentVista] = await Promise.all([
    loadImage('./assets/custom/wanted_portrait.jpg'),
    loadImage('./assets/custom/npc_faces_2x2.jpg'),
    loader.loadAsync('./assets/custom/tashkent_night_vista.jpg').catch(() => new THREE.Texture())
  ]);
  tashkentVista.colorSpace = THREE.SRGBColorSpace;

  const sw = npcSheetImg ? npcSheetImg.naturalWidth / 2 : 512;
  const sh = npcSheetImg ? npcSheetImg.naturalHeight / 2 : 512;
  const npcFacesFlat = [
    createFlatFacePatch(npcSheetImg, sw * 0.13, sh * 0.1, sw * 0.74, sh * 0.78),
    createFlatFacePatch(npcSheetImg, sw + sw * 0.13, sh * 0.1, sw * 0.74, sh * 0.78),
    createFlatFacePatch(npcSheetImg, sw * 0.13, sh + sh * 0.1, sw * 0.74, sh * 0.78),
    createFlatFacePatch(npcSheetImg, sw + sw * 0.13, sh + sh * 0.1, sw * 0.74, sh * 0.78)
  ];

  const pw = portraitImg ? portraitImg.naturalWidth : 512;
  const ph = portraitImg ? portraitImg.naturalHeight : 512;
  const wantedFaceFlat = createFlatFacePatch(portraitImg, pw * 0.22, ph * 0.1, pw * 0.56, ph * 0.5, true);

  const neon = createNeonSign();

  return {
    neonSignColor: neon.color,
    neonSignEmissive: neon.emissive,
    wantedPoster: createWantedPoster(portraitImg),
    wantedPosterCreepy: createWantedPosterCreepy(portraitImg),
    wantedFaceFlat,
    npcFacesFlat,
    rainGlassFlow: createRainGlassFlowTexture(),
    aptSign: createSignPlate(384, 140, '#092418', '#33e689', '#a6ffd2', '+ APTEKA 24', 'DORIXONA'),
    busStopSign: createSignPlate(384, 140, '#132a42', '#e5b842', '#f7f4e8', 'AVTOBUS BEKATI', 'CHILONZOR • 2-KVARTAL'),
    payphoneSign: createSignPlate(256, 128, '#1a2738', '#52b8ff', '#e3f4ff', 'TAKSOFON', '02 • 03 • 01'),
    welcomeMatTex: createSignPlate(512, 256, '#1f2326', '#4a5258', '#b8bec2', 'XUSH KELIBSIZ', "24/7 DO'KON"),
    tashkentVista,
    calendar2004: createCalendarTexture(),
    rulesClipboard: createRulesClipboard(),
    directorContract: createDirectorContract(),
    cctvSticker: createSignPlate(384, 160, '#ede6cf', '#a81c1c', '#151515', 'VIDEO KUZATUV', '5 TA KAMERA • 24/7'),
    fuseBoxWarning: createSignPlate(384, 220, '#e5ba2c', '#191919', '#141414', "⚡ EHTIYOT BO'LING!", '3 RUBILNIK • 220V'),
    lightSwitchPlate: createSignPlate(256, 128, '#d9d4c5', '#3a3934', '#191919', 'CHIROQLAR', 'ZAL / SVET'),
    doorOpenSign: createSignPlate(384, 160, '#133a2a', '#6ef2b8', '#d9ffed', 'OCHIQ • 24/7', 'XUSH KELIBSIZ'),
    doorLockedSign: createSignPlate(384, 160, '#4d1212', '#ff6666', '#ffe2e2', 'QULFLANGAN', 'ESHIK YOPIQ'),
    stockroomSign: createSignPlate(384, 128, '#1d272c', '#d89b3c', '#f5d593', 'OMBOR / SKLAD', 'YUK QABUL QILISH'),
    staffRoomSign: createSignPlate(384, 128, '#1d272c', '#6ec7e8', '#d6f4ff', 'XODIMLAR XONASI', 'CHELAK • SHVABRA'),
    backDoorSign: createSignPlate(384, 140, '#2e1f1c', '#e6a23c', '#ffe8be', 'ORQA YUK ESHIGI', 'QULFNI TEKSHIRING!'),
    bakerySign: createSignPlate(384, 128, '#4a2e16', '#f2b857', '#fff0cf', "ISSIQ NON", 'VA BULOCHKALAR'),
    iceCreamSign: createSignPlate(384, 128, '#183e54', '#7ce5ff', '#e3fbff', 'MUZQAYMOQ', "TOSHKENT • 500 SO'M"),
    officeSign: createSignPlate(384, 128, '#281d16', '#e0a952', '#fff0d0', 'DIREKTOR XONASI', 'ARXIV • SEYF • KOMPYUTER'),
    freezerSign: createSignPlate(384, 128, '#102c3d', '#6ee0ff', '#dff8ff', 'MUZLATKICH -18°C', 'SOVUQ OMBOR • ESHIKNI YOPING'),
    somsaShopSign: createSignPlate(512, 160, '#3a1a10', '#ff9d3b', '#ffecd2', 'TANDIR SOMSA • 24', 'ISSIQ NONVOYXONA'),
    coffeeMachineSign: createSignPlate(256, 140, '#2a1c14', '#f2b149', '#fff2d6', 'ISSIQ KOFE', "VA GAZLI SUV • 500 SO'M"),
    generatorSign: createSignPlate(384, 140, '#362d10', '#f5c23b', '#fff5cc', '⚡ GENERATOR 220V', 'ZAXIRA ELEKTR BLOKI'),
    payTerminalSign: createSignPlate(256, 160, '#10283d', '#4ce0ff', '#e2f9ff', "TO'LOV TERMINALI", 'ALOQA • KOMMUNAL • 2004'),
    metroSign: createSignPlate(384, 140, '#0a2b44', '#38d2ff', '#d8f6ff', 'M • CHILONZOR', 'TOSHKENT METROPOLITENI'),
    officePcScreen: createSignPlate(384, 256, '#071c12', '#3fe082', '#9affc4', 'TOSHKENT-24 OS v1.4', 'SMENA HISOBOTI • 19.12.2004'),
    alleyGateSign: createSignPlate(384, 140, '#2e1614', '#e05242', '#ffe2dd', 'YOPILGAN DARVOZA', 'OMBOR ORQA ESHIGIDAN KIRING'),
    products: {
      choy: createProductTexture('#1d5232', '#133a22', "KO'K CHOY", 'TOSHKENT №95', "1 500 SO'M"),
      suv: createProductTexture('#1a528a', '#123a63', 'CHIMYON', 'TOZA SUV 1.5L', "1 000 SO'M"),
      sut: createProductTexture('#dce7ee', '#29609c', 'SOF SUT', '3.2% • 1 LITR', "1 500 SO'M"),
      konserva: createProductTexture('#7a2820', '#541913', 'TUSHONKA', "MOL GO'SHTI", "3 500 SO'M"),
      pechenye: createProductTexture('#9e6426', '#754614', 'PECHENYE', 'SHIRIN 200G', "2 000 SO'M"),
      limonad: createProductTexture('#2f6e30', '#1f4f20', 'DUSSES', 'LIMONAD 1L', "1 000 SO'M"),
      non: createProductTexture('#b57c3a', '#8c5920', 'ISSIQ NON', 'TOSHKENT PATIR', "1 000 SO'M"),
      makaron: createProductTexture('#a88725', '#785e14', 'MAKARON', 'OLIY NAV 500G', "1 500 SO'M")
    },
    crateLabels: {
      choy: createSignPlate(256, 160, '#b58d58', '#245232', '#142919', "YUK: KO'K CHOY", '16 QUTI • №95'),
      sut: createSignPlate(256, 160, '#c8b393', '#274263', '#162538', 'YUK: SOF SUT', '12 DONA • 3.2%'),
      non: createSignPlate(256, 160, '#c29a61', '#6e4314', '#2e1b06', 'YUK: NON', '20 DONA • PATIR'),
      konserva: createSignPlate(256, 160, '#a88358', '#6b1d17', '#2e0b08', 'YUK: TUSHONKA', "10 BANKA • GO'SHT")
    },
    cashDisplay: createCashRegisterDisplay(),
    microwaveDisplay: createMicrowaveDisplay()
  };
}
