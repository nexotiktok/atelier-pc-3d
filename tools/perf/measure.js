// Mesure perf du configurateur (avant/après) : node tools/perf/measure.js <label> [url]  (lancer depuis /tmp/pcheck pour puppeteer-core)
// Écrit /tmp/shots/perf-<label>.json : tailles transférées, FCP, landing interactif, builder+3D prêt, frappe recherche, mémoire 40 builds + 25 GPU, erreurs.
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const label = process.argv[2] || 'run'; const URL0 = process.argv[3] || 'http://localhost:8765/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function page(b, { w = 1280, h = 860, net = null, cpu = 1 } = {}) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h });
  const c = await p.target().createCDPSession(); await c.send('Network.enable'); await c.send('Network.setCacheDisabled', { cacheDisabled: true }); await c.send('Performance.enable');
  if (net) await c.send('Network.emulateNetworkConditions', { offline: false, ...net });
  if (cpu > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const res = new Map(), errs = [], bad = [];
  c.on('Network.responseReceived', e => { res.set(e.requestId, { url: e.response.url, status: e.response.status, enc: e.response.headers['content-encoding'] || e.response.headers['Content-Encoding'] || '', type: e.type }); if (e.response.status >= 400) bad.push(e.response.status + ' ' + e.response.url); });
  c.on('Network.loadingFinished', e => { const r = res.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('requestfailed', r => { if (!/media\.ldlc/.test(r.url())) bad.push('failed ' + r.url()); });
  return { p, c, res, errs, bad };
}
async function load(P, url) {
  const t0 = Date.now(); await P.p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await P.p.waitForFunction('window.__ready === true', { timeout: 120000, polling: 20 }); const ready = Date.now() - t0;
  await P.p.waitForNetworkIdle({ idleTime: 500, timeout: 120000 }).catch(() => 0);
  const nav = await P.p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const pt = Object.fromEntries(performance.getEntriesByType('paint').map(e => [e.name, Math.round(e.startTime)]));
    return { fcp: pt['first-contentful-paint'], fp: pt['first-paint'], dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), readyMark: Math.round(window.__readyAt || 0), landingMark: Math.round(window.__landingAt || 0) }; });
  const m = Object.fromEntries((await P.c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const list = [...P.res.values()].filter(r => r.bytes != null);
  const byType = {}; for (const r of list) { const k = /\.json/.test(r.url) ? 'json' : r.type; byType[k] = (byType[k] || 0) + r.bytes; }
  const big = list.filter(r => r.bytes > 20000).sort((a, b) => b.bytes - a.bytes).slice(0, 8).map(r => [r.url.replace(/^https?:\/\/[^/]+\//, ''), Math.round(r.bytes / 1024) + ' Ko', r.enc || '-']);
  return { readyWall: ready, ...nav, requests: list.length, kB: Math.round(list.reduce((t, r) => t + r.bytes, 0) / 1024), byTypeKB: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])), big, scriptMs: Math.round(m.ScriptDuration * 1000), taskMs: Math.round(m.TaskDuration * 1000), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1) };
}
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
  const out = { label, when: new Date().toISOString(), phases: {} }; let T0 = Date.now(); const ph = n => { out.phases[n] = Date.now() - T0; T0 = Date.now(); };
  // 1) desktop, réseau local
  let P = await page(b); out.desktop = await load(P, URL0);
  // landing : images rendues sur la page d'accueil pendant 2 s (doit être ~0 si le rendu 3D est en pause)
  out.landingFrames = await P.p.evaluate(async () => { const s = window.__app && window.__app.sceneIfReady ? window.__app.sceneIfReady() : (window.__app && window.__app.scene); if (!s) return 0; const f0 = s.renderer.info.render.frame; await new Promise(r => setTimeout(r, 2000)); return s.renderer.info.render.frame - f0; });
  ph('// 2) builder');
  // 2) builder + 3D prêt après clic sur un modèle
  out.builderReadyMs = await P.p.evaluate(async () => { const t0 = performance.now(); document.querySelector('[data-tpl="0"]').click();
    await new Promise(r => { const f = () => (window.__texPending === 0 && window.__app.scene && window.__app.scene.root.children.length) ? r() : setTimeout(f, 20); f(); });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t0); });
  await sleep(1500);
  ph('// 3) frappe');
  // 3) frappe dans la recherche (GPU) : délai entre la saisie et la liste mise à jour (inclut le debounce)
  out.search = await P.p.evaluate(async () => { window.__app.openStep('gpu'); await new Promise(r => setTimeout(r, 300)); const res = [];
    for (const q of ['r', 'rt', 'rtx', 'rtx 5', 'rtx 50', 'rtx 507', 'rtx 5070', '']) { const el = document.getElementById('pkSearch'); el.focus(); const t0 = performance.now();
      const done = new Promise(r => { const mo = new MutationObserver(() => { mo.disconnect(); r(); }); mo.observe(document.getElementById('picker'), { childList: true, subtree: true }); setTimeout(r, 3000); });
      el.value = q; el.dispatchEvent(new Event('input', { bubbles: true })); await done; res.push(Math.round(performance.now() - t0)); await new Promise(r => setTimeout(r, 50)); }
    const ae = document.activeElement; return { perKeyMs: res, focusKept: !!ae && ae.id === 'pkSearch', count: document.querySelectorAll('#pkList .card').length }; });
  ph('// 4) étapes');
  // 4) étapes : temps d'ouverture de chaque étape (rendu complet picker)
  out.steps = await P.p.evaluate(async () => { const r = {}; for (const k of ['case', 'cpu', 'mobo', 'gpu', 'ram', 'ssd', 'psu', 'cooler', 'fans']) { const t0 = performance.now(); window.__app.openStep(k); r[k] = Math.round(performance.now() - t0); await new Promise(x => setTimeout(x, 30)); } return r; });
  out.selectMs = await P.p.evaluate(async () => { const ids = [...document.querySelectorAll('[data-pick]')].slice(0, 3).map(e => e.dataset.pick); const t = []; for (const id of ids) { const t0 = performance.now(); window.__app.select('fans', id); t.push(Math.round(performance.now() - t0)); await new Promise(x => setTimeout(x, 50)); } return t; });
  ph('// 5) mémoire');
  // 5) mémoire : 40 configs aléatoires + 25 changements rapides de GPU
  const mem = async () => { await P.p.evaluate(() => window.gc && window.gc()); await sleep(300); return P.p.evaluate(() => { const s = window.__app.scene, m = s.renderer.info.memory; return { geo: m.geometries, tex: m.textures, programs: (s.renderer.info.programs || []).length, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) }; }); };
  out.mem0 = await mem();
  await P.p.evaluate(async () => { const C = window.CATALOG.items, by = c => C.filter(i => i.cat === c), pick = a => a[Math.floor(Math.random() * a.length)];
    for (let n = 0; n < 40; n++) { window.__app.loadIds({ case: pick(by('case')).id, cpu: pick(by('cpu')).id, mobo: pick(by('mobo')).id, gpu: pick(by('gpu')).id, ram: pick(by('ram')).id, ssd: [pick(by('ssd')).id], psu: pick(by('psu')).id, cooler: pick(by('cooler')).id, fans: [] }); await new Promise(r => setTimeout(r, 60)); } });
  await P.p.waitForFunction('window.__texPending === 0', { timeout: 120000 }).catch(() => 0);
  ph('out.mem40 = aw');
  out.mem40 = await mem();
  out.gpuSwapMs = await P.p.evaluate(async () => { window.__app.loadTemplate(0); const g = window.CATALOG.items.filter(i => i.cat === 'gpu' && i.length < 300).slice(0, 25); const t = [];
    for (const i of g) { const t0 = performance.now(); window.__app.state.ids.gpu = null; window.__app.select('gpu', i.id); t.push(performance.now() - t0); await new Promise(r => setTimeout(r, 20)); }
    t.sort((a, b) => a - b); return { median: Math.round(t[t.length >> 1]), max: Math.round(t[t.length - 1]) }; });
  await P.p.waitForFunction('window.__texPending === 0', { timeout: 120000 }).catch(() => 0);
  ph('out.mem65 = aw');
  out.mem65 = await mem();
  // repeat to detect growth
  await P.p.evaluate(async () => { const C = window.CATALOG.items, by = c => C.filter(i => i.cat === c), pick = a => a[Math.floor(Math.random() * a.length)];
    for (let n = 0; n < 40; n++) { window.__app.loadIds({ case: pick(by('case')).id, cpu: pick(by('cpu')).id, mobo: pick(by('mobo')).id, gpu: pick(by('gpu')).id, ram: pick(by('ram')).id, ssd: [], psu: pick(by('psu')).id, cooler: pick(by('cooler')).id, fans: [] }); await new Promise(r => setTimeout(r, 60)); } window.__app.loadTemplate(0); });
  await P.p.waitForFunction('window.__texPending === 0', { timeout: 120000 }).catch(() => 0);
  ph('out.mem105 = a');
  out.mem105 = await mem();
  out.fpsDesktop = await P.p.evaluate(async () => { await new Promise(r => setTimeout(r, 6000)); const s = window.__app.scene; return { fps: s.fps && +s.fps.toFixed(1), ao: s.ao.enabled, bloom: !!s.mix.uniforms.bloomOn.value, lowQ: !!s.lowQuality }; });
  ph('out.desktopErr');
  out.desktopErrors = [...new Set(P.errs)]; out.bad = [...new Set(P.bad)]; await P.p.close();
  // 6) mobile 390 : réseau 4G simulé (10 Mb/s, 40 ms) + CPU ×4
  P = await page(b, { w: 390, h: 844, net: { latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 3e6 / 8 }, cpu: 4 });
  ph('out.mobile4g =');
  out.mobile4g = await load(P, URL0); out.mobileErrors = [...new Set(P.errs)];
  out.fpsMobile = await P.p.evaluate(async () => { window.__app.loadTemplate(2); await new Promise(r => { const f = () => window.__texPending === 0 ? r() : setTimeout(f, 50); f(); }); await new Promise(r => setTimeout(r, 9000)); const s = window.__app.scene; return { fps: s.fps && +s.fps.toFixed(1), ao: s.ao.enabled, bloom: !!s.mix.uniforms.bloomOn.value, lowQ: !!s.lowQuality, pr: s.renderer.getPixelRatio() }; });
  await P.p.close();
  ph('await b.close(');
  await b.close();
  fs.writeFileSync('/tmp/shots/perf-' + label + '.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
})();
