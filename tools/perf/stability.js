// Contrôles de stabilité + captures opt-01-* : node stability.js (depuis /tmp/pcheck ; serveur sur :8765)
const puppeteer = require('puppeteer-core');
const PFX = process.env.PFX || 'opt-01';
const OUT = process.env.OUT || '/workspace/pc-configurateur/screenshots/';
const U = 'http://localhost:8765/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitTex = p => p.waitForFunction('window.__app && window.__app.scene && !window.__texPending', { timeout: 120000 }).catch(() => 0);
(async () => {
  const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const R = {}, errors = [];
  const page = async (w, h, url = U) => { const p = await br.newPage(); await p.setViewport({ width: w, height: h });
    p.on('pageerror', e => errors.push(`${w} pageerror: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${w} console: ${m.text()}`); });
    p.on('dialog', d => d.accept(p.__name || 'Config test'));
    await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__ready === true'); return p; };

  // 1. accueil + Retour navigateur
  let p = await page(1440, 900); await sleep(300);
  await p.screenshot({ path: OUT + PFX + '-accueil-1440.png' });
  await p.click('#btnStart'); await sleep(300);
  const afterStart = await p.evaluate(() => ({ hash: location.hash, builder: !document.querySelector('#builder').classList.contains('hidden'), loading: !document.querySelector('#load3d').hidden }));
  await waitTex(p);
  await p.goBack(); await sleep(400);
  const afterBack = await p.evaluate(() => ({ hash: location.hash, landing: !document.querySelector('#landing').classList.contains('hidden'), paused: window.__app.scene ? window.__app.scene.paused : null }));
  await p.goForward(); await sleep(400);
  const afterFwd = await p.evaluate(() => ({ hash: location.hash, builder: !document.querySelector('#builder').classList.contains('hidden'), paused: window.__app.scene.paused }));
  R.history = { afterStart, afterBack, afterFwd };

  // 2. vide / partiel / complet + clics rapides d'étapes
  R.builds = await p.evaluate(async () => { const A = window.__app, pill = () => document.querySelector('#statusPill').textContent;
    A.loadIds({}); const empty = pill(); const locked = document.querySelectorAll('.step[disabled]').length;
    A.loadIds({ case: A.templates[0].ids.case, cpu: A.templates[0].ids.cpu }); const partial = pill();
    A.loadTemplate(0); const full = pill(); return { empty, lockedStepsWhenEmpty: locked, partial, full }; });
  const keys = ['case', 'cpu', 'mobo', 'gpu', 'ram', 'ssd', 'psu', 'cooler', 'fans'];
  for (let k = 0; k < 45; k++) await p.click(`.step[data-step="${keys[k % 9]}"]`);
  R.rapidSteps = await p.evaluate(() => ({ active: document.querySelector('.step.active')?.dataset.step, picker: !!document.querySelector('#pkList'), cards: document.querySelectorAll('#pkList .card').length }));

  // 3. filtres : « Compatibles uniquement » et « En stock »
  R.filters = await p.evaluate(async () => { const A = window.__app, I = window.CATALOG.items, out = {};
    const am5 = I.find(i => i.cat === 'cpu' && i.socket === 'AM5'); A.loadIds({ ...A.templates[0].ids, cpu: am5.id });
    for (const st of ['mobo', 'gpu', 'case', 'cooler', 'ram']) { A.openStep(st);
      const ids = () => [...document.querySelectorAll('#pkList [data-det]')].map(b => b.dataset.det);
      const badCompat = document.querySelectorAll('#pkList .cst.bad').length; const shownCompat = ids().length;
      const s = document.querySelector('#pkStock'); s.click(); await new Promise(r => setTimeout(r, 50));
      const st2 = ids().map(id => I.find(i => i.id === id).availability); s.click();
      const c = document.querySelector('#pkCompat'); c.click(); await new Promise(r => setTimeout(r, 50));
      const badAll = document.querySelectorAll('#pkList .cst.bad').length, blockedBtns = document.querySelectorAll('#pkList .card.incompat button[disabled]').length; c.click();
      out[st] = { shownCompat, badWithCompatOnly: badCompat, stockShown: st2.length, stockBad: st2.filter(a => a === 'OutOfStock' || a === 'BackOrder').length, badWhenAll: badAll, blockedButtons: blockedBtns }; }
    // un clic sur une pièce incompatible est refusé
    A.openStep('mobo'); const lga = I.find(i => i.cat === 'mobo' && i.socket === 'LGA1851'); const before = A.state.ids.mobo; A.select('mobo', lga.id);
    out.incompatRefused = A.state.ids.mobo === before; return out; });

  // 4. sauvegarde locale de plusieurs configs + rechargement
  await p.evaluate(() => localStorage.removeItem('atelierpc.builds'));
  const savedIds = [];
  for (let t = 0; t < 3; t++) { p.__name = 'Test ' + t; await p.evaluate(t => window.__app.loadTemplate(t), t); savedIds.push(await p.evaluate(() => JSON.stringify(window.__app.state.ids))); await p.click('#btnSave'); await sleep(200); }
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__ready === true');
  await p.click('#navSaved'); await sleep(200);
  const rows = await p.$$eval('.saved-row b', l => l.map(x => x.textContent));
  await p.click('[data-open="2"]'); await sleep(300); // la plus ancienne = modèle 0
  const reopened = await p.evaluate(() => JSON.stringify(window.__app.state.ids));
  R.localSave = { rows, reopenedMatches: reopened === savedIds[0] };

  // 5. lien de partage (avec RVB) aller-retour
  const share = await p.evaluate(() => { const A = window.__app; A.loadTemplate(3); return { code: A.encode(), ids: JSON.stringify(A.state.ids), rgb: JSON.stringify(A.state.rgb) }; });
  const p2 = await page(1280, 800, U + '#b=' + share.code); const s2 = await p2.evaluate(() => ({ ids: JSON.stringify(window.__app.state.ids), rgb: JSON.stringify(window.__app.state.rgb), builder: !document.querySelector('#builder').classList.contains('hidden') }));
  R.share = { idsMatch: s2.ids === share.ids, rgbMatch: s2.rgb === share.rgb, opensBuilder: s2.builder }; await p2.close();

  // 6. captures bureau
  await p.evaluate(() => window.__app.loadTemplate(0)); await waitTex(p); await sleep(1500);
  await p.screenshot({ path: OUT + PFX + '-configurateur-1440.png' }); await p.close();
  p = await page(1920, 1080, U + '#b=' + share.code); await waitTex(p); await sleep(2000);
  await p.screenshot({ path: OUT + PFX + '-config-complete-1920.png' }); await p.close();

  // 7. fiche (modale) à 390 / 768 / 1280 / 1920 + en-tête + débordement
  R.widths = {};
  for (const [w, h] of [[390, 844], [768, 1024], [1280, 800], [1920, 1080]]) {
    p = await page(w, h); if (w <= 768) await p.screenshot({ path: OUT + `${PFX}-accueil-${w}.png` });
    await p.evaluate(() => window.__app.loadTemplate(0)); await waitTex(p); await sleep(1200);
    const hdr = await p.evaluate(() => { const els = [...document.querySelectorAll('header .logo, header nav, header .total, header #statusPill, header .top-actions button')].map(e => e.getBoundingClientRect()).filter(r => r.width);
      let ov = 0; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], b = els[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) ov++; }
      const hd = document.querySelector('header'); return { headerH: Math.round(hd.getBoundingClientRect().height), overlaps: ov, overflowX: document.documentElement.scrollWidth - innerWidth }; });
    if (w <= 768) await p.screenshot({ path: OUT + `${PFX}-configurateur-${w}.png` });
    const id = await p.evaluate(() => window.__app.state.ids.gpu); await p.evaluate(id => window.__app.detail(id), id);
    await p.waitForFunction(() => !/Chargement/.test(document.querySelector('#detSpecs')?.textContent || 'x'), { timeout: 15000 }).catch(() => 0); await sleep(300);
    const m = await p.evaluate(() => { const c = document.querySelector('#modalCard'), r = c.getBoundingClientRect(); return { inView: r.left >= 0 && r.right <= innerWidth + 0.5, innerOverflowX: c.scrollWidth - c.clientWidth, focusOnClose: document.activeElement?.id }; });
    if (w === 1280 || w === 390) await p.screenshot({ path: OUT + `${PFX}-fiche-${w}.png` });
    await p.keyboard.press('Escape'); const closed = await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden'));
    R.widths[w] = { ...hdr, modal: { ...m, escCloses: closed } }; await p.close(); }

  // 8. images en 404 → vignette de repli
  p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.setRequestInterception(true);
  p.on('request', r => /\.(jpe?g|png|webp)(\?|$)/.test(r.url()) && /photos|ldlc|images/i.test(r.url()) && r.resourceType() === 'image' ? r.respond({ status: 404, body: '' }) : r.continue());
  p.on('pageerror', e => errors.push('404 pageerror: ' + e.message));
  await p.goto(U + '#config', { waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__ready === true'); await sleep(1500);
  R.img404 = await p.evaluate(() => { const im = [...document.querySelectorAll('#pkList .card img')]; return { cards: im.length, noimg: im.filter(i => i.classList.contains('noimg')).length, sample: im[0]?.outerHTML.slice(0, 120) }; });
  await p.screenshot({ path: '/tmp/shots/img404.png' }); await p.close();

  R.errors = errors; console.log(JSON.stringify(R, null, 1)); await br.close();
})().catch(e => { console.error(e); process.exit(1); });
