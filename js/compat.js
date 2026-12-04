// Règles de compatibilité — basées sur les fiches techniques du catalogue (aucune valeur inventée).
// Chaque règle renvoie {level:'error'|'warn'|'info', cats:[...], msg}
export const INTEL_MAX_TURBO = { // Intel ARK « Maximum Turbo Power » (vérifié le 2026-12-04)
  'Intel Core Ultra 7 265KF': 250, 'Intel Core Ultra 5 245KF': 159, 'Intel Core i5-14600KF': 181,
};
const AMD_PPT_FACTOR = 1.35; // AMD : PPT (puissance socket max) = 1,35 × TDP

export function cpuPeakWatts(cpu) {
  if (!cpu) return 0;
  if (cpu.brand === 'AMD') return Math.round(cpu.tdp * AMD_PPT_FACTOR);
  const k = Object.keys(INTEL_MAX_TURBO).find(n => cpu.name.startsWith(n));
  return k ? INTEL_MAX_TURBO[k] : (cpu.tdp || 0);
}
export const intelTurboUnknown = cpu => cpu && cpu.brand !== 'AMD' && !Object.keys(INTEL_MAX_TURBO).some(n => cpu.name.startsWith(n));

export function powerEstimate(b) {
  const cpu = cpuPeakWatts(b.cpu), gpu = b.gpu ? (b.gpu.power || 0) : 0;
  const nFans = (b.fans || []).reduce((n, f) => n + (f.count || 1), 0) + (b.case ? (b.case.fansFront || 0) + (b.case.fansRear || 0) : 0);
  const rest = (b.mobo ? 40 : 0) + (b.ram ? (b.ram.modules || 2) * 5 : 0) + (b.ssd || []).reduce((n, s) => n + (s.hdd ? 9 : 7), 0) + nFans * 3 + (b.cooler ? (b.cooler.kind === 'aio' ? 15 : 5) : 0);
  const total = cpu + gpu + rest;
  const recommended = Math.ceil((total * 1.3) / 50) * 50; // marge de 30 % (pics transitoires GPU, rendement)
  return { cpu, gpu, rest, total, recommended, cpuNote: intelTurboUnknown(b.cpu) ? 'TDP de base de la fiche ; la pointe turbo Intel peut être plus haute' : '' };
}

const norm = s => (s || '').replace(/ Express/g, '').trim();

