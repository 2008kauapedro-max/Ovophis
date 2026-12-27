// Armaduras das relíquias: casca moldada no corpo, com os enfeites só onde eles existem de verdade.
import * as THREE from 'three';
import { FIT, cut, measure, skinned, pin } from './veste.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const { min, max, abs } = Math;
const made = new Map(), shared = (k, fn) => made.get(k) || made.set(k, fn()).get(k);
// estampas desenhadas na hora: escamas, penas, pelo, couro
function pattern(kind){
  return shared('tex' + kind, () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e6e6e6'; x.fillRect(0,0,128,128);
    let s = 7; const rnd = () => (s = (s*16807) % 2147483647)/2147483647;
    if (kind === 'escama' || kind === 'penas') for (let j = 9; j >= 0; j--) for (let i = -1; i < 9; i++){ const px = i*16 + (j%2)*8, py = j*14, g = x.createLinearGradient(0, py, 0, py + 20); g.addColorStop(0, '#fff'); g.addColorStop(1, '#8d8d8d'); x.fillStyle = g;
      x.beginPath(); if (kind === 'escama') x.arc(px + 8, py + 6, 10, 0, Math.PI*2); else x.ellipse(px + 8, py + 9, 6, 13, 0, 0, Math.PI*2); x.fill(); x.strokeStyle = '#555'; x.lineWidth = 1.2; x.stroke(); }
    else if (kind === 'pelo') for (let i = 0; i < 900; i++){ const px = rnd()*128, py = rnd()*128; x.strokeStyle = `hsl(0,0%,${50 + rnd()*48}%)`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd()*4 - 2, py + 7 + rnd()*5); x.stroke(); }
    else if (kind === 'couro') for (let i = 0; i < 2600; i++){ x.fillStyle = `hsl(0,0%,${70 + rnd()*30}%)`; x.fillRect(rnd()*128, rnd()*128, 2, 2); }
    else if (kind === 'placa'){ for (let i = 0; i < 90; i++){ x.strokeStyle = `hsla(0,0%,${rnd() < .5 ? 100 : 60}%,.12)`; x.beginPath(); const px = rnd()*128, py = rnd()*128; x.moveTo(px, py); x.lineTo(px + rnd()*30 - 15, py + rnd()*6); x.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.colorSpace = THREE.SRGBColorSpace; return t; });
}
const metal = (color, extra) => shared('m' + color, () => new THREE.MeshPhongMaterial(Object.assign({ color, specular:0x8a8a8a, shininess:42, vertexColors:false }, extra)));
const cloth = (color, tex) => shared('c' + color + tex, () => new THREE.MeshLambertMaterial({ color, map:tex ? pattern(tex) : null }));
const shell = (base, tex) => shared('s' + base + tex, () => { const m = tex === 'placa' ? new THREE.MeshPhongMaterial({ color:base, specular:0x999999, shininess:48 }) : new THREE.MeshLambertMaterial({ color:base });
  m.map = pattern(tex); m.vertexColors = true; m.side = THREE.DoubleSide; return m; });

// peitoral: [cor, estampa, cor do enfeite, pedra, manga, ombreira]
const CHEST = {
  coruja:[0xb9966a,'penas',0x5b3f28,0xffb332,.12,true], escama:[0x3f9a58,'escama',0x1f5232,0x35e08a,.12,true], dourada:[0xe0ab3c,'placa',0x8a5f14,0xe0344a,.1,true],
  manto:[0x2f56b8,'couro',0xd8ac45,0x49c8ff,.97,false], patrulheiro:[0x6f5134,'couro',0x35402c,0xd8a44a,.97,false], pele:[0x8d735a,'pelo',0xd9cdb8,0x56b8ff,.3,false],
  espinhos:[0x55565f,'placa',0x2c2c34,0xd63b3b,.1,true],
};
const HELM = { viking:[0x9aa1ab,'placa'], cavaleiro:[0xaeb6c2,'placa'], caveira:[0xd8ceb4,'couro'], capuz:[0x3b56a8,'couro'] };
const BOOT = { botas:[0x6b4327,'couro',.6,0x3c2414], grevas:[0xa6adb8,'placa',1.02,0x6a707c] };

