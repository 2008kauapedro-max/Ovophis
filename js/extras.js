// Acessórios feitos em código, presos nos ossos do boneco: calçados, chapéus, rosto, costas e ombros.
import * as THREE from 'three';
import { hairdo } from './hair.js';
import { HAIRS } from './look.js';

const G = { ball:new THREE.SphereGeometry(1, 16, 12), half:new THREE.SphereGeometry(1, 16, 8, 0, Math.PI*2, 0, Math.PI/2), tube:new THREE.CylinderGeometry(1, 1, 1, 16),
  open:new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), cone:new THREE.ConeGeometry(1, 1, 10), box:new THREE.BoxGeometry(1, 1, 1), ring:new THREE.TorusGeometry(1, .16, 8, 24) };
const BOOTS = { couro:[0x7a4a28, 0x4a2c18], preta:[0x1d1b22, 0x56505f], vermelha:[0xb8342c, 0xf0d9b0], branca:[0xf2f2f2, 0x3b7be0], ferro:[0xaab4c0, 0x6c7784, 1], ouro:[0xf2c13e, 0xb6862a, 1] };
const SHOULDER = { ferro:0xaab4c0, ouro:0xf2c13e, sombra:0x3d2b55 };

// tubo curvo que afina até a ponta (chifres, espinhos, hastes)
function taper(a, mid, b, r0, r1 = 0, seg = 18, sides = 12){
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b), frames = curve.computeFrenetFrames(seg, false), pos = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++){ const t = i/seg, r = r0 + (r1 - r0)*t; curve.getPointAt(t, p);
    for (let j = 0; j < sides; j++){ const ang = j/sides*Math.PI*2; n.copy(frames.normals[i]).multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang)); pos.push(p.x + n.x*r, p.y + n.y*r, p.z + n.z*r); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++){ const x = i*sides + j, y = i*sides + (j+1)%sides; idx.push(x, y, x + sides, y, y + sides, x + sides); }
  const c = pos.length/3; pos.push(a.x, a.y, a.z); for (let j = 0; j < sides; j++) idx.push(c, (j+1)%sides, j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.own = true; return g;
}
const V = (x,y,z) => new THREE.Vector3(x,y,z);
// mede o boneco vestido: cada cabeça, roupa e braço tem um tamanho
function measure(meshes){
  const ray = new THREE.Raycaster();
  return (from, dir, part, fallback) => { ray.set(from, dir.normalize()); const hit = ray.intersectObjects(meshes[part], false)[0]; return hit ? hit.point : fallback; };
}

