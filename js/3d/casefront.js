// Générateur de façades de boîtier, piloté par le relevé photo de case-profiles.js.
// Tout est en volume : cadres extrudés, tôles réellement ajourées (trous en alpha-test, on voit les ventilateurs derrière),
// verre, lamelles de bois, nervures, bandes A-RGB en relief, poignées, connectique. Repère : la façade est le plan x = fx,
// u = horizontale vue de face (u > 0 à droite, soit z < 0), v = verticale.
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';

export function buildFront(k, g, c) {
  const { P, W, H, fx, body, white, glassMat } = c;
  const dark = P.dark ? 0x0c0d0f : null;
  const isWhite = white || (P.col == null && body > 0xa00000);
  const perfColor = P.col ?? (isWhite ? 0xdfe2e5 : 0x101113);
  const at = (o, u, v, x = 0) => { o.position.set(fx + x, v, -u); return o; };
  const plane = (w, h, mat, u, v, x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.y = Math.PI / 2; return at(m, u, v, x); };
  const slab = (w, h, d, mat, u, v, x, r = 0) => { const m = r > 0 ? k.rbox(d, h, w, r, mat) : k.box(d, h, w, mat); return at(m, u, v, x - d / 2); };
  const perf = (kind, w, h, color, density = 4, o = {}) => new THREE.MeshStandardMaterial({ color, alphaMap: T.perforation(kind, [w * density, h * density]), alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.55, ...o });
  const out = { fansVisible: false };
  const chin = (P.chin || 0) * MM;
  const panelMat = P.gloss ? new THREE.MeshPhysicalMaterial({ color: body, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 })
    : P.brushed ? new THREE.MeshStandardMaterial({ color: body === 0x151618 ? 0x1d1e21 : body, metalness: 0.65, roughness: 0.4, roughnessMap: T.brushed('#ffffff', [1, 10]) })
    : k.painted(dark ?? body, 0.5, { metalness: 0.3 });
  const woodMat = () => new THREE.MeshStandardMaterial({ map: T.wood([1, 1]), roughness: 0.6, metalness: 0 });
  const accentMat = () => P.accent === 'wood' ? woodMat() : k.painted(P.accent, 0.4, { metalness: 0.5 });

  // cadre extrudé autour d'une ouverture (bords en mm : gauche, droite, haut, bas)
  const frame = (l, r, t, b, depth = 0.045, rad = 0.035, mat = body === undefined ? null : k.painted(body, 0.5, { metalness: 0.3 })) => {
    const s = k.roundRect(W, H, rad); const ow = W - l - r, oh = H - t - b;
    s.holes.push(k.roundRect(ow, oh, 0.02, (l - r) / 2, (b - t) / 2));
    const m = k.extrude(s, depth, mat, 0.006); m.rotation.y = Math.PI / 2; m.position.x = fx - depth; g.add(m);
    return { w: ow, h: oh, u: (l - r) / 2, v: (b - t) / 2 };
  };
  // tôle perforée + filtre plus fin juste derrière (deux couches, comme sur les façades « airflow »)
  const meshPane = (o, kind, density) => {
    const big = kind === 'big'; const kk = big ? 'round' : kind;
    g.add(plane(o.w, o.h, perf(kk, o.w, o.h, perfColor, big ? 0.9 : density ?? (kk === 'fine' ? 5 : kk === 'tri' ? 2.2 : 3.2)), o.u, o.v, -0.014));
    if (!big && kk !== 'fine') g.add(plane(o.w, o.h, perf('fine', o.w, o.h, 0x08090a, 9, { metalness: 0.2, roughness: 0.8 }), o.u, o.v, -0.034));
    out.fansVisible = true;
  };
  const glassPane = (o) => {
    const gl = slab(o.w, o.h, 0.012, glassMat(c.tint), o.u, o.v, -0.004); gl.castShadow = false; gl.userData.glassFront = true; g.add(gl);
    // sérigraphie noire sur le pourtour du verre
    const fr = k.roundRect(o.w, o.h, 0.02); fr.holes.push(k.roundRect(o.w - 0.1, o.h - 0.1, 0.015));
    const frit = new THREE.Mesh(new THREE.ShapeGeometry(fr), k.plastic(0x050506, 0.3)); frit.rotation.y = Math.PI / 2; at(frit, o.u, o.v, -0.011); g.add(frit);
    out.fansVisible = true;
  };
  // bande A-RGB en relief (diffuseur opalin + émission), de (u0,v0) à (u1,v1)
  const strip = (u0, v0, u1, v1, w = 0.03, phase = 0) => {
    const len = Math.hypot(u1 - u0, v1 - v0), ang = Math.atan2(v1 - v0, u1 - u0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.018, w, len), k.argbMat(phase, { baseIntensity: 2.2 }));
    m.rotation.x = ang; at(m, (u0 + u1) / 2, (v0 + v1) / 2, 0.006); g.add(m);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.02, w + 0.03, len + 0.02), k.plastic(0x050506, 0.4)); ch.rotation.x = ang; at(ch, (u0 + u1) / 2, (v0 + v1) / 2, -0.004); g.add(ch);
  };
  const solidPanel = (o, inset = 0) => { g.add(slab(o.w - inset, o.h - inset, 0.05, panelMat, o.u, o.v, 0.004, 0.012)); };

  const f = P.f;
  if (f === 'mesh') {
    const side = P.frame ? 0.16 : 0.07;
    const o = frame(side, P.accent === 'wood' && !P.frame ? 0.16 : side, 0.08, 0.06 + chin, P.bevel ? 0.07 : 0.045, P.bevel ? 0.06 : 0.035, P.frame && P.accent === 'wood' ? woodMat() : undefined);
    meshPane(o, P.pat || 'fine');
    if (chin) solidPanel({ w: W - 0.04, h: chin, u: 0, v: -H / 2 + chin / 2 + 0.03 });
    if (P.accent === 'wood' && !P.frame) g.add(slab(0.12, H - 0.04, 0.05, woodMat(), W / 2 - 0.08, 0, 0.006, 0.01));
    else if (typeof P.accent === 'number') g.add(slab(0.02, H - 0.2, 0.01, accentMat(), W / 2 - 0.05, 0, 0.004));
  } else if (f === 'glass') {
    const o = frame(0.06, 0.06, 0.06, 0.06 + chin, 0.05, 0.03);
    g.add(plane(o.w, o.h, k.plastic(0x060708, 0.9), o.u, o.v, -0.33)); // fond sombre derrière les ventilateurs (vu à travers le verre teinté)
    glassPane(o);
    if (P.strip === 'mosaic') { // BitFenix Tracery : triangles lumineux en mosaïque sur la moitié droite
      const geo = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 3); const mats = [];
      for (let r = 0; r < 12; r++) for (let q = 0; q < 6; q++) { if (((r * 7 + q * 13) % 5) < 2) continue; const u = q * 0.17 - 0.05, v = H / 2 - 0.35 - r * 0.3 - (q % 2) * 0.15; if (v < -H / 2 + 0.6 - u * 0.8) continue;
        const m4 = new THREE.Matrix4().compose(new THREE.Vector3(fx + 0.01, v, -u), new THREE.Quaternion().setFromEuler(new THREE.Euler((q + r) % 2 ? Math.PI / 2 : -Math.PI / 2, 0, Math.PI / 2, 'ZXY')), new THREE.Vector3(1, 1, 1)); mats.push(m4); }
      g.add(k.instanced(geo, k.argbMat(0.3, { baseIntensity: 1.8 }), mats));
    }
  } else if (f === 'pano') {
    // verre pleine face sans montant côté vitre ; rail fin en haut, bandeau bas (cache-alim) ajouré ou nervuré
    const base = Math.max(chin, 0.05);
    g.add(slab(W, 0.04, 0.04, k.painted(body, 0.5, { metalness: 0.3 }), 0, H / 2 - 0.02, 0, 0.008));
    const o = { w: W - 0.02, h: H - 0.04 - base, u: 0, v: (H / 2 - 0.04 + (-H / 2 + base)) / 2 };
    const gl = slab(o.w, o.h, 0.012, glassMat(c.tint), o.u, o.v, -0.004); gl.castShadow = false; gl.userData.glassFront = true; g.add(gl);
    const bo = { w: W, h: base, u: 0, v: -H / 2 + base / 2 };
    if (P.chinFins) { finsAt(k, g, at, fx, bo, k.painted(body, 0.45, { metalness: 0.3 }), 0.06); }
    else if (base > 0.06) { g.add(slab(W, base, 0.04, k.painted(body, 0.5, { metalness: 0.3 }), 0, bo.v, 0, 0.01)); g.add(plane(W - 0.2, base - 0.06, perf('fine', W - 0.2, base - 0.06, perfColor, 5), 0, bo.v, 0.003)); }
    else g.add(slab(W, base, 0.04, k.painted(body, 0.5, { metalness: 0.3 }), 0, bo.v, 0, 0.01));
    if (P.accent === 'wood') g.add(slab(0.1, H - 0.04, 0.05, woodMat(), W / 2 - 0.05, 0, 0.004, 0.01));
    else if (typeof P.accent === 'number') g.add(slab(0.025, H - base - 0.1, 0.012, accentMat(), W / 2 - 0.03, o.v, 0.004));
    out.fansVisible = true; out.pano = true;
  } else if (f === 'solid' || f === 'office' || f === 'slim') {
    const gap = P.vents ? 0.09 : 0.0;
    const o = { w: W - 2 * gap, h: H - 0.02, u: 0, v: 0 };
    if (gap) { // entrées d'air latérales : tôle perforée en retrait visible dans les fentes
      for (const s of [-1, 1]) g.add(plane(gap + 0.02, H - 0.1, perf('fine', gap, H, 0x0b0c0d, 6), s * (W / 2 - gap / 2), 0, -0.05));
      g.add(slab(W, H - 0.02, 0.02, k.painted(0x0b0c0d, 0.7), 0, 0, -0.06));
    }
    solidPanel(o);
    if (P.pat === 'stripes' || P.pat === 'grooves') { // nervures en relief (Textorm TB10 / TB2, Aerocool Streak)
      const n = P.pat === 'grooves' ? 26 : 14; const geo = new THREE.BoxGeometry(0.012, P.pat === 'grooves' ? 0.025 : H * 0.62, P.pat === 'grooves' ? W * 0.7 : 0.022); const mats = [];
      for (let i = 0; i < n; i++) mats.push(P.pat === 'grooves' ? new THREE.Matrix4().makeTranslation(fx + 0.059, -H / 2 + 0.3 + i * (H - 0.6) / n, 0.05) : new THREE.Matrix4().makeTranslation(fx + 0.059, -H * 0.12, W / 2 - 0.25 - i * (W - 0.5) / n));
      g.add(k.instanced(geo, k.painted(P.pat === 'grooves' ? 0x1e2023 : 0x26282c, 0.45, { metalness: 0.4 }), mats));
    } else if (P.pat === 'hex' || P.pat === 'diamond') { // gaufrage hexagonal (Silent Base 802) / losanges (Muses) : arêtes en relief
      const sides = P.pat === 'hex' ? 6 : 4, R = P.pat === 'hex' ? 0.34 : 0.5; const geo = new THREE.TorusGeometry(R, 0.009, 3, sides); const mats = [];
      const dz = P.pat === 'hex' ? R * Math.sqrt(3) : R * 1.42, dy = P.pat === 'hex' ? R * 1.5 : R * 1.42;
      for (let r = 0, y = H / 2 - 0.3; y > -H / 2 + 0.3; r++, y -= dy) for (let z = -o.w / 2 + 0.25 + (r % 2) * dz / 2; z < o.w / 2 - 0.25; z += dz)
        mats.push(new THREE.Matrix4().compose(new THREE.Vector3(fx + 0.056, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, P.pat === 'hex' ? Math.PI / 6 : Math.PI / 4)), new THREE.Vector3(1, 1, 1)));
      g.add(k.instanced(geo, k.painted(body, 0.32, { metalness: 0.45 }), mats));
    }
    if (f === 'office') { // caches de baies 5,25" + logement 3,5"
      for (let i = 0; i < (P.bays || 2); i++) { const v = H / 2 - 0.35 - i * 0.48; g.add(slab(W - 0.3, 0.42, 0.03, k.painted(0x18191b, 0.5), 0, v, 0.085, 0.01)); g.add(slab(W - 0.5, 0.012, 0.005, k.plastic(0x050506, 0.6), 0, v - 0.1, 0.09)); }
      g.add(plane(W - 0.4, 0.5, perf('slot', W - 0.4, 0.5, 0x0a0b0c, 2.5), 0, -H / 2 + 0.6, 0.056));
    }
    if (f === 'slim' && typeof P.accent === 'number') g.add(slab(0.018, H * 0.5, 0.008, accentMat(), W / 2 - 0.12, H * 0.1, 0.058));
    if (f === 'slim' && P.pat === 'fine') g.add(plane(W * 0.6, H * 0.3, perf('fine', W * 0.6, H * 0.3, 0x0a0b0c, 6), 0, -H * 0.25, 0.056));
    if (P.bays) for (let i = 0; i < P.bays; i++) g.add(slab(W - 0.5, 0.012, 0.004, k.plastic(0x050506, 0.6), 0, H / 2 - 0.5 - i * 0.44, 0.058));
    if (typeof P.accent === 'number' && f === 'solid') for (const s of [-1, 1]) g.add(slab(0.015, H * 0.6, 0.01, accentMat(), s * (W / 2 - 0.05), 0, 0.06));
  } else if (f === 'wood') {
    solidPanel({ w: W, h: H - 0.02, u: 0, v: 0 });
    const n = 10, pitch = (W - 0.1) / n, wm = woodMat(), top = H / 2 - 0.04, bot = -H / 2 + 0.06;
    for (let i = 0; i < n; i++) { const u = -W / 2 + 0.05 + pitch * (i + 0.5); const t = (i + 1) / n; const len = P.cut === 'diag' ? (top - bot) * Math.min(1, 0.15 + t) : top - bot;
      g.add(slab(pitch * 0.62, len, 0.05, wm, u, top - len / 2, 0.055, 0.008)); }
  } else if (f === 'fins') {
    const o = { w: P.mesh ? W * 0.38 : W - 0.06, h: H - 0.06, u: P.mesh ? W / 2 - W * 0.19 - 0.03 : 0, v: 0 };
    if (P.mesh) { const fo = frame(0.05, W * 0.38 + 0.05, 0.05, 0.05); meshPane(fo, 'fine'); }
    else g.add(slab(W, H - 0.02, 0.02, k.painted(0x0b0c0d, 0.7), 0, 0, -0.06));
    finsAt(k, g, at, fx, o, k.painted(P.chunky ? 0x141518 : body, 0.42, { metalness: 0.35 }), P.chunky ? 0.16 : 0.09, P.chunky);
    if (P.chunky) { meshPane({ w: W - 0.1, h: H - 0.1, u: 0, v: 0 }, 'hex'); }
    if (P.accent === 'wood') g.add(slab(0.1, H - 0.04, 0.06, woodMat(), -W / 2 + 0.06, 0, 0.01, 0.01));
  } else if (f === 'grille') {
    const o = frame(0.06, 0.06, 0.06, 0.06, 0.05, 0.03);
    g.add(plane(o.w, o.h, perf('round', o.w, o.h, perfColor, 1.05, { metalness: 0.35, roughness: 0.5 }), o.u, o.v, -0.01));
    out.fansVisible = true;
  } else if (f === 'rack') { // 4U 19" : façade alu, oreilles percées, poignées, deux grilles d'aération et serrure
    const face = k.painted(0x141517, 0.45, { metalness: 0.55 });
    g.add(slab(W, H - 0.01, 0.06, face, 0, 0, 0.0, 0.01));
    for (const s of [-1, 1]) {
      const hu = s * (W / 2 - 0.32);
      const hd = k.tube([[fx + 0.06, H / 2 - 0.3, -hu], [fx + 0.28, H / 2 - 0.36, -hu], [fx + 0.28, -H / 2 + 0.36, -hu], [fx + 0.06, -H / 2 + 0.3, -hu]], 0.035, k.metal(0x2a2c30, 0.3), 24, 10); g.add(hd);
      for (const v of [H / 2 - 0.25, -H / 2 + 0.25]) { const sc = k.cyl(0.035, 0.02, k.metal(0x8a9098, 0.3), 16); sc.rotation.z = Math.PI / 2; at(sc, s * (W / 2 - 0.1), v, 0.07); g.add(sc); }
    }
    for (const v of [H * 0.22, -H * 0.22]) { g.add(plane(W - 1.4, H * 0.34, perf('slot', W - 1.4, H * 0.34, 0x060607, 3.5), 0, v, 0.032)); g.add(slab(W - 1.34, H * 0.38, 0.03, k.plastic(0x050506, 0.6), 0, v, 0.01)); }
    const lock = k.cyl(0.07, 0.03, k.metal(0xb7bcc2, 0.25), 24); lock.rotation.z = Math.PI / 2; at(lock, 0, H / 2 - 0.15, 0.075); g.add(lock);
  } else return null;

  // ---- bandes A-RGB ----
  const s = P.strip, eu = W / 2 - 0.06;
  if (s === 'diag') strip(eu - 0.55, H / 2 - 0.05, eu - 0.05, -H / 2 + 0.06, 0.035);
  else if (s === 'diag2') { strip(eu - 0.9, H / 2 - 0.08, eu - 0.25, -H / 2 + 0.1, 0.03); strip(eu - 0.72, H / 2 - 0.08, eu - 0.07, -H / 2 + 0.1, 0.03, 0.2); }
  else if (s === 'vedge') strip(-eu + 0.02, H / 2 - 0.08, -eu + 0.02, -H / 2 + 0.08, 0.03);
  else if (s === 'vc') { strip(-0.035, H / 2 - 0.08, -0.035, -H / 2 + 0.25, 0.022); strip(0.035, H / 2 - 0.08, 0.035, -H / 2 + 0.25, 0.022, 0.1); }
  else if (s === 'v2') { strip(-eu + 0.01, H / 2 - 0.1, -eu + 0.01, -H / 2 + 0.1, 0.025); strip(eu - 0.01, H / 2 - 0.1, eu - 0.01, -H / 2 + 0.1, 0.025, 0.4); }
  else if (s === 'T') { strip(-eu + 0.1, H / 2 - 0.1, eu - 0.1, H / 2 - 0.1, 0.03); strip(0, H / 2 - 0.1, 0, -H / 2 + 0.14, 0.03, 0.25); strip(-eu + 0.1, -H / 2 + 0.14, eu - 0.1, -H / 2 + 0.14, 0.03, 0.5); }
  else if (s === 'hbar') strip(-eu + 0.4, -H / 2 + 0.55, eu - 0.4, -H / 2 + 0.55, 0.03);
  else if (s === 'bars') for (let i = 0; i < 4; i++) strip(eu - 0.04 - i * 0.075, H / 2 - 0.06, eu - 0.04 - i * 0.075, -H / 2 + 0.08, 0.045, i * 0.1);

  // ---- poignée de transport (Aerocool CS-109) ----
  if (P.handle) { const hm = k.painted(body, 0.5, { metalness: 0.3 }); const dD = c.D;
    for (const sx of [-1, 1]) g.add(k.rbox(0.12, 0.42, 0.16, 0.03, hm, sx * (dD / 2 - 0.14), H / 2 + 0.21, 0));
    g.add(k.rbox(dD - 0.04, 0.1, 0.16, 0.04, hm, 0, H / 2 + 0.38, 0)); }
  // ---- connectique en façade (colonne en haut à droite) ----
  if (P.io === 'front') { const iom = k.plastic(0x08090a, 0.5); const u = f === 'slim' ? 0 : eu - 0.1; let v = H / 2 - 0.22; const xx = f === 'mesh' || f === 'fins' ? 0.005 : 0.058;
    const pb = k.cyl(0.055, 0.03, k.metal(0x2a2c30, 0.3), 24); pb.rotation.z = Math.PI / 2; at(pb, u, v, xx + 0.012); g.add(pb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.006, 6, 32), (() => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x7fb8ff, emissiveIntensity: 1.2 }); m.userData.glow = true; return m; })()); ring.rotation.y = Math.PI / 2; at(ring, u, v, xx + 0.028); g.add(ring);
    v -= 0.17; for (let i = 0; i < 2; i++, v -= 0.12) { g.add(slab(0.12, 0.05, 0.012, iom, u, v, xx + 0.012)); g.add(slab(0.08, 0.012, 0.004, k.metal(0x3b3f45, 0.35), u, v + 0.008, xx + 0.016)); }
    if (f !== 'slim') { g.add(slab(0.05, 0.1, 0.012, k.plastic(0x1f62d6, 0.4), u, v, xx + 0.012)); v -= 0.14; }
    for (let i = 0; i < 2; i++, v -= 0.09) { const j = k.cyl(0.025, 0.014, k.metal(0x111315, 0.4), 20); j.rotation.z = Math.PI / 2; at(j, u, v, xx + 0.007); g.add(j); }
    out.io = true; }
  return out;
}

// nervures verticales demi-rondes (Aerocool D301A, Antec C6 Curve, Chieftec BX, HAF II)
function finsAt(k, g, at, fx, o, mat, pitch, chunky = false) {
  const n = Math.max(3, Math.round(o.w / pitch)), p = o.w / n;
  const geo = chunky ? new THREE.BoxGeometry(0.09, o.h, p * 0.32) : new THREE.CylinderGeometry(p * 0.46, p * 0.46, o.h, 12, 1, false, 0, Math.PI);
  const mats = []; for (let i = 0; i < n; i++) { const m = new THREE.Matrix4().makeTranslation(fx - (chunky ? -0.02 : 0.03), o.v, -(o.u - o.w / 2 + p * (i + 0.5))); if (chunky) m.multiply(new THREE.Matrix4().makeRotationY(0.5)); mats.push(m); }
  g.add(k.instanced(geo, mat, mats));
}
