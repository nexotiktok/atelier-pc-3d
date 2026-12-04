const puppeteer = require('puppeteer-core');
const OUT = '/workspace/pc-configurateur/screenshots/';
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,1000'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  const step = process.argv[2] || 'all';
  await page.goto('http://localhost:8765/index.html?hq', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.__ready === true', { timeout: 15000 });
  await page.screenshot({ path: OUT + '00-accueil.png' });
  // 1. Démarrer : builder vide
  await page.click('#btnStart'); await new Promise(r => setTimeout(r, 800));
  await page.screenshot({ path: OUT + '01-depart-vide.png' });
  // 2. Choisir boîtier
  await page.evaluate(() => window.__app.select('case', 'PB00691107'));
  await new Promise(r => setTimeout(r, 1500));
  await page.evaluate(() => window.__app.openStep('case'));
  await new Promise(r => setTimeout(r, 800));
  await page.screenshot({ path: OUT + '02-boitier-3d.png' });
  // 3. Build complet via clics réels dans la liste
  const picks = [['cpu', 'PB00650664'], ['mobo', 'PB00659304'], ['gpu', 'PB00671029'], ['ram', 'PB00497126'], ['ssd', 'PB00512964'], ['psu', 'PB00663406'], ['cooler', 'PB00681208'], ['fans', 'PB00655521']];
  for (const [cat, id] of picks) {
    await page.evaluate(c => window.__app.openStep(c), cat);
    await new Promise(r => setTimeout(r, 300));
    const sel = `[data-pick="${id}"]`;
    const ok = await page.$(sel);
    if (!ok) { errors.push('bouton introuvable ' + cat + ' ' + id); continue; }
    await page.click(sel);
    await new Promise(r => setTimeout(r, 400));
  }
  // RGB mode statique couleur magenta
  await page.click('#rgbModes button[data-mode="statique"]');
  await page.click('[data-c="#ff2bd6"]');
  await new Promise(r => setTimeout(r, 1200));
  const status = await page.$eval('#statusPill', e => e.textContent);
  const total = await page.$eval('#total', e => e.textContent);
  const compat = await page.$eval('#compat', e => e.innerText);
  await page.screenshot({ path: OUT + '03-config-complete.png' });
  // vue sans vitre + rotation
  await page.click('#tGlass'); await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: OUT + '03b-config-complete-sans-vitre.png' });
  await page.click('#tGlass');
  // détail composant
  await page.evaluate(() => window.__app.openStep('gpu'));
  await new Promise(r => setTimeout(r, 300));
  await page.click('[data-det="PB00671029"]'); await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: OUT + '05-fiche-composant.png' });
  await page.keyboard.press('Escape');
  // partage : URL
  const hash = await page.evaluate(() => location.hash);
  // 4. Avertissements : GPU trop long + PSU trop long dans Fractal North + ventirad
  await page.evaluate(() => { const a = window.__app; a.select('case', 'PB00534746'); });
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(() => { const a = window.__app; a.state.ids.gpu = 'PB00660815'; a.state.ids.psu = 'PB00652459'; a.state.ids.cooler = 'PB00581738'; a.state.ids.ram = 'PB00436982'; a.openStep('gpu'); });
  await page.evaluate(() => { document.getElementById('pkCompat').click(); });
  await new Promise(r => setTimeout(r, 1500));
  const compat2 = await page.$eval('#compat', e => e.innerText);
  const status2 = await page.$eval('#statusPill', e => e.textContent);
  await page.screenshot({ path: OUT + '04-avertissement-compatibilite.png' });
  // 5. rechargement depuis lien partagé dans un nouvel onglet
  const p2 = await browser.newPage(); await p2.setViewport({ width: 1600, height: 1000 });
  p2.on('pageerror', e => errors.push('p2 pageerror: ' + e.message));
  await p2.goto('http://localhost:8765/index.html?hq' + hash, { waitUntil: 'networkidle0' });
  await p2.waitForFunction('window.__ready === true');
  await new Promise(r => setTimeout(r, 1200));
  const status3 = await p2.$eval('#statusPill', e => e.textContent);
  const total3 = await p2.$eval('#total', e => e.textContent);
  await p2.screenshot({ path: OUT + '06-lien-partage-recharge.png' });
  // templates
  await p2.evaluate(() => { location.hash = ''; });
  const tplRes = await p2.evaluate(() => [0, 1, 2, 3].map(i => { window.__app.loadTemplate(i); const b = window.__app.resolve(); return window.__app.checkBuild(b).map(r => r.level + ': ' + r.msg); }));
  await p2.evaluate(() => window.__app.loadTemplate(2)); await new Promise(r => setTimeout(r, 1200));
  await p2.screenshot({ path: OUT + '07-modele-compact-matx.png' });
  await p2.evaluate(() => window.__app.loadTemplate(3)); await new Promise(r => setTimeout(r, 1200));
  await p2.screenshot({ path: OUT + '08-modele-darkflash.png' });
  console.log(JSON.stringify({ status, total, compat, hashLen: hash.length, status2, compat2, status3, total3, tplRes, errors }, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
