import * as THREE from 'three';
import {
  buildSculptedHead,
  createBrushedMetalTexture,
  createEpaulette,
  createHairStrandGroup,
  createLoftedBodyGeometry,
  createSaberBladeGeometry,
  createSculptedFaceTexture,
} from './highPolySculpt';
import { solveArmIK } from './ik';
import {
  ARM_FORE_LEN,
  ARM_UPPER_LEN,
  createTurbanStripeTexture,
  UNIFORM_SPECS,
} from './infantryModel';
import {
  createFurTexture,
  createHorseCoatTexture,
  createLeatherTexture,
  createSaddleclothTexture,
  createWoodGrainTexture,
  createWoolTexture,
} from './infantryTextures';
import { FACTION_PALETTES, FactionId } from './types';

export type CavalrySubtype = 'cuirassier' | 'hussar' | 'lancer' | 'general';
export type CavalryAnim = 'idle' | 'trot' | 'gallop' | 'charge' | 'attack' | 'rear';
export type ArtilleryAnim = 'idle' | 'load' | 'aim' | 'fire';

export interface CavalryRig {
  root: THREE.Group;
  horseBody: THREE.Group;
  horseNeck: THREE.Group;
  horseTail: THREE.Group;
  legs: Array<{
    upper: THREE.Group;
    lower: THREE.Group;
    ankle: THREE.Group;
    side: -1 | 1;
    front: boolean;
  }>;
  riderPelvis: THREE.Group;
  riderSpine: THREE.Group;
  riderHead: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  weaponPivot: THREE.Group;
  reinHoldPoint: THREE.Object3D;
  pennant?: THREE.Mesh;
  dispose: () => void;
}

export interface ArtilleryCrew {
  root: THREE.Group;
  spine: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
}

export interface ArtilleryRig {
  root: THREE.Group;
  carriage: THREE.Group;
  barrelPivot: THREE.Group;
  wheelL: THREE.Group;
  wheelR: THREE.Group;
  rammerGroup: THREE.Group;
  rammerHandL: THREE.Object3D;
  rammerHandR: THREE.Object3D;
  linstockGroup: THREE.Group;
  linstockHandR: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  ventPoint: THREE.Object3D;
  loader: ArtilleryCrew;
  gunner: ArtilleryCrew;
  dispose: () => void;
}

const _tmpW = new THREE.Vector3();
const _inv = new THREE.Matrix4();
const _tL = new THREE.Vector3();
const _tR = new THREE.Vector3();
const _poleL = new THREE.Vector3(0.8, -0.4, -0.3);
const _poleR = new THREE.Vector3(-0.8, -0.4, -0.3);

function toLocal(obj: THREE.Object3D, parent: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  obj.getWorldPosition(_tmpW);
  _inv.copy(parent.matrixWorld).invert();
  return out.copy(_tmpW).applyMatrix4(_inv);
}

function buildSculptedHumanBody(
  coatMat: THREE.Material,
  facingMat: THREE.Material,
  trouserMat: THREE.Material,
  bootMat: THREE.Material,
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  brassMat: THREE.Material,
  seated: boolean,
  mustache: boolean,
  bootHeight = 0.42,
) {
  const pelvis = new THREE.Group();
  const hipsGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -0.1),
      new THREE.Vector2(0.145, -0.095),
      new THREE.Vector2(0.168, -0.02),
      new THREE.Vector2(0.162, 0.08),
      new THREE.Vector2(0.001, 0.085),
    ],
    28,
  );
  hipsGeo.scale(1.08, 1, 0.8);
  const hips = new THREE.Mesh(hipsGeo, trouserMat);
  hips.castShadow = true;
  pelvis.add(hips);

  // Sculpted anatomical thighs, flared riding boots, knee cuffs, brass spurs & rounded feet
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * (seated ? 0.165 : 0.105), -0.04, seated ? 0.02 : 0);
    if (seated) {
      leg.rotation.set(-0.34, 0, s * 0.62);
    }
    pelvis.add(leg);

    const thighGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.43),
        new THREE.Vector2(0.068, -0.41),
        new THREE.Vector2(0.082, -0.26),
        new THREE.Vector2(0.096, -0.1),
        new THREE.Vector2(0.088, 0.02),
        new THREE.Vector2(0.001, 0.03),
      ],
      22,
    );
    const thigh = new THREE.Mesh(thighGeo, trouserMat);
    thigh.castShadow = true;
    leg.add(thigh);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), trouserMat);
    kneeCap.position.set(0, -0.4, 0.015);
    leg.add(kneeCap);

    const calfGroup = new THREE.Group();
    calfGroup.position.set(0, -0.4, 0);
    if (seated) calfGroup.rotation.set(0.46, 0, s * -0.52);
    leg.add(calfGroup);

    const bootGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -bootHeight),
        new THREE.Vector2(0.052, -bootHeight + 0.01),
        new THREE.Vector2(0.056, -bootHeight + 0.12),
        new THREE.Vector2(0.074, -bootHeight + 0.28),
        new THREE.Vector2(0.076, 0.0),
        new THREE.Vector2(0.086, 0.045), // flared jackboot knee cuff
        new THREE.Vector2(0.074, 0.052),
        new THREE.Vector2(0.001, 0.045),
      ],
      24,
    );
    const calf = new THREE.Mesh(bootGeo, bootMat);
    calf.castShadow = true;
    calfGroup.add(calf);

    // Sculpted riding boot sole, heel & toe box
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.12, 10, 14), bootMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 1.0, 0.66);
    foot.position.set(0, -bootHeight - 0.01, 0.075);
    foot.castShadow = true;
    calfGroup.add(foot);

    if (seated) {
      // Gleaming brass cavalry spur on heel
      const spurBand = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.006, 8, 16, Math.PI), brassMat);
      spurBand.rotation.x = Math.PI / 2;
      spurBand.rotation.z = Math.PI;
      spurBand.position.set(0, -bootHeight + 0.01, -0.01);
      calfGroup.add(spurBand);
      const spurPin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.048, 8), brassMat);
      spurPin.rotation.x = Math.PI / 2;
      spurPin.position.set(0, -bootHeight + 0.01, -0.068);
      calfGroup.add(spurPin);
    }
  }

  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const chestPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.156, 0.0),
    new THREE.Vector2(0.172, 0.08),
    new THREE.Vector2(0.194, 0.2),
    new THREE.Vector2(0.228, 0.34),
    new THREE.Vector2(0.224, 0.43),
    new THREE.Vector2(0.115, 0.475),
    new THREE.Vector2(0.001, 0.48),
  ];
  const torsoGeo = new THREE.LatheGeometry(chestPts, 32);
  torsoGeo.scale(1.06, 1, 0.74);
  const torso = new THREE.Mesh(torsoGeo, coatMat);
  torso.castShadow = true;
  spine.add(torso);

  // High standing Napoleonic collar with gold piping
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.106, 0.092, 26), facingMat);
  collar.position.set(0, 0.495, 0.005);
  spine.add(collar);
  const collarPiping = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.005, 8, 26), brassMat);
  collarPiping.rotation.x = Math.PI / 2;
  collarPiping.position.set(0, 0.538, 0.005);
  spine.add(collarPiping);

  const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.018, 10, 28), bootMat);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.scale.set(1.06, 0.79, 1);
  waistBelt.position.y = 0.04;
  spine.add(waistBelt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.048, 0.018), brassMat);
  buckle.position.set(0, 0.04, 0.145);
  spine.add(buckle);

  // Sculpted anatomical head
  const head = buildSculptedHead(skinMat, hairMat, mustache);
  head.position.set(0, 0.535, 0.01);
  spine.add(head);

  // Articulated arms with sculpted sleeves, turned cuffs, brass buttons & rounded hands
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.232, 0.422, 0);
    spine.add(shoulder);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), coatMat);
    deltoid.scale.set(0.96, 1.05, 0.94);
    shoulder.add(deltoid);

    const upperGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -ARM_UPPER_LEN),
        new THREE.Vector2(0.052, -ARM_UPPER_LEN + 0.01),
        new THREE.Vector2(0.064, -ARM_UPPER_LEN * 0.42),
        new THREE.Vector2(0.066, 0.0),
        new THREE.Vector2(0.001, 0.01),
      ],
      20,
    );
    const upper = new THREE.Mesh(upperGeo, coatMat);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -ARM_UPPER_LEN, 0);
    shoulder.add(elbow);
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.053, 14, 12), coatMat));

    const foreGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.225),
        new THREE.Vector2(0.044, -0.22),
        new THREE.Vector2(0.054, -0.1),
        new THREE.Vector2(0.052, 0.0),
        new THREE.Vector2(0.001, 0.005),
      ],
      20,
    );
    const fore = new THREE.Mesh(foreGeo, coatMat);
    fore.castShadow = true;
    elbow.add(fore);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.072, 20), facingMat);
    cuff.position.y = -0.205;
    elbow.add(cuff);
    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.0045, 8, 20), brassMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.y = -0.17;
    elbow.add(cuffTrim);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12).scale(0.88, 1.05, 0.72), skinMat);
    hand.position.y = -ARM_FORE_LEN;
    elbow.add(hand);
    return { shoulder, elbow };
  };

  const lArm = makeArm(1);
  const rArm = makeArm(-1);

  return {
    pelvis,
    spine,
    head,
    leftShoulder: lArm.shoulder,
    leftElbow: lArm.elbow,
    rightShoulder: rArm.shoulder,
    rightElbow: rArm.elbow,
  };
}

