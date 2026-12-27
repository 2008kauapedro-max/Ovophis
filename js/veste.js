// Roupas e armaduras moldadas em cima do próprio corpo: recorta a parte coberta e afasta um pouco da pele.
// Assim servem no homem e na mulher, sem ficar grandes nem pequenas, e dobram junto com as animações.
import * as THREE from 'three';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const info = new Map(), geos = new Map();

// medidas do corpo em pose T (metros), tiradas dos próprios ossos
export function measure(g, mesh){
  if (info.has(g)) return info.get(g);
  const geo = mesh.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, joint = {};
  mesh.skeleton.bones.forEach((b, i) => joint[b.name] = V(0,0,0).setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()));
  // normal média por ponto, para a roupa não abrir nas emendas
  const sum = new Map(), key = i => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`, keys = [];
  for (let i = 0; i < pos.count; i++){ const k = keys[i] = key(i); const n = sum.get(k) || V(0,0,0); n.add(V(nor.getX(i), nor.getY(i), nor.getZ(i))); sum.set(k, n); }
  sum.forEach(n => n.normalize());
  // alisa o corpo para o pano não marcar músculo nem dedo (Taubin: não encolhe)
  const near = new Map(), at = new Map(); keys.forEach((k, i) => at.set(k, V(pos.getX(i), pos.getY(i), pos.getZ(i))));
  const idx = geo.index;
  for (let t = 0; t < idx.count; t += 3) for (let a = 0; a < 3; a++){ const p = keys[idx.getX(t+a)], q = keys[idx.getX(t + (a+1)%3)];
    (near.get(p) || near.set(p, new Set()).get(p)).add(q); (near.get(q) || near.set(q, new Set()).get(q)).add(p); }
  const relax = (from, rounds, where) => { let cur = from;
    for (let k = 0; k < rounds*2; k++){ const next = new Map(cur), step = k%2 ? -.53 : .5;
      for (const [key2, p] of cur){ const nb = near.get(key2); if (!nb || !where(p)) continue; const m = V(0,0,0); nb.forEach(n => m.add(cur.get(n))); m.divideScalar(nb.size).sub(p); next.set(key2, p.clone().addScaledVector(m, step)); }
      cur = next; }
    return cur; };
  const soft = relax(at, 30, p => p.y < joint.neck.y + .02);
  const foot = relax(relax(at, 40, p => p.y < joint.footl.y + .08), 12, p => p.y < joint.lowerlegl.y);
  const normals = map => { const out = new Map(); const e1 = V(0,0,0), e2 = V(0,0,0);
    for (let t = 0; t < idx.count; t += 3){ const k = [0,1,2].map(a => keys[idx.getX(t+a)]); e1.subVectors(map.get(k[1]), map.get(k[0])); e2.subVectors(map.get(k[2]), map.get(k[0])); const fn = e1.cross(e2);
      k.forEach(x => (out.get(x) || out.set(x, V(0,0,0)).get(x)).add(fn)); }
    out.forEach(n => n.normalize()); return out; };
  const softN = normals(soft), footN = normals(foot);
  const L = { sx:joint.upperarml.x, ex:joint.lowerarml.x, wx:joint.wristl.x, arm:joint.upperarml.y, hip:joint.upperlegl.y, knee:joint.lowerlegl.y, ankle:joint.footl.y,
    neck:joint.neck.y, head:joint.head.y, hz:joint.head.z, chest:joint.chest.y };
  L.eye = L.head + (g === 'f' ? .105 : .1); L.top = L.head + .21;
  const d = { L, sum, keys, foot, footN, soft, softN, joint }; info.set(g, d); return d;
}

// recorta os triângulos onde f > 0 e afasta `off` metros da pele
export function cut(g, mesh, name, f, off = 0, opt = {}){
  const id = g + '|' + name; if (geos.has(id)) return geos.get(id);
  const M = measure(g, mesh), { sum, keys } = M, geo = mesh.geometry, idx = geo.index;
  const map = opt.smooth ? M.foot : opt.soft ? M.soft : null, mapN = opt.smooth ? M.footN : opt.soft ? M.softN : null;
  const A = geo.attributes, P = A.position, U = A.uv, SI = A.skinIndex, SW = A.skinWeight;
  const out = { position:[], normal:[], uv:[], skinIndex:[], skinWeight:[], color:[] };
  const vert = i => { const k = keys[i], p = V(P.getX(i), P.getY(i), P.getZ(i)), n = sum.get(k);
    return { p, n, q:map ? map.get(k) : p, m:mapN ? mapN.get(k) : n, u:U.getX(i), v:U.getY(i), i, f:f(p, n) }; };
  const mixv = (a, b, t) => ({ p:a.p.clone().lerp(b.p, t), n:a.n.clone().lerp(b.n, t).normalize(), q:a.q.clone().lerp(b.q, t), m:a.m.clone().lerp(b.m, t).normalize(),
    u:a.u + (b.u-a.u)*t, v:a.v + (b.v-a.v)*t, i:t < .5 ? a.i : b.i, f:0 });
  const push = w => { const o = typeof off === 'function' ? off(w.p, w.n) : off, q = w.q.clone().addScaledVector(w.m, o);
    // nunca deixa o pano entrar na pele (era o chuvisco na barra)
    if (map){ const d = q.clone().sub(w.p).dot(w.n); if (d < o*.7) q.addScaledVector(w.n, o*.7 - d); }
    if (opt.sole !== undefined && w.p.y < .035) q.y = Math.min(q.y, opt.sole);
    out.position.push(q.x, q.y, q.z); out.normal.push(w.m.x, w.m.y, w.m.z); out.uv.push(w.u, w.v);
    out.skinIndex.push(SI.getX(w.i), SI.getY(w.i), SI.getZ(w.i), SI.getW(w.i)); out.skinWeight.push(SW.getX(w.i), SW.getY(w.i), SW.getZ(w.i), SW.getW(w.i));
    const c = opt.paint ? opt.paint(w.p, w.n, w.f) : opt.hem !== 0 && w.f < .004 && off ? [.66,.66,.66] : [1,1,1]; out.color.push(...c); };
  const clip = tri => { const poly = [];
    for (let k = 0; k < 3; k++){ const a = tri[k], b = tri[(k+1)%3]; if (a.f > 0) poly.push(a); if ((a.f > 0) !== (b.f > 0)) poly.push(mixv(a, b, a.f/(a.f - b.f))); }
    for (let k = 1; k + 1 < poly.length; k++){ push(poly[0]); push(poly[k]); push(poly[k+1]); } };
  // perto da barra divide o triângulo, senão o corte sai serrilhado
  const split = (a, b, c, depth) => { const fs = [a.f, b.f, c.f], edge = Math.min(...fs) < .03 && Math.max(...fs) > -.03;
    if (!depth || !edge) return clip([a, b, c]);
    const [ab, bc, ca] = [[a,b],[b,c],[c,a]].map(([x, y]) => { const w = mixv(x, y, .5); w.f = f(w.p, w.n); return w; });
    split(a, ab, ca, depth-1); split(ab, b, bc, depth-1); split(ca, bc, c, depth-1); split(ab, bc, ca, depth-1); };
  for (let t = 0; t < idx.count; t += 3) split(vert(idx.getX(t)), vert(idx.getX(t+1)), vert(idx.getX(t+2)), 2);
  const r = new THREE.BufferGeometry();
  for (const [n, size] of [['position',3],['normal',3],['uv',2],['skinWeight',4],['color',3]]) r.setAttribute(n, new THREE.Float32BufferAttribute(out[n], size));
  r.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4)); r.userData.keep = true; geos.set(id, r); return r;
}

/* ---------- onde cada peça cobre (positivo = coberto) ---------- */
const min = Math.min, max = Math.max, abs = Math.abs;
const isArm = (p, L) => abs(p.x) > L.sx && p.y > L.arm - .2;
export const FIT = {
  // blusa: da cintura ao pescoço; `sleeve` é o quanto da manga (0 sem, 1 até o pulso)
  top:(L, sleeve, neck = 0, hem = 0) => p => { let f = min(p.y - (L.hip + hem), L.wx - .015 - abs(p.x));
    f = min(f, sleeve ? L.sx + (L.wx - L.sx)*sleeve - abs(p.x) : L.sx - .012 - abs(p.x));
    const w = .1 + neck*.8, dip = Math.max(0, 1 - (p.x/w)**2), line = L.neck + .025 - (p.z > 0 ? .06 + neck : .03 + neck*.3)*dip;
    if (abs(p.x) < .2) f = min(f, line - p.y + Math.max(0, abs(p.x) - .13)); return f; },
  legs:(L, bottom) => p => isArm(p, L) ? -1 : min(L.hip + .07 - p.y, p.y - bottom),
  feet:(L, top) => p => top - p.y,
  hands:(L, from) => p => p.y > L.arm - .2 ? abs(p.x) - from : -1,
  head:(L, brow, chin) => p => { if (abs(p.x) > .16 || p.y < L.neck) return -1; const face = p.z > L.hz + .035;
    return face ? p.y - brow : p.y - chin; },
};

export function skinned(rig, bones, mesh, geo, material){
  const m = new THREE.SkinnedMesh(geo, material); rig.add(m);
  m.bind(new THREE.Skeleton(mesh.skeleton.bones.map(b => bones[b.name]), mesh.skeleton.boneInverses.map(i => i.clone())), mesh.bindMatrix);
  m.castShadow = true; m.frustumCulled = false; return m;
}
// prende um enfeite num osso usando as coordenadas do corpo em pose T
export function pin(bones, mesh, bone, obj){
  const i = mesh.skeleton.bones.findIndex(b => b.name === bone); obj.updateMatrix();
  const M = mesh.skeleton.boneInverses[i].clone().multiply(mesh.bindMatrix).multiply(obj.matrix);
  M.decompose(obj.position, obj.quaternion, obj.scale); obj.traverse(o => { o.castShadow = true; o.frustumCulled = false; }); bones[bone].add(obj);
}
