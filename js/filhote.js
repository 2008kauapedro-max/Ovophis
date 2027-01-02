// Cobras modeladas pelo Pedro (recém-nascida, a de chifres, a adulta, a alada e a de 5 cabeças): carregam uma vez e rastejam ondulando o corpo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// yaw: giro para a cabeça apontar para a frente; size: tamanho no jogo por estágio; wave: eixo do comprimento do modelo
const KINDS = {
  filhote:{ file:'cobra_filhote.glb?v=1', yaw:0, size:{ 0:.85 }, at:'position.z', side:'x' },
  maior:{ file:'maior.glb?v=1', yaw:-Math.PI/2, size:{ 1:1.5, 2:1.9, 3:2.3 }, at:'position.x', side:'z' },
  // seat: ponto do corpo atrás do pescoço (x, y, z do modelo) onde o cavaleiro senta
  adulta:{ file:'adulta1.glb?v=1', yaw:Math.PI/2, size:{ 4:2.9 }, at:'(-position.x)', side:'z', seat:[0,.32,-.04] },
  alada:{ file:'alada.glb?v=1', yaw:0, size:{ 5:4 }, at:'position.z', side:'x', seat:[-.28,.17,0], winged:true, amp:.6 },
  cab2:{ file:'cab2.glb?v=1', yaw:0, size:{ 6:4.8 }, at:'position.z', side:'x', seat:[0,.13,.1], amp:.6 },
  cab3:{ file:'cab3.glb?v=1', yaw:0, size:{ 7:5.3 }, at:'position.z', side:'x', seat:[0,.13,.1], amp:.6 },
  cab4:{ file:'cab4.glb?v=1', yaw:0, size:{ 8:5.9 }, at:'position.z', side:'x', seat:[0,.13,.1], amp:.6 },
  cinco:{ file:'cinco.glb?v=1', yaw:0, size:{ 9:6.5 }, at:'position.z', side:'x', seat:[0,.13,.1], amp:.6 },
};
const bases = {};
export async function loadSnakes(){
  await Promise.all(Object.entries(KINDS).map(async ([id, k]) => {
    try { const g = await new GLTFLoader().loadAsync('assets/m/q/' + k.file); g.scene.updateMatrixWorld(true); bases[id] = g.scene; } catch (e) { console.warn('cobra não carregou', id, e); }
  }));
}
export function makeModel(stage){
  const id = Object.keys(KINDS).find(n => stage in KINDS[n].size); return id ? makeKind(id, KINDS[id].size[stage]) : null;
}
export function makeKind(id, size){
  const k = { ...KINDS[id], size:{ 0:size } }, stage = 0;
  if (!bases[id]) return null;
  const wave = { uTime:{ value:0 }, uAmp:{ value:0 } }, holder = new THREE.Group(), model = bases[id].clone(true);
  model.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.material = o.material.clone();
    o.material.onBeforeCompile = sh => { Object.assign(sh.uniforms, wave);
      sh.vertexShader = 'uniform float uTime, uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        // a onda é maior no rabo e quase nada na cabeça
        `#include <begin_vertex>\n transformed.${k.side} += sin(${k.at}*9.0 + uTime)*uAmp*${(k.amp || 1).toFixed(2)}*smoothstep(0.3, -0.35, ${k.at});`); };
    o.material.customProgramCacheKey = () => 'cobra-' + id; });
  model.rotation.y = k.yaw; model.scale.setScalar(k.size[stage]); holder.add(model);
  // montado: cresce um pouco e desliza para o cavaleiro sentar atrás do pescoço
  const ride = on => { const S = k.size[stage]*(on ? (k.seat ? 1.1 : 1.25) : 1); model.scale.setScalar(S);
    const [sx, sy, sz] = k.seat || [-.3, .13, .2];
    model.position.set(on ? -sx*S : 0, 0, on ? -sz*S : 0); return on ? sy*S + .08 : undefined; };
  return { group:holder, wave, ride, winged:!!k.winged, big:!!k.seat, size:k.size[stage] };
}
