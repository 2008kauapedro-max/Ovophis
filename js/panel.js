// Telas de jogadores, clã e amigos, e a janela de conversa.
import * as social from './social.js';
import { data } from './save.js';
import { svg } from './icons.js';

const $ = id => document.getElementById(id);
let ui = null;   // o que o jogo empresta: el, btn, chips, openModal, closeModal, toast, party, addFriend, ask
const view = { tab:'jogadores', open:null, creating:{ color:'#8b52d9', emblem:'cobra', name:'', motto:'' }, confirm:'' };
const COLORS = ['#8b52d9','#3b7be0','#19b8c4','#2fa35a','#d9b12c','#e8702a','#d9443c','#e0559f','#f2f2f2','#3a3a48'];
const ROLE = { lider:['Líder','crown'], adm:['ADM','round'], membro:['Membro','people'] };
export const initPanel = x => ui = x;

const H = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const icon = (name, cls = 'mini-ico') => { const t = document.createElement('template'); t.innerHTML = svg(name, cls); return t.content.firstChild; };
// ação perigosa pede um segundo toque
function danger(key, label, fn){
  return ui.btn(view.confirm === key ? 'Confirmar?' : label, () => { if (view.confirm !== key){ view.confirm = key; return render(); } view.confirm = ''; fn(); render(); }, 'danger');
}
function banner(c, extra){
  const b = H('div', 'banner', H('div', 'emblem', icon(c.emblem, 'ico')), H('div', 'grow', H('b', '', c.name), H('small', '', c.motto || 'Sem recado do clã'), extra));
  b.style.setProperty('--clan', c.color); return b;
}
function appearance(c, onChange){
  const box = H('div', 'stack');
  const name = H('input'); name.maxLength = 18; name.placeholder = 'Nome do clã'; name.value = c.name; name.id = 'in-clan'; // na criação só guarda; depois de criado, aplica um instante depois para não engolir o toque no botão seguinte
  const later = (k, input) => { input.onchange = () => { if (data.clan) setTimeout(() => onChange({ [k]:input.value }), 250); };
    input.oninput = () => { if (data.clan) return; view.creating[k] = input.value; const t = document.querySelector(k === 'name' ? '#m-body .banner b' : '#m-body .banner small'); if (t) t.textContent = input.value || (k === 'name' ? 'Seu clã' : 'Sem recado do clã'); }; };
  later('name', name);
  const motto = H('input'); motto.maxLength = 60; motto.placeholder = 'Recado do clã (aparece para todos)'; motto.value = c.motto; later('motto', motto);
  const colors = H('div', 'swatches', ...COLORS.map(col => { const b = ui.btn('', () => onChange({ color:col }), 'sw' + (c.color === col ? ' on' : '')); b.style.background = col; b.setAttribute('aria-label', 'Cor'); return b; }));
  const any = H('input'); any.type = 'color'; any.value = c.color; any.onchange = () => onChange({ color:any.value }); colors.append(any);
  const emblems = H('div', 'emblems', ...social.EMBLEMS.map(e => { const b = ui.btn('', () => onChange({ emblem:e }), c.emblem === e ? 'on' : ''); b.append(icon(e, 'ico')); b.setAttribute('aria-label', e); return b; }));
  box.append(H('p', 'note', 'Nome e recado'), name, motto, H('p', 'note', 'Cor (o último quadrado abre qualquer cor)'), colors, H('p', 'note', 'Emblema'), emblems);
  return box;
}

