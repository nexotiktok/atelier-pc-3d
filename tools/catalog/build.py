"""Étape 4 : fusionne fiches.json (+ offres Materiel.net de mnet.json si présentes) avec le catalogue d'origine (52 pièces modélisées en 3D)
-> data/catalog.json + js/catalog-data.js. Règles :
 - aucune valeur inventée : chaque champ vient de la fiche LDLC (specs brutes conservées dans l'item) ;
 - une fiche sans prix affiché ou sans les cotes nécessaires aux contrôles de compatibilité est ÉCARTÉE (listée dans rejected.json avec la raison)."""
import json, re, os, sys, time
def to_tb(c):  # « 10000 Go » -> « 10 To » (simple conversion d'unité, valeur de la fiche)
    import re as _re
    m = _re.fullmatch(r'(\d+)\s*Go', (c or '').strip())
    return f'{int(m.group(1)) // 1000} To' if m and int(m.group(1)) >= 1000 and int(m.group(1)) % 1000 == 0 else c
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
def L(v): return v if isinstance(v, list) else ([] if v in (None, 'N/A', '') else [v])
def num(v):
    if v is None: return None
    if isinstance(v, list): v = v[0]
    m = re.search(r'\d+(?:[.,]\d+)?', str(v)); return float(m.group().replace(',', '.')) if m else None
def form(f):
    f = f.lower().replace('-', ' ')
    if 'e atx' in f or 'eatx' in f: return 'E-ATX'
    if 'micro' in f or 'matx' in f: return 'mATX'
    if 'itx' in f: return 'Mini-ITX'
    if 'atx' in f: return 'ATX'
    return None
