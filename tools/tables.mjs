// node tools/tables.mjs — tabelas geradas pelo próprio módulo do jogo + simulações
import * as B from '../js/balance.js';
import { sim, SC } from './sim.mjs';
const L = [1,10,50,99,100,101,150,200,500,1000,5000], r = B.short, row = a => console.log('| ' + a.join(' | ') + ' |'), head = a => { row(a); row(a.map(() => '---')); };
const pc = v => Math.round(v*100) + '%';
console.log('### Personagem de referência (espada, itens raros do nível)\n');
head(['Nível','Ataque','Golpe médio','DPS','Vida','Defesa','Redução','XP do nível']);
for (const l of L){ const h = B.hero(l); row([l, r(h.atk), r(B.perHit(h,'espada')), r(B.dps(h,'espada')), r(h.hp), r(h.df), pc(B.defReduction(h.df, l)), r(B.need(l))]); }
console.log('\n### Monstros (vida / dano por golpe / defesa)\n');
head(['Nível','Comum','Elite','Chefe']);
for (const l of L) row([l, ...['comum','elite','chefe'].map(t => { const m = B.monster(l, t); return `${r(m.hp)} / ${r(m.dmg)} / ${r(m.df)}`; })]);
console.log('\n### Pets no nível 100 (preparo completo), contra o DPS do dono\n');
head(['Pet','Papel','Parte do DPS','Golpe','Especial','Vida']);
const full = B.petReady({ coleira:4, peitoral:4, garras:4, amuleto:4 }, { for:50, vit:50 });
for (const k in B.PETS){ const p = B.pet(k, 100, B.dpsRef(100), full); row([k, p.papel, pc(p.dps/B.dpsRef(100)), r(p.autoHit), p.sp ? `${r(p.spHit)} / ${p.sp.cd}s` : '—', r(p.hpMax)]); }
console.log('\n### Simulação: taxa de vitória / segundos (200 lutas, nível 50)\n');
const sc = { ...SC, '10 comuns':[['comum',10]] };
head(['Arma', ...Object.keys(sc)]);
for (const c in B.CAT) row([c, ...Object.values(sc).map(g => { const x = sim({ L:50, cat:c, group:g }); return `${pc(x.win)} / ${x.win ? x.t.toFixed(0) : '—'}s`; })]);
console.log('\n### Simulação: chefe e 6 comuns por nível (espada / arco / cajado)\n');
head(['Nível','Chefe','6 comuns']);
for (const l of L) row([l, ...[SC['1 chefe'], SC['6 comuns']].map(g => ['espada','arco','cajado'].map(c => pc(sim({ L:l, cat:c, group:g }, 100).win)).join(' / '))]);
console.log('\n### Simulação: cada pet com espada, nível 50 (tempo em segundos)\n');
head(['Pet', ...Object.keys(sc)]);
for (const k of [null, ...Object.keys(B.PETS)]) row([k || 'sem pet', ...Object.values(sc).map(g => { const x = sim({ L:50, cat:'espada', group:g, petK:k }); return `${pc(x.win)} / ${x.win ? x.t.toFixed(0) : '—'}s`; })]);