function friendButtons(id, name){
  const out = [];
  if (!data.friends?.[id]) out.push(ui.btn('+ Amigo', () => { ui.addRequest(id); ui.toast('Pedido enviado'); }));
  out.push(ui.party.has(id) ? ui.btn('Sair do grupo', () => { ui.leaveParty(); render(); }) : ui.btn('Chamar pra missão', () => { ui.invitePartner(id); ui.toast('Convite enviado'); }, 'primary'));
  return out;
}
function copyLink(){ navigator.clipboard?.writeText(location.href).then(() => ui.toast('Link copiado'), () => ui.toast(location.href)) ?? ui.toast(location.href); }
function roomBox(b){
  const code = social.room();
  b.append(H('h3', '', code ? `Sala ${code}` : 'Sala pública'), H('p', 'note', code ? 'Só entra quem tiver o código ou o link.' : 'Todo mundo que abre o link cai aqui.'));
  const go = c => { social.join(c); render(); };
  if (code) b.append(ui.btn('Copiar link da sala', copyLink, 'primary'), ui.btn('Voltar pra sala pública', () => go('')));
  else b.append(ui.btn('Criar sala só minha', () => { go(social.newRoomCode()); copyLink(); }, 'primary'));
  const input = H('input'); input.maxLength = 20; input.placeholder = 'Código de um amigo'; input.id = 'in-room';
  b.append(H('div', 'item player', input, ui.btn('Entrar', () => { if (input.value.trim().length < 4) return ui.toast('Digite o código'); go(input.value); })), H('h3', '', 'Quem está aqui'));
}
function playersTab(b){
  const here = [...social.players.values()], clan = social.myClan();
  b.append(H('p', 'note', social.status.s === 'sem' ? 'Sem conexão agora. Tentando de novo…' : `${here.length + 1} nesta sala.`));
  roomBox(b);
  for (const p of here){
    const r = H('div', 'item player', H('span', '', `${data.friends?.[p.id] ? '⭐ ' : ''}${social.tag(p.clanName)}${p.name} · Nv ${p.lv}`), ...friendButtons(p.id, p.name),
      ui.btn('Conversar', () => openChat('p', p.id)));
    if (clan && social.isStaff() && clan.members[p.id] === undefined && !clan.banned[p.id]) r.append(ui.btn(p.invited ? 'Convidado' : 'Chamar pro clã', () => { social.invite(p.id); render(); }));
    r.append(ui.btn(social.isBlocked(p.id) ? 'Desbloquear' : 'Bloquear', () => { social.toggleBlock(p.id, p.name); render(); }));
    b.append(r);
  }
}
function friendsTab(b){
  const friends = Object.entries(data.friends || {}), blocked = Object.entries(data.blocked || {});
  const others = [...social.players.values()].filter(p => !data.friends?.[p.id]);
  b.append(H('h3', '', 'Adicionar amigo'));
  if (others.length) for (const p of others) b.append(H('div', 'item player', H('span', '', `${p.name} · Nv ${p.lv}`), ui.btn('+ Amigo', () => { ui.addRequest(p.id); ui.toast('Pedido enviado. A pessoa precisa aceitar.'); }, 'primary')));
  else b.append(H('p', 'note', social.status.s === 'sem' ? 'Sem conexão agora. Tentando de novo…' : 'Ninguém novo na sua sala agora. Mande o link pra pessoa: quando ela entrar, aparece aqui com o botão “+ Amigo”.'));
  b.append(ui.btn('Copiar link de convite', copyLink));
  b.append(H('h3', '', 'Seus amigos'));
  if (!friends.length) b.append(H('p', 'note', 'Você ainda não tem amigos.'));
  for (const [id, name] of friends){
    const on = social.players.has(id);
    b.append(H('div', 'item player', H('span', '', `${on ? '🟢' : '⚪'} ${name}`), on && ui.btn('Conversar', () => openChat('p', id)), ...(on ? friendButtons(id, name) : []),
      danger('am' + id, 'Remover', () => { delete data.friends[id]; })));
  }
  if (blocked.length){ b.append(H('h3', '', 'Bloqueados por você')); for (const [id, name] of blocked) b.append(H('div', 'item player', H('span', '', name), ui.btn('Desbloquear', () => { social.toggleBlock(id, name); render(); }))); }
}
function member(id, name){
  const c = social.myClan(), r = social.role(id), me = id === data.id, on = me || social.players.has(id), muted = social.mutedUntil(id);
  const row = H('div', 'member ' + r, H('div', 'who', icon(ROLE[r][1]), H('span', 'grow', `${on ? '🟢' : '⚪'} ${name}${me ? ' (você)' : ''}`), muted ? H('em', '', 'silenciado') : null, H('i', 'badge', ROLE[r][0])));
  if (social.canManage(id)) row.querySelector('.who').append(ui.btn(view.open === id ? '▲' : '⚙', () => { view.open = view.open === id ? null : id; view.confirm = ''; render(); }));
  if (view.open === id && social.canManage(id)){
    const acts = H('div', 'acts');
    if (social.isLeader()) acts.append(ui.btn(r === 'adm' ? 'Tirar ADM' : '⬆ Tornar ADM', () => { social.promote(id, r !== 'adm'); render(); }, 'primary'));
    if (muted) acts.append(ui.btn('Liberar no chat', () => { social.mute(id, 0); render(); }));
    else for (const [label, ms] of [['Silenciar 10 min', 6e5], ['Silenciar 1 h', 36e5], ['Silenciar sempre', 9e15]]) acts.append(ui.btn(label, () => { social.mute(id, ms); render(); }));
    acts.append(danger('ex' + id, 'Expulsar', () => social.kick(id)), danger('bl' + id, 'Bloquear do clã', () => social.ban(id)));
    if (social.isLeader()) acts.append(danger('li' + id, 'Passar liderança', () => social.transfer(id)));
    row.append(acts);
  }
  return row;
}
function clanTab(b){
  const c = social.myClan();
  if (!c){
    const n = view.creating;
    b.append(banner({ ...n, name:n.name || 'Seu clã' }, H('small', '', 'Prévia')), appearance(n, ch => { Object.assign(n, ch); render(); }),
      ui.btn('Criar clã', () => { if (!social.createClan(n.name, n)) return ui.toast('O nome precisa de pelo menos 3 letras'); view.sub = 'membros'; render(); }, 'primary big'));
    return;
  }
  const total = Object.keys(c.members).length, on = 1 + Object.keys(c.members).filter(id => social.players.has(id)).length;
  b.append(banner(c, H('small', '', `${total} membro(s) · ${on} online · você é ${ROLE[social.role(data.id) || 'membro'][0]}`)));
  const subs = H('div', 'chips'), list = [['membros','Membros'], ...(social.isStaff() ? [['aparencia','Aparência'], ['bloqueados','Bloqueados']] : [])];
  if (!list.some(s => s[0] === view.sub)) view.sub = 'membros';
  ui.chips(subs, list, view.sub, k => { view.sub = k; render(); }); b.append(subs);
  if (view.sub === 'aparencia') b.append(appearance(c, ch => { social.editClan(ch); render(); }));
  else if (view.sub === 'bloqueados'){
    const l = Object.entries(c.banned); if (!l.length) b.append(H('p', 'note', 'Ninguém bloqueado.'));
    for (const [id, name] of l) b.append(H('div', 'item player', H('span', '', name), ui.btn('Desbloquear', () => { social.unban(id); render(); })));
  } else {
    const rank = { lider:0, adm:1, membro:2 };
    for (const [id, name] of Object.entries(c.members).sort((a,z) => rank[social.role(a[0])] - rank[social.role(z[0])])) b.append(member(id, name));
    b.append(ui.btn('Abrir chat do clã', () => openChat('c'), 'primary'), danger('sair', social.isLeader() ? 'Desfazer clã' : 'Sair do clã', () => social.leaveClan()));
  }
}
function render(){
  ui.openModal('Jogadores e clã', b => {
    const tabs = H('div', 'chips tabs'); ui.chips(tabs, [['jogadores','Jogadores'], ['cla','Clã'], ['amigos','Amigos']], view.tab, k => { view.tab = k; view.confirm = ''; render(); });
    b.append(tabs); ({ jogadores:playersTab, cla:clanTab, amigos:friendsTab })[view.tab](b);
  });
  ui.social(true);
}
export const openSocial = () => { view.confirm = ''; render(); };
export const refreshSocial = () => { if (document.activeElement?.tagName !== 'INPUT') render(); };

