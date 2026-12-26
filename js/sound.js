// Efeitos sonoros (gerados com o earshot, MIT). Carregam no primeiro toque, para não pesar a abertura.
import { data } from './save.js';

const NAMES = 'step1 stepg steps stepn jump land dodge swing1 swing2 swing3 hit crit die cast boom hurt block snake skill coin pickup essence drink levelup evolve chest egg click open lose win invite roar growl howl owl wind windsnow'.split(' ');
let ctx = null, master = null;
const buffers = {}, last = {}, loops = {};

function start(){
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);   // vários golpes juntos não estouram
  for (const n of NAMES) fetch(`assets/s/${n}.mp3`).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => buffers[n] = b).catch(() => {});
}
for (const t of ['pointerdown','keydown','touchend']) addEventListener(t, start, { capture:true, passive:true });

function source(name, vol){
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[name]; g.gain.value = vol; s.connect(g).connect(master); return { s, g };
}
// vol: 0 a 1 · rate: velocidade (muda o tom) · wait: atraso em segundos
export function play(name, vol = .6, rate = 1, wait = 0){
  if (!data.sound || !ctx || !buffers[name] || vol < .02) return;
  const now = ctx.currentTime; if (now - (last[name] || -1) < .04) return; last[name] = now;
  const { s } = source(name, vol); s.playbackRate.value = rate*(.94 + Math.random()*.12); s.start(now + wait);
}
// som de fundo que vai e volta suave
export function ambient(name, vol){
  if (!ctx || !buffers[name]) return;
  const want = data.sound ? vol : 0;
  let l = loops[name];
  if (!l){ if (!want) return; l = loops[name] = source(name, 0); l.s.loop = true; l.s.loopStart = .06; l.s.loopEnd = buffers[name].duration - .08; l.s.start(); }
  l.g.gain.setTargetAtTime(want, ctx.currentTime, .8);
}
