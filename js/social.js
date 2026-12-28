// Outros jogadores na tela e os clãs.
import * as THREE from 'three';
import { connect } from './net.js';
import { Hero } from './actors.js';
import { STAGES } from './snake.js';
import { makePet, PETS } from './pet.js';
import { ground } from './world.js';
import { PARTS, SKINS, HAIRS, copy, part } from './look.js';
import * as Items from './items.js';
import { makeHero } from './heroi.js';
import { data, save } from './save.js';

const num = (v, a, b, d = 0) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
const int = (v, max) => Math.floor(num(v, 0, max));
// nada que vem de outro aparelho é usado sem conferir
// só aceita peças que existem, cada uma no seu lugar
function cleanEquip(e){ const out = {}; if (e && typeof e === 'object') for (const s in Items.SLOTS){ const id = typeof e[s] === 'string' && e[s].length < 40 ? e[s] : ''; if (id && Items.info(id)?.slot === s) out[s] = id; } return out; }
function cleanLook(l){
  const c = copy({ skin:int(l?.skin, SKINS.length-1), hair:int(l?.hair, HAIRS.length-1) });
  for (const s in PARTS) if (PARTS[s].some(p => p.id === l?.[s])) c[s] = l[s];
  for (const s of ['head','torso','arms','legs','boots','hat','cape','shoulder','back']) c.colors[s] = int(l?.colors?.[s], 11);
  return c;
}
export const EMBLEMS = ['cobra','lobo','leao','urso','dragao','crown','swords','round','fire','bolt','strike','skull'];
const color = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#8b52d9';
const pairs = (o, n, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, n).map(([k,v]) => [text(k,24), f(v)]));
function cleanClan(c){
  if (!c || typeof c.id !== 'string' || !c.members || typeof c.members !== 'object') return null;
  return { id:text(c.id, 24), name:text(c.name, 18) || 'Clã', leader:text(c.leader, 24), members:pairs(c.members, 40, v => text(v, 14)),
    admins:pairs(c.admins, 40, () => 1), banned:pairs(c.banned, 40, v => text(v, 14)), muted:pairs(c.muted, 40, v => num(v, 0, 9e15)),
    color:color(c.color), emblem:EMBLEMS.includes(c.emblem) ? c.emblem : 'cobra', motto:text(c.motto, 60), v:int(c.v, 1e9), end:!!c.end };
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(36).padStart(2,'0')).join('');

export const players = new Map();   // id -> jogador na tela
export const status = { s:'ligando' };
let full = 0, lastFull = '', lastMove = '', idle = 0;
export const hosting = () => status.s !== 'junto';   // sozinho ou segurando a sala: eu decido os monstros
export const stats = () => Object.assign({ role:status.s === 'sala' ? 'anfitrião' : status.s === 'junto' ? 'convidado' : status.s, up:0, down:0 }, net?.stats());
let net = null, ctx = null, sendT = 0, actSeq = 0, lastAct = null, clanT = 0;

export const myClan = () => data.clan;
export const isLeader = () => data.clan?.leader === data.id;
// líder, adm ou membro
export const role = (id, c = data.clan) => !c ? null : c.leader === id ? 'lider' : c.admins?.[id] ? 'adm' : c.members[id] !== undefined ? 'membro' : null;
export const isStaff = (id = data.id, c = data.clan) => ['lider','adm'].includes(role(id, c));
export const tag = name => name ? `[${name.slice(0,4).toUpperCase()}] ` : '';
export const mutedUntil = id => { const t = data.clan?.muted?.[id] || 0; return t > Date.now() ? t : 0; };
export const isBlocked = id => !!data.blocked?.[id];
export function toggleBlock(id, name){ data.blocked ||= {}; if (data.blocked[id]) delete data.blocked[id]; else data.blocked[id] = name; save(); ctx.changed(); }

export function start(c){
  ctx = c; data.id ||= newId(); if (data.clan) data.clan = cleanClan(data.clan); save();
  const asked = new URLSearchParams(location.search).get('sala');
  if (asked !== null){ data.room = cleanRoom(asked); save(); }
  open();
  // o boneco repete nos outros aparelhos o golpe que você deu
  const act = ctx.hero().constructor.prototype.act;
  ctx.hero().constructor.prototype.act = function(name, time, speed){ if (this === ctx.hero()){ lastAct = [++actSeq, name, time, speed]; sendT = 0; } return act.call(this, name, time, speed); };
}

