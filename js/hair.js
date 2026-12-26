// Penteados feitos em código, por cima da cabeça do boneco.
import * as THREE from 'three';

const ball = new THREE.SphereGeometry(1, 18, 14), cone = new THREE.ConeGeometry(1, 1, 8);
// casca do couro cabeludo: cobre o alto e a nuca e deixa o rosto livre
function shell(tilt, cover){ const g = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI*2, 0, Math.PI*cover).rotateX(-tilt); g.userData.own = true; return g; }
const UP = new THREE.Vector3(0,1,0);

export function hairdo(look, { at, hit, mat, taper, V, color }){
  const style = look.style, h = at('head', 0, 0, 0), m = mat(color), band = mat(0xd8434f);
  const top = hit(V(0, 5, 0), V(0,-1,0), 'head', V(0, 2.55, 0)).y;
  const w = THREE.MathUtils.clamp(Math.abs(hit(V(3, top-.22, 0), V(-1,0,0), 'head', V(.34, top-.22, 0)).x), .27, .46) + .012;
  const back = THREE.MathUtils.clamp(-hit(V(0, top-.22, -3), V(0,0,1), 'head', V(0, top-.22, -.34)).z, .25, .46) + .012;
  const front = THREE.MathUtils.clamp(hit(V(0, top-.14, 3), V(0,0,-1), 'head', V(0, top-.14, .34)).z, .24, .46) + .012;
  const d = (front + back)/2, zc = (front - back)/2, ry = .34, cy = top - ry + .03;
  const put = (x, y, z, sx, sy = sx, sz = sx) => h.add(ball, m, x, y, z, sx, sy, sz);
  // ponto na superfície da cabeça: a = volta (0 é a testa), e = altura (PI/2 é o topo)
  const P = (a, e, k = 1) => V(Math.sin(a)*Math.cos(e)*w*k, cy + Math.sin(e)*ry*k, zc + Math.cos(a)*Math.cos(e)*d*k);
  const base = (thick = 1, tilt = .5, cover = .56) => h.add(shell(tilt, cover), m, 0, cy + .02, zc, w*thick*1.04, ry*thick*1.08, d*thick*1.08);
  const lock = (a, b, c, r0, r1 = .01) => h.add(taper(a, b, c, r0, r1, 10, 8), m, 0, 0, 0, 1);
  const spike = (a, e, len, r) => { const p = P(a, e, .96), dir = V(Math.sin(a)*Math.cos(e), Math.sin(e) + .25, Math.cos(a)*Math.cos(e)).normalize();
    const o = new THREE.Mesh(cone, m); o.scale.set(r, len, r); o.position.copy(p).addScaledVector(dir, len*.4); o.quaternion.setFromUnitVectors(UP, dir); o.castShadow = true; o.frustumCulled = false; h.g.add(o); };
  const around = (n, fn, from = 0, to = Math.PI*2) => { for (let i = 0; i < n; i++) fn(from + (to - from)*i/n, i); };
  // fios caindo dos lados e atrás
  const curtain = (bottom, wave = 0, r = .075, n = 15, out = 1.06) => around(n, (a, i) => { const p = P(a, .35, 1), q = V(p.x*out, (p.y + bottom)/2, p.z*out - .02), e = V(p.x*out*(.98 + wave*(i%2 ? .12 : -.08)), bottom + (i%3)*.025, p.z*out - .04);
    if (wave) q.x *= 1 + wave*(i%2 ? -.1 : .14); lock(p, q, e, r, r*.35); }, Math.PI*.42, Math.PI*1.66);
  const fringe = (n, dx, len, r = .06) => { for (let i = 0; i < n; i++){ const a = -.75 + i*1.5/(n-1), p = P(a, .95, 1.02); lock(p, P(a + dx*.5, .62, 1.12), P(a + dx, .62 - len, 1.09), r); } };

  if (style === 'curto'){ base(1.04, .5, .55); }
  else if (style === 'topete'){ base(1.04); for (const x of [-.13, 0, .13]) lock(V(x, top-.02, zc + d*.55), V(x*1.1, top + .2, zc + d*.95), V(x*.8 + .03, top + .14, zc - d*.15), .11, .02); }
  else if (style === 'moicano'){ base(1.01, .5, .5); for (let i = 0; i < 9; i++) spike(i < 5 ? 0 : Math.PI, i < 5 ? .7 + i*.21 : 1.45 - (i-5)*.3, .26 - Math.abs(i-4)*.012, .075); }
  else if (style === 'espetado'){ base(1.05); spike(0, 1.55, .3, .12); around(7, a => spike(a, 1.0, .27, .11)); around(9, a => spike(a, .45, .22, .1), Math.PI*.4, Math.PI*1.7); around(3, a => spike(a - .5, .78, .2, .08), 0, 1.5); }
  else if (style === 'lado'){ base(1.06); fringe(6, .7, .38, .08); }
  else if (style === 'black'){ put(0, cy + .2, zc - .09, w*1.42, .4, d*1.3); around(14, a => put(Math.sin(a)*w*1.22, cy + .17, zc - .09 + Math.cos(a)*d*1.1, .14), Math.PI*.25, Math.PI*1.82);
    around(9, a => put(Math.sin(a)*w*.9, cy + .46, zc - .09 + Math.cos(a)*d*.85, .15)); put(0, cy + .55, zc - .09, .18); }
  else if (style === 'cachos'){ base(1.03); put(0, top, zc, .12); for (const [e, n, f] of [[1.15, 7, 0], [.72, 13, 1], [.3, 14, 2], [-.1, 11, 2]]) around(n, (a, i) => { if (f === 1 && Math.cos(a) > .86) return; if (f === 2 && Math.cos(a) > .35) return; const p = P(a + e, e, 1.07); put(p.x, p.y, p.z, .09 + (i%3)*.008); }); }
  else if (style === 'chanel'){ base(1.08); curtain(cy - .28, -.15, .1, 16, 1.1); fringe(7, 0, .42, .06); }
  else if (style === 'longo'){ base(1.06); curtain(cy - .66, 0, .095, 17, 1.1); fringe(5, .45, .34, .06); }
  else if (style === 'ondulado'){ base(1.07); curtain(cy - .62, 1, .1, 17, 1.14); curtain(cy - .42, -1, .08, 12, 1.2); fringe(5, -.5, .36, .065); }
  else if (style === 'rabo'){ base(1.05); fringe(5, .4, .28, .055); h.add('ring', band, 0, cy + .14, zc - d - .04, .08, .08, .08);
    lock(V(0, cy + .14, zc - d), V(0, cy + .34, zc - d - .42), V(0, cy - .48, zc - d - .2), .15, .02); }
  else if (style === 'marias'){ base(1.05); fringe(7, 0, .3, .055); for (const s of [-1,1]){ h.add('ring', band, s*(w + .05), cy + .08, zc - .06, .07, .07, .07, 0, Math.PI/2, 0);
    lock(V(s*w, cy + .08, zc - .06), V(s*(w + .34), cy + .2, zc - .1), V(s*(w + .22), cy - .4, zc - .08), .13, .015); } }
  else if (style === 'coque'){ base(1.05); put(0, top + .07, zc - .12, .17, .15, .17); h.add('ring', band, 0, top - .01, zc - .11, .13, .13, .13, Math.PI/2); fringe(4, .6, .22, .045); }
  else if (style === 'coques'){ base(1.05); fringe(7, 0, .34, .055); for (const s of [-1,1]){ const p = P(s*1.57, .95, 1.12); put(p.x, p.y, p.z - .04, .15); h.add('ring', band, p.x*.93, p.y - .07, p.z - .04, .1, .1, .1, Math.PI/2, s*.6, 0); } }
  else if (style === 'trancas'){ base(1.05); fringe(4, .5, .25, .05); for (const s of [-1,1]){ let y = cy - .04; for (let i = 0; i < 8; i++){ const r = .092 - i*.006; put(s*(w + .02 - i*.008) + (i%2 ? .018 : -.018), y, zc + .02 + i*.014, r, r*.85, r); y -= .082; } put(s*(w - .045), y + .02, zc + .13, .03, .03, .03); h.add('ring', band, s*(w - .045), y + .04, zc + .13, .042, .042, .042, Math.PI/2); } }
  else if (style === 'dreads'){ base(1.06); for (const [e, n, len] of [[1.0, 9, .55], [.62, 15, .45]]) around(n, (a, i) => { if (Math.cos(a) > .55) { const p = P(a, 1.05, 1.02); lock(p, P(a + .3, .95, 1.22), P(a + .8, .5, 1.14), .048, .034); return; }
    const p = P(a, e, 1), q = V(p.x*1.3, p.y - .02, p.z*1.3); lock(p, q, V(p.x*1.28, p.y - len - (i%3)*.06, p.z*1.28), .048, .032); }); }
  else if (style === 'samurai'){ base(1.03, .72, .52); h.add('ring', band, 0, top + .04, zc - .14, .065, .065, .065, Math.PI/2 - .5); lock(V(0, top - .02, zc - .12), V(0, top + .3, zc - .2), V(0, top + .08, zc - d - .2), .1, .015);
    for (const s of [-1,1]) lock(P(s*.8, .8, 1.02), P(s*1.0, .3, 1.16), P(s*.95, -.35, 1.12), .045); }
  h.done();
}
