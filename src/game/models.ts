import * as THREE from 'three';
import { createFlagTexture } from './textures';
import { FACTION_PALETTES, FactionId, TheaterId } from './types';

export function buildCannonGroup(faction: FactionId): THREE.Group {
  const group = new THREE.Group();
  const palette = FACTION_PALETTES[faction];

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4228, roughness: 0.88, metalness: 0.05 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.42, metalness: 0.82 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb08b46, roughness: 0.28, metalness: 0.88 });
  const paintMat = new THREE.MeshStandardMaterial({ color: palette.coat === 0x1d3b72 ? 0x5e6b3f : 0x6b675a, roughness: 0.78, metalness: 0.08 });

  // Tapered 12-pdr Gribeauval bronze barrel via LatheGeometry
  const barrelProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.18, 0.14),
    new THREE.Vector2(0.15, 0.52),
    new THREE.Vector2(0.13, 1.05),
    new THREE.Vector2(0.11, 1.55),
    new THREE.Vector2(0.145, 1.66),
    new THREE.Vector2(0.11, 1.72),
    new THREE.Vector2(0.065, 1.72),
    new THREE.Vector2(0.065, 1.55),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelProfile, 14);
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, bronzeMat);
  barrel.position.set(0, 0.72, -0.45);
  barrel.castShadow = true;
  barrel.name = 'barrel';
  group.add(barrel);

  // Split-trail wooden carriage cheek beams
  const cheekGeo = new THREE.BoxGeometry(0.14, 0.26, 1.75);
  const leftCheek = new THREE.Mesh(cheekGeo, paintMat);
  leftCheek.position.set(-0.22, 0.48, -0.4);
  leftCheek.rotation.x = 0.22;
  leftCheek.castShadow = true;
  group.add(leftCheek);

  const rightCheek = new THREE.Mesh(cheekGeo, paintMat);
  rightCheek.position.set(0.22, 0.48, -0.4);
  rightCheek.rotation.x = 0.22;
  rightCheek.castShadow = true;
  group.add(rightCheek);

  // Cross axle & iron hubs
  const axle = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.14), woodMat);
  axle.position.set(0, 0.54, 0.24);
  group.add(axle);

  // Spoked wooden wheels (rim + hub + 6 spokes per wheel)
  const rimGeo = new THREE.TorusGeometry(0.52, 0.055, 8, 16);
  rimGeo.rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.22, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6);

  [-0.58, 0.58].forEach((wx) => {
    const wheel = new THREE.Group();
    wheel.position.set(wx, 0.54, 0.24);
    const rim = new THREE.Mesh(rimGeo, ironMat);
    rim.castShadow = true;
    wheel.add(rim);
    wheel.add(new THREE.Mesh(hubGeo, woodMat));
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, woodMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      wheel.add(spoke);
    }
    group.add(wheel);
  });

  // Ammo chest / limber box behind the carriage
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.36), woodMat);
  chest.position.set(0.7, 0.17, -1.2);
  chest.castShadow = true;
  group.add(chest);

  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.38), ironMat);
  strap.position.set(0.7, 0.32, -1.2);
  group.add(strap);

  return group;
}

export function buildFlagStandard(faction: FactionId): { group: THREE.Group; cloth: THREE.Mesh } {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.75, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.25, metalness: 0.88 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 3.6, 8), poleMat);
  pole.position.y = 1.8;
  pole.castShadow = true;
  group.add(pole);

  // Imperial eagle / finial
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
  finial.position.y = 3.72;
  finial.scale.set(1.3, 0.9, 0.5);
  group.add(finial);

  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), goldMat);
  crossBar.position.y = 3.55;
  group.add(crossBar);

  const flagTex = createFlagTexture(faction);
  const clothGeo = new THREE.PlaneGeometry(1.42, 0.96, 6, 3);
  clothGeo.translate(0.71, 0, 0);
  const clothMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.position.set(0.03, 3.05, 0);
  cloth.castShadow = true;
  group.add(cloth);

  return { group, cloth };
}

