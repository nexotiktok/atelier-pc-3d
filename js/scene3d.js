// Vue 3D « réaliste » : modèles procéduraux originaux, spécifiques à chaque produit (cotes réelles + apparence d'après photos).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { Kit, MM } from './3d/kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './3d/textures.js';
import * as PH from './3d/photo.js';
import { look } from './3d/looks.js';
import { buildCase } from './3d/case.js';
import { buildMobo, buildCPU, BOARD } from './3d/mobo.js';
import { buildGPU } from './3d/gpu.js';
import { buildStick } from './3d/ram.js';
import { buildAir, buildPump, buildRadiator, buildGLBFan } from './3d/cooler.js';
import { buildPSU, buildSSD25, buildM2, psuSize } from './3d/psu.js';

// Environnement studio original : pièce sombre + grandes boîtes à lumière (rend les métaux « métalliques »)
function studioEnv() {
  const sc = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), new THREE.MeshBasicMaterial({ color: 0x15171a, side: THREE.BackSide })); room.position.y = 5; sc.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x222428 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.9; sc.add(floor);
  const box = (w, h, x, y, z, ry, rx, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.lookAt(0, 1, 0); sc.add(m); };
  box(12, 9, 0, 12.5, 2, 0, 0, 2.2);        // plafonnier
  box(3, 12, 11, 4, 9, 0, 0, 4.5);          // strip avant droit
  box(3, 12, -12, 4, 7, 0, 0, 2.8);         // strip avant gauche
  box(8, 6, 4, 3, -13, 0, 0, 1.6);          // contre-jour arrière
  box(2, 10, 14, 3, -4, 0, 0, 2.0);         // latéral
  return sc;
}
// Fond studio photo : dégradé vertical (canvas) — clair (cyclorama gris chaud) ou sombre (graphite)
const STUDIO = {
  clair: { top: '#e9e7e3', mid: '#d8d6d1', bot: '#c9c7c2', floor: 0xcfcdc8, shadow: 0.8, exposure: 1.0, env: 1.0 },
  sombre: { top: '#2a2c30', mid: '#1b1c1f', bot: '#111214', floor: 0x17181b, shadow: 0.9, exposure: 0.95, env: 0.75 },
};
function gradientTex(c) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, c.top); gr.addColorStop(0.55, c.mid); gr.addColorStop(1, c.bot);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Ombre de contact : rectangle très flou sous le boîtier (ce que l'œil attend d'une photo studio)
function contactTex() {
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // distance à un rectangle (empreinte du boîtier = 1/1.3 de la dalle), puis décroissance douce type pénombre
    const u = Math.abs((x + 0.5) / N - 0.5) * 2, v = Math.abs((y + 0.5) / N - 0.5) * 2, k = 1 / 1.3;
    const dx = Math.max(0, u - k), dy = Math.max(0, v - k), d = Math.hypot(dx, dy) / (1 - k);
    const inner = Math.max(u, v) < k ? 1 : 0, a = Math.pow(Math.max(0, 1 - d), 2.2) * (0.75 + 0.25 * inner);
    const i = (y * N + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 0; im.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(im, 0, 0); return new THREE.CanvasTexture(cv);
}
// Sol « infini » : se fond dans le dégradé du fond (alpha radial), ne garde que les ombres et un très léger reflet
function floorMat(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.0, transparent: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFP;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(4.5, 13.0, length(vFP));');
  };
  return m;
}
const ZONE_OF = { case: 'case', fans: 'fans', ram: 'ram', gpu: 'gpu', cooler: 'cooler', mobo: 'case', cpu: 'case', psu: 'case', ssd: 'case' };
const RED = () => new THREE.MeshBasicMaterial({ color: 0xff1030, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false });
function redBox(w, h, d) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), RED()); m.renderOrder = 10; const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xff4060, depthTest: false })); e.renderOrder = 11; m.add(e); m.userData.over = true; return m; }

