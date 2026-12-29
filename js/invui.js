// Mochila, baú e mercado no estilo de RPG: quadradinhos, boneco no meio e detalhes do item escolhido.
import * as Items from './items.js';
import { data, save } from './save.js';
import { svg } from './icons.js';
import { PET_SLOTS, PET_STATS, petItem, petLevel, petFree, points, worn as petWorn, pointCap } from './petgear.js';
import { ATTR_CAP, attrPoints, respecCost, combine, reduction, dps, perHit, forgeCost, short, UP_MAX, levelOf } from './balance.js';
const xpText = L => `Experiência: ${short(L.cur)} de ${short(L.need)} para o nível ${L.lv + 1}`;

let G = null;   // o que o jogo empresta
export const initInv = x => G = x;

export const ATTRS = {
  for:{ nome:'Força', cor:'#ff8a4c', desc:'+0,4% de ataque por ponto' },
  des:{ nome:'Destreza', cor:'#ffd84a', desc:'+0,2% de crítico, +0,4% de dano crítico e +0,2% de velocidade' },
  vit:{ nome:'Vitalidade', cor:'#ff5c74', desc:'+0,6% de vida por ponto' },
  sor:{ nome:'Sorte', cor:'#6fe07a', desc:'+1% de chance de item cair' },
};
export const freePoints = lv => Math.max(0, attrPoints(lv) - Object.values(data.attr || {}).reduce((a, b) => a + b, 0));

const RCOL = { comum:'#8b93a8', incomum:'#4fd66a', raro:'#3fa2ff', epico:'#b86cff', lendario:'#ffc23c' };
const H = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const art = name => { const t = document.createElement('template'); t.innerHTML = svg(name, 'slot-svg'); return t.content.firstChild; };
const img = (src, filter) => { const i = H('img'); i.src = src; i.alt = ''; i.draggable = false; if (filter) i.style.filter = filter; return i; };
const view = { who:'hero', slot:0, bag:'equip', shop:'buy', cat:'arte', mat:0, rar:0, sel:null, marks:new Map(), confirm:false };
let scroll = {};

/* ---------- peças ---------- */
// thing: { key, id | icon, name, rarity, filter, badge, sub, lines, actions, quick }
function slot(thing, empty){
  if (!thing) return H('div', 'slot vazio', empty ? H('small', '', empty) : null);
  const b = H('button', 'slot' + (view.sel === thing.key ? ' on' : ''), thing.svg ? art(thing.svg) : img(thing.img || Items.icon(thing.id), thing.filter),
    thing.badge ? H('i', '', String(thing.badge)) : null, thing.tag ? H('u', '', thing.tag) : null, thing.check === undefined ? null : H('s', thing.check ? 'on' : '', thing.check ? '✓' : ''));
  b.style.setProperty('--r', RCOL[thing.rarity] || RCOL.comum); b.setAttribute('aria-label', thing.name); b.dataset.key = thing.key;
  b.onclick = () => { if (thing.pick){ G.play('click', .4); view.sel = thing.key; return thing.pick(); } if (view.sel === thing.key && thing.quick && Date.now() - b.t < 400) return thing.quick(); G.play('click', .4); view.sel = thing.key; G.redraw(); };
  b.ondblclick = () => thing.quick?.();
  return b;
}
const grid = (name, list, size = 0, cls = '') => { const g = H('div', 'slots ' + cls); g.dataset.scroll = name; for (const t of list) g.append(slot(t)); for (let i = list.length; i < size; i++) g.append(slot(null)); return g; };
const box = (title, extra, ...kids) => H('section', 'box', H('h4', '', H('span', '', title), extra), ...kids);
const tabs = (list, current, pick) => H('div', 'rtabs', ...list.map(([k, label]) => { const b = G.btn(label, () => pick(k)); if (k === current) b.className = 'on'; return b; }));
const go = (k, v) => { view[k] = v; view.sel = null; view.marks.clear(); view.confirm = false; scroll = {}; G.redraw(); };
// abrir o mercado de novo começa sem nada marcado
export function visitForge(){ view.who = 'hero'; view.bag = 'equip'; view.sel = null; openBag(); G.toast('Toque num item e depois em Forjar'); }
export function visitPet(){ view.who = 'pet'; view.sel = null; openBag(); }
export function visitMarket(){ view.marks.clear(); view.confirm = false; view.sel = null; openMarket(); }
const coins = () => H('b', 'coins', art('coin'), data.coins.toLocaleString('pt-BR'));

