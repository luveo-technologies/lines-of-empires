import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { computeHandInParentSpace, solveArmIK } from './ik';

test('solveArmIK places hand accurately on target equipment points', () => {
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  shoulder.position.set(-0.23, 0.42, 0);
  shoulder.add(elbow);

  const targets = [
    new THREE.Vector3(-0.15, 0.36, 0.25), // trigger wrist
    new THREE.Vector3(0.02, 0.36, 0.42),  // forestock
    new THREE.Vector3(0.12, 0.68, 0.26),  // ramrod top near muzzle
    new THREE.Vector3(-0.02, 0.56, 0.14), // mouth cartridge bite
  ];
  const pole = new THREE.Vector3(-0.8, -0.4, -0.3);

  for (const target of targets) {
    solveArmIK(shoulder, elbow, target, pole, 0.26, 0.265);
    const hand = computeHandInParentSpace(shoulder, elbow, 0.26, 0.265);
    const err = hand.distanceTo(target);
    assert.ok(err < 0.01, `Expected IK error < 0.01m for target ${target.toArray()}, got ${err}`);
  }
});

test('solveArmIK clamps unreachable targets cleanly along target ray', () => {
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  shoulder.position.set(0, 0, 0);
  shoulder.add(elbow);

  const far = new THREE.Vector3(0, 0, 2.0);
  solveArmIK(shoulder, elbow, far, new THREE.Vector3(0, -1, 0), 0.26, 0.26);
  const hand = computeHandInParentSpace(shoulder, elbow, 0.26, 0.26);
  assert.ok(hand.length() <= 0.53 && hand.length() >= 0.49);
  assert.ok(hand.z > 0.48);
});