/**
 * Builds an anatomical lofted horse body (single seamless mesh from chest -> barrel -> flank -> croup),
 * arched neck, sculpted head, bridle/reins, multi-strand mane & tail, draped saddlecloth, valise,
 * pistol holsters, sculpted leather saddle, stirrups, and 4 multi-jointed equine legs with knees,
 * hocks, fetlocks, pasterns & flared hooves!
 */
function buildSculptedWarhorse(
  horseMat: THREE.Material,
  maneMat: THREE.Material,
  hoofMat: THREE.Material,
  leatherMat: THREE.Material,
  brassMat: THREE.Material,
  steelMat: THREE.Material,
  clothMat: THREE.Material,
  facingMat: THREE.Material,
) {
  const horseBody = new THREE.Group();
  horseBody.position.set(0, 1.32, 0);

  // 1. Seamless high-poly lofted anatomical horse torso (muscular croup, tucked flank, deep barrel, equine sloped shoulder & sculpted chest!)
  const torsoGeo = createLoftedBodyGeometry(
    [
      { pos: new THREE.Vector3(0, 0.02, -0.97), rx: 0.004, ryUp: 0.004, ryDown: 0.004 },
      { pos: new THREE.Vector3(0, 0.05, -0.93), rx: 0.19, ryUp: 0.19, ryDown: 0.17 },
      { pos: new THREE.Vector3(0, 0.085, -0.84), rx: 0.28, ryUp: 0.255, ryDown: 0.23 },
      { pos: new THREE.Vector3(0, 0.095, -0.71), rx: 0.315, ryUp: 0.285, ryDown: 0.265 }, // broad muscular croup
      { pos: new THREE.Vector3(0, 0.08, -0.54), rx: 0.312, ryUp: 0.268, ryDown: 0.26 },   // loin
      { pos: new THREE.Vector3(0, 0.055, -0.34), rx: 0.302, ryUp: 0.258, ryDown: 0.272 }, // tucked athletic flank
      { pos: new THREE.Vector3(0, 0.032, -0.1), rx: 0.315, ryUp: 0.28, ryDown: 0.32 },    // rear ribcage
      { pos: new THREE.Vector3(0, 0.018, 0.14), rx: 0.33, ryUp: 0.308, ryDown: 0.355 },   // deep heart girth / barrel
      { pos: new THREE.Vector3(0, 0.03, 0.34), rx: 0.335, ryUp: 0.338, ryDown: 0.352 },   // sweeping shoulder arch
      { pos: new THREE.Vector3(0, 0.05, 0.5), rx: 0.318, ryUp: 0.35, ryDown: 0.34 },      // high withers & chest slope
      { pos: new THREE.Vector3(0, 0.058, 0.62), rx: 0.286, ryUp: 0.318, ryDown: 0.305 },  // muscular pectoral slope
      { pos: new THREE.Vector3(0, 0.052, 0.72), rx: 0.242, ryUp: 0.26, ryDown: 0.252 },   // sculpted horse breast
      { pos: new THREE.Vector3(0, 0.042, 0.79), rx: 0.175, ryUp: 0.19, ryDown: 0.185 },   // flat front chest crest
      { pos: new THREE.Vector3(0, 0.03, 0.835), rx: 0.095, ryUp: 0.1, ryDown: 0.1 },
      { pos: new THREE.Vector3(0, 0.024, 0.855), rx: 0.004, ryUp: 0.004, ryDown: 0.004 },
    ],
    48,
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, horseMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  horseBody.add(torsoMesh);

  // Smooth contoured pectoral chest keel & low-profile haunch musculature (sweeps seamlessly from girth into neck base!)
  const brisketGeo = createLoftedBodyGeometry(
    [
      { pos: new THREE.Vector3(0, -0.22, 0.14), rx: 0.004, ryUp: 0.004, ryDown: 0.004 },
      { pos: new THREE.Vector3(0, -0.24, 0.32), rx: 0.205, ryUp: 0.135, ryDown: 0.11 },
      { pos: new THREE.Vector3(0, -0.22, 0.52), rx: 0.238, ryUp: 0.165, ryDown: 0.128 },
      { pos: new THREE.Vector3(0, -0.15, 0.68), rx: 0.222, ryUp: 0.19, ryDown: 0.122 },
      { pos: new THREE.Vector3(0, -0.05, 0.78), rx: 0.165, ryUp: 0.16, ryDown: 0.1 },
      { pos: new THREE.Vector3(0, 0.04, 0.82), rx: 0.004, ryUp: 0.004, ryDown: 0.004 },
    ],
    36,
  );
  const brisketMesh = new THREE.Mesh(brisketGeo, horseMat);
  brisketMesh.castShadow = true;
  brisketMesh.receiveShadow = true;
  horseBody.add(brisketMesh);

  for (const s of [-1, 1]) {
    // Low-profile smooth haunch stifle muscle
    const thighPad = new THREE.Mesh(new THREE.SphereGeometry(0.245, 28, 20).scale(0.6, 1.15, 0.98), horseMat);
    thighPad.position.set(s * 0.2, 0.04, -0.61);
    thighPad.rotation.x = 0.16;
    thighPad.castShadow = true;
    horseBody.add(thighPad);
  }

  // 2. High-poly thick muscular arched warhorse neck emerging seamlessly out of broad chest & withers!
  const horseNeck = new THREE.Group();
  horseNeck.position.set(0, 0.06, 0.54);
  horseBody.add(horseNeck);

  const neckGeo = createLoftedBodyGeometry(
    [
      { pos: new THREE.Vector3(0, -0.22, -0.18), rx: 0.268, ryUp: 0.265, ryDown: 0.245, tiltX: 0.68 },
      { pos: new THREE.Vector3(0, -0.1, -0.04), rx: 0.266, ryUp: 0.305, ryDown: 0.26, tiltX: 0.62 },
      { pos: new THREE.Vector3(0, 0.04, 0.06), rx: 0.248, ryUp: 0.308, ryDown: 0.245, tiltX: 0.56 },
      { pos: new THREE.Vector3(0, 0.19, 0.14), rx: 0.224, ryUp: 0.285, ryDown: 0.222, tiltX: 0.52 },
      { pos: new THREE.Vector3(0, 0.33, 0.21), rx: 0.198, ryUp: 0.252, ryDown: 0.192, tiltX: 0.48 },
      { pos: new THREE.Vector3(0, 0.47, 0.28), rx: 0.172, ryUp: 0.218, ryDown: 0.165, tiltX: 0.44 },
      { pos: new THREE.Vector3(0, 0.59, 0.35), rx: 0.146, ryUp: 0.18, ryDown: 0.14, tiltX: 0.4 },
      { pos: new THREE.Vector3(0, 0.7, 0.42), rx: 0.124, ryUp: 0.148, ryDown: 0.12, tiltX: 0.35 },
      { pos: new THREE.Vector3(0, 0.78, 0.5), rx: 0.004, ryUp: 0.004, ryDown: 0.004, tiltX: 0.35 },
    ],
    42,
  );
  const neckMesh = new THREE.Mesh(neckGeo, horseMat);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  horseNeck.add(neckMesh);

  // Lush layered crest mane cascading down the arched neck!
  const maneCurves = Array.from({ length: 12 }, (_, idx) => {
    const f = idx / 11;
    const zBase = -0.14 + f * 0.5;
    const yBase = 0.28 + f * 0.56;
    const sway = (idx % 2 === 0 ? 1 : -1) * 0.03;
    return {
      radius: 0.048 - f * 0.008,
      points: [
        new THREE.Vector3(0, yBase, zBase),
        new THREE.Vector3(0.08 + sway * 0.5, yBase - 0.05, zBase - 0.04),
        new THREE.Vector3(0.145 + sway, yBase - 0.2, zBase - 0.08),
      ],
    };
  });
  horseNeck.add(createHairStrandGroup(maneCurves, maneMat, 12, 10));

  // 3. Sculpted realistic horse head (lofted jowls, flat nasal bridge, flared muzzle, concave ears, eyes, nostrils!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.68, 0.42);
  headPivot.rotation.x = 0.62;
  horseNeck.add(headPivot);

  const headGeo = createLoftedBodyGeometry(
    [
      { pos: new THREE.Vector3(0, 0.01, -0.14), rx: 0.004, ryUp: 0.004, ryDown: 0.004 },
      { pos: new THREE.Vector3(0, 0.03, -0.05), rx: 0.125, ryUp: 0.135, ryDown: 0.125 }, // poll & cheek jowls
      { pos: new THREE.Vector3(0, 0.01, 0.08), rx: 0.118, ryUp: 0.122, ryDown: 0.13 },   // deep cheek/eye plane
      { pos: new THREE.Vector3(0, -0.01, 0.22), rx: 0.088, ryUp: 0.085, ryDown: 0.092 }, // flat nasal bridge
      { pos: new THREE.Vector3(0, -0.02, 0.35), rx: 0.078, ryUp: 0.078, ryDown: 0.078 }, // nostrils
      { pos: new THREE.Vector3(0, -0.025, 0.43), rx: 0.068, ryUp: 0.068, ryDown: 0.064 },// soft lip muzzle
      { pos: new THREE.Vector3(0, -0.025, 0.475), rx: 0.004, ryUp: 0.004, ryDown: 0.004 },
    ],
    34,
  );
  const headMesh = new THREE.Mesh(headGeo, horseMat);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  for (const s of [-1, 1]) {
    // Sculpted pointed alert equine ears
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.155, 14).scale(0.68, 1, 1.05), horseMat);
    ear.position.set(s * 0.074, 0.175, -0.03);
    ear.rotation.set(-0.18, s * 0.22, s * -0.18);
    ear.castShadow = true;
    headPivot.add(ear);

    const hEye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), hoofMat);
    hEye.position.set(s * 0.106, 0.065, 0.085);
    headPivot.add(hEye);

    const browArch = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8).scale(0.65, 0.55, 1.3), horseMat);
    browArch.position.set(s * 0.1, 0.082, 0.085);
    headPivot.add(browArch);

    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8).scale(0.6, 0.9, 1.1), hoofMat);
    nostril.position.set(s * 0.056, -0.018, 0.415);
    headPivot.add(nostril);

    // Bridle cheekpiece & throatlatch straps + brass bit medallion
    const cheekStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), leatherMat);
    cheekStrap.rotation.x = Math.PI / 2;
    cheekStrap.position.set(s * 0.095, 0.015, 0.16);
    headPivot.add(cheekStrap);

    const bitBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 16), brassMat);
    bitBoss.rotation.z = Math.PI / 2;
    bitBoss.position.set(s * 0.084, -0.048, 0.33);
    headPivot.add(bitBoss);
  }

  // Leather noseband, browband & brass center medallion
  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.01, 10, 22), leatherMat);
  noseband.position.set(0, -0.018, 0.31);
  noseband.scale.set(1.0, 1.04, 1);
  headPivot.add(noseband);

  const browband = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.01, 8, 22, Math.PI), leatherMat);
  browband.position.set(0, 0.068, 0.02);
  browband.rotation.x = -0.35;
  headPivot.add(browband);

  const foreheadStar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 14), brassMat);
  foreheadStar.rotation.x = Math.PI / 2 - 0.18;
  foreheadStar.position.set(0, 0.085, 0.114);
  headPivot.add(foreheadStar);

  // Flowing forelock tuft between ears
  headPivot.add(
    createHairStrandGroup(
      [
        {
          radius: 0.026,
          points: [
            new THREE.Vector3(0, 0.14, 0.04),
            new THREE.Vector3(0.01, 0.1, 0.13),
            new THREE.Vector3(0.02, 0.02, 0.16),
          ],
        },
        {
          radius: 0.02,
          points: [
            new THREE.Vector3(-0.015, 0.14, 0.04),
            new THREE.Vector3(-0.02, 0.09, 0.12),
            new THREE.Vector3(-0.01, 0.02, 0.155),
          ],
        },
      ],
      maneMat,
      10,
      8,
    ),
  );

  // Curved leather reins sweeping smoothly from bit to rider's left hand!
  const reinHoldPoint = new THREE.Object3D();
  reinHoldPoint.position.set(0, 0.46, 0.34);
  horseBody.add(reinHoldPoint);

  for (const s of [-1, 1]) {
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.088, 0.56, 1.15),
      new THREE.Vector3(s * 0.16, 0.42, 0.72),
      new THREE.Vector3(s * 0.04, 0.45, 0.36),
    ]);
    const rein = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 18, 0.0075, 6, false), leatherMat);
    rein.castShadow = true;
    horseBody.add(rein);
  }

  // Leather breastplate chest collar + brass chest boss!
  const breastStrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 10, 28, Math.PI * 1.1), leatherMat);
  breastStrap.position.set(0, 0.07, 0.56);
  breastStrap.rotation.set(Math.PI / 2 - 0.12, 0, Math.PI * 0.95);
  horseBody.add(breastStrap);
  const chestBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 16), brassMat);
  chestBoss.rotation.x = Math.PI / 2;
  chestBoss.position.set(0, 0.03, 0.855);
  horseBody.add(chestBoss);

  // 4. Lush cascading multi-strand warhorse tail!
  const horseTail = new THREE.Group();
  horseTail.position.set(0, 0.15, -0.9);
  horseBody.add(horseTail);

  const tailCurves = [
    { radius: 0.095, points: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.1, -0.12), new THREE.Vector3(0, -0.45, -0.17), new THREE.Vector3(0, -0.88, -0.2)] },
    { radius: 0.068, points: [new THREE.Vector3(-0.025, -0.02, -0.01), new THREE.Vector3(-0.048, -0.28, -0.15), new THREE.Vector3(-0.042, -0.82, -0.22)] },
    { radius: 0.068, points: [new THREE.Vector3(0.025, -0.02, -0.01), new THREE.Vector3(0.048, -0.28, -0.15), new THREE.Vector3(0.042, -0.82, -0.22)] },
    { radius: 0.056, points: [new THREE.Vector3(0, 0.02, -0.01), new THREE.Vector3(0, -0.32, -0.2), new THREE.Vector3(0, -0.78, -0.26)] },
  ];
  horseTail.add(createHairStrandGroup(tailCurves, maneMat, 14, 10));

  // 5. Contoured draped shabraque saddlecloth, girth, rolled valise, pistol holsters & detailed leather saddle!
  const shabGeo = new THREE.CylinderGeometry(0.352, 0.352, 1.02, 32, 1, true, Math.PI * 0.5 - 1.32, 2.64);
  shabGeo.rotateZ(Math.PI / 2);
  shabGeo.rotateY(Math.PI / 2);
  shabGeo.scale(1.0, 1.08, 1.0);
  const shabraque = new THREE.Mesh(shabGeo, clothMat);
  shabraque.position.set(0, 0.05, -0.02);
  shabraque.castShadow = true;
  horseBody.add(shabraque);

  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.348, 0.018, 10, 32), leatherMat);
  girth.scale.set(0.98, 1.06, 1);
  girth.position.set(0, 0.03, 0.16);
  horseBody.add(girth);

  const saddleSeat = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 16).scale(0.98, 0.34, 1.3), leatherMat);
  saddleSeat.position.set(0, 0.36, 0.0);
  saddleSeat.castShadow = true;
  horseBody.add(saddleSeat);
  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 12, 20, Math.PI), leatherMat);
  pommel.position.set(0, 0.39, 0.25);
  pommel.rotation.x = 0.25;
  horseBody.add(pommel);
  const cantle = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.032, 12, 20, Math.PI), leatherMat);
  cantle.position.set(0, 0.4, -0.25);
  cantle.rotation.x = -0.35;
  horseBody.add(cantle);

  // Rolled wool portmanteau / valise strapped behind the saddle cantle
  const valise = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.48, 20), facingMat);
  valise.rotation.z = Math.PI / 2;
  valise.position.set(0, 0.39, -0.44);
  valise.castShadow = true;
  horseBody.add(valise);
  for (const s of [-1, 1]) {
    const endCap = new THREE.Mesh(new THREE.CircleGeometry(0.088, 18), brassMat);
    endCap.rotation.y = s * (Math.PI / 2);
    endCap.position.set(s * 0.242, 0.39, -0.44);
    horseBody.add(endCap);
    const vStrap = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.008, 8, 18), leatherMat);
    vStrap.rotation.y = Math.PI / 2;
    vStrap.position.set(s * 0.14, 0.39, -0.44);
    horseBody.add(vStrap);
  }

  // Stirrup leathers & D-ring steel stirrups directly beneath rider's riding boots!
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.46, 0.026), leatherMat);
    strap.position.set(s * 0.372, 0.13, 0.06);
    strap.rotation.z = s * -0.06;
    horseBody.add(strap);
    const iron = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0085, 8, 16), steelMat);
    iron.rotation.y = Math.PI / 2;
    iron.position.set(s * 0.39, -0.1, 0.06);
    horseBody.add(iron);
  }

  // 6. High-poly articulated 3-joint equine legs: upper -> knee/hock (lower) -> fetlock/pastern/hoof (ankle)!
  const legSpecs: Array<{ x: number; z: number; side: -1 | 1; front: boolean }> = [
    { x: 0.195, z: 0.53, side: 1, front: true },
    { x: -0.195, z: 0.53, side: -1, front: true },
    { x: 0.21, z: -0.64, side: 1, front: false },
    { x: -0.21, z: -0.64, side: -1, front: false },
  ];
  const legs = legSpecs.map((ls) => {
    const upper = new THREE.Group();
    upper.position.set(ls.x, -0.06, ls.z);
    horseBody.add(upper);

    const uGeo = new THREE.LatheGeometry(
      ls.front
        ? [
            new THREE.Vector2(0.001, -0.59),
            new THREE.Vector2(0.062, -0.58), // knee/carpus
            new THREE.Vector2(0.072, -0.44),
            new THREE.Vector2(0.098, -0.26), // muscular forearm
            new THREE.Vector2(0.128, -0.08),
            new THREE.Vector2(0.155, 0.06),  // broad shoulder blend deep inside chest
            new THREE.Vector2(0.001, 0.12),
          ]
        : [
            new THREE.Vector2(0.001, -0.59),
            new THREE.Vector2(0.066, -0.58), // hock
            new THREE.Vector2(0.09, -0.42),  // gaskin
            new THREE.Vector2(0.138, -0.2),  // powerful hindquarter thigh
            new THREE.Vector2(0.168, 0.05),
            new THREE.Vector2(0.001, 0.12),
          ],
      28,
    );
    const uMesh = new THREE.Mesh(uGeo, horseMat);
    uMesh.castShadow = true;
    upper.add(uMesh);

    const lower = new THREE.Group();
    lower.position.set(0, -0.58, ls.front ? 0.0 : -0.022);
    upper.add(lower);

    // Distinct bony knee / hock joint bulge
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.064, 18, 14).scale(0.88, 1.1, 1.15), horseMat);
    lower.add(joint);

    // Slender sculpted cannon bone tapering into fetlock ankle joint
    const lGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.5),
        new THREE.Vector2(0.048, -0.49), // fetlock socket
        new THREE.Vector2(0.046, -0.37), // cannon bone
        new THREE.Vector2(0.052, -0.14),
        new THREE.Vector2(0.058, 0.0),
        new THREE.Vector2(0.001, 0.01),
      ],
      24,
    );
    const lMesh = new THREE.Mesh(lGeo, horseMat);
    lMesh.castShadow = true;
    lower.add(lMesh);

    // Articulated ANKLE pivot (fetlock + feathering tuft + sloped pastern + flared hoof + iron horseshoe)!
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.49, 0);
    lower.add(ankle);

    // Distinct rounded fetlock knuckle
    const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.054, 18, 14).scale(0.92, 0.96, 1.06), horseMat);
    fetlock.castShadow = true;
    ankle.add(fetlock);

    // Subtle back fetlock ergot / feathering tuft
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.088, 12), maneMat);
    tuft.position.set(0, -0.038, -0.038);
    tuft.rotation.x = 0.25;
    ankle.add(tuft);

    // Sloped pastern bone connecting fetlock to coronet band
    const pasternGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.112),
        new THREE.Vector2(0.052, -0.102), // coronet flare
        new THREE.Vector2(0.042, -0.055), // slender pastern waist
        new THREE.Vector2(0.048, 0.0),
        new THREE.Vector2(0.001, 0.006),
      ],
      22,
    );
    const pastern = new THREE.Mesh(pasternGeo, horseMat);
    pastern.position.set(0, -0.005, 0.006);
    pastern.rotation.x = -0.34;
    pastern.castShadow = true;
    ankle.add(pastern);

    // Flared glossy sculpted hoof + dark iron horseshoe rim
    const hoofGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.086),
        new THREE.Vector2(0.072, -0.084), // flared ground sole
        new THREE.Vector2(0.068, -0.046),
        new THREE.Vector2(0.056, -0.004), // coronet band
        new THREE.Vector2(0.048, 0.006),
        new THREE.Vector2(0.001, 0.008),
      ],
      24,
    );
    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.set(0, -0.106, 0.044);
    hoof.castShadow = true;
    ankle.add(hoof);

    const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.007, 8, 22, Math.PI * 1.55), steelMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.rotation.z = -Math.PI * 0.275;
    shoe.position.set(0, -0.19, 0.044);
    ankle.add(shoe);

    return { upper, lower, ankle, side: ls.side, front: ls.front };
  });

  return { horseBody, horseNeck, horseTail, legs, reinHoldPoint };
}