const STATS = [['atk','Ataque',''],['atkPct','Ataque','%'],['def','Defesa',''],['hp','Vida',''],['crit','Crítico','%'],['cdmg','Dano crítico','%'],['spd','Velocidade','%']];
function itemThing(id, key, extra){
  const it = Items.info(id);
  return Object.assign({ key, id, name:it.nome, rarity:it.rarity, badge:it.lv > 1 ? it.lv : '', item:it }, extra);
}
// painel do item escolhido, comparando com o que está no corpo
function detail(thing, hint){
  const d = H('div', 'detail');
  if (!thing){ d.classList.add('nada'); d.append(H('p', '', hint)); return d; }
  const it = thing.item, head = H('div', 'dhead', slot(Object.assign({}, thing, { quick:null, pick:null, check:undefined, key:'detalhe', badge:'', tag:'' })),
    H('div', '', H('b', '', thing.name), H('small', '', it ? `${it.rarity} · ${Items.SLOTS[it.slot] || 'Material'}${it.lv > 1 ? ` · nível ${it.lv}` : ''}` : thing.sub || '')));
  head.style.setProperty('--r', RCOL[thing.rarity] || RCOL.comum); d.append(head);
  const list = H('ul');
  if (it && Items.SLOTS[it.slot]){
    const worn = data.equip[it.slot] && !thing.worn ? Items.info(data.equip[it.slot]) : null;
    for (const [k, label, unit] of STATS){ const a = it[k] || 0, w = worn?.[k] || 0; if (!a && !w) continue; const diff = a - w;
      list.append(H('li', '', H('span', '', label), H('b', '', `${a > 0 ? '+' : ''}${a}${unit}`), thing.worn ? null : H('em', diff > 0 ? 'up' : diff < 0 ? 'down' : '', diff > 0 ? `+${diff}` : diff < 0 ? String(diff) : 'igual'))); }
    if (worn) d.append(H('p', 'note', `Comparando com: ${worn.nome}`));
  }
  if (list.children.length) d.append(list);
  for (const t of thing.lines || []) d.append(H('p', 'note', t));
  if (it) d.append(H('p', 'note', `Vale ${it.value} moedas`));
  d.append(H('div', 'acts', ...(thing.actions || []).map(([label, fn, cls, off]) => { const b = G.btn(label, fn, cls); if (off) b.classList.add('off'); return b; })));
  return d;
}
function show(title, fill){
  const body = document.getElementById('m-body');
  for (const e of body.querySelectorAll('[data-scroll]')) scroll[e.dataset.scroll] = e.scrollTop;
  G.openModal(title, b => { document.getElementById('modal').classList.add('rpg'); fill(b); });
  for (const e of body.querySelectorAll('[data-scroll]')) e.scrollTop = scroll[e.dataset.scroll] || 0;
}

