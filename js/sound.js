// Efeitos sonoros (gravações CC0: pacotes da Kenney e do OpenGameArt). Carregam no primeiro toque, para não pesar a abertura.
import { data } from './save.js';
import { SONS, VOL, AJUSTE } from './petsom.js';

// vários arquivos por som: toca um diferente a cada vez, para não enjoar
const SETS = { hit:5, crit:5, cast:3, boom:3, block:3, hurt:3, dsquish:4, dbeast:2, dundead:3, drock:3, dboss:3 };
const NAMES = 'step0 step1 step2 step3 step4 stepg0 stepg1 stepg2 stepg3 stepg4 steps0 steps1 steps2 steps3 steps4 stepn0 stepn1 stepn2 stepn3 stepn4 jump land dodge swing1 swing2 swing3 swing10 swing11 snake skill coin pickup essence drink levelup evolve chest egg click open lose win invite roar growl howl owl wind windsnow'.split(' ')
  .concat(...Object.entries(SETS).map(([k, n]) => Array.from({ length:n }, (_, i) => k + i)));
const previous = {};
function pick(name){
  if (/^swing/.test(name) && Math.random() < .35) return 'swing1' + (Math.random()*2|0);   // de vez em quando, a lâmina cortando
  const n = SETS[name]; if (!n) return name; let i = Math.random()*n|0; if (i === previous[name]) i = (i+1)%n; return name + (previous[name] = i);
}
let ctx = null, master = null;
const buffers = {}, last = {}, loops = {};

function start(){
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  // limitador: muitos sons juntos não estouram. A saída fica baixa porque o compressor do navegador aumenta o ganho sozinho.
  master = ctx.createGain(); master.gain.value = .55;
  const limite = ctx.createDynamicsCompressor(); limite.threshold.value = -14; limite.knee.value = 4; limite.ratio.value = 20; limite.attack.value = .002; limite.release.value = .2;
  const saida = ctx.createGain(); saida.gain.value = .6;
  master.connect(limite).connect(saida).connect(ctx.destination);
  for (const n of NAMES) fetch(`assets/s/${n}.mp3`).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => buffers[n] = b).catch(() => {});
}
for (const t of ['pointerdown','keydown','touchend']) addEventListener(t, start, { capture:true, passive:true });

// cada som pertence a um grupo com volume próprio
const GROUPS = { passos:/^(step|jump|land|dodge)/, monstros:/^(roar|growl|d(squish|beast|undead|rock|boss))/, dano:/^(hurt|block)/, golpes:/^(swing|hit|crit|cast|boom|snake|skill)/, ambiente:/^(wind|owl|howl)/ };
// o ouvido não é linear: ao quadrado, metade no controle soa como metade
const geral = () => (data.vol ?? 1)**2;
const level = name => geral()*(data.vols?.[Object.keys(GROUPS).find(g => GROUPS[g].test(name)) || 'menus'] ?? 1);
function source(name, vol){
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[name]; g.gain.value = vol; s.connect(g).connect(master); return { s, g };
}
// vol: 0 a 1 · rate: velocidade (muda o tom) · wait: atraso em segundos
export function play(name, vol = .6, rate = 1, wait = 0){
  const file = pick(name);
  if (!data.sound || !ctx || !buffers[file] || vol < .02) return;
  const now = ctx.currentTime; if (now - (last[name] || -1) < .04) return; last[name] = now;
  const { s } = source(file, vol*level(name)); s.playbackRate.value = rate*(.94 + Math.random()*.12); s.start(now + wait);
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

// sons dos pets (sintetizados em petsom.js): não repete a mesma variação em seguida
const lastVar = {};
export function petSound(kind, what, vol = 1, gap = 0){
  if (!data.sound || !ctx) return;
  const list = what === 'assobio' ? SONS.assobio : SONS[kind]?.[what]; if (!list) return;
  const now = ctx.currentTime, id = kind + what; if (now - (last[id] ?? -9) < gap) return; last[id] = now;
  let i = Math.random()*list.length|0; if (i === lastVar[id]) i = (i+1) % list.length; lastVar[id] = i;
  const g = ctx.createGain(); g.gain.value = VOL[what]*(AJUSTE[kind + what + i] || 1)*vol*level('snake'); if (g.gain.value < .004) return; g.connect(master);
  list[i](ctx, g, now + .01, .92 + Math.random()*.16);
  setTimeout(() => g.disconnect(), 2000);
}

// fanfarra de subir de nível: um arpejo de sininhos; a grande (evolução) tem mais notas e um acorde no fim
export function fanfare(big){
  if (!data.sound || !ctx) return;
  const now = ctx.currentTime, vol = .16*geral()*(data.vols?.menus ?? 1); if (vol < .004) return;
  const note = (freq, at, len, v = 1, type = 'triangle') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(vol*v, now + at + .015); g.gain.exponentialRampToValueAtTime(.0005, now + at + len); o.connect(g).connect(master); o.start(now + at); o.stop(now + at + len + .05); };
  const run = big ? [523, 659, 784, 1047, 1319, 1568] : [659, 784, 1047, 1319];
  run.forEach((f, i) => { note(f, i*.085, .5); note(f*2, i*.085 + .02, .35, .25, 'sine'); });
  const end = run.length*.085; for (const f of big ? [523, 659, 784, 1047] : [1047, 1319]) note(f, end, big ? 1.6 : .8, .6);
}

// o "tlim" do parry: lâmina batendo em lâmina, feito na hora (sem arquivo)
export function clang(forte = false){
  if (!data.sound || !ctx) return;
  const now = ctx.currentTime, vol = .3*geral()*(data.vols?.golpes ?? 1); if (vol < .004) return;
  const note = (f, len, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(f*.985, now + len);
    g.gain.setValueAtTime(vol*v, now); g.gain.exponentialRampToValueAtTime(.0005, now + len); o.connect(g).connect(master); o.start(now); o.stop(now + len + .05); };
  for (const [f, len, v] of [[1180, .55, 1], [1765, .45, .7], [2930, .3, .55], [4310, .18, .35]]) note(f*(forte ? .8 : 1), len*(forte ? 1.6 : 1), v);
  play('block', forte ? 1 : .8, 1.25);
}
