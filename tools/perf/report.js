// node report.js before.json after.json out.png : tableau avant/après rendu en PNG (mêmes mesures, même script measure.js)
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const [A, B, OUT] = process.argv.slice(2); const a = JSON.parse(fs.readFileSync(A)), b = JSON.parse(fs.readFileSync(B));
const ms = v => v == null ? '—' : Math.round(v) + ' ms', kb = v => v == null ? '—' : Math.round(v) + ' Ko';
const loc = w => new Date(w).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
const med = l => l && l.length ? [...l].sort((x, y) => x - y)[l.length >> 1] : null;
const rows = [
  ['Chargement (bureau 1280, réseau local)', null],
  ['Premier affichage (FCP)', ms(a.desktop.fcp), ms(b.desktop.fcp)],
  ['Accueil interactif', ms(a.desktop.readyWall), ms(b.desktop.readyWall)],
  ['DOMContentLoaded', ms(a.desktop.dcl), ms(b.desktop.dcl)],
  ['Octets transférés', kb(a.desktop.kB), kb(b.desktop.kB)],
  ['Temps d\'exécution JS', ms(a.desktop.scriptMs), ms(b.desktop.scriptMs)],
  ['Mobile 390 · 4G 10 Mb/s 40 ms · CPU ×4', null],
  ['Premier affichage (FCP)', ms(a.mobile4g.fcp), ms(b.mobile4g.fcp)],
  ['Accueil interactif', ms(a.mobile4g.readyWall), ms(b.mobile4g.readyWall)],
  ['Interaction', null],
  ['Images 3D rendues sur l\'accueil (2 s)', a.landingFrames, b.landingFrames],
  ['Clic modèle → configurateur + 3D prêts', ms(a.builderReadyMs), ms(b.builderReadyMs)],
  ['Recherche : délai par touche (médiane, anti-rebond 120 ms inclus)', ms(med(a.search.perKeyMs)), ms(med(b.search.perKeyMs))],
  ['Changement d\'étape (max)', ms(Math.max(...Object.values(a.steps))), ms(Math.max(...Object.values(b.steps)))],
  ['25 échanges GPU rapides : médiane / max', `${a.gpuSwapMs.median} / ${a.gpuSwapMs.max} ms`, `${b.gpuSwapMs.median} / ${b.gpuSwapMs.max} ms`],
  ['Mémoire GPU après 105 configs (40 + 25 GPU + 40)', null],
  ['Textures GPU (départ → fin)', `${a.mem0.tex} → ${a.mem105.tex}`, `${b.mem0.tex} → ${b.mem105.tex}`],
  ['Programmes shader', `${a.mem0.programs} → ${a.mem105.programs}`, `${b.mem0.programs} → ${b.mem105.programs}`],
  ['Erreurs JS', (a.desktopErrors.length + a.mobileErrors.length), (b.desktopErrors.length + b.mobileErrors.length)],
];
const html = `<html><body style="margin:0;background:#0c1118;font:14px system-ui,sans-serif;color:#dfe6ee"><div style="padding:22px 26px;width:860px">
<h2 style="margin:0 0 4px;color:#ffb648">Atelier PC — performances avant / après optimisation</h2>
<div style="color:#8a97a6;margin-bottom:14px">Même script (tools/perf/measure.js), Chrome headless + SwiftShader (rendu 3D logiciel : les i/s absolus sont bas, comparer les écarts). Avant : ${loc(a.when)} · après : ${loc(b.when)} (heure de Paris)</div>
<table style="border-collapse:collapse;width:100%">${rows.map(r => r[1] === null ? `<tr><td colspan=3 style="padding:12px 8px 4px;color:#34d399;font-weight:600">${r[0]}</td></tr>` : `<tr style="border-bottom:1px solid #1e2835"><td style="padding:6px 8px">${r[0]}</td><td style="padding:6px 8px;text-align:right;color:#f87171">${r[1]}</td><td style="padding:6px 8px;text-align:right;color:#34d399;font-weight:600">${r[2]}</td></tr>`).join('')}
<tr><td></td><td style="text-align:right;color:#8a97a6;padding-top:6px">avant</td><td style="text-align:right;color:#8a97a6;padding-top:6px">après</td></tr></table></div></body></html>`;
(async () => { const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await br.newPage(); await p.setViewport({ width: 912, height: 400 }); await p.setContent(html); await p.screenshot({ path: OUT, fullPage: true }); await br.close(); })();
