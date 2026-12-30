// Missões: ficam no caderno e são opcionais. A história abre uma de cada vez; as caçadas nunca acabam.
import { data, save } from './save.js';
import { key } from './items.js';

const q = (id, title, text, type, goal, need, reward) => ({ id, title, text, type, goal, need, reward });
export const STORY = [
  q('h1','Primeira caçada','Leve seu pet para comer. Pegue a estrada que vai para o Sul (S na régua) até a floresta.','kill','slime',3,{ coins:12, xp:20 }),
  q('h2','Passos na mata','Os raptores estão rondando a cidade.','kill','lobo',4,{ coins:20, xp:35, item:key('espada',0,1) }),
  q('h3','Coaxos','Limpe o caminho dos sapos venenosos.','kill','aranha',5,{ coins:28, xp:60, item:key('elmo',1,0) }),
  q('h4','Pet forte','Alimente seu pet até o nível 6.','level','',6,{ coins:48, item:key('peitoral',1,1) }),
  q('h5','O Rei Cogumelo','Derrote o Rei Cogumelo.','kill','ent',1,{ coins:100, xp:150, item:key('cajado',2,2) }),
  q('h5b','Primeira masmorra','Entre na caverna verde da floresta e derrote o chefe da Cripta da Mata.','dungeon','mata',1,{ coins:120, xp:220, item:key('anel',2,2) }),
  q('h6','Areia quente','Siga para o Leste (L na régua) até o Deserto Dourado.','reach','deserto',1,{ coins:32, xp:80 }),
  q('h7','Ferrões','Cace escorpiões no deserto.','kill','escorp',6,{ coins:64, xp:180, item:key('escudo',3,1) }),
  q('h8','A Lula','Derrote a Lula das Dunas.','kill','verme',1,{ coins:160, xp:350, item:key('sabre',3,2) }),
  q('h9','Frio de rachar','Cace gárgulas de gelo nas Montanhas Geladas.','kill','lobogelo',6,{ coins:104, xp:320, item:key('bota',4,1) }),
  q('h10','Pegadas gigantes','Derrote o Yeti.','kill','yeti',1,{ coins:280, xp:700, item:key('machado',6,2) }),
  q('h11','Vale da Lava','Enfrente os Golens de Lava.','kill','golemlava',5,{ coins:240, xp:800, item:key('amuleto',6,2) }),
  q('h12','O Rei','Derrote o Rei da Lava.','kill','chefe',1,{ coins:600, xp:1500, item:key('coroa',8,3) }),
  q('h13','O Colosso','O maior de todos dorme nas montanhas.','kill','colosso',1,{ coins:1200, xp:3000, item:key('espadao',9,4) }),
];
const HUNTS = [['slime','Gosmas',1],['lobo','Raptores',1],['aranha','Sapos',3],['escorp','Caveiras',8],['esq','Esqueletos',8],['lobogelo','Gárgulas',12],['golemgelo','Yetis jovens',12],['guer','Guerreiros ossudos',16],['morcego','Diabretes',16],['brejo','Monstros do brejo',6]];

