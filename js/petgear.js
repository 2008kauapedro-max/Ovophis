// Equipamento e pontos do pet: cada pet tem o próprio nível, pontos e peças vestidas.
import { data } from './save.js';
import { levelOf, petReady, petPoints, PET_GEAR, PET_POINT_CAP, PET_POINT_FX } from './balance.js';

export const PET_SLOTS = { coleira:{ nome:'Coleira', ico:'belt' }, peitoral:{ nome:'Peitoral', ico:'torso' }, garras:{ nome:'Garras', ico:'strike' }, amuleto:{ nome:'Amuleto', ico:'crown' } };
const RAR = [['comum','simples',1], ['incomum','de couro reforçado',1.7], ['raro','de ferro',2.6], ['epico','de cristal',3.8], ['lendario','ancestral',5.4]];
export const PET_STATS = { dmg:['Dano do pet','%'], hp:['Vida do pet','%'] };

export function petItem(id){
  const [slot, r] = String(id).split('.'), [rarity, adj, k] = RAR[+r] || RAR[0], s = PET_SLOTS[slot] || PET_SLOTS.coleira;
  const it = { id, slot, rarity, rar:+r, ico:s.ico, nome:`${s.nome} ${adj}`, value:Math.round(12*k*k) };
  const g = PET_GEAR[it.slot] || PET_GEAR.coleira, part = (it.rar + 1)/5*100;
  if (g.qd) it.dmg = Math.round(g.qd*part*10)/10; if (g.qh) it.hp = Math.round(g.qh*part*10)/10;
  return it;
}
// sorteia uma peça; monstro forte e chefe dão peça melhor
export function petLoot(lv, boss){
  const roll = Math.random() + Math.min(.25, lv/160) + (boss ? .35 : 0);
  const r = roll > 1.38 ? 4 : roll > 1.18 ? 3 : roll > .92 ? 2 : roll > .6 ? 1 : 0, slots = Object.keys(PET_SLOTS);
  return `${slots[Math.random()*slots.length|0]}.${r}`;
}

export const petLevel = (kind = data.petKind) => levelOf(data.petXp[kind] || 0);
export const worn = (kind = data.petKind) => ((data.petEquip ||= {})[kind] ||= {});
export const points = (kind = data.petKind) => ((data.petAttr ||= {})[kind] ||= { for:0, vit:0 });
export const petFree = (kind = data.petKind) => Math.max(0, petPoints(petLevel(kind).lv) - points(kind).for - points(kind).vit);
export const pointCap = PET_POINT_CAP, pointFx = PET_POINT_FX*100;
// quanto o preparo do pet está completo (dano 85% a 100%, vida 77% a 100%)
export function petPrep(kind = data.petKind){
  const gear = {}; for (const id of Object.values(worn(kind))){ const it = petItem(id); gear[it.slot] = it.rar; }
  return petReady(gear, points(kind));
}