/* ---------- conversa ---------- */
const talk = { ch:'g', peer:null }, unread = { g:0, c:0, p:{} };
const QUICK = ['Oi!', 'Bora missão?', 'Me ajuda aqui!', 'Vamos na masmorra?', 'GG', 'Já volto'];
export const chatOpen = () => !$('chat').classList.contains('hidden');
const total = () => unread.g*0 + unread.c + Object.values(unread.p).reduce((a, n) => a + n, 0);
function badge(){ const n = total(); $('s-chat').textContent = n > 9 ? '9+' : n; $('s-chat').classList.toggle('hidden', !n); }
export function openChat(ch = talk.ch, peer = talk.peer){
  talk.ch = ch; talk.peer = peer; ui.closeModal(); $('chat').classList.remove('hidden'); $('feed').replaceChildren(); draw();
}
export function closeChat(){ $('c-in').blur(); $('chat').classList.add('hidden'); }
function draw(){
  if (talk.ch === 'c' && !social.myClan()) talk.ch = 'g';
  if (talk.ch !== 'p') unread[talk.ch] = 0; else if (talk.peer) unread.p[talk.peer] = 0;
  badge();
  const n = Object.values(unread.p).reduce((a, x) => a + x, 0);
  ui.chips($('c-tabs'), [['g','Global'], ...(social.myClan() ? [['c', 'Clã' + (unread.c ? ` (${unread.c})` : '')]] : []), ['p', 'Amigos' + (n ? ` (${n})` : '')]], talk.ch, k => { talk.ch = k; if (k === 'p') talk.peer = null; draw(); });
  const box = $('c-msgs'); box.replaceChildren(); const picking = talk.ch === 'p' && !talk.peer;
  if (picking){
    const ids = new Set([...Object.keys(data.friends || {}), ...Object.keys(social.chat.p)]);
    for (const id of ids){ const name = social.players.get(id)?.name || data.friends?.[id] || 'Jogador', on = social.players.has(id);
      box.append(ui.btn(`${on ? '🟢' : '⚪'} ${name}${unread.p[id] ? ` (${unread.p[id]})` : ''}`, () => { talk.peer = id; draw(); })); }
    if (!ids.size) box.append(H('p', 'note', 'Adicione um amigo no botão de jogadores para conversar em particular.'));
  } else {
    if (talk.ch === 'p') box.append(ui.btn(`‹ ${social.players.get(talk.peer)?.name || data.friends?.[talk.peer] || 'Jogador'}`, () => { talk.peer = null; draw(); }));
    const list = talk.ch === 'p' ? social.chat.p[talk.peer] || [] : social.chat[talk.ch];
    if (!list.length) box.append(H('p', 'note', 'Nenhuma mensagem ainda. As conversas não ficam guardadas.'));
    for (const m of list) box.append(line(m));
    box.scrollTop = box.scrollHeight;
  }
  const muted = talk.ch === 'c' && social.mutedUntil(data.id);
  $('c-form').classList.toggle('hidden', picking); $('c-quick').classList.toggle('hidden', picking);
  $('c-in').disabled = !!muted; $('c-in').placeholder = muted ? 'Você foi silenciado' : 'Escreva aqui…';
}
function line(m){
  const who = H('b', '', `${m.role === 'lider' ? '👑 ' : m.role === 'adm' ? '🛡 ' : ''}${m.me ? 'Você' : m.name}: `); if (m.color) who.style.color = m.color;
  return H('p', m.me ? 'me' : '', who, m.txt);
}
function send(msg){ const why = social.say(talk.ch, msg, talk.peer); if (why) ui.toast(why); return !why; }
// chegou mensagem: atualiza a janela, o contador e o resumo na tela
export function incoming(ch, peer, m){
  if (chatOpen() && talk.ch === ch && (ch !== 'p' || talk.peer === peer)) return draw();
  if (m.me) return;
  if (ch === 'p') unread.p[peer] = (unread.p[peer] || 0) + 1; else unread[ch]++;
  badge(); if (chatOpen()) return draw();
  const p = line(m); p.prepend(ch === 'c' ? '[Clã] ' : ch === 'p' ? '[Particular] ' : ''); $('feed').append(p);
  while ($('feed').children.length > 3) $('feed').firstChild.remove();
  setTimeout(() => p.remove(), 7000);
}
export function setupChat(){
  $('b-chat').insertAdjacentHTML('afterbegin', svg('chat'));
  $('b-chat').addEventListener('click', () => chatOpen() ? closeChat() : openChat());
  $('c-close').onclick = closeChat;
  $('c-form').onsubmit = e => { e.preventDefault(); if (send($('c-in').value)) $('c-in').value = ''; };
  $('c-in').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') closeChat(); if (e.key === 'Enter' && !$('c-in').value){ e.preventDefault(); closeChat(); } };
  $('c-quick').replaceChildren(...QUICK.map(q => ui.btn(q, () => send(q))), ui.btn('👋 Acenar', () => ui.wave()));
}
