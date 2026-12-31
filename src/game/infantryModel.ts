import * as THREE from 'three';
import { solveArmIK } from './ik';
import {
  createFurTexture,
  createLeatherTexture,
  createWoodGrainTexture,
  createWoolTexture,
} from './infantryTextures';
import { FactionId } from './types';

export type InfantryAnim = 'idle' | 'walk' | 'fire' | 'reload' | 'charge' | 'crouch';
export type InfantrySubtype = 'line' | 'grenadier' | 'skirmisher';

export interface InfantryMeta {
  faction: FactionId;
  title: string;
  era: string;
  regiment: string;
  coat: string;
  headgear: string;
  weapon: string;
  referenceImage: string;
}

export const INFANTRY_META: Record<FactionId, InfantryMeta> = {
  france: {
    faction: 'france',
    title: 'French Grande Armée',
    era: '1812 Campaign',
    regiment: '1er Régiment d’Infanterie',
    coat: 'Imperial blue wool habit-veste, white lapels, crimson facings',
    headgear: 'Felt shako / Grenadier bearskin / Voltigeur plume',
    weapon: 'Charleville 1777 .69 flintlock musket & bayonet',
    referenceImage: '/src/assets/images/france_infantry_1798731212112.jpg',
  },
  britain: {
    faction: 'britain',
    title: 'British Army',
    era: '1815 Waterloo Campaign',
    regiment: '42nd / Line Foot Battalion',
    coat: 'Madder scarlet coatee, navy facings & white chest lace',
    headgear: 'Belgic stovepipe shako / Foot Guard bearskin',
    weapon: 'India Pattern “Brown Bess” flintlock & bayonet',
    referenceImage: '/src/assets/images/britain_infantry_1798731212044.jpg',
  },
  austria: {
    faction: 'austria',
    title: 'Austrian Empire',
    era: '1809 Danubian Campaign',
    regiment: 'k.k. Linien-Infanterie',
    coat: 'White wool coat, crimson collar & cuffs, slate-blue trousers',
    headgear: 'Leather shako / Hungarian grenadier bearskin',
    weapon: 'Model 1798 flintlock musket & bayonet',
    referenceImage: '/src/assets/images/austria_infantry_1798731210711.jpg',
  },
  prussia: {
    faction: 'prussia',
    title: 'Kingdom of Prussia',
    era: '1813–1815 War of Liberation',
    regiment: 'Brandenburg Line Infantry',
    coat: 'Dark Prussian blue coat, brick-red facings, grey trousers',
    headgear: 'Cylindrical felt shako with FWR eagle & white plume',
    weapon: '1809 Prussian flintlock musket & bayonet',
    referenceImage: '/src/assets/images/prussia_infantry_1798731213396.jpg',
  },
  ottoman: {
    faction: 'ottoman',
    title: 'Ottoman Empire',
    era: '1799 Egypt & Levant',
    regiment: 'Nizam-ı Cedid Regular Corps',
    coat: 'Crimson braided jacket, emerald vest, cream shalwar & sash',
    headgear: 'Conical kavuk cap wrapped with striped green turban',
    weapon: 'Long brass-banded flintlock musket & bayonet',
    referenceImage: '/src/assets/images/ottoman_infantry_1798731214038.jpg',
  },
};

export interface FactionUniformSpec {
  coat: number;
  lapel: number | null;
  facing: number;
  vest: number;
  trouser: number;
  gaiter: number;
  boot: number;
  belt: number;
  pack: number;
  blanket: number;
  plumeTop: number;
  plumeBottom: number;
  brass: number;
  skin: number;
  hair: number;
  laceWhite: boolean;
  isOttoman: boolean;
  isBelgic: boolean;
  hasMustache: boolean;
  shakoBand: number;
  sashColor?: number;
}

export const UNIFORM_SPECS: Record<FactionId, FactionUniformSpec> = {
  france: {
    coat: 0x183161,
    lapel: 0xf1ece0,
    facing: 0xa62626,
    vest: 0xf1ece0,
    trouser: 0xede7d9,
    gaiter: 0x202124,
    boot: 0x1a1816,
    belt: 0xf0eadb,
    pack: 0x5c4632,
    blanket: 0x7c6750,
    plumeTop: 0xb82424,
    plumeBottom: 0xb82424,
    brass: 0xd9b355,
    skin: 0xd9a886,
    hair: 0x3b2a1e,
    laceWhite: false,
    isOttoman: false,
    isBelgic: false,
    hasMustache: false,
    shakoBand: 0x1b1c20,
  },
  britain: {
    coat: 0xa82022,
    lapel: null,
    facing: 0x19315e,
    vest: 0xf0eadc,
    trouser: 0xc9c6be,
    gaiter: 0x222326,
    boot: 0x3a261a,
    belt: 0xf2ede0,
    pack: 0x6b5239,
    blanket: 0x777b7e,
    plumeTop: 0xf4f0e6,
    plumeBottom: 0xb82424,
    brass: 0xd9b658,
    skin: 0xdcab89,
    hair: 0x4b3322,
    laceWhite: true,
    isOttoman: false,
    isBelgic: true,
    hasMustache: false,
    shakoBand: 0x1a1b1f,
  },
  austria: {
    coat: 0xeae5d9,
    lapel: null,
    facing: 0xa62528,
    vest: 0xeae5d9,
    trouser: 0x556b82,
    gaiter: 0x1d1e21,
    boot: 0x181615,
    belt: 0xf2eee2,
    pack: 0x69452c,
    blanket: 0x806c56,
    plumeTop: 0x1f2023,
    plumeBottom: 0xd9b038,
    brass: 0xd8b151,
    skin: 0xdba988,
    hair: 0x443121,
    laceWhite: false,
    isOttoman: false,
    isBelgic: false,
    hasMustache: false,
    shakoBand: 0x1b1c20,
  },
  prussia: {
    coat: 0x162a48,
    lapel: null,
    facing: 0xa43428,
    vest: 0x162a48,
    trouser: 0x7d7f84,
    gaiter: 0x1e1f22,
    boot: 0x181715,
    belt: 0xede8db,
    pack: 0x634832,
    blanket: 0x7c7f82,
    plumeTop: 0xf2efe6,
    plumeBottom: 0xf2efe6,
    brass: 0xd9b555,
    skin: 0xdba886,
    hair: 0x4f3825,
    laceWhite: false,
    isOttoman: false,
    isBelgic: false,
    hasMustache: false,
    shakoBand: 0x181a1d,
  },
  ottoman: {
    coat: 0x8f1f26,
    lapel: null,
    facing: 0x1f6b47,
    vest: 0x1f6b47,
    trouser: 0xe6dcc4,
    gaiter: 0x6e2d1e,
    boot: 0x662719,
    belt: 0xdfd3b4,
    pack: 0x5c422c,
    blanket: 0xc2b28f,
    plumeTop: 0x1f6b47,
    plumeBottom: 0xd9c79b,
    brass: 0xd9ae4c,
    skin: 0xc9926d,
    hair: 0x241912,
    laceWhite: false,
    isOttoman: true,
    isBelgic: false,
    hasMustache: true,
    shakoBand: 0x8d7252,
    sashColor: 0xd8c598,
  },
};

