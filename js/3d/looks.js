// Apparence spécifique à chaque produit du catalogue (d'après les photos officielles des fiches LDLC).
export const LOOKS = {
  // ---- Boîtiers ----
  PB00691107: { kind: 'dk351', body: 0x16171a, glassTint: 0x2a3036, frontFans: 'case-argb', slots: 7 },
  PB00650335: { kind: 'h5flow', body: 0x141518, glassTint: 0x2c3238, frontFans: 'case', slots: 7 },
  PB00669882: { kind: 'frame4000d', body: 0x121315, glassTint: 0x2c3238, frontFans: 'rs120', slots: 7 },
  PB00573061: { kind: 'o11xl', body: 0x121315, glassTint: 0x262b31, frontFans: null, slots: 8 },
  PB00630729: { kind: 'a3', body: 0xd8dbde, glassTint: null, frontFans: null, slots: 4 },
  PB00560861: { ioFront: true }, /* Corsair 2000D : E/S en bas de façade (photo LDLC), pas sur le dessus */
  PB00581486: { solidSide: true }, /* be quiet! Pure Base 500 : fiche LDLC « Fenêtre : Non », côté acier plein (photo LDLC 0) */
  PB00534746: { kind: 'north', body: 0x1a1b1d, glassTint: 0x1d2024, frontFans: 'case', slots: 7 },
  // ---- Cartes mères ----
  PB00659304: { pcb: '#141517', hs: 0x34373b, hs2: 0x1e2023, accent: 0xb8962a, text: 'TUF GAMING', textColor: '#d6d9dc', slot: 0x1c1d20, latch: 0x2a2b2e },
  PB00662186: { pcb: '#121314', hs: 0x222427, hs2: 0x141517, accent: 0x8f9a3c, text: 'MAG', textColor: '#a6b05a', slot: 0x18191b, latch: 0x2c2e30 },
  PB00663113: { pcb: '#131416', hs: 0xcdd2d7, hs2: 0x9ea5ad, accent: 0x5b6169, text: 'GAMING', textColor: '#3a3e44', slot: 0x18191c, latch: 0xc9ced3 },
  PB00659302: { pcb: '#111214', hs: 0x1e1f22, hs2: 0x141517, accent: 0xd03c8c, text: 'ROG STRIX', textColor: '#e2e3e8', slot: 0x18191c, latch: 0x2b2c30 },
  PB00751789: { pcb: '#141517', hs: 0xd5d9dd, hs2: 0xaab1b8, accent: 0x5f6b78, text: 'PRO', textColor: '#30343a', slot: 0x1a1b1e, latch: 0xdadde1 },
  PB00660752: { pcb: '#151618', hs: 0xd0d4d8, hs2: 0xa8afb6, accent: 0x7f8b96, text: 'PRIME', textColor: '#2b2f35', slot: 0x1a1b1e, latch: 0xdadde1 },
  PB00537254: { pcb: '#121315', hs: 0x1f2124, hs2: 0x151618, accent: 0x8a9099, text: 'PRO', textColor: '#9aa0a8', slot: 0x18191b, latch: 0x2a2c30 },
  // ---- Cartes graphiques ----
  PB00677295: { style: 'python', fans: 3, shroud: 0x18191c, accent: 0x3a3d42, accent2: 0x6d737b, backplate: 0x1e2024, text: 'GAINWARD', sub: 'GEFORCE RTX 5060 Ti' },
  PB00689546: { style: 'dual', fans: 2, shroud: 0x202226, accent: 0x6a7078, accent2: 0x9aa1a9, backplate: 0x2a2d31, text: 'DUAL', sub: 'GEFORCE RTX 5070' },
  PB00666540: { style: 'ventus', fans: 3, shroud: 0x17181b, accent: 0x8d949c, accent2: 0xbac0c7, backplate: 0x202226, text: 'VENTUS 3X', sub: 'GEFORCE RTX 5070 Ti' },
  PB00660757: { style: 'gaming', fans: 3, shroud: 0x141518, accent: 0x2c2f34, accent2: 0x5b6169, backplate: 0x1c1e21, text: 'GIGABYTE', sub: 'GEFORCE RTX 5080', rgbStrip: true },
  PB00660815: { style: 'aorus', fans: 3, shroud: 0x111214, accent: 0x2a2c31, accent2: 0x4a4f57, backplate: 0x16171a, text: 'AORUS', sub: 'GEFORCE RTX 5080', rgbStrip: true, fanRings: true },
  PB00671029: { style: 'reaper', fans: 3, shroud: 0x141416, accent: 0xb3121f, accent2: 0x2a2b2e, backplate: 0x19191b, text: 'REAPER', sub: 'RADEON RX 9070 XT' },
  PB00686662: { style: 'pulse', fans: 2, shroud: 0x161618, accent: 0xc0141e, accent2: 0x2c2d30, backplate: 0x1b1b1d, text: 'PULSE', sub: 'RADEON RX 9060 XT' },
  // ---- Mémoire ----
  PB00497126: { style: 'trident', color: 0x1b1c1f, color2: 0x8f969e, text: 'TRIDENT Z5' },
  PB00654376: { style: 'fury', color: 0x141516, color2: 0x2a2b2e, text: 'FURY  BEAST' },
  PB00654408: { style: 'furyrgb', color: 0xe9ebee, color2: 0xcfd3d8, text: 'FURY  BEAST' },
  PB00718536: { style: 'flare', color: 0x17181a, color2: 0x2b2d31, text: 'FLARE X5' },
  PB00436982: { style: 'lpx', color: 0xeef0f2, color2: 0xd6d9dd, text: 'VENGEANCE' },
  // ---- Stockage ----
  PB00512964: { m2: '990pro', glb: 'samsung-990pro.glb.gz' }, PB00653106: { m2: '990evo' }, PB00662805: { m2: 'p310', heatsink: 0x1a1b1d }, PB00686192: { m2: 'p510', heatsink: 0x18191b }, PB00402116: { sata: '870evo' },
  // ---- Alimentations ----
  PB00663406: { color: 0x141516, text: 'RM850e', modular: true }, PB00652455: { color: 0x141414, text: 'PURE POWER 12', modular: false },
  PB00652458: { color: 0x141414, text: 'PURE POWER 12', modular: false }, PB00652459: { color: 0x141414, text: 'PURE POWER 12', modular: false },
  PB00690251: { color: 0x151517, text: 'MAG A750GLS', modular: true }, PB00590124: { color: 0x161618, text: 'FOCUS SPX', modular: true },
  // ---- Refroidissement ----
  PB00581740: { style: 'pa', fins: 0x5d6369, top: 0x16171a, fan: 'pa', rgb: false, towers: 2, pipes: 6 },
  PB00581738: { style: 'pa', fins: 0x1c1d20, top: 0x141517, fan: 'paargb', rgb: true, towers: 2, pipes: 6 },
  PB00672696: { style: 'bq', fins: 0x1a1b1d, top: 0x121314, fan: 'bq', rgb: false, towers: 1, pipes: 4 },
  PB00672815: { style: 'bq', fins: 0xb9c0c7, top: 0x141516, fan: 'bq', rgb: false, towers: 1, pipes: 6 },
  PB00606846: { fins: 0x070708, top: 0x141517, fan: 'black', rgb: false, towers: 1, pipes: 4, pipeCol: 0x1a1a1c, finMetal: 0.0, finRough: 0.85, finEnv: 0.04, baseCol: 0x1a1a1c, photoGlow: 0.02, photoMetal: 0.1, photoTint: 0.55 }, /* Arctic Freezer 36 Black : tour + caloducs noirs (photo LDLC) */
  PB00658862: { glb: 'arctic-p12-improved.glb.gz', frame: 0x161718, frameEnv: 0.4, blade: 0x121314, hubText: 'ARCTIC', hubFg: '#e8e8e8', hubW: 0.016, hubTextY: -0.0062, hubFont: 'bold 80px Arial' }, /* Arctic P12 (pack de 5) : glTF modélisé sous Blender d'après les photos LDLC de la SKU (tools/blender/arctic_p12.py) */
  PB00691403: { glb: 'foxspirit-gt120.glb.gz', frame: 0x18191b, blade: 0x0f1011, hubText: 'FOX SPIRIT', hubFg: '#26272a', hubTextY: 0, topText: 'FOX SPIRIT', towers: 1, pipes: 4, fins: 0x151618, top: 0x1a1b1d, finMetal: 0.0, finRough: 0.85, finEnv: 0.04, pipeCol: 0x1e1f21, baseCol: 0x1a1a1c }, /* Fox Spirit GT120 : glTF dérivé du ventirad CC0 Innerscene, retravaillé sous Blender d'après les photos LDLC de la SKU (tools/blender/foxspirit_gt120.py) */
  PB00765346: { glb: 'textorm-t120.glb.gz', hubText: 'TEXTORM', towers: 1, pipes: 4 }, /* Textorm T120 : glTF dérivé du ventirad CC0 Innerscene, retravaillé sous Blender d'après les photos LDLC de la SKU (tools/blender/textorm_t120.py) */
  PB00606845: { fins: 0xb8bec4, top: 0x8c9298, fan: 'black', rgb: false, towers: 1, pipes: 4, photoGlow: 0.03, photoMetal: 0.1, photoTint: 0.6 }, /* dessus = ailette alu (photo LDLC 0) */ /* Arctic Freezer 36 : tour unique alu, capot noir (photo LDLC) */
  PB00714756: { fins: 0x0b0c0d, top: 0x141517, fan: 'black', rgb: false, towers: 1, pipes: 4, finMetal: 0.1, finRough: 0.75, finEnv: 0.12, baseCol: 0x1a1a1c }, /* Hyper 212 3DHP noir */
  PB00681208: { style: 'lf3', fan: 'arctic', rgb: true }, PB00686433: { style: 'lf3', fan: 'arctic', rgb: true },
  // ---- Ventilateurs ----
  PB00655521: { fan: 'rs120' }, PB00655520: { fan: 'rs120' }, PB00503238: { fan: 'slinf' },
};
export const look = id => LOOKS[id] || {};
