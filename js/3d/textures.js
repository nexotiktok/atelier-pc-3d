// Textures procédurales générées au runtime (canvas) — 100 % originales, aucune image tierce.
import * as THREE from 'three';
let ANISO = 4;
export function setAniso(a) { ANISO = a; }
const cache = new Map();
function tex(key, w, h, draw, { repeat = [1, 1], color = true } = {}) {
  const k = key + repeat.join('x');
  if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(k, t); return t;
}
// Cache borné (comme les textures photo) : on libère les textures canvas qui ne servent plus depuis 2 configurations
const recent = [];
export function retainOnly(used) {
  recent.push(used); if (recent.length > 2) recent.shift();
  const keep = new Set(); for (const s of recent) for (const t of s) keep.add(t);
  for (const [k, t] of cache) if (!keep.has(t)) { t.dispose(); cache.delete(k); }
}
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(12345);

// Perforation : alphaMap (blanc = plein, noir = trou)
export function perforation(kind = 'round', repeat = [8, 8]) {
  return tex('perf-' + kind, 128, 128, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
    if (kind === 'round') { for (const [x, y] of [[32, 32], [96, 32], [0, 96], [64, 96], [128, 96]]) { g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); } g.beginPath(); g.arc(32, 160 - 128, 0, 0, 0); }
    else if (kind === 'hex') {
      const hx = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } g.fill(); };
      for (const [x, y] of [[32, 32], [96, 32], [0, 96], [64, 96], [128, 96], [0, -32], [128, -32], [64, 160]]) hx(x, y, 27);
    } else if (kind === 'slot') { for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 6, 10, 20, 108); }
    else if (kind === 'tri') { // triangles tête-bêche (façades « prisme »)
      for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) { const x = c * 32 + (r % 2) * 16, y = r * 32, up = (c + r) % 2 === 0; g.beginPath();
        if (up) { g.moveTo(x + 4, y + 28); g.lineTo(x + 16, y + 6); g.lineTo(x + 28, y + 28); } else { g.moveTo(x + 4, y + 4); g.lineTo(x + 28, y + 4); g.lineTo(x + 16, y + 26); } g.fill(); } }
    else if (kind === 'fine') { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 5.5, 0, 7); g.fill(); } }
  }, { repeat, color: false });
}
export function wood(repeat = [1, 1]) {
  return tex('wood', 256, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#4a2c1a'); grd.addColorStop(.5, '#6b3f24'); grd.addColorStop(1, '#4e2e1b');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) {
      g.strokeStyle = `rgba(${30 + rnd() * 40},${15 + rnd() * 20},8,${0.15 + rnd() * 0.35})`; g.lineWidth = 0.6 + rnd() * 2.2;
      let x = rnd() * w; g.beginPath(); g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) { x += (rnd() - 0.5) * 5; g.lineTo(x + Math.sin(y / 90 + i) * 3, y); } g.stroke();
    }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(25,12,5,.25)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 6, 22 + rnd() * 30, 0, 0, 7); g.fill(); }
  }, { repeat });
}
export function pcb(base = '#16191e', trace = '#20252c', silk = '#5d6570', seed = 1) {
  return tex('pcb' + base + trace + seed, 512, 640, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = trace; g.lineWidth = 2;
    for (let i = 0; i < 220; i++) {
      let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { if (rnd() > .5) x += (rnd() - .5) * 160; else y += (rnd() - .5) * 160; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = trace; for (let i = 0; i < 400; i++) g.fillRect(rnd() * w, rnd() * h, 3, 3);
    g.strokeStyle = silk + '99'; g.lineWidth = 1; for (let i = 0; i < 40; i++) g.strokeRect(rnd() * w, rnd() * h, 6 + rnd() * 18, 4 + rnd() * 10);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() > .5 ? '#0a0b0c' : '#3a3f45'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 1.5 + rnd() * 2); }
    // motifs « graphiques » imprimés
    g.strokeStyle = silk + '55'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(rnd() * w, h); g.lineTo(rnd() * w, rnd() * h * 0.5); g.stroke(); }
  });
}
export function brushed(base = '#9aa3ad', repeat = [1, 1]) {
  return tex('brushed' + base, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .08})`; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (rnd() - .5) * 2); g.stroke(); }
  }, { repeat });
}
// mouchetis (carénage « éclaboussé » Gigabyte Gaming, finitions grainées) : couleurs cuites, points de 1 à 2 px
export function speckle(base = '#2a2c2f', dot = '#c9ced4', density = 0.012, repeat = [1, 1]) {
  return tex('speckle' + base + dot + density, 512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = dot;
    const n = w * h * density / 4; for (let i = 0; i < n; i++) { const r = 0.6 + rnd() * 1.4; g.globalAlpha = 0.35 + rnd() * 0.65; g.beginPath(); g.arc(rnd() * w, rnd() * h, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }, { repeat });
}
// grain fin (relief) pour les surfaces lisses : évite l'aspect plastique parfait
export function grain(repeat = [1, 1]) {
  return tex('grain', 256, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + rnd() * 20; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, { repeat, color: false });
}
export function grooves(base = '#3b4048', line = '#23262b', n = 12, horizontal = true, repeat = [1, 1]) {
  return tex('grooves' + base + line + n + horizontal, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = line;
    for (let i = 0; i < n; i++) { const p = (i + .5) * (horizontal ? h : w) / n; if (horizontal) g.fillRect(0, p, w, 3); else g.fillRect(p, 0, 3, h); }
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < n; i++) { const p = (i + .5) * (horizontal ? h : w) / n + 3; if (horizontal) g.fillRect(0, p, w, 1); else g.fillRect(p, 0, 1, h); }
  }, { repeat });
}
export function fins(base = '#8d969f', repeat = [1, 1]) { // ailettes très serrées (radiateur, dissipateur GPU)
  return tex('fins' + base, 256, 64, (g, w, h) => {
    g.fillStyle = '#15171a'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) { g.fillStyle = base; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, 0, 1, h); }
  }, { repeat });
}
export function honeycomb(base = '#14161a', repeat = [6, 6]) {
  return tex('honey' + base, 64, 64, (g, w, h) => {
    g.fillStyle = '#060708'; g.fillRect(0, 0, w, h); g.fillStyle = base;
    const hx = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } g.fill(); };
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = '#050506';
    for (const [x, y] of [[16, 16], [48, 16], [0, 48], [32, 48], [64, 48], [16, 80], [48, 80], [32, -16]]) hx(x, y, 12);
  }, { repeat });
}
export function label(text, { w = 512, h = 128, bg = 'rgba(0,0,0,0)', fg = '#e8edf2', font = 'bold 64px "Arial Black", Arial, sans-serif', align = 'center', sub = null, subFg = null, italic = false, fit = false } = {}) {
  return tex('lbl' + text + bg + fg + font + sub + w + h + fit, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = (italic ? 'italic ' : '') + font; g.textAlign = align; g.textBaseline = 'middle';
    if (fit) { let fs = Math.round(h * 0.82); const f0 = font.replace(/\d+px/, '{}px'); g.font = f0.replace('{}', fs); while (fs > 8 && g.measureText(text).width > w * 0.96) { fs--; g.font = f0.replace('{}', fs); } } // ajusté à la zone relevée
    g.fillText(text, align === 'center' ? w / 2 : 16, sub ? h * 0.4 : h / 2);
    if (sub) { g.fillStyle = subFg || fg; g.font = `bold ${Math.round(h * .2)}px Arial, sans-serif`; g.fillText(sub, align === 'center' ? w / 2 : 16, h * .78); }
  });
}
export function ioPorts() { // panneau E/S arrière (ports USB, RJ45, audio…)
  return tex('io', 128, 512, (g, w, h) => {
    g.fillStyle = '#2a2e35'; g.fillRect(0, 0, w, h);
    const port = (y, ph, col, n = 1) => { for (let i = 0; i < n; i++) { g.fillStyle = '#0b0c0e'; g.fillRect(28 + i * 40, y, 34, ph); g.fillStyle = col; g.fillRect(32 + i * 40, y + ph * 0.35, 26, ph * 0.3); } };
    port(20, 22, '#1d6fe0', 2); port(60, 22, '#1d6fe0', 2); port(100, 22, '#222', 2); port(150, 30, '#c9a227', 1); port(200, 22, '#d33', 2); port(240, 22, '#1d6fe0', 2);
    g.fillStyle = '#0b0c0e'; g.fillRect(28, 290, 72, 44);
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#3bb143', '#e44', '#79f', '#fd3', '#f9c'][i]; g.beginPath(); g.arc(44 + (i % 2) * 40, 380 + Math.floor(i / 2) * 36, 11, 0, 7); g.fill(); }
    g.fillStyle = '#c9a227'; g.fillRect(36, 470, 12, 24); g.fillRect(80, 470, 12, 24);
  });
}
export function bracketPorts(kind = 'gpu') { // équerre GPU (3 DP + HDMI + aérations)
  return tex('bracket' + kind, 128, 512, (g, w, h) => {
    g.fillStyle = '#b7bec6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#121315'; g.fillRect(30, 60 + i * 70, 50, 40); g.fillStyle = '#3a3d42'; g.fillRect(36, 70 + i * 70, 38, 20); }
    g.fillStyle = '#1b1d20'; for (let y = 340; y < 490; y += 16) g.fillRect(24, y, 80, 8);
  });
}
export function fanSticker(text = '', bg = '#15171a', fg = '#d8dde3') {
  return tex('fan' + text + bg + fg, 128, 128, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
    g.fillStyle = fg; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 64);
  });
}
// logo de moyeu de ventilateur GPU : texte seul sur fond transparent, ajusté au diamètre
export function hubLogo(text = '', fg = '#d8dde3') {
  return tex('hub' + text + fg, 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); let fs = 64; g.font = `bold ${fs}px Arial`;
    while (g.measureText(text).width > 190 && fs > 20) { fs -= 2; g.font = `bold ${fs}px Arial`; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 130);
  });
}
export function m2Label(kind) {
  const L = {
    '990pro': ['#151515', '#f2f2f2', '990 PRO', '#ff6a00'], '990evo': ['#1b1b1b', '#f2f2f2', '990 EVO Plus', '#6fb7ff'],
    'p310': ['#121212', '#f2f2f2', 'crucial  P310', '#4aa3ff'], 'p510': ['#121212', '#f2f2f2', 'crucial  P510', '#4aa3ff'],
  }[kind] || ['#151515', '#eee', 'NVMe', '#888'];
  return tex('m2' + kind, 512, 128, (g, w, h) => {
    g.fillStyle = L[0]; g.fillRect(0, 0, w, h); g.fillStyle = L[3]; g.fillRect(0, 0, 12, h);
    g.fillStyle = L[1]; g.font = 'bold 54px Arial'; g.textBaseline = 'middle'; g.fillText(L[2], 40, h / 2);
  });
}
export function diffuserGradient() { // barre lumineuse diffuse (RAM RGB)
  return tex('diff', 16, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff'); gr.addColorStop(.6, '#bbb'); gr.addColorStop(1, '#555'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { color: false });
}

export function microMesh(base = '#e9ebed', hole = '#9a9ea3', repeat = [40, 40]) { // tôle micro-perforée (vue de loin : grain fin)
  return tex('micro' + base + hole, 32, 32, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = hole; for (const [x, y] of [[8, 8], [24, 8], [0, 24], [16, 24], [32, 24]]) { g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill(); } }, { repeat });
}

// PCB « réaliste » : pistes très discrètes, vias, sérigraphie fine + motif graphique propre au modèle
export function pcb2(base = '#141517', print = 'plain', accent = '#666', seed = 1) {
  return tex('pcb2' + base + print + accent + seed, 1024, 1280, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed * 977 + 13);
    g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 2;
    for (let i = 0; i < 260; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (r() > .5) x += (r() - .5) * 200; else y += (r() - .5) * 200; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(160,150,120,0.08)'; for (let i = 0; i < 500; i++) g.fillRect(r() * w, r() * h, 2, 2);
    for (let i = 0; i < 700; i++) { g.fillStyle = r() > .85 ? '#6d6450' : r() > .5 ? '#232528' : '#0b0b0c'; g.fillRect(r() * w, r() * h, 3 + r() * 3, 2 + r() * 1.5); }
    g.strokeStyle = 'rgba(220,225,230,0.18)'; g.lineWidth = 1.2; for (let i = 0; i < 60; i++) g.strokeRect(r() * w, r() * h, 8 + r() * 26, 5 + r() * 14);
    g.lineWidth = 3;
    if (print === 'diag') { g.strokeStyle = 'rgba(235,238,242,0.55)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(w * 0.35 + i * 70, h); g.lineTo(w * 0.95 + i * 70, h * 0.45); g.stroke(); } }
    if (print === 'tuf') { g.fillStyle = 'rgba(90,94,100,0.35)'; g.beginPath(); g.moveTo(w * 0.55, h); g.lineTo(w * 0.75, h * 0.62); g.lineTo(w, h * 0.62); g.lineTo(w, h); g.fill(); g.strokeStyle = accent + '99'; g.beginPath(); g.moveTo(w * 0.5, h); g.lineTo(w * 0.72, h * 0.6); g.lineTo(w, h * 0.6); g.stroke(); }
    if (print === 'gb') { g.strokeStyle = 'rgba(200,205,210,0.45)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w * 0.6, h * 0.6 + i * 40); g.lineTo(w, h * 0.5 + i * 40); g.stroke(); } g.fillStyle = 'rgba(160,165,170,0.25)'; g.fillRect(w * 0.62, h * 0.82, w * 0.3, 18); }
    if (print === 'mag') { g.strokeStyle = accent + '66'; g.beginPath(); g.moveTo(w * 0.05, h * 0.98); g.lineTo(w * 0.4, h * 0.98); g.stroke(); }
    if (print === 'strix') { g.fillStyle = accent + '55'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.5, h); g.lineTo(w * 0.2, h * 0.7); g.fill(); }
  });
}
