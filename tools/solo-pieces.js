// node tools/solo-pieces.js out cat:id:view,cat:id:view  → out_0.png, out_1.png…  (lancer depuis /tmp/pcheck pour puppeteer-core)
const puppeteer = require('puppeteer-core');
(async () => { const [out, list, w = '900', h = '600'] = process.argv.slice(2);
 const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
 const p = await b.newPage(); await p.setViewport({ width: +w, height: +h }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
 await p.goto('http://localhost:8765/tools/lab.html', { waitUntil: 'networkidle0' }); await p.waitForFunction('window.__ready === true');
 let i = 0; for (const it of list.split(',')) { const [cat, id, view, mode] = it.split(':'); await p.evaluate((c, d, v, md) => { __scene.setRGB({ mode: md || 'statique', color: '#00c8ff', on: true }); solo(c, d, v || 'a'); }, cat, id, view, mode);
   await p.waitForFunction('window.__texPending === 0', { timeout: 60000 }).catch(() => console.log('tex timeout')); await new Promise(r => setTimeout(r, 1800)); await p.screenshot({ path: `${out}_${i++}.png` }); }
 await b.close(); })();