export function accessories(look, bones, mats, chip, meshes){
  const cache = new Map();
  const mat = (color, metal) => { const k = color + '|' + !!metal; if (!cache.has(k)){ const m = metal ? new THREE.MeshStandardMaterial({ color, metalness:.75, roughness:.3 }) : new THREE.MeshLambertMaterial({ color }); cache.set(k, m); mats.push(m); } return cache.get(k); };
  const at = (bone, x, y, z) => { const g = new THREE.Group(); g.position.set(x,y,z); return { g, bone, add(geo, m, px, py, pz, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0){
    const o = new THREE.Mesh(typeof geo === 'string' ? G[geo] : geo, m); o.position.set(px,py,pz); o.scale.set(sx,sy,sz); o.rotation.set(rx,ry,rz); o.castShadow = true; o.frustumCulled = false; g.add(o); return o; }, done(){ bones[bone]?.attach(g); } }; };
  const tinted = (slot, base) => look.colors?.[slot] ? chip(look.colors[slot]) : base;

  const b = BOOTS[look.boots];
  if (b) for (const [s, n] of [[1,'l'],[-1,'r']]){
    const top = at('lowerleg' + n, s*.145, 0, 0); top.add('tube', mat(b[0], b[2]), 0,.27,0, .135,.3,.14); top.add('tube', mat(b[1], b[2]), 0,.42,0, .148,.06,.153); top.done();
    const foot = at('foot' + n, s*.145, 0, 0); foot.add('ball', mat(b[0], b[2]), 0,.09,.065, .148,.12,.225); foot.add('tube', mat(b[1], b[2]), 0,.022,.065, .145,.035,.215); foot.add('ball', mat(b[1], b[2]), 0,.03,.065, .152,.03,.226); foot.done();
  }
  const hit = measure(meshes);
  const EYE = 2.14, MOUTH = 1.99;
  // penteado: medido na cabeça sem chapéu
  if (look.style && look.style !== 'none') hairdo(look, { at, hit, mat, taper, V, color:HAIRS[look.hair] ?? HAIRS[1] });
  const front = (x, y, d = .3) => hit(V(x, y, 3), V(0,0,-1), 'head', V(x, y, d)).z;
  const side = (s, y, z = 0, d = .34) => Math.abs(hit(V(s*3, y, z), V(-s,0,0), 'head', V(s*d, y, z)).x);
  const top = hit(V(0, 5, 0), V(0,-1,0), 'head', V(0, 2.55, 0)).y;
  const h = at('head', 0, 0, 0), gold = mat(tinted('hat', 0xf2c13e), 1);
  const bandY = top - .1, bandX = Math.max(side(1, bandY), side(-1, bandY)), bandZ = Math.max(front(0, bandY), .2);
  if (look.hat === 'crown'){ const r = Math.max(.16, Math.min(bandX, bandZ)*.82); h.add('open', gold, 0,top,0, r,.13,r);
    for (let i = 0; i < 6; i++){ const a = i/6*6.283; h.add('cone', gold, Math.sin(a)*r*.97,top+.12,Math.cos(a)*r*.97, .05,.14,.05); h.add('ball', mat(0xe0404f), Math.sin(a)*(r+.012),top,Math.cos(a)*(r+.012), .032); } }
  else if (look.hat === 'horns'){ const m = mat(tinted('hat', 0xf1e6cc)), head = V(0, top - .3, 0);
    for (const s of [-1,1]){ const dir = V(s*.72, .7, .05).normalize(), base = hit(head.clone().addScaledVector(dir, 2), dir.clone().negate(), 'head', head.clone().addScaledVector(dir, .34)).clone().addScaledVector(dir, -.035);
      h.add(taper(base, base.clone().add(V(s*.27, .08, 0)), base.clone().add(V(s*.19, .38, .03)), .085), m, 0,0,0, 1);
      h.add('ring', mat(0x8a7a5c), base.x + dir.x*.045, base.y + dir.y*.045, base.z, .08,.08,.08, Math.PI/2, -s*.75, 0); } }
  else if (look.hat === 'halo') h.add('ring', new THREE.MeshBasicMaterial({ color:tinted('hat', 0xffe66a) }), 0,top+.2,0, .24,.24,.24, Math.PI/2);
  else if (look.hat === 'tophat'){ const m = mat(tinted('hat', 0x1d1b22)), r = Math.max(.17, Math.min(bandX, bandZ)*.78); h.add('tube', m, 0,top-.02,0, r*1.55,.04,r*1.55); h.add('tube', m, 0,top+.17,0, r,.36,r); h.add('tube', mat(0xc0392b), 0,top+.04,0, r*1.03,.07,r*1.03); }
  else if (look.hat === 'ears') for (const s of [-1,1]){ const base = V(s*.2, top - .05, 0), tip = V(s*.3, top + .24, 0);
    h.add(taper(base, V(s*.19, top + .12, 0), tip, .12, .01), mat(tinted('hat', 0x3a3440)), 0,0,0, 1, 1, .65);
    h.add(taper(base.clone().add(V(0,.02,.055)), V(s*.2, top + .1, .06), tip.clone().add(V(-s*.015,-.05,.04)), .065, .006), mat(0xf7a8bc), 0,0,0, 1); }
  const dark = mat(0x17141c);
  const eyeZ = Math.max(front(.13, EYE), front(-.13, EYE), front(0, EYE)) + .022, temple = Math.max(side(1, EYE, .05), side(-1, EYE, .05));
  // haste dos óculos: sai da armação, encosta na têmpora e vai até a orelha
  const arms = m => { for (const s of [-1,1]) h.add(taper(V(s*.215, EYE + .01, eyeZ), V(s*(temple + .045), EYE + .02, eyeZ*.7), V(s*(temple + .008), EYE, -.02), .013, .012, 14, 6), m, 0,0,0, 1); };
  if (look.face === 'glasses'){ for (const s of [-1,1]) h.add('ring', dark, s*.13,EYE,eyeZ, .085,.085,.085); h.add('box', dark, 0,EYE+.012,eyeZ, .09,.022,.022); arms(dark); }
  else if (look.face === 'shades'){ const lens = mat(0x0c0b10, 1); for (const s of [-1,1]){ h.add('ball', lens, s*.13,EYE,eyeZ, .095,.07,.016); h.add('ring', dark, s*.13,EYE,eyeZ+.008, .09,.068,.06); } h.add('box', dark, 0,EYE+.025,eyeZ+.005, .09,.024,.024); arms(dark); }
  else if (look.face === 'patch'){ h.add('ball', dark, .13,EYE,eyeZ-.012, .09,.085,.028);
    const pts = [V(.19, EYE+.05, eyeZ-.02), V(0, EYE+.13, front(0, EYE+.13)+.012), V(-(side(-1, EYE+.14, .05)+.008), EYE+.14, .05)];
    h.add(taper(pts[0], V(.08, EYE+.13, front(.08, EYE+.11)+.05), pts[1], .013, .013, 10, 6), dark, 0,0,0, 1); h.add(taper(pts[1], V(-temple*.85, EYE+.15, eyeZ), pts[2], .013, .013, 10, 6), dark, 0,0,0, 1); }
  else if (look.face === 'mask'){ const m = mat(tinted('face', 0x2b2638)), z = front(0, MOUTH) + .012; h.add('ball', m, 0,MOUTH-.01,z-.05, .21,.11,.065);
    for (const s of [-1,1]) h.add(taper(V(s*.18, MOUTH+.02, z-.04), V(s*(temple+.03), MOUTH+.07, z*.5), V(s*temple, EYE-.03, 0), .014, .012, 12, 6), m, 0,0,0, 1); }
  else if (look.face === 'beard'){ const m = mat(tinted('face', 0x6a4326)), z = front(0, MOUTH-.05);
    for (const [x,y,r] of [[0,-.13,.105],[-.09,-.09,.09],[.09,-.09,.09],[-.16,-.02,.065],[.16,-.02,.065],[0,-.21,.075]]) h.add('ball', m, x, MOUTH+y, z-.05-Math.abs(x)*.25, r, r*1.05, r*.7);
    for (const s of [-1,1]) h.add(taper(V(0, MOUTH+.035, z+.02), V(s*.08, MOUTH+.06, z+.02), V(s*.16, MOUTH-.01, z-.04), .034, .006, 10, 8), m, 0,0,0, 1); }
  h.done();

  const c = at('chest', 0, 0, 0);
  const backZ = Math.min(...[1.35, 1.5, 1.62].map(y => hit(V(0, y, -3), V(0,0,1), 'torso', V(0, y, -.27)).z));
  c.g.position.z = 0; const dz = backZ + .27;   // o quanto as costas deste traje são mais fundas ou rasas
  if (look.back === 'pack'){ const m = mat(tinted('back', 0x8a5a2c)); c.add('box', m, 0,1.4,-.4+dz, .46,.52,.24); c.add('box', mat(0x5c3a1c), 0,1.3,-.54+dz, .34,.24,.08); c.add('tube', mat(0xd8c9a0), 0,1.74,-.4+dz, .1,.52,.1, 0,0,Math.PI/2); }
  else if (look.back === 'quiver'){ c.add('tube', mat(tinted('back', 0x6b3f22)), .08,1.45,-.38+dz, .11,.66,.11, 0,0,-.5); for (let i = 0; i < 4; i++){ c.add('tube', mat(0xd8c9a0), .3 + i*.035,1.86,-.38 + dz + (i%2)*.04, .012,.28,.012, 0,0,-.5); c.add('cone', mat(0xd9443c), .37 + i*.035,1.99,-.38 + dz + (i%2)*.04, .04,.11,.02, 0,0,-.5); } }
  else if (look.back === 'wings' || look.back === 'batwings'){
    const bat = look.back === 'batwings', sh = new THREE.Shape(); sh.moveTo(0,0);
    for (const [x,y] of bat ? [[.35,.55],[.95,.7],[.82,.2],[.9,-.2],[.6,0],[.5,-.38],[.3,-.1],[0,-.2]] : [[.25,.55],[.75,.8],[1.05,.68],[.8,.45],[.96,.32],[.66,.18],[.78,.02],[.44,-.04],[.5,-.24],[0,-.16]]) sh.lineTo(x,y);
    const geo = new THREE.ShapeGeometry(sh); geo.userData.own = true; const m = new THREE.MeshLambertMaterial({ color:tinted('back', bat ? 0x4a2440 : 0xf4f6fb), side:THREE.DoubleSide, emissive:bat ? 0x12050f : 0x22232a }); mats.push(m);
    for (const s of [-1,1]){ const o = new THREE.Mesh(geo, m); o.position.set(s*.08,1.55,backZ-.04); o.scale.set(s,1,1); o.rotation.y = s*.35; o.castShadow = true; o.frustumCulled = false; c.g.add(o); }
  }
  c.done();

  const sc = SHOULDER[look.shoulder];
  if (sc) for (const [s, n] of [[1,'l'],[-1,'r']]){
    const joint = bones['upperarm' + n].getWorldPosition(V()), x = joint.x + s*.05;
    // grossura real do ombro: por cima, na frente e atrás
    const up = Math.max(.09, ...[0, .06].map(d => hit(V(x + s*d, 5, joint.z), V(0,-1,0), 'arms', V(x, joint.y + .11, 0)).y - joint.y));
    const deep = Math.max(.1, hit(V(x, joint.y, 3), V(0,0,-1), 'arms', V(x, joint.y, .12)).z - joint.z, joint.z - hit(V(x, joint.y, -3), V(0,0,1), 'arms', V(x, joint.y, -.12)).z);
    const R = Math.max(up, deep) + .035, a = at('upperarm' + n, 0, 0, 0), metal = mat(sc, 1), trim = mat(0xf4efe0, 1);
    a.add('half', metal, x + s*.02, joint.y + .01, joint.z, R*1.3, R*1.12, R*1.12, 0, 0, -s*.18);
    a.add('half', metal, x + s*.14, joint.y - .005, joint.z, R*.85, R, R*1.04, 0, 0, -s*.42);
    a.add('ring', trim, x + s*.02, joint.y + .012, joint.z, R*1.25, R*1.08, R*.4, Math.PI/2, -s*.18, 0);
    a.add(taper(V(x + s*.03, joint.y + R*1.08, joint.z), V(x + s*.07, joint.y + R*1.08 + .09, joint.z), V(x + s*.14, joint.y + R*1.08 + .13, joint.z), .045), trim, 0,0,0, 1);
    a.done();
  }
}
