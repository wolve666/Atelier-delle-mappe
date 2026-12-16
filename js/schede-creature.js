// Schede essenziali delle creature: taglia di partenza (in caselle), tipo e grado di sfida.
// Prima infornata (16/12): il bestiario di "Vecna - L'alba della Rovina" (appendice A).
// La taglia vale finché non se ne salva un'altra con "Salva taglia". Gargantuesca D&D = 4×4 (Mastodontica).
const M = 1, G = 2, E = 3, GA = 4;
const V = 'Vecna - L’alba della Rovina';
const riga = (taglia, tipo, gs, nome) => ({ taglia, tipo, gs, fonte: V, ...(nome ? { nome } : {}) });
export const SCHEDE = {
  // Medie
  'vecna-arcilich': riga(M, 'Non morto (mago)', '26', 'Vecna l’Arcilich'),
  'kas-il-traditore': riga(M, 'Non morto (vampiro)', '23', 'Kas il Traditore'),
  'strahd-casa-della-morte': riga(M, 'Non morto (vampiro, mago)', '15', 'Strahd, signore della Casa della Morte'),
  'tasha-la-strega': riga(M, 'Umanoide (umano, mago)', '19', 'Tasha la Strega'),
  'alustriel-mano-d-argento': riga(M, 'Umanoide (umano, mago)', '21', 'Alustriel Mano d’Argento'),
  windfall: riga(M, 'Umanoide (tiefling, bardo)', '23', 'Windfall'),
  'falso-lich': riga(M, 'Non morto', '21'),
  'abishai-blu': riga(M, 'Immondo (diavolo)', '17'),
  'abishai-verde': riga(M, 'Immondo (diavolo)', '15'),
  'abishai-rosso': riga(M, 'Immondo (diavolo)', '19'),
  'portatore-della-rosa-nera': riga(M, 'Non morto', '6'),
  'tenente-delle-lame': riga(M, 'Costrutto (forgiato)', '9', 'Tenente delle Lame'),
  'esploratore-delle-lame': riga(M, 'Costrutto (forgiato)', '7', 'Esploratore delle Lame'),
  glaive: riga(M, 'Costrutto (forgiato)', '11', 'Glaive'),
  'guerriero-forgiato': riga(M, 'Costrutto (forgiato)', '1'),
  'lupo-della-morte': riga(M, 'Non morto', '15'),
  'driade-del-legno-morto': riga(M, 'Folletto', '13'),
  'ombra-dello-specchio': riga(M, 'Non morto', '10'),
  'guardiano-del-chiaro-di-luna': riga(M, 'Costrutto', '6'),
  'sacerdote-di-osybus': riga(M, 'Umanoide', '6', 'Sacerdote di Osybus'),
  'inquisitore-del-tomo': riga(M, 'Umanoide', '8', 'Inquisitore del Tomo'),
  'dolente-solitario': riga(M, 'Mostruosità', '9'),
  'dolente-perduto': riga(M, 'Mostruosità', '7'),
  'demone-ragno-kakkuu': riga(M, 'Immondo (demone)', '5', 'Demone ragno kakkuu'),
  'mago-negromante': riga(M, 'Umanoide (mago)', '9'),
  // Grandi
  'orso-ardente': riga(G, 'Mostruosità', '12'),
  'collezionista-di-cadaveri': riga(G, 'Costrutto', '14'),
  degloth: riga(G, 'Immondo (demone)', '11', 'Degloth'),
  'eye-monger': riga(G, 'Aberrazione', '10', 'Eye monger'),
  'juggernaut-di-granito': riga(G, 'Costrutto', '12'),
  'impalatore-implacabile': riga(G, 'Immondo', '15'),
  'pescatore-stellare': riga(G, 'Mostruosità', '8'),
  'lampadario-turbinante': riga(G, 'Costrutto', '7'),
  vlazok: riga(G, 'Immondo (demone)', '11', 'Vlazok'),
  'demone-ragno-phisarazu': riga(G, 'Immondo (demone)', '13', 'Demone ragno phisarazu'),
  'demone-ragno-quavilithku': riga(G, 'Immondo (demone)', '17', 'Demone ragno quavilithku'),
  'demone-ragno-raklupis': riga(G, 'Immondo (demone)', '19', 'Demone ragno raklupis'),
  // Enormi
  'roc-d-ossa': riga(E, 'Non morto', '8', 'Roc d’ossa'),
  borthak: riga(E, 'Mostruosità', '15', 'Borthak'),
  camlash: riga(E, 'Immondo (demone)', '22', 'Camlash'),
  hazvongel: riga(E, 'Immondo (demone)', '14', 'Hazvongel'),
  hertilod: riga(E, 'Mostruosità', '17', 'Hertilod'),
  'scavver-notturno': riga(E, 'Mostruosità', '5'),
  'drago-ragno': riga(E, 'Mostruosità', '11'),
  'miska-il-lupo-ragno': riga(E, 'Immondo (demone)', '24', 'Miska il Lupo Ragno'),
  'drago-lunare': riga(E, 'Drago', '', 'Drago lunare'),
  // Gargantuesche D&D (4×4)
  'corazzata-astrale': riga(GA, 'Mostruosità (titano)', '21'),
  'ragno-cittadella': riga(GA, 'Mostruosità', '18'),
  'orrore-cosmico': riga(GA, 'Aberrazione', '18'),
};
// Le copie "-2", "-3" hanno la scheda dell'originale.
export const schedaDi = k => k ? SCHEDE[k] || SCHEDE[String(k).replace(/-\d+$/, '')] || null : null;
export const testoScheda = s => s ? [s.tipo, s.gs ? `GS ${s.gs}` : '', s.fonte].filter(Boolean).join(' · ') : '';