// chifre ou espinho: afina até a ponta, seguindo uma curva
function horn(pts, r, material, seg = 12){
  const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, seg, r, 8), p = geo.attributes.position;
  for (let j = 0; j <= seg; j++){ const c = curve.getPointAt(j/seg), k = 1 - j/seg*.92; for (let i = 0; i <= 8; i++){ const n = j*9 + i, v = V(p.getX(n), p.getY(n), p.getZ(n)).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); } }
  geo.computeVertexNormals(); geo.userData.own = true; return new THREE.Mesh(geo, material);
}
const gem = (r, color) => new THREE.Mesh(shared('gem' + r, () => new THREE.OctahedronGeometry(r, 1)), metal(color, { emissive:new THREE.Color(color).multiplyScalar(.25) }));
const box = (w, h, d, material) => new THREE.Mesh(shared(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), material);
// ponto mais à frente (ou atrás) do corpo numa altura
function surface(mesh, y, x = 0, back = false){
  const p = mesh.geometry.attributes.position; let z = back ? 9 : -9;
  for (let i = 0; i < p.count; i++) if (abs(p.getY(i) - y) < .045 && abs(p.getX(i) - x) < .07) z = back ? min(z, p.getZ(i)) : max(z, p.getZ(i));
  return abs(z) < 9 ? z : 0;
}

