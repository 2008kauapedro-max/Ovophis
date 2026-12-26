// Outros jogadores na tela e os clãs.
import * as THREE from 'three';
import { connect } from './net.js';
import { Hero } from './actors.js';
import { STAGES } from './snake.js';
import { makePet, PETS } from './pet.js';
import { ground } from './world.js';
import { PARTS, SKINS, HAIRS, copy } from './look.js';
import { data, save } from './save.js';

const num = (v, a, b, d = 0) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
const int = (v, max) => Math.floor(num(v, 0, max));
// nada que vem de outro aparelho é usado sem conferir
function cleanLook(l){
  const c = copy({ skin:int(l?.skin, SKINS.length-1), hair:int(l?.hair, HAIRS.length-1) });
  for (const s in PARTS) if (PARTS[s].some(p => p.id === l?.[s])) c[s] = l[s];
  for (const s of ['head','torso','arms','legs','hat','cape']) c.colors[s] = int(l?.colors?.[s], 5);
  return c;
}
const cleanClan = c => c && typeof c.id === 'string' && c.members && typeof c.members === 'object'
  ? { id:text(c.id, 24), name:text(c.name, 18), leader:text(c.leader, 24), members:Object.fromEntries(Object.entries(c.members).slice(0, 30).map(([k,v]) => [text(k,24), text(v,14)])) } : null;
const newId = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(36).padStart(2,'0')).join('');

export const players = new Map();   // id -> jogador na tela
export const status = { s:'ligando' };
let net = null, ctx = null, sendT = 0, actSeq = 0, lastAct = null, clanT = 0;

export const myClan = () => data.clan;
export const isLeader = () => data.clan?.leader === data.id;
export const tag = name => name ? `[${name.slice(0,4).toUpperCase()}] ` : '';

export function start(c){
  ctx = c; data.id ||= newId(); save();
  const code = text(new URLSearchParams(location.search).get('sala'), 20).replace(/[^\w-]/g, '');
  net = connect({ room:'ovophis-jogo-7f3a-' + (code || 'geral'), onMessage:receive, onLeave:remove, onStatus:s => { status.s = s; ctx.changed(); } });
  // o boneco repete nos outros aparelhos o golpe que você deu
  const act = ctx.hero().constructor.prototype.act;
  ctx.hero().constructor.prototype.act = function(name, time, speed){ if (this === ctx.hero()){ lastAct = [++actSeq, name, time, speed]; sendT = 0; } return act.call(this, name, time, speed); };
}

function remove(id){
  if (id === null){ for (const k of [...players.keys()]) remove(k); return; }
  const p = players.get(id); if (!p) return;
  p.hero.dispose(); p.snake.dispose(); p.label.remove(); players.delete(id); ctx.changed();
}

function receive(m){
  const from = text(m.from, 24); if (!from || from === data.id) return;
  if (m.t === 'eu') return state(from, m);
  if (m.t === 'tchau') return remove(from);
  const clan = data.clan, p = players.get(from);
  if (m.to && m.to !== data.id) return;
  if (m.to && p && ['amizade','amigo','grupo','grupo-ok','grupo-sai','abate','masmorra'].includes(m.t)) return ctx.party(from, p.name, m);
  if (m.t === 'convite' && m.to){ const c = cleanClan(m.clan); if (c && c.leader === from && !clan) ctx.invite(c, p?.name || 'Alguém'); }
  else if (m.t === 'aceito' && m.to && isLeader() && m.clanId === clan.id && p?.invited){ clan.members[from] = p.name; p.invited = false; publish(); ctx.toast(`${p.name} entrou no clã`); }
  else if (m.t === 'sai' && m.to && isLeader() && m.clanId === clan.id && clan.members[from]){ const n = clan.members[from]; delete clan.members[from]; publish(); ctx.toast(`${n} saiu do clã`); }
  else if (m.t === 'clan'){   // o líder manda a lista atual
    const c = cleanClan(m.clan); if (!clan || !c || c.id !== clan.id || from !== clan.leader) return;
    if (!c.members[data.id]){ data.clan = null; ctx.toast('Você não está mais no clã'); }
    else data.clan = c;
    save(); ctx.changed();
  }
}

