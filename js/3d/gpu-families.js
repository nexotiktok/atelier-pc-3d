// Gammes de cartes graphiques : chaque fabricant décline le même carénage sur toute une gamme (Dual, Prime, TUF, Windforce, Ventus…).
// Le style est donc relevé une fois par gamme sur les photos LDLC, puis appliqué d'après le nom de la carte.
// Renvoie { style, fans, white, text } (fans = nombre de ventilateurs vus sur la photo ; 0 = waterblock, 'passive' = sans ventilateur).
const RULES = [
  // [motif sur le nom, style, ventilateurs (nombre ou fonction de la longueur en mm), texte de tranche]
  [/GT ?(710|730)|GT 1030 2GHD4/i, 'passive', 0, ''],
  [/GT ?1030/i, 'lowfan', 1, ''],
  [/WATERFORCE|Astral LC/i, 'water', 0, 'AORUS'],
  [/Low Profile|LP BRK/i, 'lowfan', l => l > 178 ? 3 : 2, ''],
  [/ROG Astral/i, 'astral', 3, 'ROG ASTRAL'],
  [/TUF/i, 'tuf', 3, 'TUF GAMING'],
  [/ProArt/i, 'proart', 2, 'ProArt'],
  [/PRIME/i, 'prime', 3, 'PRIME'],
  [/ASUS.*Dual|ASUS.*DUAL|DUAL O8G|Dual Radeon/i, 'dual', 2, 'DUAL'],
  [/AORUS.*INFINITY/i, 'infinity', 2, 'AORUS'],
  [/AORUS.*(ELITE|ARI)/i, 'aorus', 3, 'AORUS'],
  [/AORUS/i, 'aorus', 3, 'AORUS'],
  [/AERO/i, 'aero', l => l > 230 ? 3 : 2, 'AERO'],
  [/VISION/i, 'aero', 3, 'VISION'],
  [/EAGLE/i, 'eagle', l => l > 230 ? 3 : 2, 'EAGLE'],
  [/WINDFORCE|Gigabyte.*D6/i, 'windforce', l => l < 160 ? 1 : l > 230 ? 3 : 2, 'WINDFORCE'],
  [/Gigabyte.*GAMING/i, 'gaming', l => l > 230 ? 3 : 2, 'GIGABYTE'],
  [/SUPRIM/i, 'suprim', 3, 'SUPRIM'],
  [/EXPERT/i, 'expert', 2, 'EXPERT'],
  [/COD|Mandalorian/i, 'trio', 3, 'GAMING TRIO'],
  [/GAMING TRIO/i, 'trio', 3, 'GAMING TRIO'],
  [/MSI.*GAMING/i, 'msigaming', 2, 'GAMING'],
  [/VENTUS 3X.*BLACK/i, 'ventusblack', 3, 'VENTUS 3X'],
  [/VENTUS 2X/i, 'ventus', 2, 'VENTUS 2X'],
  [/VENTUS/i, 'ventus', 3, 'VENTUS 3X'],
  [/MECH/i, 'mech', 2, 'MECH'],
  [/Pegasus/i, 'ghost', 1, 'GAINWARD'],
  [/Ghost/i, 'ghost', 2, 'GAINWARD'],
  [/Python II\b|Python II OC/i, 'python', 2, 'GAINWARD'],
  [/Python/i, 'python', 3, 'GAINWARD'],
  [/Phoenix/i, 'phoenix', 3, 'PHOENIX'],
  [/Phantom/i, 'phantom', 3, 'PHANTOM'],
  [/Reaper/i, 'reaper', l => l > 250 ? 3 : 2, 'REAPER'],
  [/NITRO/i, 'nitro', 3, 'NITRO+'],
  [/PURE/i, 'pure', 2, 'PURE'],
  [/PULSE/i, 'pulse', l => l > 250 ? 3 : 2, 'PULSE'],
  [/Steel Legend/i, 'steellegend', 3, 'STEEL LEGEND'],
  [/Taichi/i, 'taichi', 3, 'TAICHI'],
  [/Challenger/i, 'challenger', l => l > 260 ? 3 : 2, 'CHALLENGER'],
];
// Éditions blanches : coloris de la gamme inversé (carénage, pales, backplate)
const WHITE = /White|Blanc|\bICE\b|AERO|VISION|ARI|Steel Legend|PURE|WOOD/i;

export function gpuFamily(item) {
  const name = item.name || '';
  for (const [re, style, fans, text] of RULES) if (re.test(name)) {
    const n = typeof fans === 'function' ? fans(item.length) : fans;
    return { style, fans: n, white: WHITE.test(name) && style !== 'passive', wood: /WOOD/i.test(name), text, sub: (name.match(/(RTX|RX|Arc)\s?[A-Z]?\d{3,4}( ?(Ti|XT|GRE))?/i) || [''])[0].toUpperCase() };
  }
  return { style: 'generic', fans: item.length > 270 ? 3 : 2, white: WHITE.test(name) };
}