export function checkBuild(b) {
  const r = [];
  const E = (cats, msg) => r.push({ level: 'error', cats, msg });
  const W = (cats, msg) => r.push({ level: 'warn', cats, msg });
  const I = (cats, msg) => r.push({ level: 'info', cats, msg });
  const { case: cs, cpu, mobo, gpu, ram, psu, cooler } = b;
  const ssd = b.ssd || [];

  // Processeur ↔ carte mère
  if (cpu && mobo) {
    if (cpu.socket !== mobo.socket) E(['cpu', 'mobo'], `Socket incompatible : le processeur est en ${cpu.socket}, la carte mère en ${mobo.socket}.`);
    else if ((cpu.chipsets || []).length && !cpu.chipsets.map(norm).includes(norm(mobo.chipset)))
      W(['cpu', 'mobo'], `Le chipset ${mobo.chipset} n'est pas listé comme compatible avec ce processeur (mise à jour BIOS possiblement nécessaire).`);
  }
  // Mémoire
  if (ram && mobo) {
    if (ram.ramType !== mobo.ramType) E(['ram', 'mobo'], `Mémoire ${ram.ramType} sur une carte mère ${mobo.ramType} : les barrettes ne rentrent pas physiquement.`);
    if (ram.modules > mobo.ramSlots) E(['ram', 'mobo'], `${ram.modules} barrettes pour ${mobo.ramSlots} emplacements seulement sur la carte mère.`);
    if (mobo.ramMaxCap && ram.capacity > mobo.ramMaxCap) E(['ram', 'mobo'], `Capacité ${ram.capacity} Go supérieure au maximum de la carte mère (${mobo.ramMaxCap} Go).`);
    if (ram.ramType === mobo.ramType && mobo.ramMaxSpeed && ram.speed > mobo.ramMaxSpeed) W(['ram', 'mobo'], `Kit à ${ram.speed} MHz : la carte mère est annoncée jusqu'à ${mobo.ramMaxSpeed} MHz, la mémoire tournera moins vite.`);
  }
  if (ram && cpu) {
    if (!(cpu.ramTypes || []).includes(ram.ramType)) E(['ram', 'cpu'], `Le processeur ne gère pas la ${ram.ramType} (types supportés : ${cpu.ramTypes.join(', ')}).`);
    else {
      const max = cpu.ramMax[ram.ramType];
      if (max && ram.speed > max) I(['ram', 'cpu'], `${ram.speed} MHz dépasse la fréquence officielle du processeur (${ram.ramType}-${max}) : activez le profil EXPO/XMP dans le BIOS (overclocking mémoire, généralement stable mais non garanti).`);
    }
  }
  // Boîtier ↔ carte mère
  if (cs && mobo) {
    const order = ['Mini-ITX', 'mATX', 'ATX', 'E-ATX'];
    const biggest = Math.max(...cs.moboForms.map(f => order.indexOf(f)));
    if (order.indexOf(mobo.form) > biggest) E(['case', 'mobo'], `Carte mère ${mobo.form} trop grande pour ce boîtier (formats acceptés : ${cs.moboForms.join(', ')}).`);
  }
  // Carte graphique
  if (gpu && cs) {
    if (gpu.length && cs.maxGpu && gpu.length > cs.maxGpu) E(['gpu', 'case'], `Carte graphique de ${gpu.length} mm : le boîtier accepte ${cs.maxGpu} mm maximum.`);
    else if (gpu.length && cs.maxGpu && cs.maxGpu - gpu.length < 15) W(['gpu', 'case'], `Il ne reste que ${Math.round(cs.maxGpu - gpu.length)} mm entre la carte graphique et la façade : montage serré, vérifiez les ventilateurs avant.`);
  }
  if (!gpu && cpu && !cpu.igpu) E(['cpu', 'gpu'], `Ce processeur (version F) n'a pas de partie graphique : une carte graphique est obligatoire pour avoir un affichage.`);
  // Refroidissement
  if (cooler && cpu && !(cooler.sockets || []).includes(cpu.socket)) E(['cooler', 'cpu'], `Le refroidissement ne liste pas le socket ${cpu.socket} parmi ses fixations.`);
  if (cooler && cpu && cooler.tdpMax && cpuPeakWatts(cpu) > cooler.tdpMax) W(['cooler', 'cpu'], `Refroidissement annoncé pour ${cooler.tdpMax} W de TDP max, le processeur peut dépasser ${cpuPeakWatts(cpu)} W : risque de bridage thermique sous charge lourde.`);
  if (cooler && cs) {
    if (cooler.kind === 'air') {
      if (cooler.height && cs.maxCooler && cooler.height > cs.maxCooler) E(['cooler', 'case'], `Ventirad de ${cooler.height} mm : le boîtier accepte ${cs.maxCooler} mm maximum, la vitre ne fermera pas.`);
      else if (cooler.height && cs.maxCooler && cs.maxCooler - cooler.height < 5) W(['cooler', 'case'], `Ventirad à ${Math.round(cs.maxCooler - cooler.height)} mm de la vitre : juste, mais ça passe.`);
    } else {
      const top = (cs.radTop || []).includes(cooler.radiator), front = (cs.radFront || []).includes(cooler.radiator);
      if (!top && !front) E(['cooler', 'case'], `Radiateur ${cooler.radiator} mm non supporté par ce boîtier (dessus : ${cs.radTop.join('/') || '—'} mm, façade : ${cs.radFront.join('/') || '—'} mm).`);
      else if (!top && front && gpu) W(['cooler', 'case', 'gpu'], `Le radiateur ${cooler.radiator} mm devra aller en façade : il réduit la longueur disponible pour la carte graphique (épaisseur radiateur + ventilateurs). Vérifiez la cote du constructeur.`);
    }
  }
  if (cpu && !cooler && !cpu.cooler) W(['cooler'], `Aucun refroidissement choisi : ce processeur est vendu sans ventilateur.`);
  // Alimentation
  if (psu && cs) {
    if (psu.form === 'ATX' && !cs.psuForms.includes('ATX')) E(['psu', 'case'], `Alimentation ATX dans un boîtier qui n'accepte que le format SFX.`);
    if (psu.form === 'SFX' && !cs.psuForms.includes('SFX')) W(['psu', 'case'], `Alimentation SFX dans un boîtier ATX : il faut une équerre adaptatrice SFX→ATX (souvent vendue à part).`);
    if (cs.maxPsu && psu.length > cs.maxPsu) E(['psu', 'case'], `Alimentation de ${psu.length} mm de long : le boîtier accepte ${cs.maxPsu} mm maximum.`);
  }
  if (psu) {
    const p = powerEstimate(b);
    if (psu.watts < p.total) E(['psu'], `Alimentation de ${psu.watts} W insuffisante : consommation estimée en pointe ${p.total} W.`);
    else if (psu.watts < p.recommended) W(['psu'], `${psu.watts} W pour une consommation estimée de ${p.total} W : nous recommandons au moins ${p.recommended} W (marge de 30 %).`);
    if (gpu && /16 Broches/.test(gpu.connector) && !psu.pcie16) I(['psu', 'gpu'], `La carte graphique utilise un connecteur 16 broches (12V-2x6) : cette alimentation n'a pas de câble natif, utilisez l'adaptateur fourni avec la carte.`);
  }
  // Stockage
  if (mobo && ssd.length) {
    const m2 = ssd.filter(s => s.iface === 'M.2 NVMe'), sata = ssd.filter(s => s.iface !== 'M.2 NVMe');
    if (m2.length > mobo.m2) E(['ssd', 'mobo'], `${m2.length} SSD M.2 pour ${mobo.m2} emplacement(s) M.2 sur la carte mère.`);
    if (sata.length > mobo.sata) E(['ssd', 'mobo'], `${sata.length} SSD SATA pour ${mobo.sata} port(s) SATA sur la carte mère.`);
    if (m2.some(s => /5\.0 4x/.test(s.ifaceDetail)) && !mobo.m2Detail.some(d => /5\.0/.test(d)))
      I(['ssd', 'mobo'], `SSD PCIe 5.0 sur une carte mère sans M.2 PCIe 5.0 : il fonctionnera en PCIe 4.0 (débit réduit).`);
    if (sata.length && cs && cs.moboForms) I(['ssd'], `Disque SATA : prévoir un câble SATA (généralement fourni avec la carte mère).`);
  }
  const hdd = ssd.filter(s => s.hdd);
  if (cs && hdd.length && cs.bays35 != null && hdd.length > cs.bays35) E(['ssd', 'case'], `${hdd.length} disque(s) dur(s) 3,5" pour ${cs.bays35} emplacement(s) 3,5" dans ce boîtier (fiche technique).`);
  if (gpu && cpu && !gpu.power) I(['gpu'], `Consommation de la carte graphique non indiquée sur la fiche : estimation d'alimentation incomplète.`);
  // Ventilateurs : emplacements
  if (cs && (b.fans || []).length) {
    const added = b.fans.reduce((n, f) => n + (f.count || 1), 0);
    const included = (cs.fansFront || 0) + (cs.fansRear || 0);
    I(['fans'], `${included} ventilateur(s) fourni(s) avec le boîtier + ${added} ajouté(s). Vérifiez les emplacements libres (dessus/arrière/dessous).`);
  }
  return r;
}

export const REQUIRED = ['case', 'cpu', 'mobo', 'ram', 'ssd', 'psu'];
export function missing(b) {
  const m = REQUIRED.filter(k => k === 'ssd' ? !(b.ssd || []).length : !b[k]);
  if (b.cpu && !b.cpu.igpu && !b.gpu) m.push('gpu');
  if (b.cpu && !b.cpu.cooler && !b.cooler) m.push('cooler');
  return m;
}