function state(id, m){
  let p = players.get(id);
  const look = cleanLook(m.look), key = JSON.stringify(look), stage = int(m.st, STAGES.length-1);
  if (!p){
    if (players.size >= 15) return;
    p = { id, x:num(m.x,-210,210), z:num(m.z,-210,210), seq:0, label:ctx.makeLabel('', false, '#9fe8ff'), snake:null, hero:null };
    players.set(id, p);
  }
  if (p.key !== key){ p.hero?.dispose(); p.hero = new Hero(look, 0, 2.1); p.hero.group.position.set(p.x, ground(p.x,p.z), p.z); ctx.scene.add(p.hero.group); p.key = key; }
  const kind = PETS[m.pk] ? m.pk : 'cobra';
  if (p.st !== stage + kind){ p.snake?.dispose(); p.snake = makePet(kind, stage); p.snake.solid = ctx.solid(); p.snake.place(p.x+1.4, p.z+1); ctx.scene.add(p.snake.group); p.st = stage + kind; }
  const isNew = !p.name;
  Object.assign(p, { name:text(m.name, 14) || 'Jogador', lv:int(m.lv, 100), tx:num(m.x,-210,210), tz:num(m.z,-210,210), y:num(m.y,0,5), face:num(m.f,-1e4,1e4),
    speed:num(m.v,0,20), guard:!!m.g, dead:!!m.d, clanId:text(m.cid, 24), clanName:text(m.cn, 18), seen:performance.now() });
  p.label.textContent = `${tag(p.clanName)}${p.name} · Nv ${p.lv}`;
  if (p.dead && !p.hero.dead) p.hero.die(); else if (!p.dead && p.hero.dead) p.hero.revive();
  const a = m.act;
  if (Array.isArray(a) && a[0] !== p.seq){ if (!isNew && p.hero.actions[a[1]]) p.hero.act(a[1], num(a[2],0,2,.4), num(a[3],.2,3,1)); p.seq = a[0]; }
  // o líder saiu do clã ou desfez: quem era membro fica sem clã
  if (data.clan && id === data.clan.leader && p.clanId !== data.clan.id){ data.clan = null; save(); ctx.toast('O clã foi desfeito'); }
  if (isLeader() && data.clan.members[id]){
    if (p.clanId !== data.clan.id && p.clanId) { delete data.clan.members[id]; save(); }   // entrou em outro
    else data.clan.members[id] = p.name;
  }
  if (isNew){ ctx.toast(`${p.name} entrou no jogo`); publish(); sendT = 0; ctx.changed(); }
}

function publish(){ if (isLeader()){ save(); net.send({ t:'clan', from:data.id, clan:data.clan }); } ctx.changed(); }

export function createClan(name){
  const n = text(name, 18); if (n.length < 3) return false;
  data.clan = { id:newId(), name:n, leader:data.id, members:{ [data.id]:data.name } }; save(); ctx.changed(); return true;
}
export function invite(id){ const p = players.get(id); if (!p || !isLeader()) return; p.invited = true; net.send({ t:'convite', from:data.id, to:id, clan:data.clan }); }
export function accept(clan){ data.clan = clan; data.clan.members[data.id] = data.name; save(); net.send({ t:'aceito', from:data.id, to:clan.leader, clanId:clan.id }); ctx.changed(); }
export function kick(id){ if (!isLeader() || id === data.id) return; delete data.clan.members[id]; publish(); }
export function leaveClan(){
  if (!data.clan) return;
  if (!isLeader()) net.send({ t:'sai', from:data.id, to:data.clan.leader, clanId:data.clan.id });
  data.clan = null; save(); ctx.changed();
}

export const send = (to, t, extra) => net?.send(Object.assign({}, extra, { t, from:data.id, to }));
export function update(dt, t, me){
  if (!net) return;
  if ((sendT -= dt) <= 0){ sendT = .1;
    net.send({ t:'eu', from:data.id, name:data.name, x:+me.x.toFixed(2), z:+me.z.toFixed(2), y:+me.y.toFixed(2), f:+me.face.toFixed(2), v:+me.speed.toFixed(1),
      g:me.guard, d:me.dead, lv:me.lv, st:me.stage, pk:data.petKind, look:data.look, act:lastAct, cid:data.clan?.id || '', cn:data.clan?.name || '' }); }
  if ((clanT -= dt) <= 0){ clanT = 3; if (isLeader() && players.size) net.send({ t:'clan', from:data.id, clan:data.clan }); }
  for (const p of players.values()){
    const k = Math.min(1, dt*10), far = Math.hypot(p.tx-p.x, p.tz-p.z) > 12;
    if (far){ p.x = p.tx; p.z = p.tz; p.snake.place(p.x+1.4, p.z+1); } else { p.x += (p.tx-p.x)*k; p.z += (p.tz-p.z)*k; }
    const near = Math.hypot(p.x-me.x, p.z-me.z) < 70; p.hero.group.visible = p.snake.group.visible = near; if (!near) continue;
    const g = p.hero.group, turn = Math.atan2(Math.sin(p.face-g.rotation.y), Math.cos(p.face-g.rotation.y));
    g.rotation.y += turn*Math.min(1, dt*12); g.position.set(p.x, ground(p.x,p.z) + p.y, p.z);
    p.hero.guard(p.guard); p.hero.move(p.speed); p.hero.update(dt);
    p.snake.update(dt, t, { x:p.x, y:0, z:p.z }, p.face);
  }
}