/* ---------- consumíveis ---------- */
function supplies(forShop){
  const out = [];
  for (const [k, p] of Object.entries(G.POTS)){
    const n = G.potCount(k), price = Math.round(G.potPrice()*p.k); if (!forShop && !n) continue;
    const buy = () => { if (G.potCount(k) >= G.POT_MAX) return G.toast(`Você só carrega ${G.POT_MAX} de cada`); if (data.coins < price) return G.toast('Moedas insuficientes'); data.coins -= price; G.potAdd(k, 1); save(); G.play('coin', .6); G.redraw(); };
    out.push({ key:'pot-' + k, id:'potion', img:Items.icon(k === 'heal' ? 'potion' : 'potion.' + k), name:p.nome, rarity:'raro', sub:`Você tem ${n} de ${G.POT_MAX}`, lines:[p.desc], badge:forShop ? '' : n, tag:forShop ? price : '',
      quick:forShop ? buy : null, actions:forShop ? [[`Comprar · ${price}`, buy, 'primary', data.coins < price || n >= G.POT_MAX]] : [] });
  }
  const n = data.bandages, price = G.BANDAGE.price;
  if (forShop || n){
    const buy = () => { if (data.bandages >= G.BANDAGE.max) return G.toast(`Você só carrega ${G.BANDAGE.max} bandagens`); if (data.coins < price) return G.toast('Moedas insuficientes'); data.coins -= price; data.bandages++; save(); G.play('coin', .6); G.redraw(); };
    out.push({ key:'bandagem', svg:'bandagem', name:'Bandagem', rarity:'epico', sub:`Você tem ${n} de ${G.BANDAGE.max}`, lines:['Levanta um amigo caído'], badge:forShop ? '' : n, tag:forShop ? price : '',
      quick:forShop ? buy : null, actions:forShop ? [[`Comprar · ${price}`, buy, 'primary', data.coins < price || n >= G.BANDAGE.max]] : [] });
  }
  return out;
}

/* ---------- barra de atalhos ---------- */
function barEditor(){
  const bar = G.bar(), col = H('div', 'col baredit');
  const face = t => t ? (t.img ? img(t.img) : art(t.svg)) : null;
  const cell = (t, on, fn, label) => { const b = H('button', 'slot' + (on ? ' on' : ''), face(t), label ? H('i', '', label) : null); b.style.setProperty('--r', t?.cor || '#666'); b.setAttribute('aria-label', t ? t.nome : 'Espaço vazio'); b.title = t ? t.nome : ''; b.onclick = fn; return b; };
  const row = H('div', 'slots barra'); bar.forEach((id, i) => row.append(cell(G.barThing(id), view.slot === i, () => { view.slot = i; G.play('click', .4); G.redraw(); }, String(i + 1))));
  const put = id => { const at = bar.indexOf(id); if (at >= 0) bar[at] = bar[view.slot]; bar[view.slot] = id; save(); view.slot = Math.min(bar.length - 1, view.slot + 1); G.play('pickup', .5); G.redraw(); };
  const all = H('div', 'choices'); for (const t of G.barChoices()) all.append(H('button', 'choice' + (bar.includes(t.id) ? ' usado' : ''), face(t), H('span', '', t.nome)));
  [...all.children].forEach((b, i) => { const t = G.barChoices()[i]; b.style.setProperty('--r', t.cor); b.onclick = () => put(t.id); });
  const clear = G.btn('Esvaziar o espaço ' + (view.slot + 1), () => { bar[view.slot] = null; save(); G.redraw(); });
  col.append(H('p', 'note', 'Toque num espaço da barra e depois no que quer colocar nele.'), row, all, clear);
  return col;
}

/* ---------- pet ---------- */
// o que a espécie faz, em uma frase
const petPower = p => [p.sp && `${p.sp.nome}: ${short(p.spHit)} a cada ${p.sp.cd}s${p.sp.aoe ? ' (dividido entre os alvos)' : ''}`, p.dot && `Veneno: ${short(p.dotDps)} por segundo`,
  p.taunt && `provoca ${p.taunt*100}% dos ataques`, p.slow && `monstros atacam ${p.slow*100}% mais devagar`, p.heal && `cura ${p.heal*100}% da sua vida a cada ${p.healCd}s`, p.move && `você anda ${p.move*100}% mais rápido`, p.loot && `+${p.loot*100}% de chance de item`].filter(Boolean).join(' · ');
