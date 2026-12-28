// Qualidade automática e painel de desenvolvedor.
import { data, save } from './save.js';

const ORDER = ['baixa','media','alta'];
const touch = matchMedia('(pointer:coarse)').matches;
// ponto de partida: só um palpite; quem manda depois é a medição
function guess(){
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return 'baixa';
  return touch ? 'baixa' : 'alta';
}
// o nível guardado pela regra antiga era pesado demais para celular: mede de novo uma vez
if (touch && data.perfV !== 2){ delete data.autoLevel; data.perfV = 2; }
export const auto = { level:ORDER.includes(data.autoLevel) ? data.autoLevel : guess(), changes:0, ceiling:touch ? 1 : 2 };
let sum = 0, n = 0, span = 0, slow = 0, fast = 0, hold = 8000;
export function autoReset(){ auto.level = guess(); auto.changes = 0; auto.ceiling = touch ? 1 : 2; sum = n = span = slow = fast = 0; hold = 8000; delete data.autoLevel; }
// ms = duração do quadro. Devolve true quando o nível mudou.
export function autoFrame(ms, cap){
  if (ms > 3000) return false;           // aba escondida ou travada de carregamento não conta
  ms = Math.min(ms, 500);
  if (hold > 0){ hold -= ms; return false; }
  sum += ms; n++; span += ms;
  if (span < 4000) return false;
  const avg = sum/n, limit = cap === 30 ? 45 : 33; sum = n = span = 0;
  slow = avg > limit ? slow + 1 : 0;
  fast = !cap && avg < 19 ? fast + 1 : 0;
  const i = ORDER.indexOf(auto.level);
  let to = null;
  // duas janelas seguidas ruins descem um degrau; subir exige muito tempo sobrando e nunca volta onde já engasgou
  if (slow >= 2 && i > 0){ to = i - 1; auto.ceiling = i - 1; }
  else if (fast >= 10 && i < auto.ceiling) to = i + 1;
  if (to === null || auto.changes >= 4) return false;
  auto.level = ORDER[to]; auto.changes++; slow = fast = 0; hold = 15000; data.autoLevel = auto.level; save();
  return true;
}

/* ---------- painel de desenvolvedor ---------- */
const forced = new URLSearchParams(location.search).get('dev') === '1';
let box = null, info = null, next = 0;
const times = [];
export function panelSetup(source){ info = source; }
export function panelFrame(ms, now){
  if (!forced && !data.dev){ if (box){ box.remove(); box = null; } return; }
  if (ms > 0 && ms < 1000){ times.push(ms); if (times.length > 600) times.shift(); }
  if (now < next || !info) return; next = now + 500;
  if (!box){ box = document.createElement('pre'); box.id = 'devpanel'; document.body.append(box); }
  const last = times.slice(-30), mean = a => a.reduce((s, v) => s + v, 0)/(a.length || 1), sorted = [...times].sort((a,b) => a-b);
  const s = info(), heap = performance.memory ? (performance.memory.usedJSHeapSize/1048576).toFixed(0) + ' MB' : 'não informado pelo navegador';
  box.textContent = [
    `FPS agora    ${(1000/(mean(last) || 1)).toFixed(0)}`,
    `FPS médio    ${(1000/(mean(times) || 1)).toFixed(0)}`,
    `Quadro       ${mean(last).toFixed(1)} ms (95%: ${(sorted[sorted.length*.95|0] || 0).toFixed(1)})`,
    `Desenhos     ${s.calls}`,
    `Triângulos   ${(s.triangles/1000).toFixed(0)} mil`,
    `Memória JS   ${heap}`,
    `Texturas     ${s.textures} (~${s.texMB} MB, estimativa)`,
    `Geometrias   ${s.geometries}`,
    `Visíveis     ${s.visible} objetos`,
    `Monstros     ${s.alive} ativos de ${s.monsters} carregados`,
    `Jogadores    ${s.near} perto de ${s.players} online`,
    `Rede         ${s.net}`,
    `Carregamento ${s.load}`,
    `Qualidade    ${s.quality}`,
  ].join('\n');
}