export function buildCavalryModel(faction: FactionId, subtype: CavalrySubtype): CavalryRig {
  const spec = UNIFORM_SPECS[faction];
  const fPal = FACTION_PALETTES[faction];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Rich velvety horsehair coat per subtype (matte sheen reveals sculpting instead of shiny plastic highlight)
  const horseHex = subtype === 'general' ? 0xdad7cf : subtype === 'hussar' ? 0x8d522a : subtype === 'lancer' ? 0x6b3e22 : 0x3b2c22;
  const horseTex = track(createHorseCoatTexture(horseHex, subtype === 'general'));
  const horseMat = track(new THREE.MeshStandardMaterial({ map: horseTex, roughness: 0.72, metalness: 0.02 }));
  const maneMat = track(new THREE.MeshStandardMaterial({ color: subtype === 'general' ? 0xefece4 : 0x171412, roughness: 0.88 }));
  const hoofMat = track(new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.42, metalness: 0.12 }));

  const clothTex = track(createSaddleclothTexture(fPal.banner, fPal.bannerAccent));
  const clothMat = track(new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.82, side: THREE.DoubleSide }));

  const coatTex = createWoolTexture(subtype === 'hussar' ? spec.facing : spec.coat, 2, 2);
  track(coatTex.map); track(coatTex.bumpMap);
  const coatMat = track(new THREE.MeshStandardMaterial({ map: coatTex.map, bumpMap: coatTex.bumpMap, bumpScale: 0.008, roughness: 0.78 }));
  const facingMat = track(new THREE.MeshStandardMaterial({ color: spec.facing, roughness: 0.76 }));
  const trouserMat = track(new THREE.MeshStandardMaterial({ color: spec.trouser, roughness: 0.8 }));
  const leatherTex = createLeatherTexture(0x231b14, 2, 2);
  track(leatherTex.map); track(leatherTex.bumpMap);
  const leatherMat = track(new THREE.MeshStandardMaterial({ map: leatherTex.map, bumpMap: leatherTex.bumpMap, bumpScale: 0.009, roughness: 0.44 }));

  const faceTex = track(createSculptedFaceTexture(spec.skin));
  const skinMat = track(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.58 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.82 }));

  const goldTex = track(createBrushedMetalTexture(spec.brass));
  const brassMat = track(new THREE.MeshStandardMaterial({ map: goldTex, roughness: 0.22, metalness: 0.92 }));
  const steelTex = track(createBrushedMetalTexture(0xd0d7df));
  const steelMat = track(new THREE.MeshStandardMaterial({ map: steelTex, roughness: 0.14, metalness: 0.96 }));
  const woodTex = createWoodGrainTexture(0x5c361c, 2, 1);
  track(woodTex.map); track(woodTex.bumpMap);
  const woodMat = track(new THREE.MeshStandardMaterial({ map: woodTex.map, bumpMap: woodTex.bumpMap, bumpScale: 0.009, roughness: 0.56 }));

  const root = new THREE.Group();
  const horse = buildSculptedWarhorse(horseMat, maneMat, hoofMat, leatherMat, brassMat, steelMat, clothMat, facingMat);
  root.add(horse.horseBody);

  // --- MOUNTED SCULPTED RIDER ---
  const rider = buildSculptedHumanBody(
    coatMat,
    facingMat,
    trouserMat,
    leatherMat,
    skinMat,
    hairMat,
    brassMat,
    true,
    subtype === 'cuirassier' || subtype === 'hussar',
    0.42,
  );
  rider.pelvis.position.set(0, 0.46, 0.01);
  horse.horseBody.add(rider.pelvis);

  let pennant: THREE.Mesh | undefined;
  const weaponPivot = new THREE.Group();
  rider.spine.add(weaponPivot);

  if (subtype === 'cuirassier') {
    // Sculpted burnished steel pear-shaped cuirass (breastplate + backplate + fauld skirt + red wool edge trim!)
    const cuirassGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0.0),
        new THREE.Vector2(0.195, 0.015),  // flared waist fauld rim
        new THREE.Vector2(0.18, 0.06),
        new THREE.Vector2(0.205, 0.2),
        new THREE.Vector2(0.232, 0.34),   // broad chest swell
        new THREE.Vector2(0.214, 0.44),
        new THREE.Vector2(0.125, 0.475),
        new THREE.Vector2(0.001, 0.478),
      ],
      32,
    );
    cuirassGeo.scale(1.06, 1, 0.78);
    const cuirass = new THREE.Mesh(cuirassGeo, steelMat);
    cuirass.position.set(0, 0.02, 0.005);
    cuirass.castShadow = true;
    rider.spine.add(cuirass);

    // Subtle red cloth lining trim hugging bottom & neck edges of steel cuirass
    const lowerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.012, 8, 30), facingMat);
    lowerTrim.rotation.x = Math.PI / 2;
    lowerTrim.scale.set(1.06, 0.79, 1);
    lowerTrim.position.set(0, 0.036, 0.005);
    rider.spine.add(lowerTrim);

    // Brass shoulder scale straps & domed cuirass rivets
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.24), brassMat);
      strap.position.set(s * 0.125, 0.47, 0.0);
      rider.spine.add(strap);
      for (let b = 0; b < 5; b++) {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), brassMat);
        rivet.position.set(s * (0.145 + (b === 3 ? 0.02 : 0)), 0.09 + b * 0.08, 0.125);
        rider.spine.add(rivet);
      }
      const ep = createEpaulette(brassMat, facingMat, s as -1 | 1);
      ep.position.set(s * 0.205, 0.465, 0.0);
      rider.spine.add(ep);
    }

    // Classic Napoleon: Total War crested steel helmet with fur turban, brass comb, chinscales & flowing multi-strand horsehair mane!
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.126, 28, 22), steelMat);
    helm.position.set(0, 0.155, 0);
    helm.castShadow = true;
    rider.head.add(helm);

    const furTex = createFurTexture(0x2a1f16);
    track(furTex.map); track(furTex.bumpMap);
    const turbanMat = track(new THREE.MeshStandardMaterial({ map: furTex.map, bumpMap: furTex.bumpMap, bumpScale: 0.02, roughness: 0.88 }));
    const turbanBand = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.028, 12, 28), turbanMat);
    turbanBand.rotation.x = Math.PI / 2;
    turbanBand.position.set(0, 0.165, 0.0);
    rider.head.add(turbanBand);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.136, 0.014, 24, 1, false, -0.95, 1.9), steelMat);
    visor.position.set(0, 0.135, 0.055);
    visor.rotation.x = 0.28;
    rider.head.add(visor);
    const visorRim = new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.005, 8, 20, 1.9), brassMat);
    visorRim.rotation.set(Math.PI / 2 + 0.28, 0, -0.95);
    visorRim.position.set(0, 0.135, 0.055);
    rider.head.add(visorRim);

    // Sculpted curving brass comb sweeping over the helmet crest!
    const combShape = new THREE.Shape();
    combShape.moveTo(-0.14, 0);
    combShape.quadraticCurveTo(-0.08, 0.16, 0.06, 0.14);
    combShape.quadraticCurveTo(0.13, 0.1, 0.11, 0);
    combShape.closePath();
    const combGeo = new THREE.ExtrudeGeometry(combShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3 });
    combGeo.translate(0, 0, -0.018);
    combGeo.rotateY(Math.PI / 2);
    const comb = new THREE.Mesh(combGeo, brassMat);
    comb.position.set(0, 0.22, -0.01);
    comb.castShadow = true;
    rider.head.add(comb);

    // Red/white crest plume tucked beside comb
    const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.16, 8, 12), track(new THREE.MeshStandardMaterial({ color: spec.plumeTop, roughness: 0.85 })));
    plume.position.set(-0.065, 0.34, 0.06);
    plume.rotation.z = 0.14;
    rider.head.add(plume);

    // Brass chinscales hugging cheeks
    const chinScale = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.01, 8, 22, Math.PI), brassMat);
    chinScale.position.set(0, 0.105, 0.012);
    chinScale.rotation.set(0.32, 0, Math.PI);
    rider.head.add(chinScale);

    // Cascading multi-strand horsehair helmet tail!
    rider.head.add(
      createHairStrandGroup(
        [
          { radius: 0.032, points: [new THREE.Vector3(0, 0.26, -0.14), new THREE.Vector3(0, 0.12, -0.22), new THREE.Vector3(0, -0.14, -0.24)] },
          { radius: 0.024, points: [new THREE.Vector3(-0.025, 0.25, -0.14), new THREE.Vector3(-0.04, 0.08, -0.21), new THREE.Vector3(-0.03, -0.13, -0.23)] },
          { radius: 0.024, points: [new THREE.Vector3(0.025, 0.25, -0.14), new THREE.Vector3(0.04, 0.08, -0.21), new THREE.Vector3(0.03, -0.13, -0.23)] },
        ],
        maneMat,
        12,
        8,
      ),
    );

    // Heavy tapered straight pallasch sword with 3-bar brass basket hilt!
    const blade = new THREE.Mesh(createSaberBladeGeometry(1.06, false), steelMat);
    blade.position.set(0, 0.0, 0.08);
    blade.castShadow = true;
    weaponPivot.add(blade);
    const guard = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12).scale(0.8, 1.0, 1.15), brassMat);
    guard.position.set(0, 0, 0.06);
    weaponPivot.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.16, 12), leatherMat);
    grip.rotation.x = Math.PI / 2;
    weaponPivot.add(grip);
  } else if (subtype === 'hussar') {
    // Richly braided dolman chest + fur-trimmed pelisse slung cleanly over left shoulder!
    for (let r = 0; r < 6; r++) {
      const braid = new THREE.Mesh(new THREE.TorusGeometry(0.165 + r * 0.008, 0.0075, 8, 22, Math.PI * 0.65), brassMat);
      braid.rotation.set(Math.PI / 2, 0, Math.PI * 0.18);
      braid.scale.set(1.0, 0.88, 1);
      braid.position.set(0, 0.12 + r * 0.052, 0.025);
      rider.spine.add(braid);
    }
    const furTex = createFurTexture(0x28211b);
    track(furTex.map); track(furTex.bumpMap);
    const furMat = track(new THREE.MeshStandardMaterial({ map: furTex.map, bumpMap: furTex.bumpMap, bumpScale: 0.024, roughness: 0.94 }));
    const pelisse = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.25, 12, 18).scale(0.7, 1, 1.2), coatMat);
    pelisse.position.set(0.228, 0.28, -0.055);
    pelisse.rotation.set(0.18, 0.22, 0.16);
    pelisse.castShadow = true;
    rider.spine.add(pelisse);
    const furTrim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 10, 20), furMat);
    furTrim.position.set(0.228, 0.435, -0.045);
    furTrim.rotation.set(Math.PI / 2 - 0.18, 0.2, 0);
    rider.spine.add(furTrim);

    // Tall kolpak fur busby + softly curved drooping felt bag!
    const busby = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.118, 0.25, 28), furMat);
    busby.position.set(0, 0.27, 0);
    busby.castShadow = true;
    rider.head.add(busby);
    const bagCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.34, 0),
      new THREE.Vector3(0.14, 0.27, 0),
      new THREE.Vector3(0.18, 0.14, 0.01),
    ]);
    const bag = new THREE.Mesh(new THREE.TubeGeometry(bagCurve, 12, 0.044, 10, false), facingMat);
    rider.head.add(bag);
    const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 8, 12), track(new THREE.MeshStandardMaterial({ color: spec.plumeTop, roughness: 0.85 })));
    plume.position.set(-0.02, 0.47, 0.095);
    rider.head.add(plume);

    // Curved light cavalry saber with brass D-guard!
    const blade = new THREE.Mesh(createSaberBladeGeometry(0.96, true), steelMat);
    blade.position.set(0, 0.0, 0.07);
    blade.castShadow = true;
    weaponPivot.add(blade);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0085, 8, 18, Math.PI), brassMat);
    guard.rotation.y = Math.PI / 2;
    guard.position.set(0, -0.01, 0.04);
    weaponPivot.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.15, 10), leatherMat);
    grip.rotation.x = Math.PI / 2;
    weaponPivot.add(grip);
  } else if (subtype === 'lancer') {
    // Polish square-top czapka helmet with brass sunplate & bullion epaulettes!
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.115, 0.145, 24), leatherMat);
    crown.position.set(0, 0.22, 0);
    rider.head.add(crown);
    const plate = new THREE.Mesh(new THREE.CircleGeometry(0.058, 18), brassMat);
    plate.position.set(0, 0.22, 0.124);
    rider.head.add(plate);
    const squareTop = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.096, 0.245), facingMat);
    squareTop.position.set(0, 0.35, 0);
    squareTop.rotation.y = Math.PI / 4;
    squareTop.castShadow = true;
    rider.head.add(squareTop);
    const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.145, 8, 12), track(new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.85 })));
    plume.position.set(0, 0.47, 0.1);
    rider.head.add(plume);

    for (const s of [-1, 1]) {
      const ep = createEpaulette(brassMat, facingMat, s as -1 | 1);
      ep.position.set(s * 0.21, 0.465, 0.0);
      rider.spine.add(ep);
    }

    // Long ashwood lance with swallowtail faction pennant attached flush onto the shaft!
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 2.75, 16), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 1.0);
    shaft.castShadow = true;
    weaponPivot.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.28, 8), steelMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 2.48);
    weaponPivot.add(tip);

    const penShape = new THREE.Shape();
    penShape.moveTo(0, 0);
    penShape.lineTo(0.64, -0.05);
    penShape.lineTo(0.46, -0.14);
    penShape.lineTo(0.64, -0.23);
    penShape.lineTo(0, -0.21);
    penShape.closePath();
    const penGeo = new THREE.ShapeGeometry(penShape);
    penGeo.rotateY(Math.PI / 2);
    pennant = new THREE.Mesh(
      penGeo,
      track(new THREE.MeshStandardMaterial({ color: fPal.banner, side: THREE.DoubleSide, roughness: 0.78 })),
    );
    pennant.position.set(0, 0, 2.34);
    weaponPivot.add(pennant);
  } else {
    // General / Marshal: sculpted velvet bicorne en bataille, fringed gold epaulettes, sash & Marshal's baton!
    const hatShape = new THREE.Shape();
    hatShape.moveTo(-0.25, 0);
    hatShape.quadraticCurveTo(0, 0.25, 0.25, 0);
    hatShape.quadraticCurveTo(0, 0.055, -0.25, 0);
    const hatGeo = new THREE.ExtrudeGeometry(hatShape, { depth: 0.092, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.013, bevelSegments: 4 });
    hatGeo.translate(0, 0, -0.046);
    const bicorne = new THREE.Mesh(hatGeo, leatherMat);
    bicorne.position.set(0, 0.165, 0.0);
    bicorne.castShadow = true;
    rider.head.add(bicorne);
    const innerCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.112, 0.125, 22), leatherMat);
    innerCrown.position.set(0, 0.185, 0);
    rider.head.add(innerCrown);
    const cockade = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 18), facingMat);
    cockade.rotation.x = Math.PI / 2;
    cockade.position.set(0, 0.245, 0.064);
    rider.head.add(cockade);
    const goldLoop = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.078, 0.012), brassMat);
    goldLoop.position.set(0.012, 0.215, 0.068);
    goldLoop.rotation.z = -0.35;
    rider.head.add(goldLoop);
    const whitePlume = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.15, 8, 12), track(new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.85 })));
    whitePlume.position.set(-0.04, 0.35, 0.02);
    whitePlume.rotation.z = 0.35;
    rider.head.add(whitePlume);

    for (const s of [-1, 1]) {
      const ep = createEpaulette(brassMat, coatMat, s as -1 | 1);
      ep.position.set(s * 0.21, 0.468, 0.0);
      rider.spine.add(ep);
    }

    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.44, 16), brassMat);
    baton.rotation.x = Math.PI / 2;
    baton.position.set(0, 0, 0.12);
    weaponPivot.add(baton);
  }

  if (spec.isOttoman && subtype === 'hussar') {
    const tTex = track(createTurbanStripeTexture());
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.038, 12, 26), track(new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.86 })));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.21, 0);
    rider.head.add(ring);
  }

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
  };

  return {
    root,
    horseBody: horse.horseBody,
    horseNeck: horse.horseNeck,
    horseTail: horse.horseTail,
    legs: horse.legs,
    riderPelvis: rider.pelvis,
    riderSpine: rider.spine,
    riderHead: rider.head,
    leftShoulder: rider.leftShoulder,
    leftElbow: rider.leftElbow,
    rightShoulder: rider.rightShoulder,
    rightElbow: rider.rightElbow,
    weaponPivot,
    reinHoldPoint: horse.reinHoldPoint,
    pennant,
    dispose,
  };
}