function whoTabs(){
  const p = G.pet();
  return tabs([['hero', `${data.name} · nível ${G.lvl()}`], ['pet', `${p.name} · nível ${petLevel().lv}`]], view.who, k => go('who', k));
}
function petThing(id, key, extra){
  const it = petItem(id);
  return Object.assign({ key, svg:it.ico, name:it.nome, rarity:it.rarity, pet:it, sub:`${it.rarity} · ${PET_SLOTS[it.slot].nome} de pet`,
    lines:[Object.entries(PET_STATS).filter(([k]) => it[k]).map(([k, [n, u]]) => `${n} +${it[k]}${u}`).join(' · ')] }, extra);
}
function petScreen(b){
  const p = G.pet(), lv = petLevel(), on = petWorn(), bagIds = data.petBag || (data.petBag = []), free = petFree();
  const change = () => { save(); view.sel = null; G.petChanged(); G.redraw(); };
  const equip = k => { const id = bagIds[k], it = petItem(id), old = on[it.slot]; bagIds.splice(k, 1); if (old) bagIds.push(old); on[it.slot] = id; G.play('pickup', .6); change(); };
  const unequip = s => { if (bagIds.length >= 20) return G.toast('Bolsa do pet cheia'); bagIds.push(on[s]); delete on[s]; change(); };
  const gear = H('div', 'slots petgear'), eq = {};
  for (const [s, def] of Object.entries(PET_SLOTS)){
    if (on[s]) eq[s] = petThing(on[s], 'pet-' + s, { quick:() => unequip(s), actions:[['Tirar', () => unequip(s)]] });
    gear.append(H('div', 'col', slot(eq[s]), H('small', '', def.nome)));
  }
  const bag = bagIds.map((id, k) => petThing(id, 'pb' + k + id, { quick:() => equip(k), actions:[['Equipar no pet', () => equip(k), 'primary'],
    [view.drop === 'pb' + k + id ? 'Jogar fora mesmo?' : 'Jogar fora', () => { if (view.drop !== 'pb' + k + id){ view.drop = 'pb' + k + id; return G.redraw(); } view.drop = null; bagIds.splice(k, 1); change(); }, 'danger']] }));
  const bar = (label, v, max, cls) => { const i = H('i'); i.style.width = Math.min(100, v/max*100) + '%'; return H('div', 'petbar ' + cls, H('small', '', label), H('span', '', i)); };
  const num = (label, v, cls) => H('div', cls, H('small', '', label), H('b', '', String(v)));
  const attrs = [['for','Força','+0,1% de preparo de dano por ponto','#ff8a4c'], ['vit','Vitalidade','+0,1% de preparo de vida por ponto','#ff5c74']].map(([id, nome, desc, cor]) => {
    const plus = G.btn('+', () => { if (!petFree()) return G.toast('Sem pontos. Suba o nível do pet.'); if (points()[id] >= pointCap) return G.toast('No máximo'); points()[id]++; G.play('click', .4); change(); }); if (!free) plus.classList.add('off');
    const row = H('div', 'attr', H('div', '', H('b', '', nome), H('small', '', desc)), H('strong', '', String(points()[id])), plus); row.style.setProperty('--r', cor); return row; });
  const info = H('div', 'col',
    bar(p.down > 0 ? `Desmaiado: volta em ${Math.ceil(p.down)}s` : `Vida ${Math.round(p.cur)} / ${p.hp}`, p.cur, p.hp, 'vida'),
    bar(lv.need ? `Experiência ${lv.cur} / ${lv.need}` : 'Nível máximo', lv.need ? lv.cur : 1, lv.need || 1, 'xp'),
    H('div', 'nums', num('GOLPE', short(p.autoHit), 'a'), num('DPS', short(p.dps), 'c'), num('DEF', short(p.df), 'd'), num('VIDA', short(p.hp), 'v')),
    H('p', 'note', `${p.papel} · ${Math.round(p.p*100)}% do seu DPS com preparo completo · preparo: ${Math.round(p.prep.qd*100)}% dano, ${Math.round(p.prep.qh*100)}% vida`),
    H('p', 'note', petPower(p)), H('p', 'note', xpText(petLevel())),
    H('p', 'pts', `${free} ponto(s) do pet · 1 por nível até o 100`), ...attrs);
  const sel = [...bag, ...Object.values(eq)].find(t => t.key === view.sel);
  b.append(whoTabs(), H('div', 'rpg-cols',
    box(p.name, H('small', '', `fase ${p.stage + 1} de ${p.stages}`), info),
    box('Equipamento do pet', H('small', '', `bolsa ${bagIds.length}/20`), gear, grid('petbag', bag, 20), H('p', 'note', 'Monstros derrubam coleiras, peitorais, garras e amuletos para o seu pet.')),
    detail(sel, 'Toque numa peça para ver o que ela faz. Toque duas vezes para vestir.')), H('footer', 'rfoot', coins()));
}

