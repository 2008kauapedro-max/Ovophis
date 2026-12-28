// FONTE ÚNICA DO BALANCEAMENTO. Todo número de força, vida, defesa, XP, pet, item e PvP sai daqui.
// Só matemática: não importa nada do jogo, então pode ser testado fora do navegador (tools/balance.test.mjs).
export const VERSION = 3;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = a => a.reduce((x, y) => x + y, 0);

/* ---------- nível ---------- */
export const E = L => L <= 100 ? L : 100 + 35*Math.log(1 + (L - 100)/40) + (L - 100)/8;   // nível efetivo
export const M100 = L => L >= 100 ? 1.10 : 1;                                             // marco do 100: uma vez só, calculado, nunca gravado
export const xpKill = L => 10 + 2*Math.min(L, 100);
export const T = L => L < 100 ? 1.5 + .35*L : 36;                                         // meta de minutos por nível (não medida)
export const need = L => Math.round(xpKill(L)*5*T(L));
export const LEVEL_CAP = 100000;                                                          // trava técnica contra números inválidos
const acc = [0, 0];                                                                       // acc[n] = XP total para chegar no nível n
const fill = n => { while (acc.length <= n) acc.push(acc[acc.length - 1] + need(acc.length - 1)); };
export function xpFor(L){ L = clamp(Math.floor(L) || 1, 1, LEVEL_CAP); fill(L); return acc[L]; }
export function levelOf(xp){
  xp = Number.isFinite(xp) && xp > 0 ? xp : 0;
  while (acc[acc.length - 1] <= xp && acc.length <= LEVEL_CAP) fill(acc.length*2 > LEVEL_CAP ? LEVEL_CAP : acc.length*2);
  let lo = 1, hi = Math.min(acc.length - 1, LEVEL_CAP);
  while (lo < hi){ const m = (lo + hi + 1) >> 1; if (acc[m] <= xp) lo = m; else hi = m - 1; }
  return { lv:lo, cur:xp - acc[lo], need:need(lo) };
}
// curva antiga (até o nível 100), usada só para converter saves
export const oldCost = l => Math.round(60 + 22*Math.pow(l, 1.85));
export function oldLevelOf(xp){ let lv = 1; xp = Number(xp) || 0; while (lv < 100 && xp >= oldCost(lv)){ xp -= oldCost(lv); lv++; } return { lv, cur:xp, need:lv < 100 ? oldCost(lv) : 0 }; }
// mesmo nível e mesma fração da barra na curva nova
export function convertXp(old){
  const o = oldLevelOf(old);
  // no 100 antigo (topo) o que sobrou vira no máximo 99% da barra: não pula níveis de graça
  const frac = o.need ? o.cur/o.need : Math.min(.99, o.cur/oldCost(99));
  return xpFor(o.lv) + Math.floor(need(o.lv)*clamp(frac, 0, .999));
}

/* ---------- personagem ---------- */
export const HPb = e => 92 + 8*e, ATKb = e => 14.4 + 1.6*e;
export const W = il => 8 + .9*il, DEFset = il => 6 + 1.7*il, HPset = il => 10 + 1.2*il;
export const RAR = [1, 1.08, 1.16, 1.25, 1.35], UP = u => 1 + .02*u;
export const AFFIX = [0, 1, 2, 3, 3];                    // atributo extra da raridade, uma vez por herói (vem da arma)
export const MATLV = [1, 3, 6, 10, 14, 19, 24, 30, 37, 45, 55, 68, 82, 100];
export const matIL = L => MATLV.filter(v => v <= clamp(L, 1, 100)).pop();
export const ATTR_CAP = { for:50, vit:50, des:50, sor:30 };
export const attrPoints = lv => clamp(Math.floor(lv), 1, 100) - 1;
export const ATTR_FX = { for:{ atk:.004 }, vit:{ hp:.006 }, des:{ crit:.002, cdmg:.004, speed:.002 }, sor:{ luck:.01 } };
export const respecCost = (lv, times) => times < 1 ? 0 : 100*Math.min(lv, 100);   // a primeira é de graça
// quanto o conjunto do nível 100 cresce depois do 100
export const grow = L => L > 100 ? { atk:ATKb(E(L))/ATKb(100), hp:HPb(E(L))/HPb(100), df:K(E(L))/K(100) } : { atk:1, hp:1, df:1 };
export const K = e => 50 + 5*e;
export const CRIT_BASE = .05, CRIT_MAX = .5, CDMG_BASE = 1.5, CDMG_MAX = 2.5;
export const DMG_ROLL = [.9, 1.1];

