import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalize(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  bunMap: THREE.CanvasTexture;
  bunBump: THREE.CanvasTexture;
  pattyMap: THREE.CanvasTexture;
  pattyBump: THREE.CanvasTexture;
  tomatoSliceMap: THREE.CanvasTexture;
  dosaMap: THREE.CanvasTexture;
  dosaBump: THREE.CanvasTexture;
  friesMap: THREE.CanvasTexture;
  cheeseMap: THREE.CanvasTexture;
  pastaMap: THREE.CanvasTexture;
  cakeMap: THREE.CanvasTexture;
  waffleBump: THREE.CanvasTexture;
  counterMarbleMap: THREE.CanvasTexture;
  woodButcherMap: THREE.CanvasTexture;
  woodButcherBump: THREE.CanvasTexture;
  steelMap: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  subwayTileMap: THREE.CanvasTexture;
  subwayTileBump: THREE.CanvasTexture;
  floorCheckerMap: THREE.CanvasTexture;
  floorCheckerBump: THREE.CanvasTexture;
  chalkboardMap: THREE.CanvasTexture;
}

let cached: TextureLibrary | null = null;

export function getTextureLibrary(): TextureLibrary {
  if (cached) return cached;

  // 1. Golden toasted burger bun + subtle baked crumb bump
  const [bunC, bunCtx] = createCanvas(256, 256);
  const bunGrad = bunCtx.createRadialGradient(128, 128, 18, 128, 128, 140);
  bunGrad.addColorStop(0, '#f0ba68');
  bunGrad.addColorStop(0.65, '#dfa04a');
  bunGrad.addColorStop(1, '#bd7b2c');
  bunCtx.fillStyle = bunGrad;
  bunCtx.fillRect(0, 0, 256, 256);
  const [bunBC, bunBCtx] = createCanvas(256, 256);
  bunBCtx.fillStyle = '#808080';
  bunBCtx.fillRect(0, 0, 256, 256);
  const rBun = seededRand(101);
  for (let i = 0; i < 650; i++) {
    const x = rBun() * 256;
    const y = rBun() * 256;
    const rad = 0.8 + rBun() * 2.2;
    bunCtx.fillStyle = rBun() > 0.5 ? 'rgba(255,232,185,0.14)' : 'rgba(130,72,18,0.14)';
    bunCtx.beginPath();
    bunCtx.arc(x, y, rad, 0, Math.PI * 2);
    bunCtx.fill();
    bunBCtx.fillStyle = rBun() > 0.5 ? '#969696' : '#6a6a6a';
    bunBCtx.beginPath();
    bunBCtx.arc(x, y, rad, 0, Math.PI * 2);
    bunBCtx.fill();
  }

  // 2. Seared beef patty with juicy texture + char grill marks
  const [patC, patCtx] = createCanvas(256, 256);
  patCtx.fillStyle = '#8c4c34';
  patCtx.fillRect(0, 0, 256, 256);
  const [patBC, patBCtx] = createCanvas(256, 256);
  patBCtx.fillStyle = '#808080';
  patBCtx.fillRect(0, 0, 256, 256);
  const rPat = seededRand(202);
  for (let i = 0; i < 1200; i++) {
    const x = rPat() * 256;
    const y = rPat() * 256;
    const rad = 1.2 + rPat() * 3.8;
    const dark = rPat();
    patCtx.fillStyle =
      dark > 0.65
        ? 'rgba(54,24,14,0.38)'
        : dark > 0.3
          ? 'rgba(155,88,62,0.28)'
          : 'rgba(215,165,130,0.22)';
    patCtx.beginPath();
    patCtx.arc(x, y, rad, 0, Math.PI * 2);
    patCtx.fill();
    patBCtx.fillStyle = dark > 0.5 ? '#a8a8a8' : '#585858';
    patBCtx.beginPath();
    patBCtx.arc(x, y, rad * 0.9, 0, Math.PI * 2);
    patBCtx.fill();
  }
  // Grill mark char stripes
  patCtx.save();
  patCtx.strokeStyle = 'rgba(28,14,9,0.68)';
  patCtx.lineWidth = 14;
  for (let y = -40; y < 300; y += 44) {
    patCtx.beginPath();
    patCtx.moveTo(-20, y);
    patCtx.lineTo(280, y + 48);
    patCtx.stroke();
  }
  patCtx.restore();

  // 3. Detailed tomato slice (skin ring, flesh, radial seed chambers)
  const [tomC, tomCtx] = createCanvas(256, 256);
  tomCtx.fillStyle = '#cf241c';
  tomCtx.fillRect(0, 0, 256, 256);
  tomCtx.fillStyle = '#e84132';
  tomCtx.beginPath();
  tomCtx.arc(128, 128, 114, 0, Math.PI * 2);
  tomCtx.fill();
  tomCtx.fillStyle = '#f26a55';
  tomCtx.beginPath();
  tomCtx.arc(128, 128, 92, 0, Math.PI * 2);
  tomCtx.fill();
  // Seed cavities
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const cx = 128 + Math.cos(ang) * 54;
    const cy = 128 + Math.sin(ang) * 54;
    tomCtx.save();
    tomCtx.translate(cx, cy);
    tomCtx.rotate(ang);
    tomCtx.fillStyle = '#b81d18';
    tomCtx.beginPath();
    tomCtx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2);
    tomCtx.fill();
    tomCtx.fillStyle = '#ffd56b';
    for (let s = -1; s <= 1; s++) {
      tomCtx.beginPath();
      tomCtx.ellipse(s * 8, (s % 2) * 3, 4.5, 2.6, 0.2, 0, Math.PI * 2);
      tomCtx.fill();
    }
    tomCtx.restore();
  }
  tomCtx.fillStyle = '#f78a74';
  tomCtx.beginPath();
  tomCtx.arc(128, 128, 22, 0, Math.PI * 2);
  tomCtx.fill();

  // 4. Crispy lacy golden-brown dosa texture
  const [dosaC, dosaCtx] = createCanvas(256, 256);
  const dGrad = dosaCtx.createRadialGradient(128, 128, 16, 128, 128, 132);
  dGrad.addColorStop(0, '#ebbf6e');
  dGrad.addColorStop(0.65, '#d69740');
  dGrad.addColorStop(0.92, '#b06d20');
  dGrad.addColorStop(1, '#854b14');
  dosaCtx.fillStyle = dGrad;
  dosaCtx.fillRect(0, 0, 256, 256);
  const [dosaBC, dosaBCtx] = createCanvas(256, 256);
  dosaBCtx.fillStyle = '#808080';
  dosaBCtx.fillRect(0, 0, 256, 256);
  const rDosa = seededRand(404);
  for (let i = 0; i < 480; i++) {
    const x = rDosa() * 256;
    const y = rDosa() * 256;
    const rad = 1.5 + rDosa() * 8;
    const v = rDosa();
    if (v > 0.72) {
      dosaCtx.fillStyle = 'rgba(130,66,18,0.34)';
    } else if (v > 0.42) {
      dosaCtx.fillStyle = 'rgba(255,222,150,0.22)';
    } else {
      dosaCtx.fillStyle = 'rgba(176,105,34,0.25)';
    }
    dosaCtx.beginPath();
    dosaCtx.arc(x, y, rad, 0, Math.PI * 2);
    dosaCtx.fill();
    dosaBCtx.fillStyle = v > 0.5 ? '#5c5c5c' : '#9c9c9c';
    dosaBCtx.beginPath();
    dosaBCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    dosaBCtx.fill();
  }
  // Tiny crispy air holes
  for (let i = 0; i < 90; i++) {
    const x = rDosa() * 256;
    const y = rDosa() * 256;
    dosaCtx.fillStyle = 'rgba(84,42,10,0.42)';
    dosaCtx.beginPath();
    dosaCtx.arc(x, y, 1 + rDosa() * 2.2, 0, Math.PI * 2);
    dosaCtx.fill();
  }

  // 5. Golden crispy fries texture with light salt flecks
  const [fryC, fryCtx] = createCanvas(128, 128);
  const fGrad = fryCtx.createLinearGradient(0, 0, 128, 128);
  fGrad.addColorStop(0, '#ffe066');
  fGrad.addColorStop(0.5, '#f5c036');
  fGrad.addColorStop(1, '#d9961c');
  fryCtx.fillStyle = fGrad;
  fryCtx.fillRect(0, 0, 128, 128);
  const rFry = seededRand(505);
  for (let i = 0; i < 120; i++) {
    const x = rFry() * 128;
    const y = rFry() * 128;
    fryCtx.fillStyle = rFry() > 0.85 ? 'rgba(255,255,255,0.65)' : 'rgba(176,105,12,0.18)';
    fryCtx.fillRect(x, y, 2, 2);
  }

  // 6. Smooth glossy cheddar
  const [chC, chCtx] = createCanvas(128, 128);
  const chGrad = chCtx.createLinearGradient(0, 0, 128, 128);
  chGrad.addColorStop(0, '#ffe052');
  chGrad.addColorStop(1, '#f5b018');
  chCtx.fillStyle = chGrad;
  chCtx.fillRect(0, 0, 128, 128);

  // 7. Pasta subtle ridged texture
  const [paC, paCtx] = createCanvas(128, 128);
  paCtx.fillStyle = '#f2cc5a';
  paCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8) {
    paCtx.fillStyle = x % 16 === 0 ? 'rgba(255,244,200,0.22)' : 'rgba(178,125,24,0.18)';
    paCtx.fillRect(x, 0, 4, 128);
  }

  // 8. Rich cocoa sponge cake texture
  const [ckC, ckCtx] = createCanvas(128, 128);
  ckCtx.fillStyle = '#4a2618';
  ckCtx.fillRect(0, 0, 128, 128);
  const rCk = seededRand(808);
  for (let i = 0; i < 450; i++) {
    ckCtx.fillStyle = rCk() > 0.5 ? 'rgba(98,54,36,0.35)' : 'rgba(34,15,9,0.45)';
    ckCtx.beginPath();
    ckCtx.arc(rCk() * 128, rCk() * 128, 1 + rCk() * 2.2, 0, Math.PI * 2);
    ckCtx.fill();
  }

  // 9. Crisp waffle grid bump
  const [wfBC, wfBCtx] = createCanvas(128, 128);
  wfBCtx.fillStyle = '#d0d0d0';
  wfBCtx.fillRect(0, 0, 128, 128);
  wfBCtx.fillStyle = '#363636';
  for (let y = 6; y < 128; y += 24) {
    for (let x = 6; x < 128; x += 24) {
      wfBCtx.fillRect(x, y, 16, 16);
    }
  }

  // 10. Warm veined marble/quartz countertop
  const [mbC, mbCtx] = createCanvas(512, 512);
  mbCtx.fillStyle = '#f8f3ea';
  mbCtx.fillRect(0, 0, 512, 512);
  const rMb = seededRand(1001);
  for (let v = 0; v < 22; v++) {
    mbCtx.beginPath();
    let x = rMb() * 512;
    let y = rMb() * 512;
    mbCtx.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      x += (rMb() - 0.35) * 65;
      y += (rMb() - 0.45) * 48;
      mbCtx.lineTo(x, y);
    }
    mbCtx.strokeStyle = `rgba(176,162,145,${0.08 + rMb() * 0.14})`;
    mbCtx.lineWidth = 1.5 + rMb() * 4.5;
    mbCtx.stroke();
  }

  // 11. Warm honey-oak butcher block wood + bump
  const [wdC, wdCtx] = createCanvas(512, 256);
  const [wdBC, wdBCtx] = createCanvas(512, 256);
  const rWd = seededRand(1102);
  const stripH = 32;
  for (let row = 0; row < 8; row++) {
    const baseHue = 30 + (rWd() - 0.5) * 8;
    const baseSat = 46 + (rWd() - 0.5) * 14;
    const baseLit = 56 + (rWd() - 0.5) * 14;
    wdCtx.fillStyle = `hsl(${baseHue}, ${baseSat}%, ${baseLit}%)`;
    wdCtx.fillRect(0, row * stripH, 512, stripH);
    wdBCtx.fillStyle = '#828282';
    wdBCtx.fillRect(0, row * stripH, 512, stripH);
    for (let g = 0; g < 18; g++) {
      const gy = row * stripH + rWd() * stripH;
      wdCtx.fillStyle = `rgba(92,52,22,${0.08 + rWd() * 0.1})`;
      wdCtx.fillRect(0, gy, 512, 1.5 + rWd() * 1.5);
      wdBCtx.fillStyle = '#6c6c6c';
      wdBCtx.fillRect(0, gy, 512, 1.2);
    }
    wdCtx.fillStyle = 'rgba(72,38,16,0.28)';
    wdCtx.fillRect(0, row * stripH, 512, 1.5);
    wdBCtx.fillStyle = '#404040';
    wdBCtx.fillRect(0, row * stripH, 512, 2);
  }

  // 12. Brushed stainless steel
  const [stC, stCtx] = createCanvas(256, 256);
  const [stBC, stBCtx] = createCanvas(256, 256);
  stCtx.fillStyle = '#cfd6de';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#808080';
  stBCtx.fillRect(0, 0, 256, 256);
  const rSt = seededRand(1203);
  for (let y = 0; y < 256; y += 2) {
    const a = 0.04 + rSt() * 0.08;
    stCtx.fillStyle = rSt() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(80,92,108,${a})`;
    stCtx.fillRect(0, y, 256, 1.5);
    stBCtx.fillStyle = rSt() > 0.5 ? '#8e8e8e' : '#707070';
    stBCtx.fillRect(0, y, 256, 1);
  }

  // 13. Glossy cream subway tile backsplash
  const [tlC, tlCtx] = createCanvas(256, 256);
  const [tlBC, tlBCtx] = createCanvas(256, 256);
  tlCtx.fillStyle = '#dfd2bc';
  tlCtx.fillRect(0, 0, 256, 256);
  tlBCtx.fillStyle = '#383838';
  tlBCtx.fillRect(0, 0, 256, 256);
  const rTl = seededRand(1304);
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 64;
    for (let col = -1; col < 3; col++) {
      const tx = col * 128 + off + 4;
      const ty = row * 64 + 4;
      const tone = 95 + Math.floor(rTl() * 4);
      tlCtx.fillStyle = `hsl(36, 48%, ${tone}%)`;
      tlCtx.fillRect(tx, ty, 120, 56);
      tlBCtx.fillStyle = '#d8d8d8';
      tlBCtx.fillRect(tx, ty, 120, 56);
      // Soft top bevel highlight
      tlCtx.fillStyle = 'rgba(255,255,255,0.45)';
      tlCtx.fillRect(tx, ty, 120, 4);
    }
  }

  // 14. Rich warm checkered kitchen floor with grout
  const [flC, flCtx] = createCanvas(256, 256);
  const [flBC, flBCtx] = createCanvas(256, 256);
  flCtx.fillStyle = '#c4b199';
  flCtx.fillRect(0, 0, 256, 256);
  flBCtx.fillStyle = '#404040';
  flBCtx.fillRect(0, 0, 256, 256);
  const cells = [
    [0, 0, '#f5ead6'],
    [128, 0, '#d2b28c'],
    [0, 128, '#d2b28c'],
    [128, 128, '#f5ead6'],
  ] as const;
  for (const [x, y, col] of cells) {
    flCtx.fillStyle = col;
    flCtx.fillRect(x + 3, y + 3, 122, 122);
    flBCtx.fillStyle = '#d4d4d4';
    flBCtx.fillRect(x + 3, y + 3, 122, 122);
    flCtx.fillStyle = 'rgba(255,255,255,0.18)';
    flCtx.fillRect(x + 3, y + 3, 122, 8);
  }

  // 15. Matte dusty chalkboard
  const [cbC, cbCtx] = createCanvas(256, 128);
  cbCtx.fillStyle = '#20332e';
  cbCtx.fillRect(0, 0, 256, 128);
  const rCb = seededRand(1506);
  for (let i = 0; i < 200; i++) {
    cbCtx.fillStyle = `rgba(255,255,255,${rCb() * 0.04})`;
    cbCtx.fillRect(rCb() * 256, rCb() * 128, 8 + rCb() * 28, 2 + rCb() * 8);
  }

  cached = {
    bunMap: finalize(bunC),
    bunBump: finalize(bunBC, 1, 1, false),
    pattyMap: finalize(patC),
    pattyBump: finalize(patBC, 1, 1, false),
    tomatoSliceMap: finalize(tomC),
    dosaMap: finalize(dosaC),
    dosaBump: finalize(dosaBC, 1, 1, false),
    friesMap: finalize(fryC),
    cheeseMap: finalize(chC),
    pastaMap: finalize(paC),
    cakeMap: finalize(ckC),
    waffleBump: finalize(wfBC, 1, 1, false),
    counterMarbleMap: finalize(mbC, 3, 1),
    woodButcherMap: finalize(wdC, 2, 1),
    woodButcherBump: finalize(wdBC, 2, 1, false),
    steelMap: finalize(stC, 2, 1),
    steelBump: finalize(stBC, 2, 1, false),
    subwayTileMap: finalize(tlC, 5, 2),
    subwayTileBump: finalize(tlBC, 5, 2, false),
    floorCheckerMap: finalize(flC, 7, 6),
    floorCheckerBump: finalize(flBC, 7, 6, false),
    chalkboardMap: finalize(cbC),
  };

  return cached;
}