export function buildFarmhouseGroup(
  theater: TheaterId,
  stoneTex: THREE.CanvasTexture,
  roofTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();

  if (theater === 'egypt') {
    // Ancient stone temple ruins / obelisk landmark
    const sandStone = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xe6cfa0, roughness: 0.92, metalness: 0.02 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xc2a36e, roughness: 0.88, metalness: 0.04 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 7.2), trimMat);
    plinth.position.y = 0.35;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    const wallA = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 0.9), sandStone);
    wallA.position.set(0, 1.4, -3.1);
    wallA.castShadow = true;
    group.add(wallA);

    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.95, 7.8, 4), sandStone);
    obelisk.position.set(-2.2, 3.9, 1.8);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.castShadow = true;
    group.add(obelisk);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 4), new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.32, metalness: 0.75 }));
    cap.position.set(-2.2, 8.2, 1.8);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);

    const pillarPositions: Array<[number, number, number]> = [
      [2.2, 2.4, 2.2],
      [2.2, 1.9, -0.4],
      [-0.5, 1.3, 2.6],
    ];
    for (const [px, ph, pz] of pillarPositions) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, ph * 2, 10), trimMat);
      col.position.set(px, ph, pz);
      col.castShadow = true;
      group.add(col);
    }
    return group;
  }

  // Classic La Haye Sainte-style walled stone farmhouse
  const wallMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xf4eee0, roughness: 0.9, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: 0xffffff, roughness: 0.85, metalness: 0.04 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x4d3622, roughness: 0.88, metalness: 0.04 });

  // Main barn body
  const barn = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 4.4), wallMat);
  barn.position.set(0, 1.8, -1.2);
  barn.castShadow = true;
  barn.receiveShadow = true;
  group.add(barn);

  // Pitched prism roof via ExtrudeGeometry
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.55, 0);
  roofShape.lineTo(0, 2.1);
  roofShape.lineTo(2.55, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 7.7, bevelEnabled: false });
  roofGeo.center();
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 4.55, -1.2);
  roof.castShadow = true;
  group.add(roof);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), wallMat);
  chimney.position.set(2.1, 4.8, -1.5);
  chimney.castShadow = true;
  group.add(chimney);

  // Courtyard walls wrapping south side
  const cwFrontL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 0.55), wallMat);
  cwFrontL.position.set(-2.9, 0.82, 3.8);
  cwFrontL.castShadow = true;
  group.add(cwFrontL);

  const cwFrontR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 0.55), wallMat);
  cwFrontR.position.set(2.9, 0.82, 3.8);
  cwFrontR.castShadow = true;
  group.add(cwFrontR);

  const cwWest = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.65, 6.2), wallMat);
  cwWest.position.set(-4.3, 0.82, 0.9);
  cwWest.castShadow = true;
  group.add(cwWest);

  const cwEast = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.65, 6.2), wallMat);
  cwEast.position.set(4.3, 0.82, 0.9);
  cwEast.castShadow = true;
  group.add(cwEast);

  // Timber gate doors & shutters
  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 0.22), timberMat);
  gate.position.set(0, 0.9, 1.05);
  group.add(gate);

  // Side cottage annex
  const annex = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.2), wallMat);
  annex.position.set(4.8, 1.2, -1.6);
  annex.castShadow = true;
  group.add(annex);

  const annexRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.7, 4), roofMat);
  annexRoof.position.set(4.8, 3.2, -1.6);
  annexRoof.rotation.y = Math.PI / 4;
  annexRoof.castShadow = true;
  group.add(annexRoof);

  return group;
}

