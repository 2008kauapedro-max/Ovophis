// Poses feitas em código: espada pesada (parado, correndo e combo de 5 golpes) e o dash nas quatro direções.
// Cada direção é [volta, altura] em graus: volta 0 é para a frente e positiva vai para o lado da mão da arma.
import * as THREE from 'three';

const D = Math.PI/180, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const UP = new THREE.Vector3(0,1,0);
// [braço, antebraço, lâmina, giro do tronco, inclinação, afundar]
const K = (a, f, b, twist = 0, bend = 0, drop = 0) => ({ a, f, b, twist, bend, drop });
const HITS = [
  // 1: corte deitado da direita para a esquerda
  [[0, K([70,-50],[60,-30],[105,0])], [.24, K([125,5],[115,0],[165,5], -.9, .1, .6)], [.42, K([5,-8],[-15,0],[-25,0], .5, .3, 1)], [.55, K([-45,-20],[-70,-10],[-110,-8], .9, .32, 1)], [.82, K([-48,-25],[-72,-15],[-115,-12], .8, .3, .9)], [1, K([20,-50],[10,-30],[30,-10], .1, .1, .2)]],
  // 2: volta de revés
  [[0, K([-48,-22],[-72,-12],[-112,-10], .8, .3, .8)], [.22, K([-65,5],[-95,5],[-150,0], 1, .2, .7)], [.42, K([20,-5],[10,0],[15,0], -.3, .3, 1)], [.56, K([80,-12],[90,0],[110,5], -.85, .3, 1)], [.82, K([85,-20],[95,-8],[118,0], -.8, .25, .9)], [1, K([70,-45],[60,-30],[100,-5], -.1, .1, .2)]],
  // 3: diagonal de baixo para cima
  [[0, K([80,-20],[90,-5],[110,0], -.7, .2, .7)], [.26, K([105,-60],[95,-55],[140,-35], -1, .45, 1)], [.44, K([10,0],[0,15],[5,30], .2, .15, .7)], [.58, K([-35,55],[-45,65],[-70,60], .8, -.15, .4)], [.82, K([-40,60],[-50,70],[-80,55], .85, -.15, .4)], [1, K([-10,-20],[-20,0],[-40,10], .2, .05, .2)]],
  // 4: giro completo com a lâmina aberta
  [[0, K([-30,0],[-40,10],[-60,20], .6, .1, .5)], [.2, K([95,-5],[100,0],[130,0], -.8, .2, .9)], [.7, K([60,-5],[70,0],[75,0], .2, .25, 1)], [1, K([30,-30],[30,-15],[40,0], 0, .15, .4)]],
  // 5: por cima da cabeça, finalizador
  [[0, K([40,-20],[30,0],[60,20], -.2, 0, .3)], [.34, K([15,80],[10,115],[170,30], -.15, -.35, .2)], [.5, K([8,10],[0,-5],[0,0], .1, .45, 1)], [.6, K([8,-35],[0,-35],[0,-30], .1, .7, 1.3)], [.86, K([10,-38],[0,-36],[0,-32], .1, .65, 1.2)], [1, K([60,-50],[55,-30],[90,-10], 0, .1, .2)]],
];
export const COMBO_TIME = [.5, .48, .52, .6, .78];
export const HIT_AT = [.4, .4, .42, .5, .52];
// pegada (referência que o Pedro mandou): mão na altura da cintura, do lado direito, lâmina para a frente e para fora, subindo na diagonal
const HOLD = { a:[42,-78], f:[34,-36], b:[50,22] };
const DASH = {
  f:{ a:[105,0], f:[75,35], b:[150,38], l:[-140,-25], lf:[-130,-10], legs:[.75,.25], knee:[.35,.9] },
  s:{ a:[60,15], f:[40,35], b:[55,55], l:[-95,-35], lf:[-60,-20], legs:[.25,-.2], knee:[.5,1.1] },
  b:{ a:[92,8], f:[88,18], b:[80,70], l:[-92,8], lf:[-88,25], legs:[-.9,-.35], knee:[1.4,.8] },
};
const lerp = THREE.MathUtils.lerp, mix = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
function sample(keys, t){
  let i = 0; while (i < keys.length-2 && t > keys[i+1][0]) i++;
  const [t0, p] = keys[i], [t1, q] = keys[i+1]; let k = THREE.MathUtils.clamp((t - t0)/(t1 - t0), 0, 1); k = k*k*(3 - 2*k);
  return { a:mix(p.a, q.a, k), f:mix(p.f, q.f, k), b:mix(p.b, q.b, k), twist:lerp(p.twist, q.twist, k), bend:lerp(p.bend, q.bend, k), drop:lerp(p.drop, q.drop, k) };
}
const toward = (v, [az, el], frame) => v.set(-Math.sin(az*D)*Math.cos(el*D), Math.sin(el*D), Math.cos(az*D)*Math.cos(el*D)).applyQuaternion(frame);

