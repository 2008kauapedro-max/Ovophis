// Relíquias: cada uma tem a sua figura pintada (o ícone) e a sua peça em 3D (reliq.js).

const w = (nome, g, style, k, tier, mods) => ({ nome, g, slot:'weapon', style, k, tier, mods });
const a = (nome, g, slot, tier, extra) => Object.assign({ nome, g, slot, tier }, extra);
export const ART = {
  punhal:w('Punhal Carmesim','m','sword',.9,0,{ crit:6 }),
  maca:w('Maça de Guerra','f','heavy',1.15,0,{ cdmg:15 }),
  lancalonga:w('Lança do Vigia','f','heavy',1.1,1,{ range:.5 }),
  montante:w('Montante do Capitão','m','sword',1.2,1,{ atk:1.1, speed:.92 }),
  arcoosso:w('Arco de Osso','m','bow',1,1,{ crit:5 }),
  varinha:w('Varinha da Seiva','f','magic',.95,1,{}),
  martelao:w('Martelo do Colosso','m','heavy',1.25,2,{ speed:.88 }),
  katana:w('Katana Errante','f','sword',1.05,2,{ crit:8, speed:1.08 }),
  machadosduplos:w('Machados Gêmeos','m','heavy',1.15,2,{ atk:1.1 }),
  mangual:w('Mangual de Ferro','m','heavy',1.15,3,{ cdmg:20 }),
  tridente:w('Tridente das Marés','m','heavy',1.12,3,{ range:.4 }),
  besta:w('Besta do Caçador','f','bow',1.08,3,{ crit:7 }),
  cajadocristal:w('Cajado do Cristal Roxo','m','magic',1.15,4,{ cdmg:25 }),
  garra:w('Garra da Fera','f','sword',1.02,4,{ speed:1.2, range:-.2 }),
  chakram:w('Chakram Lunar','m','sword',1,5,{ speed:1.15, crit:6 }),
  ceifadora:w('Ceifadora Rubra','f','heavy',1.2,5,{ cdmg:30, range:.3 }),
  rodela:a('Rodela Estelar','f','shield',1,{ def:5 }),
  torre:a('Escudo do Leão','m','shield',3,{ def:8 }),
  capuz:a('Capuz Arcano','m','head',0,{ def:2, mods:{ crit:4 } }),
  viking:a('Elmo Chifrudo','m','head',1,{ def:4 }),
  cavaleiro:a('Elmo do Cavaleiro','m','head',2,{ def:5 }),
  caveira:a('Coroa de Ossos','f','head',4,{ def:4, mods:{ hp:20, crit:5 } }),
  patrulheiro:a('Colete do Patrulheiro','m','chest',0,{ def:6 }),
  manto:a('Manto do Mago','m','chest',1,{ def:5, mods:{ hp:18, crit:4 } }),
  pele:a('Manto de Peles','m','chest',1,{ def:7 }),
  coruja:a('Armadura de Coruja','f','chest',2,{ def:8, mods:{ spd:4 } }),
  escama:a('Armadura de Escamas','f','chest',3,{ def:10 }),
  espinhos:a('Ombreiras de Espinhos','f','chest',3,{ def:9, mods:{ atk:3 } }),
  dourada:a('Peitoral Dourado','m','chest',5,{ def:11, mods:{ hp:30 } }),
  botas:a('Botas do Viajante','f','boots',0,{ def:3 }),
  grevas:a('Grevas de Aço','f','boots',3,{ def:5 }),
  manoplas:a('Manoplas de Ferro','f','hands',2,{ def:3, mods:{ atk:2 } }),
  anelrubi:a('Anel de Rubi','m','ring',1,{ mods:{ atk:3 } }),
  anelserpente:a('Anel da Serpente','m','ring',2,{ mods:{ crit:6 } }),
  anelosso:a('Anel de Osso','m','ring',0,{ mods:{ hp:16 } }),
  anelesmeralda:a('Anel de Esmeralda','m','ring',4,{ mods:{ spd:5 } }),
  presa:a('Colar da Presa','m','neck',0,{ mods:{ atk:2 } }),
  sol:a('Medalhão do Sol','m','neck',3,{ mods:{ hp:28 } }),
  penas:a('Talismã de Penas','m','neck',1,{ mods:{ spd:5 } }),
  cristal:a('Pingente de Cristal','m','neck',4,{ mods:{ cdmg:25 } }),
};
export const art = base => base?.startsWith('a_') ? ART[base.slice(2)] : null;
export const artIcon = name => `assets/art/${name}.png`;

