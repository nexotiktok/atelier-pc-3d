// Estimation des FPS : uniquement à partir de mesures publiées (js/fps-data.js, TechPowerUp) — voir FPS_DATA.method.
const D = window.FPS_DATA;
const RES = [['1080p', '1080p'], ['1440p', '1440p'], ['2160p', '4K']];
// « NVIDIA GeForce RTX 5070 Ti » + « 16 Go » -> « RTX 5070 Ti 16 GB »
export function gpuKey(gpu) {
  if (!gpu || !gpu.chip) return null;
  const chip = gpu.chip.replace(/^NVIDIA GeForce |^AMD Radeon |^Intel /, '').replace(/^Arc /, 'Arc ').trim();
  const vram = parseInt(String(gpu.vram || '').replace(/\D+/g, ' ')) || null;
  const exact = vram && `${chip} ${vram} GB`;
  if (exact && D.gpu[exact]) return exact;
  return null; // pas de mesure pour cette puce/VRAM : on n'extrapole pas
}
// « AMD Ryzen 7 9800X3D (4.7 GHz…) » -> « Ryzen 7 9800X3D » ; « Intel Core i5-14600KF » -> « Core i5-14600K »
export function cpuKey(cpu) {
  if (!cpu) return null;
  const m = cpu.name.match(/(Ryzen \d \w+|Core Ultra \d \w+|Core i\d-\w+)/); if (!m) return null;
  let k = m[1]; if (D.cpu[k] != null) return k;
  const k2 = k.replace(/KF$/, 'K'); if (D.cpu[k2] != null) return k2; // KF = K sans iGPU (mêmes fréquences)
  return null;
}
export function estimate(b) {
  const gk = gpuKey(b.gpu), ck = cpuKey(b.cpu);
  const cpuRel = ck ? D.cpu[ck] / 100 : null;
  const rows = Object.entries(D.games).map(([g, name]) => {
    const cells = RES.map(([r, lab]) => {
      const base = gk && D.gpu[gk][g] && D.gpu[gk][g][r];
      if (!base) return { lab, fps: null };
      const gpuFps = base[0]; const src = D.charts[g][r][base[1]];
      if (cpuRel == null) return { lab, fps: Math.round(gpuFps), gpuFps, cpuCap: null, src, cpuUnknown: true };
      const cap = D.cap1080[g] * cpuRel;
      return { lab, fps: Math.round(Math.min(gpuFps, cap)), gpuFps, cpuCap: Math.round(cap), limited: cap < gpuFps, src };
    });
    const info = (D.gameInfo || {})[g] || {};
    return { game: name, cells, src: info.src || '', settings: info.settings || '' };
  });
  const lim = rows.flatMap(r => r.cells).filter(c => c.fps != null);
  const cpuBound = lim.filter(c => c.limited).length;
  return { gk, ck, cpuRel, rows, cpuBound, total: lim.length, data: D };
}
export const FPS_RES = RES;

// Indice de performance 1440p pour le tri « Performance mesurée » : moyenne, sur les jeux mesurés pour cette carte,
// du rapport FPS / meilleur FPS publié dans ce jeu. null si aucune mesure (la carte est alors classée après les cartes mesurées).
let _best = null;
export function perfIndex(gpu) {
  const k = gpuKey(gpu); if (!k) return null;
  if (!_best) { _best = {}; for (const v of Object.values(D.gpu)) for (const [g, r] of Object.entries(v)) if (r['1440p']) _best[g] = Math.max(_best[g] || 0, r['1440p'][0]); }
  const r = Object.entries(D.gpu[k]).filter(([g, x]) => x['1440p']).map(([g, x]) => x['1440p'][0] / _best[g]);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
}
