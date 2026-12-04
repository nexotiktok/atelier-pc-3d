// Captures in-app (UI + 3D) de 3 configurations bâties sur les modèles d'usine + nouveaux modèles photo (lot realiste7).
// node tools/app-shots7.js  (depuis /tmp/pcheck ; serveur :8765). Vérifie aussi la compatibilité (checkBuild) de chaque config.
const PFX = process.env.PFX || 'realiste7';
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/pc-configurateur/screenshots/';
const JOBS = [
  { tpl: 0, name: PFX + '-app-01-gaming-amd-purebase500', color: '#ffffff', ids: { case: 'PB00581486', gpu: 'PB00668553', ram: 'PB00668629', cooler: 'PB00714756' } },
  { tpl: 2, name: PFX + '-app-02-compact-a3', color: '#ffb547', ids: { gpu: 'PB00684427', ram: 'PB00648118', cooler: 'PB00606846' } },
  { tpl: 1, name: PFX + '-app-03-vitrine-intel-lf3', color: '#00e0ff', ids: { gpu: 'PB00676840', ram: 'PB00749066' } },
];
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,1000'] });
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 1000 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html?hq', { waitUntil: 'networkidle0' }); await p.waitForFunction('window.__ready === true');
  await p.click('#btnStart'); await new Promise(r => setTimeout(r, 600));
  for (const j of JOBS) {
    const chk = await p.evaluate(j => { __app.loadTemplate(j.tpl); __app.loadIds({ ...__app.state.ids, ...j.ids }); const c = document.getElementById('rgbColor'); c.value = j.color; c.dispatchEvent(new Event('input'));
      return __app.checkBuild(__app.resolve()).filter(r => r.level !== 'info').map(r => r.level + ': ' + (r.msg || r.text || JSON.stringify(r)).slice(0, 120)); }, j);
    console.log(j.name, 'compat:', JSON.stringify(chk));
    await p.waitForFunction('window.__texPending === 0', { timeout: 60000 }).catch(() => errs.push('tex timeout'));
    await new Promise(r => setTimeout(r, 2500)); await p.screenshot({ path: OUT + j.name + '.png' });
    await p.evaluate(() => { __app.scene.setGlass(false); __app.scene.view('front34'); }); await new Promise(r => setTimeout(r, 2500));
    await p.screenshot({ path: OUT + j.name + '-sans-vitre.png' });
    await p.evaluate(() => { __app.scene.view('gpuTop'); }); await new Promise(r => setTimeout(r, 2500));
    await p.screenshot({ path: OUT + j.name + '-gpu-ram.png' });
    await p.evaluate(() => { __app.scene.setGlass(true); __app.scene.frameView(); });
  }
  console.log('errors:', JSON.stringify([...new Set(errs)]));
  await b.close();
})();
