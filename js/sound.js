// Efeitos sonoros (earshot, MIT; passos: gravações CC0 do pacote Impact Sounds, da Kenney). Carregam no primeiro toque, para não pesar a abertura.
import { data } from './save.js';

const NAMES = 'step0 step1 step2 step3 step4 stepg0 stepg1 stepg2 stepg3 stepg4 steps0 steps1 steps2 steps3 steps4 stepn0 stepn1 stepn2 stepn3 stepn4 jump land dodge swing1 swing2 swing3 hit crit die cast boom hurt block snake skill coin pickup essence drink levelup evolve chest egg click open lose win invite roar growl howl owl wind windsnow'.split(' ');
let ctx = null, master = null;
const buffers = {}, last = {}, loops = {};

function start(){
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);   // vários golpes juntos não estouram
  for (const n of NAMES) fetch(`assets/s/${n}.mp3`).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => buffers[n] = b).catch(() => {});
}
for (const t of ['pointerdown','keydown','touchend']) addEventListener(t, start, { capture:true, passive:true });

// cada som pertence a um grupo com volume próprio
const GROUPS = { passos:/^(step|jump|land|dodge)/, monstros:/^(roar|growl|die)/, dano:/^(hurt|block)/, golpes:/^(swing|hit|crit|cast|boom|snake|skill)/, ambiente:/^(wind|owl|howl)/ };
const level = name => (data.vol ?? 1)*(data.vols?.[Object.keys(GROUPS).find(g => GROUPS[g].test(name)) || 'menus'] ?? 1);
function source(name, vol){
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[name]; g.gain.value = vol; s.connect(g).connect(master); return { s, g };
}
// vol: 0 a 1 · rate: velocidade (muda o tom) · wait: atraso em segundos
export function play(name, vol = .6, rate = 1, wait = 0){
  if (!data.sound || !ctx || !buffers[name] || vol < .02) return;
  const now = ctx.currentTime; if (now - (last[name] || -1) < .04) return; last[name] = now;
  const { s } = source(name, vol*level(name)); s.playbackRate.value = rate*(.94 + Math.random()*.12); s.start(now + wait);
}
// passos: alterna gravações para não soar repetido
let lastStep = -1;
export function step(kind, vol){ let i = Math.random()*5|0; if (i === lastStep) i = (i+1)%5; lastStep = i; play(kind + i, vol, .96 + Math.random()*.08); }
// som de fundo que vai e volta suave
export function ambient(name, vol){
  if (!ctx || !buffers[name]) return;
  const want = data.sound ? vol*level(name) : 0;
  let l = loops[name];
  if (!l){ if (!want) return; l = loops[name] = source(name, 0); l.s.loop = true; l.s.loopStart = .06; l.s.loopEnd = buffers[name].duration - .08; l.s.start(); }
  l.g.gain.setTargetAtTime(want, ctx.currentTime, .8);
}