export function buildSplitRailFence(length: number): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x624c34, roughness: 0.92, metalness: 0.02 });
  const posts = Math.max(2, Math.round(length / 2.8) + 1);
  for (let i = 0; i < posts; i++) {
    const px = -length / 2 + (i / (posts - 1)) * length;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), woodMat);
    post.position.set(px, 0.52, 0);
    post.castShadow = true;
    group.add(post);
  }
  [0.4, 0.78].forEach((ry) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.09, 0.08), woodMat);
    rail.position.set(0, ry, 0);
    group.add(rail);
  });
  return group;
}

export function buildCampaignFortress(faction: FactionId, isObjective: boolean): { group: THREE.Group; banner: THREE.Mesh } {
  const group = new THREE.Group();
  const palette = FACTION_PALETTES[faction];

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9d1be, roughness: 0.88, metalness: 0.04 });
  const roofMat = new THREE.MeshStandardMaterial({ color: isObjective ? 0x99342a : 0x6b563c, roughness: 0.78, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: isObjective ? 0xd9b45a : 0x5c5346, roughness: 0.35, metalness: isObjective ? 0.75 : 0.1 });

  // Base plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.65, 8), stoneMat);
  base.position.y = 0.32;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // Star-fort corner bastions
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 1.85, 8), stoneMat);
    tower.position.set(Math.cos(ang) * 1.65, 1.15, Math.sin(ang) * 1.65);
    tower.castShadow = true;
    group.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.9, 8), roofMat);
    cap.position.set(Math.cos(ang) * 1.65, 2.5, Math.sin(ang) * 1.65);
    group.add(cap);
  }

  // Central citadel keep
  const keep = new THREE.Mesh(new THREE.BoxGeometry(2.1, isObjective ? 2.6 : 1.9, 2.1), stoneMat);
  keep.position.y = isObjective ? 1.8 : 1.45;
  keep.castShadow = true;
  group.add(keep);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.4, 4), roofMat);
  spire.position.y = isObjective ? 3.8 : 3.0;
  spire.rotation.y = Math.PI / 4;
  group.add(spire);

  // Golden objective ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, isObjective ? 0.16 : 0.1, 8, 28), trimMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  ring.name = 'selectionRing';
  group.add(ring);

  // Banner pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6), trimMat);
  pole.position.set(0, isObjective ? 5.2 : 4.2, 0);
  group.add(pole);

  const bannerMat = new THREE.MeshStandardMaterial({ color: palette.coat, roughness: 0.65, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), bannerMat);
  banner.position.set(0.8, isObjective ? 6.1 : 5.1, 0);
  group.add(banner);

  return { group, banner };
}

export function buildCampaignArmyPawn(faction: FactionId): THREE.Group {
  const group = new THREE.Group();
  const palette = FACTION_PALETTES[faction];

  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0xc9a44c, roughness: 0.3, metalness: 0.85 });
  const coatMat = new THREE.MeshStandardMaterial({ color: palette.coat, roughness: 0.68, metalness: 0.06 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.82, metalness: 0.04 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.72, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfb28f, roughness: 0.78, metalness: 0.0 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.25, metalness: 0.9 });

  // Brass wargame base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.38, 16), pedestalMat);
  base.position.y = 0.19;
  base.castShadow = true;
  group.add(base);

  // Miniature officer torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 1.55, 10), coatMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  group.add(torso);

  // Cross-belt accent
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.98), beltMat);
  belt.position.y = 1.0;
  group.add(belt);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), skinMat);
  head.position.y = 2.18;
  group.add(head);

  // Iconic Napoleon bicorne hat
  const bicorne = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.44, 0.42), hatMat);
  bicorne.position.y = 2.52;
  bicorne.castShadow = true;
  group.add(bicorne);

  // Raised saber / flagstaff
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), steelMat);
  blade.position.set(0.75, 2.35, 0.2);
  blade.rotation.z = -0.2;
  group.add(blade);

  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.85),
    new THREE.MeshStandardMaterial({ map: createFlagTexture(faction), color: 0xffffff, side: THREE.DoubleSide, roughness: 0.78 }),
  );
  flag.position.set(1.4, 2.85, 0.2);
  group.add(flag);

  return group;
}