/* ---------- salas ---------- */
const cleanRoom = c => String(c || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
export const room = () => data.room || '';
function open(){
  net = connect({ room:'ovophis-jogo-7f3a-v3-' + (room() || 'geral'), id:data.id, onMessage:receive, onLeave:remove, onStatus:s => { status.s = s; ctx.changed(); } });
}
export const newRoomCode = () => Array.from({ length:6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random()*31|0]).join('');
// troca de sala sem recarregar o jogo ('' = sala pública)
export function join(code){
  data.room = cleanRoom(code); save();
  const url = new URL(location.href); if (data.room) url.searchParams.set('sala', data.room); else url.searchParams.delete('sala'); history.replaceState(null, '', url);
  net?.close(); remove(null); status.s = 'ligando'; full = 0; open(); ctx.switched?.(); ctx.changed();
}

function remove(id){
  if (id === null){ for (const k of [...players.keys()]) remove(k); return; }
  const p = players.get(id); if (!p) return;
  p.hero?.dispose(); p.snake?.dispose(); p.label.remove(); players.delete(id); ctx.gone?.(id); ctx.changed();
}

/* ---------- conversa ---------- */
export const chat = { g:[], c:[], p:{} };
const lastSaid = new Map();
let mySaid = 0;
function push(ch, peer, line){ const list = ch === 'p' ? (chat.p[peer] ||= []) : chat[ch]; list.push(line); if (list.length > 60) list.shift(); ctx.chat(ch, peer, line); }
// devolve o motivo quando não dá para mandar
export function say(ch, msg, to){
  const txt = text(msg, 140); if (!txt) return '';
  if (Date.now() - mySaid < 900) return 'Espere um segundo para mandar outra';
  if (ch === 'c' && !data.clan) return 'Você não está em um clã';
  if (ch === 'c' && mutedUntil(data.id)) return 'Você está silenciado no chat do clã';
  if (ch === 'p' && !players.has(to)) return 'Essa pessoa não está online';
  if (status.s === 'sem' || status.s === 'ligando') return 'Sem conexão agora';
  mySaid = Date.now();
  net.send(Object.assign({ t:'chat', ch, txt, from:data.id }, ch === 'p' ? { to } : ch === 'c' ? { cid:data.clan.id } : {}));
  push(ch, to, { me:true, name:data.name, txt }); return '';
}
function heard(from, m){
  const p = players.get(from), ch = ['g','c','p'].includes(m.ch) ? m.ch : null; if (!p || !ch || isBlocked(from)) return;
  if (Date.now() - (lastSaid.get(from) || 0) < 600) return; lastSaid.set(from, Date.now());
  const txt = text(m.txt, 140); if (!txt) return;
  if (ch === 'c' && (!data.clan || m.cid !== data.clan.id || data.clan.members[from] === undefined || mutedUntil(from))) return;
  if (ch === 'p' && m.to !== data.id) return;
  push(ch, from, { name:p.name, txt, color:ch === 'c' ? data.clan.color : '', role:ch === 'c' ? role(from) : '' });
}

/* ---------- clã ---------- */
function receive(m){
  const from = text(m.from, 24); if (!from || from === data.id) return;
  if (m.t === 'eu') return state(from, m);
  if (m.t === 'hit') return hosting() && ctx.hit?.(players.get(from), m);
  if (m.t === 'mob' || m.t === 'mobs') return !hosting() && (!m.to || m.to === data.id) && ctx.mob?.(m);
  if (m.t === 'tchau') return remove(from);
  const clan = data.clan, p = players.get(from);
  if (m.to && m.to !== data.id) return;
  if (m.t === 'chat') return heard(from, m);
  if (isBlocked(from) && ['amizade','grupo','convite','masmorra'].includes(m.t)) return;
  if (m.to && p && ['amizade','amigo','grupo','grupo-ok','grupo-sai','grupo-lista','missao','prog','abate','masmorra','dg','dg-aqui','dghit','dgfim','reviver','reviveu'].includes(m.t)) return ctx.party(from, p.name, m);
  if (m.t === 'convite' && m.to){ const c = cleanClan(m.clan); if (c && isStaff(from, c) && !clan && !c.banned[data.id]) ctx.invite(c, p?.name || 'Alguém'); }
  else if (m.t === 'aceito' && m.to && isStaff() && m.clanId === clan.id && p?.invited && !clan.banned[from]){ clan.members[from] = p.name; p.invited = false; publish(); ctx.toast(`${p.name} entrou no clã`); }
  else if (m.t === 'sai' && isStaff() && m.clanId === clan.id && clan.members[from] !== undefined){ const n = clan.members[from]; delete clan.members[from]; delete clan.admins[from]; publish(); ctx.toast(`${n} saiu do clã`); }
  else if (m.t === 'clan'){   // o líder ou um adm manda a ficha atualizada
    const c = cleanClan(m.clan); if (!clan || !c || c.id !== clan.id || !isStaff(from) || c.v < clan.v || c.v === clan.v && from !== clan.leader) return;
    if (from !== clan.leader && c.leader !== clan.leader) return;
    if (c.end || c.members[data.id] === undefined){ data.clan = null; ctx.toast(c.end ? 'O clã foi desfeito' : 'Você não está mais no clã'); }
    else data.clan = c;
    save(); ctx.changed();
  }
}

function state(id, m){
  let p = players.get(id);
  if (!p){
    if (!m.look || players.size >= 15) return;   // espera a primeira ficha completa
    p = { id, x:num(m.x,-210,210), z:num(m.z,-210,210), seq:0, label:ctx.makeLabel('', false, '#9fe8ff'), snake:null, hero:null };
    players.set(id, p);
  }
  const isNew = !p.name;
  if (m.look){
    const look = cleanLook(m.look), eq = cleanEquip(m.eq), key = JSON.stringify([look, eq]), stage = int(m.st, STAGES.length-1);
    if (p.key !== key){ p.hero?.dispose(); p.hero = makeHero(look, eq); p.hero.group.position.set(p.x, ground(p.x,p.z), p.z); ctx.scene.add(p.hero.group); p.key = key; }
    const kind = PETS[m.pk] ? m.pk : 'cobra';
    if (p.st !== stage + kind){ p.snake?.dispose(); p.snake = makePet(kind, stage); p.snake.solid = ctx.solid(); p.snake.place(p.x+1.4, p.z+1); ctx.scene.add(p.snake.group); p.st = stage + kind; }
    Object.assign(p, { name:text(m.name, 14) || 'Jogador', lv:int(m.lv, 100000), clanId:text(m.cid, 24), clanName:text(m.cn, 18), clanColor:m.cc ? color(m.cc) : '' });
    p.label.textContent = `${tag(p.clanName)}${p.name} · Nv ${p.lv}${p.afk ? ' · AFK' : ''}`; p.label.style.color = p.clanColor || '#9fe8ff';
  }
  Object.assign(p, { tx:num(m.x,-210,210), tz:num(m.z,-210,210), y:num(m.y,0,5), face:num(m.f,-1e4,1e4),
    speed:num(m.v,0,20), guard:!!m.g, dead:!!m.d, afk:!!m.afk, pose:int(m.po, 2), seen:performance.now() });
  if (Array.isArray(m.mp)) ctx.mobPos?.(id, m.mp.slice(0, 8));
  if (p.dead && !p.hero.dead) p.hero.die(); else if (!p.dead && p.hero.dead) p.hero.revive();
  const a = m.act;
  if (Array.isArray(a) && a[0] !== p.seq){ if (!isNew && p.hero.actions[a[1]]) p.hero.act(a[1], num(a[2],0,2,.4), num(a[3],.2,3,1)); p.seq = a[0]; }
  const clan = data.clan;
  if (!m.look) return;
  if (clan && isStaff() && clan.members[id] !== undefined){
    if (p.clanId && p.clanId !== clan.id){ delete clan.members[id]; delete clan.admins[id]; publish(); }   // entrou em outro
    else clan.members[id] = p.name;
  }
  // quem foi expulso enquanto estava fora recebe a ficha nova ao voltar
  if (clan && isStaff() && p.clanId === clan.id && clan.members[id] === undefined) net.send({ t:'clan', from:data.id, to:id, clan });
  if (isNew){ ctx.toast(`${p.name} entrou no jogo`); if (isStaff() && players.size) net.send({ t:'clan', from:data.id, clan:data.clan }); sendT = 0; full = 0; ctx.joined?.(id); ctx.changed(); }
}

function publish(){ if (isStaff()){ data.clan.v++; save(); net.send({ t:'clan', from:data.id, clan:data.clan }); } ctx.changed(); }

export function createClan(name, look){
  const n = text(name, 18); if (n.length < 3) return false;
  data.clan = cleanClan(Object.assign({ id:newId(), name:n, leader:data.id, members:{ [data.id]:data.name }, v:1 }, look)); save(); ctx.changed(); return true;
}
// mudanças de aparência (líder e adm)
export function editClan(change){
  if (!isStaff()) return; const next = cleanClan(Object.assign({}, data.clan, change)); if (change.name !== undefined && text(change.name, 18).length < 3) next.name = data.clan.name;
  data.clan = next; publish();
}
// adm manda em membro comum; o líder manda em todo mundo
export const canManage = id => isStaff() && id !== data.id && role(id) !== 'lider' && (isLeader() || role(id) !== 'adm');
export function invite(id){ const p = players.get(id); if (!p || !isStaff() || data.clan.banned[id]) return; p.invited = true; net.send({ t:'convite', from:data.id, to:id, clan:data.clan }); }
export function accept(clan){ data.clan = clan; data.clan.members[data.id] = data.name; save(); net.send({ t:'aceito', from:data.id, to:[...players.values()].find(p => isStaff(p.id, clan) && p.clanId === clan.id)?.id || clan.leader, clanId:clan.id }); ctx.changed(); }
export function kick(id){ if (!canManage(id)) return; delete data.clan.members[id]; delete data.clan.admins[id]; publish(); }
export function ban(id){ if (!canManage(id)) return; const n = data.clan.members[id] ?? players.get(id)?.name ?? 'Jogador'; data.clan.banned[id] = n; delete data.clan.members[id]; delete data.clan.admins[id]; publish(); }
export function unban(id){ if (!isStaff()) return; delete data.clan.banned[id]; publish(); }
export function mute(id, ms){ if (!canManage(id)) return; if (ms) data.clan.muted[id] = Math.min(9e15, Date.now() + ms); else delete data.clan.muted[id]; publish(); }
export function promote(id, on){ if (!isLeader() || id === data.id || data.clan.members[id] === undefined) return; if (on) data.clan.admins[id] = 1; else delete data.clan.admins[id]; publish(); }
export function transfer(id){ if (!isLeader() || id === data.id || data.clan.members[id] === undefined) return; data.clan.admins[data.id] = 1; delete data.clan.admins[id]; data.clan.leader = id; publish(); }
export function leaveClan(){
  if (!data.clan) return;
  if (isLeader()){ data.clan.end = true; publish(); } else net.send({ t:'sai', from:data.id, clanId:data.clan.id });
  data.clan = null; save(); ctx.changed();
}

export const broadcast = m => net?.send(Object.assign({ from:data.id }, m));
export const send = (to, t, extra) => net?.send(Object.assign({}, extra, { t, from:data.id, to }));
export function update(dt, t, me){
  if (!net) return;
  full -= dt;
  if ((sendT -= dt) <= 0){ sendT = .1;
    const move = { t:'eu', from:data.id, x:+me.x.toFixed(2), z:+me.z.toFixed(2), y:+me.y.toFixed(2), f:+me.face.toFixed(2), v:+me.speed.toFixed(1),
      g:me.guard, d:me.dead, afk:me.afk, po:me.pose, act:lastAct };
    const mp = ctx.mine?.(); if (mp?.length) move.mp = mp;
    // a ficha (visual, nome, clã) só vai quando muda ou a cada 2 s; o resto a cada 0,1 s andando e 0,5 s parado
    const card = { name:data.name, lv:me.lv, st:me.stage, pk:data.petKind, look:data.look, eq:data.equip, cid:data.clan?.id || '', cn:data.clan?.name || '', cc:data.clan?.color || '' };
    const cardKey = JSON.stringify(card), moveKey = JSON.stringify(move), send = full <= 0 || cardKey !== lastFull;
    idle = moveKey === lastMove ? idle + .1 : 0; lastMove = moveKey;
    if (send){ full = 2; lastFull = cardKey; net.send(Object.assign(move, card)); idle = 0; }
    else if (idle === 0 || idle >= .5){ if (idle >= .5) idle = .0001; net.send(move); } }
  if ((clanT -= dt) <= 0){ clanT = 3; if (isStaff() && players.size) net.send({ t:'clan', from:data.id, clan:data.clan }); }
  for (const p of players.values()){
    if (!p.hero) continue;
    const k = Math.min(1, dt*10), far = Math.hypot(p.tx-p.x, p.tz-p.z) > 12;
    if (far){ p.x = p.tx; p.z = p.tz; p.snake.place(p.x+1.4, p.z+1); } else { p.x += (p.tx-p.x)*k; p.z += (p.tz-p.z)*k; }
    const near = Math.hypot(p.x-me.x, p.z-me.z) < 70 && (!ctx.inView || Math.hypot(p.x-me.x, p.z-me.z) < 10 || ctx.inView(p.x, p.z, 2.4)); p.hero.group.visible = p.snake.group.visible = near; if (!near) continue;
    const g = p.hero.group, turn = Math.atan2(Math.sin(p.face-g.rotation.y), Math.cos(p.face-g.rotation.y));
    g.rotation.y += turn*Math.min(1, dt*12); g.position.set(p.x, ground(p.x,p.z) + p.y, p.z);
    p.hero.guard(p.guard); p.hero.crouching = p.pose === 1; p.hero.prone = p.pose === 2; p.hero.pace = p.speed; p.hero.lean(p.pose === 2 ? 1.53 : 0, 0, dt); p.hero.move(p.pose ? 0 : p.speed); p.hero.update(dt);
    p.snake.update(dt, t, { x:p.x, y:0, z:p.z }, p.face);
  }
}
