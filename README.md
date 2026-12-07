# Atelier PC 3D — prototype de configurateur PC (FR)

Configurateur de PC sur mesure, en français, inspiré des **fonctionnalités** de BuildCores
(présenté par darkFlash : https://www.darkflash.com/article/visualize-pc-build-in-3D-with-buildcores).
Aucun code, modèle 3D, logo ni design de BuildCores/darkFlash n'est repris : interface et modèles 3D originaux.

## Lancer
    ./serve.sh            # puis ouvrir http://localhost:8765
(Les modules JS ne se chargent pas en file:// : il faut un petit serveur HTTP. Three.js r170 est inclus dans vendor/, pas besoin d'Internet sauf pour les photos produits.)

## Parcours
1. Accueil → « Commencer ma config » ou un des 4 modèles de départ.
2. Boîtier obligatoire en premier (les autres étapes sont verrouillées avant).
3. Étapes : processeur, carte mère, carte graphique, mémoire, stockage (jusqu'à 4), alimentation, refroidissement, ventilateurs (jusqu'à 4 lots).
   Recherche, filtres par critère, tri par prix, option « Compatibles uniquement » (les pièces incompatibles sont masquées ou grisées avec la raison).
4. Fiche composant : caractéristiques complètes (fiche LDLC), garantie, offres par revendeur, liens d'achat.
5. Vue 3D : rotation/zoom/déplacement, vitre amovible, rotation auto, capture PNG, clic sur une pièce pour la changer.
   Éclairage RGB : marche/arrêt, statique / respiration / arc-en-ciel / vague, couleur, luminosité, vitesse.
6. Compatibilité en direct (messages en français, bloquant / attention / info) + estimation de consommation.
7. Enregistrer (localStorage), « Mes configs », Partager (lien contenant la config + RGB, liste texte pour forum).

## Règles de compatibilité (js/compat.js)
Socket CPU↔CM, chipset listé, type de mémoire CM et CPU, nombre de barrettes ≤ emplacements, capacité max,
fréquence RAM vs CM (attention) et vs CPU (info EXPO/XMP), format CM vs boîtier, longueur GPU vs boîtier,
hauteur ventirad vs boîtier, socket supporté par le refroidissement, radiateur AIO supporté (dessus/façade),
format ATX/SFX et longueur d'alimentation vs boîtier, puissance (CPU : PPT AMD = 1,35×TDP ; Intel = Maximum Turbo Power ARK ;
+ consommation GPU de la fiche + reste ; recommandé = +30 %), connecteur 16 broches, nombre de M.2/SATA, SSD PCIe 5.0 sur slot 4.0,
CPU « F » sans carte graphique, CPU sans ventirad.

## Catalogue (data/catalog.json, data/sources.csv)
**1223 produits** relevés sur fiche LDLC le 2026-12-04 : 128 boîtiers, 74 processeurs, 195 cartes mères, 190 cartes graphiques, 93 kits mémoire, 165 stockages (93 SSD M.2 NVMe, 1 SSD SATA 2,5", 71 disques durs 3,5"), 137 alimentations, 143 refroidissements, 98 lots de ventilateurs. 81 pièces ont un modèle 3D texturé d’après la photo produit.
- 1223 offres LDLC vérifiées (prix, URL et horodatage par produit).
- 230 offres Materiel.net, seulement si le titre correspond exactement.
- 6 offres « à confirmer » (Amazon.fr, Fnac.com, Samsung France), non revérifiées sur la page du marchand.
- AliExpress non utilisé : pas de garantie européenne claire.
- Les photos produit LDLC (`assets/photos/`, `assets/photos-extra/`) et les captures (`screenshots/`) ne sont **pas** dans le dépôt. Les textures 3D dérivées (`assets/tex/`) y sont : prototype privé, pas de mise en ligne publique ni GitHub Pages.
Le catalogue d’origine (52 pièces) reste décrit plus bas ; la régénération actuelle est `tools/catalog/` (section v5).

## 3D réaliste (v2)
Modèles 100 % procéduraux et originaux, spécifiques à chaque produit du catalogue (`js/3d/`) :
`case.js` (6 boîtiers : façade diamant + bandes ARGB DK351, façade perforée H5 Flow, maille + menton + RS120 Frame 4000D,
double chambre / façade vitrée sans montant / ventilateurs du bas O11 EVO XL, maille blanche A3 avec alim en façade,
lamelles de noyer + pieds laiton North ; vitre trempée avec bord sérigraphié, cache-alim, façade E/S, pieds, caches PCI, grille arrière),
`mobo.js` (couleur PCB, radiateurs VRM rainurés, capot E/S, socket AM5/LGA1700/1851, slots DIMM + loquets, PCIe blindé,
boucliers M.2, chipset, 24 broches, EPS, SATA), `gpu.js` (carénage 2/3 ventilateurs par modèle, backplate + découpe flow-through,
caloducs, ailettes, équerre, connecteurs 8 broches ou 12V-2x6 au bon endroit), `ram.js` (profils Trident Z5 RGB, FURY Beast,
FURY Beast RGB, Flare X5, Vengeance LPX), `cooler.js` (tours d'ailettes instanciées + caloducs en U ; AIO Liquid Freezer III :
pompe + anneau ARGB + mini-ventilateur VRM, radiateur 38 mm, tuyaux, placement dessus ou façade selon le boîtier), `psu.js`
(modulaire vs câbles fixes, grille nid d'abeille, SSD 2,5" et M.2), `kit.js` (ventilateurs : RS120 translucides, SL-Infinity
miroir infini, P12 A-RGB, be quiet!, Thermalright), `looks.js` (apparence par référence LDLC, d'après les photos des fiches).
Rendu : PBR, ACES, environnement RoomEnvironment (reflets), ombres douces PCF, occlusion ambiante GTAO, bloom sélectif
(seules les LED brillent), MSAA x4, anisotropie, fusion des maillages statiques par matériau (≈ 450–650 appels de dessin par image toutes passes confondues — ombre, GTAO, bloom, rendu — soit ≈ 110–170 par passe).
Qualité adaptative : si < 45 i/s le GTAO se coupe, si < 28 i/s le bloom et les ombres douces aussi. `?hq` force la qualité maximale.
Les noms de marque n'apparaissent qu'en texte simple (pas de logos officiels). Captures : `screenshots/realiste-*.png`
(avant/après : `avant-*.png` = ancienne version « blocs »). Régénérer : serveur sur :8765 puis `node tools/captures-3d.js tools/captures-3d.json`
(puppeteer-core + Chrome headless).

### Passe « réalisme 2 »
- Éclairage : environnement studio original (boîtes à lumière, `studioEnv()` dans `js/scene3d.js`) pour des reflets métal crédibles,
  remplissage neutre intérieur, bloom sélectif très léger (LED petites et nettes, l'intérieur reste lisible).
- GPU : carénage propre à chaque modèle (contour, collerettes octogonales Reaper, anneaux A-RGB AORUS, carénage alu brossé Ventus,
  plaques ASUS Dual, accents rouges Pulse, moyeux rouges PowerColor, logo rétro-éclairé Gigabyte/AORUS), pales larges courbées, ailettes alu instanciées.
- Cartes mères : fiche de disposition par référence (capot E/S, dissipateurs M.2 pleine largeur MAG/PRO, chipset, sérigraphie propre au modèle).
- Lian Li A3-mATX : façade à nervures verticales, panneau latéral micro-perforé, bandeau E/S en bas, patins longs.
- Étiquettes RAM corrigées (une étiquette par face, dans la longueur, non tronquée).
- Tuyaux AIO gainés avec raccords ; radiateur en façade : la zone qui empiète sur la carte graphique est surlignée en rouge.
- O11 EVO XL : plateau avec passe-câbles / cache de la chambre arrière.
- Outil de comparaison aux photos : `tools/lab.html` + `node tools/solo-pieces.js out gpu:PB00671029,...` (pièce seule).
Captures : `screenshots/realiste2-*.png`.

### Passe « réalisme 3 » : textures cuites depuis les photos produit (méthode actuelle)
Les primitives procédurales ne suffisaient pas : chaque pièce visible est maintenant habillée avec **les photos de la référence exacte**
(galerie de la fiche LDLC, visuels fabricant fournis au revendeur), redressées et projetées sur un maillage aux cotes de la fiche.
- `tools/photos.py` télécharge la galerie (JSON-LD `image` de chaque fiche LDLC) → `assets/photos/<id>/<n>.jpg` + `manifest.json`.
- `tools/bake.py <config.json>` (OpenCV) : masque du fond blanc, redressement (rectangle « plein », boîte englobante ou quadrilatère
  saisi à la main pour les vues en perspective), alpha, **contour réel** (polygone normalisé pour extruder la silhouette),
  **carte de normales** (passe-haut de la luminance → Sobel) et **carte de rugosité** heuristique → `assets/tex/<id>_<face>{,_n,_r}.webp`
  + `js/photo-index.js`. Configs : `tools/bake-gpu.json`, `bake-mobo.json`, `bake-ram.json`, `bake-case.json`, `bake-misc.json`.
- `js/3d/photo.js` : chargement (avec compteur `window.__texPending`), matériau photo, dalle extrudée sur la silhouette photo (biseau).
- GPU (7 réf.) : carénage = silhouette de la photo face ventilateurs extrudée (biseautée), backplate = photo de dos quand elle existe
  (Reaper, Pulse, Dual, Python III, Ventus) ; tranche : radiateur à ailettes + caloducs nickel mat, logo.
- Cartes mères (6 réf.) : vue de dessus LDLC plaquée sur le PCB ; capots E/S, radiateurs VRM/M.2/chipset, slots DIMM/PCIe, 24 broches
  en relief texturés par projection de la même photo. Socket, DIMM, PCIe x16, 24 broches, EPS et M.2 relevés sur la photo redressée
  → la RAM, le GPU, le CPU/ventirad et les câbles tombent sur les vrais emplacements. MSI MAG X870E : pas de vue de dessus exploitable
  sur LDLC (photo avec la boîte devant) → reste procédurale.
- RAM (5 réf.) : silhouette réelle extrudée, photo sur les deux faces ; barre A-RGB fine pilotable sur le dessus (Trident Z5 / FURY RGB).
- Boîtiers : façade photo (DK351, Frame 4000D, A3, North) ; panneau latéral maille de l'A3 = photo redressée (quasi opaque comme
  le produit). H5 Flow et O11 XL : façade restée procédurale (pas de vue de face exploitable / façade vitrée). Intérieur : entretoises,
  grille du ventilateur arrière, caches PCI ajourés vus de l'intérieur, flanc du cache-alim ajouré, peinture texturée.
- Ventirad Peerless Assassin 120 SE (2 réf.) : face avant = photo (ventilateur, ailettes, caloducs) ; tours, plaques supérieures et
  caloducs nickel satiné restent modélisés. Pompe Liquid Freezer III : face photo. Ventilateurs RS120 / SL-Infinity / P12 (AIO) :
  cadre = photo, rotor modélisé pour garder l'A-RGB pilotable. Alimentation RM850e : flanc photo.
- Éclairage : lumière colorée projetée par les LED fortement réduite (0,16/0,10 × luminosité), remplissage neutre renforcé.
- Comparaisons « 3D | photo » : `screenshots/realiste3-compare-*.png` (`python3 tools/compare-jobs.py`) ; application complète :
  `screenshots/realiste3-app-*.png` (`node tools/app-shots.js` depuis un dossier où puppeteer-core est installé).

### Provenance des images (important avant toute mise en ligne)
Les photos de `assets/photos/` et les textures dérivées de `assets/tex/` sont des **visuels produits LDLC / fabricants mis en cache
localement pour ce prototype non public**. Ils ne sont pas sous licence libre : avant tout déploiement public, obtenir l'accord des
fabricants / du revendeur (kits presse, programmes d'affiliation) ou les remplacer par des photos/rendus propres. Aucun modèle 3D,
rendu ou asset d'un autre configurateur (BuildCores, darkFlash, etc.) n'est utilisé.

### Licences des ressources 3D
- three.js r170 et ses addons (OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, GTAOPass, OutputPass, ShaderPass,
  RoomEnvironment, RoundedBoxGeometry, BufferGeometryUtils, SimplexNoise, shaders associés) : licence MIT, © three.js authors.
- `vendor/three/addons/loaders/GLTFLoader.js` (three.js r170) : licence MIT, © three.js authors.
- Géométries générées par code, sauf les modèles glTF de `assets/models/` listés ci-dessous ; textures procédurales sur canvas
  (`js/3d/textures.js`) + textures cuites depuis les photos produit (voir « Provenance des images » ci-dessus, non libres de droits).
- `assets/models/textorm-t120.glb` (ventirad Textorm T120, PB00765346) : dérivé de « CPU tower cooler, 120 mm fan, 4 heat pipes »
  par Innerscene (https://www.innerscene.com/library, fichier signé « Authored by Innerscene Corp … dedicated under CC0 1.0 Universal »),
  **CC0 1.0** (domaine public, crédit non requis, donné ici par courtoisie). Retravaillé sous Blender 5.3 (module bpy, script
  `tools/blender/textorm_t120.py`, modifications également CC0) : seul le cadre du ventilateur d'origine est conservé ; pales en
  faucille, moyeu, caloducs en U, base rainurée, ailettes, embouts sertis et clips fil remodélisés d'après les photos LDLC de la SKU
  (aucune photo/texture embarquée). Logo du moyeu = texte « TEXTORM » (pas d'image de marque). Hauteur calée sur la fiche (148 mm),
  autres cotes relevées sur photo (≈ ±3 mm) ; profondeur des ailettes (50 mm) non publiée, approximative.
- `assets/models/foxspirit-gt120.glb` (ventirad Fox Spirit GT120, PB00691403) : même source **CC0 1.0** (Innerscene, « CPU tower cooler,
  120 mm fan, 4 heat pipes »), retravaillée sous Blender (`tools/blender/foxspirit_gt120.py`, modifications CC0) : cadre du ventilateur
  d'origine conservé ; capot épais à deux niveaux avec plaque centrale et zones microperforées, ailettes noires ondulées, caloducs noirs,
  base à contact direct + barrette de fixation et vis, rotor 7 pales avec disque alu au moyeu, clips fil, remodélisés d'après les photos
  LDLC de la SKU (aucune photo/texture embarquée). Marque sur le moyeu et le capot = texte « FOX SPIRIT » (pas de logo).
  Hauteur = fiche (150 mm) ; autres cotes relevées sur photo, profondeur des ailettes (≈ 62 mm) approximative.
- `assets/models/arctic-p12.glb` (ventilateur Arctic P12, lot de 5 noir, PB00658862) : **modélisé de zéro** sous Blender
  (`tools/blender/arctic_p12.py`), aucun modèle tiers ; fichier placé sous **CC0 1.0**. D'après les photos LDLC de la SKU : cadre
  120 × 25 mm à flasques avant/arrière et côtés ouverts, nervures obliques près des coins, 5 pales larges en faucille, stator à
  4 bras, autocollant de moyeu noir à anneau blanc. Marque = texte « ARCTIC » (pas de logo). Sans lien avec ARCTIC.
- Pendant le premier téléchargement d'un glTF, la version procédurale du ventirad sert de doublure ; ensuite le modèle est
  construit sans délai (cache).
- Aucun asset BuildCores/darkFlash ni d'un autre configurateur n'est utilisé.

## 3D : exact vs approximatif
Exact (cotes de la fiche) : dimensions extérieures du boîtier, longueur/hauteur/épaisseur GPU, hauteur ventirad, taille radiateur,
longueur de l'alimentation, format de CM (normes ATX 305×244, mATX 244×244, ITX 170×170), nombre de barrettes et d'emplacements,
nombre de caches PCI, type de connecteur GPU.
Relevé sur photo (précision ≈ 2–5 mm) : position du socket, des DIMM, du PCIe x16, du 24 broches, de l'EPS et des M.2 sur les 6 CM texturées.
Approximatif : volumes (épaisseur de carénage, hauteur des radiateurs de CM) non issus de CAO fabricant ; MSI MAG X870E encore procédurale ;
disposition interne (emplacements ventilateurs, position alim A3/O11) ; textures PCB/ailettes génériques ; logos en simple texte.
Les dépassements (GPU trop long, ventirad trop haut, alim trop longue, radiateur sans emplacement) sont surlignés en rouge clignotant.

## v5 : grand catalogue, compatibilité sur chaque pièce, FPS estimés

### Catalogue (pipeline `tools/catalog/`)
1. `python3 tools/catalog/ldlc_list.py` : lit les pages catégories LDLC (processeurs, cartes mères, cartes graphiques, mémoire, SSD, disques durs, alimentations, boîtiers, refroidissement processeur, watercooling, ventilateurs) → `listing.json`.
2. `python3 tools/catalog/select_fetch.py` : écarte tray/bulk/serveur/NAS/SO-DIMM/DDR3/Threadripper…, puis lit **chaque fiche LDLC** (prix affiché, fiche technique, garantie, disponibilité, photo) → `fiches.json` (reprise incrémentale ; `--fresh` pour tout relire).
3. `python3 tools/catalog/mnet.py` : offre Materiel.net ajoutée seulement si le titre normalisé est identique (sinon rien) → `mnet.json`.
4. `python3 tools/catalog/build.py` : fusion avec les 52 pièces d'origine (`catalog-v4-52.json`, modèles 3D photo) → `data/catalog.json`, `js/catalog-data.js` (léger, sans fiches brutes) et `data/specs.json` (fiches brutes, chargées à l'ouverture de « Détails »). Toute fiche sans prix ou sans les cotes nécessaires aux contrôles est écartée et listée dans `tools/catalog/rejected.json` avec la raison.
Aucune valeur n'est complétée à la main. Les prix sont ceux affichés le jour du relevé (date dans chaque offre).

### Compatibilité
Chaque carte de la liste affiche son statut par rapport à la config en cours (✓ compatible, ! à vérifier, ✕ incompatible + raison). Une pièce incompatible a un bouton « Bloqué » ; la sélection est aussi refusée par le code (clic 3D, fiche détail). « Compatibles uniquement » masque exactement les pièces qui produiraient une erreur bloquante. Règles ajoutées : TDP max du refroidissement vs pointe CPU, emplacements 3,5" des boîtiers pour les disques durs, consommation GPU absente.

### FPS estimés (`tools/fps/`, `js/fps.js`, `js/fps-data.js`)
- Mesures : graphiques par jeu publiés par TechPowerUp (tests « Sapphire RX 9060 XT Nitro+ OC », 2025-06-05, et « ASUS RX 9070 XT TUF OC », 2025-05-01 ; plateforme GPU 2025.2 : Ryzen 7 9800X3D, DDR5-6200, qualité maximale, natif, sans RT). `fetch_charts.sh` télécharge les images, `ocr_charts.py` les transcrit (tesseract), vérifiées à l'œil sur plusieurs graphiques.
- Jeux : Cyberpunk 2077, Counter-Strike 2, Elden Ring, Hogwarts Legacy, Baldur's Gate 3, Monster Hunter Wilds — 1080p / 1440p / 4K.
- Processeur : graphique « performance jeu relative 1280x720 » du test du Ryzen 7 9800X3D (49 processeurs) + 9850X3D/9950X3D depuis le test du 9850X3D. Plafond CPU = meilleur FPS publié en 1080p pour le jeu × performance relative. FPS affiché = min(carte, plafond). Cases limitées par le processeur marquées « * » ; alerte « goulot processeur » si ≥ 3 jeux bridés en 1440p.
- Pas de mesure publiée récupérée → « FPS indisponibles » (ex. RTX 5090, RTX 5050, RX 9060 XT 8 Go, Arc B570, GT 710…). Fortnite, Valorant, Warzone, GTA V, Minecraft, LoL : non testés par cette source, donc pas d'estimation.

### Robustesse
`tools/headless-v5.js` : 4 modèles, 40 builds aléatoires, 25 échanges rapides de GPU, partage aller-retour, compatibilité (sélection refusée, filtre), FPS mis à jour, config vide/partielle, écran 390 px. Liste paginée par 40, recherche temporisée.

## v6 : mobile, tri des cartes graphiques, disques durs, Fortnite et GTA V
- **Écrans étroits (≤ 900 px)** : une seule colonne. On y trouve dans l'ordre : le bandeau d'étapes à défilement horizontal, la vue 3D (hauteur fixe), puis RGB et compatibilité. Viennent ensuite la consommation et les FPS, et enfin le catalogue. La fenêtre de détail ne dépasse jamais la largeur de l'écran. Contrôles : `tools/shots-v6.js` vérifie à 390 px et 768 px qu'il n'y a ni débordement horizontal ni chevauchement de blocs.
- **Cartes graphiques** : le tri par défaut, « Recommandées », place d'abord la génération actuelle (RTX 50, RX 9000, Arc B), puis la précédente (RTX 40, RX 7000), puis le reste. Les GT 710/730/1030 restent dans le catalogue, la recherche et le tri par prix. Un tri « Performance mesurée (1440p) » est aussi proposé (indice calculé sur les seules mesures publiées).
- **Disques durs** : `ldlc_list.py hdd` relit la catégorie disques durs internes de LDLC sur toutes ses pages, puis `select_fetch.py` lit chaque fiche. Les disques nus (« bulk ») sont acceptés. Sont écartés : lots, surveillance, SAS, Synology, serveur. L'étape Stockage a un filtre « Type » (HDD 3,5" / SSD M.2 NVMe / SSD SATA) et une étiquette HDD/SSD sur chaque carte.
- **Fortnite et GTA V Enhanced** : graphiques par jeu de la « GPU Benchmarks Hierarchy 2026 » de Tom's Hardware (mise à jour du 18/11/2026, banc Ryzen 7 9800X3D, 17 cartes). Images dans `tools/fps/charts-th/`, transcription avec `tools/fps/ocr_th.py` vers `tools/fps/th_raw.json` ; les valeurs ont été vérifiées à l'œil (une correction OCR notée). Valorant, Warzone, Minecraft et League of Legends restent sans estimation : aucun graphique multi-cartes exploitable trouvé chez TechPowerUp ni dans la hiérarchie Tom's Hardware.

## v7 : vraie 3D (sans photos plaquées), studio photo, nouvelle interface
- **Plus aucune photo plaquée sur les modèles** : toutes les pièces sont rendues en géométrie 3D (modèles procéduraux de `js/3d/` + glTF Blender). Ancien habillage photo consultable avec `?photos` dans l'URL.
- Ventilateurs (ventirad, carte graphique, be quiet!) : rotors 3D à pales vrillées, plus de disques photo. Caloducs GPU coudés sur la tranche sans traverser le carénage.
- Carte mère : peuplement 3D des zones libres du PCB (CMS, circuits, condensateurs solides, en-têtes à broches), instancié.
- Rendu : HDRI de studio réel (Poly Haven « Studio Small 09 », CC0, `assets/env/`), tone mapping Khronos PBR Neutral, fond studio clair ou sombre (bouton « Fond sombre »), ombre de contact, lumières neutres.
- Micro-surface scannée (ambientCG Metal009, Metal051A, Plastic010, CC0, `assets/pbr/`) projetée en triplanaire (`js/3d/detail.js`) : peinture poudrée, alu brossé, plastique.
- Blender : `tools/blender/bake_ao.py` cuit l'occlusion ambiante (Cycles) des glTF + chanfreins/normales pondérées → `assets/models/*_ao.webp`.
- RGB : réglage par zone (boîtier, ventilateurs, mémoire, carte graphique, refroidissement) avec couleur/effet propres ou synchronisés ; effets « Spectre » et « Éclair » ajoutés ; zones conservées dans le lien de partage.
- Interface : nouvelle direction « fiche d'atelier » (`css/atelier.css`, polices IBM Plex sous licence OFL dans `assets/fonts/`), ancienne couche visuelle supprimée.
