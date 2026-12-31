import * as THREE from 'three';

const _toTarget = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _poleProj = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _upperDir = new THREE.Vector3();
const _foreDir = new THREE.Vector3();
const _elbowPos = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _qParent = new THREE.Quaternion();
const _qWorld = new THREE.Quaternion();
const _qDownToDir = new THREE.Quaternion();
const _down = new THREE.Vector3(0, -1, 0);

/**
 * Analytic 2-bone IK solver for arms pointing along local -Y by default.
 * Given a target hand position in the shoulder's parent space (e.g. spine local space),
 * computes exact shoulder quaternion and elbow hinge angle (rotation.x) so the hand
 * precisely touches the equipment target point (ramrod tip, forestock, trigger wrist, reins, sponge staff).
 */
export function solveArmIK(
  shoulder: THREE.Group,
  elbow: THREE.Group,
  targetInParentSpace: THREE.Vector3,
  poleHintInParentSpace: THREE.Vector3,
  upperLen: number,
  foreLen: number,
): THREE.Vector3 {
  _toTarget.subVectors(targetInParentSpace, shoulder.position);
  const rawDist = _toTarget.length();
  const minDist = Math.abs(upperLen - foreLen) + 0.015;
  const maxDist = upperLen + foreLen - 0.005;
  const d = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

  if (rawDist < 1e-5) {
    _axis.set(0, -1, 0);
  } else {
    _axis.copy(_toTarget).multiplyScalar(1 / rawDist);
  }

  // Law of cosines for shoulder angle alpha (angle from axis to upper arm)
  const cosAlpha = THREE.MathUtils.clamp(
    (upperLen * upperLen + d * d - foreLen * foreLen) / (2 * upperLen * d),
    -1,
    1,
  );
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Project pole hint onto plane perpendicular to target axis
  _poleProj.copy(poleHintInParentSpace).addScaledVector(_axis, -poleHintInParentSpace.dot(_axis));
  if (_poleProj.lengthSq() < 1e-6) {
    _poleProj.set(0, -1, -0.5);
    _poleProj.addScaledVector(_axis, -_poleProj.dot(_axis));
    if (_poleProj.lengthSq() < 1e-6) {
      _poleProj.set(1, 0, 0);
    }
  }
  _poleProj.normalize();

  // Upper arm direction points from shoulder toward elbow
  _upperDir
    .copy(_axis)
    .multiplyScalar(cosAlpha)
    .addScaledVector(_poleProj, sinAlpha)
    .normalize();

  // Exact elbow position in parent space
  _elbowPos.copy(shoulder.position).addScaledVector(_upperDir, upperLen);

  // Forearm direction points from elbow directly to target hand position
  const actualTarget = _toTarget.copy(shoulder.position).addScaledVector(_axis, d);
  _foreDir.subVectors(actualTarget, _elbowPos).normalize();

  // Build orthonormal basis for upper arm where local -Y = _upperDir
  // local -Y = _upperDir => local +Y = -_upperDir
  // Keep local +Z roughly aligned with the bend plane normal so elbow X-hinge bends cleanly toward target
  _up.copy(_upperDir).negate();
  // Normal to bend plane: right = pole x axis (or cross of upperDir and foreDir)
  _right.crossVectors(_poleProj, _axis);
  if (_right.lengthSq() < 1e-6) {
    _right.set(1, 0, 0);
  }
  _right.normalize();
  // zAxis = right x up so (right, up, zAxis) is right-handed
  const zAxis = new THREE.Vector3().crossVectors(_right, _up).normalize();

  _mat.makeBasis(_right, _up, zAxis);
  _qWorld.setFromRotationMatrix(_mat);
  shoulder.quaternion.copy(_qWorld);

  // Now compute forearm direction in shoulder's local space so elbow hinge bends cleanly in 3D
  _qParent.copy(_qWorld).invert();
  const localForeDir = _foreDir.clone().applyQuaternion(_qParent).normalize();
  _qDownToDir.setFromUnitVectors(_down, localForeDir);
  elbow.quaternion.copy(_qDownToDir);

  return _elbowPos.clone();
}

/**
 * Helper to verify forward-kinematics hand position in parent space (for unit tests & debugging).
 */
export function computeHandInParentSpace(
  shoulder: THREE.Group,
  elbow: THREE.Group,
  upperLen: number,
  foreLen: number,
): THREE.Vector3 {
  const elbowLocal = new THREE.Vector3(0, -upperLen, 0);
  const handInElbow = new THREE.Vector3(0, -foreLen, 0);
  const handInShoulder = handInElbow.applyQuaternion(elbow.quaternion).add(elbowLocal);
  return handInShoulder.applyQuaternion(shoulder.quaternion).add(shoulder.position);
}