/* ---------- armas ---------- */
export const CAT = {
  espada :{ nome:'Espada/sabre/adaga', cyc:[.45, .45, .70], w:[1, 1, 1.6], C:1.00, melee:true },
  pesada :{ nome:'Espadão/machado/lança/foice', cyc:[.43, .41, .45, .52, .67], w:[1.05, 1.1, 1.2, 1.3, 2], C:.84, melee:true },
  martelo:{ nome:'Martelo', cyc:[.56, .54, .855], w:[1.35, 1.35, 2.4], C:.75, melee:true },
  arco   :{ nome:'Arco', cyc:[.8], w:[1.35], C:1.20 },
  cajado :{ nome:'Cajado', cyc:[2.2, 2.2, 2.2], w:[2.1, 2.1, 2.94], C:1.52 },
  varinha:{ nome:'Varinha', cyc:[1.5, 1.5, 1.5], w:[1.5, 1.5, 2.1], C:1.75 },
};
export const catOf = (base, style) => style === 'bow' ? 'arco' : style === 'magic' ? (base === 'cajado' || base === 'a_cajadocristal' ? 'cajado' : 'varinha')
  : style === 'heavy' ? (base === 'martelo' || base === 'a_martelao' ? 'martelo' : 'pesada') : 'espada';
export const GUARD = .25;                                  // corpo a corpo toma 25% menos
export const BLOCK = .75, SHIELD_POTION = .4, DR_CAP = .70;
export const SPLASH = { cajado:{ r:2.4, f:.7, big:3.2 }, varinha:{ r:1.4, f:.5, big:2.4 } };
export const PIERCE = [1, .9, .8, .7];                         // flecha atravessa até 4 monstros
export const VOLLEY = { every:1, angle:.2, arrows:5, slow:.45, slowTime:1.2 };     // todo tiro sai em leque de 5 flechas
export const rate = c => sum(CAT[c].w)/sum(CAT[c].cyc);
export const critAvg = h => 1 + h.crit*(h.cm - 1);

// dano recebido: uma regra só para defesa, corpo a corpo, bloqueio e poção, com teto de 70% de redução
export const defReduction = (def, attackerLv) => { const k = K(E(attackerLv)); return Math.max(0, def)/(k + Math.max(0, def)); };
export function reduction(def, attackerLv, { melee = false, block = false, potion = false } = {}){
  const left = (1 - defReduction(def, attackerLv))*(melee ? 1 - GUARD : 1)*(block ? 1 - BLOCK : 1)*(potion ? 1 - SHIELD_POTION : 1);
  return Math.min(DR_CAP, 1 - left);
}
export const damageTaken = (raw, def, attackerLv, o) => raw*(1 - reduction(def, attackerLv, o));
// diferença de nível
export const gapDeal = (mine, theirs) => Math.max(.25, 1 - .05*Math.max(0, theirs - mine));
export const gapTake = (mine, theirs) => Math.min(2, 1 + .06*Math.max(0, theirs - mine));

/* ---------- itens ---------- */
export const SLOT = { shield:{ df:.20, hp:0 }, head:{ df:.20, hp:.15 }, chest:{ df:.40, hp:.45 }, hands:{ df:.10, hp:.05 },
  boots:{ df:.10, hp:.05 }, ring:{ df:0, hp:.10 }, neck:{ df:0, hp:.20 } };