export const ARM_UPPER_LEN = 0.26;
export const ARM_FORE_LEN = 0.265;

export interface ArticulatedInfantryRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  musketPivot: THREE.Group;
  ramrod: THREE.Mesh;
  ramrodGripPoint: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  panPoint: THREE.Object3D;
  triggerPoint: THREE.Object3D;
  forestockPoint: THREE.Object3D;
  carryPoint: THREE.Object3D;
  barrelBandPoint: THREE.Object3D;
  dispose: () => void;
}

export function createShakoPlateTexture(faction: FactionId, subtype: InfantrySubtype = 'line'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#f5db86');
  grad.addColorStop(0.5, '#cfa03c');
  grad.addColorStop(1, '#946b1a');
  ctx.fillStyle = grad;

  if (subtype === 'grenadier') {
    // Classic brass flaming grenade emblem plate
    ctx.beginPath();
    ctx.arc(64, 78, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c4d14';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(64, 52);
    ctx.quadraticCurveTo(44, 28, 64, 14);
    ctx.quadraticCurveTo(84, 28, 64, 52);
    ctx.fill();
  } else if (subtype === 'skirmisher') {
    // Bugle horn emblem
    ctx.strokeStyle = '#f2d374';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(64, 68, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#cfa03c';
    ctx.fillRect(28, 62, 72, 12);
  } else if (faction === 'france') {
    ctx.beginPath();
    ctx.moveTo(64, 14);
    ctx.lineTo(106, 62);
    ctx.lineTo(64, 114);
    ctx.lineTo(22, 62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6c4d14';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#fff0b3';
    ctx.beginPath();
    ctx.moveTo(64, 42);
    ctx.lineTo(94, 58);
    ctx.lineTo(82, 72);
    ctx.lineTo(64, 62);
    ctx.lineTo(46, 72);
    ctx.lineTo(34, 58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 82, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (faction === 'britain') {
    ctx.beginPath();
    ctx.roundRect(26, 20, 76, 86, 12);
    ctx.fill();
    ctx.strokeStyle = '#6c4d14';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#6e4f16';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GR', 64, 64);
  } else if (faction === 'austria') {
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.strokeStyle = '#6c4d14';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#3d2a08';
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.lineTo(96, 54);
    ctx.lineTo(82, 86);
    ctx.lineTo(64, 74);
    ctx.lineTo(46, 86);
    ctx.lineTo(32, 54);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(64, 56, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3510';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('FWR', 64, 102);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTurbanStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#204f37';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = -128; x < 384; x += 26) {
    ctx.strokeStyle = '#e5dac0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 90, 128);
    ctx.stroke();
    ctx.strokeStyle = '#143323';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 12, 0);
    ctx.lineTo(x + 102, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function buildFlintlockMusket(
  woodMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  bayonetMat: THREE.MeshStandardMaterial,
  isCarbine: boolean,
) {
  const group = new THREE.Group();
  const lenScale = isCarbine ? 0.84 : 1.0;

  // Sculpted buttstock
  const butt = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.092, 0.34), woodMat);
  butt.position.set(0, -0.045, -0.17);
  butt.rotation.x = -0.18;
  butt.castShadow = true;
  group.add(butt);

  const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.098, 0.018), brassMat);
  buttPlate.position.set(0, -0.075, -0.34);
  buttPlate.rotation.x = -0.18;
  group.add(buttPlate);

  // Tapered forestock
  const foreLen = 0.92 * lenScale;
  const stockFore = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.044, foreLen), woodMat);
  stockFore.position.set(0, -0.008, foreLen / 2 - 0.02);
  stockFore.castShadow = true;
  group.add(stockFore);

  // High-poly burnished steel barrel
  const barrelLen = 1.06 * lenScale;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.0175, barrelLen, 16), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.022, barrelLen / 2 + 0.03);
  barrel.castShadow = true;
  group.add(barrel);

  // Muzzle crown & hollow bore
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.02, 12),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }),
  );
  bore.rotation.x = Math.PI / 2;
  bore.position.set(0, 0.022, barrelLen + 0.028);
  group.add(bore);

  // Brass barrel bands (3)
  for (const frac of [0.26, 0.54, 0.8]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.024, 16), brassMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.012, barrelLen * frac);
    group.add(band);
  }

  // Trigger guard & curved trigger
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0055, 8, 16, Math.PI), brassMat);
  guard.rotation.y = Math.PI / 2;
  guard.rotation.z = Math.PI;
  guard.position.set(0, -0.032, 0.03);
  group.add(guard);

  // Flintlock mechanism
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.04, 0.13), steelMat);
  lockPlate.position.set(-0.021, 0.012, 0.09);
  group.add(lockPlate);

  const cock = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.046, 0.016), steelMat);
  cock.position.set(-0.028, 0.044, 0.065);
  cock.rotation.x = 0.25;
  group.add(cock);

  const frizzen = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.036, 0.014), steelMat);
  frizzen.position.set(-0.028, 0.04, 0.125);
  frizzen.rotation.x = -0.15;
  group.add(frizzen);

  const panPoint = new THREE.Object3D();
  panPoint.position.set(-0.035, 0.032, 0.115);
  group.add(panPoint);

  // Removable animated steel ramrod with thickened button tip!
  const ramLen = 0.94 * lenScale;
  const ramrod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0045, ramLen, 10), bayonetMat);
  ramrod.rotation.x = Math.PI / 2;
  ramrod.position.set(0, -0.016, ramLen / 2 + 0.08);
  group.add(ramrod);

  // Thickened brass/steel rammer knob right at the tip of the ramrod for crisp hand contact!
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.032, 12), brassMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0, ramLen / 2, 0);
  // Note: ramrod cylinder is aligned along local Y before rotation.x = PI/2, so +Y is muzzle end (+Z)
  ramrod.add(knob);

  // Exact grip marker at the top handle of the ramrod!
  const ramrodGripPoint = new THREE.Object3D();
  ramrodGripPoint.position.set(0, ramLen / 2 - 0.06, 0);
  ramrod.add(ramrodGripPoint);

  // Socket bayonet
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.075, 16), bayonetMat);
  socket.rotation.x = Math.PI / 2;
  socket.position.set(0, 0.022, barrelLen);
  group.add(socket);

  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.045, 10), bayonetMat);
  shank.rotation.z = Math.PI / 2;
  shank.position.set(-0.024, 0.022, barrelLen + 0.02);
  group.add(shank);

  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.44 * lenScale, 4), bayonetMat);
  blade.rotation.x = Math.PI / 2;
  blade.position.set(-0.044, 0.022, barrelLen + 0.24 * lenScale);
  blade.castShadow = true;
  group.add(blade);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.024, barrelLen + 0.05);
  group.add(muzzlePoint);

  // Equipment contact points (IK targets!)
  const triggerPoint = new THREE.Object3D();
  triggerPoint.position.set(0, -0.01, 0.02);
  group.add(triggerPoint);

  const forestockPoint = new THREE.Object3D();
  forestockPoint.position.set(0, -0.022, 0.42 * lenScale);
  group.add(forestockPoint);

  const carryPoint = new THREE.Object3D();
  carryPoint.position.set(0, 0.0, 0.34 * lenScale);
  group.add(carryPoint);

  const barrelBandPoint = new THREE.Object3D();
  barrelBandPoint.position.set(0, 0.0, 0.62 * lenScale);
  group.add(barrelBandPoint);

  return {
    group,
    ramrod,
    ramrodGripPoint,
    muzzlePoint,
    panPoint,
    triggerPoint,
    forestockPoint,
    carryPoint,
    barrelBandPoint,
  };
}

