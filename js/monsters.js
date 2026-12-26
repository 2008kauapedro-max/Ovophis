// Monstros feitos em código: cada um devolve { group, update(t, andando, preparando) }.
import * as THREE from 'three';
import { glow } from './world.js';
import { blob, limb, fur, eye, noise, WET } from './organic.js';

const sub = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g; };
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const dk = (c, k = .45) => mix(c, '#000000', k), lt = (c, k = .35) => mix(c, '#ffffff', k);
const hex = c => '#' + new THREE.Color(c).getHexString();
const BONE = '#efe6cf', BONED = '#8d7f66';
const fang = (g, a, b, c, r) => limb(g, [a,b,c], r, .006, BONE, BONE, { mat:WET });

// perna de inseto/aranha: coxa, joelho, canela e pezinho em ponta
function jleg(parent, hip, knee, foot, r, c1, c2){
  const g = sub(parent, ...hip), k = knee.map((v,i) => v - hip[i]), f = foot.map((v,i) => v - hip[i]), m = f.map((v,i) => (k[i] + v)/2 + (i === 1 ? .12 : 0));
  limb(g, [[0,0,0], k.map((v,i) => v*.5 + (i === 1 ? .1 : 0)), k], r*1.15, r*.8, c1, c2, { bulge:r*.25 });
  blob(g, k, [r*1.05,r*1.05,r*1.05], c1, c2, { bump:.05 });
  limb(g, [k, m, f], r*.85, r*.18, c1, c2);
  return g;
}