export const UNIT = { atk:1.5, hp:1.5, def:1.5, crit:2.5, cdmg:8, mov:4 };   // 1 ponto de bônus
const m = b => b;
// mesma ordem das formas do jogo (forge.js). Não há monstro elemental: os antigos bônus de resistência viraram vida.
export const MODELS = {
  escudo:[m({ def:1 }), m({ def:2, mov:-1 }), m({ hp:.5, def:.5 }), m({ hp:1 }), m({ atk:1 }), m({ crit:1 }), m({ mov:1 }), m({ cdmg:1 })],
  broquel:[m({ mov:1, crit:1 }), m({ def:1, atk:1 }), m({ hp:1, mov:1 }), m({ crit:1, cdmg:1 })],
  elmo:[m({ def:1 }), m({ atk:1 }), m({ mov:1 }), m({ cdmg:1 }), m({ def:2, crit:-1 }), m({ crit:1 })],
  coroa:[m({ atk:1, cdmg:1 }), m({ crit:1, mov:1 }), m({ mov:1, hp:1 }), m({ hp:1, def:1 })],
  peitoral:[m({ def:1 }), m({ hp:.5, atk:.5 }), m({ def:1, atk:1, mov:-1 }), m({ mov:1, crit:1 }), m({ hp:1 }), m({ hp:.5, def:.5 })],
  bota:[m({ hp:1 }), m({ def:1 }), m({ crit:1 }), m({ mov:2, def:-1 }), m({ def:2, mov:-1 })],
  anel:[m({ hp:1 }), m({ crit:1 }), m({ mov:1 }), m({ atk:1 }), m({ cdmg:1 })],
  amuleto:[m({ hp:1 }), m({ hp:.5, cdmg:.5 }), m({ atk:1 }), m({ crit:1 }), m({ cdmg:1 }), m({ mov:1 })],
  a_rodela:m({ cdmg:1, hp:1 }), a_torre:m({ def:2, hp:1, mov:-1 }), a_capuz:m({ crit:1, cdmg:1 }), a_viking:m({ atk:1, hp:1 }), a_cavaleiro:m({ def:1, hp:1 }),
  a_caveira:m({ crit:1, cdmg:2, def:-1 }), a_patrulheiro:m({ mov:1, atk:1 }), a_manto:m({ crit:1, hp:1 }), a_pele:m({ def:.5, hp:1.5 }), a_coruja:m({ mov:1, def:1 }),
  a_escama:m({ def:1.5, hp:.5 }), a_espinhos:m({ atk:2, def:-1 }), a_dourada:m({ def:1, hp:1 }), a_botas:m({ mov:1, hp:1 }), a_grevas:m({ def:1, atk:1 }),
  a_manoplas:m({ atk:1, def:1 }), a_anelrubi:m({ atk:2, def:-1 }), a_anelserpente:m({ crit:1, cdmg:1 }), a_anelosso:m({ hp:1.5, def:.5 }), a_anelesmeralda:m({ mov:1, crit:1 }),
  a_presa:m({ atk:1, crit:1 }), a_sol:m({ hp:1, cdmg:1 }), a_penas:m({ mov:1, hp:1 }), a_cristal:m({ cdmg:1.5, crit:.5 }),
};
export const UP_MAX = 10;
// defesa e vida fixas + 1 ponto de bônus. Vida e defesa nunca ficam negativas.
export function armorStats(slot, model, il, rar, up = 0){
  const S = SLOT[slot]; if (!S) return null;
  const b = model || {}, f = RAR[rar]*UP(up), net = Object.values(b).reduce((a, c) => a + c, 0), q = 1/Math.max(1, net);
  const u = k => (b[k] || 0)*q*UNIT[k]*f, ref = hero(il, { il, rar:2, reward:false });
  return { def:Math.max(0, Math.round(DEFset(il)*S.df*f + u('def')/100*(K(E(il)) + DEFset(il)))), hp:Math.max(0, Math.round(HPset(il)*S.hp*f + u('hp')/100*ref.hp)),
    atk:u('atk'), crit:u('crit'), cdmg:u('cdmg'), mov:(b.mov || 0)*q*UNIT.mov };
}
// arma: o DPS é o da categoria. Crítico próprio da forma muda o jeito de bater, não o total.
export function weaponFactor(crit = 0, cdmg = 0){
  const base = 1 + .09*.6, mine = 1 + clamp(.09 + crit/100, 0, CRIT_MAX)*(Math.min(CDMG_MAX, 1.6 + cdmg/100) - 1);
  return base/mine;
}
export const weaponAtk = (il, rar, up = 0, crit = 0, cdmg = 0) => W(il)*RAR[rar]*UP(up)*weaponFactor(crit, cdmg);
// forja: nunca quebra o item e nunca falha; custa moedas e, do +4 em diante, materiais de monstro
export const forgeCost = (value, up) => ({ coins:Math.round((value + 20)*(up + 1)*.6), junk:up < 3 ? 0 : up < 7 ? 1 : 2 });