export function applyCavalryAnimation(
  rig: CavalryRig,
  subtype: CavalrySubtype,
  anim: CavalryAnim,
  t: number,
  dt: number,
  snap = false,
): { hoofTriggered: boolean; attackTriggered: boolean; snortTriggered: boolean } {
  const k = 12;
  const d = (curr: number, target: number, rate = k) => (snap ? target : THREE.MathUtils.damp(curr, target, rate, dt));

  let bodyY = 1.32;
  let bodyPitch = 0;
  let neckPitch = 0;
  let legAmp = 0.035;
  let speed = 1.8;
  let riderLean = 0.04;
  let riderTwist = 0;
  let wPos: [number, number, number] = [-0.28, 0.28, 0.22];
  let wRot: [number, number, number] = [-0.75, 0.08, 0];
  let hoofTriggered = false;
  let attackTriggered = false;
  let snortTriggered = false;

  if (anim === 'idle') {
    neckPitch = Math.sin(t * 1.4) * 0.045;
    if (subtype === 'lancer') {
      wPos = [-0.28, 0.02, 0.14];
      wRot = [-1.42, 0.04, 0];
    } else if (subtype === 'general') {
      wPos = [-0.28, 0.26, 0.28];
      wRot = [-0.28, 0.05, 0];
    }
  } else if (anim === 'trot') {
    speed = 6.2;
    legAmp = 0.44;
    bodyY = 1.32 + Math.abs(Math.sin(t * speed)) * 0.07;
    neckPitch = Math.sin(t * speed) * 0.075;
    riderLean = 0.1;
    wPos = [-0.28, 0.3, 0.2];
    wRot = subtype === 'lancer' ? [-1.32, 0, 0] : [-0.65, 0.1, 0];
    const p = (t * speed) % Math.PI;
    if (p < 0.22) hoofTriggered = true;
  } else if (anim === 'gallop') {
    speed = 10.5;
    legAmp = 0.72;
    bodyY = 1.34 + Math.sin(t * speed) * 0.11;
    bodyPitch = Math.cos(t * speed) * 0.12;
    neckPitch = -0.08 + Math.sin(t * speed) * 0.12;
    riderLean = 0.28;
    wPos = [-0.28, 0.34, 0.24];
    wRot = subtype === 'lancer' ? [-0.35, 0.04, 0] : [-0.32, 0.12, 0];
    const p = (t * speed) % (Math.PI * 2);
    if (p < 0.28) hoofTriggered = true;
  } else if (anim === 'charge') {
    speed = 12.2;
    legAmp = 0.85;
    bodyY = 1.36 + Math.sin(t * speed) * 0.13;
    bodyPitch = Math.cos(t * speed) * 0.15;
    neckPitch = 0.12;
    riderLean = 0.42;
    wPos = [-0.24, 0.24, 0.34];
    wRot = subtype === 'lancer' ? [0.04, 0.0, 0] : subtype === 'general' ? [-0.08, 0, 0] : [-0.06, 0.0, 0];
    const p = (t * speed) % (Math.PI * 2);
    if (p < 0.32) hoofTriggered = true;
  } else if (anim === 'attack') {
    // Thunderous galloping lunge + sweeping overhead sword slash (or couched lance thrust!)
    speed = 11.4;
    legAmp = 0.8;
    bodyY = 1.35 + Math.sin(t * speed) * 0.12;
    bodyPitch = Math.cos(t * speed) * 0.13;
    neckPitch = 0.08 + Math.sin(t * speed) * 0.08;
    const gPhase = (t * speed) % (Math.PI * 2);
    if (gPhase < 0.3) hoofTriggered = true;

    const cycle = t % 1.45;
    if (subtype === 'lancer') {
      if (cycle < 0.45) {
        // Draw back & aim
        const p = THREE.MathUtils.smoothstep(cycle, 0, 0.45);
        riderLean = 0.28 - p * 0.08;
        riderTwist = p * 0.28;
        wPos = [-0.26, 0.24 + p * 0.06, 0.18 - p * 0.26];
        wRot = [0.06, -0.05 * p, 0];
      } else if (cycle < 0.72) {
        // Explosive forward couched thrust!
        const p = THREE.MathUtils.smoothstep(cycle, 0.45, 0.72);
        riderLean = 0.2 + p * 0.34;
        riderTwist = 0.28 - p * 0.56;
        wPos = [-0.22, 0.3 - p * 0.04, -0.08 + p * 0.72];
        wRot = [0.02, 0.04, 0];
        if (cycle > 0.47 && cycle < 0.56) attackTriggered = true;
      } else {
        // Retract cleanly to ready guard
        const p = THREE.MathUtils.smoothstep(cycle, 0.72, 1.45);
        riderLean = 0.54 - p * 0.26;
        riderTwist = -0.28 + p * 0.28;
        wPos = [-0.22 - p * 0.04, 0.26, 0.64 - p * 0.46];
        wRot = [0.02 + p * 0.04, 0.04 - p * 0.04, 0];
      }
    } else {
      // Saber / Pallasch / Marshal's Baton: high overhead cock -> brutal downward diagonal slash -> recover!
      if (cycle < 0.48) {
        const p = THREE.MathUtils.smoothstep(cycle, 0, 0.48);
        riderLean = 0.22 - p * 0.14;
        riderTwist = p * 0.46;
        wPos = [-0.34 - p * 0.12, 0.32 + p * 0.34, 0.16 - p * 0.22];
        wRot = [-1.35 - p * 0.45, 0.18 * p, -0.35 * p];
      } else if (cycle < 0.78) {
        const p = THREE.MathUtils.smoothstep(cycle, 0.48, 0.78);
        riderLean = 0.08 + p * 0.44;
        riderTwist = 0.46 - p * 0.94;
        wPos = [-0.46 + p * 0.54, 0.66 - p * 0.56, -0.06 + p * 0.62];
        wRot = [-1.8 + p * 2.35, 0.18 - p * 0.58, -0.35 + p * 0.85];
        if (cycle > 0.5 && cycle < 0.62) attackTriggered = true;
      } else {
        const p = THREE.MathUtils.smoothstep(cycle, 0.78, 1.45);
        riderLean = 0.52 - p * 0.3;
        riderTwist = -0.48 + p * 0.48;
        wPos = [0.08 - p * 0.42, 0.1 + p * 0.22, 0.56 - p * 0.4];
        wRot = [0.55 - p * 1.15, -0.4 + p * 0.48, 0.5 - p * 0.5];
      }
    }
  } else if (anim === 'rear') {
    const r = Math.sin(t * 2.2) * 0.5 + 0.5;
    bodyY = 1.32 + r * 0.48;
    bodyPitch = -0.45 * r - 0.15;
    neckPitch = -0.18;
    riderLean = -0.16 * r + 0.15;
    legAmp = 0.65;
    speed = 4.2;
    wPos = [-0.28, 0.62, 0.14];
    wRot = [-1.18, 0.15, 0];
    if (r > 0.94) snortTriggered = true;
  }

  rig.horseBody.position.y = d(rig.horseBody.position.y, bodyY);
  rig.horseBody.rotation.x = d(rig.horseBody.rotation.x, bodyPitch);
  rig.horseNeck.rotation.x = d(rig.horseNeck.rotation.x, neckPitch);
  rig.horseTail.rotation.x =
    Math.sin(t * (speed * 0.6)) * 0.16 + (anim === 'charge' || anim === 'gallop' || anim === 'attack' ? 0.36 : 0.04);
  rig.riderSpine.rotation.x = d(rig.riderSpine.rotation.x, riderLean, anim === 'attack' ? 16 : k);
  rig.riderSpine.rotation.y = d(rig.riderSpine.rotation.y, riderTwist, anim === 'attack' ? 16 : k);

  // Articulated 3-joint equine leg kinematics: upper shoulder/hip -> knee/hock -> responsive fetlock/ankle!
  rig.legs.forEach((leg) => {
    const phase =
      anim === 'gallop' || anim === 'charge' || anim === 'attack'
        ? (leg.front ? 0 : Math.PI * 0.78) + (leg.side === 1 ? 0 : 0.36)
        : (leg.front ? 0 : Math.PI) + (leg.side === 1 ? 0 : Math.PI);

    const s = Math.sin(t * speed + phase);
    const c = Math.cos(t * speed + phase); // >0 moving backward (pushing ground), <0 swinging forward (air)

    if (anim === 'rear' && leg.front) {
      const paw = Math.sin(t * speed + phase);
      leg.upper.rotation.x = d(leg.upper.rotation.x, -0.98 + paw * 0.34);
      leg.lower.rotation.x = d(leg.lower.rotation.x, 0.85 + Math.max(0, -paw) * 0.45);
      // Graceful hanging flexed ankles in the air when rearing
      leg.ankle.rotation.x = d(leg.ankle.rotation.x, 0.58 + paw * 0.25);
    } else if (anim === 'idle') {
      leg.upper.rotation.x = d(leg.upper.rotation.x, s * legAmp);
      leg.lower.rotation.x = d(leg.lower.rotation.x, leg.front ? 0.04 : -0.1);
      leg.ankle.rotation.x = d(leg.ankle.rotation.x, leg.front ? -0.04 : 0.08);
    } else {
      const wave = s * legAmp;
      leg.upper.rotation.x = d(leg.upper.rotation.x, wave);

      const swingLift = Math.max(0, -c); // 0..1 while leg is lifted & cycling forward
      const stanceLoad = Math.max(0, c); // 0..1 while hoof supports weight on ground

      if (leg.front) {
        // Front knee bends BACK (+X) strongly during swing lift, straightens cleanly on stance
        const kneeTarget = 0.06 + swingLift * (legAmp * 1.15);
        leg.lower.rotation.x = d(leg.lower.rotation.x, kneeTarget, 16);
        // Responsive ankle/fetlock: tucks crisply back in the air (+X), cushions forward (-X) under landing weight!
        const ankleTarget = swingLift * 0.72 - stanceLoad * 0.28;
        leg.ankle.rotation.x = d(leg.ankle.rotation.x, ankleTarget, 18);
      } else {
        // Hind hock naturally sits slightly forward (-X), flexes deep under belly during reach, extends back pushing off
        const hockTarget = -0.18 - swingLift * (legAmp * 0.92) + stanceLoad * 0.24;
        leg.lower.rotation.x = d(leg.lower.rotation.x, hockTarget, 16);
        // Responsive hind fetlock snaps back on push-off and yields on landing!
        const ankleTarget = swingLift * 0.58 - stanceLoad * 0.34;
        leg.ankle.rotation.x = d(leg.ankle.rotation.x, ankleTarget, 18);
      }
    }
  });

  const wRate = anim === 'attack' ? 20 : k;
  rig.weaponPivot.position.set(
    d(rig.weaponPivot.position.x, wPos[0], wRate),
    d(rig.weaponPivot.position.y, wPos[1], wRate),
    d(rig.weaponPivot.position.z, wPos[2], wRate),
  );
  rig.weaponPivot.rotation.set(
    d(rig.weaponPivot.rotation.x, wRot[0], wRate),
    d(rig.weaponPivot.rotation.y, wRot[1], wRate),
    d(rig.weaponPivot.rotation.z, wRot[2], wRate),
  );
  if (rig.pennant) {
    rig.pennant.rotation.y = Math.sin(t * (anim === 'attack' ? 14 : 8.0)) * (anim === 'attack' ? 0.28 : 0.18);
  }

  // Exact 2-bone IK: left hand locked to leather reins, right hand grips saber/lance/baton!
  rig.root.updateMatrixWorld(true);
  toLocal(rig.reinHoldPoint, rig.riderSpine, _tL);
  toLocal(rig.weaponPivot, rig.riderSpine, _tR);
  solveArmIK(rig.leftShoulder, rig.leftElbow, _tL, _poleL, ARM_UPPER_LEN, ARM_FORE_LEN);
  solveArmIK(rig.rightShoulder, rig.rightElbow, _tR, _poleR, ARM_UPPER_LEN, ARM_FORE_LEN);

  return { hoofTriggered, attackTriggered, snortTriggered };
}

