import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, RotateCw, Trash2, Volume2, VolumeX } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
import {
  applyArtilleryAnimation,
  applyCavalryAnimation,
  ArtilleryAnim,
  ArtilleryRig,
  buildArtilleryModel,
  buildCavalryModel,
  CavalryAnim,
  CavalryRig,
  CavalrySubtype,
} from '../game/cavalryAndArtilleryModels';
import {
  applyInfantryAnimation,
  ArticulatedInfantryRig,
  buildArticulatedInfantryman,
  INFANTRY_META,
  InfantryAnim,
  InfantrySubtype,
} from '../game/infantryModel';
import { createSmokeTexture } from '../game/textures';
import { FACTION_PALETTES, FactionId } from '../game/types';

interface InfantryViewerProps {
  initialFaction?: FactionId;
  muted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
}

type BranchId = 'infantry' | 'cavalry' | 'artillery' | 'general';

const FACTIONS: FactionId[] = ['france', 'britain', 'austria', 'prussia', 'ottoman'];

const BRANCHES: Array<{ id: BranchId; label: string }> = [
  { id: 'infantry', label: 'Infantry' },
  { id: 'cavalry', label: 'Cavalry' },
  { id: 'artillery', label: 'Artillery' },
  { id: 'general', label: 'General' },
];

const INFANTRY_SUBTYPES: Array<{ id: InfantrySubtype; label: string }> = [
  { id: 'line', label: 'Line' },
  { id: 'grenadier', label: 'Grenadier' },
  { id: 'skirmisher', label: 'Skirmisher' },
];

const CAVALRY_SUBTYPES: Array<{ id: Exclude<CavalrySubtype, 'general'>; label: string }> = [
  { id: 'cuirassier', label: 'Cuirassier' },
  { id: 'hussar', label: 'Hussar' },
  { id: 'lancer', label: 'Lancer' },
];

const INFANTRY_ANIMS: Array<{ id: InfantryAnim; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walking' },
  { id: 'fire', label: 'Firing' },
  { id: 'reload', label: 'Reloading' },
  { id: 'charge', label: 'Charging' },
  { id: 'crouch', label: 'Crouching' },
];

const CAVALRY_ANIMS: Array<{ id: CavalryAnim; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'trot', label: 'Trot' },
  { id: 'gallop', label: 'Gallop' },
  { id: 'charge', label: 'Charge' },
  { id: 'attack', label: 'Attack' },
  { id: 'rear', label: 'Rear Up' },
];

const ARTILLERY_ANIMS: Array<{ id: ArtilleryAnim; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'load', label: 'Load' },
  { id: 'aim', label: 'Aim' },
  { id: 'fire', label: 'Fire' },
];

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

interface CustomPhoto {
  id: string;
  name: string;
  url: string;
}

