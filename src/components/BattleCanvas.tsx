import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
import {
  getFormationDimensions,
  getSoldierLocalSlots,
  isActiveUnit,
  issueAttackOrder,
  issueMoveOrder,
  stepBattle,
} from '../game/battleSim';
import {
  buildCannonGroup,
  buildFarmhouseGroup,
  buildFlagStandard,
  buildSplitRailFence,
} from '../game/models';
import { getTerrainHeight, TERRAIN_SIZE, THEATER_CONFIGS } from '../game/terrain';
import {
  createContactShadowTexture,
  createGroundTexture,
  createLeatherTexture,
  createMetalTexture,
  createRoadTexture,
  createRoofTexture,
  createSkinTexture,
  createSmokeTexture,
  createStoneTexture,
  createTrousersTexture,
  createUniformTexture,
  createWoodTexture,
} from '../game/textures';
import {
  BattleState,
  BattleUnit,
  FACTION_PALETTES,
  FactionId,
  QUALITY_PRESETS,
  QualityLevel,
  SimEvent,
  TheaterId,
  UNIT_STATS,
} from '../game/types';

interface BattleCanvasProps {
  battleRef: React.MutableRefObject<BattleState>;
  isTitleTour: boolean;
  theater: TheaterId;
  orderMode: 'smart' | 'move' | 'attack';
  cameraPresetReq: { id: number; kind: 'overview' | 'closeup' | 'reset' } | null;
  onHudSync: (snapshot: BattleHudSync) => void;
  onUnitSelect: (unitId: string | null) => void;
  onPhaseChange: () => void;
  quality?: QualityLevel;
}

export interface BattleHudSync {
  phase: BattleState['phase'];
  turn: number;
  executionProgress: number;
  playerStrength: number;
  enemyStrength: number;
  playerInitial: number;
  enemyInitial: number;
  elapsedTime: number;
  selectedUnitId: string | null;
  units: Array<{
    id: string;
    name: string;
    side: 'player' | 'enemy';
    type: BattleUnit['type'];
    formation: BattleUnit['formation'];
    strength: number;
    maxStrength: number;
    morale: number;
    ammo: number;
    status: BattleUnit['status'];
    holdFire: boolean;
    rallyCooldown: number;
    x: number;
    z: number;
    facing: number;
  }>;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  maxSize: number;
  sprite: THREE.Sprite;
}

interface ProjectileBall {
  active: boolean;
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  ty: number;
  tz: number;
  age: number;
  duration: number;
  arcHeight: number;
  mesh: THREE.Mesh;
}

interface TracerBeam {
  active: boolean;
  age: number;
  duration: number;
  line: THREE.Line;
}

interface FlashLight {
  active: boolean;
  age: number;
  duration: number;
  mesh: THREE.Mesh;
}

const MAX_INF = 260;
const MAX_CAV = 48;
const MAX_SMOKE = 90;
const MAX_BALLS = 20;
const MAX_TRACERS = 28;
const MAX_FLASHES = 24;

// Reusable scratch math objects (zero GC in loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _projVec = new THREE.Vector3();
const _rayOrigin = new THREE.Vector2();

function buildHudSync(s: BattleState): BattleHudSync {
  let playerStrength = 0;
  let enemyStrength = 0;
  const units = s.units.map((u) => {
    const str = Math.round(Math.max(0, u.strength));
    if (u.side === 'player') playerStrength += str;
    else enemyStrength += str;
    return {
      id: u.id,
      name: u.name,
      side: u.side,
      type: u.type,
      formation: u.formation,
      strength: str,
      maxStrength: u.maxStrength,
      morale: Math.round(u.morale),
      ammo: u.ammo,
      status: u.status,
      holdFire: u.order.holdFire,
      rallyCooldown: u.rallyCooldown,
      x: u.x,
      z: u.z,
      facing: u.facing,
    };
  });
  return {
    phase: s.phase,
    turn: s.turn,
    executionProgress: s.turnDuration > 0 ? Math.min(1, s.executionTimer / s.turnDuration) : 0,
    playerStrength,
    enemyStrength,
    playerInitial: s.playerInitial,
    enemyInitial: s.enemyInitial,
    elapsedTime: s.elapsedTime,
    selectedUnitId: s.selectedUnitId,
    units,
  };
}

