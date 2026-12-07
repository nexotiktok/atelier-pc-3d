// Animation d'ouverture de l'accueil (≈ 6,5 s, passable) — vraie 3D temps réel, même moteur que le configurateur.
// Scénario : un ventilateur seul dans le noir → il éclate en centaines de pièces (touches, barrettes, vis, puces)
// qui tourbillonnent puis viennent se poser sur un PC monté ; un balayage lumineux le révèle de bas en haut,
// l'A-RGB s'allume, la caméra recule et le titre géant se lève derrière la tour.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PCScene } from './scene3d.js';

const T_FAN = 0.0, T_BURST = 1.15, T_REVEAL = 2.05, D_REVEAL = 1.75, T_RGB = 3.55, T_TITLE = 2.6, T_UI = 4.6, T_END = 7.2;
const ease = { out: x => 1 - Math.pow(1 - x, 3), inOut: x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, outExpo: x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x) };
const clamp01 = x => Math.max(0, Math.min(1, x));
const seg = (t, a, d) => clamp01((t - a) / d);

class IntroScene extends PCScene {
  // fond : studio noir (on n'écrit pas la préférence clair/sombre de l'utilisateur)
  setStudio() {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#0d0e11'); gr.addColorStop(0.6, '#08090b'); gr.addColorStop(1, '#040405');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 512); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = t; this.floor.material.color.set(0x050506); this.floor.material.roughness = 0.3;
    this.contact.material.opacity = 0.9; this.renderer.toneMappingExposure = 1.0; this.scene.environmentIntensity = 0.62;
  }

  renderOnce() { /* l'intro tourne toujours en boucle : pas de rendu « à l'arrêt » (il compilerait tout le PC d'un bloc) */ }

