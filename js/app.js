import { checkBuild, missing, powerEstimate } from './compat.js';
import { estimate, perfIndex, FPS_RES } from './fps.js';

const CAT = window.CATALOG; const ITEMS = CAT.items; const BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const BY_CAT = {}; for (const i of ITEMS) (BY_CAT[i.cat] || (BY_CAT[i.cat] = [])).push(i); // listes par catégorie, calculées une fois
const STEPS = [
  { key: 'case', label: 'Boîtier', icon: '▣', req: true },
  { key: 'cpu', label: 'Processeur', icon: '◈', req: true },
  { key: 'mobo', label: 'Carte mère', icon: '▦', req: true },
  { key: 'gpu', label: 'Carte graphique', icon: '▭' },
  { key: 'ram', label: 'Mémoire vive', icon: '≡', req: true },
  { key: 'ssd', label: 'Stockage (SSD / HDD)', icon: '▤', req: true, multi: true, max: 4 },
  { key: 'psu', label: 'Alimentation', icon: 'ϟ', req: true },
  { key: 'cooler', label: 'Refroidissement CPU', icon: '❄' },
  { key: 'fans', label: 'Ventilateurs', icon: '✣', multi: true, max: 4 },
];
const LABEL = Object.fromEntries(STEPS.map(s => [s.key, s.label]));
const TEMPLATES = [
  { name: 'Gaming 1440p AMD', desc: 'Ryzen 7 9800X3D + Radeon RX 9070 XT, boîtier ventilé', ids: { case: 'PB00650335', cpu: 'PB00650664', mobo: 'PB00659304', gpu: 'PB00671029', ram: 'PB00654376', ssd: ['PB00653106'], psu: 'PB00663406', cooler: 'PB00581740', fans: [] } },
  { name: 'Vitrine RGB Intel', desc: 'Core Ultra 7 265KF + RTX 5080, watercooling 360 mm', ids: { case: 'PB00669882', cpu: 'PB00648133', mobo: 'PB00751789', gpu: 'PB00660757', ram: 'PB00497126', ssd: ['PB00512964'], psu: 'PB00652459', cooler: 'PB00681208', fans: ['PB00655521'] } },
  { name: 'Compact micro-ATX', desc: 'Ryzen 5 9600X + RX 9060 XT dans un Lian Li A3', ids: { case: 'PB00630729', cpu: 'PB00622385', mobo: 'PB00663113', gpu: 'PB00686662', ram: 'PB00718536', ssd: ['PB00662805'], psu: 'PB00690251', cooler: 'PB00672696', fans: [] } },
  { name: 'darkFlash DDR4 malin', desc: 'Boîtier darkFlash DK351 ARGB, Core i5-14600KF, DDR4', ids: { case: 'PB00691107', cpu: 'PB00577123', mobo: 'PB00537254', gpu: 'PB00677295', ram: 'PB00436982', ssd: ['PB00402116'], psu: 'PB00652455', cooler: 'PB00581738', fans: [] } },
];
const PAGE = 40;
const SWATCHES = ['#00e0ff', '#ff2bd6', '#ff3b30', '#ffb547', '#3ddc97', '#7c5cff', '#ffffff'];

const $ = s => document.querySelector(s);
const eur = v => v == null ? '—' : v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let state = blank();
let current = 'case';
let filters = {};
function blank() { return { ids: { case: null, cpu: null, mobo: null, gpu: null, ram: null, ssd: [], psu: null, cooler: null, fans: [] }, rgb: { mode: 'arc-en-ciel', color: '#00e0ff', brightness: 1, speed: 1, on: true } }; }
function resolve(ids = state.ids) {
  const b = {}; for (const s of STEPS) b[s.key] = s.multi ? (ids[s.key] || []).map(i => BY_ID[i]).filter(Boolean) : (ids[s.key] ? BY_ID[ids[s.key]] : null);
  return b;
}
function totalOf(ids) { const b = resolve(ids); let t = 0; for (const s of STEPS) for (const it of [].concat(b[s.key] || [])) t += it.price || 0; return t; }

// ---------- 3D ----------
// La 3D (three.js + modèles, ~1 Mo de JS) n'est chargée qu'à l'ouverture du configurateur (préchargée en arrière-plan depuis l'accueil).
// « scene » est une façade : elle mémorise les réglages tant que la vraie scène n'existe pas, puis les applique.
let real = null, modP = null, sceneP = null, builtSig = null;
const loadScript = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
const load3dModules = () => modP || (modP = (window.PHOTO_INDEX ? Promise.resolve() : loadScript('js/photo-index.js')).then(() => import('./scene3d.js')));
const pend = { build: null, frame: false, glass: true, rotate: false, airflow: false };
function ensureScene() {
  if (sceneP) return sceneP;
  window.__texPending = (window.__texPending || 0) + 1; // les scripts de capture attendent __texPending === 0 : couvre aussi le chargement de la 3D
  const ld = $('#load3d'); ld.hidden = false;
  sceneP = load3dModules().then(({ PCScene }) => {
    real = new PCScene($('#viewport')); real.onPick = cat => openStep(cat);
    real.setRGB(state.rgb); real.setGlass(pend.glass); real.autoRotate = pend.rotate; real.setAirflow(pend.airflow); real.setActive(!$('#builder').classList.contains('hidden'));
    if (pend.build) scene.setBuild(pend.build);
    if (pend.frame) { pend.frame = false; real.frameView(); }
    return real;
  }).catch(e => { console.error('3D', e); $('#load3dTxt').textContent = 'La vue 3D n\'a pas pu être chargée (rechargez la page).'; sceneP = null; throw e; })
    .finally(() => { window.__texPending--; watchTex(); });
  return sceneP;
}
function watchTex() { // indicateur discret pendant le chargement des textures photo
  const ld = $('#load3d'); if (!real) return;
  const busy = (window.__texPending || 0) > 0; ld.hidden = !busy; if (busy) { $('#load3dTxt').textContent = 'Chargement des textures…'; setTimeout(watchTex, 200); }
}
const scene = {
  setBuild(b) { pend.build = b; if (!real) return; const sig = JSON.stringify(state.ids); if (sig === builtSig) return; builtSig = sig; real.setBuild(b); watchTex(); },
  frameView() { if (real) real.frameView(); else pend.frame = true; },
  setGlass(v) { pend.glass = v; if (real) real.setGlass(v); },
  setAirflow(v) { pend.airflow = !!v; if (real) real.setAirflow(pend.airflow); },
  set autoRotate(v) { pend.rotate = v; if (real) real.autoRotate = v; },
  setRGB(o) { if (real) real.setRGB(o); },
  snapshot() { return real ? real.snapshot() : null; },
};
window.__app = { get state() { return state; }, get scene() { return real; }, ensureScene, select, openStep, detail, resolve, checkBuild, estimate, encode: () => encode(), loadIds: ids => loadIds({ ...blank().ids, ...ids }), loadTemplate: i => loadIds(TEMPLATES[i].ids), templates: TEMPLATES };

