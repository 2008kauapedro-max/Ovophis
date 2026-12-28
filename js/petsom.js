// Sons dos pets, feitos na hora (sem arquivo): cada bicho tem a própria voz, com variações para não cansar.
// Cada receita recebe (ac, saida, t, k): k muda um pouco o tom a cada vez.
let noiseBuf = null;
function noise(ac){
  if (noiseBuf?.sampleRate === ac.sampleRate) return noiseBuf;
  noiseBuf = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noiseBuf.getChannelData(0); let brown = 0;
  for (let i = 0; i < d.length; i++){ const w = Math.random()*2 - 1; brown = (brown + w*.04)/1.02; d[i] = w*.6 + brown*2.2; }
  return noiseBuf;
}
function env(ac, out, t, len, vol, attack){
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.001, t + len); g.connect(out); return g;
}
// chiado filtrado (vento, asa, fogo, terra)
function air(ac, out, t, len, type, from, to, vol, attack = .03, q = 1){
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise(ac); s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  s.connect(f).connect(env(ac, out, t, len, vol, attack)); s.start(t, Math.random()); s.stop(t + len + .05);
}
// voz: nota que desliza, com tremida (rosnado) e filtro
function voz(ac, out, t, len, from, to, vol, { type = 'sawtooth', rough = 0, depth = .3, cut = 1800, attack = .04 } = {}){
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = env(ac, out, t, len, vol, attack);
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  f.type = 'lowpass'; f.frequency.value = cut; o.connect(f);
  if (rough){ const lfo = ac.createOscillator(), amp = ac.createGain(), mix = ac.createGain(); lfo.type = 'square'; lfo.frequency.value = rough; amp.gain.value = depth; mix.gain.value = 1 - depth; lfo.connect(amp).connect(mix.gain); f.connect(mix).connect(g); lfo.start(t); lfo.stop(t + len); }
  else f.connect(g);
  o.start(t); o.stop(t + len + .05);
}

// assobio de dono chamando o bicho: duas notas, em três jeitos
const assobio = (a, b, c, d) => (ac, out, t, k) => { voz(ac, out, t, .16, a*k, b*k, .5, { type:'sine', cut:6000, attack:.02 }); voz(ac, out, t + .19, .3, c*k, d*k, .55, { type:'sine', cut:6000, attack:.02 }); };
const bite = (ac, out, t, k) => { air(ac, out, t, .09, 'bandpass', 2200*k, 700, .9, .005, 2); voz(ac, out, t + .02, .12, 190*k, 70, .5, { type:'square', cut:900, attack:.005 }); };