// --- HIGH-POLY 12-PDR ARTILLERY & 2 IK-DRIVEN SCULPTED CREWMEN ---

function buildSpokedWheel(woodMat: THREE.Material, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.048, 16, 36), woodMat);
  rim.rotation.y = Math.PI / 2;
  rim.castShadow = true;
  g.add(rim);

  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.018, 12, 36), ironMat);
  tire.rotation.y = Math.PI / 2;
  g.add(tire);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 24), woodMat);
  hub.rotation.z = Math.PI / 2;
  hub.castShadow = true;
  g.add(hub);

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 16), ironMat);
  hubCap.rotation.z = Math.PI / 2;
  g.add(hubCap);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.32, 12), woodMat);
    spoke.rotation.x = a;
    spoke.castShadow = true;
    g.add(spoke);
  }
  return g;
}

export function buildArtilleryModel(faction: FactionId): ArtilleryRig {
  const spec = UNIFORM_SPECS[faction];
  const fPal = FACTION_PALETTES[faction];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const woodHex = faction === 'france' ? 0x5c6642 : faction === 'britain' ? 0x5d6d7a : faction === 'austria' ? 0x99793a : 0x574836;
  const woodTex = createWoodGrainTexture(woodHex, 2, 1);
  track(woodTex.map); track(woodTex.bumpMap);
  const woodMat = track(new THREE.MeshStandardMaterial({ map: woodTex.map, bumpMap: woodTex.bumpMap, bumpScale: 0.01, roughness: 0.7 }));
  const staffWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x704724, roughness: 0.62 }));
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.4, metalness: 0.85 }));
  const bronzeTex = track(createBrushedMetalTexture(0xb99044));
  const bronzeMat = track(new THREE.MeshStandardMaterial({ map: bronzeTex, roughness: 0.24, metalness: 0.92 }));
  const woolMat = track(new THREE.MeshStandardMaterial({ color: spec.coat, roughness: 0.82 }));
  const facingMat = track(new THREE.MeshStandardMaterial({ color: spec.facing, roughness: 0.78 }));
  const trouserMat = track(new THREE.MeshStandardMaterial({ color: spec.trouser, roughness: 0.84 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.44 }));
  const faceTex = track(createSculptedFaceTexture(spec.skin));
  const skinMat = track(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.58 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.84 }));
  const feltMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.85 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: spec.brass, roughness: 0.22, metalness: 0.92 }));
  const spongeMat = track(new THREE.MeshStandardMaterial({ color: 0xe2dac8, roughness: 0.96 }));

  const root = new THREE.Group();
  const carriage = new THREE.Group();
  root.add(carriage);

  const axle = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.14), woodMat);
  axle.position.set(0, 0.72, 0.12);
  axle.castShadow = true;
  carriage.add(axle);

  const wheelL = buildSpokedWheel(woodMat, ironMat);
  wheelL.position.set(0.76, 0.72, 0.12);
  carriage.add(wheelL);

  const wheelR = buildSpokedWheel(woodMat, ironMat);
  wheelR.position.set(-0.76, 0.72, 0.12);
  carriage.add(wheelR);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 2.25), woodMat);
    cheek.position.set(s * 0.22, 0.66, -0.78);
    cheek.rotation.x = 0.28;
    cheek.castShadow = true;
    carriage.add(cheek);
  }
  const trailBox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.34), woodMat);
  trailBox.position.set(0, 0.74, -0.35);
  trailBox.castShadow = true;
  carriage.add(trailBox);

  const barrelPivot = new THREE.Group();
  barrelPivot.position.set(0, 0.96, 0.14);
  carriage.add(barrelPivot);

  const bPts = [
    new THREE.Vector2(0.001, -0.98),
    new THREE.Vector2(0.065, -0.96),
    new THREE.Vector2(0.04, -0.88),
    new THREE.Vector2(0.145, -0.84),
    new THREE.Vector2(0.165, -0.78),
    new THREE.Vector2(0.142, -0.15),
    new THREE.Vector2(0.155, -0.12),
    new THREE.Vector2(0.126, 0.45),
    new THREE.Vector2(0.138, 0.48),
    new THREE.Vector2(0.104, 1.15),
    new THREE.Vector2(0.132, 1.24),
    new THREE.Vector2(0.095, 1.28),
    new THREE.Vector2(0.056, 1.28),
    new THREE.Vector2(0.056, 1.05),
    new THREE.Vector2(0.001, 1.05),
  ];
  const barrelGeo = new THREE.LatheGeometry(bPts, 36);
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, bronzeMat);
  barrel.castShadow = true;
  barrelPivot.add(barrel);

  const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.62, 18), bronzeMat);
  trunnion.rotation.z = Math.PI / 2;
  trunnion.position.set(0, -0.02, -0.02);
  barrelPivot.add(trunnion);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, 1.32);
  barrelPivot.add(muzzlePoint);

  const ventPoint = new THREE.Object3D();
  ventPoint.position.set(0, 0.145, -0.68);
  barrelPivot.add(ventPoint);

  for (let i = 0; i < 4; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), ironMat);
    ball.position.set(-0.98 + (i % 2) * 0.15, 0.072, -0.95 + Math.floor(i / 2) * 0.15);
    ball.castShadow = true;
    root.add(ball);
  }
  const topBall = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), ironMat);
  topBall.position.set(-0.905, 0.18, -0.875);
  root.add(topBall);

  // Crewman 1: Loader (positioned right alongside muzzle so BOTH hands comfortably wrap the rammer shaft!)
  const loaderBody = buildSculptedHumanBody(woolMat, facingMat, trouserMat, bootMat, skinMat, hairMat, brassMat, false, true, 0.42);
  loaderBody.pelvis.position.set(-0.44, 0.94, 1.72);
  loaderBody.pelvis.rotation.y = Math.PI * 0.48;
  root.add(loaderBody.pelvis);
  const loaderShako = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.112, 0.21, 26), feltMat);
  loaderShako.position.set(0, 0.27, 0);
  loaderBody.head.add(loaderShako);
  const lPlume = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), track(new THREE.MeshStandardMaterial({ color: fPal.banner })));
  lPlume.position.set(0, 0.4, 0.1);
  loaderBody.head.add(lPlume);

  const rammerGroup = new THREE.Group();
  root.add(rammerGroup);
  const ramStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.72, 14), staffWoodMat);
  ramStaff.rotation.x = Math.PI / 2;
  ramStaff.castShadow = true;
  rammerGroup.add(ramStaff);
  const spongeHead = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.24, 18), spongeMat);
  spongeHead.rotation.x = Math.PI / 2;
  spongeHead.position.z = -0.88;
  rammerGroup.add(spongeHead);

  const rammerHandL = new THREE.Object3D();
  rammerHandL.position.set(0, 0, -0.18);
  rammerGroup.add(rammerHandL);
  const rammerHandR = new THREE.Object3D();
  rammerHandR.position.set(0, 0, 0.24);
  rammerGroup.add(rammerHandR);

  // Crewman 2: Gunner (rear-right beside breech with linstock firing vent!)
  const gunnerBody = buildSculptedHumanBody(woolMat, facingMat, trouserMat, bootMat, skinMat, hairMat, brassMat, false, false, 0.42);
  gunnerBody.pelvis.position.set(0.58, 0.94, -0.58);
  gunnerBody.pelvis.rotation.y = -Math.PI * 0.56;
  root.add(gunnerBody.pelvis);
  const gunnerShako = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.112, 0.21, 26), feltMat);
  gunnerShako.position.set(0, 0.27, 0);
  gunnerBody.head.add(gunnerShako);

  const linstockGroup = new THREE.Group();
  root.add(linstockGroup);
  const linPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.15, 12), staffWoodMat);
  linPole.rotation.x = Math.PI / 2;
  linstockGroup.add(linPole);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), track(new THREE.MeshBasicMaterial({ color: 0xff9a36 })));
  ember.position.z = 0.58;
  linstockGroup.add(ember);
  const linstockHandR = new THREE.Object3D();
  linstockHandR.position.set(0, 0, -0.3);
  linstockGroup.add(linstockHandR);

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
  };

  return {
    root,
    carriage,
    barrelPivot,
    wheelL,
    wheelR,
    rammerGroup,
    rammerHandL,
    rammerHandR,
    linstockGroup,
    linstockHandR,
    muzzlePoint,
    ventPoint,
    loader: {
      root: loaderBody.pelvis,
      spine: loaderBody.spine,
      leftShoulder: loaderBody.leftShoulder,
      leftElbow: loaderBody.leftElbow,
      rightShoulder: loaderBody.rightShoulder,
      rightElbow: loaderBody.rightElbow,
    },
    gunner: {
      root: gunnerBody.pelvis,
      spine: gunnerBody.spine,
      leftShoulder: gunnerBody.leftShoulder,
      leftElbow: gunnerBody.leftElbow,
      rightShoulder: gunnerBody.rightShoulder,
      rightElbow: gunnerBody.rightElbow,
    },
    dispose,
  };
}

