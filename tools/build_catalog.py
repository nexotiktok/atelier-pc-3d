"""Convertit raw_ldlc.json (fiches LDLC récupérées le jour même) en data/catalog.json + js/catalog-data.js.
Aucune valeur n'est inventée : chaque champ structuré provient de la fiche technique LDLC (specs brutes conservées)."""
import json,re,os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d=json.load(open(os.path.join(ROOT,'tools','raw_ldlc.json')))
def L(v): return v if isinstance(v,list) else ([] if v in (None,'N/A') else [v])
def num(v):
    if v is None: return None
    if isinstance(v,list): v=v[0]
    m=re.search(r'[\d.]+',str(v).replace(',','.')); return float(m.group()) if m else None
def form(f):
    f=f.lower().replace('-',' ')
    if 'e atx' in f: return 'E-ATX'
    if 'micro' in f: return 'mATX'
    if 'itx' in f: return 'Mini-ITX'
    if 'atx' in f: return 'ATX'
    return f
def mhz(x): return int(re.search(r'(\d{4})\s*MHz',x).group(1))
def rads(v): return sorted({int(num(x)) for x in L(v) if num(x)})
# Offres complémentaires trouvées via ProductSearch (Google Shopping, pays FR) le 2026-12-04.
# Prix NON revérifiés sur la page du marchand (Amazon refuse les requêtes automatiques) -> marqués "indicatif".
EXTRA={
 'PB00650664':[dict(retailer='Amazon.fr',url='https://www.amazon.fr/dp/B0DKFMSMYK',price=389.00,verified=False,note='Vendu et expédié par Amazon.fr — prix vu via Google Shopping le 2026-12-04, à confirmer')],
 'PB00622385':[dict(retailer='Amazon.fr',url='https://www.amazon.fr/dp/B0D6NN6TM7',price=149.00,verified=False,note='Vendu et expédié par Amazon.fr — prix vu via Google Shopping le 2026-12-04, à confirmer')],
 'PB00622376':[dict(retailer='Amazon.fr',url='https://www.amazon.fr/dp/B0D6NNRBGP',price=509.00,verified=False,note='Vendu et expédié par Amazon.fr — prix vu via Google Shopping le 2026-12-04, à confirmer')],
 'PB00648133':[dict(retailer='Fnac.com',url='https://www.fnac.com/Processeur-INTEL-Core-Ultra-7/a21888810/w-4',price=269.99,verified=False,note='Prix vu via Google Shopping le 2026-12-04, à confirmer (vérifier vendeur Fnac vs marketplace)')],
 'PB00512964':[dict(retailer='Samsung France (boutique officielle)',url='https://www.samsung.com/fr/memory-storage/nvme-ssd/990-pro-2tb-nvme-pcie-gen-4-mz-v9p2t0bw/',price=614.99,verified=False,note='Prix vu via Google Shopping le 2026-12-04, à confirmer')],
 'PB00663406':[dict(retailer='Amazon.fr',url='https://www.amazon.fr/dp/B0DMTN5WLB',price=118.00,verified=False,note='Vendu et expédié par Amazon.fr — prix vu via Google Shopping le 2026-12-04, à confirmer')],
}
out=[]
for r in d:
    s=r['specs']; c=r['cat']
    it=dict(id=r['ldlc_id'],cat=c,name=r['title'],brand=s.get('Marque'),model=s.get('Modèle'),image=r.get('image'),
            warranty=(r.get('warranty') or '').split(' Garantie à vie du produit')[0] or None,
            source=dict(url=r['url'],retrieved=r['retrieved'],retailer='LDLC'),
            offers=[dict(retailer='LDLC',url=r['url'],price=r['price'],verified=True,note='Prix lu sur la fiche LDLC le '+r['retrieved'][:10])],
            specs=s)
    m=r.get('materiel')
    if m: it['offers'].append(dict(retailer='Materiel.net',url=m['url'],price=m['price'],verified=True,note='Prix lu sur Materiel.net le '+m['retrieved'][:10]))
    it['offers']+=EXTRA.get(r['ldlc_id'],[])
    it['price']=r['price']  # prix de référence = LDLC (vérifié)
    t=it
    if c=='case':
        t.update(maxGpu=num(s.get('Longueur max. carte graphique')),maxCooler=num(s.get('Hauteur max. ventilateur CPU')),
          maxPsu=num(s.get('Longueur max. alimentation')),psuForms=sorted({'SFX' if 'SFX' in x else 'ATX' for x in L(s.get('Format Alimentation'))}),
          moboForms=sorted({form(x) for x in L(s.get('Format de carte mère'))}),
          radFront=rads(s.get('Emplacement(s) AIO façade')),radTop=rads(s.get('Emplacement(s) AIO dessus')),
          dims=dict(w=num(s.get('Largeur')),h=num(s.get('Hauteur')),d=num(s.get('Profondeur'))),
          fansFront=int(num(s.get('Quantité de ventilateur(s) façade fournie')) or 0),fansRear=int(num(s.get('Quantité de ventilateur(s) arrière fournie')) or 0),
          argb=s.get('LED ARGB')=='Oui',glass=s.get('Verre trempé')=='Oui' or 'Verre Trempé' in L(s.get('Matériau')),color=s.get('Couleur du boîtier'),
          mesh=s.get('Façade Mesh')=='Oui')
    elif c=='cpu':
        fr=L(s.get('Fréquence(s) Mémoire'))
        types=sorted({x.split()[0] for x in fr})
        t.update(socket=s.get('Support du processeur').replace('Intel ','LGA').replace('AMD ',''),tdp=num(s.get('TDP')),cores=int(num(s.get('Nombre de core'))),
          threads=int(num(s.get('Nombre de Threads'))),boost=s.get('Fréquence en mode Turbo'),igpu=s.get('Contrôleur graphique intégré')=='Oui',
          ramTypes=types,ramMax={k:max(mhz(x) for x in fr if x.startswith(k)) for k in types},cooler=s.get('Ventilateur fourni')=='Oui',
          chipsets=L(s.get('Compatibilité chipset carte mère')))
    elif c=='mobo':
        disks=L(s.get('Connecteurs Disques'))
        m2=sum(int(num(x)) for x in disks if 'M.2' in x); sata=sum(int(num(x)) for x in disks if 'Serial ATA' in x)
        fr=[mhz(x) for x in L(s.get('Fréquence(s) Mémoire'))]
        t.update(socket=s.get('Support du processeur').replace('Intel ','LGA').replace('AMD ',''),chipset=s.get('Chipset'),form=form(s.get('Format de carte mère')),
          ramType=s.get('Type de mémoire'),ramSlots=int(num(s.get('Format de mémoire'))),ramMaxSpeed=max(fr) if fr else None,ramMaxCap=num(s.get('Capacité maximale de RAM')),
          m2=m2,sata=sata,m2Detail=[x for x in disks if 'M.2' in x])
    elif c=='gpu':
        t.update(chip=s.get('Chipset graphique'),vram=s.get('Taille mémoire vidéo'),length=num(s.get('Longueur')),height=num(s.get('Largeur')),thick=num(s.get('Epaisseur')),
          power=num(s.get('Consommation')),slots=num(s.get('Nombre de slots PCI')),connector=', '.join(L(s.get('Connecteur(s) alimentation'))),rgb=s.get('LED RGB')=='Oui')
    elif c=='ram':
        speed=int(num(re.search(r'DDR\d[- ](\d+)',r['title']).group(1)))
        t.update(ramType=s.get('Type de mémoire'),speed=speed,modules=int(num(s.get('Nombre de barrettes'))),capacity=num(s.get('Capacité')),cl=num(s.get('CAS Latency')),
          rgb=s.get('LED RGB')=='Oui',lowProfile='Low Profile' in r['title'],color=s.get('Couleur radiateur'))
    elif c=='ssd':
        itf=L(s.get("Interface avec l'ordinateur"))
        t.update(iface='M.2 NVMe' if any('M.2' in x for x in itf) else 'SATA 2.5"',ifaceDetail=' / '.join(itf),capacity=s.get('Capacité'),
          read=s.get('Vitesse en lecture'),heatsink=s.get('Dissipateur thermique')=='Oui')
    elif c=='psu':
        t.update(watts=num(s.get('Puissance')),form='SFX' if 'SFX' in str(s.get('Format Alimentation')) else 'ATX',length=num(s.get('Longueur')),
          modular=s.get('Modularité'),cert=', '.join(L(s.get('Norme(s) 80 PLUS / Cybenetics'))),pcie16='16 Broches' in str(s.get('Connecteur(s) alimentation')))
    elif c=='cooler':
        aio='Watercooling' in str(s.get('Type de refroidissement'))
        t.update(kind='aio' if aio else 'air',sockets=[x.replace('Intel ','LGA').replace('AMD ','') for x in L(s.get('Support du processeur'))],
          height=num(s.get('Hauteur (ventilateur inclus)')),radiator=int(num(s.get('Compatibilité radiateur AIO'))) if aio else None,rgb=s.get('Lumineux')=='Oui')
    elif c=='fans':
        n=3 if 'Tri' in r['title'] or 'Triple' in r['title'] else 1
        t.update(count=n,size=num(s.get('Diamètre ventilateur')),rgb=s.get('Lumineux')=='Oui')
    t['model3d']='dims' if c in('case','gpu','cooler','psu') else 'std'  # dims = modèle paramétré par les cotes réelles ; std = gabarit au format standard
    out.append(t)
os.makedirs(os.path.join(ROOT,'data'),exist_ok=True)
meta=dict(generated='2026-12-04',currency='EUR',note="Prix de référence : fiche LDLC.com lue le jour indiqué. Prix susceptibles d'évoluer.")
json.dump(dict(meta=meta,items=out),open(os.path.join(ROOT,'data','catalog.json'),'w'),ensure_ascii=False,indent=1)
open(os.path.join(ROOT,'js','catalog-data.js'),'w').write('window.CATALOG='+json.dumps(dict(meta=meta,items=out),ensure_ascii=False)+';\n')
print(len(out),'items')
from collections import Counter; print(Counter(i['cat'] for i in out))