export const SONS = {
  assobio:[assobio(1350, 2100, 1750, 1250), assobio(1500, 1900, 1900, 2500), assobio(1900, 1500, 1500, 2300)],
  dragao:{
    asa:[(ac, o, t, k) => air(ac, o, t, .34, 'lowpass', 750*k, 130, 1, .09),
         (ac, o, t, k) => air(ac, o, t, .3, 'lowpass', 560*k, 110, 1, .07),
         (ac, o, t, k) => air(ac, o, t, .4, 'bandpass', 420*k, 150, 1, .12, .7)],
    pulo:[(ac, o, t, k) => { voz(ac, o, t, .35, 90*k, 180*k, .5, { rough:24, cut:900 }); air(ac, o, t + .05, .5, 'bandpass', 250, 1400, .8, .15); }],
    pouso:[(ac, o, t, k) => { voz(ac, o, t, .45, 95*k, 32, 1, { type:'sine', cut:400, attack:.005 }); air(ac, o, t, .6, 'lowpass', 900*k, 90, .7, .01); }],
    passo:[(ac, o, t, k) => { voz(ac, o, t, .14, 80*k, 40, .9, { type:'sine', cut:300, attack:.005 }); air(ac, o, t, .12, 'lowpass', 500, 150, .35, .005); },
           (ac, o, t, k) => voz(ac, o, t, .17, 68*k, 36, 1, { type:'triangle', cut:260, attack:.005 })],
    atk:[(ac, o, t, k) => { air(ac, o, t, .75, 'bandpass', 500*k, 1500, .8, .1, .6); air(ac, o, t, .75, 'highpass', 2500, 3800, .12, .05); voz(ac, o, t, .5, 75*k, 55, .3, { rough:19, cut:500 }); },
         bite,
         (ac, o, t, k) => voz(ac, o, t, .45, 150*k, 85, .8, { rough:31, depth:.45, cut:1100 }),
         (ac, o, t, k) => { air(ac, o, t, .55, 'lowpass', 2600*k, 350, .9, .04); voz(ac, o, t + .05, .3, 220*k, 130, .25, { rough:40, cut:900 }); }],
    voz:[(ac, o, t, k) => { voz(ac, o, t, .9, 110*k, 190*k, .55, { rough:27, cut:1300, attack:.15 }); voz(ac, o, t + .1, .8, 220*k, 140, .25, { rough:33, cut:1800, attack:.2 }); },
         (ac, o, t, k) => { voz(ac, o, t, .3, 260*k, 330*k, .5, { rough:22, cut:1500 }); voz(ac, o, t + .32, .5, 330*k, 160, .5, { rough:26, cut:1400 }); }],
  },
  cobra:{ atk:[(ac, o, t, k) => air(ac, o, t, .4, 'highpass', 3500*k, 6000, .55, .08), bite, (ac, o, t, k) => { air(ac, o, t, .12, 'highpass', 5000*k, 6500, .5, .02); air(ac, o, t + .16, .25, 'highpass', 4200*k, 5500, .55, .04); }],
    voz:[(ac, o, t, k) => air(ac, o, t, .65, 'highpass', 3000*k, 4800, .5, .25)] },
  lobo:{ atk:[(ac, o, t, k) => voz(ac, o, t, .3, 190*k, 120, .8, { rough:38, cut:1200 }), bite, (ac, o, t, k) => voz(ac, o, t, .16, 420*k, 210, .8, { rough:60, cut:1600, attack:.01 })],
    voz:[(ac, o, t, k) => { voz(ac, o, t, 1.1, 320*k, 620*k, .5, { type:'triangle', cut:1600, attack:.3 }); voz(ac, o, t + .5, .7, 600*k, 440, .2, { type:'sine', cut:2000, attack:.15 }); }] },
  leao:{ atk:[(ac, o, t, k) => voz(ac, o, t, .4, 130*k, 80, .9, { rough:30, depth:.45, cut:900 }), bite, (ac, o, t, k) => { voz(ac, o, t, .22, 170*k, 100, .8, { rough:45, cut:1000 }); air(ac, o, t, .22, 'lowpass', 1200, 400, .4); }],
    voz:[(ac, o, t, k) => { voz(ac, o, t, 1, 160*k, 70, .7, { rough:28, depth:.45, cut:900, attack:.2 }); air(ac, o, t, .9, 'lowpass', 900, 300, .35, .2); }] },
  aguia:{ atk:[(ac, o, t, k) => voz(ac, o, t, .3, 2600*k, 1700, .3, { rough:55, cut:5000, attack:.02 }), (ac, o, t, k) => air(ac, o, t, .28, 'lowpass', 900*k, 200, .9, .08), bite],
    voz:[(ac, o, t, k) => { voz(ac, o, t, .25, 2100*k, 2900*k, .3, { rough:48, cut:5500 }); voz(ac, o, t + .27, .55, 2900*k, 1600, .3, { rough:52, cut:5500 }); }] },
  raposa:{ atk:[(ac, o, t, k) => voz(ac, o, t, .14, 700*k, 420, .6, { type:'square', cut:2500, attack:.01 }), bite, (ac, o, t, k) => voz(ac, o, t, .2, 480*k, 900*k, .5, { rough:45, cut:2600 })],
    voz:[(ac, o, t, k) => { voz(ac, o, t, .13, 600*k, 950*k, .5, { type:'square', cut:2600, attack:.01 }); voz(ac, o, t + .18, .16, 720*k, 1100*k, .5, { type:'square', cut:2600, attack:.01 }); }] },
  cervo:{ atk:[(ac, o, t, k) => air(ac, o, t, .22, 'bandpass', 900*k, 400, 1, .02, 1.5), (ac, o, t, k) => voz(ac, o, t, .3, 260*k, 190, .7, { rough:20, cut:1400 }), bite],
    voz:[(ac, o, t, k) => voz(ac, o, t, .7, 380*k, 280, .6, { rough:14, depth:.25, cut:1600, attack:.12 })] },
  touro:{ atk:[(ac, o, t, k) => air(ac, o, t, .3, 'lowpass', 1400*k, 300, 1, .02), (ac, o, t, k) => voz(ac, o, t, .35, 110*k, 70, 1, { rough:18, cut:600 }), (ac, o, t, k) => voz(ac, o, t, .25, 100*k, 40, 1, { type:'sine', cut:500, attack:.005 })],
    voz:[(ac, o, t, k) => voz(ac, o, t, 1.1, 130*k, 95, .9, { rough:11, depth:.2, cut:700, attack:.25 })] },
  cavalo:{ atk:[(ac, o, t, k) => air(ac, o, t, .3, 'bandpass', 600*k, 250, 1, .02), (ac, o, t, k) => voz(ac, o, t, .2, 500*k, 300, .6, { rough:25, cut:2000 }), bite],
    voz:[(ac, o, t, k) => { voz(ac, o, t, .5, 700*k, 950*k, .4, { rough:16, depth:.45, cut:2600 }); voz(ac, o, t + .45, .5, 850*k, 320, .4, { rough:19, depth:.45, cut:2200 }); }] },
  husky:{ atk:[(ac, o, t, k) => voz(ac, o, t, .18, 340*k, 180, .8, { rough:50, cut:1600, attack:.01 }), bite, (ac, o, t, k) => voz(ac, o, t, .34, 160*k, 120, .8, { rough:34, cut:1100 })],
    voz:[(ac, o, t, k) => { voz(ac, o, t, .2, 300*k, 520*k, .6, { rough:30, cut:1800, attack:.01 }); voz(ac, o, t + .26, .45, 420*k, 600*k, .5, { type:'triangle', cut:2000 }); }] },
};
// acerto fino de quem saiu baixo ou alto demais na medição
export const AJUSTE = { 'dragaopouso0':.6, 'aguiaatk0':2.2, 'aguiavoz0':1.8, 'cervoatk0':2.2, 'cavaloatk0':2, 'cavalovoz0':1.6, 'raposaatk2':2, 'touroatk2':.6, 'tourovoz0':.65 };
// volume de cada tipo de som (os picos ficam equilibrados entre os bichos)
export const VOL = { assobio:.14, asa:.2, pulo:.28, pouso:.34, passo:.16, atk:.2, voz:.24 };
