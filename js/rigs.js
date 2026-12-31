// Monstros com esqueleto próprio (Caveira do Deserto e o Gigante do salão): movimentos, espada na mão e morte que se desfaz.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// cor da borda enquanto o corpo se desfaz: cada monstro tem a sua
const BORDA = { caveira:0x6fb8ff, gigante:0xffb020 };
const lib = {}, wait = {};
export function loadProp(name){
  return wait[name] ||= new GLTFLoader().loadAsync(`assets/g/${name}.glb`).then(g => {
    g.scene.traverse(o => { if (o.isMesh){ o.geometry.userData.keep = true; o.castShadow = o.receiveShadow = true; const m = o.material; m.metalness = Math.min(m.metalness, .15); m.roughness = Math.max(m.roughness, .55); } });
    return lib[name] = g;
  });
}
export const prop = name => lib[name];

// dourado da textura acende sozinho; o resto do corpo some em pedaços na morte
function patch(mat, u, neon){
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDiss = u.diss; sh.uniforms.uEdge = u.edge; sh.uniforms.uNeon = u.neon; sh.uniforms.uAura = u.aura;
    sh.vertexShader = 'varying vec3 vDp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDp = position;');
    sh.fragmentShader = 'varying vec3 vDp; uniform float uDiss; uniform vec3 uEdge; uniform float uNeon; uniform vec3 uAura;\n'
      + 'float dh(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }\n'
      + 'float dn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x), mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y), mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x), mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n'
      + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float dv = dn(vDp*${neon.scale.toFixed(1)});
        if (dv < uDiss) discard;
        if (uDiss > 0.) totalEmissiveRadiance += uEdge*3.*(1. - smoothstep(0., .09, dv - uDiss));
        float au = clamp((diffuseColor.r - .25)*2.2, 0., 1.)*clamp((diffuseColor.r - diffuseColor.b)*3. - .15, 0., 1.)*clamp(diffuseColor.g*3. - .4, 0., 1.);
        totalEmissiveRadiance += diffuseColor.rgb*au*uNeon;
        totalEmissiveRadiance += uAura*pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.2);`);
  };
  mat.customProgramCacheKey = () => 'rig' + neon.scale;
  return mat;
}

const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3(), mI = new THREE.Matrix4(), qX = new THREE.Quaternion(), AX = new THREE.Vector3(1,0,0);
const CURL = { Index:[55,70,50], Middle:[60,75,50], Ring:[60,75,50], Pinky:[60,75,50], Thumb:[20,30,30] };

export function makeRig(name, height){
  const src = lib[name], root = SkeletonUtils.clone(src.scene), group = new THREE.Group();
  const gig = name === 'gigante', u = { diss:{ value:0 }, edge:{ value:new THREE.Color(BORDA[name]) }, neon:{ value:gig ? 1.1 : .35 }, aura:{ value:new THREE.Color(0) } };
  const mats = [];
  root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.material = patch(o.material.clone(), u, { scale:60 }); mats.push(o.material); });
  root.scale.setScalar(height); group.add(root);
  const bone = {}; root.traverse(o => { if (o.isBone) bone[o.name.replace('mixamorig:', '').replace('mixamorig', '')] = o; });
  const rest = {}; for (const k in bone) rest[k] = bone[k].quaternion.clone();
  const mixer = new THREE.AnimationMixer(root), act = {};
  for (const a of src.animations) act[a.name] = mixer.clipAction(a);
  const dur = n => act[n]?.getClip().duration || 1;

  // ---------- espada do gigante ----------
  let sword = null, swordU = null, hand = 'Right', toss = null, lean = null, swordGone = false;
  const S = .74, GY = .815;   // tamanho da espada e altura do cabo dentro do modelo dela
  if (gig){
    sword = new THREE.Group(); swordU = { diss:u.diss, edge:u.edge, neon:{ value:1.6 }, aura:u.aura };
    const m = lib.espada.scene.clone(); m.traverse(o => { if (o.isMesh){ o.material = patch(o.material.clone(), swordU, { scale:40 }); mats.push(o.material); o.frustumCulled = false; } });
    m.position.y = -GY; sword.add(m); sword.scale.setScalar(S*height); group.add(sword);
  }
  const wpos = (n, out) => bone[n].getWorldPosition(out);
  // onde o cabo fica: no meio da palma, com os dedos fechados em volta
  function grip(side, pos, quat){
    for (const [dedo, angs] of Object.entries(CURL)) for (let j = 0; j < 3; j++){ const k = `${side}Hand${dedo}${j+1}`; if (bone[k]) bone[k].quaternion.copy(rest[k]).multiply(qX.setFromAxisAngle(AX, angs[j]*Math.PI/180)); }
    bone[side + 'Hand'].updateWorldMatrix(true, true);
    const h = wpos(side + 'Hand', vA), i = wpos(side + 'HandIndex1', vB), k = vC.copy(i).sub(wpos(side + 'HandPinky1', vD)).normalize();
    const mid = wpos(side + 'HandMiddle1', new THREE.Vector3()), f = mid.clone().sub(h).normalize(), n = f.clone().cross(k).normalize();
    if (bone[side + 'HandThumb3'] && n.dot(wpos(side + 'HandThumb3', vD).sub(h)) < 0) n.negate();
    pos.copy(i).add(mid).add(wpos(side + 'HandRing1', vD)).divideScalar(3).addScaledVector(n, .034*height).addScaledVector(f, -.010*height);
    // a lâmina aponta para -Y no modelo: ela sai do lado do polegar/indicador
    const y = k.clone().negate(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize(), x = y.clone().cross(z);
    quat.setFromRotationMatrix(mI.makeBasis(x, y, z));
  }
  const gp = new THREE.Vector3(), gq = new THREE.Quaternion(), tp = new THREE.Vector3(), tq = new THREE.Quaternion(), up = new THREE.Quaternion().setFromAxisAngle(AX, Math.PI), parentQ = new THREE.Quaternion(), spin = new THREE.Quaternion();
  function holdSword(dt){
    if (!sword || swordGone) return;
    if (toss){
      toss.t += dt; const k = Math.min(1, toss.t/toss.dur), e = k*k*(3 - 2*k);
      grip(toss.from, gp, gq); grip(toss.to, tp, tq); gp.lerp(tp, e); gp.y += Math.sin(k*Math.PI)*height*.16;
      // vai reta, em pé, girando só em volta dela mesma
      gq.copy(up).premultiply(spin.setFromAxisAngle(vA.set(0,1,0), e*Math.PI*6));
      if (k >= 1){ hand = toss.to; toss = null; }
    } else grip(hand, gp, gq);
    group.updateWorldMatrix(true, false); sword.position.copy(group.worldToLocal(gp));
    group.getWorldQuaternion(parentQ).invert(); sword.quaternion.copy(parentQ.multiply(gq));
  }

  // ---------- movimentos ----------
  let cur = null, last = null, dead = 0, left = 0, total = 0;
  const still = gig ? 'espadada' : 'parado';
  function play(n, { once = false, speed = 1, fade = .18, frozen = false } = {}){
    const a = act[n]; if (!a) return 0;
    if (a === cur && !once){ a.paused = frozen; a.timeScale = speed; return dur(n)/speed; }
    a.reset(); a.timeScale = speed; a.paused = frozen; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once; a.fadeIn(fade).play();
    if (cur && cur !== a) cur.fadeOut(fade); cur = a; return dur(n)/speed;
  }
  play(still, { frozen:gig });

  // apanhou: o tronco e a cabeça dão o tranco para trás e o corpo treme, sem cancelar o golpe dele
  let baque = 0, forca = 1;
  // aparado: o golpe dele morre na hora e ele fica tonto
  let tonto = 0, tontoDur = 1, quebrado = false;
  const rig = { group, sword, dur, get hand(){ return hand; }, get busy(){ return left > 0; },
    // golpe: toca uma vez e segura até acabar
    attack(clip, speed = 1, low = false){ left = total = play(clip, { once:true, speed, fade:.12 }); lean = low ? { t:0, d:total } : null; return total; },
    pass(to, d = .7){ if (hand === to || !sword) return 0; toss = { from:hand, to, t:0, dur:d }; left = total = d; lean = null; play('soco', { frozen:true, fade:.2 }); return d; },
    update(t, moving, wind = 0, fast = false){
      const dt = last === null ? 0 : Math.min(.1, Math.max(0, t - last)); last = t;
      if (dead){ dead += dt; u.diss.value = Math.max(0, Math.min(1.05, (dead - (gig ? dur('morte')*.75 : .9))/(gig ? 2.2 : 1.1))); if (u.diss.value >= 1) group.visible = false; }
      else if (left > 0) left -= dt;
      else if (moving) play(gig && fast ? 'correr' : 'andar', { speed:gig ? 1 : 1.15 });
      else play(still, { frozen:gig });
      mixer.update(dt);
      root.position.set(0, 0, 0);
      if (tonto > 0 && !dead){
        tonto = Math.max(0, tonto - dt); const k = Math.min(1, (tontoDur - tonto)/.18, tonto/.3);
        // postura quebrada: dobra para a frente; aparada comum: o corpo é jogado para trás
        for (const [n, a] of [['Spine', quebrado ? .42 : -.22], ['Spine2', quebrado ? .24 : -.14], ['Head', quebrado ? .3 : -.3]]) if (bone[n]) bone[n].quaternion.multiply(qX.setFromAxisAngle(AX, (a + (n === 'Head' ? Math.sin(t*9)*.16 : 0))*k));
        root.position.z = quebrado ? 0 : -k*height*.04;
      }
      if (baque > 0 && !dead){
        baque = Math.max(0, baque - dt); const k = baque/.32, tranco = Math.sin(k*Math.PI)*forca;
        const treme = k*k*forca*height*(gig ? .016 : .03);
        root.position.set((Math.random() - .5)*2*treme, 0, root.position.z - tranco*height*(gig ? .022 : .05) + (Math.random() - .5)*treme);
        for (const [n, a] of [['Spine', -.2], ['Spine2', -.16], ['Head', -.34]]) if (bone[n]) bone[n].quaternion.multiply(qX.setFromAxisAngle(AX, a*tranco));
      }
      // soco rasteiro: o tronco deita para o golpe passar perto do chão
      if (lean && bone.Spine){ lean.t += dt; const k = Math.sin(Math.min(1, lean.t/lean.d)*Math.PI); bone.Spine.quaternion.multiply(qX.setFromAxisAngle(AX, .8*k)); if (lean.t >= lean.d) lean = null; }
      if (gig){ root.updateMatrixWorld(true); holdSword(dt); }
    },
    // base e ponta da lâmina no mundo, para o rastro
    blade(a, b){ if (!sword || swordGone || !sword.visible) return false; sword.updateWorldMatrix(true, false); sword.localToWorld(a.set(0, -.64, 0)); sword.localToWorld(b.set(0, -.82, 0)); return true; },
    handPos(side, out){ return bone[side + 'Hand'].getWorldPosition(out); },
    // no salão escuro tudo dele brilha dourado e mais forte
    salao(on){ u.edge.value.set(on ? 0xffb020 : BORDA[name]); u.neon.value = gig ? (on ? 1.7 : 1.1) : (on ? 1.4 : .35); if (swordU) swordU.neon.value = on ? 2.2 : 1.6; u.aura.value.setHex(on ? 0xffa820 : 0).multiplyScalar(gig ? .45 : 1.3); },
    hit(f = 1){ baque = .32; forca = f; },
    stagger(d, quebrou = false){ if (dead) return; if (toss){ hand = toss.to; toss = null; } lean = null; tonto = tontoDur = left = total = d; quebrado = quebrou; play(still, { frozen:gig, fade:.1 }); baque = .32; forca = 1.4; },
    die(){ if (dead) return; dead = .001; left = 0; lean = null; toss = null; play(gig ? 'morte' : Math.random() < .5 ? 'morte1' : 'morte2', { once:true }); },
    revive(){ dead = 0; u.diss.value = 0; left = 0; group.visible = true; swordGone = false; if (sword) sword.visible = true; hand = 'Right'; cur?.stop(); cur = null; play(still, { frozen:gig }); },
    get deadTime(){ return dead; },
    dispose(){ mixer.stopAllAction(); mixer.uncacheRoot(root); group.removeFromParent(); root.traverse(o => o.skeleton?.dispose()); mats.forEach(m => m.dispose()); },
  };
  return rig;
}
