// usage: node batch.js jobs.json   jobs: [{out, ids, views:[..], glass:true, rgb:{}}]
const puppeteer = require('puppeteer-core'); const fs = require('fs');
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2]));
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1400,900'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1400, height: 900 });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await page.goto('http://localhost:8765/tools/lab.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  for (const j of jobs) {
    await page.evaluate(j => { window.build(j.ids); __scene.setGlass(j.glass !== false); __scene.setRGB(j.rgb || { mode: 'statique', color: '#ff2bd6', on: true }); }, j);
    for (const vv of j.views) { const [v, file, gl] = Array.isArray(vv) ? vv : [vv, `${j.out}-${vv}.png`, j.glass !== false]; await page.evaluate((v, gl) => { __scene.setGlass(gl); __scene.view(v); }, v, gl); await new Promise(r => setTimeout(r, 2200)); await page.screenshot({ path: file }); }
    console.log(j.out, JSON.stringify(await page.evaluate(() => __scene.stats())));
  }
  console.log('errors:', [...new Set(errs)].slice(0, 10));
  await browser.close();
})();
