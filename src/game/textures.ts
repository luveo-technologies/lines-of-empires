import * as THREE from 'three';
import { FACTION_PALETTES, FactionId, TheaterId } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createGroundTexture(theater: TheaterId, maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [b, bctx] = makeCanvas(256, 256);

  if (theater === 'egypt') {
    ctx.fillStyle = '#c8a66e';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle wind-swept sand ripples
    for (let y = 0; y < 512; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(222, 194, 138, 0.28)' : 'rgba(150, 114, 62, 0.16)';
      ctx.fillRect(0, y, 512, 4);
    }
    for (let i = 0; i < 4200; i++) {
      const x = (i * 73) % 512;
      const y = (i * 151) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(240,218,170,0.22)' : 'rgba(130,96,48,0.18)';
      ctx.fillRect(x, y, 3, 2);
    }
  } else {
    const base = theater === 'italy' ? '#687941' : '#5b6c3d';
    const patchA = theater === 'italy' ? '#818f4b' : '#708046';
    const patchB = theater === 'italy' ? '#566434' : '#4d5d33';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Painterly Napoleonic field swatches & plowed furrows
    for (let i = 0; i < 90; i++) {
      const x = (i * 197) % 512;
      const y = (i * 113) % 512;
      const r = 18 + (i % 5) * 14;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, i % 2 === 0 ? patchA : patchB);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Fine grass blades & dirt speckles
    for (let i = 0; i < 5500; i++) {
      const x = (i * 89 + (i % 13) * 7) % 512;
      const y = (i * 179 + (i % 11) * 9) % 512;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(164, 158, 94, 0.25)' : i % 2 === 0 ? 'rgba(62, 74, 38, 0.22)' : 'rgba(110, 126, 62, 0.22)';
      ctx.fillRect(x, y, 2, 4);
    }
  }

  // Grayscale bump micro-relief
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 61) % 256;
    const y = (i * 137) % 256;
    const shade = 95 + (i % 70);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(x, y, 3, 3);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  // Grassy shoulder transition fading into compacted earth
  const bg = ctx.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0.0, '#4f5d32');
  bg.addColorStop(0.14, '#736544');
  bg.addColorStop(0.32, '#8b7752');
  bg.addColorStop(0.5, '#968159');
  bg.addColorStop(0.68, '#8b7752');
  bg.addColorStop(0.86, '#736544');
  bg.addColorStop(1.0, '#4f5d32');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 512);

  // Two dark compacted wagon-wheel ruts running vertically
  for (const rx of [78, 178]) {
    const rut = ctx.createLinearGradient(rx - 22, 0, rx + 22, 0);
    rut.addColorStop(0, 'rgba(72, 54, 34, 0)');
    rut.addColorStop(0.5, 'rgba(66, 48, 30, 0.58)');
    rut.addColorStop(1, 'rgba(72, 54, 34, 0)');
    ctx.fillStyle = rut;
    ctx.fillRect(rx - 22, 0, 44, 512);
  }

  // Dirt clumps, pebbles, and worn tufts along edges
  for (let i = 0; i < 1600; i++) {
    const x = (i * 53 + (i % 7) * 11) % 256;
    const y = (i * 131 + (i % 13) * 5) % 512;
    const nearEdge = x < 38 || x > 218;
    ctx.fillStyle = nearEdge
      ? i % 2 === 0
        ? 'rgba(72, 86, 42, 0.42)'
        : 'rgba(102, 92, 56, 0.35)'
      : i % 3 === 0
        ? 'rgba(176, 156, 118, 0.25)'
        : 'rgba(84, 64, 40, 0.28)';
    ctx.fillRect(x, y, 3, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c927d';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const cw = 256 / cols;
    const offset = r % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const shade = 138 + ((r * 17 + col * 29) % 42);
      ctx.fillStyle = `rgb(${shade + 10}, ${shade + 2}, ${shade - 12})`;
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoofTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b4730';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 24) {
      const tint = (x + y * 3) % 30;
      ctx.fillStyle = `rgb(${135 + tint}, ${66 + Math.floor(tint * 0.5)}, ${46 + Math.floor(tint * 0.3)})`;
      ctx.fillRect(x + 1, y + 1, 22, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFlagTexture(faction: FactionId): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 128);
  if (faction === 'france') {
    ctx.fillStyle = '#1b3d7a';
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = '#f2ede2';
    ctx.fillRect(64, 0, 64, 128);
    ctx.fillStyle = '#c42b2b';
    ctx.fillRect(128, 0, 64, 128);
    // Gold diamond eagle emblem
    ctx.strokeStyle = '#d9b45a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(96, 28);
    ctx.lineTo(118, 64);
    ctx.lineTo(96, 100);
    ctx.lineTo(74, 64);
    ctx.closePath();
    ctx.stroke();
  } else if (faction === 'britain') {
    ctx.fillStyle = '#1a366b';
    ctx.fillRect(0, 0, 192, 128);
    ctx.strokeStyle = '#f2ede2';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(192, 128);
    ctx.moveTo(192, 0); ctx.lineTo(0, 128);
    ctx.stroke();
    ctx.strokeStyle = '#b02424';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(192, 128);
    ctx.moveTo(192, 0); ctx.lineTo(0, 128);
    ctx.stroke();
    ctx.fillStyle = '#f2ede2';
    ctx.fillRect(76, 0, 40, 128);
    ctx.fillRect(0, 44, 192, 40);
    ctx.fillStyle = '#b02424';
    ctx.fillRect(84, 0, 24, 128);
    ctx.fillRect(0, 52, 192, 24);
  } else if (faction === 'austria') {
    ctx.fillStyle = '#ece6d5';
    ctx.fillRect(0, 0, 192, 128);
    ctx.strokeStyle = '#22262b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 182, 118);
    ctx.fillStyle = '#d4aa42';
    ctx.fillRect(16, 16, 160, 96);
    ctx.fillStyle = '#1c1f24';
    ctx.beginPath();
    ctx.arc(96, 64, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4aa42';
    ctx.beginPath();
    ctx.arc(96, 64, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (faction === 'ottoman') {
    ctx.fillStyle = '#992222';
    ctx.fillRect(0, 0, 192, 128);
    ctx.fillStyle = '#f2e8cf';
    ctx.beginPath();
    ctx.arc(88, 64, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#992222';
    ctx.beginPath();
    ctx.arc(98, 64, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0bc66';
    ctx.beginPath();
    ctx.arc(124, 64, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const p = FACTION_PALETTES[faction];
    ctx.fillStyle = p.banner;
    ctx.fillRect(0, 0, 192, 128);
    ctx.fillStyle = p.bannerAccent;
    ctx.fillRect(0, 50, 192, 28);
    ctx.fillRect(82, 0, 28, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmokeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(244, 240, 232, 0.92)');
  grad.addColorStop(0.45, 'rgba(218, 214, 206, 0.62)');
  grad.addColorStop(1, 'rgba(200, 196, 188, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 14, 10, 0.52)');
  grad.addColorStop(0.6, 'rgba(12, 14, 10, 0.2)');
  grad.addColorStop(1, 'rgba(12, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createUniformTexture(coatColor: number, enableTextures: boolean): THREE.CanvasTexture {
  const size = enableTextures ? 256 : 128;
  const [c, ctx] = makeCanvas(size, size);

  // Base coat color
  const r = (coatColor >> 16) & 0xFF;
  const g = (coatColor >> 8) & 0xFF;
  const b = coatColor & 0xFF;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  if (enableTextures) {
    // Fabric weave texture
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const noise = Math.random() * 20 - 10;
        ctx.fillStyle = `rgba(${Math.max(0, r + noise)},${Math.max(0, g + noise)},${Math.max(0, b + noise)},0.3)`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // Subtle vertical weave lines
    for (let x = 0; x < size; x += 4) {
      ctx.strokeStyle = `rgba(0,0,0,0.05)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrousersTexture(trouserColor: number, enableTextures: boolean): THREE.CanvasTexture {
  const size = enableTextures ? 128 : 64;
  const [c, ctx] = makeCanvas(size, size);

  const r = (trouserColor >> 16) & 0xFF;
  const g = (trouserColor >> 8) & 0xFF;
  const b = trouserColor & 0xFF;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  if (enableTextures) {
    // Wool texture noise
    for (let i = 0; i < size * size * 0.1; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const noise = Math.random() * 15 - 7;
      ctx.fillStyle = `rgba(${Math.max(0, r + noise)},${Math.max(0, g + noise)},${Math.max(0, b + noise)},0.4)`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLeatherTexture(enableTextures: boolean): THREE.CanvasTexture {
  const size = enableTextures ? 128 : 64;
  const [c, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#4a3628';
  ctx.fillRect(0, 0, size, size);

  if (enableTextures) {
    // Leather grain texture
    for (let i = 0; i < size * size * 0.15; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const shade = Math.random() * 30;
      ctx.fillStyle = `rgba(${60 + shade},${40 + shade},${30 + shade},0.5)`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle creases
    for (let i = 0; i < 8; i++) {
      const y = Math.random() * size;
      ctx.strokeStyle = 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (Math.random() - 0.5) * 10);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMetalTexture(metalType: 'steel' | 'brass' | 'bronze', enableTextures: boolean): THREE.CanvasTexture {
  const size = enableTextures ? 128 : 64;
  const [c, ctx] = makeCanvas(size, size);

  let baseColor: string;
  if (metalType === 'steel') {
    baseColor = '#b8bcc4';
  } else if (metalType === 'brass') {
    baseColor = '#d4aa4b';
  } else {
    baseColor = '#b08b46';
  }

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (enableTextures) {
    // Brushed metal texture
    for (let i = 0; i < size * size * 0.2; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.1})`;
      ctx.fillRect(x, y, 1, 1);
    }

    // Horizontal brush marks
    for (let y = 0; y < size; y += 2) {
      if (Math.random() > 0.7) {
        ctx.strokeStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodTexture(enableTextures: boolean): THREE.CanvasTexture {
  const size = enableTextures ? 256 : 128;
  const [c, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#5c4228';
  ctx.fillRect(0, 0, size, size);

  if (enableTextures) {
    // Wood grain
    for (let y = 0; y < size; y += 3) {
      const shade = Math.sin(y * 0.1) * 10 + Math.random() * 5;
      ctx.fillStyle = `rgba(${92 + shade},${66 + shade * 0.7},${40 + shade * 0.5},0.6)`;
      ctx.fillRect(0, y, size, 2);
    }

    // Knots and imperfections
    for (let i = 0; i < 3; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, 8);
      grad.addColorStop(0, 'rgba(40,30,20,0.4)');
      grad.addColorStop(1, 'rgba(40,30,20,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkinTexture(enableTextures: boolean): THREE.CanvasTexture {
  const size = enableTextures ? 64 : 32;
  const [c, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#dcb08e';
  ctx.fillRect(0, 0, size, size);

  if (enableTextures) {
    // Subtle skin pores
    for (let i = 0; i < size * size * 0.05; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = `rgba(200,160,130,${Math.random() * 0.3})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCampaignMapTexture(theater: TheaterId, maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  if (theater === 'egypt') {
    ctx.fillStyle = '#c8aa74';
    ctx.fillRect(0, 0, 512, 512);
    // Nile green ribbon
    ctx.strokeStyle = '#5e7d43';
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.moveTo(210, 0);
    ctx.bezierCurveTo(220, 180, 265, 310, 230, 512);
    ctx.stroke();
    ctx.strokeStyle = '#3d708c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(210, 0);
    ctx.bezierCurveTo(220, 180, 265, 310, 230, 512);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#4e6334';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 85; i++) {
      const x = (i * 157) % 512;
      const y = (i * 101) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(104, 118, 60, 0.34)' : 'rgba(50, 64, 30, 0.34)';
      ctx.beginPath();
      ctx.arc(x, y, 24 + (i % 4) * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Subtle parchment chart graticule lines
  ctx.strokeStyle = 'rgba(235, 214, 162, 0.2)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
