// Peças "vivas" para bichos: corpos irregulares, membros que afinam, pelo, olhos.
// Tudo com cor por vértice (barriga clara, costas escuras, manchas) e geometria reaproveitada.
import * as THREE from 'three';

const cache = new Map();
const memo = (key, make) => { let g = cache.get(key); if (!g){ g = make(); g.userData.keep = true; cache.set(key, g); } return g; };
const hash = (x, y, z) => { const s = Math.sin(x*127.1 + y*311.7 + z*74.7)*43758.5453; return s - Math.floor(s); };
export function noise(x, y, z){
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = t => t*t*(3 - 2*t), u = f(x-xi), v = f(y-yi), w = f(z-zi), L = (a,b,t) => a + (b-a)*t;
  const at = (i,j,k) => hash(xi+i, yi+j, zi+k);
  return L(L(L(at(0,0,0),at(1,0,0),u), L(at(0,1,0),at(1,1,0),u), v), L(L(at(0,0,1),at(1,0,1),u), L(at(0,1,1),at(1,1,1),u), v), w)*2 - 1;
}
export const SKIN = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.78 });
export const WET = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.34, metalness:.12 });
const skin = which => (which || SKIN).clone();

function paint(g, top, bottom, mottle, extra){
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, col = new Float32Array(p.count*3), A = new THREE.Color(top), B = new THREE.Color(bottom), c = new THREE.Color(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const h = (v.y - b.min.y)/((b.max.y - b.min.y) || 1);
    c.copy(B).lerp(A, THREE.MathUtils.smoothstep(h, .15, .75)).multiplyScalar(1 + mottle*noise(v.x*7, v.y*7, v.z*7) + mottle*.6*noise(v.x*19, v.y*19, v.z*19));
    if (extra) extra(v, h, c);
    c.toArray(col, i*3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0){ const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.castShadow = true; parent.add(m); return m; }

// corpo arredondado irregular (rx, ry, rz)
export function blob(parent, [x,y,z], [rx,ry,rz], top, bottom = top, { bump = .06, freq = 2.6, mottle = .1, mat, extra, key = '' } = {}){
  const geo = memo(['b',rx,ry,rz,top,bottom,bump,freq,mottle,key].join(), () => {
    const g = new THREE.SphereGeometry(1, 30, 22), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const k = 1 + bump*noise(v.x*freq+3, v.y*freq+7, v.z*freq+1) + bump*.4*noise(v.x*freq*2.7, v.y*freq*2.7, v.z*freq*2.7); p.setXYZ(i, v.x*rx*k, v.y*ry*k, v.z*rz*k); }
    g.computeVertexNormals(); weld(g); return paint(g, top, bottom, mottle, extra);
  });
  return mesh(parent, geo, skin(mat), x, y, z);
}
// junta as normais da emenda da esfera/tubo, para não aparecer risco
function weld(g){
  const p = g.attributes.position, n = g.attributes.normal, map = new Map();
  for (let i = 0; i < p.count; i++){ const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; let s = map.get(k); if (!s) map.set(k, s = []); s.push(i); }
  for (const s of map.values()) if (s.length > 1){ const a = new THREE.Vector3(); for (const i of s) a.add(new THREE.Vector3().fromBufferAttribute(n, i)); a.normalize(); for (const i of s) n.setXYZ(i, a.x, a.y, a.z); }
}
// membro / chifre / garra / cauda: curva pelos pontos, com o raio mudando de r0 até r1
export function limb(parent, pts, r0, r1, top, bottom = top, { bulge = 0, mottle = .08, mat, ridges = 0, rough = 0, at = [0,0,0] } = {}){
  const geo = memo(['l',JSON.stringify(pts),r0,r1,top,bottom,bulge,mottle,ridges,rough].join(), () => {
    const curve = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), T = 26, R = 14;
    const g = new THREE.TubeGeometry(curve, T, 1, R, false), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= T; i++){ const t = i/T; curve.getPointAt(t, c);
      // pontas fechadas e arredondadas
      const d = Math.min(1, Math.min(t, 1-t)/.13), cap = Math.max(.04, Math.sqrt(1 - (1-d)*(1-d))), r = (r0 + (r1-r0)*t + bulge*Math.sin(t*Math.PI))*cap*(ridges ? 1 + .09*Math.abs(Math.sin(t*Math.PI*ridges)) : 1);
      for (let j = 0; j <= R; j++){ const n = i*(R+1) + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(r*(1 + rough*noise(c.x*5 + Math.cos(j/R*6.283)*2, c.y*5, c.z*5 + Math.sin(j/R*6.283)*2))).add(c); p.setXYZ(n, v.x, v.y, v.z); } }
    g.computeVertexNormals(); weld(g); return paint(g, top, bottom, mottle);
  });
  return mesh(parent, geo, skin(mat), ...at);
}
// pelo: centenas de tufos sobre a superfície de um corpo redondo, caindo para baixo/trás
export function fur(parent, [x,y,z], [rx,ry,rz], color, tip, n = 260, len = .2, flow = [0,-.8,-.5], face = false){
  const geo = memo(['f',rx,ry,rz,color,tip,n,len,flow,face].join(), () => {
    const pos = [], col = [], nor = [], A = new THREE.Color(color), B = new THREE.Color(tip), f = new THREE.Vector3(...flow), N = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3();
    for (let i = 0; i < n; i++){
      const h = 1 - 2*(i+.5)/n, r = Math.sqrt(1 - h*h), a = i*2.39996; N.set(Math.cos(a)*r, h, Math.sin(a)*r);
      if (face && N.z > .5 && N.y < .55) continue;
      P.set(N.x*rx, N.y*ry, N.z*rz).multiplyScalar(.95); N.set(N.x/rx, N.y/ry, N.z/rz).normalize();
      D.copy(N).multiplyScalar(.55).add(f).normalize(); S.crossVectors(N, D).normalize().multiplyScalar(len*.28); U.copy(N).multiplyScalar(len*.2);
      const tipP = D.clone().multiplyScalar(len*(.75 + hash(i,1,2)*.6)).add(P);
      for (const q of [[P.clone().add(S), A],[P.clone().add(U), A],[tipP, B], [P.clone().add(U), A],[P.clone().sub(S), A],[tipP, B]]){ pos.push(q[0].x, q[0].y, q[0].z); col.push(q[1].r, q[1].g, q[1].b); nor.push(N.x, N.y, N.z); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col,3)); return g;
  });
  const m = skin(); m.side = THREE.DoubleSide; return mesh(parent, geo, m, x, y, z);
}
const DOT = memo('dot', () => new THREE.SphereGeometry(1, 16, 12));
// olho: globo, pupila e brilho
export function eye(parent, [x,y,z], r, color, { slit = false, glowing = .55, turn = 0 } = {}){
  const g = new THREE.Group(); g.position.set(x,y,z); g.rotation.y = turn; parent.add(g);
  const put = (mat, px, py, pz, sx, sy, sz) => { const m = mesh(g, DOT, mat, px, py, pz); m.scale.set(sx,sy,sz); m.castShadow = false; };
  put(new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:glowing, roughness:.2 }), 0,0,0, r, r, r*.75);
  put(new THREE.MeshBasicMaterial({ color:0x08060a }), 0,0,r*.66, r*(slit ? .16 : .42), r*(slit ? .72 : .42), r*.2);
  put(new THREE.MeshBasicMaterial({ color:0xffffff }), r*.25, r*.3, r*.78, r*.14, r*.14, r*.1);
  return g;
}
