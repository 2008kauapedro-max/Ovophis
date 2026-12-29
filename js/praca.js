// Praça central: chafariz com o ovo preto, piso em mosaico, bancos, canteiros e bandeirinhas.
// Tudo que é do mesmo material vira uma malha só, para pesar pouco.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FONTE = { x:0, z:-4, r:2.75 };

function tex(name, color, rx = 1, ry = rx){
  const t = new THREE.TextureLoader().load(`assets/p/${name}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// relevo tirado do próprio desenho: claro = alto
export function reliefFrom(canvas, strength = 2){
  const W = canvas.width, H = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d'), img = x.createImageData(W, H);
  const h = (i, j) => { const p = (((j + H) % H)*W + ((i + W) % W))*4; return (src[p] + src[p+1] + src[p+2])/765; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++){
    const dx = (h(i-2, j) - h(i+2, j))*strength, dy = (h(i, j+2) - h(i, j-2))*strength, l = Math.hypot(dx, dy, 1), p = (j*W + i)*4;
    img.data[p] = (dx/l*.5 + .5)*255; img.data[p+1] = (dy/l*.5 + .5)*255; img.data[p+2] = (1/l*.5 + .5)*255; img.data[p+3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function waterRelief(){
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), img = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++){ const a = i/128*6.283, b = j/128*6.283, v = 128 + 40*(Math.sin(a*3 + Math.sin(b*2)) + Math.sin(b*4 + a) + Math.sin((a+b)*2)); const p = (j*128 + i)*4; img.data[p] = img.data[p+1] = img.data[p+2] = v; img.data[p+3] = 255; }
  x.putImageData(img, 0, 0); return reliefFrom(c, 1.6);
}

export function buildPlaza(parent, obstacles){
  const root = new THREE.Group(), deco = new THREE.Group(); parent.add(root); root.add(deco);
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  const M = {
    pedra:lam({ color:0xd8cfc0, map:tex('pedra', true, 2, 1), normalMap:tex('pedra_n', false, 2, 1), side:THREE.DoubleSide }),
    escura:lam({ color:0x6f6678, map:tex('pedra', true), normalMap:tex('pedra_n') }),
    madeira:lam({ color:0xc99a66, map:tex('madeira', true), normalMap:tex('madeira_n') }),
    ovo:new THREE.MeshPhongMaterial({ color:0x1d1730, specular:0x8a6cff, shininess:40 }),
    brilho:new THREE.MeshBasicMaterial({ color:0xc79bff }),
    folha:lam({ color:0x4f9a3c }), terra:lam({ color:0x4a3524 }),
    flor1:lam({ color:0xff5d73 }), flor2:lam({ color:0xffd23e }), flor3:lam({ color:0xc56cf0 }),
    pano1:lam({ color:0x7b4bd6, side:THREE.DoubleSide }), pano2:lam({ color:0xf2c14e, side:THREE.DoubleSide }), corda:lam({ color:0x3a2f28 }),
    chao1:lam({ color:0xb9aa92, polygonOffset:true, polygonOffsetFactor:-5, polygonOffsetUnits:-5 }),
    chao2:lam({ color:0x6d5a86, polygonOffset:true, polygonOffsetFactor:-6, polygonOffsetUnits:-6 }),
    chao3:lam({ color:0xd9b45c, polygonOffset:true, polygonOffsetFactor:-7, polygonOffsetUnits:-7 }),
  };
  const lists = new Map();
  const add = (target, mat, geo, x = 0, y = 0, z = 0, ry = 0) => {
    if (ry) geo.rotateY(ry); geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo, key = target.uuid + mat;
    if (!lists.has(key)) lists.set(key, { target, mat, list:[] }); lists.get(key).list.push(g);
  };
  const { x:fx, z:fz } = FONTE;

  // mosaico no chão: anéis e uma rosa dos ventos
  const flat = g => g.rotateX(-Math.PI/2);
  add(root, 'chao1', flat(new THREE.RingGeometry(3.1, 5.4, 64)), fx, .032, fz);
  add(root, 'chao2', flat(new THREE.RingGeometry(5.4, 5.75, 64)), fx, .033, fz);
  add(root, 'chao2', flat(new THREE.RingGeometry(3.1, 3.35, 64)), fx, .034, fz);
  for (let i = 0; i < 8; i++){
    const a = i*Math.PI/4, long = i % 2 ? 4.7 : 5.4, s = new THREE.Shape();
    s.moveTo(Math.cos(a)*long, Math.sin(a)*long); s.lineTo(Math.cos(a + .2)*3.3, Math.sin(a + .2)*3.3); s.lineTo(Math.cos(a - .2)*3.3, Math.sin(a - .2)*3.3);
    add(root, i % 2 ? 'chao2' : 'chao3', flat(new THREE.ShapeGeometry(s)), fx, .036, fz);
  }

  // chafariz
  const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
  add(root, 'pedra', lathe([[2.75,0],[2.75,.18],[2.6,.22],[2.55,.58],[2.72,.64],[2.72,.76],[2.3,.76],[2.26,.3],[0,.3]]), fx, 0, fz);
  add(root, 'pedra', lathe([[.85,.3],[.7,.5],[.45,.6],[.38,1.3],[.55,1.4],[1.15,1.55],[1.2,1.7],[1.02,1.7],[.9,1.6],[0,1.6]], 24), fx, 0, fz);
  add(root, 'escura', lathe([[.5,1.6],[.42,1.75],[.5,1.95],[0,1.95]], 16), fx, 0, fz);
  // o ovo preto rachado, com os olhos acesos
  const egg = new THREE.SphereGeometry(.62, 28, 22), P = egg.attributes.position;
  for (let i = 0; i < P.count; i++){ const y = P.getY(i), k = 1 - .2*Math.max(0, y/.62); P.setXYZ(i, P.getX(i)*k, y*1.34, P.getZ(i)*k); }
  egg.computeVertexNormals(); add(root, 'ovo', egg, fx, 2.7, fz);
  const crack = [[-.42,.05],[-.27,.2],[-.13,0],[.03,.24],[.18,.03],[.3,.19],[.44,.08]].map(([x, y]) => new THREE.Vector3(x, y, Math.sqrt(Math.max(0, .36 - x*x))*.97));
  for (let i = 0; i < crack.length - 1; i++) add(root, 'brilho', new THREE.TubeGeometry(new THREE.LineCurve3(crack[i], crack[i+1]), 1, .018, 5), fx, 2.62, fz);
  for (const s of [-1, 1]) add(root, 'brilho', new THREE.SphereGeometry(.07, 10, 8).scale(1, 1.35, .6), fx + s*.17, 3.0, fz + .52);

  // água
  const ripple = waterRelief(); ripple.repeat.set(2, 2);
  const water = new THREE.MeshPhongMaterial({ color:0x4fb9d8, specular:0xffffff, shininess:90, normalMap:ripple, transparent:true, opacity:.82 });
  for (const [r, y] of [[2.3, .62], [1.04, 1.66]]){ const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI/2), water); m.position.set(fx, y, fz); root.add(m); }
  const fall = new THREE.MeshBasicMaterial({ color:0xcdf3ff, transparent:true, opacity:.55, depthWrite:false });
  const jets = [];
  for (let i = 0; i < 8; i++){
    const a = i*Math.PI/4 + .39, c = Math.cos(a), s = Math.sin(a);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(c*1.14, 1.68, s*1.14), new THREE.Vector3(c*1.75, 1.85, s*1.75), new THREE.Vector3(c*1.95, .64, s*1.95));
    jets.push(new THREE.TubeGeometry(curve, 10, .035, 5));
  }
  const spray = new THREE.Mesh(mergeGeometries(jets), fall); spray.position.set(fx, 0, fz); root.add(spray);
  obstacles.push({ x:fx, z:fz, r:FONTE.r });

  // bancos virados para o chafariz
  for (const s of [-1, 1]){
    const x = fx + s*4.3;
    add(deco, 'madeira', new THREE.BoxGeometry(.62, .1, 2), x, .5, fz);
    add(deco, 'madeira', new THREE.BoxGeometry(.1, .5, 2), x + s*.32, .92, fz);
    for (const k of [-.85, .85]) add(deco, 'escura', new THREE.BoxGeometry(.66, .48, .14), x + s*.02, .24, fz + k);
  }
  // canteiros
  let seed = 9; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
  for (const [dx, dz] of [[-3.5, 3.4], [3.5, 3.4], [-3.5, -3.4], [3.5, -3.4]]){
    const x = fx + dx, z = fz + dz;
    add(deco, 'pedra', lathe([[.66,0],[.72,.42],[.6,.46],[.56,.34]], 12), x, 0, z);
    add(deco, 'terra', new THREE.CircleGeometry(.6, 12).rotateX(-Math.PI/2), x, .35, z);
    for (let i = 0; i < 7; i++){ const a = rnd()*6.283, d = rnd()*.38; add(deco, 'folha', new THREE.IcosahedronGeometry(.17 + rnd()*.07, 0), x + Math.cos(a)*d, .48, z + Math.sin(a)*d); }
    for (let i = 0; i < 12; i++){ const a = rnd()*6.283, d = rnd()*.48; add(deco, 'flor' + (1 + i % 3), new THREE.IcosahedronGeometry(.065, 0), x + Math.cos(a)*d, .64 + rnd()*.1, z + Math.sin(a)*d); }
  }
  // bandeirinhas entre os postes
  for (const [ax, az, bx, bz] of [[-9,-2.8,-7.5,-7.5], [9,3,7.5,-10], [-3.6,21,3.6,21], [-7.5,-7.5,-3.5,-11], [7.5,-10,3.5,-11]]){
    const a = new THREE.Vector3(ax, 3.15, az), b = new THREE.Vector3(bx, 3.15, bz), mid = a.clone().add(b).multiplyScalar(.5); mid.y -= .65;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b), len = a.distanceTo(b), n = Math.max(4, Math.round(len/.55));
    add(deco, 'corda', new THREE.TubeGeometry(curve, 16, .015, 4));
    const dir = b.clone().sub(a).setY(0).normalize();
    for (let i = 1; i < n; i++){ const p = curve.getPoint(i/n), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([p.x - dir.x*.17, p.y, p.z - dir.z*.17, p.x + dir.x*.17, p.y, p.z + dir.z*.17, p.x, p.y - .36, p.z], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0,1, 1,1, .5,0], 2)); g.computeVertexNormals();
      add(deco, i % 2 ? 'pano1' : 'pano2', g); }
  }
  // estandartes na entrada do castelo
  for (const s of [-1, 1]){
    add(deco, 'escura', new THREE.CylinderGeometry(.09, .13, 4.6, 8), s*4.6, 2.3, -15);
    add(deco, 'corda', new THREE.BoxGeometry(1.3, .08, .08), s*4.6, 4.4, -15);
    const sh = new THREE.Shape(); sh.moveTo(-.55, 0); sh.lineTo(.55, 0); sh.lineTo(.55, -2.1); sh.lineTo(0, -1.65); sh.lineTo(-.55, -2.1);
    add(deco, 'pano1', new THREE.ShapeGeometry(sh), s*4.6, 4.36, -14.9);
    add(deco, 'pano2', new THREE.CircleGeometry(.24, 16).scale(1, 1.3, 1), s*4.6, 3.55, -14.88);
  }
  // colisão dos enfeites (só valem com os enfeites ligados)
  const solid = [];
  for (const s of [-1, 1]){ for (const k of [-.55, .55]) solid.push({ x:fx + s*4.3, z:fz + k, r:.5 }); solid.push({ x:s*4.6, z:-15, r:.25 }); }
  for (const [dx, dz] of [[-3.5, 3.4], [3.5, 3.4], [-3.5, -3.4], [3.5, -3.4]]) solid.push({ x:fx + dx, z:fz + dz, r:.7 });
  obstacles.push(...solid);

  for (const { target, mat, list } of lists.values()){
    const m = new THREE.Mesh(mergeGeometries(list), M[mat]); m.receiveShadow = true; m.castShadow = !mat.startsWith('chao'); target.add(m);
    list.forEach(g => g.dispose());
  }
  return {
    update(t){ ripple.offset.set(t*.03, t*.05); fall.opacity = .5 + Math.sin(t*9)*.08; },
    setDeco(on){
      deco.visible = on;
      for (const o of solid){ const i = obstacles.indexOf(o); if (on && i < 0) obstacles.push(o); else if (!on && i >= 0) obstacles.splice(i, 1); }
    },
  };
}
