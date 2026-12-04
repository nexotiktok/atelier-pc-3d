// Captures v5 : node tools/shots-v5.js (depuis /tmp/pcheck)
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/pc-configurateur/screenshots/'; const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 1000 }); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle0' }); await page.waitForFunction('window.__ready === true');
  const A = (f, ...a) => page.evaluate(f, ...a);
  // grand catalogue : cartes graphiques, filtre « compatibles uniquement » désactivé pour voir les statuts
  await A(() => { window.__app.loadTemplate(0); window.__app.openStep('gpu'); }); await sleep(2500);
  await page.screenshot({ path: OUT + 'v5-02-catalogue-gpu.png' });
  await A(() => { window.__app.openStep('mobo'); document.querySelector('#pkCompat').click(); }); await sleep(800);
  await page.screenshot({ path: OUT + 'v5-03-compat-cartes-meres.png' });
  // fiche d'une pièce incompatible (carte mère LGA1851 sur build AM5)
  await A(() => window.__app.detail(window.CATALOG.items.find(i => i.cat === 'mobo' && i.socket === 'LGA1851').id)); await sleep(1500);
  await page.screenshot({ path: OUT + 'v5-04-compat-fiche-bloquee.png' });
  await A(() => document.querySelector('#mx')?.click()); await A(() => document.querySelector('#pkCompat').click());
  // FPS sur build complète (haut de gamme : modèle 2)
  await A(() => window.__app.loadTemplate(1)); await sleep(3000);
  await page.screenshot({ path: OUT + 'v5-05-haut-de-gamme-fps.png' });
  const el = await page.$('.fps'); if (el) await el.screenshot({ path: OUT + 'v5-06-panneau-fps.png' });
  await A(() => document.querySelector('#fpsMethod').click()); await sleep(600);
  await page.screenshot({ path: OUT + 'v5-07-fps-methode.png' }); await A(() => document.querySelector('#mx').click());
  // milieu de gamme : modèle compact A3 (vitre/panneau ON) + DK351
  await A(() => window.__app.loadTemplate(2)); await sleep(3500);
  await page.screenshot({ path: OUT + 'v5-08-a3-panneau-milieu-de-gamme.png' });
  await A(() => window.__app.loadTemplate(3)); await sleep(3000);
  await page.screenshot({ path: OUT + 'v5-10-dk351-ddr4.png' });
  console.log('errors', JSON.stringify(errors)); await browser.close();
})();