/* Soma do personagem.
   atk/hp/df de itens entram antes dos pontos; os percentuais de item multiplicam o ataque. */
export function combine(L, { atkBase = ATKb, weapon = 0, df = 0, hp = 0, atkPct = 0, crit = 0, cdmg = 0, mov = 0, affix = 0, attr = null, reward = true } = {}){
  const b = Math.min(L, 100), g = grow(L), mult = reward ? M100(L) : 1;
  const p = k => clamp(attr?.[k] || 0, 0, ATTR_CAP[k]);
  const atk = (atkBase(b) + weapon)*(1 + ATTR_FX.for.atk*p('for'))*(1 + atkPct/100)*g.atk*mult;
  const life = (HPb(b) + hp)*(1 + ATTR_FX.vit.hp*p('vit'))*g.hp*mult;
  return { L, atk, hp:life, df:df*g.df*mult,
    crit:clamp(CRIT_BASE + ATTR_FX.des.crit*p('des') + .02*affix + crit/100, 0, CRIT_MAX),
    cm:clamp(CDMG_BASE + ATTR_FX.des.cdmg*p('des') + .05*affix + cdmg/100, 1, CDMG_MAX),
    speed:1 + ATTR_FX.des.speed*p('des'), mov:clamp(mov, -12, 45), luck:ATTR_FX.sor.luck*p('sor') };
}
export const autoAttr = (L, pts = [.5, .3, .2]) => {
  const n = attrPoints(L); const out = { for:0, vit:0, des:0, sor:0 };
  out.for = Math.min(50, Math.round(n*pts[0])); out.vit = Math.min(50, Math.round(n*pts[1])); out.des = Math.min(50, Math.max(0, Math.min(n - out.for - out.vit, Math.round(n*pts[2]))));
  return out;
};
// herói de referência: espada e conjunto raros do material do nível (é contra ele que o monstro é medido)
export function hero(L, { rar = 2, il = null, up = 0, attr = null, armor = true, weapon = true, reward = true } = {}){
  il = Math.min(il ?? matIL(L), 100);
  return combine(L, { weapon:weapon ? W(il)*RAR[rar]*UP(up) : 0, df:armor ? DEFset(il)*RAR[rar]*UP(up) : 0, hp:armor ? HPset(il)*RAR[rar]*UP(up) : 0,
    affix:AFFIX[rar], attr:attr || autoAttr(L), reward });
}
export const perHit = (h, c, speed = 1) => h.atk*CAT[c].C/speed*sum(CAT[c].w)/CAT[c].w.length;
export const dps = (h, c) => h.atk*CAT[c].C*rate(c)*h.speed*critAvg(h);
// referência do nível, com o material contínuo (sem degraus) para os monstros não pularem de força
export const REF = L => hero(L, { il:Math.min(L, 100), reward:false });
export const dpsRef = L => dps(REF(L), 'espada');
export const hitRef = L => perHit(REF(L), 'espada');