export function buildArticulatedInfantryman(
  faction: FactionId,
  subtype: InfantrySubtype = 'line',
): ArticulatedInfantryRig {
  const spec = UNIFORM_SPECS[faction];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // Procedural PBR textured materials (wool weave, grained leather, walnut wood, fur)
  const coatTex = createWoolTexture(spec.coat, 3, 3);
  track(coatTex.map); track(coatTex.bumpMap);
  const coatMat = track(new THREE.MeshStandardMaterial({
    map: coatTex.map, bumpMap: coatTex.bumpMap, bumpScale: 0.008, roughness: 0.84, metalness: 0.03,
  }));

  let lapelMat = coatMat;
  if (spec.lapel !== null) {
    const lt = createWoolTexture(spec.lapel, 2, 2);
    track(lt.map); track(lt.bumpMap);
    lapelMat = track(new THREE.MeshStandardMaterial({
      map: lt.map, bumpMap: lt.bumpMap, bumpScale: 0.006, roughness: 0.86,
    }));
  }

  const facingHex = subtype === 'skirmisher' && !spec.isOttoman ? 0x246b3e : spec.facing;
  const facingTex = createWoolTexture(facingHex, 2, 2);
  track(facingTex.map); track(facingTex.bumpMap);
  const facingMat = track(new THREE.MeshStandardMaterial({
    map: facingTex.map, bumpMap: facingTex.bumpMap, bumpScale: 0.007, roughness: 0.82,
  }));

  const vestTex = createWoolTexture(spec.vest, 2, 2);
  track(vestTex.map); track(vestTex.bumpMap);
  const vestMat = track(new THREE.MeshStandardMaterial({
    map: vestTex.map, bumpMap: vestTex.bumpMap, bumpScale: 0.006, roughness: 0.84,
  }));

  const trTex = createWoolTexture(spec.trouser, 2, 3);
  track(trTex.map); track(trTex.bumpMap);
  const trouserMat = track(new THREE.MeshStandardMaterial({
    map: trTex.map, bumpMap: trTex.bumpMap, bumpScale: 0.007, roughness: 0.88,
  }));

  const gaitTex = createLeatherTexture(spec.gaiter, 2, 2);
  track(gaitTex.map); track(gaitTex.bumpMap);
  const gaiterMat = track(new THREE.MeshStandardMaterial({
    map: gaitTex.map, bumpMap: gaitTex.bumpMap, bumpScale: 0.009, roughness: 0.62, metalness: 0.08,
  }));

  const bootTex = createLeatherTexture(spec.boot, 1, 1);
  track(bootTex.map); track(bootTex.bumpMap);
  const bootMat = track(new THREE.MeshStandardMaterial({
    map: bootTex.map, bumpMap: bootTex.bumpMap, bumpScale: 0.007, roughness: 0.36, metalness: 0.14,
  }));

  const beltTex = createLeatherTexture(spec.belt, 2, 1);
  track(beltTex.map); track(beltTex.bumpMap);
  const beltMat = track(new THREE.MeshStandardMaterial({
    map: beltTex.map, bumpMap: beltTex.bumpMap, bumpScale: 0.006, roughness: 0.72,
  }));

  const packTex = createLeatherTexture(spec.pack, 2, 2);
  track(packTex.map); track(packTex.bumpMap);
  const packMat = track(new THREE.MeshStandardMaterial({
    map: packTex.map, bumpMap: packTex.bumpMap, bumpScale: 0.012, roughness: 0.84,
  }));

  const blTex = createWoolTexture(spec.blanket, 2, 2);
  track(blTex.map); track(blTex.bumpMap);
  const blanketMat = track(new THREE.MeshStandardMaterial({
    map: blTex.map, bumpMap: blTex.bumpMap, bumpScale: 0.012, roughness: 0.92,
  }));

  const woodTex = createWoodGrainTexture(0x5c361c, 3, 1);
  track(woodTex.map); track(woodTex.bumpMap);
  const woodMat = track(new THREE.MeshStandardMaterial({
    map: woodTex.map, bumpMap: woodTex.bumpMap, bumpScale: 0.008, roughness: 0.56, metalness: 0.06,
  }));

  const brassMat = track(new THREE.MeshStandardMaterial({ color: spec.brass, roughness: 0.25, metalness: 0.9 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: spec.skin, roughness: 0.64, metalness: 0.02 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.86, metalness: 0.02 }));
  const darkLeatherMat = track(new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.44, metalness: 0.16 }));
  const feltMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.84, metalness: 0.04 }));
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x4b5159, roughness: 0.3, metalness: 0.88 }));
  const bayonetMat = track(new THREE.MeshStandardMaterial({ color: 0xd8dee4, roughness: 0.2, metalness: 0.94 }));
  const whiteLaceMat = track(new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.82 }));
  const redEpauletteMat = track(new THREE.MeshStandardMaterial({ color: 0xb52424, roughness: 0.8 }));

  const root = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, 0);
  root.add(pelvis);

  // Higher-poly pelvis & hips (28 segs)
  const hipsGeo = new THREE.CylinderGeometry(0.166, 0.176, 0.18, 28);
  hipsGeo.scale(1.08, 1, 0.78);
  const hips = new THREE.Mesh(hipsGeo, trouserMat);
  hips.position.y = -0.02;
  hips.castShadow = true;
  pelvis.add(hips);

  // Waist belt or Ottoman striped sash
  if (spec.isOttoman) {
    const sashMat = track(new THREE.MeshStandardMaterial({ color: spec.sashColor ?? 0xd8c598, roughness: 0.84 }));
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.046, 16, 32), sashMat);
    sash.rotation.x = Math.PI / 2;
    sash.scale.set(1.06, 0.78, 1.35);
    sash.position.y = 0.06;
    sash.castShadow = true;
    pelvis.add(sash);
    const sashEnd = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.026), sashMat);
    sashEnd.position.set(0.11, -0.07, 0.13);
    sashEnd.rotation.z = 0.12;
    pelvis.add(sashEnd);
  }
  const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 12, 32), spec.isOttoman ? darkLeatherMat : beltMat);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.scale.set(1.08, 0.8, 1);
  waistBelt.position.y = 0.07;
  pelvis.add(waistBelt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.048, 0.02), brassMat);
  buckle.position.set(0, 0.07, 0.146);
  pelvis.add(buckle);

  // Leather cartridge box & brass badge
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.072), darkLeatherMat);
  pouch.position.set(-0.14, -0.02, -0.14);
  pouch.rotation.y = -0.35;
  pouch.castShadow = true;
  pelvis.add(pouch);

  // Saber / bayonet scabbard on left hip
  const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.008, 0.45, 14), darkLeatherMat);
  scabbard.position.set(0.18, -0.14, -0.06);
  scabbard.rotation.x = 0.45;
  scabbard.rotation.z = 0.18;
  pelvis.add(scabbard);
  const scabbardTip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.006, 0.06, 12), brassMat);
  scabbardTip.position.set(0.22, -0.32, -0.15);
  scabbardTip.rotation.x = 0.45;
  scabbardTip.rotation.z = 0.18;
  pelvis.add(scabbardTip);
  const hilt = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0065, 10, 18), brassMat);
  hilt.position.set(0.14, 0.06, 0.02);
  pelvis.add(hilt);

  // Sculpted coattails behind pelvis
  if (!spec.isOttoman) {
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.34, 0.036), coatMat);
      tail.position.set(side * 0.078, -0.1, -0.145);
      tail.rotation.x = 0.14;
      tail.rotation.y = side * -0.14;
      tail.castShadow = true;
      pelvis.add(tail);

      const turnback = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.28, 0.022), lapelMat);
      turnback.position.set(side * 0.095, -0.1, -0.16);
      turnback.rotation.x = 0.14;
      turnback.rotation.y = side * -0.22;
      pelvis.add(turnback);
    }
  }

  // Higher-poly sculpted legs
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.05, 0);
    pelvis.add(hip);

    const rTop = spec.isOttoman ? 0.118 : 0.091;
    const rBot = spec.isOttoman ? 0.126 : 0.072;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.43, 24), trouserMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), spec.isOttoman ? trouserMat : gaiterMat);
    knee.add(kneeCap);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.055, 0.41, 24), gaiterMat);
    calf.position.y = -0.205;
    calf.castShadow = true;
    knee.add(calf);

    if (!spec.isOttoman) {
      for (let b = 0; b < 5; b++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 10), brassMat);
        btn.position.set(side * 0.065, -0.08 - b * 0.062, 0.015);
        knee.add(btn);
      }
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.41, 0);
    knee.add(ankle);

    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.11), bootMat);
    heel.position.set(0, -0.025, 0.01);
    heel.castShadow = true;
    ankle.add(heel);

    const forefoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.11, 10, 16), bootMat);
    forefoot.rotation.x = Math.PI / 2;
    forefoot.scale.set(1.0, 1.0, 0.68);
    forefoot.position.set(0, -0.032, 0.11);
    forefoot.castShadow = true;
    ankle.add(forefoot);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // Higher-poly LatheGeometry torso
  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const chestPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.165, 0.0),
    new THREE.Vector2(0.184, 0.12),
    new THREE.Vector2(0.214, 0.25),
    new THREE.Vector2(0.228, 0.36),
    new THREE.Vector2(0.216, 0.45),
    new THREE.Vector2(0.106, 0.48),
    new THREE.Vector2(0.001, 0.48),
  ];
  const torsoGeo = new THREE.LatheGeometry(chestPts, 32);
  torsoGeo.scale(1.05, 1, 0.72);
  const torso = new THREE.Mesh(torsoGeo, coatMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  spine.add(torso);

  if (spec.isOttoman) {
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.115, 0.44, 20, 1, false, -0.6, 1.2), vestMat);
    vest.position.set(0, 0.24, 0.068);
    vest.scale.set(1, 1, 0.78);
    spine.add(vest);
    for (let r = 0; r < 6; r++) {
      const braid = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.014, 0.016), brassMat);
      braid.position.set(0, 0.11 + r * 0.056, 0.158);
      spine.add(braid);
    }
  } else if (spec.lapel !== null) {
    const plastron = new THREE.Mesh(new THREE.BoxGeometry(0.218, 0.38, 0.036), lapelMat);
    plastron.position.set(0, 0.25, 0.142);
    spine.add(plastron);
    const waistV = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.028), vestMat);
    waistV.position.set(0, 0.05, 0.13);
    spine.add(waistV);
  } else if (spec.laceWhite) {
    for (let r = 0; r < 6; r++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.015, 0.016), whiteLaceMat);
      bar.position.set(0, 0.09 + r * 0.056, 0.158);
      spine.add(bar);
    }
  }

  for (let r = 0; r < 6; r++) {
    const btnY = 0.09 + r * 0.058;
    if (spec.lapel !== null || spec.laceWhite) {
      for (const s of [-1, 1]) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 10), brassMat);
        btn.position.set(s * 0.088, btnY, 0.166);
        spine.add(btn);
      }
    } else {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), brassMat);
      btn.position.set(0, btnY, 0.166);
      spine.add(btn);
    }
  }

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.108, 0.09, 28), facingMat);
  collar.position.set(0, 0.495, 0);
  collar.castShadow = true;
  spine.add(collar);

  // Slim crisp diagonal buff leather crossbelts
  for (const s of [-1, 1]) {
    const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.50, 0.014), beltMat);
    frontStrap.position.set(0, 0.25, 0.168);
    frontStrap.rotation.z = s * 0.56;
    spine.add(frontStrap);

    const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.50, 0.014), beltMat);
    backStrap.position.set(0, 0.25, -0.155);
    backStrap.rotation.z = -s * 0.56;
    spine.add(backStrap);

    const topBridge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.30), beltMat);
    topBridge.position.set(s * 0.135, 0.468, 0.005);
    spine.add(topBridge);
  }
  const chestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 24), brassMat);
  chestPlate.rotation.x = Math.PI / 2;
  chestPlate.scale.set(0.95, 1, 1.15);
  chestPlate.position.set(0, 0.255, 0.18);
  spine.add(chestPlate);

  // Shoulder straps or lush fringed Grenadier epaulettes!
  for (const s of [-1, 1]) {
    if (subtype === 'grenadier') {
      const epPad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.11), redEpauletteMat);
      epPad.position.set(s * 0.21, 0.465, 0);
      epPad.rotation.z = s * -0.16;
      spine.add(epPad);
      const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.065, 18), redEpauletteMat);
      fringe.position.set(s * 0.255, 0.43, 0);
      spine.add(fringe);
    } else {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.026, 0.12), spec.laceWhite ? whiteLaceMat : facingMat);
      strap.position.set(s * 0.21, 0.465, 0);
      strap.rotation.z = s * -0.18;
      spine.add(strap);
    }
  }

  // Knapsack & rolled greatcoat
  if (!spec.isOttoman) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.34, 0.13), packMat);
    pack.position.set(0, 0.27, -0.205);
    pack.castShadow = true;
    spine.add(pack);

    const blanket = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.36, 20), blanketMat);
    blanket.rotation.z = Math.PI / 2;
    blanket.position.set(0, 0.47, -0.205);
    blanket.castShadow = true;
    spine.add(blanket);

    for (const s of [-1, 1]) {
      const pStrap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.148), beltMat);
      pStrap.position.set(s * 0.105, 0.47, -0.205);
      spine.add(pStrap);
    }
  }

  // High-poly sculpted head & headgear
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0.01);
  spine.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.1, 20), skinMat);
  neck.position.y = -0.02;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 24), skinMat);
  cranium.scale.set(0.92, 1.12, 0.96);
  cranium.position.y = 0.095;
  cranium.castShadow = true;
  head.add(cranium);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 12), skinMat);
  nose.rotation.x = Math.PI * 0.46;
  nose.position.set(0, 0.092, 0.112);
  head.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(s * 0.102, 0.095, -0.01);
    head.add(ear);
  }

  const scleraMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.35 }));
  const irisMat = track(new THREE.MeshStandardMaterial({ color: 0x22201c, roughness: 0.18 }));
  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), scleraMat);
    sclera.position.set(s * 0.036, 0.112, 0.093);
    head.add(sclera);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), irisMat);
    iris.position.set(s * 0.036, 0.112, 0.103);
    head.add(iris);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.012), hairMat);
    brow.position.set(s * 0.036, 0.132, 0.097);
    brow.rotation.z = s * -0.08;
    head.add(brow);
  }

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.114, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.38), hairMat);
  hairBack.position.set(0, 0.125, -0.015);
  head.add(hairBack);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.006, 0.01),
    track(new THREE.MeshStandardMaterial({ color: 0x8f5946, roughness: 0.75 })),
  );
  mouth.position.set(0, 0.052, 0.098);
  head.add(mouth);

  if (spec.hasMustache || subtype === 'grenadier') {
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.038, 8, 12), hairMat);
      m.rotation.z = Math.PI / 2 + s * -0.25;
      m.position.set(s * 0.026, 0.06, 0.104);
      head.add(m);
    }
  }

  // Headgear per faction + infantry subtype!
  if (spec.isOttoman) {
    const kavuk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.112, 0.26, 28),
      track(new THREE.MeshStandardMaterial({ color: spec.shakoBand, roughness: 0.88 })),
    );
    kavuk.position.set(0, 0.31, -0.005);
    kavuk.castShadow = true;
    head.add(kavuk);
    const turbanTex = track(createTurbanStripeTexture());
    const turbanMat = track(new THREE.MeshStandardMaterial({ map: turbanTex, roughness: 0.86 }));
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12 + (i === 1 ? 0.016 : 0), 0.044, 16, 32), turbanMat);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.09;
      ring.position.set(0, 0.2 + i * 0.034, -0.002);
      ring.castShadow = true;
      head.add(ring);
    }
    if (subtype === 'grenadier') {
      const crest = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), brassMat);
      crest.position.set(0, 0.31, 0.108);
      head.add(crest);
    }
  } else if (subtype === 'grenadier') {
    // Tall sculpted fur bearskin bonnet with brass front plate, white cords & tall red plume!
    const furTex = createFurTexture(0x1f1b18);
    track(furTex.map); track(furTex.bumpMap);
    const furMat = track(new THREE.MeshStandardMaterial({
      map: furTex.map, bumpMap: furTex.bumpMap, bumpScale: 0.025, roughness: 0.94,
    }));
    const bonnet = new THREE.Mesh(new THREE.CapsuleGeometry(0.128, 0.22, 14, 28), furMat);
    bonnet.scale.set(1.0, 1.0, 0.96);
    bonnet.position.set(0, 0.31, -0.005);
    bonnet.castShadow = true;
    head.add(bonnet);

    const plateTex = track(createShakoPlateTexture(faction, 'grenadier'));
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.135, 0.145),
      track(new THREE.MeshStandardMaterial({ map: plateTex, transparent: true, roughness: 0.28, metalness: 0.85 })),
    );
    plate.position.set(0, 0.265, 0.128);
    head.add(plate);

    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.01, 10, 28, Math.PI * 0.92), whiteLaceMat);
    cord.position.set(0, 0.305, 0.025);
    cord.rotation.set(-0.22, 0, Math.PI * 1.04);
    head.add(cord);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.065, 12), whiteLaceMat);
    tassel.position.set(0.138, 0.25, 0.032);
    head.add(tassel);

    const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.16, 10, 14), redEpauletteMat);
    plume.position.set(-0.125, 0.38, 0.02);
    plume.rotation.z = 0.08;
    head.add(plume);
  } else {
    // High-poly felt shako (Line & Skirmisher)
    const shakoBody = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.114, 0.225, 32), feltMat);
    shakoBody.position.set(0, 0.285, 0);
    shakoBody.castShadow = true;
    head.add(shakoBody);

    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.126, 0.012, 24, 1, false, -1.05, 2.1), darkLeatherMat);
    peak.position.set(0, 0.178, 0.052);
    peak.rotation.x = 0.22;
    head.add(peak);

    const plateTex = track(createShakoPlateTexture(faction, subtype));
    const plateMat = track(new THREE.MeshStandardMaterial({
      map: plateTex, transparent: true, roughness: 0.28, metalness: 0.82,
    }));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.122, 0.122), plateMat);
    plate.position.set(0, 0.278, 0.129);
    head.add(plate);

    const cockade = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 18), beltMat);
    cockade.rotation.x = Math.PI / 2;
    cockade.position.set(0, 0.36, 0.13);
    head.add(cockade);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.0065, 8, 24, Math.PI), brassMat);
    strap.position.set(0, 0.125, 0.02);
    strap.rotation.z = Math.PI;
    strap.rotation.x = 0.35;
    head.add(strap);

    if (spec.isBelgic && subtype === 'line') {
      const cord = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.008, 8, 24, Math.PI), whiteLaceMat);
      cord.position.set(0, 0.295, 0.018);
      cord.rotation.z = Math.PI;
      head.add(cord);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 12), whiteLaceMat);
      tassel.position.set(0.138, 0.245, 0.03);
      head.add(tassel);
    }

    if (subtype === 'skirmisher') {
      // Green/yellow tall voltigeur plume
      const voltMat = track(new THREE.MeshStandardMaterial({ color: 0x2f8a4c, roughness: 0.85 }));
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.08, 12), voltMat);
      lower.position.set(0, 0.425, 0.12);
      head.add(lower);
      const upper = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 14, 12),
        track(new THREE.MeshStandardMaterial({ color: 0xe6c84a, roughness: 0.85 })),
      );
      upper.scale.set(0.85, 1.5, 0.85);
      upper.position.set(0, 0.485, 0.12);
      head.add(upper);
    } else if (faction === 'britain' || faction === 'prussia') {
      const plumeBotMat = track(new THREE.MeshStandardMaterial({ color: spec.plumeBottom, roughness: 0.85 }));
      const plumeTopMat = track(new THREE.MeshStandardMaterial({ color: spec.plumeTop, roughness: 0.85 }));
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.065, 12), plumeBotMat);
      lower.position.set(0, 0.42, 0.12);
      head.add(lower);
      const upper = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), plumeTopMat);
      upper.scale.set(0.85, 1.55, 0.85);
      upper.position.set(0, 0.475, 0.12);
      head.add(upper);
    } else {
      const tuft = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 14, 12),
        track(new THREE.MeshStandardMaterial({ color: spec.plumeTop, roughness: 0.85 })),
      );
      tuft.position.set(0, 0.425, 0.112);
      head.add(tuft);
    }
  }

  // Higher-poly sculpted arms (hand sits at exact elbow local -ARM_FORE_LEN!)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.425, 0);
    spine.add(shoulder);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), coatMat);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, ARM_UPPER_LEN, 20), coatMat);
    upperArm.position.y = -ARM_UPPER_LEN / 2;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -ARM_UPPER_LEN, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), coatMat);
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.22, 20), coatMat);
    forearm.position.y = -0.11;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.051, 0.072, 20), facingMat);
    cuff.position.y = -0.205;
    elbow.add(cuff);

    // Sculpted palm/fingers aligned cleanly at y = -ARM_FORE_LEN so IK locks palm center straight to target!
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.041, 16, 14), skinMat);
    hand.scale.set(0.85, 1.02, 0.78);
    hand.position.y = -ARM_FORE_LEN;
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  const musketPivot = new THREE.Group();
  spine.add(musketPivot);
  const musketBuilt = buildFlintlockMusket(woodMat, steelMat, brassMat, bayonetMat, subtype === 'skirmisher');
  musketPivot.add(musketBuilt.group);

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
  };

  return {
    root,
    pelvis,
    spine,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
    musketPivot,
    ramrod: musketBuilt.ramrod,
    ramrodGripPoint: musketBuilt.ramrodGripPoint,
    muzzlePoint: musketBuilt.muzzlePoint,
    panPoint: musketBuilt.panPoint,
    triggerPoint: musketBuilt.triggerPoint,
    forestockPoint: musketBuilt.forestockPoint,
    carryPoint: musketBuilt.carryPoint,
    barrelBandPoint: musketBuilt.barrelBandPoint,
    dispose,
  };
}

