// Lobo, urso, leão e dragão: servem de pet (e o lobo também é monstro). update(t, andando, ataque 0..1)
import * as THREE from 'three';
import { blob, limb, fur, eye, WET } from './organic.js';

const sub = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g; };
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const BONE = '#f4ecd6', DARK = '#17121a';
const claw = (p, x, y, z, r = .028) => limb(p, [[x,y,z],[x,y - .005,z + .07],[x,y - .06,z + .1]], r, .002, BONE, '#b9ad8e', { mat:WET });
const tooth = (p, x, y, z, len, r = .024) => limb(p, [[x,y,z],[x,y - len*.6,z + .012],[x,y - len,z - .006]], r, .002, BONE, BONE, { mat:WET });

// perna com ombro/coxa, joelho, pata com dedos e unhas
function paw(parent, x, y, z, s, { c, belly, pad, thick = 1, hind = false }){
  const l = sub(parent, x, y, z), k = sub(l, 0, -.3, hind ? -.04 : .03), T = thick;
  limb(l, [[0,.08,0],[0,-.14,hind ? .05 : -.02],[0,-.38,hind ? -.055 : .04]], .185*T*(hind ? 1.12 : 1), .12*T, c, c, { bulge:.02 });
  blob(l, [0,.01,0], [.17*T,.19,.19*T*(hind ? 1.15 : 1)], c, c, { bump:.03 }); 
  limb(k, [[0,.11,hind ? .02 : -.01],[0,-.16,hind ? -.09 : 0],[0,-.31,.05]], .12*T, .09*T, c, belly);
  blob(k, [0,-.3,.09], [.125*T,.08,.17*T], belly, mix(belly, '#000000', .25), { bump:.03 });
  for (let i = -1; i <= 1; i++){ blob(k, [i*.07*T,-.33,.23*T], [.044*T,.045,.065], belly, mix(belly, '#000000', .2), { bump:.02 }); claw(k, i*.07*T, -.31, .27*T); }
  return [l, k, hind];
}
function walk(legs, t, moving, speed, amp){
  legs.forEach(([l, k], i) => { const a = t*speed + (i === 1 || i === 2 ? Math.PI : 0);
    l.rotation.x = moving ? Math.sin(a)*amp : 0; k.rotation.x = moving ? Math.max(0, Math.cos(a))*amp*.9 : 0; });
}
// cabeça de mamífero: crânio, focinho, boca que abre, orelhas
function headOf(parent, { c, light, eyes, muzzle = .3, round = 1, ear = 'point', brow = true }){
  const h = sub(parent), jaw = sub(h, 0, -.15, .14);
  blob(h, [0,0,0], [.34*round,.31,.32], c, mix(c, light, .6), { bump:.045 });
  limb(h, [[0,-.02,.12],[0,-.06,.14 + muzzle*.6],[0,-.07,.16 + muzzle]], .18*round, .105*round, mix(c, light, .35), light);
  blob(h, [0,-.035,.2 + muzzle], [.082*round,.058,.055], '#2a222c', DARK, { bump:.02, mat:WET });
  limb(jaw, [[0,0,0],[0,-.02,muzzle*.55],[0,-.005,muzzle]], .12*round, .06*round, light, mix(light, '#000000', .2));
  blob(jaw, [0,.03,muzzle*.55], [.08,.025,muzzle*.45], '#d4637a', '#8a2c42', { bump:.01 });
  for (const s of [-1,1]){
    tooth(h, s*.075*round, -.15, .1 + muzzle, .075); tooth(jaw, s*.055*round, .04, muzzle*.9, -.05, .016);
    eye(h, [s*.15*round,.07,.27], .062, eyes, { turn:s*.32, slit:ear !== 'round' });
    if (brow) limb(h, [[s*.06,.13,.31],[s*.17,.17,.3],[s*.27*round,.12,.22]], .042, .02, mix(c, '#000000', .2), c);
    for (let i = 0; i < 3; i++) blob(h, [s*(.1 + i*.012),-.07 - i*.028,.16 + muzzle*.7 - i*.04], [.009,.009,.009], DARK);
    if (ear === 'point'){
      limb(h, [[s*.19,.2,-.02],[s*.28,.42,-.05],[s*.3,.6,-.09]], .12, .004, c, mix(c, '#000000', .3));
      limb(h, [[s*.2,.26,.04],[s*.265,.41,.015],[s*.29,.52,-.04]], .06, .003, '#d98d9b', '#a5566a');
    } else {
      blob(h, [s*.25*round,.27,-.02], [.11,.11,.055], c, c, { bump:.03 }); blob(h, [s*.245*round,.27,.022], [.062,.062,.03], '#c98a86', '#8d5350', { bump:.02 });
    }
  }
  return [h, jaw];
}
function tailChain(parent, at, n, len, r0, r1, c, c2, droop){
  const links = []; let p = sub(parent, ...at);
  for (let i = 0; i < n; i++){ const r = r0 + (r1 - r0)*(i/n), j = i ? sub(p, 0, droop, -len) : p;
    limb(j, [[0,0,.03],[0,droop*.5,-len*.55],[0,droop,-len - .03]], r, r + (r1 - r0)/n, c, c2); links.push(j); p = j; }
  return links;
}

