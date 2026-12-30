// Monstros 3D animados (modelos da Quaternius, licença CC0).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadDragon } from './dragon.js';
import { loadSnakes } from './filhote.js';
import { loadWing } from './asas.js';
import { loadProp } from './rigs.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const NAMES = ['greenblob','pinkblob','yeti','demon_s','mushroomking','orc','orc_skull','frog','dino','dragon','dragon_evolved','demon','goleling','goleling_evolved','squidle','ghost','lobo','leao','aguia','raposa','cervo','touro','cavalo','husky'];
// os bichos da série vêm com outros nomes de animação: aqui viram os nomes que o jogo usa
const CLIPS = { idle:'Idle', walk:'Walk', run:'Run', Gallop:'Run', Attack:'Punch', Attack_Headbutt:'Punch', Attack_Kick:'Punch', eat:'Punch', Idle_HitReact_Left:'HitReact', 'EagleArmature|EagleArmature|Idle':'Idle', 'EagleArmature|EagleArmature|Flying':'Flying_Idle' };
const lib = {};
// a águia vem sem cor (cinza metálico): cada parte ganha a sua
const PAINT = { aguia:{ Wings:0x6b4423, Head:0xf4efe4, Beak:0xf2b01e, Claws:0xd99a1c } };
export async function loadMonsters(){
  await Promise.all([loadDragon(), loadSnakes(), loadWing(), loadProp('caveira'), loadProp('entrada')]);
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(NAMES.map(async n => {
    const g = await gl.loadAsync(`assets/m/q/${n}.glb`);
    // mede o bicho uma vez, parado
    for (const a of g.animations) a.name = CLIPS[a.name] || a.name;
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isMesh){ o.geometry.userData.keep = true; if (o.isSkinnedMesh){ o.skeleton.update(); o.computeBoundingBox(); } } });
    g.box = new THREE.Box3().setFromObject(g.scene);
    if (PAINT[n]) g.scene.traverse(o => { const c = o.isMesh && PAINT[n][o.material.name]; if (c){ o.material.color.set(c); o.material.metalness = 0; o.material.roughness = .8; } });
    lib[n] = g;
  }));
}
export function makeModel(name, height, tint){
  const src = lib[name], root = SkeletonUtils.clone(src.scene), group = new THREE.Group(), mats = new Map();
  root.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false;
    if (!mats.has(o.material)){ const m = o.material.clone(); if (tint) m.color.multiply(new THREE.Color(tint)); mats.set(o.material, m); } o.material = mats.get(o.material); });
  const size = src.box.getSize(new THREE.Vector3()), k = name === 'aguia' ? height*3.6/Math.max(size.x, size.z) : height/size.y, fly = !!src.animations.find(a => a.name === 'Flying_Idle');
  root.scale.setScalar(k); if (['lobo','aguia','raposa','cervo','touro','cavalo','husky'].includes(name)) root.rotation.y = Math.PI; /* esses dois vêm virados para trás */ root.position.y = -src.box.min.y*k + (fly ? height*(name === 'aguia' ? .7 : .18) : 0); group.add(root);
  const mixer = new THREE.AnimationMixer(root), act = {};
  for (const a of src.animations) act[a.name] = mixer.clipAction(a);
  let cur = null, last = null, busy = 0, prev = 0, dead = false;
  const play = (n, once, speed = 1) => { const a = act[n]; if (!a || (a === cur && !once)) return 0;
    a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.fadeIn(.15).play();
    if (cur && cur !== a) cur.fadeOut(.15); cur = a; return a.getClip().duration/speed; };
  play(fly ? 'Flying_Idle' : 'Idle');
  return { group,
    update(t, moving, atk = 0){
      const dt = last === null ? 0 : Math.min(.1, Math.max(0, t - last)); last = t;
      if (!dead){
        busy -= dt;
        if (atk > 0 && !(prev > 0)) busy = Math.min(.8, play(act.Punch ? 'Punch' : act.Headbutt ? 'Headbutt' : 'Idle', true, 1.4));
        else if (busy <= 0) play(fly ? (moving && act.Fast_Flying ? 'Fast_Flying' : 'Flying_Idle') : moving ? (act.Run ? 'Run' : 'Walk') : 'Idle');
        prev = atk;
      }
      mixer.update(dt);
    },
    hit(){ if (!dead && busy <= 0) busy = Math.min(.35, play('HitReact', true, 1.6)); },
    die(){ dead = true; play('Death', true); },
    // libera só o que é desta cópia: materiais, esqueleto (textura dos ossos na placa) e animações
    dispose(){ mixer.stopAllAction(); mixer.uncacheRoot(root); group.removeFromParent(); root.traverse(o => o.skeleton?.dispose()); mats.forEach(m => m.dispose()); },
    revive(){ dead = false; busy = 0; cur?.stop(); cur = null; play(fly ? 'Flying_Idle' : 'Idle'); },
  };
}
