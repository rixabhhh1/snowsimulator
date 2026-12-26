import * as THREE from 'three';

export interface ProceduralTextures {
  hazardStripe: THREE.CanvasTexture;
  hazardRoughness: THREE.CanvasTexture;
  hazardNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  snowParticle: THREE.CanvasTexture;
  snowNormal: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  chaletWood: THREE.CanvasTexture;
  chaletWoodNormal: THREE.CanvasTexture;
  chaletWoodRoughness: THREE.CanvasTexture;
  roadAsphalt: THREE.CanvasTexture;
  roadAsphaltNormal: THREE.CanvasTexture;
  roadAsphaltRoughness: THREE.CanvasTexture;
  roadCobble: THREE.CanvasTexture;
  carPaintRoughness: THREE.CanvasTexture;
  carPaintNormal: THREE.CanvasTexture;
  metalBrushedNormal: THREE.CanvasTexture;
  metalBrushedRoughness: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  skidMark: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  // Architectural & organic ultra-realistic PBR sets
  brickAlbedo: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  brickRoughness: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  roofTileAlbedo: THREE.CanvasTexture;
  roofTileNormal: THREE.CanvasTexture;
  roofTileRoughness: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  barkRoughness: THREE.CanvasTexture;
  pineBranchMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTex(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinearTex(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function heightCanvasToNormalTex(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hctx = heightCanvas.getContext('2d')!;
  const src = hctx.getImageData(0, 0, w, h).data;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nctx = nCanvas.getContext('2d')!;
  const out = nctx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1.0 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);

  const tex = finalizeLinearTex(new THREE.CanvasTexture(nCanvas), anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // ── 1. Weathered Hazard Stripe Plow Blade PBR Set ──
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 128;
  const hctx = hazCanvas.getContext('2d')!;
  hctx.fillStyle = '#e06716';
  hctx.fillRect(0, 0, 256, 128);
  hctx.fillStyle = '#ebe1d1';
  for (let i = -2; i < 8; i++) {
    hctx.beginPath();
    hctx.moveTo(i * 48, 0);
    hctx.lineTo(i * 48 + 20, 0);
    hctx.lineTo(i * 48 - 22, 128);
    hctx.lineTo(i * 48 - 42, 128);
    hctx.closePath();
    hctx.fill();
  }
  hctx.fillStyle = '#8b4519';
  hctx.fillRect(0, 0, 256, 12);
  hctx.fillStyle = '#5e656d';
  hctx.fillRect(0, 108, 256, 20);
  const hazH = document.createElement('canvas');
  hazH.width = 256;
  hazH.height = 128;
  const hhctx = hazH.getContext('2d')!;
  hhctx.fillStyle = '#8c8c8c';
  hhctx.fillRect(0, 0, 256, 128);
  const hazR = document.createElement('canvas');
  hazR.width = 256;
  hazR.height = 128;
  const hrctx = hazR.getContext('2d')!;
  hrctx.fillStyle = '#686868';
  hrctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 240; i++) {
    const x = hash2(i, 1) * 256;
    const y = hash2(i, 2) * 128;
    const len = 10 + hash2(i, 3) * 38;
    const ang = (hash2(i, 4) - 0.5) * 0.35;
    hctx.strokeStyle = i % 3 === 0 ? 'rgba(205,212,220,0.45)' : 'rgba(48,38,32,0.32)';
    hctx.lineWidth = 0.8 + hash2(i, 5) * 1.4;
    hctx.beginPath();
    hctx.moveTo(x, y);
    hctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    hctx.stroke();

    hhctx.strokeStyle = i % 2 === 0 ? 'rgba(45,45,45,0.6)' : 'rgba(180,180,180,0.3)';
    hhctx.lineWidth = 1.1;
    hhctx.beginPath();
    hhctx.moveTo(x, y);
    hhctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    hhctx.stroke();

    hrctx.fillStyle = i % 2 === 0 ? 'rgba(210,210,210,0.32)' : 'rgba(55,55,55,0.3)';
    hrctx.fillRect(x, y, 8 + hash2(i, 6) * 16, 4 + hash2(i, 7) * 8);
  }
  const grimeGrad = hctx.createLinearGradient(0, 82, 0, 128);
  grimeGrad.addColorStop(0, 'rgba(60,52,44,0)');
  grimeGrad.addColorStop(1, 'rgba(45,40,34,0.48)');
  hctx.fillStyle = grimeGrad;
  hctx.fillRect(0, 82, 256, 46);

  const hazardStripe = finalizeColorTex(new THREE.CanvasTexture(hazCanvas), aniso);
  hazardStripe.wrapS = THREE.RepeatWrapping;
  hazardStripe.wrapT = THREE.ClampToEdgeWrapping;
  hazardStripe.repeat.set(2, 1);

  const hazardRoughness = finalizeLinearTex(new THREE.CanvasTexture(hazR), aniso);
  hazardRoughness.wrapS = THREE.RepeatWrapping;
  hazardRoughness.wrapT = THREE.ClampToEdgeWrapping;
  hazardRoughness.repeat.set(2, 1);

  const hazardNormal = heightCanvasToNormalTex(hazH, 2.2, aniso, 2, 1);
  hazardNormal.wrapT = THREE.ClampToEdgeWrapping;

  // ── 2. Soft Radial Contact Shadow Decal ──
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 18, 28, 0.72)');
  grad.addColorStop(0.5, 'rgba(14, 22, 34, 0.34)');
  grad.addColorStop(1, 'rgba(14, 22, 34, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.needsUpdate = true;

  // ── 3. Soft Atmospheric Mist / Snowflake Sprite ──
  const spCanvas = document.createElement('canvas');
  spCanvas.width = 64;
  spCanvas.height = 64;
  const pctx = spCanvas.getContext('2d')!;
  const pgrad = pctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  pgrad.addColorStop(0, 'rgba(255, 250, 240, 1)');
  pgrad.addColorStop(0.45, 'rgba(235, 240, 248, 0.75)');
  pgrad.addColorStop(1, 'rgba(220, 232, 246, 0)');
  pctx.fillStyle = pgrad;
  pctx.fillRect(0, 0, 64, 64);
  const snowParticle = finalizeColorTex(new THREE.CanvasTexture(spCanvas), 1);

  // ── 4. Spark Streak Sprite ──
  const skCanvas = document.createElement('canvas');
  skCanvas.width = 64;
  skCanvas.height = 64;
  const skctx = skCanvas.getContext('2d')!;
  const sg = skctx.createRadialGradient(32, 32, 1, 32, 32, 28);
  sg.addColorStop(0, 'rgba(255, 255, 235, 1)');
  sg.addColorStop(0.28, 'rgba(255, 196, 86, 0.95)');
  sg.addColorStop(0.65, 'rgba(255, 110, 20, 0.35)');
  sg.addColorStop(1, 'rgba(255, 60, 0, 0)');
  skctx.fillStyle = sg;
  skctx.fillRect(0, 0, 64, 64);
  const sparkSprite = finalizeColorTex(new THREE.CanvasTexture(skCanvas), 1);

  // ── 5. Tire Skid / Slush Track Decal ──
  const tireCanvas = document.createElement('canvas');
  tireCanvas.width = 128;
  tireCanvas.height = 64;
  const tctx = tireCanvas.getContext('2d')!;
  tctx.clearRect(0, 0, 128, 64);
  const tg = tctx.createLinearGradient(0, 0, 0, 64);
  tg.addColorStop(0, 'rgba(18, 20, 24, 0)');
  tg.addColorStop(0.2, 'rgba(20, 22, 26, 0.65)');
  tg.addColorStop(0.45, 'rgba(18, 20, 24, 0.3)');
  tg.addColorStop(0.55, 'rgba(18, 20, 24, 0.3)');
  tg.addColorStop(0.8, 'rgba(20, 22, 26, 0.65)');
  tg.addColorStop(1, 'rgba(18, 20, 24, 0)');
  tctx.fillStyle = tg;
  tctx.fillRect(0, 0, 128, 64);
  tctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (let x = 0; x < 128; x += 12) {
    tctx.fillRect(x, 8, 4, 16);
    tctx.fillRect(x + 6, 40, 4, 16);
  }
  const skidMark = finalizeColorTex(new THREE.CanvasTexture(tireCanvas), aniso);

  // ── 6. Packed Wind-Swept Snow PBR Set ──
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bctx = bCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  const snRCanvas = document.createElement('canvas');
  snRCanvas.width = 256;
  snRCanvas.height = 256;
  const snrctx = snRCanvas.getContext('2d')!;
  snrctx.fillStyle = '#b4b4b4';
  snrctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 620; i++) {
    const x = hash2(i, 11) * 256;
    const y = hash2(i, 12) * 256;
    const r = 4 + hash2(i, 13) * 14;
    const val = i % 2 === 0 ? 168 : 96;
    const rg = bctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${val},${val},${val},0.28)`);
    rg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = rg;
    bctx.fillRect(x - r, y - r, r * 2, r * 2);

    const isGlint = hash2(i, 14) > 0.86;
    snrctx.fillStyle = isGlint ? 'rgba(55,55,55,0.85)' : i % 2 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(135,135,135,0.25)';
    snrctx.fillRect(x, y, isGlint ? 2 : 8, isGlint ? 2 : 3);
  }
  const snowBump = finalizeLinearTex(new THREE.CanvasTexture(bCanvas), aniso);
  snowBump.wrapS = THREE.RepeatWrapping;
  snowBump.wrapT = THREE.RepeatWrapping;
  snowBump.repeat.set(12, 12);

  const snowNormal = heightCanvasToNormalTex(bCanvas, 2.0, aniso, 12, 12);
  const snowRoughness = finalizeLinearTex(new THREE.CanvasTexture(snRCanvas), aniso);
  snowRoughness.wrapS = THREE.RepeatWrapping;
  snowRoughness.wrapT = THREE.RepeatWrapping;
  snowRoughness.repeat.set(12, 12);

  // ── 7. Weathered Timber Chalet Planks PBR Set ──
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256;
  wCanvas.height = 256;
  const wctx = wCanvas.getContext('2d')!;
  const wH = document.createElement('canvas');
  wH.width = 256;
  wH.height = 256;
  const whctx = wH.getContext('2d')!;
  const wR = document.createElement('canvas');
  wR.width = 256;
  wR.height = 256;
  const wrctx = wR.getContext('2d')!;

  wctx.fillStyle = '#9e683e';
  wctx.fillRect(0, 0, 256, 256);
  whctx.fillStyle = '#a0a0a0';
  whctx.fillRect(0, 0, 256, 256);
  wrctx.fillStyle = '#c8c8c8';
  wrctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 24) {
    const shade = (hash2(y, 21) - 0.5) * 26;
    wctx.fillStyle = `rgb(${Math.round(160 + shade)}, ${Math.round(108 + shade * 0.7)}, ${Math.round(68 + shade * 0.5)})`;
    wctx.fillRect(0, y, 256, 21);
    wctx.fillStyle = '#4e311d';
    wctx.fillRect(0, y + 21, 256, 3);

    whctx.fillStyle = '#bababa';
    whctx.fillRect(0, y, 256, 21);
    whctx.fillStyle = '#222222';
    whctx.fillRect(0, y + 21, 256, 3);

    wrctx.fillStyle = `rgb(${180 + Math.round(shade)},${180 + Math.round(shade)},${180 + Math.round(shade)})`;
    wrctx.fillRect(0, y, 256, 21);
    wrctx.fillStyle = '#efefef';
    wrctx.fillRect(0, y + 21, 256, 3);

    for (let s = 0; s < 14; s++) {
      const sy = y + 2 + hash2(y, s + 30) * 17;
      wctx.strokeStyle = 'rgba(55,32,16,0.22)';
      wctx.lineWidth = 1;
      wctx.beginPath();
      wctx.moveTo(0, sy);
      wctx.lineTo(256, sy + (hash2(s, y) - 0.5) * 2);
      wctx.stroke();

      whctx.strokeStyle = 'rgba(80,80,80,0.35)';
      whctx.beginPath();
      whctx.moveTo(0, sy);
      whctx.lineTo(256, sy);
      whctx.stroke();
    }
  }
  const chaletWood = finalizeColorTex(new THREE.CanvasTexture(wCanvas), aniso);
  chaletWood.wrapS = THREE.RepeatWrapping;
  chaletWood.wrapT = THREE.RepeatWrapping;
  chaletWood.repeat.set(2, 1);
  const chaletWoodNormal = heightCanvasToNormalTex(wH, 3.0, aniso, 2, 1);
  const chaletWoodRoughness = finalizeLinearTex(new THREE.CanvasTexture(wR), aniso);
  chaletWoodRoughness.wrapS = THREE.RepeatWrapping;
  chaletWoodRoughness.wrapT = THREE.RepeatWrapping;
  chaletWoodRoughness.repeat.set(2, 1);

  // ── 8. Wet Weathered Asphalt PBR Set ──
  const aSize = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aSize;
  aCanvas.height = aSize;
  const actx = aCanvas.getContext('2d')!;
  const aH = document.createElement('canvas');
  aH.width = aSize;
  aH.height = aSize;
  const ahctx = aH.getContext('2d')!;
  const aR = document.createElement('canvas');
  aR.width = aSize;
  aR.height = aSize;
  const arctx = aR.getContext('2d')!;

  actx.fillStyle = '#333941';
  actx.fillRect(0, 0, aSize, aSize);
  ahctx.fillStyle = '#808080';
  ahctx.fillRect(0, 0, aSize, aSize);
  arctx.fillStyle = '#b8b8b8';
  arctx.fillRect(0, 0, aSize, aSize);

  for (let i = 0; i < 6500; i++) {
    const x = hash2(i, 41) * aSize;
    const y = hash2(i, 42) * aSize;
    const sz = 1 + Math.floor(hash2(i, 43) * 2.4);
    const v = 38 + Math.floor(hash2(i, 44) * 38);
    actx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    actx.fillRect(x, y, sz, sz);
    const hv = 85 + Math.floor(hash2(i, 45) * 90);
    ahctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    ahctx.fillRect(x, y, sz, sz);
  }
  for (let i = 0; i < 18; i++) {
    const px = hash2(i, 51) * aSize;
    const py = hash2(i, 52) * aSize;
    const pr = 46 + hash2(i, 53) * 92;

    const pDark = actx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    pDark.addColorStop(0, 'rgba(18, 22, 28, 0.42)');
    pDark.addColorStop(1, 'rgba(18, 22, 28, 0)');
    actx.fillStyle = pDark;
    actx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

    const pWet = arctx.createRadialGradient(px, py, pr * 0.15, px, py, pr);
    pWet.addColorStop(0, 'rgba(28, 28, 28, 0.92)');
    pWet.addColorStop(0.65, 'rgba(68, 68, 68, 0.65)');
    pWet.addColorStop(1, 'rgba(184, 184, 184, 0)');
    arctx.fillStyle = pWet;
    arctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

    const pFlat = ahctx.createRadialGradient(px, py, pr * 0.15, px, py, pr);
    pFlat.addColorStop(0, 'rgba(128,128,128,0.85)');
    pFlat.addColorStop(1, 'rgba(128,128,128,0)');
    ahctx.fillStyle = pFlat;
    ahctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  actx.strokeStyle = 'rgba(16,18,22,0.55)';
  ahctx.strokeStyle = 'rgba(25,25,25,0.8)';
  for (let i = 0; i < 12; i++) {
    let cx = hash2(i, 61) * aSize;
    let cy = hash2(i, 62) * aSize;
    actx.beginPath();
    ahctx.beginPath();
    actx.moveTo(cx, cy);
    ahctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash2(i * 10 + s, 63) - 0.5) * 44;
      cy += (hash2(i * 10 + s, 64) - 0.5) * 44;
      actx.lineTo(cx, cy);
      ahctx.lineTo(cx, cy);
    }
    actx.lineWidth = 1.2;
    ahctx.lineWidth = 1.5;
    actx.stroke();
    ahctx.stroke();
  }

  const roadAsphalt = finalizeColorTex(new THREE.CanvasTexture(aCanvas), aniso);
  roadAsphalt.wrapS = THREE.RepeatWrapping;
  roadAsphalt.wrapT = THREE.RepeatWrapping;
  roadAsphalt.repeat.set(3, 6);

  const roadAsphaltRoughness = finalizeLinearTex(new THREE.CanvasTexture(aR), aniso);
  roadAsphaltRoughness.wrapS = THREE.RepeatWrapping;
  roadAsphaltRoughness.wrapT = THREE.RepeatWrapping;
  roadAsphaltRoughness.repeat.set(3, 6);

  const roadAsphaltNormal = heightCanvasToNormalTex(aH, 2.4, aniso, 3, 6);

  // ── 9. Micro-Scratched Automotive Paint Roughness + Normal ──
  const cpSize = 256;
  const cpR = document.createElement('canvas');
  cpR.width = cpSize;
  cpR.height = cpSize;
  const cprctx = cpR.getContext('2d')!;
  const cpH = document.createElement('canvas');
  cpH.width = cpSize;
  cpH.height = cpSize;
  const cphctx = cpH.getContext('2d')!;
  cprctx.fillStyle = '#484848';
  cprctx.fillRect(0, 0, cpSize, cpSize);
  cphctx.fillStyle = '#808080';
  cphctx.fillRect(0, 0, cpSize, cpSize);
  for (let i = 0; i < 320; i++) {
    const x = hash2(i, 71) * cpSize;
    const y = hash2(i, 72) * cpSize;
    const len = 8 + hash2(i, 73) * 28;
    const ang = hash2(i, 74) * Math.PI * 2;
    cprctx.strokeStyle = i % 4 === 0 ? 'rgba(135,135,135,0.28)' : 'rgba(92,92,92,0.18)';
    cprctx.lineWidth = 0.7;
    cprctx.beginPath();
    cprctx.moveTo(x, y);
    cprctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    cprctx.stroke();

    cphctx.strokeStyle = i % 2 === 0 ? 'rgba(105,105,105,0.28)' : 'rgba(150,150,150,0.22)';
    cphctx.lineWidth = 0.6;
    cphctx.beginPath();
    cphctx.moveTo(x, y);
    cphctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    cphctx.stroke();
  }
  for (let i = 0; i < 95; i++) {
    const dx = hash2(i, 77) * cpSize;
    const dy = hash2(i, 78) * cpSize;
    const dr = 3 + hash2(i, 79) * 14;
    const dg = cprctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
    dg.addColorStop(0, 'rgba(175,175,175,0.28)');
    dg.addColorStop(1, 'rgba(175,175,175,0)');
    cprctx.fillStyle = dg;
    cprctx.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);
  }
  const carPaintRoughness = finalizeLinearTex(new THREE.CanvasTexture(cpR), aniso);
  carPaintRoughness.wrapS = THREE.RepeatWrapping;
  carPaintRoughness.wrapT = THREE.RepeatWrapping;
  const carPaintNormal = heightCanvasToNormalTex(cpH, 1.35, aniso, 1, 1);

  // ── 10. Brushed Industrial Steel Normal + Roughness ──
  const mCanvas = document.createElement('canvas');
  mCanvas.width = 256;
  mCanvas.height = 256;
  const mctx = mCanvas.getContext('2d')!;
  const mR = document.createElement('canvas');
  mR.width = 256;
  mR.height = 256;
  const mrctx = mR.getContext('2d')!;
  mctx.fillStyle = '#808080';
  mctx.fillRect(0, 0, 256, 256);
  mrctx.fillStyle = '#686868';
  mrctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 104 + Math.floor(hash2(y, 88) * 48);
    mctx.fillStyle = `rgb(${v},${v},${v})`;
    mctx.fillRect(0, y, 256, 1);
    const rv = 70 + Math.floor(hash2(y, 89) * 80);
    mrctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    mrctx.fillRect(0, y, 256, 1);
  }
  const metalBrushedNormal = heightCanvasToNormalTex(mCanvas, 1.6, aniso, 2, 2);
  const metalBrushedRoughness = finalizeLinearTex(new THREE.CanvasTexture(mR), aniso);
  metalBrushedRoughness.wrapS = THREE.RepeatWrapping;
  metalBrushedRoughness.wrapT = THREE.RepeatWrapping;
  metalBrushedRoughness.repeat.set(2, 2);

  // ── 11. Terrain Micro-Detail Normal + Roughness ──
  const tCanvas = document.createElement('canvas');
  tCanvas.width = 256;
  tCanvas.height = 256;
  const ttctx = tCanvas.getContext('2d')!;
  const tR = document.createElement('canvas');
  tR.width = 256;
  tR.height = 256;
  const trctx = tR.getContext('2d')!;
  ttctx.fillStyle = '#808080';
  ttctx.fillRect(0, 0, 256, 256);
  trctx.fillStyle = '#d8d8d8';
  trctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 91) * 256;
    const y = hash2(i, 92) * 256;
    const r = 1.5 + hash2(i, 93) * 5;
    const v = 90 + Math.floor(hash2(i, 94) * 76);
    ttctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ttctx.beginPath();
    ttctx.arc(x, y, r, 0, Math.PI * 2);
    ttctx.fill();
    const rv = 185 + Math.floor(hash2(i, 95) * 65);
    trctx.fillStyle = `rgba(${rv},${rv},${rv},0.4)`;
    trctx.fillRect(x, y, r, r);
  }
  const terrainNormal = heightCanvasToNormalTex(tCanvas, 2.2, aniso, 16, 16);
  const terrainRoughness = finalizeLinearTex(new THREE.CanvasTexture(tR), aniso);
  terrainRoughness.wrapS = THREE.RepeatWrapping;
  terrainRoughness.wrapT = THREE.RepeatWrapping;
  terrainRoughness.repeat.set(16, 16);

  // ── 12. Realistic Running-Bond Brick Wall PBR Set ──
  const brSize = 256;
  const brC = document.createElement('canvas');
  brC.width = brSize;
  brC.height = brSize;
  const brctx = brC.getContext('2d')!;
  const brH = document.createElement('canvas');
  brH.width = brSize;
  brH.height = brSize;
  const brhctx = brH.getContext('2d')!;
  const brR = document.createElement('canvas');
  brR.width = brSize;
  brR.height = brSize;
  const brrctx = brR.getContext('2d')!;

  brctx.fillStyle = '#9b958a'; // weathered mortar bed
  brctx.fillRect(0, 0, brSize, brSize);
  brhctx.fillStyle = '#2d2d2d'; // recessed mortar height
  brhctx.fillRect(0, 0, brSize, brSize);
  brrctx.fillStyle = '#e8e8e8';
  brrctx.fillRect(0, 0, brSize, brSize);

  const brickRows = 8;
  const brickCols = 4;
  const rowH = brSize / brickRows;
  const colW = brSize / brickCols;
  const mortar = 3;

  for (let row = 0; row < brickRows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= brickCols; col++) {
      const bx = col * colW + offset + mortar * 0.5;
      const by = row * rowH + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;
      const v = hash2(col + row * 11, 102);
      const r = Math.round(132 + v * 46);
      const g = Math.round(68 + v * 28);
      const b = Math.round(52 + v * 18);
      brctx.fillStyle = `rgb(${r},${g},${b})`;
      brctx.fillRect(bx, by, bw, bh);

      const hv = Math.round(170 + v * 45);
      brhctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      brhctx.fillRect(bx, by, bw, bh);

      const rv = Math.round(182 + (1 - v) * 42);
      brrctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      brrctx.fillRect(bx, by, bw, bh);

      // Subtle brick pitting & surface wear
      for (let p = 0; p < 12; p++) {
        const px = bx + hash2(row * 50 + p, col * 20) * bw;
        const py = by + hash2(col * 30 + p, row * 15) * bh;
        brctx.fillStyle = p % 2 === 0 ? 'rgba(40,22,18,0.2)' : 'rgba(205,175,155,0.14)';
        brctx.fillRect(px, py, 3, 2);
        brhctx.fillStyle = 'rgba(90,90,90,0.35)';
        brhctx.fillRect(px, py, 2, 2);
      }
    }
  }
  const brickAlbedo = finalizeColorTex(new THREE.CanvasTexture(brC), aniso);
  brickAlbedo.wrapS = THREE.RepeatWrapping;
  brickAlbedo.wrapT = THREE.RepeatWrapping;
  brickAlbedo.repeat.set(2.5, 1.8);
  const brickNormal = heightCanvasToNormalTex(brH, 3.6, aniso, 2.5, 1.8);
  const brickRoughness = finalizeLinearTex(new THREE.CanvasTexture(brR), aniso);
  brickRoughness.wrapS = THREE.RepeatWrapping;
  brickRoughness.wrapT = THREE.RepeatWrapping;
  brickRoughness.repeat.set(2.5, 1.8);

  // ── 13. Architectural Concrete / Stucco PBR Set ──
  const coC = document.createElement('canvas');
  coC.width = 256;
  coC.height = 256;
  const coctx = coC.getContext('2d')!;
  const coH = document.createElement('canvas');
  coH.width = 256;
  coH.height = 256;
  const cohctx = coH.getContext('2d')!;
  const coR = document.createElement('canvas');
  coR.width = 256;
  coR.height = 256;
  const corctx = coR.getContext('2d')!;

  coctx.fillStyle = '#aba69e';
  coctx.fillRect(0, 0, 256, 256);
  cohctx.fillStyle = '#808080';
  cohctx.fillRect(0, 0, 256, 256);
  corctx.fillStyle = '#d4d4d4';
  corctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = hash2(i, 121) * 256;
    const y = hash2(i, 122) * 256;
    const s = 1 + hash2(i, 123) * 4;
    const shade = 140 + Math.floor(hash2(i, 124) * 58);
    coctx.fillStyle = `rgba(${shade},${shade - 2},${shade - 5},0.3)`;
    coctx.fillRect(x, y, s, s);
    cohctx.fillStyle = `rgba(${shade - 20},${shade - 20},${shade - 20},0.35)`;
    cohctx.fillRect(x, y, s, s);
    const rs = 175 + Math.floor(hash2(i, 125) * 60);
    corctx.fillStyle = `rgba(${rs},${rs},${rs},0.32)`;
    corctx.fillRect(x, y, s * 1.4, s * 1.4);
  }
  const concreteAlbedo = finalizeColorTex(new THREE.CanvasTexture(coC), aniso);
  concreteAlbedo.wrapS = THREE.RepeatWrapping;
  concreteAlbedo.wrapT = THREE.RepeatWrapping;
  concreteAlbedo.repeat.set(2, 1.5);
  const concreteNormal = heightCanvasToNormalTex(coH, 2.1, aniso, 2, 1.5);
  const concreteRoughness = finalizeLinearTex(new THREE.CanvasTexture(coR), aniso);
  concreteRoughness.wrapS = THREE.RepeatWrapping;
  concreteRoughness.wrapT = THREE.RepeatWrapping;
  concreteRoughness.repeat.set(2, 1.5);

  // ── 14. Overlapping Tiled Roof PBR Set (Slate/Clay Shingles) ──
  const rfC = document.createElement('canvas');
  rfC.width = 256;
  rfC.height = 256;
  const rfctx = rfC.getContext('2d')!;
  const rfH = document.createElement('canvas');
  rfH.width = 256;
  rfH.height = 256;
  const rfhctx = rfH.getContext('2d')!;
  const rfR = document.createElement('canvas');
  rfR.width = 256;
  rfR.height = 256;
  const rfrctx = rfR.getContext('2d')!;

  rfctx.fillStyle = '#4e3f38';
  rfctx.fillRect(0, 0, 256, 256);
  rfhctx.fillStyle = '#404040';
  rfhctx.fillRect(0, 0, 256, 256);
  rfrctx.fillStyle = '#b4b4b4';
  rfrctx.fillRect(0, 0, 256, 256);

  const tRows = 8;
  const tCols = 6;
  const tw = 256 / tCols;
  const th = 256 / tRows;
  for (let r = 0; r < tRows; r++) {
    const off = r % 2 === 0 ? 0 : tw * 0.5;
    for (let c = -1; c <= tCols; c++) {
      const tx = c * tw + off;
      const ty = r * th;
      const n = hash2(c + r * 7, 141);
      const gr = rfctx.createLinearGradient(tx, ty, tx, ty + th);
      const base = Math.round(110 + n * 48);
      gr.addColorStop(0, `rgb(${Math.round(base * 0.62)}, ${Math.round(base * 0.56)}, ${Math.round(base * 0.54)})`);
      gr.addColorStop(0.55, `rgb(${base}, ${Math.round(base * 0.88)}, ${Math.round(base * 0.82)})`);
      gr.addColorStop(1, `rgb(${Math.round(base * 0.45)}, ${Math.round(base * 0.40)}, ${Math.round(base * 0.38)})`);
      rfctx.fillStyle = gr;
      rfctx.fillRect(tx + 1, ty + 1, tw - 2, th - 1);

      const hg = rfhctx.createLinearGradient(tx, ty, tx, ty + th);
      hg.addColorStop(0, '#3a3a3a');
      hg.addColorStop(0.85, '#dcdcdc');
      hg.addColorStop(1, '#202020');
      rfhctx.fillStyle = hg;
      rfhctx.fillRect(tx + 1, ty + 1, tw - 2, th - 1);

      const rv = Math.round(145 + n * 65);
      rfrctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rfrctx.fillRect(tx + 1, ty + 1, tw - 2, th - 1);
    }
  }
  const roofTileAlbedo = finalizeColorTex(new THREE.CanvasTexture(rfC), aniso);
  roofTileAlbedo.wrapS = THREE.RepeatWrapping;
  roofTileAlbedo.wrapT = THREE.RepeatWrapping;
  roofTileAlbedo.repeat.set(0.32, 0.32); // calibrated for ExtrudeGeometry world-space UVs!
  const roofTileNormal = heightCanvasToNormalTex(rfH, 3.8, aniso, 0.32, 0.32);
  const roofTileRoughness = finalizeLinearTex(new THREE.CanvasTexture(rfR), aniso);
  roofTileRoughness.wrapS = THREE.RepeatWrapping;
  roofTileRoughness.wrapT = THREE.RepeatWrapping;
  roofTileRoughness.repeat.set(0.32, 0.32);

  // ── 15. Deeply Furrowed Realistic Tree Bark PBR Set ──
  const bkC = document.createElement('canvas');
  bkC.width = 256;
  bkC.height = 256;
  const bkctx = bkC.getContext('2d')!;
  const bkH = document.createElement('canvas');
  bkH.width = 256;
  bkH.height = 256;
  const bkhctx = bkH.getContext('2d')!;
  const bkR = document.createElement('canvas');
  bkR.width = 256;
  bkR.height = 256;
  const bkrctx = bkR.getContext('2d')!;

  bkctx.fillStyle = '#4a3728';
  bkctx.fillRect(0, 0, 256, 256);
  bkhctx.fillStyle = '#606060';
  bkhctx.fillRect(0, 0, 256, 256);
  bkrctx.fillStyle = '#e0e0e0';
  bkrctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 161) * 256;
    const y = hash2(i, 162) * 256;
    const w = 2 + hash2(i, 163) * 6;
    const h = 22 + hash2(i, 164) * 64;
    const isRidge = i % 2 === 0;
    const shade = hash2(i, 165);
    bkctx.fillStyle = isRidge
      ? `rgba(${Math.round(92 + shade * 38)}, ${Math.round(68 + shade * 28)}, ${Math.round(48 + shade * 20)}, 0.8)`
      : `rgba(${Math.round(32 + shade * 18)}, ${Math.round(24 + shade * 14)}, ${Math.round(18 + shade * 10)}, 0.85)`;
    bkctx.fillRect(x, y, w, h);

    bkhctx.fillStyle = isRidge ? 'rgba(215,215,215,0.65)' : 'rgba(28,28,28,0.75)';
    bkhctx.fillRect(x, y, w, h);

    bkrctx.fillStyle = isRidge ? 'rgba(195,195,195,0.6)' : 'rgba(240,240,240,0.7)';
    bkrctx.fillRect(x, y, w, h);
  }
  const barkAlbedo = finalizeColorTex(new THREE.CanvasTexture(bkC), aniso);
  barkAlbedo.wrapS = THREE.RepeatWrapping;
  barkAlbedo.wrapT = THREE.RepeatWrapping;
  barkAlbedo.repeat.set(2, 3);
  const barkNormal = heightCanvasToNormalTex(bkH, 4.2, aniso, 2, 3);
  const barkRoughness = finalizeLinearTex(new THREE.CanvasTexture(bkR), aniso);
  barkRoughness.wrapS = THREE.RepeatWrapping;
  barkRoughness.wrapT = THREE.RepeatWrapping;
  barkRoughness.repeat.set(2, 3);

  // ── 16. Alpha-Cutout Layered Pine Needle Branch Card ──
  const pbCanvas = document.createElement('canvas');
  pbCanvas.width = 256;
  pbCanvas.height = 256;
  const pbctx = pbCanvas.getContext('2d')!;
  pbctx.clearRect(0, 0, 256, 256);

  // Central woody twig spine
  pbctx.strokeStyle = '#3d2a1d';
  pbctx.lineWidth = 6;
  pbctx.lineCap = 'round';
  pbctx.beginPath();
  pbctx.moveTo(128, 242);
  pbctx.lineTo(128, 24);
  pbctx.stroke();

  // Layered feathered pine sub-branchlets & individual needle strokes
  for (let i = 0; i < 24; i++) {
    const t = i / 23; // 0 bottom -> 1 tip
    const sy = 232 - t * 195;
    const span = (1 - t * 0.72) * 102 + 12;
    for (const side of [-1, 1]) {
      const ang = side * (0.68 + hash2(i, side + 200) * 0.25);
      const ex = 128 + Math.sin(ang) * span;
      const ey = sy - Math.cos(ang) * span * 0.36;
      pbctx.strokeStyle = '#3e2d20';
      pbctx.lineWidth = Math.max(1.5, (1 - t) * 3.5);
      pbctx.beginPath();
      pbctx.moveTo(128, sy);
      pbctx.lineTo(ex, ey);
      pbctx.stroke();

      // Draw dense clusters of individual pine needles along each branchlet
      const needleCount = Math.floor(14 + (1 - t) * 16);
      for (let n = 0; n < needleCount; n++) {
        const nt = n / needleCount;
        const nx = THREE.MathUtils.lerp(128, ex, nt);
        const ny = THREE.MathUtils.lerp(sy, ey, nt);
        const nLen = 10 + hash2(i * 30 + n, side + 220) * 16;
        const nAng = Math.atan2(ey - sy, ex - 128) + (n % 2 === 0 ? 0.65 : -0.65) + (hash2(n, i) - 0.5) * 0.3;
        const shade = 0.75 + hash2(i, n + 250) * 0.55;
        pbctx.strokeStyle = `rgb(${Math.round(32 * shade)}, ${Math.round(68 * shade)}, ${Math.round(42 * shade)})`;
        pbctx.lineWidth = 2.6;
        pbctx.beginPath();
        pbctx.moveTo(nx, ny);
        pbctx.lineTo(nx + Math.cos(nAng) * nLen, ny + Math.sin(nAng) * nLen);
        pbctx.stroke();
      }
    }
  }
  const pineBranchMap = finalizeColorTex(new THREE.CanvasTexture(pbCanvas), aniso);

  // ── 17. Alpha-Cutout Realistic Palm Frond Card ──
  const pfCanvas = document.createElement('canvas');
  pfCanvas.width = 256;
  pfCanvas.height = 256;
  const pfctx = pfCanvas.getContext('2d')!;
  pfctx.clearRect(0, 0, 256, 256);

  pfctx.strokeStyle = '#4c662d';
  pfctx.lineWidth = 5;
  pfctx.beginPath();
  pfctx.moveTo(128, 248);
  pfctx.lineTo(128, 16);
  pfctx.stroke();

  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const py = 236 - t * 212;
    const len = Math.sin(t * Math.PI * 0.96) * 112 + 12;
    for (const side of [-1, 1]) {
      const shade = 0.78 + hash2(i, side + 310) * 0.42;
      pfctx.fillStyle = `rgb(${Math.round(58 * shade)}, ${Math.round(98 * shade)}, ${Math.round(38 * shade)})`;
      pfctx.beginPath();
      pfctx.moveTo(128, py + 3);
      pfctx.quadraticCurveTo(128 + side * len * 0.55, py - 14, 128 + side * len, py - 24);
      pfctx.quadraticCurveTo(128 + side * len * 0.5, py - 4, 128, py - 4);
      pfctx.closePath();
      pfctx.fill();
    }
  }
  const palmFrondMap = finalizeColorTex(new THREE.CanvasTexture(pfCanvas), aniso);

  // ── 18. Woven Clothing Fabric Normal Map (NPCs) ──
  const fH = document.createElement('canvas');
  fH.width = 128;
  fH.height = 128;
  const fhctx = fH.getContext('2d')!;
  fhctx.fillStyle = '#808080';
  fhctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const v = ((x + y) / 4) % 2 === 0 ? 155 : 100;
      fhctx.fillStyle = `rgb(${v},${v},${v})`;
      fhctx.fillRect(x, y, 3, 3);
    }
  }
  const fabricNormal = heightCanvasToNormalTex(fH, 1.8, aniso, 4, 4);

  return {
    hazardStripe,
    hazardRoughness,
    hazardNormal,
    contactShadow,
    snowParticle,
    snowNormal,
    snowRoughness,
    snowBump,
    chaletWood,
    chaletWoodNormal,
    chaletWoodRoughness,
    roadAsphalt,
    roadAsphaltNormal,
    roadAsphaltRoughness,
    roadCobble: roadAsphalt,
    carPaintRoughness,
    carPaintNormal,
    metalBrushedNormal,
    metalBrushedRoughness,
    terrainNormal,
    terrainRoughness,
    skidMark,
    sparkSprite,
    brickAlbedo,
    brickNormal,
    brickRoughness,
    concreteAlbedo,
    concreteNormal,
    concreteRoughness,
    roofTileAlbedo,
    roofTileNormal,
    roofTileRoughness,
    barkAlbedo,
    barkNormal,
    barkRoughness,
    pineBranchMap,
    palmFrondMap,
    fabricNormal,
    dispose: () => {
      hazardStripe.dispose();
      hazardRoughness.dispose();
      hazardNormal.dispose();
      contactShadow.dispose();
      snowParticle.dispose();
      snowNormal.dispose();
      snowRoughness.dispose();
      snowBump.dispose();
      chaletWood.dispose();
      chaletWoodNormal.dispose();
      chaletWoodRoughness.dispose();
      roadAsphalt.dispose();
      roadAsphaltNormal.dispose();
      roadAsphaltRoughness.dispose();
      carPaintRoughness.dispose();
      carPaintNormal.dispose();
      metalBrushedNormal.dispose();
      metalBrushedRoughness.dispose();
      terrainNormal.dispose();
      terrainRoughness.dispose();
      skidMark.dispose();
      sparkSprite.dispose();
      brickAlbedo.dispose();
      brickNormal.dispose();
      brickRoughness.dispose();
      concreteAlbedo.dispose();
      concreteNormal.dispose();
      concreteRoughness.dispose();
      roofTileAlbedo.dispose();
      roofTileNormal.dispose();
      roofTileRoughness.dispose();
      barkAlbedo.dispose();
      barkNormal.dispose();
      barkRoughness.dispose();
      pineBranchMap.dispose();
      palmFrondMap.dispose();
      fabricNormal.dispose();
    },
  };
}
