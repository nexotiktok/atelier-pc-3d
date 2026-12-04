// Contrôle headless v5 : node tools/headless-v5.js (depuis /tmp/pcheck pour puppeteer-core ; serveur http sur :8765)
// Vérifie : 0 erreur JS ; 4 modèles ; builds aléatoires ; échanges rapides ; partage aller-retour ; compat (bloquant + « compatibles uniquement ») ; FPS ; petit écran.
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/pc-configurateur/screenshots/'; const SHOTS = process.env.SHOTS !== '0';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 1000 });
  const errors = []; const report = {};
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle0' }); await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  report.catalog = await page.evaluate(() => { const c = {}; for (const i of window.CATALOG.items) c[i.cat] = (c[i.cat] || 0) + 1; return { total: window.CATALOG.items.length, ...c }; });
  if (SHOTS) await page.screenshot({ path: OUT + 'v5-01-accueil.png' });
  // 1. modèles
  report.templates = [];
  for (let t = 0; t < 4; t++) {
    await page.evaluate(t => window.__app.loadTemplate(t), t); await sleep(2500);
    const r = await page.evaluate(() => ({ pill: document.querySelector('#statusPill').textContent, fps: !!document.querySelector('.fps-t'), fpsNa: document.querySelector('.fps-na')?.textContent || null, cards: document.querySelectorAll('.card').length }));
    report.templates.push(r);
  }
  // 2. builds aléatoires (pièces tirées au hasard, compatibles ou non) : aucune exception
  report.random = await page.evaluate(async () => {
    const A = window.__app, I = window.CATALOG.items; const pick = c => { const l = I.filter(i => i.cat === c); return l[Math.floor(Math.random() * l.length)].id; };
    let n = 0, withErr = 0;
    for (let k = 0; k < 40; k++) {
      const ids = { case: pick('case'), cpu: pick('cpu'), mobo: pick('mobo'), gpu: Math.random() < .9 ? pick('gpu') : null, ram: pick('ram'), ssd: [pick('ssd'), pick('ssd')].slice(0, 1 + (k % 2)), psu: pick('psu'), cooler: pick('cooler'), fans: k % 3 ? [] : [pick('fans')] };
      A.loadIds(ids); for (const st of ['cpu', 'gpu', 'cooler', 'ssd']) A.openStep(st);
      if (A.checkBuild(A.resolve()).some(r => r.level === 'error')) withErr++;
      n++; await new Promise(r => setTimeout(r, 120));
    }
    return { builds: n, withBlockingIssue: withErr };
  });
  await sleep(1500);
  // 3. échanges rapides de carte graphique
  report.rapid = await page.evaluate(async () => {
    const A = window.__app; A.loadTemplate(0); A.openStep('gpu');
    const gpus = window.CATALOG.items.filter(i => i.cat === 'gpu').slice(0, 25); let ok = 0;
    for (const g of gpus) { A.select('gpu', g.id); ok++; await new Promise(r => setTimeout(r, 30)); }
    return { swaps: ok, final: A.state.ids.gpu };
  });
  await sleep(2500);
  // 4. partage aller-retour
  const code = await page.evaluate(() => { window.__app.loadTemplate(1); return window.__app.encode(); });
  const ids1 = await page.evaluate(() => JSON.stringify(window.__app.state.ids));
  const p2 = await browser.newPage(); p2.on('pageerror', e => errors.push('share pageerror: ' + e.message));
  await p2.goto('http://localhost:8765/index.html#b=' + code, { waitUntil: 'networkidle0' }); await p2.waitForFunction('window.__ready === true');
  const ids2 = await p2.evaluate(() => JSON.stringify(window.__app.state.ids)); await p2.close();
  report.share = { roundtrip: ids1 === ids2 };
  // 5. compatibilité : socket incompatible -> bloquant, sélection refusée, filtre « compatibles uniquement »
  report.compat = await page.evaluate(() => {
    const A = window.__app, I = window.CATALOG.items;
    const am5 = I.find(i => i.cat === 'cpu' && i.socket === 'AM5'), lga = I.find(i => i.cat === 'mobo' && i.socket === 'LGA1851');
    A.loadIds({ ...A.templates[0].ids, cpu: am5.id }); A.openStep('mobo');
    const before = A.state.ids.mobo; A.select('mobo', lga.id); const refused = A.state.ids.mobo === before;
    const shownBad = document.querySelectorAll('#picker .cst.bad').length, shown = document.querySelectorAll('#picker .card').length;
    document.querySelector('#pkCompat').click();
    const allBad = document.querySelectorAll('#picker .cst.bad').length;
    document.querySelector('#pkCompat').click();
    A.loadIds({ ...A.templates[0].ids, mobo: lga.id });  // build chargée de force (lien) -> erreur affichée
    const pill = document.querySelector('#statusPill').textContent;
    return { selectionRefused: refused, compatOnlyShowsNoBlocked: shownBad === 0 && shown > 0, uncheckedShowsBlocked: allBad > 0, forcedBuildPill: pill };
  });
  await sleep(1500);
  // 6. FPS : modèle 1, valeurs + mise à jour au changement de GPU
  report.fps = await page.evaluate(async () => {
    const A = window.__app; A.loadTemplate(0); await new Promise(r => setTimeout(r, 300));
    const first = [...document.querySelectorAll('.fps-t tr')].slice(1, 3).map(tr => tr.textContent);
    const g = window.CATALOG.items.find(i => i.cat === 'gpu' && /RTX 5060 Ti/.test(i.chip) && /16/.test(i.vram));
    A.loadIds({ ...A.state.ids, gpu: g.id }); await new Promise(r => setTimeout(r, 300));
    const after = [...document.querySelectorAll('.fps-t tr')].slice(1, 3).map(tr => tr.textContent);
    return { first, after, changed: first.join() !== after.join() };
  });
  // 7. vide / partiel
  report.emptyPartial = await page.evaluate(() => { const A = window.__app; A.loadIds({}); A.openStep('case'); A.loadIds({ case: A.templates[2].ids.case, gpu: A.templates[2].ids.gpu }); A.openStep('ram'); return document.querySelector('#statusPill').textContent; });
  await sleep(1000);
  // 8. petit écran
  await page.setViewport({ width: 390, height: 844 }); await page.evaluate(() => window.__app.loadTemplate(2)); await sleep(2500);
  report.narrow = await page.evaluate(() => ({ overflowX: document.documentElement.scrollWidth - window.innerWidth }));
  if (SHOTS) await page.screenshot({ path: OUT + 'v5-09-mobile.png', fullPage: false });
  report.errors = errors;
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})();