def mhz(x): m = re.search(r'(\d{4,5})\s*MHz', x); return int(m.group(1)) if m else None
def rads(v): return sorted({int(num(x)) for x in L(v) if num(x)})
def sock(x): return x.replace('Intel ', 'LGA').replace('AMD ', '')
old = json.load(open(os.path.join(HERE, 'catalog-v4-52.json')))  # 52 pièces d'origine (modèles 3D photo)
items = {i['id']: i for i in old['items']}
for i in items.values(): i.setdefault('photo3d', True)  # pièces d'origine : modèles 3D retravaillés sur photo
mnet = json.load(open(os.path.join(HERE, 'mnet.json'))) if os.path.exists(os.path.join(HERE, 'mnet.json')) else {}
F = json.load(open(os.path.join(HERE, 'fiches.json'))); rejected = []
def rej(r, why): rejected.append(dict(id=r['ldlc_id'], title=r['title'], cat=r['cat'], why=why))
for r in F:
    pid = r['ldlc_id']
    if pid in items: continue
    s = r['specs']; c = r['cat']
    if not r['price']: rej(r, 'pas de prix affiché'); continue
    if not s: rej(r, 'fiche technique vide'); continue
    it = dict(id=pid, cat='ssd' if c == 'hdd' else ('cooler' if c == 'aio' else c), name=r['title'], brand=s.get('Marque'), model=s.get('Modèle'), image=r.get('image'),
              warranty=(r.get('warranty') or '').split(' Garantie à vie du produit')[0] or None,
              source=dict(url=r['url'], retrieved=r['retrieved'], retailer='LDLC'), availability=r.get('availability'),
              offers=[dict(retailer='LDLC', url=r['url'], price=r['price'], verified=True, note='Prix lu sur la fiche LDLC le ' + r['retrieved'][:10] + (' (rupture de stock)' if r.get('availability') == 'OutOfStock' else ''))],
              specs=s, price=r['price'], photo3d=False)
    m = mnet.get(pid)
    if m: it['offers'].append(dict(retailer='Materiel.net', url=m['url'], price=m['price'], verified=True, note='Prix lu sur Materiel.net le ' + m['retrieved'][:10]))
    t = it
    try:
        if c == 'case':
            mf = sorted({form(x) for x in L(s.get('Format de carte mère')) if form(x)})
            t.update(maxGpu=num(s.get('Longueur max. carte graphique')), maxCooler=num(s.get('Hauteur max. ventilateur CPU')), maxPsu=num(s.get('Longueur max. alimentation')),
                     psuForms=sorted({'SFX' if 'SFX' in x else 'ATX' for x in L(s.get('Format Alimentation'))}), moboForms=mf,
                     radFront=rads(s.get('Emplacement(s) AIO façade')), radTop=rads(s.get('Emplacement(s) AIO dessus')),
                     dims=dict(w=num(s.get('Largeur')), h=num(s.get('Hauteur')), d=num(s.get('Profondeur'))),
                     fansFront=int(num(s.get('Quantité de ventilateur(s) façade fournie')) or 0), fansRear=int(num(s.get('Quantité de ventilateur(s) arrière fournie')) or 0),
                     argb=s.get('LED ARGB') == 'Oui', glass=s.get('Verre trempé') == 'Oui' or 'Verre Trempé' in L(s.get('Matériau')), color=s.get('Couleur du boîtier'), mesh=s.get('Façade Mesh') == 'Oui')
            if not (mf and t['maxGpu'] and t['maxCooler'] and t['psuForms'] and all(t['dims'].values())): rej(r, 'cotes boîtier incomplètes (format CM / GPU max / ventirad max / alim / dimensions)'); continue
        elif c == 'cpu':
            fr = L(s.get('Fréquence(s) Mémoire')); types = sorted({x.split()[0] for x in fr if x.startswith('DDR')})
            t.update(socket=sock(s.get('Support du processeur')), tdp=num(s.get('TDP')), cores=int(num(s.get('Nombre de core')) or 0), threads=int(num(s.get('Nombre de Threads')) or 0),
                     boost=s.get('Fréquence en mode Turbo') or s.get('Fréquence CPU'), igpu=s.get('Contrôleur graphique intégré') == 'Oui', ramTypes=types,
                     ramMax={k: max([mhz(x) for x in fr if x.startswith(k) and mhz(x)] or [0]) or None for k in types}, cooler=s.get('Ventilateur fourni') == 'Oui',
                     chipsets=L(s.get('Compatibilité chipset carte mère')))
            if not (t['socket'] and types and t['tdp']): rej(r, 'socket / mémoire / TDP absents'); continue
        elif c == 'mobo':
            disks = L(s.get('Connecteurs Disques'))
            m2 = sum(int(num(x) or 0) for x in disks if 'M.2' in x) or int(num(s.get('Nombre de slot(s) M.2')) or 0); sata = sum(int(num(x) or 0) for x in disks if 'Serial ATA' in x)
            fr = [mhz(x) for x in L(s.get('Fréquence(s) Mémoire')) if mhz(x)]
            t.update(socket=sock(s.get('Support du processeur') or ''), chipset=s.get('Chipset'), form=form(s.get('Format de carte mère') or ''), ramType=s.get('Type de mémoire'),
                     ramSlots=int(num(s.get('Format de mémoire')) or 0), ramMaxSpeed=max(fr) if fr else None, ramMaxCap=num(s.get('Capacité maximale de RAM')), m2=m2, sata=sata,
                     m2Detail=[x for x in disks if 'M.2' in x])
            if not (t['socket'] and t['form'] and t['ramType'] and t['ramSlots']): rej(r, 'socket / format / type mémoire absents'); continue
        elif c == 'gpu':
            t.update(chip=s.get('Chipset graphique'), vram=s.get('Taille mémoire vidéo'), length=num(s.get('Longueur')), height=num(s.get('Largeur')), thick=num(s.get('Epaisseur')),
                     power=num(s.get('Consommation')), slots=num(s.get('Nombre de slots PCI')), connector=', '.join(L(s.get('Connecteur(s) alimentation'))), rgb=s.get('LED RGB') == 'Oui')
            if not (t['chip'] and t['length'] and t['power']): rej(r, 'puce / longueur / consommation absentes'); continue
        elif c == 'ram':
            sp = re.search(r'DDR\d[- ](\d{4})', r['title']) or re.search(r'(\d{4})\s*MHz', r['title'])
            t.update(ramType=s.get('Type de mémoire'), speed=int(sp.group(1)) if sp else (mhz(str(s.get('Fréquence(s) Mémoire'))) if s.get('Fréquence(s) Mémoire') else None),
                     modules=int(num(s.get('Nombre de barrettes')) or 0), capacity=num(s.get('Capacité')), cl=num(s.get('CAS Latency')), rgb=s.get('LED RGB') == 'Oui',
                     lowProfile='Low Profile' in r['title'], color=s.get('Couleur radiateur'))
            if not (t['ramType'] in ('DDR4', 'DDR5') and t['speed'] and t['modules'] and t['capacity']): rej(r, 'type / fréquence / barrettes absents'); continue
        elif c in ('ssd', 'hdd'):
            itf = L(s.get("Interface avec l'ordinateur"))
            if c == 'hdd': t.update(iface='SATA 3.5" HDD', ifaceDetail=' / '.join(itf), capacity=to_tb(s.get('Capacité')), read=s.get('Vitesse de rotation') or '', heatsink=False, hdd=True)
            else: t.update(iface='M.2 NVMe' if any('M.2' in x for x in itf) or s.get('Format M.2') else 'SATA 2.5"', ifaceDetail=' / '.join(itf), capacity=s.get('Capacité'), read=s.get('Vitesse en lecture') or '', heatsink=s.get('Dissipateur thermique') == 'Oui')
            if not (itf and t['capacity']): rej(r, 'interface / capacité absentes'); continue
        elif c == 'psu':
            t.update(watts=num(s.get('Puissance')), form='SFX' if 'SFX' in str(s.get('Format Alimentation')) else 'ATX', length=num(s.get('Longueur')),
                     modular=s.get('Modularité') or s.get('Modulaire'), cert=', '.join(L(s.get('Norme(s) 80 PLUS / Cybenetics') or s.get('Certification 80 PLUS'))), pcie16='16 Broches' in str(s.get('Connecteur(s) alimentation')))
            if not (t['watts'] and t['length']): rej(r, 'puissance / longueur absentes'); continue
        elif c in ('cooler', 'aio'):
            aio = c == 'aio' or 'Watercooling' in str(s.get('Type de refroidissement'))
            t.update(kind='aio' if aio else 'air', sockets=[sock(x) for x in L(s.get('Support du processeur'))], height=num(s.get('Hauteur (ventilateur inclus)')),
                     radiator=int(num(s.get('Compatibilité radiateur AIO')) or 0) if aio else None, rgb=s.get('Lumineux') == 'Oui', tdpMax=num(s.get('TDP Max. CPU')))
            if not t['sockets'] or (aio and not t['radiator']) or (not aio and not t['height']): rej(r, 'sockets / hauteur / radiateur absents'); continue
        elif c == 'fans':
            n = re.search(r'(?:Pack de|Lot de|x)\s*(\d)|(\d)\s*(?:Pack|x\s)|Triple|Tri', r['title'], re.I); cnt = 3 if n and n.group(0).lower().startswith('tri') else int((n.group(1) or n.group(2))) if n else 1
            t.update(count=cnt, size=num(s.get('Diamètre ventilateur')), rgb=s.get('Lumineux') == 'Oui')
            if not t['size']: rej(r, 'diamètre absent'); continue
    except Exception as e:
        rej(r, 'erreur de lecture : ' + str(e)); continue
    t['model3d'] = 'dims' if t['cat'] in ('case', 'gpu', 'cooler', 'psu') else 'std'
    items[pid] = t
