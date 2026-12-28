// Equipamento e pontos do pet: cada pet tem o próprio nível, pontos e peças vestidas.
import { data } from './save.js';
import { levelOf } from './snake.js';

export const PET_SLOTS = { coleira:{ nome:'Coleira', ico:'belt' }, peitoral:{ nome:'Peitoral', ico:'torso' }, garras:{ nome:'Garras', ico:'strike' }, amuleto:{ nome:'Amuleto', ico:'crown' } };
const RAR = [['comum','simples',1], ['incomum','de couro reforçado',1.7], ['raro','de ferro',2.6], ['epico','de cristal',3.8], ['lendario','ancestral',5.4]];
const BASE = { coleira:{ hp:24 }, peitoral:{ def:3, hp:10 }, garras:{ dmg:5 }, amuleto:{ crit:3, dmg:2 } };
export const PET_STATS = { dmg:['Dano',''], hp:['Vida',''], def:['Defesa','%'], crit:['Crítico','%'] };

export function petItem(id){
  const [slot, r] = String(id).split('.'), [rarity, adj, k] = RAR[+r] || RAR[0], s = PET_SLOTS[slot] || PET_SLOTS.coleira;
  const it = { id, slot, rarity, rar:+r, ico:s.ico, nome:`${s.nome} ${adj}`, value:Math.round(12*k*k) };
  for (const [stat, v] of Object.entries(BASE[slot] || {})) it[stat] = Math.round(v*k);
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
export const petFree = (kind = data.petKind) => Math.max(0, (petLevel(kind).lv - 1)*2 - points(kind).for - points(kind).vit);
// o que pontos e peças somam
export function petBonus(kind = data.petKind){
  const p = points(kind), out = { dmg:p.for*2, hp:p.vit*10, def:0, crit:0 };
  for (const id of Object.values(worn(kind))){ const it = petItem(id); for (const k in out) out[k] += it[k] || 0; }
  out.def = Math.min(40, out.def); return out;
}
