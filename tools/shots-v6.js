// Captures v6 + contrôles de mise en page étroite : node shots-v6.js (depuis /tmp/pcheck, serveur http://localhost:8765)
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/pc-configurateur/screenshots/'; const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = []; const report = {};
  async function open(w, h, mobile) {
    const page = await browser.newPage(); await page.setViewport({ width: w, height: h, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: 1 });
    page.on('pageerror', e => errors.push(w + ': ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(w + ': ' + m.text()); });
    await page.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle0' }); await page.waitForFunction('window.__ready === true');
    return page;
  }
  const layout = page => page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), left: Math.round(b.left), right: Math.round(b.right) }; };
    const blocks = ['.steplist', '.viewport', '.rgbbar', '.compat', '.picker', '.summary', '.foot'].map(s => [s, r(s)]).filter(x => x[1]);
    const overlaps = [];
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
      const [a, A] = blocks[i], [b, B] = blocks[j];
      if (A.top < B.bottom - 1 && B.top < A.bottom - 1 && A.left < B.right - 1 && B.left < A.right - 1) overlaps.push(a + ' × ' + b);
    }
    const steps = [...document.querySelectorAll('.step')].map(e => e.getBoundingClientRect());
    const stepOverlap = steps.some((a, i) => steps.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
    const canvas = document.querySelector('#viewport canvas'), vp = document.querySelector('#viewport');
    return { overflowX: document.documentElement.scrollWidth - innerWidth, overlaps, stepOverlap, canvasFits: !!canvas && Math.abs(canvas.getBoundingClientRect().height - vp.getBoundingClientRect().height) < 2,
             vpH: Math.round(vp.getBoundingClientRect().height), blocks: Object.fromEntries(blocks) };
  });
  // ---- mobile 390 ----
  let p = await open(390, 844, true);
  await p.evaluate(() => { window.__app.loadTemplate(2); window.__app.openStep('gpu'); }); await sleep(3500);
  await p.screenshot({ path: OUT + 'v6-01-mobile-390-haut.png' });
  report.m390 = await layout(p);
  await p.evaluate(() => document.querySelector('.picker').scrollIntoView()); await sleep(400);
  await p.screenshot({ path: OUT + 'v6-02-mobile-390-catalogue.png' });
  await p.evaluate(() => document.querySelector('.summary').scrollIntoView()); await sleep(400);
  await p.screenshot({ path: OUT + 'v6-03-mobile-390-fps-compat.png' });
  await p.evaluate(() => document.querySelector('.compat').scrollIntoView()); await sleep(300);
  await p.screenshot({ path: OUT + 'v6-04-mobile-390-compat.png' });
  // détail d'une pièce en mobile
  await p.evaluate(() => window.__app.detail(window.CATALOG.items.find(i => i.cat === "gpu").id)); await sleep(3500);
  await p.screenshot({ path: OUT + 'v6-05-mobile-390-fiche.png' }); await p.evaluate(() => document.querySelector('#mx')?.click());
  // changements rapides en mobile
  await p.evaluate(async () => { for (let k = 0; k < 4; k++) { window.__app.loadTemplate(k); await new Promise(r => setTimeout(r, 300)); } window.__app.openStep('ssd'); });
  await sleep(1500); report.m390after = await layout(p);
  await p.close();
  // ---- tablette 768 ----
  p = await open(768, 1024, true);
  await p.evaluate(() => { window.__app.loadTemplate(0); window.__app.openStep('cpu'); }); await sleep(3500);
  await p.screenshot({ path: OUT + 'v6-06-tablette-768.png' });
  report.t768 = await layout(p);
  await p.evaluate(() => document.querySelector('.picker').scrollIntoView()); await sleep(400);
  await p.screenshot({ path: OUT + 'v6-07-tablette-768-catalogue.png' });
  await p.close();
  // ---- bureau ----
  p = await open(1600, 1000);
  await p.evaluate(() => { window.__app.loadTemplate(0); window.__app.openStep('gpu'); }); await sleep(3000);
  await p.screenshot({ path: OUT + 'v6-08-gpu-tri-recommande.png' });
  report.gpuDefault = await p.evaluate(() => ({ sort: document.querySelector('#pkSort').value, first: [...document.querySelectorAll('.card .nm')].slice(0, 8).map(e => e.textContent) }));
  await p.evaluate(() => { const s = document.querySelector('#pkSort'); s.value = 'price'; s.dispatchEvent(new Event('change')); }); await sleep(800);
  report.gpuPrice = await p.evaluate(() => [...document.querySelectorAll('.card .nm')].slice(0, 4).map(e => e.textContent));
  await p.evaluate(() => { const s = document.querySelector('#pkSearch'); s.value = 'GT 710'; s.dispatchEvent(new Event('input')); }); await sleep(800);
  report.gpuSearchGT710 = await p.evaluate(() => [...document.querySelectorAll('.card .nm')].map(e => e.textContent));
  await p.evaluate(() => { const s = document.querySelector('#pkSearch'); s.value = ''; s.dispatchEvent(new Event('input')); }); await sleep(600);
  await p.evaluate(() => { const o = document.querySelector('#pkSort'); o.value = 'perf'; o.dispatchEvent(new Event('change')); }); await sleep(900);
  report.gpuPerf = await p.evaluate(() => [...document.querySelectorAll('.card .nm')].slice(0, 5).map(e => e.textContent));
  // stockage : filtre HDD
  await p.evaluate(() => window.__app.openStep('ssd')); await sleep(1200);
  report.storageTypes = await p.evaluate(() => [...document.querySelector('select[data-facet="Type"]').options].map(o => o.textContent));
  await p.evaluate(() => { const s = document.querySelector('select[data-facet="Type"]'); s.value = 'Disque dur HDD 3,5"'; s.dispatchEvent(new Event('change')); }); await sleep(1200);
  report.hddShown = await p.evaluate(() => document.querySelector('.pk-foot').textContent);
  await p.screenshot({ path: OUT + 'v6-09-stockage-hdd.png' });
  // FPS avec Fortnite / GTA V
  const el = await p.$('.fps'); if (el) await el.screenshot({ path: OUT + 'v6-10-fps-fortnite-gta.png' });
  report.fpsRows = await p.evaluate(() => [...document.querySelectorAll('.fps-t tr')].map(t => t.textContent.trim().replace(/\s+/g, ' ')));
  await p.evaluate(() => document.querySelector('#fpsMethod').click()); await sleep(600);
  await p.screenshot({ path: OUT + 'v6-11-fps-sources.png' }); await p.evaluate(() => document.querySelector('#mx').click());
  console.log(JSON.stringify(report, null, 1)); console.log('errors', JSON.stringify(errors)); await browser.close();
})();
