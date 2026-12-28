// Converte um save da versão anterior. Não apaga nada: itens, moedas, pets e progresso continuam;
// nível e fração da barra são mantidos e os valores antigos ficam guardados em data.antes.
import { convertXp, oldLevelOf, attrPoints, petPoints, ATTR_CAP, PET_POINT_CAP } from './balance.js';

// devolve os pontos antigos na mesma proporção, dentro do novo total e dos limites
export function spread(old, total, caps){
  const keys = Object.keys(caps), sum = keys.reduce((n, k) => n + Math.max(0, old?.[k] || 0), 0), out = Object.fromEntries(keys.map(k => [k, 0]));
  if (!sum) return out;
  const use = Math.min(total, sum);
  for (const k of keys) out[k] = Math.min(caps[k], Math.floor(use*Math.max(0, old[k] || 0)/sum));
  let left = use - keys.reduce((n, k) => n + out[k], 0);
  for (const k of [...keys].sort((a, b) => (old[b] || 0) - (old[a] || 0))) while (left > 0 && (old[k] || 0) > 0 && out[k] < caps[k]){ out[k]++; left--; }
  return out;
}
export function migrate(src){
  if (!src || src.v === 3) return src;
  const d = JSON.parse(JSON.stringify(src));
  d.antes = { xp:d.xp || 0, petXp:d.petXp ? { ...d.petXp } : null, attr:d.attr ? { ...d.attr } : null, petAttr:d.petAttr ? JSON.parse(JSON.stringify(d.petAttr)) : null };
  const lv = oldLevelOf(d.xp).lv;
  if (d.attr) d.attr = spread(d.attr, attrPoints(lv), ATTR_CAP);
  if (d.petAttr) for (const [kind, p] of Object.entries(d.petAttr)) d.petAttr[kind] = spread(p, petPoints(oldLevelOf((d.petXp || {})[kind] ?? d.xp).lv), { for:PET_POINT_CAP, vit:PET_POINT_CAP });
  d.xp = convertXp(d.xp);
  if (d.petXp) for (const k in d.petXp) d.petXp[k] = convertXp(d.petXp[k]);
  d.v = 3; d.respecs = 0;
  return d;
}
