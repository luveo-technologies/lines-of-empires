import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeColorTex(c: HTMLCanvasElement, rx = 2, ry = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function finalizeDataTex(c: HTMLCanvasElement, rx = 2, ry = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

/**
 * Woven wool cloth texture + micro-bump for Napoleonic coats, breeches, and shako felt.
 */
export function createWoolTexture(hexColor: number, rx = 3, ry = 3): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(128, 128);
  const [b, bctx] = makeCanvas(128, 128);

  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const bl = Math.round(base.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${bl})`;
  ctx.fillRect(0, 0, 128, 128);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  // Subtle twill wool weave
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const diag = ((x + y) % 4 === 0 ? 1 : -1) * 7;
      const noise = ((x * 13 + y * 37) % 11) - 5;
      const d = diag + noise;
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, bl + d))})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.max(0, Math.min(255, 128 + diag * 4 + noise * 2));
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
  }

  return { map: finalizeColorTex(c, rx, ry), bumpMap: finalizeDataTex(b, rx, ry) };
}

/**
 * Rich grained leather texture for boots, gaiters, cartridge boxes, saddles & crossbelts.
 */
export function createLeatherTexture(hexColor: number, rx = 2, ry = 2): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(128, 128);
  const [b, bctx] = makeCanvas(128, 128);
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const bl = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${bl})`;
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#7f7f7f';
  bctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 650; i++) {
    const x = (i * 47) % 128;
    const y = (i * 89 + (i % 7) * 5) % 128;
    const rad = 2 + (i % 3);
    const d = (i % 2 === 0 ? 1 : -1) * (5 + (i % 7));
    ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, bl + d))},0.38)`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    const bv = Math.max(0, Math.min(255, 128 + d * 4));
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
  }

  return { map: finalizeColorTex(c, rx, ry), bumpMap: finalizeDataTex(b, rx, ry) };
}

/**
 * Walnut wood grain texture for musket stocks, rammer staves & cannon carriages.
 */
export function createWoodGrainTexture(hexColor = 0x5c361c, rx = 2, ry = 1): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 128);
  const [b, bctx] = makeCanvas(256, 128);
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const bl = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${bl})`;
  ctx.fillRect(0, 0, 256, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 128);

  for (let y = 0; y < 128; y++) {
    const wave = Math.sin(y * 0.28) * 10 + Math.sin(y * 0.9) * 5;
    const d = Math.round(wave);
    ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + Math.round(d * 0.65)))},${Math.max(0, Math.min(255, bl + Math.round(d * 0.35)))})`;
    ctx.fillRect(0, y, 256, 1);
    const bv = Math.max(0, Math.min(255, 128 + d * 3));
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, 256, 1);
  }
  // Fine horizontal grain fibers
  for (let i = 0; i < 180; i++) {
    const x = (i * 59) % 256;
    const y = (i * 31) % 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30,15,5,0.2)' : 'rgba(130,85,48,0.16)';
    ctx.fillRect(x, y, 28 + (i % 24), 1);
  }

  return { map: finalizeColorTex(c, rx, ry), bumpMap: finalizeDataTex(b, rx, ry) };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Thick sculpted fur texture for Grenadier bearskin caps and Hussar busbies.
 */
export function createFurTexture(hexColor = 0x1e1c1a): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(128, 128);
  const [b, bctx] = makeCanvas(128, 128);
  const rand = mulberry32(hexColor ^ 0x9e3779b9);
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const bl = Math.round(base.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${bl})`;
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#484848';
  bctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 1400; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const h = 6 + rand() * 9;
    const v = Math.round((rand() - 0.35) * 34);
    ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + v))},${Math.max(0, Math.min(255, g + v))},${Math.max(0, Math.min(255, bl + v))})`;
    ctx.fillRect(x, y, 1.5, h);
    const bv = Math.round(80 + rand() * 150);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 1.5, h);
  }

  return { map: finalizeColorTex(c, 2, 2), bumpMap: finalizeDataTex(b, 2, 2) };
}

/**
 * Velvety horse coat texture with organic hair sheen and soft radial dapples (bay, chestnut, black, dapple grey).
 */
export function createHorseCoatTexture(hexColor: number, dappled = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(hexColor ^ (dappled ? 0x51a7 : 0x1337));
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const bl = Math.round(base.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${bl})`;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle broad tonal variation so the coat feels alive
  for (let i = 0; i < 36; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rad = 28 + rand() * 44;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const light = rand() > 0.5;
    grad.addColorStop(0, light ? 'rgba(255,248,236,0.06)' : 'rgba(20,14,10,0.07)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  if (dappled) {
    for (let i = 0; i < 110; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rad = 10 + rand() * 14;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      if (rand() > 0.48) {
        grad.addColorStop(0, 'rgba(250,248,244,0.34)');
        grad.addColorStop(0.65, 'rgba(235,233,228,0.12)');
        grad.addColorStop(1, 'rgba(235,233,228,0)');
      } else {
        grad.addColorStop(0, 'rgba(130,132,138,0.22)');
        grad.addColorStop(0.65, 'rgba(140,142,148,0.08)');
        grad.addColorStop(1, 'rgba(140,142,148,0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine organic directional coat hairs (no regular grid!)
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 3 + rand() * 6;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 1, len);
  }
  return finalizeColorTex(c, 1, 1);
}

/**
 * Woven wool saddlecloth (shabraque) texture with double gold braid border and corner crest.
 */
export function createSaddleclothTexture(mainHex: string, trimHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = mainHex;
  ctx.fillRect(0, 0, 256, 128);
  // Subtle wool weave lines
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(18, 18, 220, 92);
  // Subtle embroidered star/crown diamond in both corners
  for (const cx of [40, 216]) {
    ctx.fillStyle = trimHex;
    ctx.beginPath();
    ctx.moveTo(cx, 82);
    ctx.lineTo(cx + 10, 94);
    ctx.lineTo(cx, 106);
    ctx.lineTo(cx - 10, 94);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeColorTex(c, 1, 1);
}