  stage(build) {
    this.controls.enabled = false; this.renderer.localClippingEnabled = true;
    this.rgb.mode = 'arc-en-ciel'; this.rgb.brightness = 1;
    this.setBuild(build);
    const { W, H, D } = this.dims; this.H = H;
    this.y0 = H / 2 + 0.1;
    // révélation : plan de coupe horizontal qui monte (tout ce qui est au-dessus reste invisible)
    const box = new THREE.Box3().setFromObject(this.root); this.box = box;
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), box.min.y - 0.05);
    this._clipAll();
    this._black.clippingPlanes = [this.clip];
    this.root.visible = false; this.ready = false; this.hold = 0; // le PC n'est montré (et compilé) qu'au balayage
    this._scan(W, D);
    this._fan(W);
    this._shards(box);
    this._title();
    this.key.intensity = 0; // la lumière principale « s'allume » avec le balayage
    // caméra : départ serré sur le ventilateur, arrivée en 3/4 sur la vitre
    const narrow = this.camera.aspect < 1;
    const d = Math.max(7.5, H * 2.25) * (narrow ? 1.75 : 1.3);
    this.camEnd = new THREE.Vector3(d * 0.42, H * 0.98, d);
    this.camStart = this.fanPos.clone().add(new THREE.Vector3(0.55, 0.3, 3.1));
    this.lookEnd = new THREE.Vector3(0, this.y0 + (narrow ? 0.9 : 0.15), 0);
    if (!narrow) { // écran large : la tour se place dans le tiers droit, le titre court sur toute la largeur
      const dir = new THREE.Vector3().subVectors(this.camEnd, this.lookEnd).setY(0).normalize(), right = new THREE.Vector3().crossVectors(THREE.Object3D.DEFAULT_UP, dir).normalize();
      this.lookEnd.addScaledVector(right, -H * 0.5); this.camEnd.addScaledVector(right, -H * 0.5); this.right = right;
    }
    this.narrow = narrow;
    // lumières d'ambiance colorées (contre-jour cyan / magenta) qui s'allument avec l'A-RGB
    this.rimA = new THREE.PointLight(0x37d4ff, 0, 14, 1.6); this.rimA.position.set(-D * 0.9, H * 1.25, -W * 1.4); this.scene.add(this.rimA);
    this.rimB = new THREE.PointLight(0xff2f8a, 0, 14, 1.6); this.rimB.position.set(D * 1.2, H * 0.8, -W * 1.2); this.scene.add(this.rimB);
    this.camera.position.copy(this.camStart); this.camera.lookAt(this.fanPos);
    this.t = 0;
  }

  _clipAll() { this.root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (!m.clippingPlanes || m.clippingPlanes[0] !== this.clip) { m.clippingPlanes = [this.clip]; m.clipShadows = true; m.needsUpdate = true; } }); }
  // anneau de balayage : cadre lumineux autour de la tour à la hauteur de la coupe
  _scan(W, D) {
    const m = new THREE.MeshBasicMaterial({ color: 0x7fe6ff, toneMapped: false, transparent: true, opacity: 0 });
    const g = new THREE.Group(), w = D + 0.28, d = W + 0.28, th = 0.018;
    for (const [sx, sz, px, pz] of [[w, th, 0, d / 2], [w, th, 0, -d / 2], [th, d, w / 2, 0], [th, d, -w / 2, 0]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(sx, th, sz), m); b.position.set(px, 0, pz); g.add(b);
    }
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    fill.rotation.x = -Math.PI / 2; g.add(fill);
    this.scanM = m; this.scanFill = fill.material; this.scanG = g; this.scene.add(g); this._glowSet.add(m);
  }

  // le ventilateur seul du début (A-RGB), devant la vitre
  _fan(W) {
    const f = this.kit.fan({ size: 1.2, thick: 0.25, style: 'slinf' }); // miroir infini : pales sombres, anneaux lumineux
    this.fanPos = new THREE.Vector3(0, this.y0 + 0.2, W / 2 + 1.1);
    f.position.copy(this.fanPos); this.scene.add(f); this.fanG = f;
    for (const m of this.kit.rgbMats) this._glowSet.add(m);
    this.rgbMats = this.kit.rgbMats; this.spinners = this.kit.spinners;
  }

  // éclats : pièces détachées instanciées (une seule passe de dessin par famille)
  _shards(box) {
    const small = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
    const N = small ? 320 : 760, NG = Math.round(N * 0.14);
    // cibles : sommets tirés au hasard sur les pièces visibles du PC
    const pool = []; this.root.updateMatrixWorld(true);
    this.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.glass || !o.geometry.attributes.position) return; const m = [].concat(o.material)[0]; if (m.transparent) return; pool.push(o); });
    const weights = pool.map(o => Math.min(4000, o.geometry.attributes.position.count)); const tot = weights.reduce((a, b) => a + b, 0);
    const pick = () => { let r = Math.random() * tot; for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; } return pool[pool.length - 1]; };
    const v = new THREE.Vector3();
    const target = () => { const o = pick(), p = o.geometry.attributes.position; v.fromBufferAttribute(p, (Math.random() * p.count) | 0).applyMatrix4(o.matrixWorld); return v.clone(); };
    // familles de formes : touche de clavier, barrette, vis/puce, éclat
    const kinds = [[0.13, 0.07, 0.13], [0.36, 0.05, 0.09], [0.07, 0.07, 0.07], [0.18, 0.025, 0.12], [0.1, 0.1, 0.03]];
    const ymin = box.min.y, ymax = box.max.y, c = new THREE.Vector3(0, this.y0, 0);
    const mk = (n, glow) => {
      const P = [];
      for (let i = 0; i < n; i++) {
        const tg = target(), k = kinds[(Math.random() * kinds.length) | 0], s = 0.75 + Math.random() * 0.7;
        const dir = new THREE.Vector3().randomDirection(); dir.y *= 0.55;
        const mid = c.clone().addScaledVector(dir.normalize(), 3.2 + Math.random() * 4.2); mid.y += (Math.random() - 0.35) * 2.5;
        const h = (tg.y - ymin) / Math.max(0.01, ymax - ymin);
        P.push({ tg, mid, sc: new THREE.Vector3(k[0] * s, k[1] * s, k[2] * s), t0: T_BURST + Math.random() * 0.35, ta: T_REVEAL + h * D_REVEAL + (Math.random() - 0.5) * 0.12,
          ax: new THREE.Vector3().randomDirection(), spin: (Math.random() * 2 - 1) * 9, swirl: (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.6), q0: new THREE.Quaternion().random() });
      }
      return P;
    };
    const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.16);
    const darkM = new THREE.MeshPhysicalMaterial({ color: 0x1d2025, metalness: 0.85, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const glowM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.shardSets = [];
    for (const [n, mat, glow] of [[N - NG, darkM, false], [NG, glowM, true]]) {
      const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = !glow;
      const P = mk(n, glow);
      if (glow) { const col = new THREE.Color(); P.forEach((p, i) => { col.setHSL((0.5 + i / n * 0.45) % 1, 1, 0.6); im.setColorAt(i, col); }); this._glowSet.add(glowM); }
      this.scene.add(im); this.shardSets.push({ im, P });
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._qs = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  _updateShards(t) {
    const { _m: M, _q: q, _qs: qs, _p: p, _s: s } = this; const src = this.fanPos;
    for (const { im, P } of this.shardSets) {
      for (let i = 0; i < P.length; i++) {
        const a = P[i]; let k = 0;
        if (t < a.t0) { s.set(0, 0, 0); p.copy(src); }
        else if (t < a.ta - 1.05) { // éclatement : du ventilateur vers l'orbite
          const u = ease.outExpo(seg(t, a.t0, 0.9)); p.lerpVectors(src, a.mid, u); k = Math.min(1, u * 1.6); s.copy(a.sc).multiplyScalar(k);
          const ang = a.swirl * (t - a.t0) * 0.35; p.sub(src); p.applyAxisAngle(THREE.Object3D.DEFAULT_UP, ang * u); p.add(src);
        } else if (t < a.ta) { // convergence en spirale vers sa place sur le PC
          const u = ease.inOut(seg(t, a.ta - 1.05, 1.05)), from = this._from || (this._from = new THREE.Vector3());
          from.copy(a.mid).sub(src).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a.swirl * (a.ta - 1.05 - a.t0) * 0.35).add(src);
          p.lerpVectors(from, a.tg, u); const r = (1 - u) * 1.2; p.x += Math.sin(u * 6 + a.swirl) * r * 0.25; p.z += Math.cos(u * 6 + a.swirl) * r * 0.25;
          s.copy(a.sc).multiplyScalar(1 - Math.pow(u, 6) * 0.85);
        } else { s.set(0, 0, 0); p.copy(a.tg); }
        qs.setFromAxisAngle(a.ax, a.spin * t * 0.25); q.copy(a.q0).multiply(qs);
        M.compose(p, q, s); im.setMatrixAt(i, M);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  }

  // titre géant derrière la tour : une plaque par lettre, levée en cascade
  _title(text = 'ATELIER PC') {
    const g = new THREE.Group(), font = '900 300px "Arial Black", "Helvetica Neue", Arial, sans-serif';
    const cv0 = document.createElement('canvas').getContext('2d'); cv0.font = font;
    const em = 300, unit = 1 / em, letters = [];
    let x = 0; const track = -0.035 * em;
    for (const ch of text) { const w = ch === ' ' ? em * 0.32 : cv0.measureText(ch).width; letters.push({ ch, x, w }); x += w + track; }
    const total = x - track, scale = 15 / (total * unit); this.titleW = 15; // ≈ 15 unités de large
    this.letters = [];
    letters.forEach(({ ch, x, w }, i) => {
      if (ch === ' ') return;
      const cv = document.createElement('canvas'); cv.width = Math.ceil(w + 40); cv.height = 360; const c = cv.getContext('2d');
      c.font = font; c.textBaseline = 'alphabetic';
      const gr = c.createLinearGradient(0, 40, 0, 300); gr.addColorStop(0, '#f4f5f6'); gr.addColorStop(1, '#9ea4ab'); c.fillStyle = gr; c.fillText(ch, 20, 290);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cv.width * unit * scale, cv.height * unit * scale), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      m.position.set((x - 20 + cv.width / 2 - total / 2) * unit * scale, 0, 0); m.userData.i = i; g.add(m); this.letters.push(m);
    });
    // derrière la tour, face à la caméra finale, assiette basse (le haut du PC dépasse du mot)
    this.titleG = g; this.scene.add(g);
  }
  _placeTitle() {
    const dir = new THREE.Vector3().subVectors(this.camEnd, this.lookEnd).normalize();
    this.titleG.position.set(0, 0, 0).addScaledVector(dir, -5.5); this.titleG.position.y = this.narrow ? this.H * 1.3 : this.H * 0.4;
    if (this.right) this.titleG.position.addScaledVector(this.right, -this.titleW * 0.47); // le mot finit derrière la tour : seule la fin est mordue
    if (this.narrow) this.titleG.scale.setScalar(0.42);
    this.titleG.lookAt(this.titleG.position.clone().add(dir));
  }

  tick() {
    const dt = Math.min(0.05, this.clock.getDelta()); if (!this.camEnd) return;
    // le PC compile en tâche de fond pendant le ventilateur et l'éclatement ; s'il n'est pas prêt, ralenti puis attente
    let de = dt;
    if (!this.ready && this.t > T_REVEAL - 0.7) { this.hold += dt; de = this.t > T_REVEAL - 0.12 ? 0 : dt * 0.15; if (this.hold > 8) this.ready = true; }
    if (this.ready && !this.root.visible && this.t > T_REVEAL - 0.15) this.root.visible = true;
    const t = this.t += de;
    if (!this._placed) { this._placeTitle(); this._placed = true; }
    // ventilateur seul : apparaît, tourne, puis se dissout dans l'éclatement
    const fin = ease.out(seg(t, T_FAN, 0.7)), fout = seg(t, T_BURST - 0.1, 0.35);
    this.fanG.scale.setScalar(Math.max(0.001, fin * (1 - fout)) * (1 + 0.04 * Math.sin(t * 3))); this.fanG.visible = fout < 1;
    this.fanG.rotation.y = -0.25 + t * 0.12;
    const spin = 9 * (0.4 + Math.min(1, t / 1.2)); for (const s of this.spinners || []) s.rotation.z += dt * spin;
    // balayage + plan de coupe
    const r = seg(t, T_REVEAL, D_REVEAL), h = this.box.min.y - 0.05 + (this.box.max.y - this.box.min.y + 0.12) * r;
    this.clip.constant = h; this.scanG.position.y = h;
    const sa = r > 0 && r < 1 ? 1 : Math.max(0, 1 - (t - T_REVEAL - D_REVEAL) * 3) * (r >= 1 ? 1 : 0);
    this.scanM.opacity = sa; this.scanFill.opacity = sa * 0.07;
    this.key.intensity = 2.2 * ease.inOut(seg(t, T_REVEAL + 0.2, 1.6));
    this._updateShards(t);
    if (r < 1 && (this._fc = (this._fc || 0) + 1) % 8 === 0) this._clipAll(); // pièces chargées en différé (glTF) : coupées elles aussi
    // allumage A-RGB : éclair puis régime normal
    const on = seg(t, T_RGB, 0.25), settle = seg(t, T_RGB + 0.25, 0.9);
    this.rgb.brightness = t < T_RGB ? 0.45 : 1 + 0.9 * on * (1 - settle); // ventilateur seul : lueur retenue (pas de halo blanc)
    this.applyRGB(t);
    const amb = ease.inOut(seg(t, T_RGB, 1.2)); this.rimA.intensity = 26 * amb; this.rimB.intensity = 18 * amb;
    // titre : lettres qui montent en cascade
    for (const m of this.letters) { const u = ease.out(seg(t, T_TITLE + m.userData.i * 0.07, 0.8)); m.material.opacity = u * 0.92; m.position.y = (1 - u) * -1.4; }
    // caméra : du ventilateur au plan large, puis lente orbite
    const cu = ease.inOut(seg(t, 0.55, 4.1)), orbit = (t - 4.6) > 0 ? (t - 4.6) * 0.035 : 0;
    const cam = this.camera.position.lerpVectors(this.camStart, this.camEnd, cu);
    if (orbit) cam.applyAxisAngle(THREE.Object3D.DEFAULT_UP, orbit);
    const look = this._look || (this._look = new THREE.Vector3()); look.lerpVectors(this.fanPos, this.lookEnd, ease.inOut(seg(t, 0.8, 3.4)));
    this.camera.lookAt(look);
    this.renderer.info.reset(); this._renderBloom(); this.composer.render();
    // qualité adaptative minimale
    const f = this._fps; f.n++; f.t += dt; if (f.t > 1.2) { const fps = f.n / f.t; f.n = 0; f.t = 0; if (fps < 40 && this.ao.enabled) this.ao.enabled = false; else if (fps < 24) this.mix.uniforms.bloomOn.value = 0; }
    if (this.onTime) this.onTime(t);
  }

  destroy() {
    this._want.active = false; this._update(); this.renderer.setAnimationLoop(null);
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) { m.map?.dispose?.(); m.dispose(); } });
    this.composer.dispose?.(); this.bloomComposer.dispose?.(); this.renderer.dispose(); this.renderer.forceContextLoss?.();
    this.renderer.domElement.remove();
  }
}

