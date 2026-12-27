// Deixa o corpo base gratuito magro: afina braços, pernas e tronco, estreita os ombros e alisa os músculos.
import * as THREE from 'three';
const V = () => new THREE.Vector3();
const ss = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);
const mix = (a, b, t) => a + (b - a)*t;
function curve(pts, y){ if (y <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) return mix(pts[i-1][1], pts[i][1], ss(pts[i-1][0], pts[i][0], y)); return pts.at(-1)[1]; }

export function slim(g, root){
  const meshes = []; root.updateMatrixWorld(true); root.traverse(o => o.isSkinnedMesh && meshes.push(o));
  const skel = meshes[0].skeleton, J = {};
  skel.bones.forEach((b, i) => J[b.name] = V().setFromMatrixPosition(skel.boneInverses[i].clone().invert()));
  const sx = J.upperarml.x, ay = J.upperarml.y, az = J.upperarml.z, wx = J.wristl.x, hip = J.upperlegl.y, neck = J.neck.y, chest = J.chest.y, lx = J.upperlegl.x;
  const K = g === 'm' ? { hip:.93, waist:.91, chest:.84, zw:.9, zc:.82, bust:.86, arm:.72, leg:.86, neck:.88, hand:.9 }
                      : { hip:.89, waist:.98, chest:.97, zw:.93, zc:.92, bust:.66, arm:.86, leg:.88, neck:.95, hand:.95 };
  const width = [[hip - .05, K.hip], [hip + .12, K.waist], [chest + .06, K.chest], [neck - .02, K.neck], [neck + .09, 1]];
  const depth = [[hip - .1, 1], [hip + .12, K.zw], [chest + .06, K.zc], [neck - .02, K.neck], [neck + .09, 1]];
  const warp = p => {
    const q = p.clone(), ax = Math.abs(p.x), s = Math.sign(p.x) || 1, armish = ax > sx - .03 && p.y > ay - .25;
    if (armish){
      const r = mix(mix(1, K.arm, ss(sx - .03, sx + .1, ax)), K.hand, ss(wx - .08, wx + .03, ax));
      q.y = ay + (p.y - ay)*r; q.z = az + (p.z - az)*r;
    }
    const k = armish ? curve(width, ay) : curve(width, p.y);
    q.x = ax <= sx ? p.x*k : p.x - s*sx*(1 - k);
    if (!armish){
      const cz = J.chest.z; let d = curve(depth, p.y); if (p.z > cz + .03) d *= mix(1, K.bust/K.zc, ss(chest - .06, chest + .04, p.y)*(1 - ss(chest + .14, chest + .22, p.y)));
      q.z = cz + (p.z - cz)*d;
    }
    if (p.y < hip - .02 && !armish){   // pernas: afina em volta do próprio osso
      const r = mix(1, K.leg, ss(hip - .02, hip - .16, p.y)), side = p.x < 0 ? -1 : 1;
      const t = THREE.MathUtils.clamp((hip - p.y)/(hip - J.footl.y), 0, 1), cz = mix(J.upperlegl.z, J.footl.z, t), cx = side*lx*curve(width, p.y);
      if (p.y > J.footl.y){ q.x = cx + (q.x - cx)*r; q.z = cz + (p.z - cz)*r; }
    }
    return q;
  };
  for (const m of meshes){
    const geo = m.geometry = m.geometry.clone(), P = geo.attributes.position, N = geo.attributes.normal, idx = geo.index;
    const keys = [], at = new Map(), nb = new Map();
    for (let i = 0; i < P.count; i++){ const p = V().fromBufferAttribute(P, i), k = keys[i] = p.toArray().map(v => v.toFixed(4)).join(); at.set(k, warp(p)); }
    const body = /Superhero/.test(m.userData.mats?.[0] || '');
    if (body){   // alisa os gomos do tronco, braços e pernas (rosto, mãos e pés ficam)
      for (let t = 0; t < idx.count; t += 3) for (let a = 0; a < 3; a++){ const p = keys[idx.getX(t+a)], q = keys[idx.getX(t + (a+1)%3)];
        (nb.get(p) || nb.set(p, new Set()).get(p)).add(q); (nb.get(q) || nb.set(q, new Set()).get(q)).add(p); }
      let cur = at;
      for (let it = 0; it < 24; it++){ const next = new Map(cur), step = it%2 ? -.53 : .5;
        for (const [k, p] of cur){ if (p.y > neck - .04 || p.y < J.footl.y + .08 || Math.abs(p.x) > wx - .06) continue; const c = V(); nb.get(k)?.forEach(n => c.add(cur.get(n))); if (nb.get(k)) next.set(k, p.clone().addScaledVector(c.divideScalar(nb.get(k).size).sub(p), step)); }
        cur = next; }
      cur.forEach((v, k) => at.set(k, v));
    }
    const sum = new Map(), e1 = V(), e2 = V();
    for (let t = 0; t < idx.count; t += 3){ const k = [0,1,2].map(a => keys[idx.getX(t+a)]); e1.subVectors(at.get(k[1]), at.get(k[0])); e2.subVectors(at.get(k[2]), at.get(k[0])); const n = e1.clone().cross(e2); k.forEach(x => (sum.get(x) || sum.set(x, V()).get(x)).add(n)); }
    for (let i = 0; i < P.count; i++){ const v = at.get(keys[i]); P.setXYZ(i, v.x, v.y, v.z); const n = sum.get(keys[i]); if (body && n){ const u = n.clone().normalize(); N.setXYZ(i, u.x, u.y, u.z); } }
  }
  // move os ossos junto
  const moved = new Map(skel.bones.map(b => [b, warp(J[b.name])]));
  const visit = b => { if (moved.has(b)){ b.position.copy(b.parent.worldToLocal(moved.get(b).clone())); b.updateMatrixWorld(true); } b.children.forEach(c => c.isBone && visit(c)); };
  skel.bones.filter(b => !b.parent.isBone).forEach(visit);
  skel.bones.forEach((b, i) => { if (moved.has(b)) skel.boneInverses[i].copy(b.matrixWorld).invert(); });
  meshes.forEach(m => { if (m.skeleton !== skel) m.skeleton.boneInverses.forEach((inv, i) => inv.copy(m.skeleton.bones[i].matrixWorld).invert()); });
}
