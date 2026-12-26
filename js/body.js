// Transforma o boneco "duende" em um corpo de pessoa: perna e tronco compridos, cabeça menor.
// Mexe na pose de descanso (ossos + malha), então as animações continuam funcionando.
import * as THREE from 'three';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
function shape(name){   // o three.js tira o ponto dos nomes: upperleg.l vira upperlegl
  if (name === 'head') return V(.6,.6,.6);
  if (/^(upperleg|lowerleg)/.test(name)) return V(.92,2.1,.94);
  if (/^(foot|toes)/.test(name)) return V(.92,.95,.95);
  if (name === 'hips') return V(.86,1.25,.9);
  if (/^(spine|chest)/.test(name)) return V(.86,1.38,.9);
  if (/^(upperarm|lowerarm)/.test(name)) return V(1.5,.85,.85);
  if (/^(wrist|hand)(?!slot|IK)/.test(name)) return V(.78,.78,.78);
  return null;
}

export function humanize(gltf){
  const root = gltf.scene; root.updateMatrixWorld(true);
  const bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
  const old = new Map(), rot = new Map(), scl = new Map(), neu = new Map(), rest = new Map();
  for (const b of bones){ old.set(b, b.getWorldPosition(V())); rot.set(b, b.getWorldQuaternion(new THREE.Quaternion()));
    rest.set(b, b.position.clone()); scl.set(b, shape(b.name) || (b.parent.isBone ? scl.get(b.parent) : V(1,1,1))); }
  for (const b of bones){   // a lista já vem de pai para filho
    const p = b.parent;
    neu.set(b, p.isBone ? old.get(b).clone().sub(old.get(p)).multiply(scl.get(p)).add(neu.get(p)) : old.get(b).clone());
  }
  // mantém os pés no chão
  const find = n => bones.find(b => b.name === n), foot = find('footl'), hips = find('hips');
  const lift = old.get(foot).y*.85 - neu.get(foot).y;
  const inHips = b => { for (; b; b = b.parent) if (b === hips) return true; return false; };
  for (const b of bones) if (inHips(b)) neu.get(b).y += lift;

  // malhas com esqueleto
  const done = new Set();
  root.traverse(o => {
    if (!o.isSkinnedMesh || done.has(o.geometry)) return; done.add(o.geometry);
    const g = o.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const v = V(), out = V(), t = V();
    for (let i = 0; i < pos.count; i++){
      v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); out.set(0,0,0); let total = 0;
      const ws = [sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)], ids = [si.getX(i),si.getY(i),si.getZ(i),si.getW(i)];
      for (let k = 0; k < 4; k++){ const w = ws[k]; if (!w) continue; const b = o.skeleton.bones[ids[k]];
        out.addScaledVector(t.copy(v).sub(old.get(b)).multiply(scl.get(b)).add(neu.get(b)), w); total += w; }
      if (total){ out.divideScalar(total).applyMatrix4(o.bindMatrixInverse); pos.setXYZ(i, out.x, out.y, out.z); }
    }
    g.computeBoundingBox(); g.computeBoundingSphere();
  });

  // peças presas num osso (capacete, chapéu, capa): encolhem ou crescem junto
  const toLocal = (b, s) => { const q = rot.get(b), R = new THREE.Matrix4().makeRotationFromQuaternion(q);
    return R.clone().invert().multiply(new THREE.Matrix4().makeScale(s.x,s.y,s.z)).multiply(R); };
  for (const b of bones) for (const child of b.children){
    if (child.isBone) continue;
    const held = /slot/.test(b.name), s = held ? V(.82,.82,.82) : scl.get(b), M = toLocal(b, s);
    child.updateMatrix(); const m = M.clone().multiply(child.matrix);
    child.traverse(o => { if (o.isMesh && !o.isSkinnedMesh){ o.geometry = o.geometry.clone(); o.geometry.applyMatrix4(o === child ? m.clone().setPosition(0,0,0) : M); } });
    child.position.applyMatrix4(M); child.quaternion.identity(); child.scale.set(1,1,1);
  }

  // ossos na posição nova
  const shift = new Map();
  for (const b of bones){
    const p = b.parent;
    if (p.isBone) b.position.copy(neu.get(b)).sub(neu.get(p)).applyQuaternion(rot.get(p).clone().invert());
    let M = p.isBone ? toLocal(p, b === hips ? V(1,2.15,1) : scl.get(p)) : new THREE.Matrix4();
    shift.set(b.name, { from:rest.get(b), to:b.position.clone(), M });
  }
  for (const clip of gltf.animations) for (const tr of clip.tracks){
    const [name, prop] = tr.name.split('.'); if (prop !== 'position' || !shift.has(name)) continue;
    const s = shift.get(name), v = V();
    tr.values = tr.values.slice();
    for (let i = 0; i < tr.values.length; i += 3){ v.fromArray(tr.values, i).sub(s.from).applyMatrix4(s.M).add(s.to); v.toArray(tr.values, i); }
  }
  root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isSkinnedMesh){ o.skeleton.calculateInverses(); o.bind(o.skeleton, o.matrixWorld); } });
  // altura real depois da mudança (capacete e chapéu não contam)
  const head = neu.get(find('head')).y;
  gltf.userData.height = head + .72;
}
