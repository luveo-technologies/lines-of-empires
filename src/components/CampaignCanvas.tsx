import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
import { canMarchTo } from '../game/campaignSim';
import { buildCampaignArmyPawn, buildCampaignFortress } from '../game/models';
import { createCampaignMapTexture } from '../game/textures';
import { CampaignState } from '../game/types';

interface CampaignCanvasProps {
  campaign: CampaignState;
  onSelectProvince: (provinceId: string) => void;
  onMarchProvince: (provinceId: string) => void;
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

function getReliefHeight(theater: CampaignState['id'], x: number, z: number): number {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  let h = 1.45 + Math.sin(x * 0.08) * Math.cos(z * 0.09) * 0.72;
  if (theater === 'italy') {
    // Northern Alpine crest
    if (z < -16) h += Math.min(7.5, (-16 - z) * 0.32 + Math.sin(x * 0.14) * 1.4);
  } else if (theater === 'egypt') {
    h = 1.2 + Math.sin(x * 0.06 + z * 0.07) * 0.55;
    if (z < -26) h -= 1.8;
  } else {
    h = 1.5 + Math.sin(x * 0.075) * Math.cos(z * 0.065) * 0.85;
  }
  if (edge > 42) {
    h += (edge - 42) * 0.22;
  }
  return Math.max(theater === 'egypt' && z < -26 ? -0.4 : 0.75, h);
}

export function CampaignCanvas({
  campaign,
  onSelectProvince,
  onMarchProvince,
}: CampaignCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelsRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(campaign);
  stateRef.current = campaign;
  const cbRef = useRef({ onSelectProvince, onMarchProvince });
  cbRef.current = { onSelectProvince, onMarchProvince };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const theater = campaign.id;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'campaign-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const bgHex = theater === 'egypt' ? 0xd2be94 : 0xa6bccf;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.0046);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.5,
      360,
    );
    camera.position.set(0, 58, 66);
    camera.lookAt(0, 1, 2);

    scene.add(new THREE.HemisphereLight(theater === 'egypt' ? 0xffeacc : 0xb3cde3, 0x4f4733, 0.88));
    const sun = new THREE.DirectionalLight(0xffe2b0, 2.35);
    sun.position.set(45, 65, 35);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -55;
    sun.shadow.camera.right = 55;
    sun.shadow.camera.top = 55;
    sun.shadow.camera.bottom = -55;
    scene.add(sun);