/* ---------- forja ---------- */
// melhora (+1 a +10) sem chance de quebrar; relíquia também pode subir de material até o do seu nível
function forgeActions(id, set){
  const it = id && Items.info(id); if (!it || !Items.SLOTS[it.slot]) return [];
  const out = [], junk = data.bag.map((x, k) => [Items.info(x), k]).filter(([x]) => x?.slot === 'junk');
  const pay = (c, make, msg) => () => {
    if (data.coins < c.coins) return G.toast('Moedas insuficientes');
    if (junk.length < c.junk) return G.toast(`Precisa de ${c.junk} material(is) de monstro na mochila (osso, gosma, pergaminho ou gema)`);
    const used = new Set(junk.slice(0, c.junk).map(([, k]) => k));
    data.coins -= c.coins; set(make(), used); save(); view.sel = null; G.play('coin', .6); G.toast(msg); G.refit(); G.redraw();
  };
  const label = c => `${c.coins} moedas${c.junk ? ` + ${c.junk} material` : ''}`;
  if (it.up < UP_MAX){ const c = forgeCost(it.value, it.up); out.push([`Forjar +${it.up + 1} · ${label(c)}`, pay(c, () => Items.upgraded(id), 'Item melhorado!')]); }
  const top = Items.relicTop(G.lvl());
  if (it.art && top > it.mat){ const c = forgeCost(Items.info(Items.retier(id, top)).value, 0); out.push([`Subir material · ${c.coins} moedas`, pay({ coins:c.coins, junk:0 }, () => Items.retier(id, top), 'Relíquia renovada!')]); }
  return out;
}