export function InfantryViewer({
  initialFaction = 'france',
  muted,
  onToggleMute,
  onClose,
}: InfantryViewerProps) {
  const [faction, setFaction] = useState<FactionId>(initialFaction);
  const [branch, setBranch] = useState<BranchId>('infantry');
  const [infSubtype, setInfSubtype] = useState<InfantrySubtype>('line');
  const [cavSubtype, setCavSubtype] = useState<Exclude<CavalrySubtype, 'general'>>('cuirassier');
  const [infAnim, setInfAnim] = useState<InfantryAnim>('idle');
  const [cavAnim, setCavAnim] = useState<CavalryAnim>('idle');
  const [artAnim, setArtAnim] = useState<ArtilleryAnim>('idle');
  const [turntable, setTurntable] = useState(false);
  const [customPhotos, setCustomPhotos] = useState<Record<FactionId, CustomPhoto[]>>({
    france: [],
    britain: [],
    austria: [],
    prussia: [],
    ottoman: [],
  });
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stateRef = useRef({
    faction,
    branch,
    infSubtype,
    cavSubtype,
    infAnim,
    cavAnim,
    artAnim,
    turntable,
  });
  stateRef.current = {
    faction,
    branch,
    infSubtype,
    cavSubtype,
    infAnim,
    cavAnim,
    artAnim,
    turntable,
  };

  const animTimeRef = useRef(0);
  const customPhotosRef = useRef(customPhotos);
  customPhotosRef.current = customPhotos;

  useEffect(() => {
    animTimeRef.current = 0;
  }, [infAnim, cavAnim, artAnim, branch, infSubtype, cavSubtype, faction]);

  useEffect(() => {
    const unlockOnce = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true, once: true });
    window.addEventListener('keydown', unlockOnce, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  useEffect(() => {
    return () => {
      const all = customPhotosRef.current;
      (Object.keys(all) as FactionId[]).forEach((fid) => {
        all[fid].forEach((p) => URL.revokeObjectURL(p.url));
      });
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement!;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glRendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(glRendererName);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdfd6c3);
    scene.fog = new THREE.Fog(0xdfd6c3, 11, 28);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.78;

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);

    // 3-point museum studio lighting
    scene.add(new THREE.HemisphereLight(0xfff7e8, 0x7a6c56, 0.92));

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.4);
    keyLight.position.set(5.2, 7.0, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0008;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbcd3f5, 0.95);
    rimLight.position.set(-4.5, 4.0, -4.8);
    scene.add(rimLight);

    // Studio floor + scalable museum pedestal plinth
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0xc8bca4, roughness: 0.92 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.1, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.65, metalness: 0.12 }),
    );
    plinth.position.y = -0.04;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.01, 0.015, 10, 56),
      new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.25, metalness: 0.9 }),
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.002;
    scene.add(brassRing);

    const anchor = new THREE.Group();
    scene.add(anchor);

    let activeKey = '';
    let infRig: ArticulatedInfantryRig | null = null;
    let cavRig: CavalryRig | null = null;
    let artRig: ArtilleryRig | null = null;

    const clearMounted = () => {
      if (infRig) {
        anchor.remove(infRig.root);
        infRig.dispose();
        infRig = null;
      }
      if (cavRig) {
        anchor.remove(cavRig.root);
        cavRig.dispose();
        cavRig = null;
      }
      if (artRig) {
        anchor.remove(artRig.root);
        artRig.dispose();
        artRig = null;
      }
    };

    const orbit = {
      yaw: 0.48,
      pitch: 0.18,
      distance: 4.35,
      desiredDistance: 4.35,
      targetY: 1.0,
      desiredTargetY: 1.0,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    const mountCurrent = () => {
      const s = stateRef.current;
      const key = `${s.faction}|${s.branch}|${s.branch === 'infantry' ? s.infSubtype : s.branch === 'cavalry' ? s.cavSubtype : ''}`;
      if (key === activeKey) return;
      activeKey = key;
      clearMounted();

      if (s.branch === 'infantry') {
        infRig = buildArticulatedInfantryman(s.faction, s.infSubtype);
        applyInfantryAnimation(infRig, s.infAnim, 0, 0.016, true);
        anchor.add(infRig.root);
        plinth.scale.set(1.05, 1, 1.05);
        brassRing.scale.set(1.05, 1.05, 1);
        orbit.yaw = 0.48;
        orbit.pitch = 0.16;
        orbit.desiredDistance = 4.45;
        orbit.desiredTargetY = 0.96;
      } else if (s.branch === 'cavalry' || s.branch === 'general') {
        const sub: CavalrySubtype = s.branch === 'general' ? 'general' : s.cavSubtype;
        cavRig = buildCavalryModel(s.faction, sub);
        applyCavalryAnimation(cavRig, sub, s.cavAnim, 0, 0.016, true);
        anchor.add(cavRig.root);
        plinth.scale.set(1.85, 1, 1.85);
        brassRing.scale.set(1.85, 1.85, 1);
        orbit.yaw = 0.95;
        orbit.pitch = 0.14;
        orbit.desiredDistance = sub === 'lancer' ? 7.05 : 6.45;
        orbit.desiredTargetY = 1.36;
      } else {
        artRig = buildArtilleryModel(s.faction);
        applyArtilleryAnimation(artRig, s.artAnim, 0, 0.016, true);
        anchor.add(artRig.root);
        plinth.scale.set(2.35, 1, 2.35);
        brassRing.scale.set(2.35, 2.35, 1);
        orbit.yaw = 0.78;
        orbit.pitch = 0.22;
        orbit.desiredDistance = 7.15;
        orbit.desiredTargetY = 0.94;
      }
      orbit.distance = orbit.desiredDistance;
      orbit.targetY = orbit.desiredTargetY;
    };
    mountCurrent();

    // Muzzle flash, blast cone, spark, flying cast-iron cannonball & smoke pool
    const flashGeo = new THREE.SphereGeometry(0.12, 12, 10);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe48c, transparent: true, opacity: 0.95 });
    const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
    muzzleFlash.visible = false;
    scene.add(muzzleFlash);
    let flashLife = 0;

    const blastConeGeo = new THREE.ConeGeometry(0.32, 1.55, 16, 1, true);
    blastConeGeo.rotateX(Math.PI / 2);
    blastConeGeo.translate(0, 0, 0.78);
    const blastConeMat = new THREE.MeshBasicMaterial({
      color: 0xffa838,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const blastCone = new THREE.Mesh(blastConeGeo, blastConeMat);
    blastCone.visible = false;
    scene.add(blastCone);
    let coneLife = 0;

    const sparkGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc65a });
    const panSpark = new THREE.Mesh(sparkGeo, sparkMat);
    panSpark.visible = false;
    scene.add(panSpark);
    let sparkLife = 0;

    const smokeTex = createSmokeTexture();

    // Flying 12-pdr cast-iron roundshot cannonball with round soft fiery ember halo
    const ballGeo = new THREE.SphereGeometry(0.105, 18, 14);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.4, metalness: 0.78 });
    const cannonball = new THREE.Mesh(ballGeo, ballMat);
    cannonball.visible = false;
    cannonball.castShadow = true;
    scene.add(cannonball);

    const ballGlowMat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xff9b33,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ballGlow = new THREE.Sprite(ballGlowMat);
    ballGlow.scale.setScalar(0.62);
    ballGlow.visible = false;
    scene.add(ballGlow);

    const ballState = {
      active: false,
      age: 0,
      maxAge: 1.15,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      trailAccum: 0,
    };

    const SMOKE_COUNT = 36;
    const smokePool = Array.from({ length: SMOKE_COUNT }, () => {
      const mat = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      return { sprite: sp, mat, vx: 0, vy: 0, vz: 0, age: 0, maxAge: 1, baseScale: 0.3, active: false };
    });
    let smokeIdx = 0;
    const _worldPos = new THREE.Vector3();
    const _fireDir = new THREE.Vector3();
    const _zAxis = new THREE.Vector3(0, 0, 1);

    const emitSmoke = (origin: THREE.Vector3, count: number, baseScale: number, spread: number, forwardBoost = 1.0) => {
      for (let i = 0; i < count; i++) {
        const s = smokePool[smokeIdx];
        smokeIdx = (smokeIdx + 1) % SMOKE_COUNT;
        s.active = true;
        s.age = 0;
        s.maxAge = 0.85 + Math.random() * 1.15;
        s.baseScale = baseScale + Math.random() * baseScale * 0.55;
        s.sprite.position.copy(origin);
        s.vx = (Math.random() - 0.5) * spread;
        s.vy = 0.35 + Math.random() * 0.6;
        s.vz = (0.55 + Math.random() * 1.35) * forwardBoost;
        s.sprite.scale.setScalar(s.baseScale);
        s.mat.opacity = 0.82;
        s.sprite.visible = true;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbit.dragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.yaw -= dx * 0.008;
      orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.006, -0.15, 0.95);
    };
    const onPointerUp = () => { orbit.dragging = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbit.desiredDistance = THREE.MathUtils.clamp(orbit.desiredDistance + e.deltaY * 0.004, 1.9, 9.5);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const resize = () => {
      const w = Math.max(1, parent.clientWidth);
      const h = Math.max(1, parent.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    resize();

    let disposed = false;
    let rafId = 0;
    let lastFireEmit = -10;
    let lastSparkEmit = -10;
    let lastStepEmit = -10;
    let lastHoofEmit = -10;
    let lastAttackEmit = -10;
    let lastSnortEmit = 0;
    let lastRamEmit = -10;
    let lastAimEmit = 0;
    let lastCrouchEmit = 0;
    let lastReloadStage = '';
    let prevAnimTime = 0;
    let shakeMag = 0;
    let lastNow = performance.now();

    const waitAfterSoftwareDraw = (cb: () => void) => {
      const sync = (gl as WebGL2RenderingContext).fenceSync?.(
        (gl as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
        0,
      );
      if (sync) {
        gl.flush();
        const check = () => {
          if (disposed) {
            (gl as WebGL2RenderingContext).deleteSync?.(sync);
            return;
          }
          const st = (gl as WebGL2RenderingContext).getSyncParameter(sync, (gl as WebGL2RenderingContext).SYNC_STATUS);
          if (st === (gl as WebGL2RenderingContext).SIGNALED) {
            (gl as WebGL2RenderingContext).deleteSync?.(sync);
            setTimeout(cb, 70);
          } else {
            setTimeout(check, 16);
          }
        };
        setTimeout(check, 16);
      } else {
        setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      mountCurrent();
      const s = stateRef.current;

      if (s.turntable && !orbit.dragging) {
        orbit.yaw += dt * 0.52;
      }
      orbit.distance = THREE.MathUtils.damp(orbit.distance, orbit.desiredDistance, 8, dt);

      const targetY = s.branch === 'infantry' && s.infAnim === 'crouch' ? 0.78 : orbit.desiredTargetY;
      orbit.targetY = THREE.MathUtils.damp(orbit.targetY, targetY, 6, dt);

      if (animTimeRef.current < prevAnimTime) {
        lastFireEmit = -10;
        lastSparkEmit = -10;
        lastStepEmit = -10;
        lastHoofEmit = -10;
        lastAttackEmit = -10;
        lastSnortEmit = 0;
        lastRamEmit = -10;
        lastAimEmit = 0;
        lastCrouchEmit = 0;
        lastReloadStage = '';
      }
      prevAnimTime = animTimeRef.current;
      animTimeRef.current += dt;

      if (infRig) {
        const res = applyInfantryAnimation(infRig, s.infAnim, animTimeRef.current, dt);
        if (s.infAnim === 'walk' || s.infAnim === 'charge') {
          const stepInterval = s.infAnim === 'charge' ? Math.PI / 10.5 : Math.PI / 6.0;
          if (animTimeRef.current - lastStepEmit > stepInterval) {
            lastStepEmit = animTimeRef.current;
            soundEngine.playFootstep(s.infAnim === 'charge' ? 'charge' : 'walk');
          }
        }
        if (s.infAnim === 'crouch') {
          if (animTimeRef.current - lastCrouchEmit > 3.6) {
            lastCrouchEmit = animTimeRef.current;
            soundEngine.playCrouchRustle();
          }
        }
        if (s.infAnim === 'reload') {
          const rp = animTimeRef.current % 5.6;
          let stage = '';
          if (rp >= 0.15 && rp < 0.35) stage = 'bite';
          else if (rp >= 1.2 && rp < 1.42) stage = 'pour';
          else if ((rp >= 2.28 && rp < 2.5) || (rp >= 3.16 && rp < 3.38)) stage = `ramrod-${Math.floor(rp)}`;
          else if (rp >= 4.18 && rp < 4.35) stage = 'pan';
          else if (rp >= 4.85 && rp < 5.05) stage = 'shoulder';
          if (stage && stage !== lastReloadStage) {
            lastReloadStage = stage;
            soundEngine.playReloadStep(
              stage.startsWith('ramrod') ? 'ramrod' : (stage as 'bite' | 'pour' | 'pan' | 'shoulder'),
            );
          } else if (!stage) {
            lastReloadStage = '';
          }
        } else {
          lastReloadStage = '';
        }
        if (res.fireTriggered && animTimeRef.current - lastFireEmit > 0.4) {
          lastFireEmit = animTimeRef.current;
          infRig.muzzlePoint.getWorldPosition(_worldPos);
          muzzleFlash.position.copy(_worldPos);
          muzzleFlash.scale.set(0.95, 0.95, 2.4);
          muzzleFlash.visible = true;
          flashLife = 0.095;
          emitSmoke(_worldPos, 7, 0.18, 0.72);
          soundEngine.playMusketShot(s.infSubtype);
        }
        if (res.sparkTriggered && animTimeRef.current - lastSparkEmit > 0.4) {
          lastSparkEmit = animTimeRef.current;
          infRig.panPoint.getWorldPosition(_worldPos);
          panSpark.position.copy(_worldPos);
          panSpark.visible = true;
          sparkLife = 0.14;
          emitSmoke(_worldPos, 2, 0.08, 0.25);
          soundEngine.playFuseSpark();
        }
      } else if (cavRig) {
        const sub: CavalrySubtype = s.branch === 'general' ? 'general' : s.cavSubtype;
        const res = applyCavalryAnimation(cavRig, sub, s.cavAnim, animTimeRef.current, dt);
        const minHoofGap = s.cavAnim === 'trot' ? 0.34 : 0.28;
        if (res.hoofTriggered && animTimeRef.current - lastHoofEmit > minHoofGap) {
          lastHoofEmit = animTimeRef.current;
          soundEngine.playHoofStep(s.cavAnim === 'trot' ? 'trot' : 'gallop');
        }
        if (res.attackTriggered && animTimeRef.current - lastAttackEmit > 0.65) {
          lastAttackEmit = animTimeRef.current;
          if (sub === 'lancer') {
            soundEngine.playLanceThrust();
          } else {
            soundEngine.playSwordSwing();
          }
        }
        if (res.snortTriggered && animTimeRef.current - lastSnortEmit > 1.8) {
          lastSnortEmit = animTimeRef.current;
          soundEngine.playHorseSnort();
        }
      } else if (artRig) {
        const res = applyArtilleryAnimation(artRig, s.artAnim, animTimeRef.current, dt);
        if (s.artAnim === 'aim') {
          if (animTimeRef.current - lastAimEmit > 0.85) {
            lastAimEmit = animTimeRef.current;
            soundEngine.playAimMechanism();
          }
        }
        if (res.loadThumpTriggered && animTimeRef.current - lastRamEmit > 0.85) {
          lastRamEmit = animTimeRef.current;
          soundEngine.playRammerSponge();
        }
        if (res.fireTriggered && animTimeRef.current - lastFireEmit > 0.5) {
          lastFireEmit = animTimeRef.current;
          artRig.muzzlePoint.getWorldPosition(_worldPos);
          artRig.barrelPivot.getWorldDirection(_fireDir).normalize();

          muzzleFlash.position.copy(_worldPos);
          muzzleFlash.scale.set(3.2, 3.2, 5.2);
          muzzleFlash.visible = true;
          flashLife = 0.16;

          blastCone.position.copy(_worldPos);
          blastCone.quaternion.setFromUnitVectors(_zAxis, _fireDir);
          blastCone.visible = true;
          coneLife = 0.24;

          // Launch physical cast-iron cannonball projectile downrange!
          ballState.active = true;
          ballState.age = 0;
          ballState.pos.copy(_worldPos);
          ballState.vel.copy(_fireDir).multiplyScalar(9.5);
          ballState.trailAccum = 0;
          cannonball.position.copy(_worldPos);
          cannonball.visible = true;
          ballGlow.position.copy(_worldPos);
          ballGlow.visible = true;

          shakeMag = 0.16;
          emitSmoke(_worldPos, 14, 0.48, 1.55, 1.65);
          soundEngine.playCannonBlast();
        }
        if (res.sparkTriggered && animTimeRef.current - lastSparkEmit > 0.4) {
          lastSparkEmit = animTimeRef.current;
          artRig.ventPoint.getWorldPosition(_worldPos);
          panSpark.position.copy(_worldPos);
          panSpark.visible = true;
          sparkLife = 0.16;
          emitSmoke(_worldPos, 3, 0.12, 0.3);
          soundEngine.playFuseSpark();
        }
      }

      if (flashLife > 0) {
        flashLife -= dt;
        muzzleFlash.visible = flashLife > 0;
      }
      if (coneLife > 0) {
        coneLife -= dt;
        const f = Math.max(0, coneLife / 0.24);
        blastCone.visible = f > 0;
        blastCone.scale.set(0.85 + (1 - f) * 0.75, 0.85 + (1 - f) * 0.75, 0.95 + (1 - f) * 1.0);
        blastConeMat.opacity = f * 0.92;
      }
      if (sparkLife > 0) {
        sparkLife -= dt;
        panSpark.visible = sparkLife > 0;
      }

      if (ballState.active) {
        ballState.age += dt;
        ballState.vel.y -= 3.2 * dt;
        ballState.pos.addScaledVector(ballState.vel, dt);
        cannonball.position.copy(ballState.pos);
        ballGlow.position.copy(ballState.pos);
        ballGlowMat.opacity = Math.max(0, 0.72 * (1 - ballState.age / ballState.maxAge));

        ballState.trailAccum += dt;
        if (ballState.trailAccum > 0.032) {
          ballState.trailAccum = 0;
          emitSmoke(ballState.pos, 1, 0.18, 0.22, 0.15);
        }
        if (ballState.age >= ballState.maxAge || ballState.pos.y < -0.04) {
          ballState.active = false;
          cannonball.visible = false;
          ballGlow.visible = false;
        }
      }

      for (const sm of smokePool) {
        if (!sm.active) continue;
        sm.age += dt;
        if (sm.age >= sm.maxAge) {
          sm.active = false;
          sm.sprite.visible = false;
          continue;
        }
        const k = sm.age / sm.maxAge;
        sm.sprite.position.x += sm.vx * dt;
        sm.sprite.position.y += sm.vy * dt;
        sm.sprite.position.z += sm.vz * dt;
        sm.vx *= 0.96;
        sm.vz *= 0.96;
        sm.sprite.scale.setScalar(sm.baseScale * (1 + k * 2.8));
        sm.mat.opacity = (1 - k) * 0.72;
      }

      const aspectPull = camera.aspect < 1.25 ? 1.0 + (1.25 - camera.aspect) * 0.45 : 1.0;
      const effDist = orbit.distance * aspectPull;
      const horiz = Math.cos(orbit.pitch) * effDist;
      const shakeX = shakeMag > 0.002 ? (Math.random() - 0.5) * shakeMag : 0;
      const shakeY = shakeMag > 0.002 ? (Math.random() - 0.5) * shakeMag : 0;
      shakeMag = THREE.MathUtils.damp(shakeMag, 0, 9, dt);

      camera.position.set(
        Math.sin(orbit.yaw) * horiz + shakeX,
        orbit.targetY + Math.sin(orbit.pitch) * effDist + shakeY,
        Math.cos(orbit.yaw) * horiz,
      );
      camera.lookAt(shakeX * 0.4, orbit.targetY - (camera.aspect < 1.25 ? 0.18 : 0) + shakeY * 0.4, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        waitAfterSoftwareDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      clearMounted();
      flashGeo.dispose();
      flashMat.dispose();
      blastConeGeo.dispose();
      blastConeMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      ballGlowMat.dispose();
      smokePool.forEach((sm) => sm.mat.dispose());
      smokeTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setUploadNotice('Choose a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadNotice('Image must be under 10 MB.');
      return;
    }
    setUploadNotice(null);
    const url = URL.createObjectURL(file);
    const entry: CustomPhoto = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name.slice(0, 40),
      url,
    };
    setCustomPhotos((prev) => ({
      ...prev,
      [faction]: [...prev[faction], entry],
    }));
  };

  const handleRemovePhoto = (id: string) => {
    setCustomPhotos((prev) => {
      const target = prev[faction].find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return {
        ...prev,
        [faction]: prev[faction].filter((p) => p.id !== id),
      };
    });
  };

  const meta = INFANTRY_META[faction];
  const userPhotos = customPhotos[faction];

  const activeUnitLabel =
    branch === 'infantry'
      ? infSubtype === 'grenadier'
        ? 'Grenadier'
        : infSubtype === 'skirmisher'
          ? 'Skirmisher / Voltigeur'
          : 'Line Infantry'
      : branch === 'cavalry'
        ? cavSubtype === 'hussar'
          ? 'Hussar'
          : cavSubtype === 'lancer'
            ? 'Lancer'
            : 'Cuirassier'
        : branch === 'artillery'
          ? '12-pdr Field Battery'
          : 'General / Marshal';

  return (
    <div className="fixed inset-0 z-30 flex flex-col lg:flex-row bg-[#dfd6c3]">
      {/* Left / Main 3D Studio Viewport */}
      <div className="relative flex-1 min-h-[54vh] lg:min-h-0 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full cursor-grab active:cursor-grabbing" />

        {/* Top Bar */}
        <div className="pointer-events-none fixed lg:absolute top-0 left-0 right-0 flex items-start justify-between p-4 gap-3 z-10">
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto hud-btn hud-panel flex items-center gap-2 rounded px-3.5 py-2 text-xs font-semibold text-[#f7f2e6] hover:bg-white/12 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 text-[#d9b45a]" />
            Back to Title
          </button>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTurntable((t) => !t)}
              className={`hud-btn hud-panel flex items-center gap-1.5 rounded px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                turntable ? 'text-[#d9b45a]' : 'text-[#f7f2e6]'
              }`}
            >
              <RotateCw className={`h-3.5 w-3.5 ${turntable ? 'animate-spin' : ''}`} />
              Spin
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="hud-btn hud-panel rounded p-2 text-[#f7f2e6] hover:bg-white/12 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Bottom Animation Bar (Tailored per Branch!) */}
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-col items-center gap-2 z-10">
          <div className="pointer-events-auto hud-panel flex flex-wrap items-center justify-center gap-1.5 rounded-md p-1.5">
            {branch === 'infantry' &&
              INFANTRY_ANIMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    if (item.id === 'charge') soundEngine.playBugleCharge();
                    else if (item.id === 'crouch') soundEngine.playCrouchRustle();
                    setInfAnim(item.id);
                  }}
                  className={`hud-btn rounded px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    infAnim === item.id ? 'bg-[#d9b45a] text-[#14171c]' : 'text-[#e8e1d1] hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            {(branch === 'cavalry' || branch === 'general') &&
              CAVALRY_ANIMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    if (item.id === 'charge') soundEngine.playBugleCharge();
                    else if (item.id === 'rear') soundEngine.playHorseSnort();
                    setCavAnim(item.id);
                  }}
                  className={`hud-btn rounded px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    cavAnim === item.id ? 'bg-[#d9b45a] text-[#14171c]' : 'text-[#e8e1d1] hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            {branch === 'artillery' &&
              ARTILLERY_ANIMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    if (item.id === 'aim') soundEngine.playAimMechanism();
                    setArtAnim(item.id);
                  }}
                  className={`hud-btn rounded px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    artAnim === item.id ? 'bg-[#d9b45a] text-[#14171c]' : 'text-[#e8e1d1] hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
          </div>
          <div className="text-[11px] font-medium text-[#3b3428]">
            Drag to rotate · Scroll to zoom · {FACTION_PALETTES[faction].shortName} {activeUnitLabel}
          </div>
        </div>
      </div>

      {/* Right Selector & Historical Reference Panel */}
      <aside className="w-full lg:w-[348px] shrink-0 bg-[#171a20] text-[#f4efe3] border-t lg:border-t-0 lg:border-l border-[#d9b45a]/25 flex flex-col max-h-[46vh] lg:max-h-full overflow-y-auto p-4 gap-3.5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#f7f2e6] leading-tight">
            {activeUnitLabel}
          </h2>
          <p className="text-xs text-[#d9b45a] mt-0.5">{meta.title} · {meta.era}</p>
        </div>

        {/* Branch Selector */}
        <div className="grid grid-cols-4 gap-1 rounded bg-black/35 p-1 border border-white/10" role="group" aria-label="Select branch">
          {BRANCHES.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setBranch(b.id);
              }}
              className={`hud-btn rounded px-1.5 py-1.5 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                branch === b.id ? 'bg-[#d9b45a] text-[#14171c]' : 'text-[#d9d2c2] hover:bg-white/10'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Unit Sub-Type Selector */}
        {branch === 'infantry' && (
          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Infantry type">
            {INFANTRY_SUBTYPES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setInfSubtype(st.id);
                }}
                className={`hud-btn rounded px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  infSubtype === st.id
                    ? 'bg-[#2c4a82] text-[#fff6dc] border border-[#d9b45a]/70'
                    : 'bg-white/6 text-[#d9d2c2] border border-transparent hover:bg-white/12'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        )}

        {branch === 'cavalry' && (
          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Cavalry type">
            {CAVALRY_SUBTYPES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setCavSubtype(st.id);
                }}
                className={`hud-btn rounded px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  cavSubtype === st.id
                    ? 'bg-[#2c4a82] text-[#fff6dc] border border-[#d9b45a]/70'
                    : 'bg-white/6 text-[#d9d2c2] border border-transparent hover:bg-white/12'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        )}

        {/* Army / Faction Selector */}
        <div className="grid grid-cols-5 gap-1" role="group" aria-label="Select army">
          {FACTIONS.map((fid) => {
            const p = FACTION_PALETTES[fid];
            const active = faction === fid;
            return (
              <button
                key={fid}
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setFaction(fid);
                }}
                className={`hud-btn flex flex-col items-center gap-1 rounded px-1 py-1.5 text-[10px] font-semibold cursor-pointer ${
                  active ? 'bg-[#d9b45a] text-[#14171c]' : 'bg-white/6 text-[#d9d2c2] hover:bg-white/12'
                }`}
              >
                <span className="h-2 w-6 rounded-sm border border-black/35" style={{ backgroundColor: p.banner }} />
                <span>{p.shortName}</span>
              </button>
            );
          })}
        </div>

        {/* Historical Uniform Reference Plate */}
        <div className="rounded-md overflow-hidden border border-[#d9b45a]/25 bg-[#e9dfca]">
          <img
            src={meta.referenceImage}
            alt={`${meta.title} historical uniform reference`}
            referrerPolicy="no-referrer"
            className="w-full aspect-[3/4] object-cover object-top"
          />
        </div>

        <div className="space-y-1.5 text-xs border-t border-white/10 pt-3">
          {branch === 'infantry' && (
            <>
              <div>
                <span className="text-[#d9b45a] font-semibold">Coat: </span>
                <span className="text-[#e6dfd0]">{meta.coat}</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Headgear: </span>
                <span className="text-[#e6dfd0]">
                  {infSubtype === 'grenadier'
                    ? 'Tall fur bearskin bonnet with brass grenade plate & red plume'
                    : infSubtype === 'skirmisher'
                      ? 'Light felt shako with green & yellow voltigeur plume'
                      : meta.headgear}
                </span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Weapon: </span>
                <span className="text-[#e6dfd0]">
                  {infSubtype === 'skirmisher' ? 'Shortened rifled carbine & bayonet' : meta.weapon}
                </span>
              </div>
            </>
          )}
          {branch === 'cavalry' && cavSubtype === 'cuirassier' && (
            <>
              <div>
                <span className="text-[#d9b45a] font-semibold">Armor: </span>
                <span className="text-[#e6dfd0]">Burnished steel breast & back cuirass with brass rivets</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Headgear: </span>
                <span className="text-[#e6dfd0]">Steel crested helmet with fur band & horsehair mane</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Weapon: </span>
                <span className="text-[#e6dfd0]">Heavy straight pallasch thrusting sword</span>
              </div>
            </>
          )}
          {branch === 'cavalry' && cavSubtype === 'hussar' && (
            <>
              <div>
                <span className="text-[#d9b45a] font-semibold">Uniform: </span>
                <span className="text-[#e6dfd0]">Gold-frogged dolman & fur-trimmed pelisse over shoulder</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Headgear: </span>
                <span className="text-[#e6dfd0]">Tall fur kolpak busby with hanging bag & plume</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Weapon: </span>
                <span className="text-[#e6dfd0]">Curved light-cavalry saber</span>
              </div>
            </>
          )}
          {branch === 'cavalry' && cavSubtype === 'lancer' && (
            <>
              <div>
                <span className="text-[#d9b45a] font-semibold">Uniform: </span>
                <span className="text-[#e6dfd0]">Tailored kurtka jacket with piped facings & sash</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Headgear: </span>
                <span className="text-[#e6dfd0]">Polish square-top czapka with brass sunplate</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Weapon: </span>
                <span className="text-[#e6dfd0]">2.8m ashwood lance with swallowtail pennant</span>
              </div>
            </>
          )}
          {branch === 'artillery' && (
            <>
              <div>
                <span className="text-[#d9b45a] font-semibold">Ordnance: </span>
                <span className="text-[#e6dfd0]">Lathed 12-pdr bronze field gun on spoked oak carriage</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Crew: </span>
                <span className="text-[#e6dfd0]">Loader with sheepskin sponge-rammer & Gunner with linstock</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Ammunition: </span>
                <span className="text-[#e6dfd0]">Cast-iron solid roundshot & close-range canister</span>
              </div>
            </>
          )}
          {branch === 'general' && (
            <>
              <div>
                <span className="text-[#d9b45a] font-semibold">Mount: </span>
                <span className="text-[#e6dfd0]">Dapple-grey command stallion with embroidered shabraque</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Headgear: </span>
                <span className="text-[#e6dfd0]">Velvet bicorne en bataille with cockade & white plume</span>
              </div>
              <div>
                <span className="text-[#d9b45a] font-semibold">Insignia: </span>
                <span className="text-[#e6dfd0]">Gold bullion epaulettes & Marshal&apos;s brass baton</span>
              </div>
            </>
          )}
        </div>

        {/* Local Reference Photo Adder */}
        <div className="border-t border-white/10 pt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#f7f2e6]">Your Reference Photos</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hud-btn flex items-center gap-1 rounded bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#d9b45a] hover:bg-white/18 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Add Photo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleUploadPhoto}
            />
          </div>
          {uploadNotice && <p className="text-[11px] text-[#f0a59e]">{uploadNotice}</p>}
          {userPhotos.length === 0 ? (
            <p className="text-[11px] text-[#9f998c]">
              Add your own reference images (kept locally in your browser).
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {userPhotos.map((p) => (
                <div key={p.id} className="relative rounded overflow-hidden border border-white/15 bg-black/30">
                  <img
                    src={p.url}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-28 object-cover object-top"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => handleRemovePhoto(p.id)}
                    className="absolute top-1 right-1 rounded bg-black/70 p-1 text-white hover:bg-[#a82024] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
