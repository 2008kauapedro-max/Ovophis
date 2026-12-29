// Poderes da barra de baixo: liberam com o nível, têm recarga e efeito próprio.
import * as THREE from 'three';
import { glow, ground } from './world.js';
import { svg } from './icons.js';
import { data } from './save.js';
import { slashCard, vortex, blast, greyFlash } from './fx.js';

export const SKILLS = [
  { id:'giro',    nome:'Giro da Serpente',    lv:1,  cd:8,  ico:'cobra',  cor:'#5ef0a0' },
  { id:'presas',  nome:'Presas Voadoras',     lv:3,  cd:6,  ico:'swords', cor:'#7ad8ff' },
  { id:'bote',    nome:'Bote da Cobra',       lv:6,  cd:10, ico:'strike', cor:'#ffd666' },
  { id:'queda',   nome:'Queda do Ovo',        lv:9,  cd:14, ico:'fire',   cor:'#ff8a4c' },
  { id:'olhos',   nome:'Olhos na Escuridão',  lv:14, cd:30, ico:'bolt',   cor:'#c07bff' },
  { id:'lenda',   nome:'Fúria Ovophis',       lv:100, cd:45, ico:'crown', cor:'#ffd23e' },
];
let G = null, box = null;
const cool = {}, fx = [], later = [];
const after = (t, fn) => later.push({ t, fn });
export function resetSkills(){ for (const k in cool) cool[k] = 0; later.length = 0; }

/* ---------- efeitos ---------- */
const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent:true, opacity, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending });
function add(obj, life, step){ G.scene.add(obj); fx.push({ obj, life, max:life, step }); }
const drop = obj => { obj.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); obj.removeFromParent(); };
// onda no chão que abre
export function ring(x, z, color, to = 4, life = .45){
  const m = new THREE.Mesh(new THREE.RingGeometry(.78, 1, 48), flat(color, .9)); m.rotation.x = -Math.PI/2; m.position.set(x, ground(x,z) + .18, z);
  add(m, life, k => { const s = .3 + (to - .3)*(1 - (1-k)*(1-k)); m.scale.set(s, s, 1); m.material.opacity = .9*(1-k); });
}
// rastro em meia-lua na frente de quem bate
export function arc(pos, face, color, { r = 2.1, sweep = 2.4, tilt = 0, side = 1, y = 1.15, life = .22 } = {}){
  slashCard(pos.x, ground(pos.x,pos.z) + (pos.y || 0) + y, pos.z, face, color, r, side, tilt);
  const g = new THREE.RingGeometry(r*.55, r, 32, 1, 0, sweep), c = [], p = g.attributes.position;
  // some na cauda: cor mais forte na ponta da lâmina
  for (let i = 0; i < p.count; i++){ let a = Math.atan2(p.getY(i), p.getX(i)); if (a < -1e-4) a += Math.PI*2; const k = a/sweep, out = Math.hypot(p.getX(i), p.getY(i)) > r*.8 ? 1 : .25; c.push(k*k*out, k*k*out, k*k*out); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, flat(color)); m.material.vertexColors = true; m.rotation.x = -Math.PI/2; m.scale.y = side;
  const hold = new THREE.Group(); hold.add(m); hold.position.set(pos.x, ground(pos.x,pos.z) + (pos.y || 0) + y, pos.z); hold.rotation.order = 'YXZ'; hold.rotation.set(0, face, tilt);
  add(hold, life, k => { m.rotation.z = -Math.PI/2 - side*sweep/2 + side*(k - .5)*1.6; m.material.opacity = 1 - k*k; });
}
function flash(x, y, z, color, size, life = .3){ const s = glow(color, size); s.position.set(x, y, z); add(s, life, k => { s.material.opacity = 1 - k; s.scale.setScalar(size*(.6 + k)); }); }
function bolt(x, z, color){
  const g = new THREE.Group(), y0 = ground(x,z); let prev = new THREE.Vector3(x, y0 + 9, z);
  for (let i = 1; i <= 7; i++){
    const next = i === 7 ? new THREE.Vector3(x, y0 + .2, z) : new THREE.Vector3(x + (Math.random()-.5)*1.3, y0 + 9 - i*1.26, z + (Math.random()-.5)*1.3), d = next.clone().sub(prev);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, d.length(), 5), flat(color)); m.position.copy(prev).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize()); g.add(m); prev = next;
  }
  add(g, .28, k => g.children.forEach(m => m.material.opacity = (1-k)*(Math.random()*.5 + .5)));
  flash(x, y0 + 1, z, color, 3.4); ring(x, z, color, 2.2); blast(x, y0 + 1, z, color, 1.2);
}