// Lance l'intro dans #intro ; résout quand elle est finie (ou passée)
export function playIntro(build, { onReady } = {}) {
  const root = document.getElementById('intro'), stage = document.getElementById('introStage');
  return new Promise(done => {
    let sc = null, over = false;
    const finish = () => {
      if (over) return; over = true;
      root.classList.add('out'); document.documentElement.classList.remove('intro-lock');
      setTimeout(() => { sc?.destroy(); window.__intro = null; root.remove(); document.documentElement.classList.remove('intro'); done(); }, 800);
    };
    document.getElementById('introSkip').onclick = finish;
    const key = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); removeEventListener('keydown', key); } };
    addEventListener('keydown', key);
    addEventListener('wheel', () => { if (sc && sc.t > 1.5) finish(); }, { passive: true, once: true });
    try {
      sc = window.__intro = new IntroScene(stage); sc.noAdapt = true; sc._setWant('active', false); // boucle coupée tant que tout n'est pas prêt
      sc.stage(build);
      sc.onTime = t => { root.style.setProperty('--p', Math.min(1, t / T_END)); if (t > T_UI) root.classList.add('ui'); if (t > T_END) finish(); };
      // démarrage immédiat (ventilateur + éclats : peu de shaders) ; le PC complet compile en parallèle (KHR_parallel_shader_compile)
      const go = () => {
        root.classList.add('run'); onReady?.(); sc.t = 0; sc._setWant('active', true); sc.clock.getDelta();
        setTimeout(() => {
          sc.root.visible = true; let p;
          try { p = sc.renderer.compileAsync(sc.root, sc.camera, sc.scene); } catch (e) { p = Promise.resolve(); }
          sc.root.visible = false;
          Promise.race([p, new Promise(r => setTimeout(r, 9000))]).catch(() => 0).then(() => { sc.ready = true; });
        }, 120);
      };
      setTimeout(go, 150);
    } catch (e) { console.warn('intro', e); finish(); }
  });
}