export function applyArtilleryAnimation(
  rig: ArtilleryRig,
  anim: ArtilleryAnim,
  t: number,
  dt: number,
  snap = false,
): { fireTriggered: boolean; sparkTriggered: boolean; loadThumpTriggered: boolean } {
  const d = (c: number, tgt: number, k = 10) => (snap ? tgt : THREE.MathUtils.damp(c, tgt, k, dt));
  let fireTriggered = false;
  let sparkTriggered = false;
  let loadThumpTriggered = false;

  let carriageZ = 0;
  let elevX = -0.06;
  let ramPos: [number, number, number] = [-0.28, 1.12, 1.56];
  let ramRot: [number, number, number] = [-1.18, 0.08, 0];
  let linPos: [number, number, number] = [0.46, 1.05, -0.58];
  let linRot: [number, number, number] = [-0.85, -0.45, 0];

  if (anim === 'idle') {
    ramPos = [-0.3, 1.16, 1.54];
    ramRot = [-1.12, 0.14, 0];
    linPos = [0.48, 1.12, -0.58];
    linRot = [-0.85, -0.4, 0];
  } else if (anim === 'load') {
    const wave = Math.sin(t * 4.2);
    const thrust = wave * 0.24;
    if (wave < -0.92) loadThumpTriggered = true;
    ramPos = [0.0, 1.04, 1.72 + thrust];
    ramRot = [0.04, 0.0, 0];
    linPos = [0.46, 1.12, -0.58];
    linRot = [-0.85, -0.4, 0];
  } else if (anim === 'aim') {
    elevX = -0.06 + Math.sin(t * 2.2) * 0.14;
    ramPos = [-0.3, 1.16, 1.54];
    ramRot = [-1.12, 0.14, 0];
    linPos = [0.42, 1.1, -0.58];
    linRot = [-0.25, -0.65, 0];
  } else if (anim === 'fire') {
    const phase = t % 2.4;
    if (phase < 0.42) {
      const p = THREE.MathUtils.smoothstep(phase, 0.06, 0.38);
      linPos = [0.36 - p * 0.14, 1.2 - p * 0.06, -0.58 - p * 0.08];
      linRot = [0.16 * p, -1.15, 0];
      if (phase > 0.28 && phase < 0.42) sparkTriggered = true;
    } else if (phase < 1.08) {
      const f = (phase - 0.42) / 0.66;
      carriageZ = -Math.sin(f * Math.PI) * 0.65;
      elevX = -0.06 - Math.sin(f * Math.PI) * 0.13;
      if (phase >= 0.42 && phase < 0.56) fireTriggered = true;
      linPos = [0.44, 1.18, -0.62];
      linRot = [-0.45, -0.85, 0];
    } else {
      carriageZ = 0;
      linPos = [0.48, 1.12, -0.6];
      linRot = [-0.65, -0.65, 0];
    }
    ramPos = [-0.3, 1.16, 1.54];
    ramRot = [-1.12, 0.14, 0];
  }

  rig.carriage.position.z = d(rig.carriage.position.z, carriageZ, 16);
  rig.wheelL.rotation.x = rig.carriage.position.z / 0.7;
  rig.wheelR.rotation.x = rig.carriage.position.z / 0.7;
  rig.barrelPivot.rotation.x = d(rig.barrelPivot.rotation.x, elevX);

  rig.rammerGroup.position.set(
    d(rig.rammerGroup.position.x, ramPos[0]),
    d(rig.rammerGroup.position.y, ramPos[1]),
    d(rig.rammerGroup.position.z, ramPos[2]),
  );
  rig.rammerGroup.rotation.set(
    d(rig.rammerGroup.rotation.x, ramRot[0]),
    d(rig.rammerGroup.rotation.y, ramRot[1]),
    d(rig.rammerGroup.rotation.z, ramRot[2]),
  );
  rig.linstockGroup.position.set(
    d(rig.linstockGroup.position.x, linPos[0]),
    d(rig.linstockGroup.position.y, linPos[1]),
    d(rig.linstockGroup.position.z, linPos[2]),
  );
  rig.linstockGroup.rotation.set(
    d(rig.linstockGroup.rotation.x, linRot[0]),
    d(rig.linstockGroup.rotation.y, linRot[1]),
    d(rig.linstockGroup.rotation.z, linRot[2]),
  );

  rig.root.updateMatrixWorld(true);

  toLocal(rig.rammerHandL, rig.loader.spine, _tL);
  toLocal(rig.rammerHandR, rig.loader.spine, _tR);
  solveArmIK(rig.loader.leftShoulder, rig.loader.leftElbow, _tL, _poleL, ARM_UPPER_LEN, ARM_FORE_LEN);
  solveArmIK(rig.loader.rightShoulder, rig.loader.rightElbow, _tR, _poleR, ARM_UPPER_LEN, ARM_FORE_LEN);

  _tL.set(0.24, -0.05, 0.04);
  toLocal(rig.linstockHandR, rig.gunner.spine, _tR);
  solveArmIK(rig.gunner.leftShoulder, rig.gunner.leftElbow, _tL, _poleL, ARM_UPPER_LEN, ARM_FORE_LEN);
  solveArmIK(rig.gunner.rightShoulder, rig.gunner.rightElbow, _tR, _poleR, ARM_UPPER_LEN, ARM_FORE_LEN);

  return { fireTriggered, sparkTriggered, loadThumpTriggered };
}