export class PCScene {
  constructor(container) {
    this.container = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; // Khronos PBR Neutral : couleurs produit fidèles (pas de rendu « jeu vidéo »)
    r.shadowMap.enabled = true; r.info.autoReset = false; r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    T.setAniso(Math.min(8, r.capabilities.getMaxAnisotropy()));
    this.scene = new THREE.Scene();
    const pm = this._pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(studioEnv(), 0.02).texture; // doublure le temps de charger le HDRI
    this.scene.environmentIntensity = 1.0;
    // HDRI de studio photo réel (Poly Haven « Studio Small 09 », CC0) : reflets de vraies boîtes à lumière sur le métal et la vitre
    new RGBELoader().load(new URL('../assets/env/studio_small_09_1k.hdr', import.meta.url).href, hdr => {
      hdr.mapping = THREE.EquirectangularReflectionMapping; const env = pm.fromEquirectangular(hdr).texture; hdr.dispose();
      const old = this.scene.environment; this.scene.environment = env; old?.dispose?.(); if (this._paused) this.renderOnce();
    }, undefined, e => console.warn('HDRI', e));
    this.scene.environmentRotation = new THREE.Euler(0, -0.6, 0);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    this.camera.position.set(4.2, 2.4, 8.2);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 1.2; this.controls.maxDistance = 22;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    // éclairage studio
    this.scene.add(new THREE.HemisphereLight(0xf4f2ee, 0x2a2724, 0.3));
    const key = this.key = new THREE.DirectionalLight(0xfff4e8, 2.2); key.position.set(4, 9, 8); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -2, near: 1, far: 30 });
    this.scene.add(key); this.scene.add(key.target);
    const rim = new THREE.DirectionalLight(0xe8eef5, 0.9); rim.position.set(-7, 5, -6); this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5); fill.position.set(6, 2, -3); this.scene.add(fill);
    this.interior = new THREE.PointLight(0xffffff, 0, 6, 2); this.scene.add(this.interior);
    this.inner2 = new THREE.PointLight(0xffffff, 0, 5, 2); this.scene.add(this.inner2);
    this.fillIn = new THREE.PointLight(0xfbf8f3, 0, 7, 1.4); this.scene.add(this.fillIn); // remplissage neutre intérieur (matières lisibles même en RGB)
    this.work = new THREE.SpotLight(0xfff4ea, 0, 9, 1.1, 1, 1.5); this.scene.add(this.work); this.scene.add(this.work.target); // éclairage intérieur neutre (derrière la vitre : pas de reflet parasite)
    // sol : socle mat recevant les ombres + anneau discret
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 96), floorMat(0xcfcdc8));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -1; this.floor = floor; this.scene.add(floor);
    const contact = this.contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: contactTex(), transparent: true, depthWrite: false, opacity: 0.5, toneMapped: false }));
    contact.rotation.x = -Math.PI / 2; contact.position.y = 0.004; contact.visible = false; this.scene.add(contact);
    this.setStudio((() => { try { return localStorage.getItem('ap3d-studio'); } catch (e) { return null; } })() || 'clair');
    this.root = new THREE.Group(); this.scene.add(this.root);
    // post-traitement : MSAA, occlusion ambiante (GTAO), bloom sélectif limité aux LED A-RGB
    const size = new THREE.Vector2(800, 500);
    this.bloomComposer = new EffectComposer(r, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType }));
    this.bloomComposer.renderToScreen = false;
    this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(size, 0.32, 0.12, 0.0); this.bloomComposer.addPass(this.bloom);
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const ao = this.ao = new GTAOPass(this.scene, this.camera, size.x, size.y);
    ao.blendIntensity = 0.9; ao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1.0 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    const ro = ao.renderOverride.bind(ao); const self = this;
    ao.renderOverride = function (...args) { const hid = []; self.root.traverse(o => { if (o.visible && o.material && !o.userData.opaque && (o.material.transparent || o.userData.glass)) { o.visible = false; hid.push(o); } }); ro(...args); hid.forEach(o => o.visible = true); };
    this.composer.addPass(ao);
    this.mix = new ShaderPass(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, bloomTexture: { value: this.bloomComposer.renderTarget2.texture }, bloomOn: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform float bloomOn; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv) + bloomOn * vec4(texture2D(bloomTexture, vUv).rgb, 0.0); }',
    }), 'tDiffuse');
    this.composer.addPass(this.mix);
    this.composer.addPass(new OutputPass());
    this._black = new THREE.MeshBasicMaterial({ color: 0x000000 }); this._saved = new Map();
    this.rgb = { color: '#00e0ff', mode: 'arc-en-ciel', brightness: 1, speed: 1, on: true };
    this.kit = new Kit(this.rgb);
    this.glassVisible = true; this.autoRotate = false; this.glassMeshes = [];
    this.airflowEnabled = false; this.airflowGroup = null; this.airflowData = null;
    this.noAdapt = /[?&]hq\b/.test(location.search); // ?hq : qualité maximale forcée (captures)
    this.clock = new THREE.Clock(); this._fps = { n: 0, t: 0, checked: false };
    this.raycaster = new THREE.Raycaster(); this.pointer = new THREE.Vector2(); this.onPick = null;
    r.domElement.addEventListener('pointerdown', e => { this._down = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('pointerup', e => this._click(e));
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    // rendu en pause quand il ne sert à rien : onglet caché, page d'accueil affichée, ou vue 3D hors écran (mobile : on fait défiler la liste)
    this._want = { tab: !document.hidden, active: true, onscreen: true }; this._paused = true;
    document.addEventListener('visibilitychange', () => this._setWant('tab', !document.hidden));
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { for (const e of es) this._setWant('onscreen', e.isIntersecting); }).observe(container);
    // départ allégé sur petit écran / machine modeste (le reste de l'adaptation se fait en direct d'après les i/s mesurées)
    if (!this.noAdapt && (Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4)) this.ao.enabled = false;
    this._update();
  }
  setStudio(mode) {
    const c = STUDIO[mode] || STUDIO.clair; this.studio = STUDIO[mode] ? mode : 'clair';
    this.container.dataset.studio = this.studio;
    this.scene.background?.dispose?.(); this.scene.background = gradientTex(c); this.scene.fog = null;
    this.floor.material.color.set(c.floor); this.contact.material.opacity = c.shadow; this.contact.material.color.set(0x000000);
    this.renderer.toneMappingExposure = c.exposure; this.scene.environmentIntensity = c.env;
    try { localStorage.setItem('ap3d-studio', this.studio); } catch (e) { /* stockage indisponible */ }
    if (this._paused === true) this.renderOnce();
  }
  _setWant(k, v) { this._want[k] = v; this._update(); }
  setActive(v) { this._setWant('active', !!v); }
  _update() {
    const run = this._want.tab && this._want.active && this._want.onscreen;
    if (run && this._paused) { this._paused = false; this.clock.getDelta(); this._fps = { n: 0, t: 0 }; this.renderer.setAnimationLoop(() => this.tick()); }
    else if (!run && !this._paused) { this._paused = true; this.renderer.setAnimationLoop(null); }
  }
  get paused() { return this._paused; }
  resize() {
    const w = this.container.clientWidth || 800, h = this.container.clientHeight || 500;
    this.renderer.setSize(w, h, false); this.composer.setSize(w, h); this.bloomComposer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this._paused === true && this.dims && this.container.clientWidth) this.renderOnce(); // en pause : redessiner une fois après redimensionnement
  }
  _click(e) {
    if (!this._down || Math.hypot(e.clientX - this._down[0], e.clientY - this._down[1]) > 5 || !this.onPick) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    for (const h of this.raycaster.intersectObjects(this.root.children, true)) {
      let o = h.object; if (o.userData.glass || !o.visible) continue;
      while (o && !o.userData.cat) o = o.parent;
      if (o) { this.onPick(o.userData.cat); return; }
    }
  }
  _group(cat) { const g = new THREE.Group(); g.userData.cat = cat; this.root.add(g); return g; }
  _dispose() { // libère géométries + matériaux (programmes/uniforms GPU) ; les textures photo sont gérées par PH.retainOnly (cache LRU)
    // matériaux : libérés seulement APRÈS le rendu de la nouvelle config (sinon three détruit puis recompile les mêmes shaders à chaque échange)
    const mats = this._oldMats || (this._oldMats = new Set());
    this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) mats.add(m); });
    this.root.clear();
  }
  _flushMats() { if (!this._oldMats || !this._oldMats.size) return; const m = this._oldMats; this._oldMats = null; for (const x of m) x.dispose(); }
  _usedTextures() { const u = new Set(); this.root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k in m) { const v = m[k]; if (v && v.isTexture) u.add(v); } }); return u; }
  setBuild(b) {
    this._dispose(); this.airflowGroup = null; this.airflowData = null;
    const k = this.kit = new Kit(this.rgb); k.refresh = () => { if (this._paused) this.renderOnce(); }; // modèles glTF chargés en différé
    this.glassMeshes = []; this.over = [];
    if (!b.case) { this.dims = null; this.contact.visible = false; this.interior.intensity = 0; this._flushMats(); PH.retainOnly(new Set()); T.retainOnly(new Set()); return; }
    const aioF = b.cooler && b.cooler.kind === 'aio' && !(b.case.radTop || []).includes(b.cooler.radiator) && (b.case.radFront || []).includes(b.cooler.radiator);
    const C = buildCase(k, b.case, look(b.case.id), { noFrontFans: aioF });
    const Lt = C.layout; const { W, H, D } = Lt; this.dims = { W, H, D, mesh: !b.case.glass };
    const caseG = this._group('case'); caseG.add(C.group); this.glassMeshes = C.glass;
    for (const m of C.glass) m.visible = this.glassVisible;
    const P = (u, v, z) => new THREE.Vector3(Lt.ox + u, Lt.oy - v, z); // repère carte mère → boîtier
    // ---- carte mère / CPU ----
    let A = null; const F = this.focus = {};
    if (b.mobo) {
      const g = this._group('mobo'); const m = buildMobo(k, b.mobo, look(b.mobo.id)); m.position.set(Lt.ox, Lt.oy, Lt.boardZ); g.add(m); A = m.userData.anchors; F.mobo = P(A.bw / 2, A.bh * 0.4, Lt.boardZ); F.ram = P(A.dimm[0] + 0.15, A.dimmV, Lt.boardZ + 0.2); F.socket = P(A.socket[0], A.socket[1], Lt.boardZ);
      // standoffs visibles sous la carte
      if (b.cpu) { const cg = this._group('cpu'); const c = buildCPU(k, b.cpu); c.position.copy(P(A.socket[0], A.socket[1], Lt.boardZ + 0.03)); cg.add(c); }
    }
    // ---- mémoire ----
    let ramTop = 0;
    if (b.ram && A) {
      const g = this._group('ram'); const n = A.dimm.length, kk = Math.min(b.ram.modules, n);
      const idx = kk === 2 && n === 4 ? [1, 3] : [...Array(kk).keys()];
      idx.forEach((i, j) => { const s = buildStick(k, b.ram, look(b.ram.id), j * 0.25); s.position.copy(P(A.dimm[i], A.dimmV, Lt.boardZ + 0.02)); g.add(s); });
    }
    // ---- carte graphique ----
    let gpuG = null, gpuInfo = null;
    if (b.gpu && A) {
      const g = gpuG = this._group('gpu'); const m = buildGPU(k, b.gpu, look(b.gpu.id));
      m.position.set(Lt.ox, Lt.oy - A.slotV + 0.03, Lt.boardZ + 0.1); g.add(m); gpuInfo = { m, ...m.userData.size }; F.gpu = new THREE.Vector3(Lt.ox + gpuInfo.L * 0.5, m.position.y - gpuInfo.Th * 0.5, m.position.z + gpuInfo.H * 0.5);
      const end = Lt.ox + m.userData.size.L, limit = Lt.ox + (b.case.maxGpu || 9999) * MM;
      if (end > limit) { const { H: gh, Th } = m.userData.size; const o = redBox(end - limit + 0.04, Th + 0.06, gh + 0.06); o.position.set((limit + end) / 2, m.position.y - Th / 2, m.position.z + gh / 2); o.userData.over = true; g.add(o); this.over.push(o); }
    }
    // ---- stockage ----
    if ((b.ssd || []).length) {
      const g = this._group('ssd'); let mi = 0, si = 0; const order = A ? [...A.m2.keys()].sort((a, b) => (A.m2Covered[a] - A.m2Covered[b]) || (b === 0) - (a === 0)) : [];
      for (const s of b.ssd) {
        if (s.iface === 'M.2 NVMe' && A && mi < order.length) { const [u, v] = A.m2[order[mi++]]; const m = buildM2(k, s, look(s.id)); m.position.copy(P(u, v, Lt.boardZ + 0.012)); g.add(m); }
        else if (s.iface !== 'M.2 NVMe') { const m = buildSSD25(k, s); m.position.set(Lt.kind === 'a3' ? -D / 2 + 1.0 : D / 2 - 1.15 - si * 0.2, Lt.shroudTop + 0.04 + si * 0.08, W / 2 - 0.6); g.add(m); si++; }
      }
    }
    // ---- alimentation ----
    let psuG = null;
    if (b.psu) {
      const g = psuG = this._group('psu'); const m = buildPSU(k, b.psu, look(b.psu.id)); const { l, h, w } = m.userData.size; const p = Lt.psu;
      if (p.rot === 'std') { m.position.set(p.x + l / 2, p.y + h / 2, p.z); }
      else if (p.rot === 'o11') { m.rotation.x = Math.PI / 2; m.position.set(p.x, p.y, p.z); }
      else { m.rotation.z = Math.PI / 2; m.position.set(p.x, p.y, p.z); }
      g.add(m);
      if (b.case.maxPsu && b.psu.length > b.case.maxPsu && p.rot === 'std') { const ex = (b.psu.length - b.case.maxPsu) * MM; const o = redBox(ex + 0.02, h + 0.04, w + 0.04); o.position.set(p.x + l - ex / 2, p.y + h / 2, p.z); g.add(o); this.over.push(o); }
    }
    // ---- refroidissement ----
    let aioTop = false, aioFront = false;
    if (b.cooler && A) {
      const g = this._group('cooler'); const c = b.cooler; const sock = P(A.socket[0], A.socket[1], Lt.boardZ + 0.05);
      if (c.kind === 'air') {
        const m = buildAir(k, c, look(c.id)); m.position.copy(sock); g.add(m);
        if (c.height > b.case.maxCooler) { const ex = (c.height - b.case.maxCooler) * MM; const o = redBox(1.4, 1.4, ex); o.position.set(sock.x, sock.y, sock.z + c.height * MM - ex / 2); g.add(o); this.over.push(o); }
      } else {
        const pump = buildPump(k, c, look(c.id)); pump.position.copy(sock); g.add(pump);
        const rad = buildRadiator(k, c, look(c.id)); const RL = rad.userData.L;
        aioTop = (b.case.radTop || []).includes(c.radiator); aioFront = !aioTop && (b.case.radFront || []).includes(c.radiator);
        if (aioTop || !aioFront) { rad.position.set(Math.max(-D / 2 + 0.3 + RL / 2, Math.min(D / 2 - 0.35 - RL / 2, -D / 2 + 0.3 + RL / 2)), H / 2 - 0.1 - 0.19, Lt.topZ); }
        else { rad.rotation.z = -Math.PI / 2; rad.position.set(D / 2 - 0.32, H / 2 - 0.25 - RL / 2, 0.05); }
        g.add(rad); F.aio = rad.position.clone().lerp(sock, 0.5);
        if (!aioTop && !aioFront) { const o = redBox(RL, 0.7, 1.3); o.position.copy(rad.position); g.add(o); this.over.push(o); }
        this.root.updateMatrixWorld(true);
        // tuyaux gainés : sortent horizontalement de la pompe, grande courbe, entrent dans le raccord du radiateur dans l'axe
        const tubeM = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.7, metalness: 0.05, map: T.grooves('#18191b', '#0a0a0b', 40, true, [1, 30]) });
        const fitM = k.metal(0x1b1c1f, 0.35);
        const toRoot = (obj, v) => this.root.worldToLocal(obj.localToWorld(v.clone()));
        const portDir = new THREE.Vector3(0, -1, 0).applyQuaternion(rad.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()).invert());
        pump.userData.tubeOut.forEach((po, i) => {
          const a = toRoot(pump, po), b2 = toRoot(rad, rad.userData.ports[i]);
          const a1 = a.clone().add(new THREE.Vector3(0.22, 0, 0.02)), b1 = b2.clone().addScaledVector(portDir, 0.38);
          const mid = a1.clone().lerp(b1, 0.5); mid.z = Math.max(a1.z, b1.z) + 0.12 + i * 0.05;
          const curve = new THREE.CatmullRomCurve3([a, a1, mid, b1, b2], false, 'centripetal');
          g.add(k.sh(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.068, 14), tubeM)));
          for (const [p, d] of [[a, new THREE.Vector3(1, 0, 0)], [b2, portDir]]) { const f = k.cyl(0.085, 0.12, fitM, 18); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); f.position.copy(p).addScaledVector(d, 0.03); g.add(f); }
        });
        // façade : le radiateur + ventilateurs empiète-t-il sur la carte graphique ? (zone en rouge, avertissement conservé)
        if (aioFront && gpuInfo) { const inner = rad.position.x - 0.19 - 0.25, end = Lt.ox + gpuInfo.L;
          if (end > inner) { const m = gpuInfo.m; const o = redBox(end - inner + 0.02, gpuInfo.Th + 0.06, gpuInfo.H + 0.06); o.position.set((inner + end) / 2, m.position.y - gpuInfo.Th / 2, m.position.z + gpuInfo.H / 2); g.add(o); this.over.push(o); } }
      }
    }
    // ---- câbles gainés (alimentation → carte mère / GPU) ----
    if (b.psu && A) {
      const g = psuG; const cab = k.plastic(0x0c0d0f, 0.85);
      const bundle = (pts, n, r, axis) => { for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * r * 2.05; g.add(k.tube(pts.map(p => axis === 'y' ? [p[0], p[1] + off, p[2]] : axis === 'x' ? [p[0] + off, p[1], p[2]] : [p[0], p[1], p[2] + off]), r, cab, 32, 6)); } };
      const c24 = P(A.atx24[0], A.atx24[1], Lt.boardZ + 0.14);
      const gx = Lt.ox + 2.62 > D / 2 - 0.4 ? D / 2 - 0.5 : Lt.ox + 2.62;
      bundle([[gx, c24.y, Lt.trayZ - 0.05], [gx + 0.02, c24.y, Lt.trayZ + 0.12], [c24.x + 0.12, c24.y, c24.z], [c24.x + 0.04, c24.y, c24.z]], 6, 0.022, 'y');
      const eps = P(A.eps[0], A.eps[1], Lt.boardZ + 0.12);
      bundle([[eps.x, Lt.oy + 0.2, Lt.trayZ - 0.05], [eps.x, Lt.oy + 0.18, Lt.trayZ + 0.1], [eps.x, eps.y + 0.12, eps.z], [eps.x, eps.y + 0.04, eps.z]], 4, 0.02, 'x');
      if (gpuInfo) {
        for (const cp of gpuInfo.m.userData.conn) { const w = this.root.worldToLocal(gpuInfo.m.localToWorld(cp.clone())); bundle([[w.x, Lt.shroudTop + 0.02, Lt.trayZ + 0.25], [w.x, Lt.shroudTop + 0.4, w.z - 0.1], [w.x, w.y - 0.4, w.z + 0.15], [w.x, w.y - 0.05, w.z + 0.02]], 4, 0.02, 'x'); }
      }
    }
    // ---- ventilateurs ajoutés ----
    const added = (b.fans || []).flatMap(f => Array(f.count).fill(f));
    if (added.length) {
      const g = this._group('fans'); const slots = [];
      if (Lt.bottomSlots) for (const x of Lt.bottomSlots) slots.push({ p: [x, Lt.shroudTop + 0.14, Lt.topZ], r: 'bottom' });
      if (!Lt.rearFan) slots.push({ p: [-D / 2 + 0.17, Lt.rearFanY, Lt.rearZ], r: 'rear' });
      if (!aioFront) for (let i = Lt.usedFront; i < Lt.frontFanSlots.length; i++) slots.push({ p: [Lt.frontX, Lt.frontFanSlots[i], 0.05], r: 'front' });
      if (!aioTop) for (const x of Lt.topSlots) slots.push({ p: [x, H / 2 - 0.17, Lt.topZ], r: 'top' });
      added.slice(0, slots.length).forEach((fd, i) => {
        const s = slots[i]; const lf = look(fd.id); const mk = () => k.fan({ size: (fd.size || 120) / 100, thick: 0.25, style: lf.fan || 'black', rgb: fd.rgb, phase: 1 + i * 0.18 });
        const f = lf.glb ? buildGLBFan(k, fd, lf, mk) : mk();
        if (s.r === 'top') f.rotation.x = Math.PI / 2; else if (s.r === 'bottom') f.rotation.x = -Math.PI / 2; else f.rotation.y = s.r === 'rear' ? -Math.PI / 2 : Math.PI / 2;
        f.position.set(...s.p); g.add(f);
      });
    }
    // ---- lumières intérieures ----
    this.root.position.set(0, H / 2 + 0.1, 0);
    this.contact.visible = true; this.contact.scale.set(D * 1.3, W * 1.3, 1);
    this.interior.position.set(0, H / 2 + 0.1 + H * 0.25, Lt.boardZ + 1.0);
    this.fillIn.position.set(D * 0.15, H / 2 + 0.1 + H * 0.05, Lt.boardZ + 1.3);
    this.inner2.position.set(D * 0.3, H / 2 + 0.1 - H * 0.2, Lt.boardZ + 0.9);
    this.work.position.set(D * 0.3, H + 0.02, W / 2 - 0.25); this.work.target.position.set(-D * 0.15, H * 0.35, -W / 4);
    this.key.target.position.set(0, H / 2, 0);
    // zones RGB pilotables séparément : boîtier, ventilateurs, mémoire, carte graphique, refroidissement
    { const set = new Set(k.rgbMats);
      for (const grp of this.root.children) { const cat = grp.userData.cat; if (!cat) continue;
        grp.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) if (set.has(m)) m.userData.zone = cat === 'cooler' ? 'cooler' : m.userData.fanRgb ? 'fans' : ZONE_OF[cat] || 'case'; }); } }
    for (const g of this.root.children) this._merge(g);
    this.spinners = k.spinners; this.rgbMats = k.rgbMats; this._glowSet = new Set(k.rgbMats); this.root.traverse(o => { if (o.material && o.material.userData && o.material.userData.glow) this._glowSet.add(o.material); });
    this.root.updateMatrixWorld(true);
    if (this.airflowEnabled) this.createAirflow();
    { const u = this._usedTextures(); PH.retainOnly(u); T.retainOnly(u); } // textures des pièces retirées : libérées (on garde la config précédente pour les allers-retours)
    this.applyRGB(this.clock.elapsedTime);
    if (this._paused) this.renderOnce();
  }
  setAirflow(v) {
    this.airflowEnabled = !!v;
    if (this.airflowEnabled && this.dims && !this.airflowGroup) this.createAirflow();
    if (this.airflowGroup) this.airflowGroup.visible = this.airflowEnabled;
    if (this._paused) this.renderOnce();
  }
  createAirflow() {
    if (!this.dims || this.airflowGroup) return;
    const { W, H, D } = this.dims;
    const group = new THREE.Group();
    group.name = 'airflow-visualization';
    const count = 220, intakeCount = 150;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const seedsY = new Float32Array(count);
    const seedsZ = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      phases[i] = ((i * 73) % count) / count;
      seedsY[i] = ((i * 37) % count) / count;
      seedsZ[i] = ((i * 97) % count) / count;
      const blue = i < intakeCount;
      const col = new THREE.Color(blue ? 0x42bdf5 : 0xff8a45);
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.048, vertexColors: true, transparent: true, opacity: 0.88,
      depthWrite: false, sizeAttenuation: true, blending: THREE.AdditiveBlending
    });
    const particles = new THREE.Points(geo, mat);
    particles.frustumCulled = false;
    group.add(particles);

    // Air entering through the front, then leaving through the upper exhaust.
    group.add(new THREE.ArrowHelper(
      new THREE.Vector3(-1, 0, 0), new THREE.Vector3(D / 2 - 0.22, 0.5, 0),
      Math.max(0.55, D * 0.42), 0x42bdf5, 0.22, 0.11
    ));
    group.add(new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0), new THREE.Vector3(-D * 0.18, H * 0.18, 0),
      Math.max(0.42, H * 0.18), 0xff8a45, 0.20, 0.10
    ));
    group.visible = this.airflowEnabled;
    this.root.add(group);
    this.airflowGroup = group;
    this.airflowData = { particles, positions, phases, seedsY, seedsZ, count, intakeCount, time: 0, W, H, D };
    this.updateAirflow(0);
  }
  updateAirflow(dt) {
    const d = this.airflowData;
    if (!this.airflowEnabled || !d) return;
    d.time += dt;
    for (let i = 0; i < d.count; i++) {
      const phase = (d.phases[i] + d.time * 0.38) % 1;
      const ySeed = d.seedsY[i], zSeed = d.seedsZ[i];
      let x, y, z;
      if (i < d.intakeCount) {
        x = d.D / 2 - 0.18 - phase * (d.D - 0.36);
        y = -d.H * 0.18 + ySeed * d.H * 0.62 + Math.sin(d.time * 3 + i) * 0.025;
        z = (zSeed - 0.5) * (d.W - 0.18);
      } else {
        x = -d.D * 0.18 + (ySeed - 0.5) * d.D * 0.34;
        y = -d.H * 0.12 + phase * (d.H * 0.78);
        z = (zSeed - 0.5) * (d.W - 0.18);
      }
      const n = i * 3;
      d.positions[n] = x; d.positions[n + 1] = y; d.positions[n + 2] = z;
    }
    d.particles.geometry.attributes.position.needsUpdate = true;
  }
  renderOnce() { this.controls.update(); this.renderer.info.reset(); this._renderBloom(); this.composer.render(); this._flushMats(); }
  frameView() {
    const H = this.dims ? this.dims.H : 4.7;
    const d = Math.max(7.5, H * 2.25);
    if (this.dims && this.dims.mesh) this.camera.position.set(d * 0.78, H * 0.95, d * 0.8); // boîtier sans vitre (A3) : 3/4 avant, façade cannelée + pieds + E/S visibles, comme la photo produit
    else this.camera.position.set(d * 0.45, H * 1.05, d);
    this.controls.target.set(0, H / 2 + 0.08, 0); this.controls.update();
  }
  view(name) { // vues prédéfinies (captures)
    if (!this.dims) return; const { W, H, D } = this.dims; const c = this.controls; const y0 = H / 2 + 0.1;
    const w = p => p ? this.root.localToWorld(p.clone()) : null; const F = this.focus || {};
    const at = (p, off) => { const q = w(p); if (!q) return false; this.camera.position.set(q.x + off[0], q.y + off[1], q.z + off[2]); c.target.copy(q); c.update(); return true; };
    const V = {
      front34: () => { this.camera.position.set(D * 1.05, y0 + H * 0.7, W / 2 + 6.4); c.target.set(0, y0, 0); c.update(); },
      side: () => { this.camera.position.set(0.3, y0 + 0.5, W / 2 + 7.6); c.target.set(0, y0, 0); c.update(); },
      rear: () => { this.camera.position.set(-D - 4.5, y0 + 1.8, -2.5); c.target.set(0, y0, 0); c.update(); },
      gpu: () => at(F.gpu, [0.6, -0.9, W / 2 + 2.3]),
      gpuTop: () => at(F.gpu, [0.9, 1.2, W / 2 + 2.4]),
      gpuUnder: () => at(F.gpu, [0.3, -1.25, W / 2 + 2.6]),
      mobo: () => at(F.ram || F.mobo, [1.7, 0.15, W / 2 + 1.5]),
      aio: () => at(F.aio || F.socket, [0.8, -0.6, W / 2 + 3.0]),
      cooler: () => at(F.socket, [2.9, 0.7, W / 2 + 2.6]),
      fans: () => { this.camera.position.set(D / 2 + 3.4, y0 + 0.8, W / 2 + 2.4); c.target.set(D / 2, y0 + 0.2, 0); c.update(); },
    }[name]; if (V) V();
  }
  setGlass(v) { this.glassVisible = v; for (const m of this.glassMeshes || []) m.visible = v; }
  setRGB(o) { Object.assign(this.rgb, o); }
  applyRGB(t) {
    const { mode: gMode, color: gColor, brightness, speed, on } = this.rgb; const zones = this.rgb.zones || {};
    const gBase = new THREE.Color(gColor); const zBase = {};
    let anyRainbow = gMode === 'arc-en-ciel';
    for (const m of this.rgbMats || []) {
      const ph = m.userData.phase || 0, bi = m.userData.base ?? 3;
      const z = zones[m.userData.zone] || {}; const mode = z.mode || gMode;
      const base = z.color ? (zBase[z.color] || (zBase[z.color] = new THREE.Color(z.color))) : gBase;
      if (!on || z.on === false || mode === 'off') { m.emissiveIntensity = 0; continue; }
      if (mode === 'arc-en-ciel') anyRainbow = true;
      let c = base.clone(), kk = 1;
      if (mode === 'respiration') kk = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * 2.2 * speed));
      else if (mode === 'arc-en-ciel') c.setHSL((t * 0.12 * speed + ph * 0.25) % 1, 1, 0.55);
      else if (mode === 'vague') kk = 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(t * 3 * speed - ph * 4));
      else if (mode === 'spectre') c.setHSL((t * 0.08 * speed) % 1, 1, 0.55); // toutes les LED de la même teinte, qui défile
      else if (mode === 'eclair') kk = ((t * speed * 1.6 + ph * 0.7) % 1) < 0.12 ? 1.4 : 0.06; // flash bref périodique
      if (m.userData.argb) { // dégradé réparti (arc-en-ciel) ou couleur unie : même matériau, carte d'émission échangée
        if (mode === 'arc-en-ciel') { m.emissiveMap = PH.rainbowTex(); m.emissive.setRGB(1, 1, 1); } else { m.emissiveMap = PH.whiteTex(); m.emissive.copy(c); }
        m.emissiveIntensity = bi * brightness * kk; continue;
      }
      m.emissive.copy(c); m.emissiveIntensity = bi * brightness * kk;
    }
    if (anyRainbow) PH.rainbowTex().offset.x = -(t * 0.12 * speed) % 1;
    const lit = on && gMode !== 'off' && (this.rgbMats || []).length;
    const c = gMode === 'arc-en-ciel' || gMode === 'spectre' ? new THREE.Color().setHSL((t * 0.12 * speed) % 1, 1, 0.6) : gBase;
    this.interior.color.copy(c); this.inner2.color.copy(c);
    this.interior.intensity = lit ? 0.16 * brightness : 0; this.inner2.intensity = lit ? 0.1 * brightness : 0; this.fillIn.intensity = this.dims ? 2.6 : 0; // LED : peu de lumière colorée projetée, l'éclairage neutre domine
    this.work.intensity = this.dims ? 14 : 0;
  }
  tick() {
    const dt = Math.min(0.1, this.clock.getDelta()), t = this.clock.elapsedTime;
    for (const s of this.spinners || []) s.rotation.z += dt * 9;
    this.applyRGB(t);
    this.updateAirflow(dt);
    for (const o of this.over || []) o.material.opacity = 0.35 + 0.25 * Math.sin(t * 5);
    this.controls.autoRotate = this.autoRotate; this.controls.autoRotateSpeed = 1.2;
    this.controls.update();
    this.renderer.info.reset(); this._renderBloom(); this.composer.render(); this._flushMats();
    // qualité adaptative : < 45 i/s → sans GTAO ; < 28 i/s → ombres simples + sans bloom
    const f = this._fps; f.n++; f.t += dt;
    if (!this.noAdapt && f.t > 2.5) { const fps = this.fps = f.n / f.t; f.n = 0; f.t = 0;
      if (fps < 45 && this.ao.enabled) this.ao.enabled = false;
      else if (fps < 28 && this.mix.uniforms.bloomOn.value) { this.mix.uniforms.bloomOn.value = 0; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.lowQuality = true; }
      else if (fps < 20 && this.renderer.getPixelRatio() > 0.76) { this.renderer.setPixelRatio(Math.max(0.75, this.renderer.getPixelRatio() * 0.75)); this.resize(); this.quality = 'résolution réduite'; } }
  }
  // Fusion des maillages statiques par matériau (réduit fortement les appels de dessin)
  _merge(group) {
    group.updateMatrixWorld(true);
    const skip = new Set(); for (const sp of this.kit.spinners) sp.traverse(o => skip.add(o));
    const rgb = new Set(this.kit.rgbMats); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const buckets = new Map();
    group.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || skip.has(o) || o.userData.glass || o.userData.over || o.userData.keep) return;
      const m = o.material; if (Array.isArray(m) || m.transparent || rgb.has(m) || m.userData.glow) return;
      (buckets.get(m) || buckets.set(m, []).get(m)).push(o);
    });
    for (const [mat, list] of buckets) {
      if (list.length < 2) continue;
      const keepUv1 = list.every(o => o.geometry.attributes.uv1); // AO cuite (glTF Blender) : 2e jeu d'UV conservé à la fusion
      const geos = list.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a) && !(keepUv1 && a === 'uv1')) g.deleteAttribute(a); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); g.clearGroups(); return g; });
      const merged = mergeGeometries(geos); geos.forEach(g => g.dispose()); if (!merged) continue;
      for (const o of list) o.parent.remove(o);
      const mm = new THREE.Mesh(merged, mat); mm.castShadow = mm.receiveShadow = true; group.add(mm);
    }
  }
  _renderBloom() { // passe « LED seules » : tout le reste est rendu en noir
    if (!this.mix.uniforms.bloomOn.value) return;
    const glow = this._glowSet || new Set(); const bg = this.scene.background, fog = this.scene.fog; this.scene.background = null; this.scene.fog = null;
    const hidden = [];
    this.scene.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      if (glow.has(o.material)) return;
      if (o.material.transparent || (o.userData.glass && !o.userData.opaque)) { o.visible = false; hidden.push(o); return; }
      this._saved.set(o, o.material); o.material = this._black;
    });
    this.renderer.setClearColor(0x000000, 1); this.bloomComposer.render();
    for (const [o, m] of this._saved) o.material = m; this._saved.clear(); hidden.forEach(o => o.visible = true);
    this.scene.background = bg; this.scene.fog = fog;
  }
  snapshot() { return this.renderer.domElement.toDataURL('image/png'); }
  stats() { return { ...this.renderer.info.render, geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures }; }
}