// tamanho da cabeça de cada corpo, para o elmo vestir certo
function headBox(g, mesh, L){
  return shared('cabeca' + g, () => { const p = mesh.geometry.attributes.position; let x = 0, front = -9, back = 9, top = 0;
    for (let i = 0; i < p.count; i++){ const y = p.getY(i); if (y < L.eye - .01) continue; const ax = abs(p.getX(i)); top = max(top, y); if (y > L.eye + .025) x = max(x, ax); front = max(front, p.getZ(i)); back = min(back, p.getZ(i)); }
    return { rx:x + .016, rz:(front - back)/2 + .012, cz:(front + back)/2, top }; });
}
export function wearArmor(ctx, armor){
  const { g, rig, bones, body, L } = ctx;
  const put = (bone, obj, x, y, z, rx = 0, ry = 0, rz = 0) => { obj.position.set(x,y,z); obj.rotation.set(rx,ry,rz); pin(bones, body, bone, obj); return obj; };
  const wrap = (name, f, off, mat, opt) => skinned(rig, bones, body, cut(g, body, name, f, off, opt), mat);
  const paintEdge = trim => (p, n, f) => f < .016 ? trim : [1,1,1];

  const c = CHEST[armor.chest];
  if (c){
    const [color, tex, trim, stone, sleeve, pads] = c, mat = shell(color, tex), dark = [.45,.45,.45];
    const rim = new THREE.Color(trim), base = new THREE.Color(color), k = [rim.r/base.r, rim.g/base.g, rim.b/base.b].map(v => min(v, 6));
    wrap('peito' + armor.chest, FIT.top(L, sleeve, 0, .0), tex === 'placa' ? .038 : .03, mat, { soft:true, paint:(p, n, f) => f < .022 ? k : [1,1,1] });
    // cinto
    wrap('cinto', p => abs(p.x) > L.sx ? -1 : .03 - abs(p.y - (L.hip + .06)), .046, cloth(0x3a2a1c, 'couro'), { hem:0, soft:true });
    if (pads) for (const s of [-1,1]) for (let n = 0; n < 2; n++){
      const plate = new THREE.Mesh(shared('placa-ombro', () => new THREE.SphereGeometry(1, 20, 10, 0, Math.PI*2, 0, Math.PI*.52)), metal(n ? color : trim, { side:THREE.DoubleSide }));
      plate.scale.set(.085 - n*.008, .06, .1 - n*.008); put(s > 0 ? 'upperarml' : 'upperarmr', plate, s*(L.sx + .035 + n*.055), L.arm + .028 - n*.012, -.035, 0, 0, -s*(.28 + n*.28));
    }
    const front = surface(body, L.chest + .05);
    put('chest', gem(.032, stone), 0, L.chest + .06, front + .05); put('chest', new THREE.Mesh(shared('aro', () => new THREE.TorusGeometry(.038, .008, 8, 20)), metal(0xd8ac45)), 0, L.chest + .06, front + .046);
    if (armor.chest === 'espinhos') for (const s of [-1,1]) for (const [dx, h] of [[-.01,.1],[.045,.13],[.095,.09]]) put(s > 0 ? 'upperarml' : 'upperarmr', horn([V(0,0,0), V(s*.02,h*.6,0), V(s*.05,h,0)], .024, metal(0xc9ccd4)), s*(L.sx + dx), L.arm + .075, -.04);
    if (armor.chest === 'pele' || armor.chest === 'coruja'){ const fur = new THREE.Mesh(shared('gola', () => new THREE.TorusGeometry(.1, .045, 10, 24)), cloth(trim, 'pelo')); fur.scale.set(1.25, 1, 1); put('chest', fur, 0, L.neck - .02, -.03, Math.PI/2 - .2); }
    if (armor.chest === 'manto'){   // capa só nas costas
      const geo = new THREE.PlaneGeometry(1, 1, 10, 12), p = geo.attributes.position, top = L.arm + .05, bottom = L.knee - .05, back = surface(body, L.chest, 0, true) - .07;
      for (let i = 0; i < p.count; i++){ const u = p.getX(i)*2, k = .5 - p.getY(i), y = top + (bottom - top)*k, w = .19 + k*.1; p.setXYZ(i, u*w, y, back - k*.14 + u*u*.07 + Math.sin(u*9)*.012*k); }
      geo.computeVertexNormals(); geo.userData.own = true; const cape = new THREE.Mesh(geo, shared('capa', () => new THREE.MeshLambertMaterial({ color:0x24408f, side:THREE.DoubleSide, map:pattern('couro') }))); put('chest', cape, 0, 0, 0);
    }
  }

  const h = HELM[armor.head];
  if (h && armor.head !== 'capuz'){
    const [color, tex] = h, k = armor.head, H = headBox(g, body, L), { rx, rz, cz } = H, brow = L.eye + .04, top = H.top + .018;
    const skinMat = tex === 'placa' ? metal(color, { map:pattern('placa'), side:THREE.DoubleSide }) : cloth(color, tex);
    const gold = metal(k === 'viking' ? 0x8a6a35 : 0xd8ac45);
    // calota: da sobrancelha até o alto
    const dome = new THREE.Mesh(shared('calota', () => new THREE.SphereGeometry(1, 28, 14, 0, Math.PI*2, 0, Math.PI/2)), skinMat);
    dome.scale.set(rx, top - brow, rz); put('head', dome, 0, brow, cz);
    const band = new THREE.Mesh(shared('aro-elmo', () => new THREE.CylinderGeometry(1, 1, 1, 32, 1, true)), metal(k === 'caveira' ? 0x6d5f48 : 0x8a6a35, { side:THREE.DoubleSide }));
    band.scale.set(rx*1.02, .026, rz*1.02); put('head', band, 0, brow + .008, cz);
    // proteção de nuca e orelhas: aberta na frente (nada de rosto duplicado atrás)
    const low = k === 'cavaleiro' ? L.neck + .035 : L.head + .045, open = k === 'cavaleiro' ? .34 : 1.15;
    const skirt = new THREE.Mesh(shared('saia' + open, () => new THREE.CylinderGeometry(1, 1.04, 1, 30, 1, true, open, Math.PI*2 - open*2)), skinMat);
    skirt.scale.set(rx, brow - low, rz); put('head', skirt, 0, (brow + low)/2, cz);
    if (k === 'viking'){
      for (const s of [-1,1]) put('head', horn([V(0,0,0), V(s*.09,.005,0), V(s*.13,.065,.01), V(s*.11,.14,.03)], .032, cloth(0xe8dfc4)), s*rx*.93, brow + .045, cz);
      put('head', box(.024, .085, .016, gold), 0, brow - .03, cz + rz + .004);
      put('head', box(.022, .014, rz*1.3, gold), 0, top + .002, cz);
    }
    if (k === 'cavaleiro'){
      const guard = new THREE.Mesh(shared('viseira', () => new THREE.CylinderGeometry(1, .96, 1, 20, 1, true, -.6, 1.2)), skinMat);
      const eyeY = L.eye, gapTop = eyeY + .013, gapLow = eyeY - .013;
      guard.scale.set(rx*1.01, gapLow - low, rz*1.03); put('head', guard, 0, (gapLow + low)/2, cz);
      const lid = new THREE.Mesh(shared('testeira', () => new THREE.CylinderGeometry(1, 1, 1, 20, 1, true, -.6, 1.2)), skinMat);
      lid.scale.set(rx*1.01, brow - gapTop, rz*1.02); put('head', lid, 0, (brow + gapTop)/2, cz);
      put('head', box(.014, brow - low, .012, gold), 0, (brow + low)/2, cz + rz*1.03);
      put('head', horn([V(0,0,.07), V(0,.075,.02), V(0,.07,-.08), V(0,-.02,-.15)], .032, cloth(0xc0303a, 'pelo'), 16), 0, top, cz);
    }
    if (k === 'caveira'){   // um crânio na testa e chifres virados para trás
      const bone = cloth(0xf3ead2, 'couro'), skull = new THREE.Group(), ball = new THREE.Mesh(shared('cranio', () => new THREE.SphereGeometry(.042, 16, 12)), bone); ball.scale.set(1, .9, .6); skull.add(ball);
      for (const s of [-1,1]){ const eye = gem(.011, 0xd61f2c); eye.position.set(s*.017, .002, .025); skull.add(eye); }
      const jaw = box(.036, .02, .02, bone); jaw.position.set(0, -.038, .008); skull.add(jaw); put('head', skull, 0, brow + .04, cz + rz - .004, -.25);
      for (const s of [-1,1]) put('head', horn([V(0,0,0), V(s*.07,.06,-.01), V(s*.08,.12,-.07), V(s*.05,.14,-.16)], .027, bone), s*rx*.8, brow + .06, cz);
    }
  }

  const b = BOOT[armor.boots];
  if (b){
    const [color, tex, high, trim] = b, topY = L.ankle + (L.knee - L.ankle)*min(high, .9);
    wrap('bota' + armor.boots, FIT.feet(L, topY), .025, shell(color, tex), { smooth:true, sole:0, paint:(p, n, f) => p.y < .03 ? [.3,.28,.26] : f < .02 ? [.55,.55,.55] : [1,1,1] });
    if (armor.boots === 'grevas') for (const s of [-1,1]) put(s > 0 ? 'lowerlegl' : 'lowerlegr', new THREE.Mesh(shared('joelho', () => new THREE.SphereGeometry(.048, 16, 10, 0, Math.PI*2, 0, Math.PI/2)), metal(0x8d95a3)), s*.114, L.knee - .012, surface(body, L.knee, s*.114) + .002, Math.PI/2);
  }

  if (armor.hands === 'manoplas'){
    const mid = L.ex + (L.wx - L.ex)*.3;
    wrap('manopla', FIT.hands(L, mid), .014, shell(0xaab2be, 'placa'), { paint:(p) => abs(abs(p.x) - (L.wx - .02)) < .018 || abs(p.x) < mid + .025 ? [.62,.5,.3] : [1,1,1] });
  }

  if (armor.neck){
    const stone = { sol:0xffb020, penas:0x4fc3c9, cristal:0xa06bff, presa:0xf1e8d0 }[armor.neck] || 0xd8ac45, lift = c ? .045 : .02;
    const y = L.chest + .075, z = surface(body, y) + lift + .012, chain = new THREE.CatmullRomCurve3([V(-.085, L.neck - .02, surface(body, L.neck - .03, -.07) + lift - .01), V(-.04, y + .06, surface(body, y + .06) + lift), V(0, y + .02, z), V(.04, y + .06, surface(body, y + .06) + lift), V(.085, L.neck - .02, surface(body, L.neck - .03, .07) + lift - .01)]);
    const geo = new THREE.TubeGeometry(chain, 24, .006, 6); geo.userData.own = true; put('chest', new THREE.Mesh(geo, metal(0xd8ac45)), 0, 0, 0);
    const pend = armor.neck === 'presa' ? horn([V(0,0,0), V(.006,-.04,.008), V(-.004,-.075,.008)], .014, metal(stone)) : gem(.024, stone);
    put('chest', pend, 0, y, z + .008);
  }
}