/* ---------- mochila ---------- */
export function openBag(){
  if (G.dead()) return;
  G.current = openBag;
  show('Inventário', b => {
    if (view.who === 'pet') return petScreen(b);
    const lv = G.lvl();
    const bag = data.bag.map((id, k) => {
      const it = Items.info(id), wear = Items.SLOTS[it.slot], equip = () => G.equip(k);
      const set = (next, used) => { data.bag[k] = next; data.bag = data.bag.filter((x, i) => !used.has(i)); };
      return itemThing(id, 'bag' + k + id, { quick:wear ? equip : null, actions:[...(wear ? [[it.lv > lv ? `Precisa nível ${it.lv}` : 'Equipar', equip, 'primary', it.lv > lv]] : []), ...forgeActions(id, set),
        [view.drop === 'bag' + k + id ? 'Jogar fora mesmo?' : 'Jogar fora', () => { if (view.drop !== 'bag' + k + id){ view.drop = 'bag' + k + id; return G.redraw(); } view.drop = null; data.bag.splice(k, 1); save(); view.sel = null; G.redraw(); }, 'danger']] });
    });
    const worn = {}; for (const s in Items.SLOTS) if (data.equip[s]) worn[s] = itemThing(data.equip[s], 'eq-' + s, { worn:true, quick:() => G.unequip(s), actions:[['Tirar', () => G.unequip(s)], ...forgeActions(data.equip[s], (next, used) => { data.equip[s] = next; data.bag = data.bag.filter((x, i) => !used.has(i)); })] });
    const extra = supplies(false);

    let left;
    if (view.bag === 'bar') left = barEditor();
    else if (view.bag === 'equip'){
      const doll = H('div', 'doll'); doll.append(img(G.portrait()));
      for (const s in Items.SLOTS){ const c = slot(worn[s], Items.SLOTS[s]); c.classList.add('s-' + s); doll.append(c); }
      const num = (label, v, cls) => H('div', cls, H('small', '', label), H('b', '', String(v)));
      const me = G.stats(), cat = G.category(), pct = x => Math.round(x*100) + '%';
      left = H('div', 'col', doll, H('div', 'nums', num('ATAQUE', short(me.atk), 'a'), num('DEF', short(me.df), 'd'), num('VIDA', short(me.hp), 'v'), num('CRÍT', pct(me.crit), 'c')),
        H('p', 'note', `Golpe médio ${short(perHit(me, cat))} · DPS ${short(dps(me, cat))} · Dano crítico ${pct(me.cm)}`),
        H('p', 'note', xpText(levelOf(data.xp))),
        H('p', 'note', `A defesa tira ${pct(reduction(me.df, lv))} do golpe de um monstro do seu nível (máximo total: 70%).`));
    } else {
      const free = freePoints(lv), now = combine(lv, { attr:data.attr });
      left = H('div', 'col', H('p', 'pts', `${free} ponto(s) livres · 1 por nível até o 100`));
      // o que um ponto a mais faria, com o equipamento atual
      const one = v => v < 1000 ? v.toFixed(1).replace('.', ',') : short(v);
      const show1 = (id, s) => id === 'for' ? `Ataque ${one(s.atk)}` : id === 'vit' ? `Vida ${one(s.hp)}` : id === 'des' ? `Crítico ${(s.crit*100).toFixed(1)}%` : `Sorte ${Math.round(s.luck*100)}%`;
      const real = G.stats();
      for (const [id, a] of Object.entries(ATTRS)){
        const n = data.attr?.[id] || 0, cap = ATTR_CAP[id];
        const next = combine(lv, { attr:{ ...data.attr, [id]:n + 1 } });
        const after = { atk:real.atk*next.atk/now.atk, hp:real.hp*next.hp/now.hp, crit:real.crit + next.crit - now.crit, luck:next.luck };
        const plus = G.btn('+', () => { if (!freePoints(lv)) return G.toast('Sem pontos livres. Suba de nível.'); if (n >= cap) return G.toast(`${a.nome} já está no máximo (${cap})`); data.attr = { ...data.attr, [id]:n + 1 }; save(); G.attrChanged(); G.redraw(); });
        if (!free || n >= cap) plus.classList.add('off');
        const row = H('div', 'attr', H('div', '', H('b', '', a.nome), H('small', '', a.desc), H('small', '', n >= cap ? `${show1(id, real)} · no máximo` : `Agora: ${show1(id, real)} · com +1: ${show1(id, after)}`)), H('strong', '', `${n}/${cap}`), plus); row.style.setProperty('--r', a.cor); left.append(row);
      }
      const cost = respecCost(lv, data.respecs || 0);
      left.append(G.btn(cost ? `Redistribuir pontos · ${cost} moedas` : 'Redistribuir pontos (a primeira é grátis)', () => {
        if (view.drop !== 'respec'){ view.drop = 'respec'; return G.toast('Toque de novo para confirmar'); }
        view.drop = null; if (data.coins < cost) return G.toast('Moedas insuficientes');
        data.coins -= cost; data.attr = null; data.respecs = (data.respecs || 0) + 1; save(); G.attrChanged(); G.redraw(); }));
      left.dataset.scroll = 'attr';
    }
    const all = [...bag, ...Object.values(worn), ...extra], sel = all.find(t => t.key === view.sel);
    b.append(whoTabs(), H('div', 'rpg-cols',
      box('Personagem', H('small', '', `${data.name} · nível ${lv}`), tabs([['equip','Equipamento'],['attr', 'Atributos' + (freePoints(lv) ? ` (${freePoints(lv)})` : '')], ['bar','Barra']], view.bag, k => go('bag', k)), left),
      box('Bolsa', H('small', '', `${data.bag.length}/20`), grid('bag', bag, 20), extra.length ? grid('sup', extra, 0, 'sup') : null, H('p', 'note', 'Se morrer fora da cidade, perde o que não estiver no corpo.')),
      detail(sel, 'Toque num item para ver os detalhes. Toque duas vezes para equipar.')), H('footer', 'rfoot', coins()));
  });
}