/* ---------- os poderes ---------- */
const near = (x, z, r) => G.enemies().filter(e => !e.gone && Math.hypot(e.x-x, e.z-z) < r + e.r);
const hitAll = (x, z, r, dmg) => near(x, z, r).forEach(e => { e.bigHit = true; G.damage(e, dmg); });
const RUN = {
  giro(P, hero, dmg){
    hero.spin(.55, 2); hero.act('1H_Melee_Attack_Slice_Horizontal', .55, 1.5); G.play('swing3', .7);
    for (const [t, s] of [[0, 1], [.18, -1], [.34, 1]]) after(t, () => arc({ x:P.pos.x, y:P.y, z:P.pos.z }, P.face + t*9, 0x5ef0a0, { r:3.4, sweep:5.4, side:s, life:.3 }));
    after(.2, () => { hitAll(P.pos.x, P.pos.z, 3.6, dmg*1.6); ring(P.pos.x, P.pos.z, 0x5ef0a0, 3.8); });
  },
  presas(P, hero, dmg){
    hero.swing(.4, -1); hero.act('1H_Melee_Attack_Slice_Diagonal', .4, 1.8);
    after(.14, () => { for (const d of [-.26, 0, .26]) G.shoot({ face:P.face + d, dmg:dmg*1.2, big:false }); arc({ x:P.pos.x, y:P.y, z:P.pos.z }, P.face, 0x7ad8ff, { r:2.3 }); });
  },
  bote(P, hero, dmg){
    const face = P.face, done = new Set(); hero.act('1H_Melee_Attack_Stab', .45, 1.3); hero.swing(.45, 1); P.invul = Math.max(P.invul, .55); P.dodge = .34; G.play('dodge', .8);
    for (let i = 0; i < 9; i++) after(i*.04, () => {
      flash(P.pos.x, ground(P.pos.x,P.pos.z) + 1, P.pos.z, 0xffd666, 1.8, .35); G.dust.puff(P.pos.x, P.pos.z, 2, .3, .14);
      for (const e of near(P.pos.x, P.pos.z, 1.6)) if (!done.has(e)){ done.add(e); e.bigHit = true; G.damage(e, dmg*1.9); }
    });
    after(.36, () => arc({ x:P.pos.x, y:P.y, z:P.pos.z }, face, 0xffd666, { r:2.8, sweep:3.2 }));
  },
  queda(P, hero, dmg){
    P.vy = 11.5; P.y = Math.max(P.y, .01); hero.jump(); hero.spin(.75, 1); P.invul = Math.max(P.invul, 1.1); G.play('jump', .6);
    P.land = () => { hitAll(P.pos.x, P.pos.z, 5, dmg*2.5); for (const [t, r, c] of [[0, 5.2, 0xff8a4c], [.08, 3.6, 0xffd666], [.16, 6.2, 0xff5a1c]]) after(t, () => ring(P.pos.x, P.pos.z, c, r, .55));
      flash(P.pos.x, ground(P.pos.x,P.pos.z) + .8, P.pos.z, 0xff8a4c, 7, .4); vortex(P.pos.x, ground(P.pos.x,P.pos.z), P.pos.z, 4.5); G.dust.puff(P.pos.x, P.pos.z, 20, 2, .3); G.shake(.6); G.play('boom', .9); };
  },
  lenda(P, hero, dmg){
    hero.spin(.7, 2); hero.act('Spellcast_Shoot', .7, 1.2); G.play('boom', .9); greyFlash(300);
    after(.25, () => { hitAll(P.pos.x, P.pos.z, 7, dmg*3); for (const [t, r] of [[0, 7], [.1, 5], [.2, 8.5]]) after(t, () => ring(P.pos.x, P.pos.z, 0xffd23e, r, .6));
      vortex(P.pos.x, ground(P.pos.x,P.pos.z), P.pos.z, 6); G.shake(.6); });
  },
  olhos(P, hero, dmg){
    hero.act('Spellcast_Shoot', .7, 1.1); G.play('cast', .9, .7); greyFlash(600); ring(P.pos.x, P.pos.z, 0xc07bff, 12, .7);
    const targets = near(P.pos.x, P.pos.z, 12).sort((a,b) => Math.hypot(a.x-P.pos.x, a.z-P.pos.z) - Math.hypot(b.x-P.pos.x, b.z-P.pos.z)).slice(0, 6);
    for (let i = 0; i < 6; i++) after(.25 + i*.12, () => {
      const e = targets[i % Math.max(1, targets.length)];
      if (e){ bolt(e.x, e.z, 0xc07bff); if (!e.gone){ e.bigHit = true; G.damage(e, dmg*(targets.length > 2 ? 2.2 : 2.8)*(i >= targets.length ? .5 : 1)); } }
      else { const a = i*1.05; bolt(P.pos.x + Math.sin(a)*4, P.pos.z + Math.cos(a)*4, 0xc07bff); }
      G.play('crit', .6); G.shake(.2);
    });
  },
};
// ---------- barra de baixo: 8 espaços que o jogador monta ---------- */
export const BAR_SIZE = 8;
const DEFAULT_BAR = [...SKILLS.filter(k => k.lv < 100).map(k => k.id), 'pot:heal', 'pot:speed', 'pet'];
export const barSlots = () => { if (!Array.isArray(data.bar)) data.bar = [...DEFAULT_BAR]; while (data.bar.length < BAR_SIZE) data.bar.push(null); return data.bar; };
// o que dá para colocar na barra
export function barChoices(){
  return [...SKILLS.map(k => barThing(k.id)), ...Object.keys(G.POTS).map(k => barThing('pot:' + k)), barThing('pet'), barThing('mount')];
}
export function barThing(id){
  if (!id) return null;
  const skill = SKILLS.find(k => k.id === id);
  if (skill) return { id, nome:skill.nome, cor:skill.cor, svg:skill.ico, skill };
  if (id.startsWith('pot:')){ const k = id.slice(4), p = G.POTS[k]; return p ? { id, nome:p.nome, cor:'#ff6b7d', img:G.potImg(k), count:G.potCount(k) } : null; }
  if (id === 'pet') return { id, nome:'Pet: atacar / voltar', cor:'#ffd666', svg:'pet' };
  const p = PET_POWERS.find(k => k[0] === id); if (p) return { id, nome:p[1], svg:p[2], cor:p[3], pet:true };
  if (id === 'mount') return { id, nome:'Montar / descer', cor:'#c07bff', svg:'boots' };
  return null;
}
// montado, os espaços de poder viram os do pet; poções, pet e montar continuam
const PET_POWERS = [['pet:golpe','Golpe do pet','strike','#ffd666'], ['pet:especial','Especial do pet','fire','#ff8a4c'], ['pet:rugido','Rugido (atordoa)','bolt','#c07bff']];
function view(){
  const bar = barSlots(); if (!G.riding()) return bar; let n = 0;
  return bar.map(id => !id || SKILLS.some(k => k.id === id) ? PET_POWERS[n++]?.[0] || null : id);
}
export function useSkill(i){
  const id = view()[i], t = barThing(id); if (!t || !G.canAct()) return;
  if (t.pet){ if (cool[id] > 0) return G.toast(`${t.nome}: ${Math.ceil(cool[id])}s`); cool[id] = G.petPower(id); return; }
  const s = t.skill; if (!s) return G.useItem(id);
  if (G.lvl() < s.lv) return G.toast(`${s.nome} libera no nível ${s.lv}`);
  if (cool[s.id] > 0) return G.toast(`${s.nome}: ${Math.ceil(cool[s.id])}s`);
  const P = G.P, hero = G.hero(); if (P.slam || P.land) return;
  if (s.id === 'queda' && P.y > 0) return;
  G.stand(); G.aim(); cool[s.id] = s.cd; RUN[s.id](P, hero, G.damageBase());
}
export function updateSkills(dt){
  for (const k in cool) if (cool[k] > 0) cool[k] -= dt;
  for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0){ const [o] = later.splice(i, 1); if (!G.hero().dead) o.fn(); }
  for (let i = fx.length - 1; i >= 0; i--){ const f = fx[i]; f.life -= dt; if (f.life <= 0){ drop(f.obj); fx.splice(i, 1); } else f.step(1 - f.life/f.max); }
}
let drawn = '';
export function skillHud(){
  if (!box) return; const lv = G.lvl(), bar = view(), sign = bar.join(',');
  if (sign !== drawn){
    drawn = sign;
    box.innerHTML = bar.map((id, i) => { const t = barThing(id); return `<button class="skill${t ? '' : ' vazia'}" data-i="${i}" aria-label="${t ? t.nome : 'Espaço vazio'}" title="${t ? t.nome : ''}" style="--c:${t ? t.cor : '#555'}">${t ? (t.img ? `<img alt="" src="${t.img}">` : svg(t.svg)) : ''}<kbd></kbd><em></em><u></u></button>`; }).join('');
  }
  bar.forEach((id, i) => {
    const b = box.children[i], t = barThing(id), s = t?.skill, locked = !!s && lv < s.lv, c = s ? Math.max(0, cool[s.id] || 0) : t?.pet ? Math.max(0, cool[id] || 0) : t?.img ? Math.max(0, G.P.potCd || 0) : 0;
    const u = b.querySelector('u'), tx = locked ? 'Nv ' + s.lv : c > .05 ? String(Math.ceil(c)) : '', n = t?.img ? String(t.count) : '';
    b.classList.toggle('locked', locked); b.classList.toggle('sem', t?.img && !t.count || false); u.style.setProperty('--cd', locked ? '100%' : c ? Math.min(100, c/(s ? s.cd : t?.pet ? 14 : G.potCdMax)*100) + '%' : '0%'); if (u.textContent !== tx) u.textContent = tx;
    const em = b.querySelector('em'); if (em.textContent !== n) em.textContent = n;
    const key = G.keyLabel('sk' + (i+1)); if (b.querySelector('kbd').textContent !== key) b.querySelector('kbd').textContent = key;
  });
}
export function initSkills(ctx){
  G = ctx; box = document.getElementById('skillbar'); drawn = '';
  box.addEventListener('pointerdown', e => { const b = e.target.closest('.skill'); if (!b || G.editing()) return; e.preventDefault(); e.stopPropagation(); useSkill(+b.dataset.i); });
}