export function applyPose(h, dt){
  const atk = h.atk, dash = h.dash, running = !h.air && h.base === 'Running_A' && h.busy <= 0 && !h.dead;
  if (atk){ atk.t += dt; if (atk.t >= atk.time || h.dead) h.atk = null; }
  if (dash){ dash.t += dt; if (dash.t >= dash.time || h.dead) h.dash = null; }
  const ease = (key, on, speed) => h[key] = (h[key] || 0) + ((on ? 1 : 0) - (h[key] || 0))*Math.min(1, dt*speed);
  const tight = !h.dead && !h.atk && !h.dash && !h.prone && !h.air;
  ease('wSq', tight && h.narrow, 9); ease('wTouch', tight && h.touch, 7); ease('wDuck', tight && h.duck, 9);
  if (h.touch) h.lastTouch = h.touch;
  const squeezed = h.wSq > .02 || h.wDuck > .02;
  ease('wSprint', h.sprint && !h.dead && !h.air && !h.atk && !h.dash && !h.duck && !h.narrow, 9);
  ease('wRide', h.riding && !h.dead, 12); ease('wBow', h.drawT > 0 && !h.dead, 20); if (h.drawT > 0) h.drawT -= dt;
  if (!h.sp && (h.wSq > .001 || h.turned)){ h.turned = h.wSq > .001; h.body.rotation.y = h.turned ? -1.2*h.wSq : 0; }
  ease('wRun', running && !h.crouching && !h.prone && !h.narrow, 10); ease('wGuard', h.sword && !h.dead && !h.atk && !h.dash && !h.prone && !h.narrow && !h.duck && !h.riding && !h.climb && !h.sliding && !h.guarding && h.busy <= 0 && !(h.castT > 0) && !(h.drawT > 0), 10); ease('wAtk', !!h.atk, 22); ease('wDash', !!h.dash, 24);
  ease('wSlide', h.sliding && !h.dead, 16);
  ease('wClimb', !!h.climb && !h.dead, 20); if (h.climb) h.lastClimb = h.climb;
  ease('wCast', h.castT > 0 && !h.dead, 18); if (h.castT > 0) h.castT -= dt;
  if (h.atk) h.lastPose = sample(HITS[h.atk.i], h.atk.t/h.atk.time);
  if (h.dash) h.lastDash = DASH[h.dash.kind];
  // montado com guidão: sem arma nem escudo na mão
  const busyHands = !!h.grips && h.wRide > .5 || !!h.climb;
  if (busyHands !== !!h.hidSlots){ h.hidSlots = busyHands; for (const n of ['handslotr','handslotl']){ const s = h.body.getObjectByName(n); if (s) s.visible = !busyHands; } }
  if (Math.max(h.wRun, h.wGuard, h.wAtk, h.wDash, h.wSq, h.wTouch, h.wDuck, h.wSprint, h.wRide, h.wBow, h.wCast, h.wClimb, h.wSlide) < .02) return;

  const find = n => h.body.getObjectByName(n);
  h.rig ||= { up:find('upperarmr'), low:find('lowerarmr'), wrist:find('wristr'), slot:find('handslotr'), upL:find('upperarml'), lowL:find('lowerarml'), wristL:find('wristl') };
  h.bones(); const r = h.rig; if (!r.up || !r.slot) return;
  const saved = h.saved ||= [], keep = v => saved.push([v, v.clone()]);
  h.group.updateMatrixWorld(true);
  const frame = h.body.getWorldQuaternion(Q()), side = V().set(1,0,0).applyQuaternion(frame), want = V(), cur = V();
  const rotate = (bone, from, to, w) => { keep(bone.quaternion); const turn = Q().setFromUnitVectors(from, to), P = bone.parent.getWorldQuaternion(Q());
    turn.slerp(Q(), 1 - w); bone.quaternion.premultiply(P).premultiply(turn).premultiply(P.invert()); bone.updateMatrixWorld(true); };
  const aim = (bone, child, dir, w) => { if (!bone || !child || w < .02) return; child.getWorldPosition(cur).sub(bone.getWorldPosition(V())).normalize(); rotate(bone, cur.clone(), toward(want, dir, frame), w); };
  const blade = (dir, w) => { if (w < .02) return; cur.copy(h.bladeAxis).applyQuaternion(r.slot.getWorldQuaternion(Q())).normalize(); rotate(r.wrist, cur.clone(), toward(want, dir, frame), w); };
  const twist = (bone, axis, angle) => h.turnBone(bone, axis, angle);
  const arm = (a, f, b, w) => { aim(r.up, r.low, a, w); aim(r.low, r.wrist, f, w); blade(b, w); };
  const free = (a, f, w) => { aim(r.upL, r.lowL, a, w); aim(r.lowL, r.wristL, f, w); };

  const legs = (front, back, drop, w) => {
    const feet = () => Math.min(...h.legs.map(l => h.body.worldToLocal(l[2].getWorldPosition(V())).y)), floor = feet();
    h.legs.forEach(([thigh, shin], i) => { const c = i ? back : front; keep(thigh.quaternion); keep(shin.quaternion); h.turnBone(thigh, side, c[0]*w); h.turnBone(shin, side, c[1]*w); });
    if (drop){ const rise = feet() - floor, at = h.hips.getWorldPosition(V()); keep(h.hips.position); at.y -= rise*h.body.getWorldScale(V()).y; h.hips.position.copy(h.hips.parent.worldToLocal(at)); h.hips.updateMatrixWorld(true); }
  };
  // passagens: corpo de lado, arma em pé rente ao corpo, mão apoiando na frente
  const ahead = h.group.getWorldQuaternion(Q());
  const reach = (dir, fore, w) => { if (w < .02 || !r.upL) return; for (const [bone, child, d] of [[r.upL, r.lowL, dir], [r.lowL, r.wristL, fore]]){
    child.getWorldPosition(cur).sub(bone.getWorldPosition(V())).normalize(); rotate(bone, cur.clone(), toward(want, d, ahead), w); } };
  if (h.wSq > .02){
    twist(h.neck, UP, .95*h.wSq);
    arm([25,-72], [18,35], [0,88], h.wSq);
    reach([-6,-78], [42,28], h.wSq);
  }
  if (h.wTouch > .02 && h.wSq < .3){
    if (h.lastTouch === 'left') reach([-4,-80], [55,22], h.wTouch);
    else { arm([35,-70], [25,10], [10,82], h.wTouch); twist(h.spine, UP, .35*h.wTouch); twist(h.neck, UP, -.3*h.wTouch); }
  }
  if (h.wDuck > .02 && h.wSq < .5){
    if (h.heavy) arm([40,-75], [8,-18], [4,-4], h.wDuck);
    reach([-8,-74], [34,18], h.wDuck);
    twist(h.neck, side, -.2*h.wDuck);
  }
  if (squeezed && h.wSq > .3) return;
  // deslizada (referência do Pedro): sentado meio de lado, perna esquerda esticada, direita meio dobrada com o pé virado,
  // mão esquerda no chão de apoio e a outra para a frente
  if (h.wSlide > .02){
    const w = h.wSlide;
    aim(h.spine, h.neck, [-142, 50], w); twist(h.neck, side, .45*w);
    keep(h.hips.position); h.group.updateMatrixWorld(true);
    const at = h.hips.getWorldPosition(V()); at.y += (h.group.position.y + .32 - at.y)*w;
    h.hips.position.copy(h.hips.parent.worldToLocal(at)); h.hips.updateMatrixWorld(true);
    // vira o pé: ponta do pé e peito do pé apontando para onde a pose pede
    const foot = (bone, toe, up) => { if (!bone?.userData.toe) return;
      rotate(bone, bone.userData.toe.clone().applyQuaternion(bone.getWorldQuaternion(Q())).normalize(), toward(want, toe, frame).clone(), w);
      const axis = bone.userData.toe.clone().applyQuaternion(bone.getWorldQuaternion(Q())).normalize(), flat = v => v.addScaledVector(axis, -v.dot(axis)).normalize();
      rotate(bone, flat(bone.userData.up.clone().applyQuaternion(bone.getWorldQuaternion(Q()))), flat(toward(V(), up, frame)), w); };
    const [l, r2] = h.legs;
    aim(l[0], l[1], [-8, -9], w); aim(l[1], l[2], [-6, -13], w); foot(l[2], [-10, 40], [180, 45]);
    aim(r2[0], r2[1], [46, -4], w); aim(r2[1], r2[2], [-58, -20], w); foot(r2[2], [-8, -4], [90, 20]);
    free([-112, -44], [-135, -72], w);
    if (h.sword) arm([28, -34], [12, -8], [20, 20], w); else { aim(r.up, r.low, [28, -34], w); aim(r.low, r.wrist, [8, -6], w); }
    return;
  }
  // escalada: apoia as mãos na beirada, puxa, passa o joelho por cima
  if (h.wClimb > .02){
    const w = h.wClimb, c = h.lastClimb;
    const k = c.t, el = 75 - k*145;
    free([-14, el], [-6, el + 22], w); aim(r.up, r.low, [14, el], w); aim(r.low, r.wrist, [6, el + 22], w);
    const j = Math.sin(Math.PI*Math.min(1, Math.max(0, (k - .2)/.8)));
    h.legs.forEach(([thigh, shin], i) => { keep(thigh.quaternion); keep(shin.quaternion); h.turnBone(thigh, side, (i ? -1.7*j : -.35*j)*w); h.turnBone(shin, side, (i ? 1.9*j : .8*j)*w); });
    twist(h.spine, side, .28*j*w); twist(h.neck, side, -.3*j*w);
    return;
  }
  // braços da corrida: balançam para a frente e para trás, cotovelo sempre dobrado, no tempo das pernas
  // (c = 1 quando a perna direita vai à frente, e aí é o braço esquerdo que avança)
  const correr = (w, forca) => {
    const run = h.actions.Running_A, c = Math.cos((run.time/run.getClip().duration - .44)*Math.PI*2);
    // [para fora, ângulo a partir de "braço caído"] vira [volta, altura]
    const g = (fora, t) => { const y = -Math.cos(t), z = Math.sin(t); return [Math.atan2(-fora, z)/D, Math.asin(y/Math.hypot(fora, y, z))/D]; };
    const e = c*forca;
    free(g(.2, e - .1), g(.08, e*.8 + 1.25), w);
    if (h.sword) arm([HOLD.a[0], HOLD.a[1] - e*6], [HOLD.f[0], HOLD.f[1] - e*7], [HOLD.b[0], HOLD.b[1] - e*3], w);   // a mesma pegada, balançando de leve
    else { aim(r.up, r.low, g(-.2, -e - .1), w); aim(r.low, r.wrist, g(-.08, -e*.8 + 1.25), w); }
    twist(h.spine, UP, c*.1*w);
  };
  if (h.wSprint > .02){ const w = h.wSprint; twist(h.spine, side, .03*w); twist(h.neck, side, -.04*w); correr(w, .95); return; }
  if (h.wRide > .02){
    const w = h.wRide;
    h.legs.forEach(([thigh, shin], i) => { keep(thigh.quaternion); keep(shin.quaternion); h.turnBone(thigh, side, -1.35*w); h.turnBone(thigh, UP, (i ? -.62 : .62)*w); h.turnBone(shin, side, 1.3*w); });
    if (h.grips){
      // as duas mãos no guidão: acha o cotovelo e leva o punho até o punho do guidão
      const hold = (up, low, hand, goal, out) => { if (!up || !low || !hand) return;
        const at = b => b.getWorldPosition(V()), S = at(up), E = at(low), W = at(hand), a = E.distanceTo(S), b = W.distanceTo(E), to = goal.clone().sub(S);
        const d = THREE.MathUtils.clamp(to.length(), Math.abs(a-b) + .001, a + b - .001), dir = to.normalize(), pole = side.clone().multiplyScalar(out).add(V().set(0,-1,0)).normalize();
        pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const cos = THREE.MathUtils.clamp((a*a + d*d - b*b)/(2*a*d), -1, 1);
        const elbow = S.clone().addScaledVector(dir, a*cos).addScaledVector(pole, a*Math.sqrt(1 - cos*cos));
        rotate(up, E.sub(S).normalize(), elbow.sub(S).normalize(), w);
        const E2 = at(low); rotate(low, at(hand).sub(E2).normalize(), goal.clone().sub(E2).normalize(), w); };
      hold(r.up, r.low, r.wrist, h.grips[0], -1); hold(r.upL, r.lowL, r.wristL, h.grips[1], 1);
      return;
    }
    free([-30,-45], [-8,-10], w); if (!h.heavy) aim(r.up, r.low, [30,-45], w), aim(r.low, r.wrist, [8,-10], w); else arm([70,-50], [40,-20], [150,20], w);
    return;
  }
  // arco: braço do arco esticado, a outra mão puxa a corda até o rosto
  if (h.wBow > .02){
    const w = h.wBow;
    aim(r.upL, r.lowL, [-6,0], w); aim(r.lowL, r.wristL, [4,2], w);
    aim(r.up, r.low, [105,2], w); aim(r.low, r.wrist, [-55,6], w); twist(h.spine, UP, -.35*w); twist(h.neck, UP, .3*w);
    return;
  }
  // magia: o braço da arma estica para o alvo e o do escudo fica junto ao corpo
  if (h.wCast > .02){ const w = h.wCast; arm([14,-12], [2,2], [0,8], w); free([-22,-68], [-8,-38], w); return; }
  if (h.wRun > .02) correr(h.wRun, .65);
  else if (h.wGuard > .02) arm(HOLD.a, HOLD.f, HOLD.b, h.wGuard);
  if (h.wAtk > .02){
    const p = h.lastPose, w = h.wAtk;
    twist(h.spine, UP, p.twist*.75*w); twist(h.hips, UP, p.twist*.25*w); twist(h.spine, side, p.bend*w); twist(h.neck, UP, -p.twist*.6*w);
    legs([-.62*p.drop, .78*p.drop], [.34*p.drop, .42*p.drop], true, w);
    arm(p.a, p.f, p.b, w);
    free([-60 - p.twist*40, -35], [-30 - p.twist*40, -5], w);
  }
  if (h.wDash > .02){
    const p = h.lastDash, w = h.wDash;
    legs([p.legs[0], p.knee[0]], [p.legs[1], p.knee[1]], false, w);
    if (h.heavy){ arm(p.a, p.f, p.b, w); free(p.l, p.lf, w); }
    else { aim(r.up, r.low, [130,-30], w); aim(r.low, r.wrist, [140,-10], w); free(p.l, p.lf, w); }
  }
}
