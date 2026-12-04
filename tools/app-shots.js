const PFX = process.env.PFX || 'realiste5';
// Captures de l'application complète (UI + 3D) : node tools/app-shots.js  (depuis /tmp/pcheck ; serveur :8765)
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/pc-configurateur/screenshots/';
const JOBS = [
  { tpl: 0, color: '#ffffff', name: PFX + '-app-01-gaming-amd-h5flow' },
  { tpl: 1, color: '#00e0ff', name: PFX + '-app-02-vitrine-intel-frame4000d' },
  { tpl: 2, color: '#ffb547', name: PFX + '-app-03-compact-a3' },
  { tpl: 3, color: '#ff2bd6', name: PFX + '-app-04-darkflash-dk351-rose' },
];
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,1000'] });
  const p = await b.newPage(); await p.setViewport({ width: 1600, height: 1000 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html?hq', { waitUntil: 'networkidle0' }); await p.waitForFunction('window.__ready === true');
  await p.click('#btnStart'); await new Promise(r => setTimeout(r, 600));
  for (const j of JOBS) {
    await p.evaluate(j => { __app.loadTemplate(j.tpl); const c = document.getElementById('rgbColor'); c.value = j.color; c.dispatchEvent(new Event('input')); }, j);
    await p.waitForFunction('window.__texPending === 0', { timeout: 60000 }).catch(() => errs.push('tex timeout'));
    await new Promise(r => setTimeout(r, 2500)); await p.screenshot({ path: OUT + j.name + '.png' });
    await p.evaluate(() => { __app.scene.setGlass(false); __app.scene.view('front34'); }); await new Promise(r => setTimeout(r, 2500));
    await p.screenshot({ path: OUT + j.name + '-sans-vitre.png' });
    await p.evaluate(() => { __app.scene.view('mobo'); }); await new Promise(r => setTimeout(r, 2500));
    await p.screenshot({ path: OUT + j.name + '-interieur.png' });
    await p.evaluate(() => { __app.scene.setGlass(true); __app.scene.view('rear'); }); await new Promise(r => setTimeout(r, 2500));
    await p.screenshot({ path: OUT + j.name + '-arriere.png' });
    if (j.tpl === 3) { await p.evaluate(() => { document.querySelector('button[data-mode="arc-en-ciel"]').click(); __app.scene.setGlass(false); __app.scene.view('cooler'); }); await new Promise(r => setTimeout(r, 2500)); await p.screenshot({ path: OUT + j.name + '-ventirad-arc-en-ciel.png' }); await p.evaluate(() => document.querySelector('button[data-mode="statique"]').click()); }
    await p.evaluate(() => { __app.scene.setGlass(true); __app.scene.frameView(); });
  }
  console.log('errors:', JSON.stringify([...new Set(errs)]));
  await b.close();
})();