/* ---------- monstros ---------- */
export const MON = { comum:{ S:2.6, a:.06, d:0, xp:1 }, elite:{ S:10, a:.07, d:.11, xp:4 }, chefe:{ S:70, a:.065, d:.25, xp:25 } };
// bicho de longe (Alfa, Ancião, Lendário): elite cada vez mais inteiro
export const ZONE_ELITE = { alfa:{ hp:.4, dmg:.93, xp:.4 }, anciao:{ hp:.6, dmg:.97, xp:.6 }, lendario:{ hp:1, dmg:1, xp:1 } };
export const BOSS_RANGED = { cd:4, tele:1, min:2.5, max:22, radius:2.2, mult:1 };
// sp = jeito da espécie (0,7 a 1,3): muda vida e dano sem sair da categoria
export function monster(L, tier, spHp = 1, spDmg = 1){
  const h = REF(L), s = MON[tier], k = K(E(L));
  return { hp:Math.round(dpsRef(L)*s.S*spHp/(1 + s.d)), df:s.d*k, dmg:Math.round(s.a*h.hp*(1 + h.df/k)*spDmg) };
}
export const species = (value, mean) => clamp(Math.pow(value/mean, .35), .7, 1.3);
export const hurtMonster = (dmg, df, L) => dmg*K(E(L))/(K(E(L)) + df);
export const worldLv = d => 1 + Math.round(99*Math.pow(clamp((d - 58)/2942, 0, 1), .8));
export const dungeonLv = (base, myLv, floor) => Math.max(base, myLv - 5) + floor*3;

/* ---------- XP ---------- */
export const XP_SOURCE = { comum:1, elite:4, chefe:25 };
export const lowPenalty = (mine, theirs) => { const gap = Math.min(mine, 100) - Math.min(theirs, 100) - 10; return gap <= 0 ? 1 : Math.max(.1, 1 - .1*gap); };
export const killXp = (mineLv, monLv, tier) => Math.max(1, Math.round(xpKill(monLv)*XP_SOURCE[tier]*lowPenalty(mineLv, monLv)));
// missão e masmorra pagam uma fatia da barra do seu nível
export const questXp = (lv, count, hard = 1) => Math.max(1, Math.round(xpKill(lv)*count*1.2*hard));
export const dungeonXp = (lv, floorLv) => Math.max(1, Math.round(xpKill(floorLv)*30*lowPenalty(lv, floorLv)));
export const duelXp = lv => xpKill(lv)*5;

