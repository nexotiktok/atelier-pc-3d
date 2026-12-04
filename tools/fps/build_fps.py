"""Assemble js/fps-data.js à partir des transcriptions TechPowerUp (tpu_raw.json, tpu_cpu.json).
Aucune valeur n'est extrapolée ici : seules les mesures publiées sont copiées, avec l'URL de chaque graphique."""
import json, os, re
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H))
raw = json.load(open(H + '/tpu_raw.json')); cpu = json.load(open(H + '/tpu_cpu.json'))
REV = {'sapphire-radeon-rx-9060-xt-nitro-oc': ('Sapphire Radeon RX 9060 XT Nitro+ OC Review', 'https://www.techpowerup.com/review/sapphire-radeon-rx-9060-xt-nitro-oc/', '2025-06-05'),
       'asus-radeon-rx-9070-xt-tuf-oc': ('ASUS Radeon RX 9070 XT TUF OC Review', 'https://www.techpowerup.com/review/asus-radeon-rx-9070-xt-tuf-oc/', '2025-05-01')}
GAMES = {'cyberpunk-2077': 'Cyberpunk 2077', 'counter-strike-2': 'Counter-Strike 2', 'elden-ring': 'Elden Ring', 'hogwarts-legacy': 'Hogwarts Legacy',
         'baldurs-gate-3': "Baldur's Gate 3", 'monster-hunter-wilds': 'Monster Hunter Wilds', 'fortnite': 'Fortnite', 'gta-v-enhanced': 'GTA V Enhanced (RT)'}
GAMEINFO = {g: dict(src='TechPowerUp', settings='qualité maximale, sans RT') for g in GAMES}
GAMEINFO['fortnite'] = dict(src="Tom's Hardware", settings='High (Lumen + Nanite High), DX12')
GAMEINFO['gta-v-enhanced'] = dict(src="Tom's Hardware", settings='Maximum RT (DXR)')
gpu = {}  # gpu -> game -> res -> [fps, review]
for g, byres in raw.items():
    for res, byrev in byres.items():
        for rev in ['sapphire-radeon-rx-9060-xt-nitro-oc', 'asus-radeon-rx-9070-xt-tuf-oc']:  # priorité au test le plus récent
            for name, fps in byrev.get(rev, {}).get('rows', []):
                if name.startswith(('Sapphire', 'ASUS')): continue  # modèles custom testés : on garde les cartes de référence
                gpu.setdefault(name, {}).setdefault(g, {}).setdefault(res, [fps, rev])
# Tom's Hardware, GPU Benchmarks Hierarchy 2026 (mise à jour du 18/11/2026, banc Ryzen 7 9800X3D) : Fortnite et GTA V Enhanced.
# Transcrits par tools/fps/ocr_th.py depuis les images (tools/fps/charts-th), vérifiés à l'œil (une correction notée dans th_raw.json).
th = json.load(open(H + '/th_raw.json'))
VRAM = {'RTX 5090': 32, 'RTX 5080': 16, 'RTX 4080 Super': 16, 'RTX 4080': 16, 'RTX 5070 Ti': 16, 'RTX 5070': 12, 'RTX 5060': 8, 'RTX 5050': 8,
        'RX 9070 XT': 16, 'RX 9070': 16, 'RX 9070 GRE': 12, 'Arc B580': 12, 'Arc B570': 10}  # mémoire de la carte de référence (fiche constructeur)
TH = 'th-gpu-hierarchy-2026'
for g, byres in th.items():
    for res, v in byres.items():
        for name, fps in v['rows']:
            m = re.match(r'(.*?) (\d+)GB$', name)
            key = f'{m.group(1)} {m.group(2)} GB' if m else f'{name} {VRAM[name]} GB'
            gpu.setdefault(key, {}).setdefault(g, {})[res] = [fps, TH]
cpus = {n.replace(' / Stock', ''): v for n, v in cpu['rows'] if '/' not in n or n.endswith('/ Stock')}
# Processeurs absents du graphique du 9800X3D : graphique 1280x720 du test du Ryzen 7 9850X3D (RTX 5090), ramené au 9800X3D (98,6 % dans ce graphique). Valeurs lues à l'œil sur l'image.
X = {'Ryzen 7 9850X3D': 100.0, 'Ryzen 9 9950X3D': 92.9}; REF = 98.6
for n, v in X.items(): cpus.setdefault(n, round(v / REF * 100, 1))
cpuExtra = dict(chart='https://www.techpowerup.com/review/amd-ryzen-7-9850x3d/images/relative-performance-games-1280-720.png', cpus=list(X), note='Ramené au Ryzen 7 9800X3D (98,6 % sur ce graphique, RTX 5090)')
out = dict(method="Estimations : FPS moyens publiés par TechPowerUp (6 jeux : scènes personnalisées, qualité maximale, sans upscaling ni ray tracing, plateforme Ryzen 7 9800X3D + DDR5-6200) et par Tom's Hardware (Fortnite et GTA V Enhanced, plateforme Ryzen 7 9800X3D, natif). "
                  "Plafond processeur = meilleur FPS publié en 1080p pour ce jeu × (performance jeu relative du processeur / Ryzen 7 9800X3D), d'après le graphique 1280x720 du test TechPowerUp du 9800X3D. "
                  "FPS estimé = min(FPS de la carte, plafond processeur). Aucune valeur sans mesure publiée.",
           reviews={**{k: dict(title=v[0], url=v[1], date=v[2], pub='TechPowerUp', what='graphiques par jeu 1080p / 1440p / 4K') for k, v in REV.items()},
                    TH: dict(title='GPU Benchmarks Hierarchy 2026', url='https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html', date='2026-11-18', pub="Tom's Hardware",
                             what='graphiques Fortnite et GTA V Enhanced, 1080p / 1440p / 4K, 17 cartes, banc Ryzen 7 9800X3D')}, gameInfo=GAMEINFO, cpuSource=dict(url='https://www.techpowerup.com/review/amd-ryzen-7-9800x3d/', chart=cpu['src'], note=cpu['note']), cpuExtra=cpuExtra,
           games=GAMES, settings="TechPowerUp : qualité maximale (preset le plus élevé), natif, sans RT ; Tom's Hardware : réglages indiqués pour chaque jeu, natif", gpu=gpu, cpu=cpus,
           charts={**{g: {res: {rev: v['src'] for rev, v in byrev.items()} for res, byrev in byres.items()} for g, byres in raw.items()},
                   **{g: {res: {TH: v['src']} for res, v in byres.items()} for g, byres in th.items()}},
           unavailable=['Valorant', 'Call of Duty: Warzone', 'Minecraft', 'League of Legends'])
cap = {}
for g in GAMES: cap[g] = max(v[g]['1080p'][0] for v in gpu.values() if g in v and '1080p' in v[g])
out['cap1080'] = cap
open(os.path.join(ROOT, 'js', 'fps-data.js'), 'w').write('window.FPS_DATA=' + json.dumps(out, ensure_ascii=False) + ';\n')
print(len(gpu), 'GPU', len(cpus), 'CPU', cap)