export function BattleCanvas({
  battleRef,
  isTitleTour,
  theater,
  orderMode,
  cameraPresetReq,
  onHudSync,
  onUnitSelect,
  onPhaseChange,
  quality = 'medium',
}: BattleCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bannerLayerRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    isTitleTour,
    orderMode,
    onHudSync,
    onUnitSelect,
    onPhaseChange,
    quality,
  });
  propsRef.current = { isTitleTour, orderMode, onHudSync, onUnitSelect, onPhaseChange, quality };

  const cameraPresetRef = useRef<{ id: number; kind: 'overview' | 'closeup' | 'reset' } | null>(null);
  useEffect(() => {
    if (cameraPresetReq) {
      cameraPresetRef.current = cameraPresetReq;
    }
  }, [cameraPresetReq]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const cfg = THEATER_CONFIGS[theater];

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('data-testid', 'battle-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Scene, sky, atmospheric fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cfg.skyColor);
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    // Zero-dependency PMREM Studio environment so brass cannons, steel bayonets, and cuirasses gleam
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.5,
      480,
    );

    // Quality preset configuration
    const q = QUALITY_PRESETS[quality];

    // Balanced warm/cool lighting rig (1 shadow caster)
    const hemiLight = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
    sunLight.position.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = q.shadowMapSize;
    sunLight.shadow.mapSize.height = q.shadowMapSize;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 210;
    sunLight.shadow.camera.left = -150;
    sunLight.shadow.camera.right = 150;
    sunLight.shadow.camera.top = 150;
    sunLight.shadow.camera.bottom = -150;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xc2d8f0, 0.55);
    rimLight.position.set(-55, 34, -55);
    scene.add(rimLight);

    // Shared procedural textures
    const groundTex = createGroundTexture(theater, maxAniso);
    const stoneTex = createStoneTexture(maxAniso);
    const roofTex = createRoofTexture(maxAniso);
    const smokeTex = createSmokeTexture();
    const shadowTex = createContactShadowTexture();

    // Sculpted rolling terrain mesh
    const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 92, 92);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    const tColors = new Float32Array(tPos.count * 3);
    const cLow = new THREE.Color(cfg.groundBase);
    const cMid = new THREE.Color(cfg.groundAlt);
    const cHigh = new THREE.Color(cfg.groundHigh);

    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i);
      const vz = tPos.getZ(i);
      const h = getTerrainHeight(theater, vx, vz);
      tPos.setY(i, h);
      const t = Math.max(0, Math.min(1, (h + 1.5) / 5.5));
      if (t < 0.5) {
        _color.copy(cLow).lerp(cMid, t * 2);
      } else {
        _color.copy(cMid).lerp(cHigh, (t - 0.5) * 2);
      }
      // Subtle darkening near forest cover zones
      const patch = Math.sin(vx * 0.09) * Math.cos(vz * 0.085) * 0.06;
      _color.offsetHSL(0, 0, patch);
      tColors[i * 3] = _color.r;
      tColors[i * 3 + 1] = _color.g;
      tColors[i * 3 + 2] = _color.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: 0.16,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Optional water plane (Italy river / Egypt oasis)
    if (cfg.waterLevel !== null) {
      const waterMat = new THREE.MeshStandardMaterial({
        color: theater === 'egypt' ? 0x3b7a8c : 0x456e85,
        roughness: 0.18,
        metalness: 0.25,
        transparent: true,
        opacity: 0.88,
      });
      const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE), waterMat);
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.position.y = cfg.waterLevel;
      scene.add(waterMesh);
    }

    // Winding earthy wagon-rut road north-south through central battlefield
    if (cfg.hasRoad) {
      const roadTex = createRoadTexture(maxAniso);
      const roadSegs = 32;
      const roadMat = new THREE.MeshStandardMaterial({
        map: roadTex,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const roadGeo = new THREE.PlaneGeometry(6.4, TERRAIN_SIZE * 0.56, 2, roadSegs);
      roadGeo.rotateX(-Math.PI / 2);
      const rPos = roadGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const z = rPos.getZ(i);
        const curveX = Math.sin(z * 0.032) * 5.2;
        const x = rPos.getX(i) + curveX;
        rPos.setX(i, x);
        rPos.setY(i, getTerrainHeight(theater, x, z) + 0.09);
      }
      roadGeo.computeVertexNormals();
      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
    }

    // Wooden bridge on Italy map
    if (theater === 'italy') {
      const bridgeY = Math.max(getTerrainHeight(theater, 0, 0), -0.2);
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 0.35, 11.5),
        new THREE.MeshStandardMaterial({ color: 0x6b4f32, roughness: 0.88 }),
      );
      deck.position.set(0, bridgeY + 0.2, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);
      [-2.9, 2.9].forEach((bx) => {
        const rail = buildSplitRailFence(11);
        rail.rotation.y = Math.PI / 2;
        rail.position.set(bx, bridgeY + 0.3, 0);
        scene.add(rail);
      });
    }

    // Central Landmark Farmhouse or Egyptian Ruins
    const centralZone = cfg.coverZones.find((z) => z.kind === 'farmhouse' || z.kind === 'ruins');
    if (centralZone) {
      const landmark = buildFarmhouseGroup(theater, stoneTex, roofTex);
      landmark.position.set(
        centralZone.x,
        getTerrainHeight(theater, centralZone.x, centralZone.z),
        centralZone.z,
      );
      landmark.rotation.y = theater === 'egypt' ? 0.25 : 0.14;
      scene.add(landmark);
    }

    // Split-rail tactical fences along ridges
    const fencePlacements: Array<[number, number, number, number]> = [
      [-18, -14, 16, 0.12],
      [18, -12, 14, -0.15],
      [-22, 18, 13, 0.08],
      [20, 17, 15, -0.1],
    ];
    for (const [fx, fz, flen, frot] of fencePlacements) {
      const fence = buildSplitRailFence(flen);
      fence.position.set(fx, getTerrainHeight(theater, fx, fz), fz);
      fence.rotation.y = frot;
      scene.add(fence);
    }

    // Forest groves + natural perimeter tree clusters (InstancedMesh)
    const treeTransforms: Array<{ x: number; y: number; z: number; s: number; rot: number; tint: number }> = [];
    for (const zone of cfg.coverZones) {
      if (zone.kind !== 'forest') continue;
      const count = theater === 'egypt' ? 9 : 14;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
        const rad = 1.5 + ((i * 7) % 10) * 0.88;
        const tx = zone.x + Math.cos(ang) * rad;
        const tz = zone.z + Math.sin(ang) * rad;
        treeTransforms.push({
          x: tx,
          y: getTerrainHeight(theater, tx, tz),
          z: tz,
          s: 0.86 + ((i * 19) % 30) / 100,
          rot: i * 1.1,
          tint: (i % 5) * 0.04,
        });
      }
    }
    // Perimeter ring trees for natural horizon enclosure
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const rad = 74 + (i % 4) * 10;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      treeTransforms.push({
        x: tx,
        y: getTerrainHeight(theater, tx, tz),
        z: tz,
        s: 1.05 + (i % 3) * 0.2,
        rot: i * 0.7,
        tint: (i % 4) * 0.05,
      });
    }

    const trunkGeo = theater === 'egypt'
      ? new THREE.CylinderGeometry(0.18, 0.28, 4.6, 7)
      : new THREE.CylinderGeometry(0.24, 0.36, 3.2, 7);
    trunkGeo.translate(0, theater === 'egypt' ? 2.3 : 1.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4631, roughness: 0.92, metalness: 0.0 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTransforms.length);
    trunkInst.castShadow = !isSoftwareGl;

    const crownGeo = theater === 'egypt'
      ? new THREE.ConeGeometry(2.1, 1.35, 7)
      : theater === 'italy'
        ? new THREE.ConeGeometry(1.15, 5.2, 8)
        : new THREE.DodecahedronGeometry(2.15, 1);
    crownGeo.translate(0, theater === 'egypt' ? 4.8 : theater === 'italy' ? 4.4 : 3.9, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
    });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeTransforms.length);
    crownInst.castShadow = !isSoftwareGl;
    crownInst.receiveShadow = true;

    const leafPalette =
      theater === 'egypt'
        ? [0x587236, 0x4c662d, 0x627c3d, 0x465d28]
        : theater === 'italy'
          ? [0x355024, 0x2f4820, 0x3f5b2b, 0x486230]
          : [0x3c5429, 0x334922, 0x466030, 0x4d6435];
    treeTransforms.forEach((tr, i) => {
      _dummy.position.set(tr.x, tr.y, tr.z);
      _dummy.rotation.set(0, tr.rot, 0);
      _dummy.scale.setScalar(tr.s);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(i, _dummy.matrix);
      crownInst.setMatrixAt(i, _dummy.matrix);
      _color.setHex(leafPalette[i % leafPalette.length]);
      crownInst.setColorAt(i, _color);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    scene.add(trunkInst, crownInst);

    // Distant Egyptian pyramids on the horizon for iconic atmosphere!
    if (theater === 'egypt') {
      const pyrMat = new THREE.MeshStandardMaterial({ color: 0xcba972, roughness: 0.92, metalness: 0.02 });
      const pyrs: Array<[number, number, number, number]> = [
        [-78, -92, 26, 22],
        [-36, -104, 19, 16],
        [4, -110, 12, 10],
      ];
      for (const [px, pz, rad, h] of pyrs) {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 4), pyrMat);
        pyr.position.set(px, getTerrainHeight(theater, px, pz) + h * 0.48, pz);
        pyr.rotation.y = Math.PI / 4;
        scene.add(pyr);
      }
    }

    // --- QUALITY-BASED GEOMETRY DETAIL ---
    const infSeg = q.infantrySegments;
    const sphSeg = q.sphereSegments;
    const cylSeg = q.cylinderSegments;
    const enableTex = q.enableTextures;

    // --- INSTANCED NAPOLEONIC SOLDIER PARTS (Quality-enhanced!) ---
    // Use capsule geometry for legs (more realistic limb shape)
    const legGeo = new THREE.CapsuleGeometry(0.12, 0.5, infSeg, cylSeg);
    // Torso with tapered shape (wider shoulders, narrower waist)
    const torsoGeo = new THREE.CapsuleGeometry(0.22, 0.35, infSeg, cylSeg);
    // Cross-belt strap
    const beltGeo = new THREE.BoxGeometry(0.11, 0.56, 0.31);
    // Head with better detail
    const headGeo = new THREE.SphereGeometry(0.15, sphSeg, sphSeg);
    // Shako with proper cylinder detail
    const shakoGeo = new THREE.CylinderGeometry(0.16, 0.15, 0.38, cylSeg);
    const plumeGeo = new THREE.CylinderGeometry(0.04, 0.032, 0.24, cylSeg);
    // Musket with octagonal barrel for medium+ quality
    const musketGeo = infSeg >= 8
      ? new THREE.CylinderGeometry(0.028, 0.032, 1.4, 8)
      : new THREE.BoxGeometry(0.055, 1.38, 0.055);
    const bayonetGeo = new THREE.ConeGeometry(0.028, 0.4, Math.max(4, infSeg));

    const makeInst = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number, castShadow = true) => {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = !isSoftwareGl && castShadow;
      mesh.receiveShadow = false;
      scene.add(mesh);
      return mesh;
    };

    // Create procedural textures for epic quality
    const uniformTexMap = new Map<number, THREE.CanvasTexture>();
    const trouserTexMap = new Map<number, THREE.CanvasTexture>();
    const getUniformTex = (coatColor: number) => {
      if (!enableTex) return null;
      if (!uniformTexMap.has(coatColor)) {
        uniformTexMap.set(coatColor, createUniformTexture(coatColor, enableTex));
      }
      return uniformTexMap.get(coatColor)!;
    };
    const getTrouserTex = (trouserColor: number) => {
      if (!enableTex) return null;
      if (!trouserTexMap.has(trouserColor)) {
        trouserTexMap.set(trouserColor, createTrousersTexture(trouserColor, enableTex));
      }
      return trouserTexMap.get(trouserColor)!;
    };

    // Shared materials with procedural textures for epic
    const skinTex = enableTex ? createSkinTexture(enableTex) : null;
    const leatherTex = enableTex ? createLeatherTexture(enableTex) : null;
    const steelTex = enableTex ? createMetalTexture('steel', enableTex) : null;
    const brassTex = enableTex ? createMetalTexture('brass', enableTex) : null;
    const woodTex = enableTex ? createWoodTexture(enableTex) : null;

    // Infantry materials - use white base color for per-instance coloring
    const infLegsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      map: enableTex ? null : undefined, // Will use instance colors
    });
    const infTorsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
    });
    const infBeltMat = new THREE.MeshStandardMaterial({ color: 0xeee9dd, roughness: 0.82 });
    const infHeadMat = new THREE.MeshStandardMaterial({
      color: enableTex ? 0xf5d5b5 : 0xdcb08e,
      roughness: 0.75,
      map: skinTex,
    });
    const infShakoMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.68, metalness: 0.1 });
    const infPlumeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const infMusketMat = new THREE.MeshStandardMaterial({
      color: 0x5c3f24,
      roughness: 0.72,
      map: woodTex,
    });
    const infBayonetMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6de,
      roughness: 0.2,
      metalness: 0.92,
      map: steelTex,
    });

    const infLegs = makeInst(legGeo, infLegsMat, MAX_INF);
    const infTorso = makeInst(torsoGeo, infTorsoMat, MAX_INF);
    const infBelt = makeInst(beltGeo, infBeltMat, MAX_INF, false);
    const infHead = makeInst(headGeo, infHeadMat, MAX_INF, false);
    const infShako = makeInst(shakoGeo, infShakoMat, MAX_INF);
    const infPlume = makeInst(plumeGeo, infPlumeMat, MAX_INF, false);
    const infMusket = makeInst(musketGeo, infMusketMat, MAX_INF, false);
    const infBayonet = makeInst(bayonetGeo, infBayonetMat, MAX_INF, false);

    // --- INSTANCED CAVALRY & GENERAL PARTS (Enhanced!) ---
    // Horse body with capsule shape for better anatomy
    const horseBodyGeo = new THREE.CapsuleGeometry(0.32, 1.2, infSeg, cylSeg);
    const horseNeckGeo = new THREE.CapsuleGeometry(0.18, 0.5, infSeg, cylSeg);
    const horseHeadGeo = new THREE.CapsuleGeometry(0.15, 0.35, infSeg, cylSeg);
    const horseLegsGeo = new THREE.CapsuleGeometry(0.1, 0.6, infSeg, cylSeg);
    // Rider with better proportions
    const riderTorsoGeo = new THREE.CapsuleGeometry(0.24, 0.4, infSeg, cylSeg);
    const cuirassGeo = new THREE.BoxGeometry(0.48, 0.44, 0.38);
    const helmetGeo = new THREE.SphereGeometry(0.19, sphSeg, sphSeg);
    const saberGeo = new THREE.BoxGeometry(0.05, 0.98, 0.08);

    const cavBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    const cavNeckMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    const cavHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    const cavLegsMat = new THREE.MeshStandardMaterial({ color: 0x2b221a, roughness: 0.82 });
    const cavTorsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const cavCuirassMat = new THREE.MeshStandardMaterial({
      color: 0xc9d0d9,
      roughness: 0.22,
      metalness: 0.94,
      map: steelTex,
    });
    const cavHelmetMat = new THREE.MeshStandardMaterial({
      color: 0xd4aa4b,
      roughness: 0.24,
      metalness: 0.9,
      map: brassTex,
    });
    const cavSaberMat = new THREE.MeshStandardMaterial({
      color: 0xd9e0e6,
      roughness: 0.18,
      metalness: 0.95,
      map: steelTex,
    });

    const cavBody = makeInst(horseBodyGeo, cavBodyMat, MAX_CAV);
    const cavNeck = makeInst(horseNeckGeo, cavNeckMat, MAX_CAV, false);
    const cavHead = makeInst(horseHeadGeo, cavHeadMat, MAX_CAV, false);
    const cavLegs = makeInst(horseLegsGeo, cavLegsMat, MAX_CAV, false);
    const cavTorso = makeInst(riderTorsoGeo, cavTorsoMat, MAX_CAV);
    const cavCuirass = makeInst(cuirassGeo, cavCuirassMat, MAX_CAV, false);
    const cavHelmet = makeInst(helmetGeo, cavHelmetMat, MAX_CAV, false);
    const cavSaber = makeInst(saberGeo, cavSaberMat, MAX_CAV, false);

    // --- OFFICER / GENERAL PER INFANTRY UNIT (Enhanced!) ---
    const MAX_OFFICERS = 20;
    const offLegsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const offTorsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });
    const offBeltMat = new THREE.MeshStandardMaterial({
      color: 0xd9b45a,
      roughness: 0.45,
      metalness: 0.45,
      map: brassTex,
    });
    const offHeadMat = new THREE.MeshStandardMaterial({
      color: enableTex ? 0xf5d5b5 : 0xdcb08e,
      roughness: 0.72,
      map: skinTex,
    });
    // Bicorne hat with better shape
    const bicorneGeo = new THREE.BoxGeometry(0.4, 0.17, 0.3);
    const offHatMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.58 });
    // Gold cockade with higher detail
    const cockadeGeo = new THREE.SphereGeometry(0.048, sphSeg, sphSeg);
    const offCockadeMat = new THREE.MeshStandardMaterial({
      color: 0xf0d060,
      roughness: 0.38,
      metalness: 0.65,
      map: brassTex,
    });
    // Officer sword with better proportions
    const swordGeo = new THREE.BoxGeometry(0.042, 0.85, 0.062);
    const offSwordMat = new THREE.MeshStandardMaterial({
      color: 0xe0e6ee,
      roughness: 0.12,
      metalness: 0.96,
      map: steelTex,
    });
    // Sword guard with gold detail
    const guardGeo = new THREE.BoxGeometry(0.125, 0.032, 0.062);
    const offSwordGuardMat = new THREE.MeshStandardMaterial({
      color: 0xd4aa4b,
      roughness: 0.28,
      metalness: 0.82,
      map: brassTex,
    });
    // Epaulettes with better shape
    const epauletteGeo = new THREE.BoxGeometry(0.54, 0.065, 0.15);
    const offEpaulettesMat = new THREE.MeshStandardMaterial({
      color: 0xe8c44a,
      roughness: 0.42,
      metalness: 0.58,
      map: brassTex,
    });

    const offLegs = makeInst(legGeo, offLegsMat, MAX_OFFICERS);
    const offTorso = makeInst(torsoGeo, offTorsoMat, MAX_OFFICERS);
    const offBelt = makeInst(beltGeo, offBeltMat, MAX_OFFICERS, false);
    const offHead = makeInst(headGeo, offHeadMat, MAX_OFFICERS, false);
    const offHat = makeInst(bicorneGeo, offHatMat, MAX_OFFICERS);
    const offCockade = makeInst(cockadeGeo, offCockadeMat, MAX_OFFICERS, false);
    const offSword = makeInst(swordGeo, offSwordMat, MAX_OFFICERS, false);
    const offSwordGuard = makeInst(guardGeo, offSwordGuardMat, MAX_OFFICERS, false);
    const offEpaulettes = makeInst(epauletteGeo, offEpaulettesMat, MAX_OFFICERS, false);

    // Per-unit visual props (flags, cannons, footprint boxes, order arrows, contact shadows)
    interface UnitVisual {
      flagGroup: THREE.Group;
      flagCloth: THREE.Mesh;
      cannons: THREE.Group[];
      footprint: THREE.LineLoop;
      frontBar: THREE.Line;
      orderLine: THREE.Line;
      ghostBox: THREE.LineLoop;
      contactShadow: THREE.Mesh;
      auraRing?: THREE.Mesh;
      bannerEl: HTMLDivElement;
    }

    const unitVisuals = new Map<string, UnitVisual>();
    const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    const createBannerElement = (u: BattleUnit): HTMLDivElement => {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.left = '0';
      el.style.top = '0';
      el.style.pointerEvents = 'auto';
      el.style.cursor = 'pointer';
      el.style.transform = 'translate(-50%, -100%)';
      el.style.willChange = 'transform';
      el.style.display = 'flex';
      el.style.flexDirection = 'column';
      el.style.alignItems = 'center';
      el.style.gap = '2px';
      el.dataset.unitId = u.id;

      const palette = FACTION_PALETTES[u.faction];
      const badge = document.createElement('div');
      badge.className = 'lob-badge';
      badge.style.display = 'flex';
      badge.style.alignItems = 'center';
      badge.style.gap = '4px';
      badge.style.padding = '2px 6px';
      badge.style.borderRadius = '3px';
      badge.style.backgroundColor = palette.banner;
      badge.style.color = palette.id === 'austria' ? '#1c1f24' : '#f7f3ea';
      badge.style.border = `1.5px solid ${u.side === 'player' ? '#d9b45a' : 'rgba(20,20,20,0.65)'}`;
      badge.style.fontSize = '10px';
      badge.style.fontWeight = '700';
      badge.style.lineHeight = '1';
      badge.style.boxShadow = '0 2px 6px rgba(0,0,0,0.38)';
      badge.style.whiteSpace = 'nowrap';

      const glyph = document.createElement('span');
      glyph.className = 'lob-glyph';
      glyph.textContent = u.type === 'artillery' ? 'ART' : u.type === 'cavalry' ? 'CAV' : u.type === 'general' ? 'GEN' : u.type === 'guard' ? 'GRD' : u.type === 'skirmisher' ? 'SKM' : 'INF';

      const countSpan = document.createElement('span');
      countSpan.className = 'lob-count';
      countSpan.style.fontVariantNumeric = 'tabular-nums';
      countSpan.textContent = String(u.strength);

      badge.appendChild(glyph);
      badge.appendChild(countSpan);

      const barWrap = document.createElement('div');
      barWrap.style.width = '40px';
      barWrap.style.height = '4px';
      barWrap.style.backgroundColor = 'rgba(15,17,20,0.85)';
      barWrap.style.borderRadius = '2px';
      barWrap.style.overflow = 'hidden';

      const moraleFill = document.createElement('div');
      moraleFill.className = 'lob-morale';
      moraleFill.style.height = '100%';
      moraleFill.style.width = '100%';
      moraleFill.style.backgroundColor = '#55b86a';
      barWrap.appendChild(moraleFill);

      el.appendChild(badge);
      el.appendChild(barWrap);

      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        soundEngine.unlock();
        const st = battleRef.current;
        if (u.side === 'player') {
          st.selectedUnitId = u.id;
          soundEngine.playClick();
          propsRef.current.onUnitSelect(u.id);
        } else if (st.selectedUnitId) {
          const sel = st.units.find((x) => x.id === st.selectedUnitId);
          if (sel && sel.side === 'player' && isActiveUnit(sel)) {
            const charge = propsRef.current.orderMode === 'attack' && (sel.type === 'cavalry' || sel.type === 'general');
            issueAttackOrder(st, sel.id, u.id, charge);
            if (charge) soundEngine.playBugleCharge();
            else soundEngine.playClick();
            propsRef.current.onHudSync(buildHudSync(st));
          }
        }
      });

      bannerLayerRef.current?.appendChild(el);
      return el;
    };

    const ensureUnitVisual = (u: BattleUnit): UnitVisual => {
      const existing = unitVisuals.get(u.id);
      if (existing) return existing;

      const { group: flagGroup, cloth: flagCloth } = buildFlagStandard(u.faction);
      scene.add(flagGroup);

      const cannons: THREE.Group[] = [];
      if (u.type === 'artillery') {
        for (let i = 0; i < 3; i++) {
          const cg = buildCannonGroup(u.faction);
          scene.add(cg);
          cannons.push(cg);
        }
      }

      const rectGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.5, 0, -0.5),
        new THREE.Vector3(0.5, 0, -0.5),
        new THREE.Vector3(0.5, 0, 0.5),
        new THREE.Vector3(-0.5, 0, 0.5),
      ]);
      const baseColor = u.side === 'player' ? 0xd9b45a : 0xd45b52;
      const footprint = new THREE.LineLoop(
        rectGeo,
        new THREE.LineBasicMaterial({ color: baseColor, transparent: true, opacity: 0.72 }),
      );
      scene.add(footprint);

      const frontGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.5, 0.05, 0.5),
        new THREE.Vector3(0.5, 0.05, 0.5),
      ]);
      const frontBar = new THREE.Line(
        frontGeo,
        new THREE.LineBasicMaterial({ color: u.side === 'player' ? 0xffe49e : 0xff8a7d, transparent: true, opacity: 0.95 }),
      );
      scene.add(frontBar);

      const orderGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 0),
      ]);
      const orderLine = new THREE.Line(
        orderGeo,
        new THREE.LineDashedMaterial({ color: 0xf4d478, dashSize: 1.1, gapSize: 0.7, transparent: true, opacity: 0.9 }),
      );
      orderLine.visible = false;
      scene.add(orderLine);

      const ghostBox = new THREE.LineLoop(
        rectGeo.clone(),
        new THREE.LineBasicMaterial({ color: 0xf4d478, transparent: true, opacity: 0.5 }),
      );
      ghostBox.visible = false;
      scene.add(ghostBox);

      const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      scene.add(contactShadow);

      let auraRing: THREE.Mesh | undefined;
      if (u.type === 'general') {
        const ringGeo = new THREE.RingGeometry(27.2, 28, 48);
        ringGeo.rotateX(-Math.PI / 2);
        auraRing = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            color: u.side === 'player' ? 0xe0bd64 : 0xd46a60,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        scene.add(auraRing);
      }

      const bannerEl = createBannerElement(u);

      const vis: UnitVisual = {
        flagGroup,
        flagCloth,
        cannons,
        footprint,
        frontBar,
        orderLine,
        ghostBox,
        contactShadow,
        auraRing,
        bannerEl,
      };
      unitVisuals.set(u.id, vis);
      return vis;
    };

    // Build initial visuals for all battle units
    for (const u of battleRef.current.units) {
      ensureUnitVisual(u);
    }

    // --- ZERO-GC POOLED VFX ---
    const smokePool: SmokeParticle[] = [];
    const smokeMatBase = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.7 });
    for (let i = 0; i < MAX_SMOKE; i++) {
      const sp = new THREE.Sprite(smokeMatBase.clone());
      sp.visible = false;
      scene.add(sp);
      smokePool.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, maxSize: 3, sprite: sp });
    }
    let smokeCursor = 0;
    const spawnSmoke = (x: number, y: number, z: number, count: number, heavy: boolean) => {
      for (let i = 0; i < count; i++) {
        const p = smokePool[smokeCursor];
        smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
        p.active = true;
        p.age = 0;
        p.life = heavy ? 2.8 + Math.random() * 1.4 : 1.7 + Math.random() * 1.0;
        p.x = x + (Math.random() - 0.5) * (heavy ? 2.2 : 5.5);
        p.y = y + (Math.random() - 0.2) * 0.6;
        p.z = z + (Math.random() - 0.5) * (heavy ? 2.2 : 2.5);
        p.vx = 0.8 + (Math.random() - 0.3) * 0.9;
        p.vy = heavy ? 1.1 + Math.random() * 0.7 : 0.65 + Math.random() * 0.4;
        p.vz = (Math.random() - 0.5) * 0.8;
        p.size = heavy ? 1.4 : 0.95;
        p.maxSize = heavy ? 7.2 : 4.2;
        p.sprite.visible = true;
        p.sprite.position.set(p.x, p.y, p.z);
        p.sprite.scale.setScalar(p.size);
      }
    };

    const ballPool: ProjectileBall[] = [];
    const ballGeo = new THREE.SphereGeometry(0.24, 6, 6);
    const ballMat = new THREE.MeshBasicMaterial({ color: 0x241d17 });
    for (let i = 0; i < MAX_BALLS; i++) {
      const m = new THREE.Mesh(ballGeo, ballMat);
      m.visible = false;
      scene.add(m);
      ballPool.push({ active: false, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0, age: 0, duration: 0.7, arcHeight: 5, mesh: m });
    }
    let ballCursor = 0;
    const spawnBall = (sx: number, sy: number, sz: number, tx: number, ty: number, tz: number) => {
      const b = ballPool[ballCursor];
      ballCursor = (ballCursor + 1) % MAX_BALLS;
      b.active = true;
      b.sx = sx; b.sy = sy; b.sz = sz;
      b.tx = tx; b.ty = ty; b.tz = tz;
      b.age = 0;
      const d = Math.hypot(tx - sx, tz - sz);
      b.duration = Math.max(0.32, Math.min(0.85, d / 78));
      b.arcHeight = Math.max(1.5, d * 0.08);
      b.mesh.visible = true;
    };

    const tracerPool: TracerBeam[] = [];
    for (let i = 0; i < MAX_TRACERS; i++) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffefc2, transparent: true, opacity: 0.85 }));
      l.visible = false;
      scene.add(l);
      tracerPool.push({ active: false, age: 0, duration: 0.14, line: l });
    }
    let tracerCursor = 0;
    const spawnTracer = (sx: number, sy: number, sz: number, tx: number, ty: number, tz: number) => {
      const t = tracerPool[tracerCursor];
      tracerCursor = (tracerCursor + 1) % MAX_TRACERS;
      t.active = true;
      t.age = 0;
      t.duration = 0.15;
      const pos = t.line.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, sx, sy, sz);
      pos.setXYZ(1, tx + (Math.random() - 0.5) * 2.5, ty, tz + (Math.random() - 0.5) * 1.5);
      pos.needsUpdate = true;
      t.line.visible = true;
    };

    const flashPool: FlashLight[] = [];
    const flashGeo = new THREE.SphereGeometry(0.45, 6, 6);
    const flashMatBase = new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.95 });
    for (let i = 0; i < MAX_FLASHES; i++) {
      const m = new THREE.Mesh(flashGeo, flashMatBase);
      m.visible = false;
      scene.add(m);
      flashPool.push({ active: false, age: 0, duration: 0.09, mesh: m });
    }
    let flashCursor = 0;
    const spawnFlash = (x: number, y: number, z: number, scale: number) => {
      const f = flashPool[flashCursor];
      flashCursor = (flashCursor + 1) % MAX_FLASHES;
      f.active = true;
      f.age = 0;
      f.duration = 0.11;
      f.mesh.position.set(x, y, z);
      f.mesh.scale.setScalar(scale);
      f.mesh.visible = true;
    };

    // --- CAMERA RIG (smooth damping, Lines of Battle overview <-> Total War close-up) ---
    const camState = {
      targetX: 0,
      targetZ: 12,
      desiredTargetX: 0,
      desiredTargetZ: 12,
      yaw: 0,
      desiredYaw: 0,
      distance: 78,
      desiredDistance: 78,
      pitch: 0.78,
      desiredPitch: 0.78,
      shake: 0,
      tourAngle: 0.25,
    };

    // Input state
    const keys = new Set<string>();
    const raycaster = new THREE.Raycaster();
    let isOrbitDragging = false;
    let isOrderDragging = false;
    let dragStartWorld = new THREE.Vector3();
    let lastPtrX = 0;
    let lastPtrY = 0;
    let pointerDownBtn = -1;
    let dragMoved = false;

    const getGroundPoint = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _rayOrigin.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _rayOrigin.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayOrigin, camera);
      const hits = raycaster.intersectObject(terrainMesh, false);
      return hits.length > 0 ? hits[0].point : null;
    };

    const pickUnitNear = (wx: number, wz: number): BattleUnit | null => {
      let best: BattleUnit | null = null;
      let bestD = 7.5;
      for (const u of battleRef.current.units) {
        if (u.status === 'broken' || u.strength <= 0) continue;
        const d = Math.hypot(u.x - wx, u.z - wz);
        if (d < bestD) {
          bestD = d;
          best = u;
        }
      }
      return best;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const onBlur = () => {
      keys.clear();
      isOrbitDragging = false;
      isOrderDragging = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onPointerDown = (e: PointerEvent) => {
      soundEngine.unlock();
      if (propsRef.current.isTitleTour) return;
      pointerDownBtn = e.button;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      dragMoved = false;

      if (e.button === 1) {
        isOrbitDragging = true;
      } else if (e.button === 2) {
        const pt = getGroundPoint(e.clientX, e.clientY);
        if (pt) {
          dragStartWorld.copy(pt);
          isOrderDragging = true;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.isTitleTour) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      if (Math.hypot(dx, dy) > 4) dragMoved = true;

      if (isOrbitDragging || (pointerDownBtn === 0 && dragMoved && e.shiftKey)) {
        camState.desiredYaw -= dx * 0.0065;
        camState.desiredPitch = Math.max(0.28, Math.min(1.22, camState.desiredPitch + dy * 0.005));
      } else if (pointerDownBtn === 0 && dragMoved) {
        // Gentle left-drag camera pan
        const panScale = camState.distance * 0.0014;
        const sinY = Math.sin(camState.yaw);
        const cosY = Math.cos(camState.yaw);
        camState.desiredTargetX -= (dx * cosY - dy * sinY) * panScale;
        camState.desiredTargetZ -= (dx * sinY + dy * cosY) * panScale;
        camState.desiredTargetX = Math.max(-140, Math.min(140, camState.desiredTargetX));
        camState.desiredTargetZ = Math.max(-140, Math.min(140, camState.desiredTargetZ));
      }
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (propsRef.current.isTitleTour) {
        pointerDownBtn = -1;
        return;
      }
      const st = battleRef.current;

      if (pointerDownBtn === 0 && !dragMoved) {
        const pt = getGroundPoint(e.clientX, e.clientY);
        if (pt) {
          const hitUnit = pickUnitNear(pt.x, pt.z);
          if (hitUnit && hitUnit.side === 'player') {
            st.selectedUnitId = hitUnit.id;
            soundEngine.playClick();
            propsRef.current.onUnitSelect(hitUnit.id);
          } else if (hitUnit && hitUnit.side === 'enemy' && st.selectedUnitId) {
            const sel = st.units.find((x) => x.id === st.selectedUnitId);
            if (sel && isActiveUnit(sel)) {
              const charge = propsRef.current.orderMode === 'attack' || sel.type === 'cavalry';
              issueAttackOrder(st, sel.id, hitUnit.id, charge);
              if (charge) soundEngine.playBugleCharge();
              else soundEngine.playClick();
            }
          } else if (st.selectedUnitId && (propsRef.current.orderMode === 'move' || propsRef.current.orderMode === 'smart')) {
            // Left-click empty ground orders selected friendly battalion to march there!
            const sel = st.units.find((x) => x.id === st.selectedUnitId);
            if (sel && isActiveUnit(sel)) {
              issueMoveOrder(st, sel.id, pt.x, pt.z);
              soundEngine.playClick();
            }
          }
          propsRef.current.onHudSync(buildHudSync(st));
        }
      } else if (pointerDownBtn === 2 && isOrderDragging) {
        const pt = getGroundPoint(e.clientX, e.clientY);
        if (pt && st.selectedUnitId) {
          const sel = st.units.find((x) => x.id === st.selectedUnitId);
          if (sel && isActiveUnit(sel)) {
            if (!dragMoved) {
              const hitUnit = pickUnitNear(pt.x, pt.z);
              if (hitUnit && hitUnit.side === 'enemy') {
                const charge = sel.type === 'cavalry' || sel.type === 'general';
                issueAttackOrder(st, sel.id, hitUnit.id, charge);
                if (charge) soundEngine.playBugleCharge();
                else soundEngine.playClick();
              } else {
                issueMoveOrder(st, sel.id, pt.x, pt.z);
                soundEngine.playClick();
              }
            } else {
              // Dragged right-click sets exact formation facing angle!
              const facing = Math.atan2(pt.x - dragStartWorld.x, pt.z - dragStartWorld.z);
              issueMoveOrder(st, sel.id, dragStartWorld.x, dragStartWorld.z, facing);
              soundEngine.playClick();
            }
            propsRef.current.onHudSync(buildHudSync(st));
          }
        }
      }

      isOrbitDragging = false;
      isOrderDragging = false;
      pointerDownBtn = -1;
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.isTitleTour) return;
      e.preventDefault();
      camState.desiredDistance = Math.max(25, Math.min(180, camState.desiredDistance + e.deltaY * 0.06));
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // Ambient title smoke puff timer
    let ambientTimer = 0;
    let lastPhase = battleRef.current.phase;
    let lastHudEmit = 0;
    let frameId = 0;
    let disposed = false;
    const simEvents: SimEvent[] = [];
    let lastTimeMs = performance.now();
    let elapsedTotal = 0;

    // Update all instanced 3D soldiers, cavalry, cannons, flags, banners, and VFX
    const syncSceneFromBattle = (dt: number, elapsed: number) => {
      const st = battleRef.current;
      let infIdx = 0;
      let cavIdx = 0;
      let offIdx = 0;
      const viewW = container.clientWidth || window.innerWidth;
      const viewH = container.clientHeight || window.innerHeight;

      for (const u of st.units) {
        const vis = ensureUnitVisual(u);
        const palette = FACTION_PALETTES[u.faction];
        const alive = u.status !== 'broken' && u.strength > 0;
        const dims = getFormationDimensions(u.type, u.formation, u.strength, u.maxStrength);
        const groundY = getTerrainHeight(theater, u.x, u.z);
        const sinF = Math.sin(u.facing);
        const cosF = Math.cos(u.facing);
        const selected = u.id === st.selectedUnitId && !propsRef.current.isTitleTour;

        vis.flagGroup.visible = alive;
        vis.footprint.visible = alive && !propsRef.current.isTitleTour;
        vis.frontBar.visible = alive && !propsRef.current.isTitleTour;
        vis.contactShadow.visible = alive;
        vis.bannerEl.style.display = alive && !propsRef.current.isTitleTour ? 'flex' : 'none';

        if (vis.auraRing) {
          vis.auraRing.visible = alive && !propsRef.current.isTitleTour && (selected || st.phase === 'planning');
          vis.auraRing.position.set(u.x, groundY + 0.14, u.z);
        }

        if (!alive) {
          vis.orderLine.visible = false;
          vis.ghostBox.visible = false;
          for (const c of vis.cannons) c.visible = false;
          continue;
        }

        // Contact shadow & footprint
        vis.contactShadow.position.set(u.x, groundY + 0.08, u.z);
        vis.contactShadow.rotation.z = -u.facing;
        vis.contactShadow.scale.set(dims.width * 1.12, dims.depth * 1.35, 1);

        vis.footprint.position.set(u.x, groundY + 0.14, u.z);
        vis.footprint.rotation.y = u.facing;
        vis.footprint.scale.set(dims.width + 1.1, 1, dims.depth + 1.1);
        const fpMat = vis.footprint.material as THREE.LineBasicMaterial;
        fpMat.color.setHex(
          selected ? 0xffe07d : u.status === 'routing' ? 0xf2f0eb : u.side === 'player' ? 0xc7a354 : 0xd15249,
        );
        fpMat.opacity = selected ? 0.98 : 0.42;

        vis.frontBar.position.set(u.x, groundY + 0.17, u.z);
        vis.frontBar.rotation.y = u.facing;
        vis.frontBar.scale.set(dims.width + 1.1, 1, dims.depth + 1.1);

        // Order preview dashed arrow & ghost box (Lines of Battle clarity!)
        const distOrder = Math.hypot(u.order.moveX - u.x, u.order.moveZ - u.z);
        const showOrder =
          !propsRef.current.isTitleTour &&
          u.side === 'player' &&
          u.status !== 'routing' &&
          (distOrder > 1.8 || u.order.targetId !== null) &&
          (st.phase === 'planning' || selected);

        if (showOrder) {
          const destX = u.order.targetId
            ? st.units.find((x) => x.id === u.order.targetId)?.x ?? u.order.moveX
            : u.order.moveX;
          const destZ = u.order.targetId
            ? st.units.find((x) => x.id === u.order.targetId)?.z ?? u.order.moveZ
            : u.order.moveZ;
          const destY = getTerrainHeight(theater, destX, destZ) + 0.25;
          const pos = vis.orderLine.geometry.attributes.position as THREE.BufferAttribute;
          pos.setXYZ(0, u.x, groundY + 0.25, u.z);
          pos.setXYZ(1, destX, destY, destZ);
          pos.needsUpdate = true;
          vis.orderLine.computeLineDistances();
          (vis.orderLine.material as THREE.LineDashedMaterial).color.setHex(
            u.order.charge ? 0xf05a46 : u.order.targetId ? 0xf29f46 : 0xf4d478,
          );
          vis.orderLine.visible = true;

          if (!u.order.targetId) {
            vis.ghostBox.visible = true;
            vis.ghostBox.position.set(u.order.moveX, getTerrainHeight(theater, u.order.moveX, u.order.moveZ) + 0.16, u.order.moveZ);
            vis.ghostBox.rotation.y = u.order.facing;
            vis.ghostBox.scale.set(dims.width + 1.1, 1, dims.depth + 1.1);
          } else {
            vis.ghostBox.visible = false;
          }
        } else {
          vis.orderLine.visible = false;
          vis.ghostBox.visible = false;
        }

        // Regimental Flag Standard positioned cleanly at unit center-back
        vis.flagGroup.position.set(u.x - sinF * (u.type === 'artillery' ? 1.8 : 0.2), groundY, u.z - cosF * (u.type === 'artillery' ? 1.8 : 0.2));
        vis.flagGroup.rotation.y = u.facing;
        // Subtle banner wind flutter
        const cp = vis.flagCloth.geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < cp.count; k++) {
          const lx = cp.getX(k);
          cp.setZ(k, Math.sin(elapsed * 5.2 + lx * 3.1 + u.x * 0.2) * (lx * 0.14));
        }
        cp.needsUpdate = true;

        const movingSpeed = Math.hypot(u.vx, u.vz);
        const slots = getSoldierLocalSlots(u);

        if (u.type === 'artillery') {
          for (let i = 0; i < vis.cannons.length; i++) {
            const cg = vis.cannons[i];
            if (i < slots.length) {
              const s = slots[i];
              const wx = u.x + s.lx * cosF + s.lz * sinF;
              const wz = u.z - s.lx * sinF + s.lz * cosF;
              const wy = getTerrainHeight(theater, wx, wz);
              cg.visible = true;
              cg.position.set(wx, wy, wz);
              cg.rotation.y = u.facing;
              const barrel = cg.getObjectByName('barrel');
              if (barrel) {
                const recoil = u.volleyAnim > 0 ? Math.sin(u.volleyAnim * Math.PI * 2) * 0.35 : 0;
                barrel.position.z = -0.45 - Math.abs(recoil);
              }
            } else {
              cg.visible = false;
            }
          }
          // Crewmen rendered via infantry instanced mesh
          for (let i = 0; i < slots.length && infIdx < MAX_INF; i++) {
            const s = slots[i];
            const wx = u.x + (s.lx - 0.85) * cosF + (s.lz - 0.9) * sinF;
            const wz = u.z - (s.lx - 0.85) * sinF + (s.lz - 0.9) * cosF;
            const wy = getTerrainHeight(theater, wx, wz);
            setInfantryInstance(infIdx++, wx, wy, wz, u.facing, palette.coat, palette.trouser, palette.plume, 0, false, false, false);
          }
        } else if (u.type === 'cavalry' || u.type === 'general') {
          for (let i = 0; i < slots.length && cavIdx < MAX_CAV; i++) {
            const s = slots[i];
            const wx = u.x + s.lx * cosF + s.lz * sinF;
            const wz = u.z - s.lx * sinF + s.lz * cosF;
            const wy = getTerrainHeight(theater, wx, wz);
            const gallopBob = movingSpeed > 0.4 ? Math.abs(Math.sin(elapsed * 12 + i * 1.3)) * 0.22 : Math.sin(elapsed * 2 + i) * 0.03;
            const horseHex = u.type === 'general' && i === 0 ? 0xf2eee6 : i % 3 === 0 ? 0x4d3626 : i % 3 === 1 ? 0x6b4a31 : 0x2f2621;
            const coatHex = u.flashTimer > 0 ? 0xffffff : palette.coat;
            setCavalryInstance(cavIdx++, wx, wy + gallopBob, wz, u.facing + s.angleOffset, horseHex, coatHex, u.order.charge);
          }
        } else {
          const isGuard = u.type === 'guard';
          const isInfantryType = u.type === 'line' || u.type === 'guard' || u.type === 'skirmisher';

          // NAPOLEONIC VOLLEY FIRE TACTICS
          // - Front rank kneels/crouches
          // - Back rank stands and fires
          // - All soldiers fire together on command
          // - All reload together
          const isFiring = u.volleyAnim > 0.1;
          const isReloading = u.isReloading;
          const isKneeling = !movingSpeed && !isFiring && !isReloading && u.formation !== 'square';

          for (let i = 0; i < slots.length && infIdx < MAX_INF; i++) {
            const s = slots[i];
            const wx = u.x + s.lx * cosF + s.lz * sinF;
            const wz = u.z - s.lx * sinF + s.lz * cosF;
            const wy = getTerrainHeight(theater, wx, wz);
            const coatHex = u.flashTimer > 0 ? 0xffffff : palette.coat;

            // Determine rank based on Z position (front = higher Z in local space)
            // Front rank: soldiers with lz > 0 (closer to enemy)
            const isFrontRank = s.lz > 0;

            // Marching bob
            const marchBob = movingSpeed > 0.3 ? Math.abs(Math.sin(elapsed * 8.5 + i * 0.9)) * 0.09 : 0;

            // Front rank crouches when not firing
            let yOffset = marchBob;
            let lean = 0;
            let aiming = false;

            if (isFrontRank && isKneeling && u.formation === 'line') {
              // Front rank kneels - crouch down
              yOffset = -0.25;
              lean = 0.15; // Slight forward lean when kneeling
            } else if (isFiring && !isFrontRank) {
              // Back rank fires - stand tall and aim
              aiming = true;
              lean = 0;
            } else if (isReloading) {
              // All reload together - upright stance
              aiming = false;
              lean = 0;
            } else if (u.formation === 'square') {
              // Squares: everyone stands and aims (360° defense)
              aiming = true;
              lean = 0;
            } else if (movingSpeed > 0.3) {
              // Marching - slight lean forward
              lean = Math.sin(elapsed * 8.5 + i) * 0.08;
            }

            setInfantryInstance(infIdx++, wx, wy + yOffset, wz, u.facing + s.angleOffset, coatHex, palette.trouser, palette.plume, lean, aiming, isGuard, u.status === 'routing');
          }

          // --- OFFICER at the front of the unit leading it ---
          if (isInfantryType && offIdx < MAX_OFFICERS && u.status !== 'routing' && !propsRef.current.isTitleTour) {
            // Position officer 1.2 units in front of the formation center (in facing direction)
            const officerForwardOffset = dims.depth * 0.5 + 1.4;
            const offX = u.x + sinF * officerForwardOffset;
            const offZ = u.z + cosF * officerForwardOffset;
            const offY = getTerrainHeight(theater, offX, offZ);
            const offBob = movingSpeed > 0.3 ? Math.abs(Math.sin(elapsed * 7 + 0.5)) * 0.06 : 0;
            const offCoatHex = u.flashTimer > 0 ? 0xffffff : palette.coat;
            setOfficerInstance(offIdx++, offX, offY + offBob, offZ, u.facing, offCoatHex, palette.trouser, movingSpeed > 0.3 ? Math.sin(elapsed * 7) * 0.1 : 0, u.unitPush > 0.6, false);
          }
        }

        // Project clean floating DOM banner (zero React reconciliation)
        if (!propsRef.current.isTitleTour) {
          _projVec.set(u.x, groundY + 4.5, u.z);
          _projVec.project(camera);
          if (_projVec.z >= -1 && _projVec.z <= 1) {
            const sx = ((_projVec.x + 1) / 2) * viewW;
            const sy = ((-_projVec.y + 1) / 2) * viewH;
            // Keep banners cleanly clear of the bottom dock & top screen edge
            if (sx > -40 && sx < viewW + 40 && sy > 24 && sy < viewH - 125) {
              vis.bannerEl.style.display = 'flex';
              vis.bannerEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              vis.bannerEl.style.display = 'none';
            }
            const countEl = vis.bannerEl.querySelector('.lob-count');
            if (countEl) countEl.textContent = String(Math.round(u.strength));
            const moraleEl = vis.bannerEl.querySelector('.lob-morale') as HTMLDivElement | null;
            if (moraleEl) {
              moraleEl.style.width = `${Math.max(4, Math.min(100, u.morale))}%`;
              moraleEl.style.backgroundColor =
                u.status === 'routing' ? '#e8e6e1' : u.morale > 55 ? '#55b86a' : u.morale > 34 ? '#e0b44a' : '#d9534f';
            }
            const glyphEl = vis.bannerEl.querySelector('.lob-glyph');
            if (glyphEl) {
              const fLetter = u.formation === 'square' ? 'SQ' : u.formation === 'column' ? 'CL' : u.formation === 'skirmish' ? 'SK' : 'LN';
              const tag = u.type === 'artillery' ? 'ART' : u.type === 'cavalry' ? 'CAV' : u.type === 'general' ? 'GEN' : fLetter;
              glyphEl.textContent = u.status === 'routing' ? 'ROUT' : tag;
            }
            const badgeEl = vis.bannerEl.querySelector('.lob-badge') as HTMLDivElement | null;
            if (badgeEl) {
              badgeEl.style.borderColor = selected ? '#ffe68c' : u.side === 'player' ? '#d9b45a' : 'rgba(20,20,20,0.65)';
              badgeEl.style.transform = selected ? 'scale(1.12)' : 'scale(1)';
            }
          } else {
            vis.bannerEl.style.display = 'none';
          }
        }
      }

      infLegs.count = infIdx;
      infTorso.count = infIdx;
      infBelt.count = infIdx;
      infHead.count = infIdx;
      infShako.count = infIdx;
      infPlume.count = infIdx;
      infMusket.count = infIdx;
      infBayonet.count = infIdx;

      cavBody.count = cavIdx;
      cavNeck.count = cavIdx;
      cavHead.count = cavIdx;
      cavLegs.count = cavIdx;
      cavTorso.count = cavIdx;
      cavCuirass.count = cavIdx;
      cavHelmet.count = cavIdx;
      cavSaber.count = cavIdx;

      offLegs.count = offIdx;
      offTorso.count = offIdx;
      offBelt.count = offIdx;
      offHead.count = offIdx;
      offHat.count = offIdx;
      offCockade.count = offIdx;
      offSword.count = offIdx;
      offSwordGuard.count = offIdx;
      offEpaulettes.count = offIdx;

      const flagMat = (m: THREE.InstancedMesh) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      };
      flagMat(infLegs); flagMat(infTorso); flagMat(infBelt); flagMat(infHead);
      flagMat(infShako); flagMat(infPlume); flagMat(infMusket); flagMat(infBayonet);
      flagMat(cavBody); flagMat(cavNeck); flagMat(cavHead); flagMat(cavLegs);
      flagMat(cavTorso); flagMat(cavCuirass); flagMat(cavHelmet); flagMat(cavSaber);
      flagMat(offLegs); flagMat(offTorso); flagMat(offBelt); flagMat(offHead);
      flagMat(offHat); flagMat(offCockade); flagMat(offSword); flagMat(offSwordGuard);
      flagMat(offEpaulettes);

      // Process smoke pool
      for (const p of smokePool) {
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }
        const t = p.age / p.life;
        p.x += p.vx * dt;
        p.y += p.vy * dt * (1 - t * 0.5);
        p.z += p.vz * dt;
        p.sprite.position.set(p.x, p.y, p.z);
        p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.size, p.maxSize, Math.pow(t, 0.7)));
        p.sprite.material.opacity = (1 - t) * 0.62;
      }

      // Process cannonball pool
      for (const b of ballPool) {
        if (!b.active) continue;
        b.age += dt;
        const t = b.age / b.duration;
        if (t >= 1) {
          b.active = false;
          b.mesh.visible = false;
          spawnSmoke(b.tx, b.ty, b.tz, 3, true);
          continue;
        }
        const x = THREE.MathUtils.lerp(b.sx, b.tx, t);
        const z = THREE.MathUtils.lerp(b.sz, b.tz, t);
        const y = THREE.MathUtils.lerp(b.sy, b.ty, t) + Math.sin(t * Math.PI) * b.arcHeight;
        b.mesh.position.set(x, y, z);
      }

      // Process tracers
      for (const tr of tracerPool) {
        if (!tr.active) continue;
        tr.age += dt;
        if (tr.age >= tr.duration) {
          tr.active = false;
          tr.line.visible = false;
          continue;
        }
        (tr.line.material as THREE.LineBasicMaterial).opacity = (1 - tr.age / tr.duration) * 0.85;
      }

      // Process muzzle flashes
      for (const fl of flashPool) {
        if (!fl.active) continue;
        fl.age += dt;
        if (fl.age >= fl.duration) {
          fl.active = false;
          fl.mesh.visible = false;
          continue;
        }
        fl.mesh.scale.multiplyScalar(0.86);
      }
    };

    const setInfantryInstance = (
      idx: number,
      x: number,
      y: number,
      z: number,
      facing: number,
      coatHex: number,
      trouserHex: number,
      plumeHex: number,
      lean: number,
      aiming: boolean,
      isGuard: boolean,
      routing: boolean,
    ) => {
      const sinF = Math.sin(facing);
      const cosF = Math.cos(facing);

      _dummy.rotation.set(lean, facing, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.position.set(x, y + 0.36, z);
      _dummy.updateMatrix();
      infLegs.setMatrixAt(idx, _dummy.matrix);
      infLegs.setColorAt(idx, _color.setHex(trouserHex));

      _dummy.position.set(x, y + 0.96, z);
      _dummy.updateMatrix();
      infTorso.setMatrixAt(idx, _dummy.matrix);
      infTorso.setColorAt(idx, _color.setHex(coatHex));

      // Diagonal Napoleonic cross-belt sash across chest without hiding faction coat!
      _dummy.position.set(x, y + 0.98, z);
      _dummy.rotation.set(lean, facing, 0.58);
      _dummy.updateMatrix();
      infBelt.setMatrixAt(idx, _dummy.matrix);
      _dummy.rotation.set(lean, facing, 0);

      _dummy.position.set(x, y + 1.38, z);
      _dummy.updateMatrix();
      infHead.setMatrixAt(idx, _dummy.matrix);

      // Tall Guard bearskin vs Line shako
      _dummy.scale.set(isGuard ? 1.15 : 1, isGuard ? 1.35 : 1, isGuard ? 1.15 : 1);
      _dummy.position.set(x, y + (isGuard ? 1.68 : 1.62), z);
      _dummy.updateMatrix();
      infShako.setMatrixAt(idx, _dummy.matrix);

      _dummy.scale.set(1, 1, 1);
      _dummy.position.set(x + sinF * 0.05, y + (isGuard ? 1.96 : 1.88), z + cosF * 0.05);
      _dummy.updateMatrix();
      infPlume.setMatrixAt(idx, _dummy.matrix);
      infPlume.setColorAt(idx, _color.setHex(plumeHex));

      // Musket + steel bayonet leveled during volley, upright on march
      const pitch = routing ? 0.5 : aiming ? Math.PI / 2 - 0.12 : 0.16;
      const mx = x + cosF * 0.24 + sinF * (aiming ? 0.42 : 0.06);
      const mz = z - sinF * 0.24 + cosF * (aiming ? 0.42 : 0.06);
      const my = y + (aiming ? 1.16 : 1.18);
      _dummy.position.set(mx, my, mz);
      _dummy.rotation.set(pitch, facing, 0);
      _dummy.updateMatrix();
      infMusket.setMatrixAt(idx, _dummy.matrix);

      const bx = mx + sinF * (aiming ? 0.84 : 0.13);
      const bz = mz + cosF * (aiming ? 0.84 : 0.13);
      const by = my + (aiming ? 0.08 : 0.86);
      _dummy.position.set(bx, by, bz);
      _dummy.rotation.set(pitch, facing, 0);
      _dummy.updateMatrix();
      infBayonet.setMatrixAt(idx, _dummy.matrix);
    };

    const setCavalryInstance = (
      idx: number,
      x: number,
      y: number,
      z: number,
      facing: number,
      horseHex: number,
      coatHex: number,
      charging: boolean,
    ) => {
      const sinF = Math.sin(facing);
      const cosF = Math.cos(facing);
      _dummy.scale.set(1, 1, 1);

      _dummy.rotation.set(0, facing, 0);
      _dummy.position.set(x, y + 1.05, z);
      _dummy.updateMatrix();
      cavBody.setMatrixAt(idx, _dummy.matrix);
      cavBody.setColorAt(idx, _color.setHex(horseHex));

      _dummy.position.set(x + sinF * 0.62, y + 1.48, z + cosF * 0.62);
      _dummy.rotation.set(0.32, facing, 0);
      _dummy.updateMatrix();
      cavNeck.setMatrixAt(idx, _dummy.matrix);
      cavNeck.setColorAt(idx, _color.setHex(horseHex));

      _dummy.position.set(x + sinF * 0.86, y + 1.72, z + cosF * 0.86);
      _dummy.rotation.set(0.6, facing, 0);
      _dummy.updateMatrix();
      cavHead.setMatrixAt(idx, _dummy.matrix);
      cavHead.setColorAt(idx, _color.setHex(horseHex));

      _dummy.position.set(x, y + 0.42, z);
      _dummy.rotation.set(0, facing, 0);
      _dummy.updateMatrix();
      cavLegs.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(x - sinF * 0.08, y + 1.65, z - cosF * 0.08);
      _dummy.updateMatrix();
      cavTorso.setMatrixAt(idx, _dummy.matrix);
      cavTorso.setColorAt(idx, _color.setHex(coatHex));

      _dummy.position.set(x - sinF * 0.08, y + 1.68, z - cosF * 0.08);
      _dummy.updateMatrix();
      cavCuirass.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(x - sinF * 0.06, y + 2.18, z - cosF * 0.06);
      _dummy.updateMatrix();
      cavHelmet.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(x + cosF * 0.34 + sinF * (charging ? 0.35 : 0.08), y + (charging ? 2.12 : 2.38), z - sinF * 0.34 + cosF * (charging ? 0.35 : 0.08));
      _dummy.rotation.set(charging ? Math.PI / 2 - 0.3 : -0.15, facing, -0.2);
      _dummy.updateMatrix();
      cavSaber.setMatrixAt(idx, _dummy.matrix);
    };

    const setOfficerInstance = (
      idx: number,
      x: number,
      y: number,
      z: number,
      facing: number,
      coatHex: number,
      trouserHex: number,
      lean: number,
      swordRaised: boolean,
      routing: boolean,
    ) => {
      const sinF = Math.sin(facing);
      const cosF = Math.cos(facing);

      // Legs (slightly taller stance)
      _dummy.rotation.set(lean, facing, 0);
      _dummy.scale.set(1, 1.04, 1);
      _dummy.position.set(x, y + 0.38, z);
      _dummy.updateMatrix();
      offLegs.setMatrixAt(idx, _dummy.matrix);
      offLegs.setColorAt(idx, _color.setHex(trouserHex));

      // Torso (slightly broader)
      _dummy.scale.set(1.08, 1.04, 1.06);
      _dummy.position.set(x, y + 1.0, z);
      _dummy.updateMatrix();
      offTorso.setMatrixAt(idx, _dummy.matrix);
      offTorso.setColorAt(idx, _color.setHex(coatHex));

      // Gold belt/sash
      _dummy.scale.set(1, 1, 1);
      _dummy.position.set(x, y + 1.02, z);
      _dummy.rotation.set(lean, facing, 0.58);
      _dummy.updateMatrix();
      offBelt.setMatrixAt(idx, _dummy.matrix);
      _dummy.rotation.set(lean, facing, 0);

      // Head
      _dummy.position.set(x, y + 1.42, z);
      _dummy.updateMatrix();
      offHead.setMatrixAt(idx, _dummy.matrix);

      // Bicorne hat (wider, flat, Napoleonic officer style)
      _dummy.position.set(x, y + 1.64, z);
      _dummy.rotation.set(0, facing, 0);
      _dummy.updateMatrix();
      offHat.setMatrixAt(idx, _dummy.matrix);

      // Gold cockade on front of hat
      _dummy.position.set(x + sinF * 0.16, y + 1.66, z + cosF * 0.16);
      _dummy.updateMatrix();
      offCockade.setMatrixAt(idx, _dummy.matrix);

      // Gold epaulettes on shoulders
      _dummy.position.set(x, y + 1.3, z);
      _dummy.rotation.set(0, facing, 0);
      _dummy.updateMatrix();
      offEpaulettes.setMatrixAt(idx, _dummy.matrix);

      // Officer's sword — raised when pushing forward, lowered otherwise
      const swordAngle = swordRaised ? -0.6 : (routing ? 0.8 : 0.15);
      const swordX = x + cosF * 0.28 + sinF * (swordRaised ? 0.35 : 0.08);
      const swordZ = z - sinF * 0.28 + cosF * (swordRaised ? 0.35 : 0.08);
      const swordY = y + (swordRaised ? 1.45 : 1.08);
      _dummy.position.set(swordX, swordY, swordZ);
      _dummy.rotation.set(swordAngle, facing, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      offSword.setMatrixAt(idx, _dummy.matrix);

      // Sword guard (gold crosspiece at hilt)
      _dummy.position.set(swordX - sinF * 0.02, swordY - (swordRaised ? 0.32 : 0.28), swordZ - cosF * 0.02);
      _dummy.rotation.set(swordAngle, facing, 0);
      _dummy.updateMatrix();
      offSwordGuard.setMatrixAt(idx, _dummy.matrix);
    };

    // Main loop (GPU = rAF, Software WebGL = afterDraw fenceSync + 80ms pause!)
    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = Math.max(0.001, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      const dt = Math.min(rawDt, 0.05);
      elapsedTotal += dt;
      const elapsed = elapsedTotal;
      const st = battleRef.current;

      // Apply camera presets once
      if (cameraPresetRef.current) {
        const req = cameraPresetRef.current;
        cameraPresetRef.current = null;
        if (req.kind === 'overview' || req.kind === 'reset') {
          camState.desiredTargetX = 0;
          camState.desiredTargetZ = 12;
          camState.desiredYaw = 0;
          camState.desiredDistance = 78;
          camState.desiredPitch = 0.78;
        } else if (req.kind === 'closeup') {
          const sel = st.units.find((u) => u.id === st.selectedUnitId);
          if (sel) {
            camState.desiredTargetX = sel.x;
            camState.desiredTargetZ = sel.z;
            camState.desiredYaw = sel.facing + Math.PI + 0.35;
            camState.desiredDistance = 22;
            camState.desiredPitch = 0.32;
          }
        }
      }

      if (propsRef.current.isTitleTour) {
        // Live golden-hour battlefield tour with gentle cannon smoke
        camState.tourAngle += dt * 0.14;
        const rx = Math.sin(camState.tourAngle) * 48;
        const rz = 46 + Math.cos(camState.tourAngle * 0.7) * 14;
        camera.position.set(rx, 24 + Math.sin(camState.tourAngle * 0.5) * 4, rz);
        camera.lookAt(0, 2.2, 2);

        ambientTimer += dt;
        if (ambientTimer > 2.4) {
          ambientTimer = 0;
          const z = Math.random() > 0.5 ? 28 : -28;
          const x = (Math.random() - 0.5) * 32;
          spawnSmoke(x, getTerrainHeight(theater, x, z) + 1.4, z, 3, Math.random() > 0.65);
        }
      } else {
        // Keyboard camera panning & rotation
        const panSpeed = (camState.distance * 0.75 + 14) * dt;
        const sinY = Math.sin(camState.yaw);
        const cosY = Math.cos(camState.yaw);
        if (keys.has('KeyW') || keys.has('ArrowUp')) {
          camState.desiredTargetX -= sinY * panSpeed;
          camState.desiredTargetZ -= cosY * panSpeed;
        }
        if (keys.has('KeyS') || keys.has('ArrowDown')) {
          camState.desiredTargetX += sinY * panSpeed;
          camState.desiredTargetZ += cosY * panSpeed;
        }
        if (keys.has('KeyA') || keys.has('ArrowLeft')) {
          camState.desiredTargetX -= cosY * panSpeed;
          camState.desiredTargetZ += sinY * panSpeed;
        }
        if (keys.has('KeyD') || keys.has('ArrowRight')) {
          camState.desiredTargetX += cosY * panSpeed;
          camState.desiredTargetZ -= sinY * panSpeed;
        }
        if (keys.has('KeyQ')) camState.desiredYaw += 1.4 * dt;
        if (keys.has('KeyE')) camState.desiredYaw -= 1.4 * dt;

        camState.desiredTargetX = Math.max(-140, Math.min(140, camState.desiredTargetX));
        camState.desiredTargetZ = Math.max(-140, Math.min(140, camState.desiredTargetZ));

        camState.targetX = THREE.MathUtils.damp(camState.targetX, camState.desiredTargetX, 9, dt);
        camState.targetZ = THREE.MathUtils.damp(camState.targetZ, camState.desiredTargetZ, 9, dt);
        camState.yaw = THREE.MathUtils.damp(camState.yaw, camState.desiredYaw, 9, dt);
        camState.distance = THREE.MathUtils.damp(camState.distance, camState.desiredDistance, 9, dt);
        camState.pitch = THREE.MathUtils.damp(camState.pitch, camState.desiredPitch, 9, dt);
        camState.shake = Math.max(0, camState.shake - dt * 2.2);

        const shakeAmt = camState.shake * camState.shake * 1.1;
        const sx = (Math.random() - 0.5) * shakeAmt;
        const sy = (Math.random() - 0.5) * shakeAmt;

        const targetY = getTerrainHeight(theater, camState.targetX, camState.targetZ) + 1.4;
        const horiz = Math.cos(camState.pitch) * camState.distance;
        const cy = targetY + Math.sin(camState.pitch) * camState.distance + sy;
        const cx = camState.targetX + Math.sin(camState.yaw) * horiz + sx;
        const cz = camState.targetZ + Math.cos(camState.yaw) * horiz;
        camera.position.set(cx, Math.max(getTerrainHeight(theater, cx, cz) + 3.2, cy), cz);
        camera.lookAt(camState.targetX, targetY, camState.targetZ);

        // Advance simulation
        simEvents.length = 0;
        stepBattle(st, dt, simEvents);

        // Process simulation visual/audio events
        for (const ev of simEvents) {
          if (ev.kind === 'volley') {
            spawnSmoke(ev.x, ev.y, ev.z, 3, false);
            spawnFlash(ev.x, ev.y, ev.z, 1.0);
            if (ev.tx !== undefined && ev.ty !== undefined && ev.tz !== undefined) {
              spawnTracer(ev.x, ev.y, ev.z, ev.tx, ev.ty, ev.tz);
            }
            soundEngine.playVolley();
          } else if (ev.kind === 'cannon') {
            spawnSmoke(ev.x, ev.y, ev.z, 6, true);
            spawnFlash(ev.x, ev.y, ev.z, 2.2);
            if (ev.tx !== undefined && ev.ty !== undefined && ev.tz !== undefined) {
              spawnBall(ev.x, ev.y, ev.z, ev.tx, ev.ty, ev.tz);
            }
            camState.shake = Math.min(1, camState.shake + 0.35);
            soundEngine.playCannon();
          } else if (ev.kind === 'charge') {
            spawnSmoke(ev.x, ev.y, ev.z, 5, true);
            camState.shake = Math.min(1, camState.shake + 0.55);
            soundEngine.playChargeClash();
          } else if (ev.kind === 'impact' && ev.heavy) {
            spawnSmoke(ev.x, ev.y, ev.z, 3, true);
            soundEngine.playCannonImpact();
          } else if (ev.kind === 'reload') {
            soundEngine.playReload();
          }
        }

        if (st.phase !== lastPhase) {
          lastPhase = st.phase;
          propsRef.current.onPhaseChange();
        }
      }

      camera.updateMatrixWorld();
      syncSceneFromBattle(dt, elapsed);
      renderer.render(scene, camera);

      // Throttled HUD state sync (<= 8Hz so React never stalls 60Hz rendering)
      if (!propsRef.current.isTitleTour && elapsed - lastHudEmit > 0.14) {
        lastHudEmit = elapsed;
        propsRef.current.onHudSync(buildHudSync(st));
      }

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(tick, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Initial HUD emit and start loop
    onHudSync(buildHudSync(battleRef.current));
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      for (const v of unitVisuals.values()) {
        v.bannerEl.remove();
      }
      unitVisuals.clear();
      renderer.dispose();
    };
    // Intentionally initialize WebGL once per theater mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theater]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full" />
      <div
        ref={bannerLayerRef}
        className="pointer-events-none fixed inset-0 overflow-hidden"
        style={{ zIndex: 10 }}
      />
    </div>
  );
}