// ---------- rendu ----------
function render() {
  const b = resolve(); const res = checkBuild(b); const miss = missing(b);
  const errs = res.filter(r => r.level === 'error'), warns = res.filter(r => r.level === 'warn');
  $('#total').textContent = eur(totalOf(state.ids));
  const pill = $('#statusPill');
  if (!b.case) { pill.className = 'status'; pill.textContent = 'Choisissez un boîtier'; }
  else if (errs.length) { pill.className = 'status err'; pill.textContent = `✕ ${errs.length} incompatibilité${errs.length > 1 ? 's' : ''}`; }
  else if (warns.length) { pill.className = 'status warn'; pill.textContent = `! ${warns.length} avertissement${warns.length > 1 ? 's' : ''}`; }
  else if (miss.length) { pill.className = 'status'; pill.textContent = `${miss.length} pièce${miss.length > 1 ? 's' : ''} manquante${miss.length > 1 ? 's' : ''}`; }
  else { pill.className = 'status ok'; pill.textContent = '✓ Config complète et compatible'; }
  pill.title = pill.textContent;
  renderSteps(b, res); renderCompat(b, res, miss); renderPicker(b);
  $('#empty3d').classList.toggle('hidden', !!b.case);
  scene.setBuild(b);
  const airflowButton = $('#tAirflow'); if (airflowButton) airflowButton.disabled = !b.case;
  const rgbParts = [b.case?.argb, b.ram?.rgb, b.cooler?.rgb, b.gpu?.rgb, ...b.fans.map(f => f.rgb)].filter(Boolean).length;
  $('#rgbCount').textContent = rgbParts ? `${rgbParts} élément(s) RGB dans la config` : 'Aucun élément RGB pour l\'instant';
  try { renderZones(); } catch (e) { /* zones RGB pas encore initialisées */ }
}
function renderSteps(b, res) {
  const locked = !b.case;
  const p = powerEstimate(b);
  $('#steps').innerHTML = '<div class="steplist">' + STEPS.map((s, i) => {
    const v = b[s.key]; const has = s.multi ? v.length : v;
    const bad = res.some(r => r.level === 'error' && r.cats.includes(s.key)), w = res.some(r => r.level === 'warn' && r.cats.includes(s.key));
    const sel = s.multi ? (v.length ? v.map(x => x.name).join(' + ') : 'Aucun') : (v ? v.name : 'Non choisi');
    const price = s.multi ? v.reduce((t, x) => t + x.price, 0) : v?.price;
    return `<button class="step ${current === s.key ? 'active' : ''} ${has ? 'done' : ''} ${bad ? 'bad' : w ? 'warnd' : ''}" data-step="${s.key}" ${locked && i > 0 ? 'disabled title="Choisissez d\'abord un boîtier"' : ''}>
      <span class="ico">${String(i + 1).padStart(2, '0')}</span>
      <span><span class="lbl">${s.label}${s.req ? '<span class="req">requis</span>' : ''}<i>${has ? eur(price) : ''}</i></span><span class="sel ${has ? '' : 'none'}">${esc(sel)}</span></span></button>`;
  }).join('') + '</div>' + (b.case ? `<div class="summary"><div class="power">Consommation estimée en pointe : <b>${p.total} W</b><div class="bar"><i style="width:${b.psu ? Math.min(100, p.total / b.psu.watts * 100) : 0}%"></i></div>
     ${b.psu ? `Alimentation : ${b.psu.watts} W (${Math.round(p.total / b.psu.watts * 100)} % de charge)` : 'Alimentation non choisie'} · recommandé ≥ ${p.recommended} W
     <div style="margin-top:4px;font-size:11px">CPU ${p.cpu} W${p.cpuNote ? ' (' + p.cpuNote + ')' : ''} · GPU ${p.gpu} W · reste ${p.rest} W</div></div>` + fpsPanel(b) + '</div>' : '');
  const act = document.querySelector('.step.active'), sl = document.querySelector('.steplist');
  if (act && sl && sl.scrollWidth > sl.clientWidth) sl.scrollLeft += act.getBoundingClientRect().left - sl.getBoundingClientRect().left - 40; /* étape active visible sur mobile, sans faire défiler la page */
  document.querySelectorAll('.step').forEach(el => el.onclick = () => openStep(el.dataset.step));
  const fm = $('#fpsMethod'); if (fm) fm.onclick = showFpsMethod;
}
// ---------- FPS estimés (mesures publiées TechPowerUp + plafond processeur) ----------
function fpsPanel(b) {
  if (!b.gpu && !b.cpu) return '';
  const e = estimate(b);
  let h = `<div class="fps"><div class="fps-h"><b>FPS estimés</b><button class="link mini" id="fpsMethod">méthode & sources</button></div>`;
  if (!b.gpu) return h + `<p class="fps-na">Choisissez une carte graphique pour voir une estimation.</p></div>`;
  if (!e.gk) return h + `<p class="fps-na">FPS indisponibles : pas de mesure publiée récupérée pour la ${esc(b.gpu.chip)} ${esc(b.gpu.vram || '')}. Nous n'extrapolons pas.</p></div>`;
  h += `<table class="fps-t"><tr><th></th>${FPS_RES.map(r => `<th>${r[1]}</th>`).join('')}</tr>` + e.rows.map(r => `<tr><td title="${esc(r.game + ' — ' + r.src + ', ' + r.settings)}">${esc(r.game)}</td>${r.cells.map(c => c.fps == null ? '<td class="na">—</td>' : `<td class="${c.fps >= 100 ? 'hi' : c.fps >= 60 ? 'ok' : c.fps >= 30 ? 'mid' : 'lo'}${c.limited ? ' cpu' : ''}" title="Carte seule : ${Math.round(c.gpuFps)} FPS${c.cpuCap ? ' · plafond processeur ≈ ' + c.cpuCap + ' FPS' : ''}">${c.fps}${c.limited ? '*' : ''}</td>`).join('')}</tr>`).join('') + '</table>';
  const notes = [];
  if (!e.ck) notes.push('Processeur absent des mesures publiées : chiffres de la carte seule (avec Ryzen 7 9800X3D), sans plafond processeur.');
  else if (e.cpuBound) notes.push(`* limité par le processeur (${e.cpuBound}/${e.total} cases).`);
  const lim1440 = e.rows.map(r => r.cells[1]).filter(c => c.fps != null && c.limited).length;
  if (e.ck && lim1440 >= 3) notes.push(`<b class="warnc">Goulot processeur</b> : en 1440p, le ${esc(e.ck)} bride la carte dans ${lim1440} jeux sur ${e.rows.length}.`);
  else if (e.ck && e.cpuRel >= 0.85 && e.rows.every(r => r.cells[0].fps != null && !r.cells[0].limited)) notes.push('Équilibre : la carte graphique reste le facteur limitant, même en 1080p.');
  if (e.rows.some(r => r.cells.some(c => c.fps == null))) notes.push('— : pas de mesure publiée pour cette carte dans ce jeu.');
  return h + `<p class="fps-note">Estimations (TechPowerUp ; Fortnite et GTA V : Tom's Hardware), natif, sans upscaling ; GTA V avec RT max. ${notes.join(' ')}</p></div>`;
}
function showFpsMethod() {
  const D = window.FPS_DATA;
  modal(`<h2>FPS estimés : méthode et sources</h2><p>${esc(D.method)}</p>
    <p><b>Jeux mesurés :</b> ${Object.entries(D.games).map(([g, n]) => `${esc(n)} <small>(${esc((D.gameInfo && D.gameInfo[g] || {}).src || '')} — ${esc((D.gameInfo && D.gameInfo[g] || {}).settings || '')})</small>`).join(', ')}. <b>Réglages :</b> ${esc(D.settings)}. Elden Ring est bridé à 60 FPS dans le jeu ; TechPowerUp mesure sans ce bridage.</p>
    <p><b>Sans mesure publiée récupérée (donc pas d'estimation) :</b> ${D.unavailable.map(esc).join(', ')}. Ni TechPowerUp ni la hiérarchie GPU de Tom's Hardware ne testent ces jeux ; aucune valeur n'est déduite d'un autre jeu.</p>
    <h3 style="font-size:15px">Sources</h3><ul>${Object.values(D.reviews).map(r => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a> (${esc(r.pub || 'TechPowerUp')}, ${esc(r.date)}) : ${esc(r.what || '')}</li>`).join('')}
    <li><a href="${esc(D.cpuSource.url)}" target="_blank" rel="noopener">AMD Ryzen 7 9800X3D Review</a> : <a href="${esc(D.cpuSource.chart)}" target="_blank" rel="noopener">performance jeu relative 1280x720</a> (${esc(D.cpuSource.note)})</li>
    <li><a href="${esc(D.cpuExtra.chart)}" target="_blank" rel="noopener">Test du Ryzen 7 9850X3D, 1280x720</a> pour ${D.cpuExtra.cpus.map(esc).join(', ')} (${esc(D.cpuExtra.note)})</li></ul>
    <p class="src">Limites : une scène de test par jeu ; TechPowerUp : pilotes du printemps 2025, mémoire DDR5-6200 ; Tom's Hardware (Fortnite, GTA V) : 17 cartes récentes seulement (RTX 50, RX 9000, Arc B, RTX 4080/4080 Super), GTA V testé avec ray tracing maximal ; le plafond processeur suppose qu'il ne dépend pas de la résolution. Variantes « F »/« KF » assimilées aux modèles identiques avec iGPU. Les cartes custom sont assimilées à la carte de référence (écart typique de quelques %).</p>`);
}
function renderCompat(b, res, miss) {
  const order = { error: 0, warn: 1, info: 2 };
  const lab = { error: 'Bloquant', warn: 'Attention', info: 'Info' };
  let html = '<h4>Compatibilité</h4>';
  if (!b.case) html += `<div class="msg info"><b>Info</b>Le boîtier est requis en premier : il fixe les limites de format, de longueur de carte graphique, de hauteur de ventirad et d'alimentation.</div>`;
  html += res.sort((a, c) => order[a.level] - order[c.level]).map(r => `<div class="msg ${r.level}"><b>${lab[r.level]}</b><span>${esc(r.msg)} <small style="color:var(--muted)">(${r.cats.map(c => LABEL[c]).join(' · ')})</small></span></div>`).join('');
  if (b.case && miss.length) html += `<div class="msg info"><b>À faire</b>Pièces manquantes : ${miss.map(m => LABEL[m]).join(', ')}.</div>`;
  if (b.case && !miss.length && !res.some(r => r.level === 'error')) html += `<div class="msg ok"><b>OK</b>Toutes les vérifications bloquantes sont passées.</div>`;
  $('#compat').innerHTML = html;
}
const storageType = i => i.hdd ? 'Disque dur HDD 3,5"' : i.iface === 'M.2 NVMe' ? 'SSD M.2 NVMe' : 'SSD SATA 2,5"';
function facetDefs(key) {
  const f = {
    case: [['Format CM', i => i.moboForms.includes('ATX') ? 'ATX' : 'mATX/ITX'], ['Vitre', i => i.glass ? 'Verre trempé' : 'Sans vitre'], ['RGB', i => i.argb ? 'ARGB' : 'Sans RGB']],
    cpu: [['Marque', i => i.brand], ['Socket', i => i.socket], ['iGPU', i => i.igpu ? 'Avec iGPU' : 'Sans iGPU']],
    mobo: [['Socket', i => i.socket], ['Format', i => i.form], ['Mémoire', i => i.ramType]],
    gpu: [['Puce', i => /NVIDIA/.test(i.chip) ? 'NVIDIA' : 'AMD'], ['VRAM', i => i.vram]],
    ram: [['Type', i => i.ramType], ['Capacité', i => i.capacity + ' Go'], ['RGB', i => i.rgb ? 'RGB' : 'Sans RGB']],
    ssd: [['Type', storageType], ['Capacité', i => i.capacity]],
    // (les disques durs 3,5" sont dans la même étape que les SSD)
    psu: [['Format', i => i.form], ['Puissance', i => i.watts + ' W']],
    cooler: [['Type', i => i.kind === 'aio' ? 'Watercooling AIO' : 'Ventirad']],
    fans: [['Lot', i => i.count > 1 ? 'Pack de ' + i.count : 'À l\'unité']],
  }[key] || [];
  return [['Marque', i => i.brand], ...f.filter(x => x[0] !== 'Marque')];
}
function candidateCheck(b, key, item, all) {
  const ids = { ...state.ids, ssd: [...state.ids.ssd], fans: [...state.ids.fans] };
  const step = STEPS.find(s => s.key === key);
  if (step.multi) ids[key] = [...ids[key], item.id]; else ids[key] = item.id;
  let res;
  try { res = checkBuild(resolve(ids)).filter(r => r.cats.includes(key) && (all ? r.level !== 'info' : r.level === 'error')); }
  catch (e) { console.warn('compat', item.id, e); res = [{ level: 'error', cats: [key], msg: 'Vérification impossible (données incomplètes).' }]; }
  return res;
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
// Résultats de compatibilité par carte : mis en cache tant que la config et l'étape ne changent pas (la recherche / les filtres ne relancent pas les ~1 200 vérifications)
let ccKey = '', ccMap = new Map();
function cachedCheck(b, key, i) {
  const k = key + '|' + JSON.stringify(state.ids); if (k !== ccKey) { ccKey = k; ccMap = new Map(); }
  let r = ccMap.get(i.id); if (!r) { const iss = candidateCheck(b, key, i, true); r = { errs: iss.filter(x => x.level === 'error'), warns: iss.filter(x => x.level === 'warn') }; ccMap.set(i.id, r); }
  return r;
}
// index de recherche : texte en minuscules précalculé pour tout le catalogue (au repos, après l'affichage de l'accueil)
const searchText = i => i._s || (i._s = (i.name + ' ' + (i.brand || '') + ' ' + (i.model || '')).toLowerCase());
(window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { for (const i of ITEMS) searchText(i); }, { timeout: 3000 });
const facetVals = new Map(); // valeurs des filtres par catégorie (fixes)
function pickerFilter() { return filters[current] || (filters[current] = { q: '', sort: current === 'gpu' ? 'reco' : 'price', compatOnly: true, stockOnly: false, facets: {}, limit: PAGE }); }
function pickerData(b) {
  const f = pickerFilter(), defs = facetDefs(current);
  let list = BY_CAT[current] || []; const all = list.length;
  for (const [name, fn] of defs) if (f.facets[name]) list = list.filter(i => fn(i) === f.facets[name]);
  if (f.q) { const qs = f.q.toLowerCase().split(/\s+/).filter(Boolean); list = list.filter(i => { const h = searchText(i); return qs.every(q => h.includes(q)); }); }
  if (f.stockOnly) list = list.filter(i => i.availability !== 'OutOfStock' && i.availability !== 'BackOrder');
  const checked = list.map(i => ({ i, ...cachedCheck(b, current, i) }));
  const hidden = f.compatOnly ? checked.filter(c => c.errs.length).length : 0;
  let shown = f.compatOnly ? checked.filter(c => !c.errs.length) : checked;
  const byPrice = (a, c) => a.i.price - c.i.price;
  if (f.sort === 'reco' && current === 'gpu') shown.sort((a, c) => gpuTier(a.i) - gpuTier(c.i) || byPrice(a, c));
  else if (f.sort === 'perf' && current === 'gpu') { const pi = new Map(shown.map(x => [x.i.id, perfIndex(x.i)])); shown.sort((a, c) => ((pi.get(c.i.id) ?? -1) - (pi.get(a.i.id) ?? -1)) || byPrice(a, c)); }
  else shown.sort((a, c) => f.sort === 'price-desc' ? c.i.price - a.i.price : f.sort === 'name' ? a.i.name.localeCompare(c.i.name) : byPrice(a, c));
  return { f, defs, shown, hidden, all };
}
const moreBtn = (total, n) => total > n ? `<button class="btn more" id="pkMore">Afficher ${Math.min(PAGE, total - n)} de plus (${total - n} restants)</button>` : '';
const footHtml = (d) => `${d.shown.length}/${d.all} produits${d.hidden ? ` · ${d.hidden} masqué(s) car incompatibles avec votre config` : ''} · ✓ compatible · ! à vérifier · ✕ bloqué`;
const cardsHtml = (rows, selIds, step) => rows.map(({ i, errs, warns }) => card(i, errs, selIds.includes(i.id), step, warns)).join('');
function renderPicker(b) { // rendu complet : changement d'étape ou de config
  const step = STEPS.find(s => s.key === current); const d = pickerData(b); const { f, defs } = d;
  const page = d.shown.slice(0, f.limit || PAGE), total = d.shown.length;
  const selIds = [].concat(state.ids[current] || []);
  const selList = step.multi && selIds.length ? `<div class="selected-list">${selIds.map((id, k) => BY_ID[id] ? `<div class="row"><span>${esc(BY_ID[id].name)}</span><span>${eur(BY_ID[id].price)} <button class="btn small" data-rm="${k}">Retirer</button></span></div>` : '').join('')}</div>` : '';
  if (!facetVals.has(current)) facetVals.set(current, defs.map(([, fn]) => [...new Set((BY_CAT[current] || []).map(fn))].sort()));
  const fv = facetVals.get(current);
  $('#picker').innerHTML = `<div class="pk-head"><h2><span class="pk-num">${String(STEPS.indexOf(step) + 1).padStart(2, '0')}</span>${step.label} ${step.req ? '<span class="req">requis</span>' : ''}</h2>
    <input class="search" id="pkSearch" type="search" placeholder="Rechercher un modèle, une marque…" aria-label="Rechercher dans ${esc(step.label)}" value="${esc(f.q)}" autocomplete="off">
    <div class="filters">${defs.map(([name], k) => `<select data-facet="${esc(name)}" aria-label="${esc(name)}"><option value="">${esc(name)} : tous</option>${fv[k].map(v => `<option ${f.facets[name] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`).join('')}
 <select id="pkSort">${current === 'gpu' ? `<option value="reco" ${f.sort === 'reco' ? 'selected' : ''}>Recommandées (génération actuelle d'abord)</option><option value="perf" ${f.sort === 'perf' ? 'selected' : ''}>Performance mesurée (1440p)</option>` : ''}<option value="price" ${f.sort === 'price' ? 'selected' : ''}>Prix croissant</option><option value="price-desc" ${f.sort === 'price-desc' ? 'selected' : ''}>Prix décroissant</option><option value="name" ${f.sort === 'name' ? 'selected' : ''}>Nom</option></select>
      <label><input type="checkbox" id="pkCompat" ${f.compatOnly ? 'checked' : ''}> Compatibles uniquement</label>
      <label><input type="checkbox" id="pkStock" ${f.stockOnly ? 'checked' : ''}> En stock</label></div></div>
    ${selList}
    <div class="pk-list" id="pkList">${cardsHtml(page, selIds, step) || '<p class="pk-empty">Aucun produit ne correspond.</p>'}${moreBtn(total, page.length)}</div>
    <div class="pk-foot" id="pkFoot">${footHtml(d)}</div>`;
}
function renderPickerList(append = false) { // recherche / filtres / « afficher plus » : seule la liste change (le champ de recherche garde le focus)
  const list = $('#pkList'); if (!list) return renderPicker(resolve());
  const b = resolve(), step = STEPS.find(s => s.key === current), d = pickerData(b), f = d.f, total = d.shown.length;
  const selIds = [].concat(state.ids[current] || []), n = Math.min(total, f.limit || PAGE);
  if (append) { const prev = list.querySelectorAll('.card').length; $('#pkMore')?.remove(); list.insertAdjacentHTML('beforeend', cardsHtml(d.shown.slice(prev, n), selIds, step) + moreBtn(total, n)); }
  else { list.innerHTML = (cardsHtml(d.shown.slice(0, n), selIds, step) || '<p class="pk-empty">Aucun produit ne correspond.</p>') + moreBtn(total, n); }
  $('#pkFoot').innerHTML = footHtml(d);
}
// écouteurs du panneau produits : posés une seule fois (délégation), plus de ré-attachement à chaque rendu
{
  const pk = $('#picker'); let qT = 0, qCost = 0; // anti-rebond adaptatif : saisie immédiate tant que le rendu reste léger (< ~10 ms), sinon on regroupe les frappes
  const runSearch = el => { const t0 = performance.now(); const f = pickerFilter(); f.q = el.value.trim(); f.limit = PAGE; renderPickerList(); qCost = performance.now() - t0; };
  pk.addEventListener('input', e => { const el = e.target; if (el.id !== 'pkSearch') return; clearTimeout(qT);
    if (qCost < 10) runSearch(el); else qT = setTimeout(() => runSearch(el), Math.min(120, Math.round(qCost * 2))); });
  pk.addEventListener('change', e => { const t = e.target, f = pickerFilter();
    if (t.id === 'pkStock') f.stockOnly = t.checked; else if (t.id === 'pkCompat') f.compatOnly = t.checked; else if (t.id === 'pkSort') f.sort = t.value; else if (t.dataset.facet) f.facets[t.dataset.facet] = t.value; else return;
    f.limit = PAGE; renderPickerList(); });
  pk.addEventListener('click', e => {
    const t = e.target.closest('[data-pick],[data-det],[data-rm],#pkMore'); if (!t || t.disabled) return; e.stopPropagation();
    if (t.id === 'pkMore') { const f = pickerFilter(); f.limit = (f.limit || PAGE) + PAGE; renderPickerList(true); }
    else if (t.dataset.pick) select(current, t.dataset.pick);
    else if (t.dataset.det) detail(t.dataset.det);
    else if (t.dataset.rm) { state.ids[current].splice(+t.dataset.rm, 1); changed(); }
  });
}
// Tri « Recommandées » des cartes graphiques : génération actuelle (RTX 50, RX 9000, Arc B), puis précédente (RTX 40, RX 7000), puis le reste
// (cartes anciennes ou bureautique : GT 710/730, GT 1030, GTX…, toujours trouvables par la recherche et le tri par prix).
function gpuTier(i) {
  const c = i.chip || '';
  if (/RTX 50\d0|RX 90\d0|Arc B\d{3}/.test(c)) return 0;
  if (/RTX 40\d0|RX 7\d00/.test(c)) return 1;
  return 2;
}
function keySpecs(i) {
  switch (i.cat) {
    case 'case': return `${i.moboForms.join('/')} · GPU ≤ ${i.maxGpu} mm · ventirad ≤ ${i.maxCooler} mm · ${i.fansFront + i.fansRear} ventilo(s) fourni(s)`;
    case 'cpu': return `${i.socket} · ${i.cores}C/${i.threads}T · ${i.boost} · TDP ${i.tdp} W${i.igpu ? ' · iGPU' : ''}`;
    case 'mobo': return `${i.socket} · ${i.chipset} · ${i.form} · ${i.ramSlots}× ${i.ramType} · ${i.m2}× M.2`;
    case 'gpu': return `${i.chip.replace('NVIDIA GeForce ', '').replace('AMD Radeon ', '')} · ${i.vram} · ${i.length} mm · ${i.power} W`;
    case 'ram': return `${i.ramType}-${i.speed} CL${i.cl} · ${i.modules}×${i.capacity / i.modules} Go${i.rgb ? ' · RGB' : ''}`;
    case 'ssd': return i.hdd ? `${i.capacity} · disque dur 3,5" · ${i.read} · ${i.ifaceDetail}` : `${i.capacity} · ${i.ifaceDetail} · ${i.read}`;
    case 'psu': return `${i.watts} W · ${i.form} · ${i.cert} · ${i.modular} · ${i.length} mm`;
    case 'cooler': return i.kind === 'aio' ? `AIO ${i.radiator} mm · ${i.sockets.join('/')}` : `Ventirad ${i.height} mm · ${i.sockets.filter(s => /AM5|1851|1700/.test(s)).join('/')}`;
    case 'fans': return `${i.count}× ${i.size} mm${i.rgb ? ' · ARGB' : ''}`;
  }
  return '';
}
function card(i, errs, sel, step, warns = []) {
  const t3d = i.photo3d ? '3D · photo' : i.model3d === 'dims' ? '3D · cotes réelles' : '3D · gabarit';
  const others = i.offers.length - 1;
  const st = errs.length ? `<div class="cst bad">✕ Incompatible : ${esc(errs[0].msg)}</div>` : warns.length ? `<div class="cst warn">! ${esc(warns[0].msg)}</div>` : (state.ids.case ? `<div class="cst ok">✓ Compatible avec votre config</div>` : '');
  const stock = i.availability === 'OutOfStock' ? '<span class="tag bad">Rupture</span>' : i.availability === 'BackOrder' ? '<span class="tag">Sur commande</span>' : '';
  return `<div class="card ${sel ? 'sel' : ''} ${errs.length ? 'incompat' : ''}">
    <img src="${esc(i.image)}" alt="" width="64" height="64" loading="lazy" decoding="async" onerror="this.onerror=null;this.classList.add('noimg');this.src='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'">
    <div><div class="nm">${esc(i.name)}</div><div class="meta">${esc(keySpecs(i))}</div>
      <div class="tags">${i.cat === 'ssd' ? `<span class="tag ${i.hdd ? 'hdd' : 'ssdt'}">${i.hdd ? 'HDD' : 'SSD'}</span>` : ''}<span class="tag t3d" title="${i.photo3d ? 'Modèle 3D retravaillé d\'après les photos produit' : 'Modèle 3D générique dimensionné avec les cotes de la fiche'}">${t3d}</span>${i.warranty ? `<span class="tag wr">Garantie ${esc(i.warranty)}</span>` : ''}${others ? `<span class="tag">+${others} offre(s)</span>` : ''}${stock}</div>
      ${st}</div>
    <div class="right"><span class="pr">${eur(i.price)}</span>
      <button class="btn small" data-det="${i.id}">Détails</button>
      ${errs.length && !sel ? `<button class="btn small" disabled title="${esc(errs[0].msg)}">Bloqué</button>` : `<button class="btn small ${sel && !step.multi ? '' : 'primary'}" data-pick="${i.id}">${step.multi ? 'Ajouter' : sel ? 'Choisi ✓' : 'Choisir'}</button>`}</div></div>`;
}
// ---------- actions ----------
function openStep(key) {
  if (key !== 'case' && !state.ids.case) { toast('Commencez par choisir un boîtier'); key = 'case'; }
  current = key; showBuilder(); render();
}
function select(key, id) {
  const step = STEPS.find(s => s.key === key); if (!step || !BY_ID[id]) return;
  const already = step.multi ? false : state.ids[key] === id;
  if (!already) { const errs = candidateCheck(resolve(), key, BY_ID[id]); if (errs.length) return toast('Bloqué : ' + errs[0].msg); }
  if (step.multi) {
    if (state.ids[key].length >= step.max) return toast(`${step.max} maximum`);
    state.ids[key].push(id);
  } else {
    state.ids[key] = state.ids[key] === id ? null : id;
    if (key === 'case' && !state.ids.case) { /* désélection */ }
    else { const idx = STEPS.findIndex(s => s.key === key); const next = STEPS.slice(idx + 1).find(s => s.multi ? !state.ids[s.key].length : !state.ids[s.key]); if (next) current = next.key; }
  }
  if (key === 'case' && state.ids.case) setTimeout(() => scene.frameView(), 30);
  changed();
}
function changed() { history.replaceState(null, '', '#b=' + encode()); render(); }
function loadIds(ids) { state.ids = structuredClone(ids); current = 'case'; showBuilder(); render(); setTimeout(() => scene.frameView(), 30); history.replaceState(null, '', '#b=' + encode()); }
function encode() {
  const o = { v: 1, i: state.ids, r: state.rgb };
  return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decode(s) {
  try { const o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); return o; } catch { return null; }
}
function detail(id) {
  const i = BY_ID[id];
  const offers = i.offers.map(o => `<tr><td><b>${esc(o.retailer)}</b></td><td>${eur(o.price)}</td><td>${o.verified ? '<span class="ver">✓ prix relevé sur la page</span>' : '<span class="unver">indicatif — à confirmer</span>'}<br><small style="color:var(--muted)">${esc(o.note)}</small></td><td><a class="btn small primary" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Voir l'offre ↗</a></td></tr>`).join('');
  const iss = state.ids.case || i.cat === 'case' ? candidateCheck(resolve(), i.cat, i, true) : [];
  const er = iss.filter(r => r.level === 'error');
  const cbox = `<div class="cbox ${er.length ? 'bad' : iss.length ? 'warn' : 'ok'}"><b>${er.length ? '✕ Incompatible avec votre config' : iss.length ? '! Compatible, avec réserves' : state.ids.case ? '✓ Compatible avec votre config' : 'Choisissez un boîtier pour vérifier la compatibilité'}</b>${iss.map(r => `<div>${r.level === 'error' ? '✕' : '!'} ${esc(r.msg)}</div>`).join('')}</div>`;
  modal(`<div class="det"><div><img src="${esc(i.image)}" alt="" onerror="this.style.display='none'"><p class="src">${i.model3d === 'dims' ? '3D : modèle simplifié dimensionné avec les cotes de la fiche.' : '3D : gabarit au format standard (aspect générique).'}</p></div>
    <div><h2>${esc(i.name)}</h2><div style="color:var(--muted)">${esc(i.brand)} · réf. ${esc(i.model)} · Garantie : ${esc(i.warranty || 'non indiquée')}</div>
    <p>${esc(keySpecs(i))}</p>
    <h3 style="margin:14px 0 4px;font-size:15px">Où l'acheter</h3><table class="offers"><tr><th>Revendeur</th><th>Prix</th><th>Statut</th><th></th></tr>${offers}</table>
    ${cbox}<button class="btn primary" id="detPick" ${er.length ? 'disabled' : ''}>${er.length ? 'Bloqué (incompatible)' : STEPS.find(s => s.key === i.cat).multi ? 'Ajouter à la config' : 'Choisir ce composant'}</button></div></div>
    <h3 style="margin:18px 0 6px;font-size:15px">Fiche technique</h3><table class="spec" id="detSpecs"><tr><td>Chargement de la fiche…</td></tr></table>
    <p class="src">Source : <a href="${esc(i.source.url)}" target="_blank" rel="noopener" style="color:var(--info)">${esc(i.source.url)}</a> — relevé le ${esc(i.source.retrieved)}.</p>`);
  $('#detPick').onclick = () => { closeModal(); current = i.cat; select(i.cat, i.id); };
  loadSpecs().then(S => { const el = $('#detSpecs'); if (!el) return; const sp = S && S[i.id]; el.innerHTML = sp ? Object.entries(sp).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc([].concat(v).join(' · '))}</td></tr>`).join('') : '<tr><td>Fiche indisponible hors ligne.</td></tr>'; });
}
let specsP = null;
function loadSpecs() { return specsP || (specsP = fetch('data/specs.json').then(r => r.ok ? r.json() : null).catch(() => null)); }
let modalRet = null;
function modal(html) { modalRet = document.activeElement; $('#modalCard').innerHTML = `<button class="x" id="mx" aria-label="Fermer">×</button>` + html; $('#modal').classList.remove('hidden'); $('#mx').onclick = closeModal; $('#mx').focus({ preventScroll: true }); }
function closeModal() { if ($('#modal').classList.contains('hidden')) return; $('#modal').classList.add('hidden'); if (modalRet && modalRet.focus && document.contains(modalRet)) modalRet.focus({ preventScroll: true }); modalRet = null; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2200); }
function showBuilder() {
  const wasLanding = !$('#landing').classList.contains('hidden');
  $('#landing').classList.add('hidden'); $('#builder').classList.remove('hidden'); document.body.classList.remove('on-landing');
  if (wasLanding && booted && !/#b=|#config/.test(location.hash)) history.pushState({ v: 'builder' }, '', '#config'); // « Retour » du navigateur → accueil
  ensureScene().then(s => { s.setActive(true); s.resize(); }).catch(() => 0);
}
function showLanding() { $('#builder').classList.add('hidden'); $('#landing').classList.remove('hidden'); document.body.classList.add('on-landing'); if (real) real.setActive(false); closeModal(); }
const SAVE_KEY = 'atelierpc.builds';
const saved = () => JSON.parse(localStorage.getItem(SAVE_KEY) || '[]');
$('#btnSave').onclick = () => {
  if (!state.ids.case) return toast('Rien à enregistrer pour l\'instant');
  const name = prompt('Nom de la configuration :', 'Ma config ' + new Date().toLocaleDateString('fr-FR'));
  if (!name) return;
  const list = saved(); list.unshift({ name, date: new Date().toISOString(), code: encode(), total: totalOf(state.ids) });
  localStorage.setItem(SAVE_KEY, JSON.stringify(list)); toast('Configuration enregistrée sur cet appareil');
};
function showSaved() {
  const list = saved();
  modal(`<h2>Mes configurations</h2><p style="color:var(--muted)">Enregistrées dans ce navigateur (localStorage).</p>${list.map((s, k) => `<div class="saved-row"><div><b>${esc(s.name)}</b><br><small style="color:var(--muted)">${new Date(s.date).toLocaleString('fr-FR')} · ${eur(s.total)}</small></div><div><button class="btn small primary" data-open="${k}">Ouvrir</button> <button class="btn small" data-del="${k}">Supprimer</button></div></div>`).join('') || '<p>Aucune configuration enregistrée.</p>'}`);
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const o = decode(list[+b.dataset.open].code); if (o) { state.rgb = o.r || state.rgb; syncRGBUI(); loadIds(o.i); } closeModal(); });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { list.splice(+b.dataset.del, 1); localStorage.setItem(SAVE_KEY, JSON.stringify(list)); showSaved(); });
}
$('#navSaved').onclick = showSaved;
$('#btnShare').onclick = async () => {
  if (!state.ids.case) return toast('Choisissez au moins un boîtier');
  const url = location.href.split('#')[0] + '#b=' + encode();
  try { await navigator.clipboard.writeText(url); toast('Lien copié dans le presse-papiers'); } catch { }
  const b = resolve();
  const lines = STEPS.flatMap(s => [].concat(b[s.key] || []).map(i => `${s.label} : ${i.name} — ${eur(i.price)} (${i.offers[0].url})`));
  modal(`<h2>Partager la configuration</h2><p>Ce lien contient toute la config (pièces + réglages RGB) :</p><input class="search" readonly value="${esc(url)}" onclick="this.select()">
    <h3 style="font-size:15px;margin-top:16px">Liste des pièces (texte pour forum)</h3><textarea class="search" rows="10" readonly>${esc(lines.join('\n') + '\nTotal : ' + eur(totalOf(state.ids)))}</textarea>`);
};
$('#btnNew').onclick = () => { if (state.ids.case && !confirm('Repartir d\'une config vide ?')) return; state = blank(); syncRGBUI(); current = 'case'; history.replaceState(null, '', location.pathname); showBuilder(); render(); };
$('#btnStart').onclick = () => openStep('case');
$('#navBuilder').onclick = () => openStep(state.ids.case ? current : 'case');
$('#goHome').onclick = e => { e.preventDefault(); if (location.hash) history.pushState({ v: 'home' }, '', location.pathname + location.search); showLanding(); };
$('#btnStartTpl').onclick = () => document.getElementById('tplTitle').scrollIntoView({ behavior: 'smooth' });
// ---------- outils vue ----------
$('#tGlass').onclick = e => { const v = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', v); scene.setGlass(v); };
$('#tRotate').onclick = e => { const v = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', v); scene.autoRotate = v; };
$('#tAirflow').onclick = e => { const v = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', v); scene.setAirflow(v); };
$('#tReset').onclick = () => scene.frameView();
{ const st = $('#tStudio'); const dark = () => { try { return localStorage.getItem('ap3d-studio') === 'sombre'; } catch (e) { return false; } };
  st.setAttribute('aria-pressed', dark()); st.onclick = () => { const v = !dark(); st.setAttribute('aria-pressed', v); try { localStorage.setItem('ap3d-studio', v ? 'sombre' : 'clair'); } catch (e) { /* stockage indisponible */ } if (real) real.setStudio(v ? 'sombre' : 'clair'); }; }
$('#tShot').onclick = () => { const u = scene.snapshot(); if (!u) return toast('Vue 3D en cours de chargement'); const a = document.createElement('a'); a.href = u; a.download = 'ma-config-pc.png'; a.click(); };
// ---------- RGB ----------
// Réglage général + zones (boîtier, ventilateurs, mémoire, carte graphique, refroidissement) pouvant s'en écarter.
const ZONES = [['all', 'Tout'], ['case', 'Boîtier'], ['fans', 'Ventilateurs'], ['ram', 'Mémoire'], ['gpu', 'Carte graphique'], ['cooler', 'Refroidissement']];
let rgbZone = 'all';
const zoneOf = z => (state.rgb.zones || (state.rgb.zones = {}))[z] || (state.rgb.zones[z] = {});
const eff = z => { const g = state.rgb; if (z === 'all') return g; const o = (g.zones || {})[z] || {}; return { mode: o.mode || g.mode, color: o.color || g.color, on: o.on !== false }; };
function rgbZonesPresent() {
  const b = resolve(); const p = new Set(['all']);
  if (b.case?.argb) { p.add('case'); p.add('fans'); }
  if (b.fans.some(f => f.rgb)) p.add('fans'); if (b.ram?.rgb) p.add('ram'); if (b.gpu?.rgb) p.add('gpu'); if (b.cooler?.rgb) p.add('cooler');
  return p;
}
function renderZones() {
  const pres = rgbZonesPresent(); if (!pres.has(rgbZone)) rgbZone = 'all';
  $('#rgbZones').innerHTML = ZONES.filter(([z]) => pres.has(z)).map(([z, l]) => { const e = eff(z); const own = z !== 'all' && Object.keys((state.rgb.zones || {})[z] || {}).length;
    const dot = !e.on ? 'off' : e.mode === 'arc-en-ciel' || e.mode === 'spectre' ? 'rainbow' : '';
    return `<button role="tab" aria-selected="${z === rgbZone}" data-zone="${z}" class="${own ? 'own' : ''}"><i class="dot ${dot}" style="${dot ? '' : 'background:' + e.color}"></i>${l}</button>`; }).join('');
  document.querySelectorAll('[data-zone]').forEach(b => b.onclick = () => { rgbZone = b.dataset.zone; syncRGBUI(); });
}
$('#swatches').innerHTML = SWATCHES.map(c => `<button style="background:${c}" data-c="${c}" title="${c}" aria-label="Couleur ${c}"></button>`).join('');
const colorMode = m => m === 'arc-en-ciel' || m === 'spectre' ? 'statique' : m; // choisir une couleur sort des modes multicolores
document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => setRGB({ color: b.dataset.c, mode: colorMode(eff(rgbZone).mode) }));
document.querySelectorAll('#rgbModes button').forEach(b => b.onclick = () => setRGB({ mode: b.dataset.mode }));
$('#rgbColor').oninput = e => setRGB({ color: e.target.value, mode: colorMode(eff(rgbZone).mode) });
$('#rgbBright').oninput = e => setRGB({ brightness: +e.target.value }, true);
$('#rgbSpeed').oninput = e => setRGB({ speed: +e.target.value }, true);
$('#rgbOn').onchange = e => setRGB({ on: e.target.checked });
$('#rgbSync').onchange = e => { if (e.target.checked && rgbZone !== 'all') { delete state.rgb.zones[rgbZone]; setRGB({}); } else if (!e.target.checked) setRGB({ mode: eff(rgbZone).mode }); };
function setRGB(o, global = false) {
  if (rgbZone === 'all' || global) Object.assign(state.rgb, o);
  else { const z = zoneOf(rgbZone); for (const [k, v] of Object.entries(o)) z[k] = v; }
  scene.setRGB(state.rgb); syncRGBUI(); if (state.ids.case) history.replaceState(null, '', '#b=' + encode());
}
function syncRGBUI() {
  scene.setRGB(state.rgb); renderZones();
  const e = eff(rgbZone), z = rgbZone !== 'all';
  document.querySelectorAll('#rgbModes button').forEach(b => b.classList.toggle('on', b.dataset.mode === e.mode));
  $('#rgbColor').value = e.color; $('#rgbHex').textContent = e.color.toUpperCase();
  $('#rgbBright').value = state.rgb.brightness; $('#rgbSpeed').value = state.rgb.speed; $('#rgbOn').checked = e.on;
  $('#rgbSyncWrap').hidden = !z; $('#rgbSync').checked = z && !Object.keys((state.rgb.zones || {})[rgbZone] || {}).length;
  document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c.toLowerCase() === e.color.toLowerCase() && e.mode !== 'arc-en-ciel' && e.mode !== 'spectre'));
}
// ---------- landing ----------
$('#statParts').textContent = ITEMS.length.toLocaleString('fr-FR');
$('#statDate').textContent = new Date(CAT.meta.generated).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
$('#templates').innerHTML = TEMPLATES.map((t, k) => { const b = resolve(t.ids); return `<button class="tpl" data-tpl="${k}"><h3>${esc(t.name)}</h3><span style="color:var(--muted)">${esc(t.desc)}</span><span class="price">${eur(totalOf(t.ids))}</span><ul><li>${esc(b.cpu.name)}</li><li>${esc(b.gpu.name)}</li><li>${esc(b.ram.name)}</li><li>${esc(b.case.name)}</li></ul></button>`; }).join('');
document.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => loadIds(TEMPLATES[+b.dataset.tpl].ids));
// ---------- démarrage ----------
let booted = false;
function fromHash() {
  const m = location.hash.match(/#b=([\w-]+)/);
  if (m) { const o = decode(m[1]); if (o && o.i) { state.ids = { ...blank().ids, ...o.i }; if (o.r) state.rgb = { ...state.rgb, ...o.r }; syncRGBUI(); showBuilder(); render(); scene.frameView(); return true; } }
  if (location.hash === '#config') { showBuilder(); render(); return true; }
  return false;
}
fromHash(); // sinon : accueil seul (le configurateur et la 3D ne sont construits qu'à l'ouverture)
window.addEventListener('popstate', () => { if (!fromHash()) showLanding(); });
syncRGBUI();
if (!/#b=|#config/.test(location.hash)) document.body.classList.add('on-landing'); document.body.classList.remove('booting'); $('#templates').removeAttribute('aria-busy');
booted = true;
window.__ready = true; window.__readyAt = performance.now();
// accueil affiché : on précharge les modules 3D quand le navigateur est inactif (ouverture du configurateur quasi instantanée)
(window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => load3dModules().catch(() => 0), { timeout: 4000 });
// intro animée de l'accueil : PC monté (config « Vitrine RGB Intel ») reconstitué par les pièces qui volent
if (document.documentElement.classList.contains('intro')) {
  load3dModules().then(() => import('./intro.js')).then(m => m.playIntro(resolve(TEMPLATES[1].ids)))
    .catch(e => { console.warn('intro', e); const el = document.getElementById('intro'); if (el) { el.classList.add('out'); document.documentElement.classList.remove('intro-lock'); } });
}