// Reusable math scratch vectors (zero per-frame GC)
const _lTarget = new THREE.Vector3();
const _rTarget = new THREE.Vector3();
const _lPole = new THREE.Vector3();
const _rPole = new THREE.Vector3();
const _tmpWorld = new THREE.Vector3();
const _invSpine = new THREE.Matrix4();

function pointToSpineLocal(obj: THREE.Object3D, spine: THREE.Group, out: THREE.Vector3): THREE.Vector3 {
  obj.getWorldPosition(_tmpWorld);
  _invSpine.copy(spine.matrixWorld).invert();
  return out.copy(_tmpWorld).applyMatrix4(_invSpine);
}

function dampVal(curr: number, target: number, lambda: number, dt: number, snap: boolean): number {
  if (snap) return target;
  return THREE.MathUtils.damp(curr, target, lambda, dt);
}

export function applyInfantryAnimation(
  rig: ArticulatedInfantryRig,
  anim: InfantryAnim,
  t: number,
  dt: number,
  snap = false,
): { fireTriggered: boolean; sparkTriggered: boolean } {
  const k = anim === 'charge' ? 16 : 12;
  let pelvisY = 0.94;
  let pelvisRotY = 0;
  let spX = 0, spY = 0, spZ = 0;
  let hdX = 0, hdY = 0, hdZ = 0;
  let lhX = 0, lhZ = 0.04, lkX = 0, laX = 0;
  let rhX = 0, rhZ = -0.04, rkX = 0, raX = 0;
  let mPos: [number, number, number] = [-0.28, -0.58, 0.16];
  let mRot: [number, number, number] = [-Math.PI / 2, 0, 0];
  let ramZ = 0.55;
  let ramY = -0.016;

  let fireTriggered = false;
  let sparkTriggered = false;

  // Which contact mode each hand uses!
  type HandMode = 'trigger' | 'forestock' | 'carry' | 'barrelBand' | 'ramrod' | 'muzzle' | 'pan' | 'mouth' | 'restLeft' | 'swingLeft';
  let lMode: HandMode = 'restLeft';
  let rMode: HandMode = 'carry';
  let swingS = 0;

  if (anim === 'idle') {
    const b = Math.sin(t * 2.0);
    pelvisY = 0.94 + b * 0.006;
    spX = b * 0.015;
    spY = 0.04;
    hdY = -0.04;
    mPos = [-0.29, -0.44, 0.15];
    mRot = [-Math.PI / 2, 0, 0];
    rMode = 'carry';
    lMode = 'restLeft';
  } else if (anim === 'walk') {
    const w = t * 5.2;
    const s = Math.sin(w);
    const c = Math.cos(w);
    swingS = s;
    pelvisY = 0.935 + Math.abs(c) * 0.028;
    pelvisRotY = s * 0.06;
    spX = 0.04; spY = -s * 0.05; spZ = s * 0.02;
    hdX = -0.03; hdY = s * 0.04;
    lhX = -s * 0.5; lkX = Math.max(0, s * 0.65); laX = -Math.max(0, s * 0.25);
    rhX = s * 0.5; rkX = Math.max(0, -s * 0.65); raX = -Math.max(0, -s * 0.25);
    mPos = [-0.25, 0.02, 0.15];
    mRot = [-1.42 + s * 0.03, 0.04, 0.05];
    rMode = 'trigger';
    lMode = 'swingLeft';
  } else if (anim === 'fire') {
    const phase = t % 2.8;
    let aim = 1;
    let kick = 0;
    if (phase < 0.7) {
      aim = THREE.MathUtils.smoothstep(phase, 0, 0.7);
    } else if (phase >= 1.48 && phase < 1.9) {
      const f = (phase - 1.48) / 0.42;
      kick = Math.sin(f * Math.PI);
      if (phase < 1.56) {
        fireTriggered = true;
        sparkTriggered = true;
      }
    } else if (phase >= 2.2) {
      aim = 1 - THREE.MathUtils.smoothstep(phase, 2.2, 2.8) * 0.22;
    }

    pelvisY = 0.915;
    pelvisRotY = -0.36 * aim;
    spX = 0.03 * aim - kick * 0.09;
    spY = 0.18 * aim;
    hdX = 0.06 * aim - kick * 0.05;
    hdY = 0.18 * aim;
    hdZ = 0.07 * aim;
    lhX = -0.22 * aim; lkX = 0.22 * aim; laX = -0.05 * aim; lhZ = 0.07;
    rhX = 0.2 * aim; rkX = 0.12 * aim; rhZ = -0.07;
    mPos = [-0.15, 0.36 + kick * 0.02, 0.24 - kick * 0.1];
    mRot = [0.02 - kick * 0.12, 0.0, 0];
    rMode = 'trigger';
    lMode = 'forestock';
  } else if (anim === 'reload') {
    // 5.6s authentic Napoleonic drill — BOTH hands locked via exact 2-bone IK!
    const phase = t % 5.6;
    pelvisY = 0.915;
    pelvisRotY = -0.18;
    lhX = -0.14; lkX = 0.14; lhZ = 0.06;
    rhX = 0.14; rkX = 0.12; rhZ = -0.06;

    // Hold musket angled diagonally in front of chest so BOTH hands easily reach barrel, muzzle, ramrod knob & pan!
    if (phase < 1.1) {
      // 1. Hold musket upright-diagonal; right hand moves to bite cartridge
      spX = 0.08; spY = 0.06; hdX = 0.18; hdY = -0.05;
      mPos = [0.1, -0.36, 0.28];
      mRot = [-1.42, 0.0, 0.06];
      lMode = 'carry';
      rMode = 'mouth';
    } else if (phase < 2.1) {
      // 2. Pour powder directly into muzzle!
      spX = 0.12; spY = 0.08; hdX = 0.22; hdY = -0.08;
      mPos = [0.1, -0.44, 0.3];
      mRot = [-1.44, 0.0, 0.08];
      lMode = 'carry';
      rMode = 'muzzle';
    } else if (phase < 3.9) {
      // 3. Draw ramrod OUT and plunge TWICE straight down bore — RIGHT HAND LOCKED TO EXACT RAMROD KNOB!
      const p = (phase - 2.1) / 1.8;
      const stroke = Math.sin(p * Math.PI * 4) * 0.14;
      spX = 0.14; spY = 0.08; hdX = 0.24; hdY = -0.06;
      mPos = [0.06, -0.68, 0.28];
      mRot = [-1.48, 0.0, 0.05];
      ramZ = 1.02 + stroke;
      ramY = 0.022;
      lMode = 'barrelBand';
      rMode = 'ramrod';
    } else if (phase < 4.8) {
      // 4. Prime flintlock pan!
      spX = 0.08; spY = 0.14; hdX = 0.22; hdY = 0.12;
      mPos = [-0.04, 0.16, 0.26];
      mRot = [-0.25, 0.28, -0.08];
      lMode = 'forestock';
      rMode = 'pan';
      if (phase >= 4.2 && phase < 4.32) sparkTriggered = true;
    } else {
      // 5. Bring back to ready carry
      spX = 0.03; spY = 0.04;
      mPos = [-0.22, 0.02, 0.18];
      mRot = [-1.38, 0.04, 0.04];
      lMode = 'restLeft';
      rMode = 'trigger';
    }
  } else if (anim === 'charge') {
    const w = t * 10.5;
    const s = Math.sin(w);
    const c = Math.cos(w);
    pelvisY = 0.87 + Math.abs(c) * 0.065;
    pelvisRotY = -0.18 + s * 0.1;
    spX = 0.3; spY = 0.14 - s * 0.06;
    hdX = -0.24; hdY = -0.1;
    lhX = -s * 0.78 - 0.12; lkX = Math.max(0.15, s * 0.95 + 0.25); laX = -Math.max(0, s * 0.35);
    rhX = s * 0.78 - 0.12; rkX = Math.max(0.15, -s * 0.95 + 0.25); raX = -Math.max(0, -s * 0.35);
    const thrust = Math.sin(w * 0.5) * 0.04;
    mPos = [-0.14, 0.12 + thrust, 0.25 + Math.abs(s) * 0.03];
    mRot = [-0.14, 0.0, 0];
    rMode = 'trigger';
    lMode = 'forestock';
  } else if (anim === 'crouch') {
    const b = Math.sin(t * 2.2) * 0.008;
    pelvisY = 0.54 + b;
    pelvisRotY = -0.32;
    spX = 0.08 + b * 0.5; spY = 0.18;
    hdX = 0.02; hdY = 0.16; hdZ = 0.05;
    lhX = -1.42; lkX = 1.44; laX = -0.02; lhZ = 0.14;
    rhX = 0.08; rkX = 1.54; raX = -1.3; rhZ = -0.08;
    mPos = [-0.15, 0.36, 0.24];
    mRot = [0.02, 0.0, 0];
    rMode = 'trigger';
    lMode = 'forestock';
  }

  // Apply pelvis, legs, spine, head & musket transforms first
  rig.pelvis.position.y = dampVal(rig.pelvis.position.y, pelvisY, k, dt, snap);
  rig.pelvis.rotation.y = dampVal(rig.pelvis.rotation.y, pelvisRotY, k, dt, snap);
  rig.spine.rotation.set(
    dampVal(rig.spine.rotation.x, spX, k, dt, snap),
    dampVal(rig.spine.rotation.y, spY, k, dt, snap),
    dampVal(rig.spine.rotation.z, spZ, k, dt, snap),
  );
  rig.head.rotation.set(
    dampVal(rig.head.rotation.x, hdX, k, dt, snap),
    dampVal(rig.head.rotation.y, hdY, k, dt, snap),
    dampVal(rig.head.rotation.z, hdZ, k, dt, snap),
  );
  rig.leftHip.rotation.set(dampVal(rig.leftHip.rotation.x, lhX, k, dt, snap), 0, dampVal(rig.leftHip.rotation.z, lhZ, k, dt, snap));
  rig.leftKnee.rotation.x = dampVal(rig.leftKnee.rotation.x, lkX, k, dt, snap);
  rig.leftAnkle.rotation.x = dampVal(rig.leftAnkle.rotation.x, laX, k, dt, snap);
  rig.rightHip.rotation.set(dampVal(rig.rightHip.rotation.x, rhX, k, dt, snap), 0, dampVal(rig.rightHip.rotation.z, rhZ, k, dt, snap));
  rig.rightKnee.rotation.x = dampVal(rig.rightKnee.rotation.x, rkX, k, dt, snap);
  rig.rightAnkle.rotation.x = dampVal(rig.rightAnkle.rotation.x, raX, k, dt, snap);

  rig.musketPivot.position.set(
    dampVal(rig.musketPivot.position.x, mPos[0], k, dt, snap),
    dampVal(rig.musketPivot.position.y, mPos[1], k, dt, snap),
    dampVal(rig.musketPivot.position.z, mPos[2], k, dt, snap),
  );
  rig.musketPivot.rotation.set(
    dampVal(rig.musketPivot.rotation.x, mRot[0], k, dt, snap),
    dampVal(rig.musketPivot.rotation.y, mRot[1], k, dt, snap),
    dampVal(rig.musketPivot.rotation.z, mRot[2], k, dt, snap),
  );
  rig.ramrod.position.z = dampVal(rig.ramrod.position.z, ramZ, 16, dt, snap);
  rig.ramrod.position.y = dampVal(rig.ramrod.position.y, ramY, 16, dt, snap);

  // Update matrices so IK target points read the EXACT current world position of the musket & ramrod!
  rig.root.updateMatrixWorld(true);

  const pickTarget = (mode: HandMode, out: THREE.Vector3) => {
    switch (mode) {
      case 'trigger': return pointToSpineLocal(rig.triggerPoint, rig.spine, out);
      case 'forestock': return pointToSpineLocal(rig.forestockPoint, rig.spine, out);
      case 'carry': return pointToSpineLocal(rig.carryPoint, rig.spine, out);
      case 'barrelBand': return pointToSpineLocal(rig.barrelBandPoint, rig.spine, out);
      case 'ramrod': return pointToSpineLocal(rig.ramrodGripPoint, rig.spine, out);
      case 'muzzle': return pointToSpineLocal(rig.muzzlePoint, rig.spine, out);
      case 'pan': return pointToSpineLocal(rig.panPoint, rig.spine, out);
      case 'mouth': return out.set(-0.02, 0.56, 0.14);
      case 'swingLeft': return out.set(0.26, -0.02, -swingS * 0.24 + 0.04);
      case 'restLeft':
      default: return out.set(0.26, -0.06, 0.02);
    }
  };

  pickTarget(lMode, _lTarget);
  pickTarget(rMode, _rTarget);

  _lPole.set(0.85, -0.45, -0.25);
  _rPole.set(-0.85, -0.45, -0.25);

  solveArmIK(rig.leftShoulder, rig.leftElbow, _lTarget, _lPole, ARM_UPPER_LEN, ARM_FORE_LEN);
  solveArmIK(rig.rightShoulder, rig.rightElbow, _rTarget, _rPole, ARM_UPPER_LEN, ARM_FORE_LEN);

  return { fireTriggered, sparkTriggered };
}