export function makeWolf(color = 0x6b7390){
  const c = '#' + new THREE.Color(color).getHexString(), light = mix(c, '#ffffff', .72), dark = mix(c, '#000000', .34);
  const g = new THREE.Group(), body = sub(g), legs = [];
  blob(body, [0,.86,.26], [.4,.43,.46], c, light); blob(body, [0,.84,-.34], [.33,.34,.46], c, mix(c, light, .7));
  fur(body, [0,.86,.26], [.4,.43,.46], c, dark, 330, .17, [0,-.35,-1]); fur(body, [0,.84,-.34], [.33,.34,.46], c, mix(c, light, .25), 260, .15, [0,-.35,-1]);
  limb(body, [[0,.95,.45],[0,1.12,.66],[0,1.24,.76]], .29, .2, c, light);
  fur(body, [0,.98,.55], [.31,.32,.26], light, '#ffffff', 190, .2, [0,-1,-.25]);
  const [head, jaw] = headOf(body, { c, light, eyes:0xffc52e, muzzle:.32 }); head.position.set(0,1.34,.86);
  fur(head, [0,-.01,-.08], [.33,.3,.24], c, light, 170, .14, [0,-.3,-1]);
  for (const x of [-.25,.25]) legs.push(paw(body, x, .66, .42, x, { c, belly:light }));
  for (const x of [-.23,.23]) legs.push(paw(body, x, .66, -.52, x, { c, belly:light, hind:true }));
  const tail = tailChain(body, [0,.94,-.72], 4, .19, .12, .02, c, mix(c, light, .5), .015);
  tail.forEach((j, i) => fur(j, [0,0,-.1], [.14 - i*.022,.14 - i*.022,.15], c, i > 1 ? light : dark, 80, .17 - i*.02, [0,-.2,-1]));
  return { group:g, update(t, moving, atk = 0){ walk(legs, t, moving, 13, .6);
    tail.forEach((j,i) => { j.rotation.y = Math.sin(t*(moving ? 7 : 3) - i*.6)*.17; j.rotation.x = i ? .05 : .35 + (moving ? -.3 : 0); });
    const bite = atk > 0 ? Math.sin((1 - atk)*Math.PI) : 0;
    head.position.set(0, 1.34 + Math.sin(t*2.5)*.02 - bite*.1, .86 + bite*.22); head.rotation.z = atk > 0 ? Math.sin(atk*28)*.25 : 0; jaw.rotation.x = .12 + bite*.6 + (moving ? 0 : Math.max(0, Math.sin(t*5))*.05); } };
}
export function makeBear(){
  const c = '#6b4326', light = '#c39b72', dark = '#3a2213';
  const g = new THREE.Group(), body = sub(g), legs = [], trunk = sub(body, 0, .62, -.45), up = sub(trunk, 0, -.62, .45);
  blob(up, [0,.98,.22], [.62,.62,.6], c, mix(c, light, .35)); blob(up, [0,.88,-.34], [.55,.54,.55], c, mix(c, light, .25));
  fur(up, [0,.98,.22], [.62,.62,.6], c, '#8a5c36', 480, .15, [0,-.6,-.8]); fur(up, [0,.88,-.34], [.55,.54,.55], c, dark, 360, .14, [0,-.6,-.8]);
  blob(up, [0,1.42,.1], [.4,.25,.38], c, c); fur(up, [0,1.42,.1], [.4,.25,.38], c, '#946640', 170, .15, [0,-.2,-1]);
  const [head, jaw] = headOf(up, { c, light, eyes:0x6a3a12, muzzle:.24, round:1.18, ear:'round' }); head.position.set(0,1.28,.82);
  fur(head, [0,.01,-.07], [.39,.31,.26], c, '#8a5c36', 180, .11, [0,-.2,-1]);
  for (const x of [-.37,.37]) legs.push(paw(up, x, .68, .42, x, { c, belly:dark, thick:1.5 }));
  for (const x of [-.33,.33]) legs.push(paw(body, x, .68, -.5, x, { c, belly:dark, thick:1.5, hind:true }));
  blob(up, [0,1.0,-.88], [.14,.13,.13], c, dark, { bump:.1 });
  return { group:g, update(t, moving, atk = 0){ walk(legs, t, moving, 9, .5);
    // ataque: fica em pé nas patas de trás e desce as garras
    const rear = atk > 0 ? Math.sin((1 - atk)*Math.PI) : 0; trunk.rotation.x = -rear*.75;
    legs[0][0].rotation.x += -rear*(1.3 + Math.sin(atk*22)*.5); legs[1][0].rotation.x += -rear*(1.3 - Math.sin(atk*22)*.5);
    head.position.y = 1.28 + Math.sin(t*2)*.02; head.rotation.x = rear*.4; jaw.rotation.x = .1 + rear*.55;
    up.scale.y = 1 + Math.sin(t*2.2)*.01; } };
}
export function makeLion(){
  const c = '#d79a3e', light = '#f6dfae', mane = '#8a4614', maneD = '#4d240a';
  const g = new THREE.Group(), body = sub(g), legs = [];
  blob(body, [0,.9,.26], [.4,.44,.46], c, light, { mottle:.06 }); blob(body, [0,.86,-.36], [.32,.33,.48], c, light, { mottle:.06 });
  limb(body, [[0,.98,.42],[0,1.14,.62],[0,1.28,.76]], .3, .22, c, light);
  const [head, jaw] = headOf(body, { c, light, eyes:0xffb21e, muzzle:.22, round:1.08, ear:'round' }); head.position.set(0,1.4,.86);
  // juba em camadas de tufos, em volta da cara
  const ring = sub(head, 0, -.02, -.17);
  blob(ring, [0,0,-.04], [.45,.47,.27], mane, maneD, { bump:.12, freq:5 }); fur(ring, [0,0,-.04], [.46,.48,.28], mane, '#c87a28', 520, .24, [0,-.45,-.7]);
  for (let i = 0; i < 20; i++){ const a = i/20*6.283, x = Math.cos(a), y = Math.sin(a);
    limb(ring, [[x*.3,y*.32,.08],[x*.47,y*.5 - .03,.02],[x*.55,y*.58 - .12,-.12]], .085, .004, i%2 ? mane : '#a35a1c', maneD); }
  limb(body, [[0,1.1,.66],[0,.8,.6],[0,.6,.42]], .22, .03, mane, maneD);
  fur(body, [0,.95,.55], [.3,.34,.24], mane, maneD, 190, .2, [0,-1,-.1]);
  for (const x of [-.25,.25]) legs.push(paw(body, x, .66, .42, x, { c, belly:light, thick:1.15 }));
  for (const x of [-.22,.22]) legs.push(paw(body, x, .66, -.54, x, { c, belly:light, hind:true }));
  const tail = tailChain(body, [0,.94,-.76], 5, .18, .065, .035, c, c, .02);
  const end = sub(tail[4], 0, .03, -.2); blob(end, [0,0,-.04], [.09,.09,.14], mane, maneD, { bump:.15, freq:5 }); fur(end, [0,0,-.04], [.1,.1,.15], mane, maneD, 90, .14, [0,0,-1]);
  return { group:g, update(t, moving, atk = 0){ walk(legs, t, moving, 11, .62);
    tail.forEach((j,i) => { j.rotation.x = [-.2,.18,.22,.24,.2][i] + (i ? 0 : .5); j.rotation.y = Math.sin(t*2.6 - i*.7)*.2; });
    const bite = atk > 0 ? Math.sin((1 - atk)*Math.PI) : 0;
    head.position.set(0, 1.4 + Math.sin(t*2.2)*.018 - bite*.12, .86 + bite*.24);
    // morde e sacode a cabeça
    head.rotation.z = atk > 0 && atk < .7 ? Math.sin(atk*34)*.35 : 0; head.rotation.y = atk > 0 && atk < .7 ? Math.sin(atk*34)*.25 : 0; jaw.rotation.x = .08 + bite*.65; } };
}
export function makeDragon(){
  const c = '#3b2a63', dark = '#160f2a', belly = '#e0a24a', red = '#b02848';
  const g = new THREE.Group(), body = sub(g), legs = [], wings = [];
  blob(body, [0,.92,.2], [.4,.42,.5], c, belly, { mat:WET, mottle:.2 }); blob(body, [0,.84,-.34], [.34,.34,.48], c, belly, { mat:WET, mottle:.2 });
  for (let i = 0; i < 6; i++) blob(body, [0,.66 + (i < 2 ? .06 : 0) + i*.004,.5 - i*.19], [.25 - i*.012,.1,.13], belly, '#a06a22', { bump:.02, mat:WET });
  const neck = sub(body, 0, 1.08, .52);
  limb(neck, [[0,-.1,-.06],[0,.3,.18],[0,.62,.16],[0,.74,.3]], .24, .15, c, c, { mat:WET, ridges:9, mottle:.2 });
  limb(neck, [[0,-.14,.12],[0,.22,.36],[0,.54,.3],[0,.64,.4]], .12, .07, belly, '#a06a22', { mat:WET, ridges:11 });
  const head = sub(neck, 0, .82, .38), jaw = sub(head, 0, -.1, .06);
  blob(head, [0,0,0], [.26,.22,.27], c, dark, { bump:.08, mat:WET, mottle:.2 });
  limb(head, [[0,0,.1],[0,-.02,.36],[0,0,.58]], .17, .09, c, dark, { mat:WET, mottle:.2 });
  limb(jaw, [[0,0,0],[0,-.05,.24],[0,-.01,.46]], .12, .045, belly, '#8a561c', { mat:WET });
  blob(jaw, [0,.02,.22], [.075,.022,.2], '#e8584a', '#8a1c2c', { bump:.01 });
  for (const s of [-1,1]){
    eye(head, [s*.17,.07,.19], .068, 0xffc21a, { slit:true, turn:s*.55, glowing:.9 });
    limb(head, [[s*.07,.15,.26],[s*.2,.2,.16],[s*.3,.22,-.02]], .06, .008, dark, c, { mat:WET });
    limb(head, [[s*.14,.14,-.08],[s*.24,.36,-.3],[s*.28,.44,-.62]], .085, .004, '#efe0b4', '#8a6a3a', { ridges:8, mat:WET });
    limb(head, [[s*.21,.02,-.12],[s*.34,.08,-.3],[s*.4,.05,-.46]], .05, .003, '#efe0b4', '#8a6a3a', { mat:WET });
    blob(head, [s*.05,.06,.57], [.025,.02,.025], '#0a0610');
    for (let i = 0; i < 4; i++) tooth(head, s*(.1 - i*.012), -.09, .22 + i*.1, .06 + (i === 3 ? .025 : 0), .018);
  }
  const fireBall = sub(head, 0, -.08, .78);
  const fire = [[0xff5a14,.17],[0xffd23e,.1]].map(([col, r]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.85 })); fireBall.add(m); return m; });
  for (let i = 0; i < 10; i++){ const z = .42 - i*.13, y = 1.33 - Math.abs(i-2)*.022;
    limb(body, [[0,y - .06,z],[0,y + .08,z - .03],[0,y + .16 - i*.006,z - .13]], .05, .003, red, '#5a0f24', { mat:WET }); }
  const paws = { c, belly:dark, thick:1.05 };
  for (const x of [-.31,.31]) legs.push(paw(body, x, .68, .36, x, paws));
  for (const x of [-.29,.29]) legs.push(paw(body, x, .68, -.5, x, { ...paws, hind:true }));
  const tail = tailChain(body, [0,.86,-.72], 7, .22, .24, .03, c, dark, -.025);
  tail.slice(0,6).forEach((j,i) => limb(j, [[0,.18 - i*.022,-.05],[0,.28 - i*.028,-.1],[0,.32 - i*.034,-.2]], .035, .002, red, '#5a0f24'));
  limb(tail[6], [[0,0,-.18],[0,.01,-.34],[0,0,-.46]], .11, .002, red, '#5a0f24', { mat:WET });
  for (const s of [-1,1]){
    const w = sub(body, s*.28, 1.24, .12), elbow = [s*.66,.6,-.08], wrist = [s*1.18,.92,-.04], tips = [[s*2.25,.86,-.3],[s*1.95,.12,-.42],[s*1.28,-.2,-.44],[s*.5,-.2,-.4]];
    limb(w, [[0,0,0],elbow,wrist], .11, .06, c, dark, { mat:WET });
    for (const tp of tips.slice(0,3)) limb(w, [wrist, wrist.map((v,i) => (v + tp[i])/2 + (i === 1 ? .1 : 0)), tp], .048, .006, mix(c, '#ffffff', .1), dark, { mat:WET });
    claw(w, ...wrist, .045);
    const sh = new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(elbow[0],elbow[1]); sh.lineTo(wrist[0],wrist[1]); sh.quadraticCurveTo(s*1.8,1.08, tips[0][0],tips[0][1]);
    sh.quadraticCurveTo(s*1.9,.55, tips[1][0],tips[1][1]); sh.quadraticCurveTo(s*1.55,.25, tips[2][0],tips[2][1]); sh.quadraticCurveTo(s*.92,.14, tips[3][0],tips[3][1]); sh.quadraticCurveTo(s*.2,-.1, 0,-.16);
    const sg = new THREE.ShapeGeometry(sh, 14), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++){ const x = Math.abs(p.getX(i)); p.setZ(i, -.04 - .36*Math.min(1, x/1.8) - Math.sin(x*4)*.03); }
    sg.computeVertexNormals();
    const m = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color:red, emissive:0x2a0610, side:THREE.DoubleSide, roughness:.5 })); m.castShadow = true; w.add(m);
    wings.push([w,s]);
  }
  return { group:g, update(t, moving, atk = 0){ walk(legs, t, moving, 11, .55);
    wings.forEach(([w,s]) => { w.rotation.z = s*(.05 + Math.sin(t*(moving ? 9 : 2.4))*(moving ? .38 : .12)); w.rotation.y = s*(moving ? 0 : .32); });
    tail.forEach((j,i) => { j.rotation.y = Math.sin(t*2.6 - i*.6)*.13; j.rotation.x = i ? 0 : -.06; });
    // bola de fogo: puxa o ar, abre a boca e cospe
    const br = atk > 0 ? Math.sin((1 - atk)*Math.PI) : 0;
    neck.rotation.x = -br*.3 + (atk > 0 && atk < .5 ? .45 : 0) + Math.sin(t*2)*.03; jaw.rotation.x = .1 + br*.6;
    fireBall.visible = atk > 0; fireBall.position.z = .72 + Math.max(0, .5 - atk)*3.2; const k = atk > .5 ? (1 - atk)*2.4 : 1.2; fireBall.scale.setScalar(Math.max(.05, k)); fire.forEach((f,i) => f.rotation.set(t*9 + i, t*7, 0)); } };
}