old_specs = {i['id']: i.get('specs', {}) for i in old['items']}
for i in items.values():  # emplacements 3,5" des boîtiers (contrôle des disques durs)
    if i['cat'] != 'case': continue
    sp = i.get('specs') or old_specs.get(i['id'], {})
    a, b2 = sp.get("Nombre d'emplacements 3,5 pouces invisibles"), sp.get('Nombre d\'emplacements 2,5"/3,5"')
    i['bays35'] = int((num(a) or 0) + (num(b2) or 0)) if (a is not None or b2 is not None) else None
out = list(items.values())
meta = dict(generated=time.strftime('%Y-%m-%d'), currency='EUR', note="Prix de référence : fiche LDLC.com lue le jour indiqué (et Materiel.net quand trouvé). Prix susceptibles d'évoluer.")
json.dump(dict(meta=meta, items=out), open(os.path.join(ROOT, 'data', 'catalog.json'), 'w'), ensure_ascii=False, indent=0)
# page légère : fiches techniques brutes déportées dans data/specs.json (chargé à la demande quand on ouvre « Détails »)
lite = [{k: v for k, v in i.items() if k != 'specs'} for i in out]
open(os.path.join(ROOT, 'js', 'catalog-data.js'), 'w').write('window.CATALOG=' + json.dumps(dict(meta=meta, items=lite), ensure_ascii=False, separators=(',', ':')) + ';\n')
json.dump({i['id']: i['specs'] for i in out}, open(os.path.join(ROOT, 'data', 'specs.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(rejected, open(os.path.join(HERE, 'rejected.json'), 'w'), ensure_ascii=False, indent=0)
from collections import Counter
print(len(out), 'items', Counter(i['cat'] for i in out)); print('écartés', len(rejected), Counter(r['why'][:40] for r in rejected))
sys.path.insert(0, HERE); import photo3d; photo3d.run()  # pièces 3D cuites d'après leur propre photo LDLC (lot realiste6)
