// node tools/balance.test.mjs — testes das fórmulas (js/balance.js) e da migração (js/migrate.js)
import assert from 'node:assert/strict';
import * as B from '../js/balance.js';
import { migrate } from '../js/migrate.js';
let n = 0, fail = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e){ fail++; console.log('FALHOU', name, '→', e.message.split('\n')[0]); } };
export const LEVELS = [1, 10, 50, 99, 100, 101, 150, 200, 500, 1000, 5000];
const fin = v => Number.isFinite(v) && v >= 0;
for (const L of LEVELS){
  t(`xp ida e volta ${L}`, () => { assert.equal(B.levelOf(B.xpFor(L)).lv, L); assert.equal(B.levelOf(B.xpFor(L) + 1).lv, L); if (L > 1) assert.equal(B.levelOf(B.xpFor(L) - 1).lv, L - 1); });
  t(`herói finito ${L}`, () => { for (const c in B.CAT){ const h = B.hero(L); for (const k of ['atk','hp','df','crit','cm','speed']) assert.ok(fin(h[k]), k); assert.ok(B.dps(h, c) > 0); assert.ok(h.crit <= B.CRIT_MAX && h.cm <= B.CDMG_MAX); } });
  t(`monstro finito ${L}`, () => { for (const tier in B.MON){ const m = B.monster(L, tier); assert.ok(m.hp > 0 && m.dmg > 0 && m.df >= 0); } });
  t(`teto de defesa 70% ${L}`, () => { const taken = B.damageTaken(1000, 1e12, L, { melee:true, block:true, potion:true }); assert.ok(taken >= 300 - 1e-6, taken); });
  t(`pet dentro do orçamento ${L}`, () => { const owner = B.dpsRef(L); for (const k in B.PETS){ const p = B.pet(k, L, owner, B.petReady({ coleira:4, peitoral:4, garras:4, amuleto:4 }, { for:50, vit:50 }));
    assert.ok(p.dps/owner >= .179 && p.dps/owner <= .3501, k + ' ' + p.dps/owner);
    const parts = p.autoHit/p.int + p.dotDps + (p.sp ? p.spHit/p.sp.cd : 0); assert.ok(parts <= p.dps*1.0001, k + ' soma das partes ' + parts/p.dps); } });
  t(`pontos de atributo ${L}`, () => { assert.equal(B.attrPoints(L), Math.min(L, 100) - 1); const a = B.autoAttr(L); assert.ok(Object.values(a).reduce((x, y) => x + y, 0) <= B.attrPoints(L)); });
}
t('lv100: bônus uma vez só (não acumula)', () => { const a = B.combine(100, { attr:{} }), b = B.combine(100, { attr:{} }); assert.equal(a.atk, b.atk); assert.ok(a.atk/B.combine(99, { attr:{} }).atk > 1.05); assert.ok(B.combine(101, { attr:{} }).atk/a.atk < 1.05); });
t('crescimento sem degrau para trás', () => { let prev = B.hero(1); for (let L = 2; L <= 600; L++){ const h = B.hero(L, { il:Math.min(L, 100) }); assert.ok(h.atk >= prev.atk*.999 && h.hp >= prev.hp*.999, 'nível ' + L); prev = h; } });
t('pós-100 continua crescendo', () => { for (const [a, b] of [[100,101],[200,201],[1000,1001],[4999,5000]]){ assert.ok(B.hero(b).hp > B.hero(a).hp); assert.ok(B.hero(b).atk > B.hero(a).atk); } });
t('área do pet é dividida', () => assert.equal(B.perTarget(100, 4)*4, 100));
t('forja nunca destrói e tem custo', () => { for (let u = 0; u < B.UP_MAX; u++){ const c = B.forgeCost(100, u); assert.ok(c.coins > 0 && c.junk >= 0); } });
t('penalidade de nível nunca zera XP', () => assert.ok(B.killXp(1000, 1, 'comum') >= 1));
t('número grande abreviado', () => { assert.equal(B.short(999), '999'); assert.match(B.short(2.5e6), /mi/); });

t('PvP: níveis iguais empatam; diferença de nível e de equipamento fica limitada', () => { const a = B.pvpStats(50), b = B.pvpStats(50); assert.equal(a.atk, b.atk);
  const lo = B.pvpStats(100), hi = B.pvpStats(5000); assert.ok(hi.hp/lo.hp < 1.15 && hi.atk/lo.atk < 1.15, (hi.hp/lo.hp) + ' ' + (hi.atk/lo.atk));
  const god = { atk:1e9, hp:1e9, df:1e9, crit:.5, cm:2.5, speed:1 }, g = B.pvpStats(50, god); assert.ok(g.atk/a.atk <= 1.21 && g.hp/a.hp <= 1.21); });

// migração
const old = { name:'Davi', xp:0, coins:777, bag:['espada.ferro.1.0','osso'], bank:['anel.ouro.2.1'], equip:{ weapon:'arco.aco.3.2' }, pets:['lobo'], petBag:['x'], petEquip:{ lobo:{} }, attr:{ for:60, des:20, vit:40, sor:30 }, petAttr:{ lobo:{ for:30, vit:10 } }, petXp:{ lobo:0 }, quests:{ a:1 }, kills:9 };
const xpOld = (lv, frac = 0) => { let x = 0; for (let l = 1; l < lv; l++) x += B.oldCost(l); return x + Math.floor(B.oldCost(Math.min(lv, 99))*frac); };
for (const lv of [1, 2, 10, 50, 99, 100]) t(`migração mantém nível ${lv} e tudo que é do jogador`, () => {
  const s = { ...old, xp:xpOld(lv, lv < 100 ? .5 : 0), petXp:{ lobo:xpOld(lv) } }, raw = JSON.stringify(s), d = migrate(s);
  assert.equal(JSON.stringify(s), raw, 'não pode mudar o original');
  assert.equal(B.levelOf(d.xp).lv, lv); assert.equal(B.levelOf(d.petXp.lobo).lv, lv);
  if (lv < 100) assert.ok(Math.abs(B.levelOf(d.xp).cur/B.levelOf(d.xp).need - .5) < .02);
  for (const k of ['name','coins','bag','bank','equip','pets','petBag','petEquip','quests','kills']) assert.deepEqual(d[k], s[k], k);
  assert.equal(d.antes.xp, s.xp); assert.deepEqual(d.antes.attr, s.attr);
  const sum = Object.values(d.attr).reduce((a, b) => a + b, 0); assert.ok(sum <= B.attrPoints(lv)); for (const k in d.attr) assert.ok(d.attr[k] <= B.ATTR_CAP[k]);
  assert.ok(d.petAttr.lobo.for + d.petAttr.lobo.vit <= B.petPoints(lv));
});
t('migrar duas vezes não muda nada', () => { const d = migrate({ ...old, xp:xpOld(100) }); assert.strictEqual(migrate(d), d); });
t('save mínimo/estragado não quebra', () => { for (const s of [{}, { xp:-5 }, { xp:'abc', attr:{}, petXp:null }]){ const d = migrate(s); assert.ok(B.levelOf(d.xp).lv >= 1); } });
console.log(`${n} testes passaram, ${fail} falharam`); process.exit(fail ? 1 : 0);