export function makeSpider(color = 0x2d2233){
  const c = hex(color), g = new THREE.Group(), body = sub(g), legs = [];
  const mark = (v, h, col) => { if (v.y > 0 && Math.abs(v.x) < .1 + .22*Math.abs(Math.sin(v.z*4.2)) && Math.abs(v.z) < .6) col.set('#c01d3c').multiplyScalar(1 + .15*noise(v.x*14, v.y*14, v.z*14)); };
  blob(body, [0,1.05,-.68], [.68,.62,.86], c, dk(c), { bump:.07, extra:mark, key:'abd' });
  fur(body, [0,1.05,-.68], [.68,.62,.86], dk(c,.2), lt(c,.35), 240, .17, [0,-.2,-1]);
  blob(body, [0,.86,.26], [.46,.34,.52], lt(c,.08), dk(c), { bump:.05 });
  blob(body, [0,.84,.66], [.27,.23,.22], lt(c,.12), dk(c));
  for (const s of [-1,1]){
    eye(body, [s*.1,.95,.85], .085, 0xff2a3c, { turn:s*.2 }); eye(body, [s*.23,.93,.74], .055, 0xff2a3c, { turn:s*.6 }); eye(body, [s*.09,1.08,.77], .045, 0xff2a3c, { turn:s*.2 }); eye(body, [s*.21,1.04,.66], .038, 0xff2a3c, { turn:s*.7 });
    limb(body, [[s*.1,.76,.78],[s*.17,.66,.95],[s*.13,.55,.98]], .09, .06, c, dk(c));
    fang(body, [s*.13,.57,.98], [s*.12,.42,1.03], [s*.04,.34,.94], .05);
    limb(body, [[s*.24,.8,.62],[s*.42,.95,.92],[s*.4,.55,1.12]], .065, .035, lt(c,.1), dk(c));
    for (let i = 0; i < 4; i++){ const z = .52 - i*.27; legs.push(jleg(body, [s*.3,.86,z], [s*1.1,1.62,z + (1.5-i)*.32], [s*1.72,.02,z + (1.5-i)*.72], .1, lt(c,.06), dk(c))); }
  }
  return { group:g, update(t, moving){ legs.forEach((l,i) => { l.rotation.x = moving ? Math.sin(t*14 + i*1.7)*.2 : Math.sin(t*2+i)*.02; l.rotation.z = moving ? Math.max(0, Math.sin(t*14 + i*1.7 + 1.6))*(i < 4 ? -.12 : .12) : 0; }); body.position.y = Math.sin(t*3)*.04; } };
}
export function makeScorpion(color = 0xb0561f){
  const c = hex(color), g = new THREE.Group(), body = sub(g), legs = [], claws = [];
  blob(body, [0,.66,.55], [.56,.3,.45], lt(c,.1), dk(c), { mat:WET, mottle:.16 });
  for (let i = 0; i < 5; i++) blob(body, [0,.66 - i*.015,.15 - i*.27], [.6 - i*.065,.29 - i*.012,.22], i%2 ? dk(c,.18) : c, dk(c,.5), { mat:WET, mottle:.16 });
  for (const s of [-1,1]){ eye(body, [s*.16,.9,.85], .085, 0x221408, { turn:s*.3, glowing:0 }); fang(body, [s*.12,.55,.95], [s*.14,.45,1.14], [s*.04,.42,1.2], .065); }
  const tail = sub(body, 0, .68, -1.0), links = [];
  const path = [[0,0,0],[0,.34,-.36],[0,.82,-.46],[0,1.24,-.26],[0,1.46,.12],[0,1.46,.52]];
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
  for (let i = 0; i < 7; i++){ const a = curve.getPointAt(i/7.4).toArray(), b = curve.getPointAt((i+1.15)/7.4).toArray(), r = .22 - i*.016;
    links.push(limb(tail, [a, a.map((v,k) => (v + b[k])/2), b], r*.82, r*.72, i%2 ? dk(c,.14) : c, dk(c,.4), { bulge:r*.45, mat:WET })); }
  const sting = sub(tail, 0,1.46,.52);
  blob(sting, [0,0,.08], [.17,.16,.22], dk(c,.2), dk(c,.55), { mat:WET });
  limb(sting, [[0,0,.22],[0,-.05,.45],[0,-.32,.55]], .1, .004, '#3a120a', '#120503', { mat:WET });
  for (const s of [-1,1]){
    const k = sub(body, s*.44,.64,.7);
    limb(k, [[0,0,0],[s*.42,.14,.12],[s*.5,.04,.55]], .14, .11, c, dk(c), { bulge:.04, mat:WET });
    blob(k, [s*.5,.03,.82], [.28,.19,.38], c, dk(c,.4), { mat:WET, mottle:.18 });
    limb(k, [[s*.64,.04,1.02],[s*.74,.04,1.4],[s*.54,.02,1.66]], .13, .008, c, dk(c,.6), { mat:WET });
    limb(k, [[s*.36,.02,1.06],[s*.28,.02,1.34],[s*.44,.01,1.58]], .09, .008, dk(c,.2), dk(c,.6), { mat:WET });
    claws.push(k);
    for (let i = 0; i < 4; i++){ const z = .42 - i*.34; legs.push(jleg(body, [s*.42,.6,z], [s*1.02,1.02,z - .06 - i*.04], [s*1.42,.02,z + .12 - i*.16], .085, c, dk(c,.5))); }
  }
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*15 + i*2)*.23 : 0); claws.forEach((k,i) => k.rotation.y = Math.sin(t*4+i*3)*.14 + (wind > 0 ? (i ? 1 : -1)*.3 : 0));
    tail.rotation.x = wind > 0 ? (.5-wind)*1.5 : Math.sin(t*2.6)*.07; } };
}
// golem: serve para rocha, gelo, lava e pântano
export function makeGolem(color = 0x7d7468, core = 0x7fe8ff){
  const c = hex(color), g = new THREE.Group(), body = sub(g), legs = [], arms = [];
  const grassy = color === 0x7d7468 || color === 0x8a7f6e || color === 0x46583a;
  const moss = (v, h, col) => { if (grassy && h > .66 && noise(v.x*4, v.y*4, v.z*4) > -.15) col.lerp(new THREE.Color('#5c8a34'), Math.min(1, (h-.66)*5)); };
  const rock = (p, at, size, extra = {}) => { const m = blob(p, at, size, lt(c,.14), dk(c,.42), Object.assign({ bump:.26, freq:2.1, mottle:.22, extra:moss, key:grassy ? 'moss' : '' }, extra)); m.rotation.set(at[0]*.7, at[1]*2.3, at[2]*1.3); m.rotation.x *= .2; m.rotation.z *= .2; return m; };
  rock(body, [0,2.2,0], [1.12,.92,.8]); rock(body, [0,1.45,.02], [.68,.5,.56]); rock(body, [0,3.1,.16], [.52,.48,.5]);
  blob(body, [0,3.27,.58], [.46,.11,.22], dk(c,.25), dk(c,.5), { bump:.2 });
  blob(body, [0,2.82,.58], [.34,.12,.2], dk(c,.1), dk(c,.5), { bump:.25 });
  const lit = new THREE.MeshBasicMaterial({ color:core });
  const crack = pts => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); body.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, .028, 5), lit)); };
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(.26, 0), lit); heart.position.set(0,2.2,1.0); heart.scale.set(1,1.3,.6); body.add(heart);
  for (const s of [-1,1]){ eye(body, [s*.19,3.09,.76], .11, core, { glowing:1 }); crack([[s*.16,2.3,.98],[s*.46,2.46,.9],[s*.62,2.76,.68]]); crack([[s*.14,2.04,.98],[s*.36,1.82,.84],[s*.24,1.52,.68]]); }
  const gl = glow(core, 2.4); gl.position.set(0,2.2,1.15); gl.material.opacity = .45; body.add(gl);
  for (const s of [-1,1]){
    rock(body, [s*1.16,2.74,0], [.56,.48,.54]);
    const a = sub(body, s*1.3,2.55,0);
    rock(a, [s*.16,-.55,0], [.32,.52,.32]); rock(a, [s*.24,-1.12,.04], [.27,.27,.27]); rock(a, [s*.28,-1.6,.1], [.46,.54,.46]);
    for (let i = -1; i <= 1; i++) limb(a, [[s*.28 + i*.22,-1.95,.2],[s*.28 + i*.25,-2.22,.34],[s*.28 + i*.23,-2.38,.22]], .13, .07, c, dk(c,.4), { rough:.3 });
    arms.push(a);
    const l = sub(body, s*.5,1.3,0);
    rock(l, [0,-.34,0], [.34,.46,.36]); rock(l, [s*.05,-.82,.04], [.3,.38,.32]); rock(l, [s*.07,-1.14,.18], [.48,.22,.6]);
    legs.push(l);
  }
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*5 + i*Math.PI)*.45 : 0);
    arms.forEach((a,i) => a.rotation.x = wind > 0 ? -2.4*Math.min(1,(.5-wind)*3) : moving ? Math.sin(t*5 + i*Math.PI + Math.PI)*.35 : Math.sin(t*2)*.06);
    heart.rotation.y = t; gl.material.opacity = .35 + Math.sin(t*3)*.15; body.position.y = moving ? Math.abs(Math.sin(t*5))*.12 : 0; } };
}
export function makeYeti(){
  const g = new THREE.Group(), body = sub(g), legs = [], arms = [];
  const W = '#f4f8fd', S = '#c2d3e6', SKIN = '#6f95bd', SKIND = '#3f5c80';
  const tuft = (p, at, size, n, len) => { blob(p, at, size, W, S, { bump:.05 }); fur(p, at, size, W, '#dbe8f6', n, len); };
  blob(body, [0,2.15,0], [1.08,1.05,.82], W, S); fur(body, [0,2.15,0], [1.08,1.05,.82], W, '#d6e4f4', 620, .34);
  tuft(body, [0,1.42,0], [.74,.55,.62], 260, .3);
  const head = sub(body, 0,3.28,.32);
  blob(head, [0,0,0], [.66,.62,.58], W, S); fur(head, [0,0,0], [.66,.62,.58], W, '#dbe8f6', 420, .22, [0,-.5,-.9], true);
  blob(head, [0,-.1,.42], [.43,.4,.24], SKIN, SKIND, { bump:.05 });
  blob(head, [0,.14,.6], [.42,.1,.14], SKIND, SKIND, { bump:.12 });
  blob(head, [0,-.06,.66], [.12,.11,.1], '#2d4260', '#1c2b42');
  blob(head, [0,-.29,.57], [.25,.15,.11], '#2a1018', '#16080d', { bump:.02 });
  for (const s of [-1,1]){ eye(head, [s*.17,.04,.66], .075, 0xff3a2a);
    fang(head, [s*.13,-.19,.66], [s*.14,-.28,.71], [s*.12,-.38,.68], .045); fang(head, [s*.09,-.4,.63], [s*.1,-.32,.68], [s*.1,-.25,.66], .03);
    limb(head, [[s*.42,.34,0],[s*.86,.52,-.04],[s*.98,.9,.12],[s*.82,1.14,.3]], .17, .008, '#8a93a6', '#3c4356', { ridges:9 });
    const a = sub(body, s*1.02,2.68,.04);
    tuft(a, [s*.08,-.08,0], [.46,.44,.46], 160, .26);
    limb(a, [[s*.14,-.2,0],[s*.38,-.75,0],[s*.34,-1.3,.18]], .32, .28, W, S, { bulge:.06 });
    fur(a, [s*.34,-.92,.06], [.34,.55,.34], W, '#d6e4f4', 230, .26, [0,-1,0]);
    blob(a, [s*.34,-1.5,.22], [.3,.26,.3], SKIN, SKIND);
    for (let i = -1; i <= 1; i++){ limb(a, [[s*.34 + i*.16,-1.6,.34],[s*.34 + i*.19,-1.82,.5],[s*.34 + i*.18,-1.98,.44]], .085, .06, SKIN, SKIND); fang(a, [s*.34 + i*.18,-1.96,.45], [s*.34 + i*.18,-2.06,.48], [s*.34 + i*.18,-2.1,.38], .045); }
    arms.push(a);
    const l = sub(body, s*.48,1.3,0);
    limb(l, [[0,0,0],[s*.08,-.5,.06],[s*.06,-.98,0]], .42, .26, W, S, { bulge:.05 });
    fur(l, [s*.06,-.45,.03], [.44,.62,.44], W, '#d6e4f4', 220, .28, [0,-1,0]);
    blob(l, [s*.07,-1.12,.18], [.34,.19,.54], SKIN, SKIND);
    for (let i = -1; i <= 1; i++) fang(l, [s*.07 + i*.18,-1.14,.64], [s*.07 + i*.2,-1.17,.78], [s*.07 + i*.2,-1.28,.8], .055);
    legs.push(l);
  }
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*6 + i*Math.PI)*.5 : 0);
    arms.forEach((a,i) => { a.rotation.x = wind > 0 ? -2.6*Math.min(1,(.5-wind)*3) : moving ? Math.sin(t*6 + i*Math.PI + Math.PI)*.45 : Math.sin(t*2)*.08; });
    head.rotation.x = wind > 0 ? -.3 : Math.sin(t*1.8)*.04; body.scale.y = 1 + Math.sin(t*2.4)*.015; } };
}
export function makeBat(color = 0x3a1d4a){
  const c = hex(color), g = new THREE.Group(), body = sub(g), wings = [];
  blob(body, [0,0,-.04], [.36,.42,.34], lt(c,.08), dk(c)); fur(body, [0,0,-.04], [.36,.42,.34], c, lt(c,.3), 230, .14, [0,-1,-.3], true);
  blob(body, [0,.3,.14], [.3,.27,.26], lt(c,.14), dk(c,.2));
  blob(body, [0,.22,.38], [.12,.1,.1], '#9a6a86', '#5d3650');
  blob(body, [0,.11,.36], [.12,.07,.05], '#26060e', '#26060e', { bump:.01 });
  for (const s of [-1,1]){ eye(body, [s*.13,.36,.36], .075, 0xffe23a, { slit:true, turn:s*.25 });
    fang(body, [s*.07,.16,.4], [s*.08,.07,.43], [s*.065,.01,.4], .028);
    limb(body, [[s*.15,.48,.08],[s*.3,.76,.04],[s*.36,.98,.1]], .12, .006, c, dk(c,.5));
    limb(body, [[s*.19,.55,.13],[s*.29,.74,.12],[s*.33,.88,.13]], .055, .004, '#b06a8a', '#7a3d5c');
    limb(body, [[s*.12,-.36,0],[s*.16,-.55,.05],[s*.14,-.62,.14]], .06, .025, dk(c,.2), dk(c,.5));
    // asa: ossos dos dedos e a pele entre eles, com a borda recortada
    const w = sub(body, s*.26,.08,-.1);
    const elbow = [s*.62,.46,0], tips = [[s*1.85,.5,-.05],[s*1.55,-.22,0],[s*1.02,-.55,.02],[s*.45,-.55,.03]], wrist = [s*1.02,.7,0];
    limb(w, [[0,0,0],elbow,wrist], .09, .055, lt(c,.1), dk(c));
    for (const tp of tips.slice(0,3)) limb(w, [wrist, wrist.map((v,i) => (v + tp[i])/2 + (i === 1 ? .08 : 0)), tp], .045, .006, lt(c,.12), dk(c));
    fang(w, wrist, [s*1.0,.9,.04], [s*.9,.96,.1], .04);
    const sh = new THREE.Shape(); sh.moveTo(0,.06); sh.lineTo(elbow[0],elbow[1]); sh.lineTo(wrist[0],wrist[1]); sh.quadraticCurveTo(s*1.5,.68, tips[0][0],tips[0][1]);
    sh.quadraticCurveTo(s*1.5,.2, tips[1][0],tips[1][1]); sh.quadraticCurveTo(s*1.2,-.12, tips[2][0],tips[2][1]); sh.quadraticCurveTo(s*.76,-.22, tips[3][0],tips[3][1]); sh.quadraticCurveTo(s*.2,-.24, 0,-.2);
    const skinW = new THREE.Mesh(new THREE.ShapeGeometry(sh, 12), new THREE.MeshStandardMaterial({ color:mix(c, '#c04a80', .28), side:THREE.DoubleSide, roughness:.55, transparent:true, opacity:.94 })); skinW.castShadow = true; w.add(skinW);
    wings.push([w,s]);
  }
  return { group:g, update(t, moving, wind){ wings.forEach(([w,s]) => w.rotation.y = s*Math.sin(t*16)*.7); body.position.y = 1.7 + Math.sin(t*4)*.25 - (wind > 0 ? (.5-wind)*1.6 : 0); body.rotation.x = .12 + (wind > 0 ? .35 : 0); } };
}
export function makeWorm(color = 0xc9925a){
  const c = hex(color), g = new THREE.Group(), segs = [];
  for (let i = 0; i < 16; i++){ const s = sub(g), r = .84 - i*.012;
    blob(s, [0,0,0], [r, r*.94, r*.62], i%2 ? c : dk(c,.16), lt(c,.45), { bump:.05, mat:WET, mottle:.15 });
    if (i%2 === 0) for (const k of [-1,1]) fang(s, [k*r*.7, r*.62, 0], [k*r*.85, r*.86, -.04], [k*r*.82, r*1.08, -.18], .1);
    segs.push(s); }
  const head = sub(g);
  blob(head, [0,0,0], [1,.95,.9], c, lt(c,.3), { bump:.08, mat:WET, mottle:.16 });
  blob(head, [0,0,.66], [.68,.68,.34], '#6a1420', '#2a050c', { bump:.03 });
  blob(head, [0,0,.86], [.34,.34,.18], '#12020a', '#000000', { bump:.01 });
  for (let i = 0; i < 16; i++){ const a = i/16*6.283, x = Math.cos(a), y = Math.sin(a); fang(head, [x*.64,y*.64,.82], [x*.56,y*.56,1.14], [x*.34,y*.34,1.22], .09); }
  for (let i = 0; i < 12; i++){ const a = i/12*6.283 + .2, x = Math.cos(a), y = Math.sin(a); fang(head, [x*.42,y*.42,.9], [x*.36,y*.36,1.05], [x*.22,y*.22,1.08], .05); }
  const jaws = [];
  for (let i = 0; i < 4; i++){ const a = i/4*6.283 + .785, j = sub(head, Math.cos(a)*.8, Math.sin(a)*.8, .45); j.rotation.z = a;
    limb(j, [[0,0,0],[.22,0,.5],[.04,0,1.05]], .2, .008, dk(c,.3), '#f1e3c0', { mat:WET }); jaws.push([j,a]); }
  for (const s of [-1,1]) for (const [x,y] of [[.52,.7],[.74,.46]]) eye(head, [s*x,y,.5], .11, 0xffd23e, { slit:true, turn:s*.6 });
  return { group:g, update(t, moving, wind){
    const dip = wind > 0 ? (.5-wind)*3 : 0;
    segs.forEach((s,i) => { const k = i/15, y = .3 + Math.sin(k*2.4)*2.6, z = -1.7 + k*2.05 + dip*k*k; s.position.set(Math.sin(t*3 - i*.34)*.24*k, y, z); s.rotation.x = -Math.atan2(Math.cos(k*2.4)*2.4*2.6, 2.05); });
    head.position.set(Math.sin(t*3 - 5.4)*.24, 2.5 - dip*.7, .85 + dip*1.3); head.rotation.x = .25 + dip*.4;
    for (const [j,a] of jaws){ const open = wind > 0 ? .5 : Math.sin(t*2)*.12 + .12; j.position.set(Math.cos(a)*(.8 + open*.18), Math.sin(a)*(.8 + open*.18), .45); } } };
}
export function makeEnt(){
  const g = new THREE.Group(), body = sub(g), legs = [], arms = [];
  const B1 = '#7a5130', B2 = '#3c2414';
  const bark = (p, pts, r0, r1, extra = {}) => limb(p, pts, r0, r1, B1, B2, Object.assign({ rough:.22, mottle:.24 }, extra));
  bark(body, [[0,1.0,0],[.06,1.9,0],[-.05,2.8,0],[0,3.7,0]], .82, .62, { bulge:.1 });
  for (let i = 0; i < 9; i++){ const a = i/9*6.283 + .35; if (Math.abs(Math.atan2(Math.sin(a - 1.571), Math.cos(a - 1.571))) < .7) continue; const x = Math.cos(a), z = Math.sin(a);
    bark(body, [[x*.72,1.2,z*.72],[x*.84,2.2,z*.84],[x*.62,3.3,z*.62]], .17, .1); }
  blob(body, [0,2.34,.72], [.34,.2,.12], '#150a04', '#050201', { bump:.2 });
  for (const s of [-1,1]){
    blob(body, [s*.28,2.92,.68], [.2,.16,.14], '#140a04', '#050201', { bump:.15 });
    eye(body, [s*.28,2.92,.76], .11, 0xffc12a, { glowing:1, slit:true });
    bark(body, [[s*.06,3.06,.82],[s*.3,3.22,.86],[s*.62,3.16,.66]], .12, .05);
    for (let i = 0; i < 2; i++) fang(body, [s*(.08 + i*.14),2.46,.82], [s*(.08 + i*.14),2.36,.86], [s*(.1 + i*.14),2.26,.82], .045);
    bark(body, [[s*.3,3.4,0],[s*.85,4.0,.1],[s*1.3,4.25,0]], .24, .07); bark(body, [[s*.7,3.85,0],[s*.8,4.4,-.3],[s*.65,4.85,-.35]], .12, .03);
    const a = sub(body, s*.68,3.0,0);
    bark(a, [[0,0,0],[s*.62,-.35,.05],[s*.88,-1.15,.2]], .28, .2, { bulge:.05 });
    bark(a, [[s*.88,-1.1,.18],[s*1.0,-1.7,.4],[s*.92,-2.05,.55]], .2, .13);
    for (let i = -1; i <= 1; i++) bark(a, [[s*.92,-2.0,.52],[s*.92 + i*.26,-2.34,.72],[s*.92 + i*.34,-2.62,.66]], .095, .01);
    bark(a, [[s*.62,-.38,.05],[s*1.0,-.2,-.1],[s*1.18,.18,-.16]], .08, .02);
    fur(a, [s*1.2,.26,-.16], [.3,.26,.3], '#2c6a2c', '#7cbf45', 90, .24, [0,.2,0]);
    arms.push(a);
    const l = sub(body, s*.45,1.3,0);
    bark(l, [[0,0,0],[s*.16,-.6,.04],[s*.2,-1.14,0]], .38, .27, { bulge:.05 });
    for (const [dx,dz] of [[.5,.35],[.1,.62],[-.05,-.5],[.55,-.25]]) bark(l, [[s*.2,-1.0,0],[s*(.2 + dx*.6),-1.14,dz*.6],[s*(.2 + dx),-1.3,dz]], .15, .012);
    legs.push(l);
  }
  const crown = sub(body);
  for (const [x,y,z,r,cl] of [[0,4.35,-.1,1.15,0],[-1.05,4.05,.1,.82,1],[1.1,4.15,-.2,.86,1],[0,5.1,0,.82,2],[-.6,4.8,-.45,.7,0],[.65,4.85,.3,.68,2],[0,4.1,-.9,.8,1],[-1.35,4.45,-.1,.5,2],[1.4,4.5,0,.5,0]]){
    const top = ['#3f8a34','#4f9c3a','#69b044'][cl];
    blob(crown, [x,y,z], [r*.82,r*.68,r*.82], top, '#1f4f24', { bump:.3, freq:3, mottle:.2 });
    fur(crown, [x,y,z], [r*.84,r*.7,r*.84], top, '#9fd456', Math.round(150*r), .26, [0,-.15,0]); }
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*4 + i*Math.PI)*.4 : 0);
    arms.forEach((a,i) => a.rotation.x = wind > 0 ? -2.3*Math.min(1,(.5-wind)*3) : Math.sin(t*2+i*2)*.12); crown.rotation.z = Math.sin(t*1.7)*.02; body.rotation.z = Math.sin(t*1.7)*.02; } };
}
