import * as THREE from 'three';

export interface LoftStation {
  /** Center point in local space */
  pos: THREE.Vector3;
  /** Half-width along local X */
  rx: number;
  /** Half-height above center (+Y / dorsal) */
  ryUp: number;
  /** Half-height below center (-Y / ventral) */
  ryDown: number;
  /** Optional pitch tilt around X for curved necks/heads */
  tiltX?: number;
}

/**
 * Smoothly lofts anatomical cross-sections along a spine curve into a single seamless,
 * high-poly BufferGeometry with clean normals and UVs.
 */
export function createLoftedBodyGeometry(
  stations: LoftStation[],
  radialSegments = 28,
): THREE.BufferGeometry {
  const rings = stations.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings; i++) {
    const st = stations[i];
    const v = rings > 1 ? i / (rings - 1) : 0;
    const tilt = st.tiltX ?? 0;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    for (let j = 0; j < cols; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cx = Math.sin(theta);
      const cy = Math.cos(theta);
      // Slight dorsal ridge flattening vs rounded ventral curve for organic anatomy
      const ry = cy >= 0 ? st.ryUp : st.ryDown;
      const x = st.pos.x + cx * st.rx;
      const ly = cy * ry;
      const y = st.pos.y + ly * cosT;
      const z = st.pos.z + ly * sinT;
      positions.push(x, y, z);
      uvs.push(u * 2, v * 2);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an anatomical curved cavalry saber or straight pallasch blade geometry
 * with real tapered width, thickness spine, and clipped spear tip.
 */
export function createSaberBladeGeometry(length: number, curved: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const baseW = 0.022;
  const tipW = 0.015;
  shape.moveTo(0, -baseW);
  if (curved) {
    shape.quadraticCurveTo(length * 0.52, -baseW * 1.4, length * 0.92, 0.032);
    shape.lineTo(length, 0.088);
    shape.quadraticCurveTo(length * 0.88, 0.072, length * 0.5, -baseW * 0.15);
  } else {
    shape.lineTo(length * 0.92, -tipW);
    shape.lineTo(length, 0);
    shape.lineTo(length * 0.92, tipW);
  }
  shape.lineTo(0, baseW);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 16,
  });
  // Align blade along +Z with flat side facing +/-X
  geo.translate(0, 0, -0.004);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a flowing bundle of curved hair locks (horse mane, tail, or helmet horsehair plume).
 */
export function createHairStrandGroup(
  curves: Array<{ points: THREE.Vector3[]; radius: number }>,
  mat: THREE.Material,
  tubularSegments = 16,
  radialSegments = 8,
): THREE.Group {
  const group = new THREE.Group();
  for (const c of curves) {
    const curve = new THREE.CatmullRomCurve3(c.points);
    const geo = new THREE.TubeGeometry(curve, tubularSegments, c.radius, radialSegments, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    // Gently taper strands toward the trailing tip!
    const ringCount = tubularSegments + 1;
    const vertsPerRing = radialSegments + 1;
    for (let i = 0; i < ringCount; i++) {
      const t = i / (ringCount - 1);
      const center = curve.getPointAt(t);
      const scale = 1 - t * 0.72;
      for (let j = 0; j < vertsPerRing; j++) {
        const idx = i * vertsPerRing + j;
        pos.setXYZ(
          idx,
          center.x + (pos.getX(idx) - center.x) * scale,
          center.y + (pos.getY(idx) - center.y) * scale,
          center.z + (pos.getZ(idx) - center.z) * scale,
        );
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

/**
 * Subtle brushed metal roughness/color texture so cuirasses, helmets, and brass gleam realistically.
 */
export function createBrushedMetalTexture(baseHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 128, 128);
  let seed = (baseHex ^ 0x45d9f3b) >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let y = 0; y < 128; y++) {
    const d = Math.round((rand() - 0.5) * 20);
    ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, b + d))},0.55)`;
    ctx.fillRect(0, y, 128, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Warm painterly skin texture with subtle cheek warmth and depth for close-up portraits.
 */
export function createSculptedFaceTexture(skinHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(skinHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle forehead/cheek tonal variation
  const g1 = ctx.createRadialGradient(64, 58, 6, 64, 58, 56);
  g1.addColorStop(0, 'rgba(255,212,190,0.18)');
  g1.addColorStop(1, 'rgba(130,82,58,0.16)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sculpted gold/brass shoulder epaulette with crescent cup and tiered bullion fringe strands.
 */
export function createEpaulette(brassMat: THREE.Material, accentMat: THREE.Material, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.145), accentMat);
  strap.castShadow = true;
  g.add(strap);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 10, 18, Math.PI * 1.25), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.rotation.z = side === 1 ? -0.35 : Math.PI - 0.8;
  rim.position.set(side * 0.032, -0.004, 0);
  g.add(rim);

  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 10).scale(1.0, 0.42, 1.15), brassMat);
  cup.position.set(side * 0.032, -0.004, 0);
  g.add(cup);

  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.28;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.007, 0.088, 8), brassMat);
    tassel.position.set(
      side * (0.068 + Math.cos(angle) * 0.018),
      -0.048,
      Math.sin(angle) * 0.048,
    );
    tassel.rotation.z = side * 0.22;
    g.add(tassel);
  }
  return g;
}

/**
 * Sculpted anatomical human head with jaw, nose bridge, cheekbones, recessed sclera+iris eyes,
 * sculpted brows, lips, ears, and hair cap.
 */
export function buildSculptedHead(
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  mustache = false,
): THREE.Group {
  const head = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.11, 20), skinMat);
  neck.position.y = -0.02;
  head.add(neck);

  const headPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.048, 0.008),  // chin
    new THREE.Vector2(0.078, 0.038),  // jaw
    new THREE.Vector2(0.095, 0.085),  // cheeks
    new THREE.Vector2(0.102, 0.135),  // brow
    new THREE.Vector2(0.095, 0.185),  // forehead
    new THREE.Vector2(0.058, 0.214),  // crown
    new THREE.Vector2(0.001, 0.222),
  ];
  const craniumGeo = new THREE.LatheGeometry(headPts, 28);
  craniumGeo.scale(0.95, 1.0, 1.08);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.y = 0.0;
  cranium.castShadow = true;
  head.add(cranium);

  // Subtle sculpted cheekbones & brow ridge
  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.082, 6, 12), skinMat);
  brow.rotation.z = Math.PI / 2;
  brow.position.set(0, 0.132, 0.098);
  head.add(brow);

  // Nose bridge & tip
  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.036, 8, 10), skinMat);
  bridge.rotation.x = 0.28;
  bridge.position.set(0, 0.098, 0.106);
  head.add(bridge);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), skinMat);
  tip.position.set(0, 0.08, 0.116);
  head.add(tip);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8).scale(0.45, 1.25, 0.8), skinMat);
    ear.position.set(s * 0.094, 0.1, -0.005);
    head.add(ear);
  }

  // Sclera + iris + pupil eyes + sculpted eyebrows
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.1 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xb97b6c, roughness: 0.65 });

  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10).scale(1.18, 0.72, 0.6), scleraMat);
    sclera.position.set(s * 0.034, 0.112, 0.094);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8).scale(1, 1, 0.5), irisMat);
    iris.position.set(s * 0.034, 0.112, 0.101);
    head.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), pupilMat);
    pupil.position.set(s * 0.034, 0.112, 0.104);
    head.add(pupil);

    const eyebrow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.026, 4, 8), hairMat);
    eyebrow.rotation.z = Math.PI / 2 + s * -0.14;
    eyebrow.position.set(s * 0.034, 0.132, 0.102);
    head.add(eyebrow);

    // Sideburns curving neatly down cheeks
    const burn = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.068, 0.028), hairMat);
    burn.position.set(s * 0.088, 0.1, 0.026);
    head.add(burn);
  }

  // Lips
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.028, 6, 10), lipMat);
  lips.rotation.z = Math.PI / 2;
  lips.position.set(0, 0.052, 0.096);
  head.add(lips);

  if (mustache) {
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.026, 6, 10), hairMat);
      m.rotation.z = Math.PI / 2 + s * 0.25;
      m.position.set(s * 0.022, 0.064, 0.104);
      head.add(m);
    }
  }

  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.104, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat,
  );
  hairBack.scale.set(0.96, 1.0, 1.06);
  hairBack.position.set(0, 0.125, -0.012);
  head.add(hairBack);

  return head;
}