const state = () => data.quests ||= { story:0, active:{}, done:0, seed:1, pinned:'' };
// três caçadas oferecidas, conforme o seu nível
function hunts(lv){
  const s = state(), pool = HUNTS.filter(h => h[2] <= lv + 1);
  return [0,1,2].slice(0, pool.length).map(i => { const n = (s.seed + i) % pool.length, [type, nome] = pool[n], need = 5 + (s.seed + i) % 4;
    return q(`c${s.seed}-${i}`, `Caçada: ${nome}`, `Derrote ${need} ${nome.toLowerCase()}.`, 'kill', type, need, { coins:Math.round(need*(2 + lv*.4)), xp:need*(3 + Math.round(lv*1.5)) }); });
}
export function offered(lv){
  const s = state(), list = [];
  if (STORY[s.story] && !s.active[STORY[s.story].id]) list.push(STORY[s.story]);
  for (const h of hunts(lv)) if (!s.active[h.id]) list.push(h);
  return list;
}
export const active = () => Object.values(state().active);
export const isReady = m => m.have >= m.need;
export const pinned = () => { const s = state(); return s.active[s.pinned] || active()[0] || null; };
export const pin = id => { state().pinned = id; save(); };
// em grupo a missão pede mais e paga o dobro
export function accept(m, group){
  const s = state(); if (active().length >= 4) return false;
  const a = s.active[m.id] = Object.assign({ have:0 }, m);
  if (group && a.type === 'kill'){ a.group = true; a.title = '👥 ' + a.title; if (a.need > 1) a.need = Math.ceil(a.need*1.6); a.reward = Object.assign({}, a.reward, { coins:a.reward.coins*2, xp:Math.round((a.reward.xp || 0)*1.6) }); a.text += ` (em grupo: ${a.need})`; }
  s.pinned = m.id; save(); return true;
}
export function drop(id){ delete state().active[id]; save(); }
/* ---------- missão dividida com o grupo ---------- */
// marca como do grupo e devolve o que mandar pro amigo (missão de nível do pet é de cada um)
export function share(id){
  const m = state().active[id]; if (!m || m.type === 'level' || isReady(m)) return null;
  m.group = true; if (!m.title.startsWith('👥')) m.title = '👥 ' + m.title; save();
  return { id:m.id.replace(/^g:/, ''), goal:m.goal, need:m.need, have:m.have };
}
// monta a missão a partir das listas daqui: do amigo só vêm o número dela e o andamento (nunca o prêmio)
export function incoming(o, lv){
  const s = state(); if (!o || typeof o.id !== 'string') return null;
  const i = STORY.findIndex(x => x.id === o.id); let m;
  if (i >= 0){ m = Object.assign({}, STORY[i]); if (i < s.story) m.reward = { coins:Math.round(m.reward.coins/2) }; }   // já fez: ajuda e ganha metade
  else {
    const h = HUNTS.find(h => h[0] === o.goal); if (!h || !/^c\d+-\d$/.test(o.id)) return null;
    const need = Math.max(1, Math.min(20, o.need|0));
    m = q('g:' + o.id, `Caçada: ${h[1]}`, '', 'kill', h[0], need, { coins:Math.round(need*(2 + lv*.4)*1.25), xp:need*(3 + Math.round(lv*1.5)) });
  }
  if (m.type === 'level') return null;
  m.need = m.type === 'kill' ? Math.max(1, Math.min(60, o.need|0 || m.need)) : m.need;
  m.text = i >= 0 ? m.text : `Derrote ${m.need} ${m.title.replace('Caçada: ', '').toLowerCase()}.`;
  m.title = '👥 ' + m.title; m.have = Math.max(0, Math.min(m.need - 1, o.have|0)); m.group = true;
  return m;
}
export function join(m){
  const s = state(), mine = s.active[m.id];
  if (mine){ mine.group = true; mine.need = m.need; mine.have = Math.min(m.need, Math.max(mine.have, m.have)); if (!mine.title.startsWith('👥')) mine.title = '👥 ' + mine.title; }
  else { if (active().length >= 4) return false; s.active[m.id] = m; }
  s.pinned = m.id; save(); return true;
}
// avisa o que aconteceu no jogo; devolve as missões que acabaram de ficar prontas
export function event(type, goal, level, friend){
  const ready = [];
  for (const m of active()){
    if (m.type !== type || isReady(m) || friend && !m.group) continue;
    if (type === 'level') m.have = Math.min(m.need, level); else if (m.goal === goal) m.have++; else continue;
    if (isReady(m)) ready.push(m);
  }
  return ready;
}
export function finish(id){
  const s = state(), m = s.active[id]; if (!m || !isReady(m)) return null;
  delete s.active[id]; s.done++;
  if (id[0] === 'h'){ if (STORY[s.story]?.id === id) s.story++; }
  else if (id[0] === 'c' && !active().some(a => a.id.startsWith(`c${s.seed}-`))) s.seed++;
  save(); return m.reward;
}