/* ---------- baú ---------- */
export function openBank(){
  G.current = openBank;
  show('Baú seguro', b => {
    const keep = k => { data.bank.push(...data.bag.splice(k, 1)); save(); view.sel = null; G.play('pickup', .5); G.redraw(); };
    const take = k => { if (data.bag.length >= 20) return G.toast('Mochila cheia'); data.bag.push(...data.bank.splice(k, 1)); save(); view.sel = null; G.play('pickup', .5); G.redraw(); };
    const bag = data.bag.map((id, k) => itemThing(id, 'bag' + k + id, { quick:() => keep(k), actions:[['Guardar no baú', () => keep(k), 'primary']] }));
    const bank = data.bank.map((id, k) => itemThing(id, 'bank' + k + id, { quick:() => take(k), actions:[['Pegar de volta', () => take(k), 'primary']] }));
    const all = H('button', 'mini', 'Guardar tudo'); all.onclick = () => { data.bank.push(...data.bag); data.bag = []; save(); view.sel = null; G.play('pickup', .5); G.redraw(); };
    b.append(H('div', 'rpg-cols',
      box('Mochila', H('small', '', `${data.bag.length}/20`), grid('bag', bag, 20), data.bag.length ? all : null),
      box('Baú', H('small', '', `${data.bank.length} guardado(s)`), grid('bank', bank, Math.max(30, Math.ceil(bank.length/5)*5 + 5))),
      detail([...bag, ...bank].find(t => t.key === view.sel), 'Toque num item. Toque duas vezes para mover direto. O que está no baú nunca se perde.')), H('footer', 'rfoot', coins()));
  });
}