/* ---------- pets ---------- */
// p = fatia do DPS do dono (18% a 35%, fora os de suporte/defesa), já somando golpe, habilidade e veneno
export const PETS = {
  lobo  :{ papel:'Ofensivo', p:.34, auto:.28, int:1.0, hp:.60, sp:{ nome:'Dentada tripla', cd:10 } },
  leao  :{ papel:'Ofensivo', p:.34, auto:.26, int:1.6, hp:.70, sp:{ nome:'Investida (atordoa)', cd:12, stun:1 } },
  aguia :{ papel:'Ofensivo', p:.32, auto:.24, int:1.1, hp:.55, sp:{ nome:'Mergulho (fura defesa)', cd:10, pierce:true } },
  dragao:{ papel:'Ofensivo em área', p:.35, auto:.23, int:2.0, hp:.75, sp:{ nome:'Sopro (raio 3)', cd:10, aoe:3 } },
  cobra :{ papel:'Equilibrado', p:.30, auto:.20, int:1.4, hp:.65, dot:.10 },
  raposa:{ papel:'Equilibrado', p:.28, auto:.28, int:1.2, hp:.65, loot:.10 },
  touro :{ papel:'Defensivo', p:.22, auto:.18, int:1.8, hp:1.10, taunt:.40, sp:{ nome:'Chifrada', cd:12 } },
  husky :{ papel:'Defensivo', p:.22, auto:.22, int:1.3, hp:1.00, taunt:.25, slow:.15 },
  cervo :{ papel:'Suporte', p:.18, auto:.18, int:1.6, hp:.70, heal:.03, healCd:5 },
  cavalo:{ papel:'Suporte', p:.18, auto:.18, int:1.5, hp:.80, move:.10 },
};
export const PET_GEAR = { coleira:{ qd:0, qh:.12 }, peitoral:{ qd:0, qh:.06 }, garras:{ qd:.07, qh:0 }, amuleto:{ qd:.03, qh:0 } };
export const PET_POINT_CAP = 50, PET_POINT_FX = .001;      // 50 pontos = +0,05 de preparo
export const petPoints = lv => (Math.min(lv, 100) - 1);
export const petReady = (gear = {}, attr = {}) => {
  let qd = .85, qh = .77;
  for (const [slot, r] of Object.entries(gear)){ const g = PET_GEAR[slot]; if (g){ const rr = clamp(+r + 1, 1, 5)/5; qd += g.qd*rr; qh += g.qh*rr; } }
  qd += PET_POINT_FX*clamp(attr.for || 0, 0, PET_POINT_CAP); qh += PET_POINT_FX*clamp(attr.vit || 0, 0, PET_POINT_CAP);
  return { qd:Math.min(1, qd), qh:Math.min(1, qh) };
};
// ownerDps = DPS sustentado do dono. Teto: o DPS de referência do nível.
export function pet(kind, L, ownerDps = dpsRef(L), { qd = 1, qh = 1 } = {}){
  const P = PETS[kind], base = Math.min(ownerDps, dpsRef(L))*qd, h = REF(L);
  const share = P.p - P.auto - (P.dot || 0);                // o que sobra é da habilidade
  return { ...P, kind, dps:base*P.p, autoHit:base*P.auto*P.int, spHit:P.sp ? base*Math.max(0, share)*P.sp.cd : 0, dotDps:base*(P.dot || 0), hpMax:Math.round(h.hp*P.hp*qh), df:h.df*.6 };
}
// habilidade em área: o orçamento é dividido entre os alvos
export const perTarget = (hit, targets) => hit/Math.max(1, targets);
export const PET_DOWN = 20, PET_HURT = 1;

/* ---------- PvP (separado do PvE; provisório até haver teste entre jogadores) ---------- */
export const PVP = { gearBand:.2, petDamage:.5, hpMult:3, reward:false, gap:false };
export const pvpE = L => 60 + .3*Math.min(L, 100) + 10*(1 - 100/Math.max(L, 100));
export function pvpStats(L, real){
  const e = pvpE(L), ref = REF(Math.min(L, 100)), base = REF(Math.min(L, 100));
  const band = (v, r) => r ? clamp(v/r, 1 - PVP.gearBand, 1 + PVP.gearBand) : 1;
  const mine = real || ref;
  return { e, atk:ATKb(e)*(base.atk/ATKb(Math.min(L, 100)))*band(mine.atk/M100(L)/grow(L).atk, ref.atk),
    hp:HPb(e)*(base.hp/HPb(Math.min(L, 100)))*band(mine.hp/M100(L)/grow(L).hp, ref.hp)*PVP.hpMult,
    df:base.df*K(e)/K(E(Math.min(L, 100)))*band(mine.df/M100(L)/grow(L).df, ref.df),
    crit:mine.crit, cm:mine.cm, speed:mine.speed };
}

/* ---------- números na tela ---------- */
export function short(n){
  n = Math.round(n); const a = Math.abs(n);
  const f = (v, s) => (v >= 100 ? Math.round(v) : Math.round(v*10)/10).toLocaleString('pt-BR') + s;
  return a < 10000 ? String(n) : a < 1e6 ? f(n/1e3, ' mil') : a < 1e9 ? f(n/1e6, ' mi') : f(n/1e9, ' bi');
}
