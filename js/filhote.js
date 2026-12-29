// Cobrinha recém-nascida (modelo do Pedro): carrega uma vez e rasteja ondulando o corpo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let base = null;
export async function loadBaby(){
  try { const g = await new GLTFLoader().loadAsync('assets/m/q/cobra_filhote.glb?v=1'); g.scene.updateMatrixWorld(true); base = g.scene; } catch (e) { console.warn('filhote não carregou', e); }
}
export const YAW = 0, LENGTH = .85;   // quanto girar o modelo para a cabeça apontar para a frente, e o tamanho no jogo
export function makeBaby(){
  if (!base) return null;
  const wave = { uTime:{ value:0 }, uAmp:{ value:0 } }, holder = new THREE.Group(), model = base.clone(true);
  model.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.material = o.material.clone();
    o.material.onBeforeCompile = sh => { Object.assign(sh.uniforms, wave);
      sh.vertexShader = 'uniform float uTime, uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        // a onda é maior no rabo (z negativo) e quase nada na cabeça
        '#include <begin_vertex>\n transformed.x += sin(position.z*9.0 + uTime)*uAmp*smoothstep(0.3, -0.35, position.z);'); };
    o.material.customProgramCacheKey = () => 'filhote'; });
  model.rotation.y = YAW; model.scale.setScalar(LENGTH); holder.add(model);
  return { group:holder, wave };
}