    // Sculpted 3D Relief Map (extended slightly wider to frame viewport)
    const mapTex = createCampaignMapTexture(theater, maxAniso);
    const reliefGeo = new THREE.PlaneGeometry(148, 114, 60, 48);
    reliefGeo.rotateX(-Math.PI / 2);
    const pos = reliefGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, getReliefHeight(theater, pos.getX(i), pos.getZ(i)));
    }
    reliefGeo.computeVertexNormals();
    const reliefMesh = new THREE.Mesh(
      reliefGeo,
      new THREE.MeshStandardMaterial({ map: mapTex, color: 0xffffff, roughness: 0.92, metalness: 0.02 }),
    );
    reliefMesh.receiveShadow = true;
    scene.add(reliefMesh);

    // Sea water plane strictly beneath coast
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.MeshStandardMaterial({ color: 0x305875, roughness: 0.25, metalness: 0.2 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.1;
    scene.add(sea);

    // Miniature instanced pine/palm groves scattered naturally away from cities
    const treeCount = 72;
    const treeGeo = theater === 'egypt'
      ? new THREE.ConeGeometry(0.95, 2.2, 6)
      : new THREE.ConeGeometry(0.9, 2.9, 6);
    treeGeo.translate(0, 1.35, 0);
    const treeMat = new THREE.MeshStandardMaterial({ color: theater === 'egypt' ? 0x4b6930 : 0x2f4a23, roughness: 0.9 });
    const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
    const tDummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < 160 && placed < treeCount; i++) {
      const tx = ((i * 37) % 106) - 53;
      const tz = ((i * 53) % 78) - 39;
      const nearCity = campaign.provinces.some((p) => Math.hypot(p.x - tx, p.z - tz) < 8.5);
      if (nearCity) continue;
      const ty = getReliefHeight(theater, tx, tz);
      if (ty < 0.5) continue;
      tDummy.position.set(tx, ty, tz);
      tDummy.scale.setScalar(0.8 + ((i * 19) % 45) / 100);
      tDummy.rotation.y = i * 1.1;
      tDummy.updateMatrix();
      treeInst.setMatrixAt(placed++, tDummy.matrix);
    }
    treeInst.count = placed;
    treeInst.instanceMatrix.needsUpdate = true;
    treeInst.computeBoundingSphere();
    scene.add(treeInst);

    // Iconic pyramids on Egypt campaign map
    if (theater === 'egypt') {
      const pyrMat = new THREE.MeshStandardMaterial({ color: 0xc5a268, roughness: 0.88 });
      const p1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.8, 4), pyrMat);
      p1.position.set(-5, getReliefHeight(theater, -5, 22) + 2.2, 22);
      p1.rotation.y = Math.PI / 4;
      scene.add(p1);
      const p2 = new THREE.Mesh(new THREE.ConeGeometry(3.0, 3.4, 4), pyrMat);
      p2.position.set(1.5, getReliefHeight(theater, 1.5, 24) + 1.6, 24);
      p2.rotation.y = Math.PI / 4;
      scene.add(p2);
    }

    // Road connections between provinces
    const drawnPairs = new Set<string>();
    for (const p of campaign.provinces) {
      for (const nId of p.neighbors) {
        const key = [p.id, nId].sort().join('--');
        if (drawnPairs.has(key)) continue;
        drawnPairs.add(key);
        const nb = campaign.provinces.find((x) => x.id === nId);
        if (!nb) continue;
        const pts: THREE.Vector3[] = [];
        const steps = 12;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const lx = THREE.MathUtils.lerp(p.x, nb.x, t);
          const lz = THREE.MathUtils.lerp(p.z, nb.z, t);
          pts.push(new THREE.Vector3(lx, getReliefHeight(theater, lx, lz) + 0.35, lz));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 16, 0.34, 6, false),
          new THREE.MeshStandardMaterial({ color: 0xb89a64, roughness: 0.82, metalness: 0.12 }),
        );
        scene.add(tube);
      }
    }

    // Fortresses & clickable province labels
    const fortMeshes = new Map<string, { group: THREE.Group; banner: THREE.Mesh; labelEl: HTMLButtonElement }>();
    const pickables: THREE.Object3D[] = [];

    for (const p of campaign.provinces) {
      const { group, banner } = buildCampaignFortress(p.faction, p.isObjective);
      const y = getReliefHeight(theater, p.x, p.z);
      group.position.set(p.x, y, p.z);
      group.userData.provinceId = p.id;
      scene.add(group);
      pickables.push(group);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.position = 'absolute';
      btn.style.left = '0';
      btn.style.top = '0';
      btn.style.transform = 'translate(-50%, -100%)';
      btn.style.pointerEvents = 'auto';
      btn.style.padding = '4px 10px';
      btn.style.borderRadius = '4px';
      btn.style.fontSize = '12px';
      btn.style.fontWeight = '700';
      btn.style.whiteSpace = 'nowrap';
      btn.style.cursor = 'pointer';
      btn.style.boxShadow = '0 3px 10px rgba(0,0,0,0.38)';
      btn.textContent = p.isObjective ? `★ ${p.name}` : p.name;
      btn.setAttribute('aria-label', p.name);
      btn.addEventListener('click', () => {
        soundEngine.unlock();
        soundEngine.playClick();
        const cur = stateRef.current;
        if (canMarchTo(cur, p.id)) {
          cbRef.current.onMarchProvince(p.id);
        } else {
          cbRef.current.onSelectProvince(p.id);
        }
      });
      labelsRef.current?.appendChild(btn);
      fortMeshes.set(p.id, { group, banner, labelEl: btn });
    }

    // Army miniature pawns
    const pawnMeshes = new Map<string, THREE.Group>();
    const ensurePawn = (armyId: string, faction: CampaignState['playerFaction']) => {
      const ex = pawnMeshes.get(armyId);
      if (ex) return ex;
      const g = buildCampaignArmyPawn(faction);
      scene.add(g);
      pawnMeshes.set(armyId, g);
      return g;
    };

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(pickables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.provinceId) obj = obj.parent;
        if (obj?.userData.provinceId) {
          soundEngine.unlock();
          soundEngine.playClick();
          const pid = obj.userData.provinceId as string;
          if (canMarchTo(stateRef.current, pid)) {
            cbRef.current.onMarchProvince(pid);
          } else {
            cbRef.current.onSelectProvince(pid);
          }
        }
      }
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const proj = new THREE.Vector3();
    let lastTimeMs = performance.now();
    let elapsedTotal = 0;

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = Math.max(0.001, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      const dt = Math.min(rawDt, 0.05);
      elapsedTotal += dt;
      const elapsed = elapsedTotal;
      const cur = stateRef.current;

      // Subtle living camera sway
      camera.position.x = Math.sin(elapsed * 0.16) * 4.5;
      camera.lookAt(0, 1, 2);
      camera.updateMatrixWorld();

      const viewW = container.clientWidth || window.innerWidth;
      const viewH = Math.max(1, container.clientHeight || window.innerHeight);

      for (const p of cur.provinces) {
        const entry = fortMeshes.get(p.id);
        if (!entry) continue;
        const bannerMat = entry.banner.material as THREE.MeshStandardMaterial;
        bannerMat.color.setHex(p.owner === 'player' ? 0x1d3b72 : p.faction === 'britain' ? 0xa82024 : p.faction === 'ottoman' ? 0x9c2828 : 0xe6e1d3);
        const reachable = canMarchTo(cur, p.id);
        const isSel = cur.selectedProvinceId === p.id;
        entry.labelEl.style.backgroundColor = reachable
          ? 'rgba(217, 174, 78, 0.96)'
          : p.owner === 'player'
            ? 'rgba(26, 56, 108, 0.92)'
            : 'rgba(28, 30, 34, 0.88)';
        entry.labelEl.style.color = reachable ? '#1a1c20' : '#f7f3ea';
        entry.labelEl.style.border = isSel ? '2px solid #fff2c2' : reachable ? '2px solid #1a1c20' : '1px solid rgba(255,255,255,0.28)';

        proj.set(p.x, getReliefHeight(theater, p.x, p.z) + 6.8, p.z);
        proj.project(camera);
        if (proj.z >= -1 && proj.z <= 1) {
          const sx = ((proj.x + 1) / 2) * viewW;
          const sy = ((-proj.y + 1) / 2) * viewH;
          entry.labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Remove destroyed army pawns
      const aliveIds = new Set(cur.armies.map((a) => a.id));
      for (const [id, mesh] of pawnMeshes.entries()) {
        if (!aliveIds.has(id)) {
          scene.remove(mesh);
          pawnMeshes.delete(id);
        }
      }

      for (const a of cur.armies) {
        const prov = cur.provinces.find((p) => p.id === a.provinceId);
        if (!prov) continue;
        const mesh = ensurePawn(a.id, a.faction);
        const ox = a.side === 'player' ? -3.4 : 3.4;
        const tx = prov.x + ox;
        const tz = prov.z + 2.4;
        const ty = getReliefHeight(theater, tx, tz);
        if (mesh.position.lengthSq() === 0) {
          mesh.position.set(tx, ty, tz);
        } else {
          mesh.position.x = THREE.MathUtils.damp(mesh.position.x, tx, 6, dt);
          mesh.position.z = THREE.MathUtils.damp(mesh.position.z, tz, 6, dt);
          mesh.position.y = ty + Math.sin(elapsed * 2.5 + tx) * 0.08;
        }
        mesh.rotation.y = a.side === 'player' ? 0.6 : -0.8;
      }

      renderer.render(scene, camera);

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
          if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(tick, 90);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
      for (const e of fortMeshes.values()) e.labelEl.remove();
      fortMeshes.clear();
      renderer.dispose();
    };
  }, [campaign.id]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full" />
      <div ref={labelsRef} className="pointer-events-none fixed inset-0 overflow-hidden" style={{ zIndex: 10 }} />
    </div>
  );
}
