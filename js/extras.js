// Acessórios feitos em código, presos nos ossos do boneco: calçados, chapéus, rosto, costas e ombros.
import * as THREE from 'three';

const G = { ball:new THREE.SphereGeometry(1, 16, 12), half:new THREE.SphereGeometry(1, 16, 8, 0, Math.PI*2, 0, Math.PI/2), tube:new THREE.CylinderGeometry(1, 1, 1, 16),
  open:new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), cone:new THREE.ConeGeometry(1, 1, 10), box:new THREE.BoxGeometry(1, 1, 1), ring:new THREE.TorusGeometry(1, .16, 8, 24) };
const BOOTS = { couro:[0x7a4a28, 0x4a2c18], preta:[0x1d1b22, 0x56505f], vermelha:[0xb8342c, 0xf0d9b0], branca:[0xf2f2f2, 0x3b7be0], ferro:[0xaab4c0, 0x6c7784, 1], ouro:[0xf2c13e, 0xb6862a, 1] };
const SHOULDER = { ferro:0xaab4c0, ouro:0xf2c13e, sombra:0x3d2b55 };

export function accessories(look, bones, mats, chip){
  const cache = new Map();
  const mat = (color, metal) => { const k = color + '|' + !!metal; if (!cache.has(k)){ const m = metal ? new THREE.MeshStandardMaterial({ color, metalness:.75, roughness:.3 }) : new THREE.MeshLambertMaterial({ color }); cache.set(k, m); mats.push(m); } return cache.get(k); };
  const at = (bone, x, y, z) => { const g = new THREE.Group(); g.position.set(x,y,z); return { g, bone, add(geo, m, px, py, pz, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0){
    const o = new THREE.Mesh(G[geo], m); o.position.set(px,py,pz); o.scale.set(sx,sy,sz); o.rotation.set(rx,ry,rz); o.castShadow = true; o.frustumCulled = false; g.add(o); return o; }, done(){ bones[bone]?.attach(g); } }; };
  const tinted = (slot, base) => look.colors?.[slot] ? chip(look.colors[slot]) : base;

  const b = BOOTS[look.boots];
  if (b) for (const [s, n] of [[1,'l'],[-1,'r']]){
    const top = at('lowerleg' + n, s*.145, 0, 0); top.add('tube', mat(b[0], b[2]), 0,.27,0, .135,.3,.14); top.add('tube', mat(b[1], b[2]), 0,.42,0, .148,.06,.153); top.done();
    const foot = at('foot' + n, s*.145, 0, 0); foot.add('ball', mat(b[0], b[2]), 0,.09,.065, .148,.12,.225); foot.add('box', mat(b[1], b[2]), 0,.012,.065, .27,.045,.4); foot.done();
  }
  const h = at('head', 0, 0, 0), gold = mat(tinted('hat', 0xf2c13e), 1);
  if (look.hat === 'crown'){ h.add('open', gold, 0,2.56,0, .25,.13,.25); for (let i = 0; i < 6; i++){ const a = i/6*6.283; h.add('cone', gold, Math.sin(a)*.24,2.68,Math.cos(a)*.24, .055,.15,.055); h.add('ball', mat(0xe0404f), Math.sin(a)*.255,2.56,Math.cos(a)*.255, .03); } }
  else if (look.hat === 'horns') for (const s of [-1,1]){ const m = mat(tinted('hat', 0xf1e6cc)); h.add('cone', m, s*.3,2.48,0, .09,.26,.09, 0,0,-s*.85); h.add('cone', m, s*.41,2.64,0, .055,.2,.055, 0,0,-s*.15); }
  else if (look.hat === 'halo') h.add('ring', new THREE.MeshBasicMaterial({ color:tinted('hat', 0xffe66a) }), 0,2.8,0, .24,.24,.24, Math.PI/2);
  else if (look.hat === 'tophat'){ const m = mat(tinted('hat', 0x1d1b22)); h.add('tube', m, 0,2.53,0, .36,.04,.36); h.add('tube', m, 0,2.72,0, .23,.36,.23); h.add('tube', mat(0xc0392b), 0,2.59,0, .238,.07,.238); }
  else if (look.hat === 'ears') for (const s of [-1,1]){ h.add('cone', mat(tinted('hat', 0x3a3440)), s*.21,2.58,0, .13,.24,.08, 0,0,-s*.3); h.add('cone', mat(0xf7a8bc), s*.207,2.565,.045, .07,.15,.05, 0,0,-s*.3); }
  const dark = mat(0x17141c);
  if (look.face === 'glasses'){ for (const s of [-1,1]) h.add('ring', dark, s*.13,2.14,.345, .085,.085,.085); h.add('box', dark, 0,2.15,.35, .09,.022,.022); }
  else if (look.face === 'shades'){ for (const s of [-1,1]) h.add('box', mat(0x0c0b10, 1), s*.13,2.14,.34, .17,.11,.035); h.add('box', dark, 0,2.17,.345, .1,.025,.025); }
  else if (look.face === 'patch'){ h.add('ball', dark, .13,2.14,.32, .095,.085,.045); h.add('box', dark, 0,2.22,.33, .62,.03,.03, 0,0,.22); }
  else if (look.face === 'mask'){ const m = mat(tinted('face', 0x2b2638)); h.add('box', m, 0,2.0,.3, .5,.19,.1); for (const s of [-1,1]) h.add('box', m, s*.28,2.04,.14, .06,.11,.3); }
  else if (look.face === 'beard'){ const m = mat(tinted('face', 0x6a4326)); h.add('cone', m, 0,1.84,.27, .2,.32,.11, Math.PI); h.add('box', m, 0,2.01,.33, .3,.07,.07); }
  h.done();

  const c = at('chest', 0, 0, 0);
  if (look.back === 'pack'){ const m = mat(tinted('back', 0x8a5a2c)); c.add('box', m, 0,1.4,-.4, .46,.52,.24); c.add('box', mat(0x5c3a1c), 0,1.3,-.54, .34,.24,.08); c.add('tube', mat(0xd8c9a0), 0,1.74,-.4, .1,.52,.1, 0,0,Math.PI/2); }
  else if (look.back === 'quiver'){ c.add('tube', mat(tinted('back', 0x6b3f22)), .08,1.45,-.38, .11,.66,.11, 0,0,-.5); for (let i = 0; i < 4; i++){ c.add('tube', mat(0xd8c9a0), .3 + i*.035,1.86,-.38 + (i%2)*.04, .012,.28,.012, 0,0,-.5); c.add('cone', mat(0xd9443c), .37 + i*.035,1.99,-.38 + (i%2)*.04, .04,.11,.02, 0,0,-.5); } }
  else if (look.back === 'wings' || look.back === 'batwings'){
    const bat = look.back === 'batwings', sh = new THREE.Shape(); sh.moveTo(0,0);
    for (const [x,y] of bat ? [[.35,.55],[.95,.7],[.82,.2],[.9,-.2],[.6,0],[.5,-.38],[.3,-.1],[0,-.2]] : [[.25,.55],[.75,.8],[1.05,.68],[.8,.45],[.96,.32],[.66,.18],[.78,.02],[.44,-.04],[.5,-.24],[0,-.16]]) sh.lineTo(x,y);
    const geo = new THREE.ShapeGeometry(sh), m = new THREE.MeshLambertMaterial({ color:tinted('back', bat ? 0x4a2440 : 0xf4f6fb), side:THREE.DoubleSide, emissive:bat ? 0x12050f : 0x22232a }); mats.push(m);
    for (const s of [-1,1]){ const o = new THREE.Mesh(geo, m); o.position.set(s*.08,1.55,-.33); o.scale.set(s,1,1); o.rotation.y = s*.35; o.castShadow = true; o.frustumCulled = false; c.g.add(o); }
  }
  c.done();

  const sc = SHOULDER[look.shoulder];
  if (sc) for (const [s, n] of [[1,'l'],[-1,'r']]){ const a = at('upperarm' + n, 0, 0, 0); a.add('half', mat(sc, 1), s*.33,1.74,0, .2,.19,.21, 0,0,-s*.3); a.add('cone', mat(0xf4efe0), s*.38,1.95,0, .045,.14,.045, 0,0,-s*.45); a.done(); }
}
