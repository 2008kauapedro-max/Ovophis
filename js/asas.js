// Asa modelada pelo Pedro: duas por cobra, com três poses (recolhida, batendo e escudo sobre o dono).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let mesh = null;
export async function loadWing(){
  try { const g = await new GLTFLoader().loadAsync('assets/m/q/asa.glb?v=1'); g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isMesh && !mesh){ const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.translate(.5, -.38, 0); mesh = { geo, mat:o.material }; } });   // o ombro da asa vira a origem
  } catch (e) { console.warn('asa não carregou', e); }
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(0,1,0), P = new THREE.Vector3();
function orient(out, x, y){ X.copy(x).normalize(); Y.copy(y).addScaledVector(X, -X.dot(y)).normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
const A = new THREE.Vector3(), B = new THREE.Vector3();

export class Wings {
  constructor(group, span){
    this.span = span; this.shield = 0; this.open = 0;
    this.sides = !mesh ? [] : [-1,1].map(side => { const m = new THREE.Mesh(mesh.geo, mesh.mat.clone()); m.material.side = THREE.DoubleSide; m.material.transparent = true; m.castShadow = true; m.userData.shared = true; group.add(m); return { m, side }; });
  }
  update(dt, t, dir, root, owner, ground, moving, protect){
    const k = Math.min(1, dt*9); this.shield += ((protect ? 1 : 0) - this.shield)*k; this.open += ((moving ? 1 : 0) - this.open)*Math.min(1, dt*4);
    F.set(Math.sin(dir), 0, Math.cos(dir)); R.set(Math.cos(dir), 0, -Math.sin(dir));
    const s = this.shield, o = this.open, flap = .3 + Math.sin(t*6)*.45;
    for (const { m, side } of this.sides){
      // recolhida: erguida e jogada para trás
      orient(q, A.set(0,0,0).addScaledVector(R, side*.45).addScaledVector(F, -.8).addScaledVector(U, .4), U);
      // aberta: o braço para o lado, a membrana para trás
      A.copy(R).multiplyScalar(side*Math.cos(flap)).addScaledVector(U, Math.sin(flap)).addScaledVector(F, -.25);
      q.slerp(orient(qs, A, B.copy(F).addScaledVector(U, .35)), o);
      // escudo: ao longo do corpo, inclinada para dentro, as duas se encontrando em cima do dono
      q.slerp(orient(qs, A.copy(F).negate(), B.set(0, Math.cos(.7), 0).addScaledVector(R, -side*Math.sin(.7))), s);
      m.quaternion.copy(q);
      m.position.copy(root).addScaledVector(R, side*.25);
      P.copy(owner).addScaledVector(F, 2.4).addScaledVector(R, side*1.75); P.y = ground + 2.05;
      m.position.lerp(P, s);
      m.scale.setScalar(THREE.MathUtils.lerp(this.span*(.75 + .25*o), 5.2, s));
      m.material.opacity = 1 - s*.35; m.material.depthWrite = s < .5; m.visible = !this.onlyShield || s > .03;
    }
  }
}