/* ---------- mercado ---------- */
const CATS = () => [['arte','Relíquias'], ['pocoes','Poções'], ...Object.entries(Items.BASES).filter(([, v]) => Items.SLOTS[v.slot] && !v.art).map(([id, v]) => [id, v.nome])];
export function openMarket(){
  G.current = openMarket;
  show('Mercado', b => {
    const top = tabs([['buy','Comprar'],['sell','Vender']], view.shop, k => go('shop', k));
    if (view.shop === 'sell'){
      if (!data.adult) return b.append(top, H('p', 'note', 'Vender é liberado só para maiores de 18 anos.'));
      for (const [k, id] of view.marks) if (data.bag[k] !== id) view.marks.delete(k);
      const marked = [...view.marks.keys()].sort((a,b) => a-b), total = marked.reduce((n, k) => n + Items.info(data.bag[k]).value, 0);
      if (view.confirm && marked.length){
        const list = H('ul', 'sell-list'); list.dataset.scroll = 'confirm';
        for (const k of marked){ const it = Items.info(data.bag[k]), li = H('li', '', img(Items.icon(data.bag[k])), H('span', '', `${it.nome}${it.lv > 1 ? ` · nível ${it.lv}` : ''}`, H('small', '', it.rarity)), H('b', '', String(it.value))); li.style.setProperty('--r', RCOL[it.rarity] || RCOL.comum); list.append(li); }
        const no = G.btn('Cancelar', () => { view.confirm = false; G.redraw(); });
        const yes = G.btn(`Sim, vender · ${total}`, () => {
          data.bag = data.bag.filter((id, k) => !view.marks.has(k)); data.coins += total; save();
          view.marks.clear(); view.confirm = false; view.sel = null; G.play('coin', .6); G.toast(`${marked.length} item(ns) vendido(s) por ${total} moedas`); G.redraw(); }, 'primary');
        b.append(top, H('div', 'sell-confirm', H('b', '', `Você quer mesmo vender ${marked.length === 1 ? 'este item' : `estes ${marked.length} itens`}?`), H('p', 'note', 'Depois de vender não dá para desfazer.'), list, H('div', 'sell-bar', no, yes)), H('footer', 'rfoot', coins()));
        return;
      }
      view.confirm = false;
      const bag = data.bag.map((id, k) => { const on = view.marks.has(k), flip = () => { on ? view.marks.delete(k) : view.marks.set(k, id); G.redraw(); };
        return itemThing(id, 'bag' + k + id, { tag:Items.info(id).value, badge:'', check:on, pick:flip, actions:[[on ? 'Desmarcar' : 'Marcar para vender', flip, 'primary']] }); });
      const all = G.btn('Marcar todos', () => { data.bag.forEach((id, k) => view.marks.set(k, id)); G.redraw(); });
      const none = G.btn('Limpar', () => { view.marks.clear(); G.redraw(); });
      const go_ = G.btn(marked.length ? `Vender ${marked.length} · ${total}` : 'Marque os itens', () => { if (!view.marks.size) return G.toast('Marque o que quer vender'); view.confirm = true; G.redraw(); }, 'primary');
      if (!marked.length) go_.classList.add('off');
      b.append(top, H('div', 'rpg-cols two', box('Sua mochila', H('small', '', `${data.bag.length}/20`), grid('bag', bag, 20), H('div', 'sell-bar', all, none, go_)),
        detail(bag.find(t => t.key === view.sel), 'Toque nos itens para marcar. Depois toque em Vender.')), H('footer', 'rfoot', coins()));
      return;
    }
    const cats = H('nav', 'cats', ...CATS().map(([k, label]) => { const c = G.btn(label, () => go('cat', k)); if (k === view.cat) c.className = 'on'; return c; })); cats.dataset.scroll = 'cats';
    let goods, filters = null;
    if (view.cat === 'pocoes') goods = supplies(true);
    else {
      // Relíquias: as peças pintadas, cada uma com nível próprio. Nas outras abas, escolhe-se o material.
      const relics = view.cat === 'arte', pills = H('div', 'pills', ...['Comum','Incomum','Raro'].map((n, i) => { const c = G.btn(n, () => go('rar', i)); if (i === view.rar) c.className = 'on'; return c; }));
      const mats = relics ? null : H('div', 'pills', ...Items.MATS.map((m, i) => { const c = G.btn('', () => go('mat', i)); const dot = H('i'); dot.style.background = '#' + m.color.toString(16).padStart(6, '0'); c.append(dot, m.nome.replace('de ', '')); if (i === view.mat) c.className = 'on'; return c; }));
      if (mats) mats.dataset.scroll = 'mats';
      filters = H('div', 'filters', mats, pills);
      const ids = relics ? Object.keys(Items.BASES).filter(k => Items.BASES[k].art).map(k => Items.key(k, 0, view.rar)).sort((x, y) => Items.info(x).lv - Items.info(y).lv)
        : Array.from({ length:Items.variants(view.cat) }, (_, v) => Items.key(view.cat, view.mat, view.rar, v));
      goods = ids.map(id => {
        const it = Items.info(id), locked = it.lv > G.lvl() + 4;
        const buy = () => { if (locked) return G.toast(`Libera perto do nível ${it.lv}`); if (data.coins < it.price) return G.toast('Moedas insuficientes'); if (data.bag.length >= 20) return G.toast('Mochila cheia'); data.coins -= it.price; data.bag.push(id); save(); G.play('coin', .6); G.toast('Comprado! Está na mochila.'); G.redraw(); };
        return itemThing(id, id, { tag:locked ? `Nv ${it.lv}` : it.price, badge:'', quick:buy, lines:[`Preço: ${it.price} moedas`], actions:[[locked ? `Libera no nível ${it.lv}` : `Comprar · ${it.price}`, buy, 'primary', locked || data.coins < it.price]] });
      });
    }
    b.append(top, H('div', 'rpg-cols shop', cats, box('À venda', H('small', '', 'Épicos e lendários só caem de monstro'), filters, grid('goods', goods, 0, 'goods')),
      detail(goods.find(t => t.key === view.sel), 'Toque num item para ver o que ele faz antes de comprar.')), H('footer', 'rfoot', coins()));
  });
}
