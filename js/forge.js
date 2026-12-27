// A forja: cada arma, escudo, armadura e joia tem vários formatos diferentes, desenhados em código.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const T = Math.PI*2;
// peças básicas. "p" é a lista onde a peça entra, "role" diz de que material ela é
export const put = (p, role, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)), new THREE.Vector3(1,1,1))); p.push({ geo, role }); };
const shape = pts => new THREE.Shape(pts.map(([x,y]) => new THREE.Vector2(x,y)));
// chapa recortada com chanfro: é o que dá o fio da lâmina
export const plate = (p, role, pts, depth = .022, x = 0, y = 0, z = 0, rz = 0, hole) => {
  const s = shape(pts); if (hole) s.holes.push(new THREE.Path(hole.map(([a,b]) => new THREE.Vector2(a,b))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelThickness:.022, bevelSize:.016, bevelSegments:1 }); g.translate(0,0,-depth/2); put(p, role, g, x,y,z, 0,0,rz);
};
export const rod = (p, role, len, r, x = 0, y = 0, z = 0, rz = 0, r2 = r) => put(p, role, new THREE.CylinderGeometry(r2, r, len, 10), x,y,z, 0,0,rz);
export const ball = (p, role, r, x, y, z = 0) => put(p, role, new THREE.IcosahedronGeometry(r, 1), x,y,z);
export const cone = (p, role, r, h, x, y, z = 0, rz = 0, rx = 0) => put(p, role, new THREE.ConeGeometry(r, h, 8), x,y,z, rx,0,rz);
export const gem = (p, r, x, y, z = 0, tall = 1) => { const g = new THREE.OctahedronGeometry(r, 0); g.scale(1, tall, 1); put(p, 'brilho', g, x,y,z); };
export const ring = (p, role, r, tube, x, y, z = 0, arc = T, rz = 0, rx = 0) => put(p, role, new THREE.TorusGeometry(r, tube, 8, 28, arc), x,y,z, rx,0,rz);
const disc = (p, role, r, h, x, y, z = 0, n = 28) => put(p, role, new THREE.CylinderGeometry(r, r, h, n), x,y,z, Math.PI/2);
const mirror = pts => pts.concat(pts.slice().reverse().filter(q => q[0] !== 0).map(([x,y]) => [-x,y]));

/* ---------- cabos, guardas e pomos ---------- */
function hilt(p, grip, guard, pommel, w = .15){
  rod(p, 'cabo', grip, .033, 0, grip/2 - .09);
  for (let i = 0; i < 3; i++) ring(p, 'deta', .036, .008, 0, -.04 + i*grip*.28, 0, T, 0, Math.PI/2);
  const y = grip - .08;
  if (guard === 'barra'){ rod(p, 'deta', w*2, .03, 0, y, 0, Math.PI/2); ball(p, 'deta', .045, -w, y); ball(p, 'deta', .045, w, y); }
  else if (guard === 'curva') ring(p, 'deta', w, .028, 0, y + w, 0, Math.PI, Math.PI);
  else if (guard === 'asas') for (const s of [-1,1]) plate(p, 'deta', [[0,-.04],[s*w,.01],[s*w*1.7,.13],[s*w*.9,.06],[s*w*.5,.09],[0,.06]], .03, 0, y);
  else if (guard === 'disco') put(p, 'deta', new THREE.CylinderGeometry(w*.75, w*.75, .035, 20), 0, y);
  else if (guard === 'aro'){ rod(p, 'deta', w*1.4, .025, 0, y, 0, Math.PI/2); ring(p, 'deta', grip*.5, .018, .02, grip*.42, 0, Math.PI, -Math.PI/2); }
  else if (guard === 'presas') for (const s of [-1,1]) cone(p, 'deta', .045, w*1.6, s*w*.8, y + .06, 0, -s*.75);
  if (pommel === 'bola') ball(p, 'deta', .058, 0, -.11);
  else if (pommel === 'gema') gem(p, .072, 0, -.12, 0, 1.2);
  else if (pommel === 'aro') ring(p, 'deta', .05, .018, 0, -.13);
  else cone(p, 'deta', .05, .13, 0, -.14, 0, Math.PI);
  gem(p, .04, 0, y, .05);
  return y + .02;
}

/* ---------- lâminas: contorno ao longo do comprimento ---------- */
// f(t) = [borda esquerda, borda direita] em cada altura (0 = guarda, 1 = ponta)
function blade(p, y0, len, f, n = 26, depth){
  const L = [], R = [];
  for (let i = 0; i <= n; i++){ const t = i/n, [a, b] = f(t, i); L.push([a, t*len]); R.push([b, t*len]); }
  plate(p, 'prin', L.concat(R.reverse()), depth, 0, y0);
}
const taper = (w, tip = .8) => t => t > tip ? w*(1-t)/(1-tip) : w;
const straight = (w, tip) => t => { const k = taper(w, tip)(t); return [-k, k]; };
const fuller = (p, y0, len, w = .012) => plate(p, 'deta', [[-w,0],[w,0],[w,len*.8],[0,len*.86],[-w,len*.8]], .075, 0, y0 + .02);
const BLADES = {
  reta:(p,y,l) => { blade(p,y,l, straight(.085)); fuller(p,y,l); },
  larga:(p,y,l) => { blade(p,y,l, t => { const k = taper(.15 + t*.03, .82)(t); return [-k,k]; }); fuller(p,y,l,.022); },
  florete:(p,y,l) => { blade(p,y,l*1.08, straight(.032, .55)); ring(p,'deta', .09,.018, 0, y - .02, 0, T, 0, Math.PI/2); },
  cimitarra:(p,y,l) => blade(p,y,l, t => { const c = t*t*.26, w = .06 + Math.sin(t*2.6)*.05 + (t > .72 ? (t-.72)*.22 : 0), k = t > .88 ? (1-t)/.12 : 1; return [c - w*k, c + w*.75*k]; }),
  serrilhada:(p,y,l) => blade(p,y,l, (t,i) => { const k = taper(.085)(t); return [-k, k + (t < .82 && i%2 ? .055 : 0)]; }, 28),
  flamejante:(p,y,l) => blade(p,y,l, t => { const c = Math.sin(t*16)*.05*(1-t*.5), k = taper(.075, .8)(t); return [c-k, c+k]; }, 40),
  folha:(p,y,l) => { blade(p,y,l, t => { const k = t > .86 ? .15*(1-t)/.14 : .045 + Math.sin(Math.max(0,t-.12)*2.4)*.11; return [-k,k]; }); fuller(p,y,l); },
  gancho:(p,y,l) => { blade(p,y,l, straight(.07, .9)); plate(p,'prin', [[.05,0],[.2,.03],[.24,-.14],[.16,-.04],[.05,-.08]], .02, 0, y + l*.82); },
  bifida:(p,y,l) => { blade(p,y,l*.6, straight(.11, 1)); for (const s of [-1,1]) plate(p,'prin', [[s*.03,0],[s*.11,0],[s*.1,l*.42],[s*.05,l*.3]], .022, 0, y + l*.58); gem(p,.05, 0, y + l*.62, .03, 1.6); },
  cristal:(p,y,l) => { for (let i = 0; i < 4; i++) gem(p, .1 - i*.012, (i%2 ? .02 : -.02), y + .09 + i*l*.235, 0, l*1.5); rod(p,'deta', l*.9, .018, 0, y + l*.45); },
  dentes:(p,y,l) => blade(p,y,l, (t,i) => { const k = taper(.1, .84)(t), d = t > .15 && t < .8 && i%5 === 0 ? .1 : 0; return [-k - d, k + d]; }, 30),
  cutelo:(p,y,l) => { plate(p,'prin', [[-.06,0],[.07,0],[.19,l*.2],[.21,l*.88],[.12,l],[-.09,l*.93]], .028, 0, y); ring(p,'deta', .035,.012, .09, y + l*.82, .04); },
  runica:(p,y,l) => { plate(p,'prin', mirror([[0,0],[.11,0],[.11,l*.78],[0,l]]), .022, 0, y, 0, 0, mirror([[0,l*.12],[.028,l*.16],[.028,l*.6],[0,l*.66]])); for (let i = 0; i < 3; i++) gem(p, .026, 0, y + l*(.22 + i*.16), 0, 1.5); },
  dragao:(p,y,l) => { blade(p,y,l, (t,i) => { const k = taper(.1, .78)(t); return [-k - (t < .7 && i%4 === 0 ? .08 : 0), k + Math.max(0, Math.sin(t*9))*.07*(1-t)]; }, 32); gem(p,.06, 0, y + .08, .04, 1.4); },
  kukri:(p,y,l) => blade(p,y,l, t => { const c = t*t*.2, w = .04 + Math.sin(t*3)*.07, k = t > .85 ? (1-t)/.15 : 1; return [c-w*.5*k, c+w*k]; }),
  tridente:(p,y,l) => { blade(p,y,l, straight(.032)); for (const s of [-1,1]) plate(p,'prin', [[0,0],[s*.13,.04],[s*.13,l*.5],[s*.095,l*.62],[s*.08,.11],[0,.08]], .02, 0, y); },
  estilete:(p,y,l) => { blade(p,y,l, t => { const k = (1-t)*.05 + .004; return [-k,k]; }, 8, .045); gem(p,.035, 0, y + .06, .05); },
  katana:(p,y,l) => blade(p,y,l*1.1, t => { const c = t*t*.14, k = t > .9 ? (1-t)*.5 : .048; return [c-k, c + .045*(t > .9 ? (1-t)/.1 : 1)]; }),
  alfanje:(p,y,l) => blade(p,y,l, t => { const c = t*.09, w = .055 + t*t*.13, k = t > .9 ? (1-t)/.1 : 1; return [c - w*.55*k, c + w*k]; }),
};

/* ---------- famílias ---------- */
const sword = (kind, len, grip, guard, pommel, w) => (p, s) => BLADES[kind](p, hilt(p, grip, guard, pommel, w), len*s);
// cabo comprido das armas de haste
const shaft = (p, len, r = .032) => { rod(p, 'cabo', len, r, 0, len/2); for (const y of [.06, len*.55, len - .04]) rod(p, 'deta', .06, r*1.45, 0, y); cone(p, 'deta', r*1.4, .1, 0, -.04, 0, Math.PI); };
const axeHead = (p, y, s, pts, size = 1) => plate(p, 'prin', pts.map(([x,v]) => [x*s*size, v*size]), .03, 0, y);
const AXE = [[0,-.09],[.16,-.12],[.36,-.24],[.42,-.02],[.4,.16],[.3,.26],[.15,.1],[0,.08]];
const HEADS = {
  simples:(p,y) => { axeHead(p,y,1,AXE); cone(p,'deta', .05,.14, -.09, y, 0, Math.PI/2); },
  duplo:(p,y) => { axeHead(p,y,1,AXE); axeHead(p,y,-1,AXE); cone(p,'deta', .04,.18, 0, y + .17); },
  barbudo:(p,y) => axeHead(p,y,1, [[0,-.06],[.12,-.08],[.2,-.46],[.36,-.4],[.34,.12],[.14,.14],[0,.08]]),
  crescente:(p,y) => { axeHead(p,y,1, [[0,-.05],[.16,-.09],[.22,-.32],[.36,-.3],[.45,0],[.36,.3],[.22,.32],[.16,.09],[0,.05]]); gem(p,.055, .12, y, .04); },
  picareta:(p,y) => { plate(p,'prin', [[-.4,-.12],[-.12,.06],[.12,.06],[.4,-.12],[.14,-.03],[-.14,-.03]], .05, 0, y); cone(p,'deta', .045,.16, 0, y + .14); },
  alabarda:(p,y) => { axeHead(p,y - .06,1,AXE,.8); cone(p,'prin', .065,.42, 0, y + .26); cone(p,'prin', .045,.2, -.14, y - .06, 0, Math.PI/2); },
  bloco:(p,y) => { put(p,'prin', new THREE.BoxGeometry(.46,.24,.24), 0, y); for (const x of [-.24,.24]) put(p,'deta', new THREE.BoxGeometry(.05,.28,.28), x, y); gem(p,.05, 0, y, .14); },
  maca:(p,y) => { ball(p,'prin', .17, 0, y); ring(p,'deta', .17,.025, 0, y, 0, T, 0, Math.PI/2); cone(p,'deta', .045,.12, 0, y + .2); },
  espinhos:(p,y) => { ball(p,'prin', .15, 0, y); for (const d of [[1,0,0],[-1,0,0],[0,1,0],[0,0,1],[0,0,-1],[.7,.7,0],[-.7,.7,0],[.7,-.7,0],[-.7,-.7,0]]){ const g = new THREE.ConeGeometry(.04,.14,6); g.translate(0,.18,0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(...d).normalize())); put(p,'deta', g, 0, y); } },
  estrela:(p,y) => { const pts = []; for (let i = 0; i < 16; i++){ const a = i/16*T, r = i%2 ? .12 : .29; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } plate(p,'prin', pts, .1, 0, y); gem(p,.075, 0, y, .09); },
  marreta:(p,y) => { put(p,'prin', new THREE.CylinderGeometry(.14,.14,.52,12), 0, y, 0, 0,0, Math.PI/2); for (const x of [-.2,.2]) put(p,'deta', new THREE.CylinderGeometry(.16,.16,.06,12), x, y, 0, 0,0, Math.PI/2); },
};
const axe = (kind, len) => (p, s) => { const L = len*s; shaft(p, L, .036); HEADS[kind](p, L - .12); };
const POINTS = {
  folha:(p,y) => { plate(p,'prin', mirror([[0,0],[.045,.03],[.11,.17],[0,.46]]), .022, 0, y); fuller(p,y,.34,.008); },
  tridente:(p,y) => { rod(p,'deta', .34,.028, 0, y + .04, 0, Math.PI/2); for (const x of [-.15,0,.15]){ rod(p,'prin', .24,.022, x, y + .16); cone(p,'prin', .05,.17, x, y + (x ? .36 : .42)); if (!x) rod(p,'prin', .12,.022, 0, y + .3); } },
  alada:(p,y) => { cone(p,'prin', .075,.46, 0, y + .22); for (const s of [-1,1]) plate(p,'deta', [[0,0],[s*.1,.02],[s*.22,.16],[s*.09,.1],[0,.1]], .02, 0, y - .02); },
  longa:(p,y) => plate(p,'prin', mirror([[0,0],[.075,.06],[.06,.3],[0,.68]]), .03, 0, y),
  alabarda:(p,y) => { HEADS.alabarda(p, y); },
  arpao:(p,y) => { cone(p,'prin', .09,.3, 0, y + .26); rod(p,'prin', .2,.025, 0, y + .06); for (const s of [-1,1]) plate(p,'prin', [[0,.2],[s*.13,.02],[s*.06,.09],[0,.1]], .018, 0, y); },
  cristal:(p,y) => { gem(p,.1, 0, y + .26, 0, 2.6); for (const s of [-1,1]) gem(p,.045, s*.09, y + .06, 0, 2); },
};
const spear = (kind, len) => (p, s) => { const L = len*s; shaft(p, L, .028); POINTS[kind](p, L); };
const SCYTHE = [[0,.02],[.3,.08],[.56,.02],[.74,-.2],[.78,-.42],[.62,-.18],[.42,-.08],[0,-.1]];
const scythe = kind => (p, s) => { const L = 1.3*s; shaft(p, L, .03); const y = L - .02;
  if (kind === 'classica') plate(p,'prin', SCYTHE, .02, 0, y);
  else if (kind === 'dupla'){ plate(p,'prin', SCYTHE, .02, 0, y); plate(p,'prin', SCYTHE.map(([x,v]) => [-x*.7, v*.7]), .02, 0, y); gem(p,.07, 0, y + .08, 0, 1.5); }
  else if (kind === 'serra') plate(p,'prin', [[0,.02],[.3,.09],[.56,.03],[.74,-.2],[.78,-.45],[.66,-.3],[.68,-.2],[.56,-.2],[.56,-.1],[.44,-.14],[.42,-.06],[.28,-.12],[.26,-.05],[0,-.1]], .02, 0, y);
  else { plate(p,'prin', [[0,.04],[.28,.16],[.5,.06],[.52,-.14],[.36,-.26],[.4,-.06],[.26,.02],[0,-.08]], .025, 0, y); cone(p,'deta', .05,.24, -.14, y, 0, Math.PI/2); }
};
const STAFF = {
  orbe:(p,y) => { ring(p,'deta', .14,.026, 0, y + .14, 0, T*.75, T*.875); ball(p,'brilho', .11, 0, y + .15); },
  cristal:(p,y) => { gem(p,.1, 0, y + .2, 0, 2.2); for (const s of [-1,1]){ gem(p,.055, s*.11, y + .07, 0, 2); cone(p,'deta', .03,.17, s*.09, y + .02, 0, -s*.6); } },
  lua:(p,y) => { ring(p,'prin', .17,.042, 0, y + .19, 0, T*.7, T*.15 + Math.PI); gem(p,.07, 0, y + .2, 0, 1.3); },
  anel:(p,y) => { ring(p,'prin', .18,.03, 0, y + .2); ring(p,'deta', .11,.018, 0, y + .2); ball(p,'brilho', .055, 0, y + .2); for (let i = 0; i < 4; i++){ const a = i*T/4 + .78; cone(p,'deta', .03,.11, Math.cos(a)*.22, y + .2 + Math.sin(a)*.22, 0, a - Math.PI/2); } },
  tridente:(p,y) => { ring(p,'prin', .14,.028, 0, y + .17, 0, Math.PI, Math.PI); for (const x of [-.14,0,.14]) cone(p,'prin', .045,.3, x, y + (x ? .3 : .26)); gem(p,.06, 0, y + .05, .03); },
  garra:(p,y) => { ball(p,'brilho', .1, 0, y + .17); for (let i = 0; i < 4; i++){ const a = i*T/4; const g = new THREE.TorusGeometry(.14,.022,6,16,2.2); g.rotateZ(-Math.PI/2 - .2); g.rotateY(a); put(p,'deta', g, 0, y + .15); } },
  caveira:(p,y) => { ball(p,'prin', .13, 0, y + .15); put(p,'prin', new THREE.BoxGeometry(.13,.1,.12), 0, y + .04, .02); for (const s of [-1,1]){ ball(p,'brilho', .033, s*.05, y + .15, .12); cone(p,'deta', .035,.2, s*.14, y + .27, 0, -s*.6); } },
  galho:(p,y) => { for (const [x,h,a] of [[-.1,.3,.55],[.11,.36,-.5],[.01,.42,-.05]]) rod(p,'cabo', h,.028, x*.8, y + h*.42, 0, a, .012); gem(p,.07, 0, y + .2, .04, 1.6); for (const [x,v] of [[-.2,.26],[.21,.3],[.05,.44]]) gem(p,.045, x, y + v, 0, 1.3); },
  estrela:(p,y) => { const pts = []; for (let i = 0; i < 10; i++){ const a = i/10*T + Math.PI/2, r = i%2 ? .085 : .2; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } plate(p,'prin', pts, .05, 0, y + .19); gem(p,.06, 0, y + .19, .06); },
  raio:(p,y) => plate(p,'prin', [[-.02,0],[.05,0],[.02,.16],[.13,.15],[-.03,.46],[.01,.25],[-.11,.26]], .035, 0, y),
  coracao:(p,y) => { const pts = []; for (let i = 0; i < 24; i++){ const a = i/24*T; pts.push([Math.pow(Math.sin(a),3)*.15, (13*Math.cos(a) - 5*Math.cos(2*a) - 2*Math.cos(3*a) - Math.cos(4*a))*.0095]); } plate(p,'brilho', pts, .05, 0, y + .17); ring(p,'deta', .03,.012, 0, y + .01); },
  espiral:(p,y) => { for (let i = 0; i < 9; i++) ball(p,'prin', .04 - i*.002, Math.sin(i*1.3)*(.09 - i*.007), y + i*.042, Math.cos(i*1.3)*(.09 - i*.007)); gem(p,.06, 0, y + .42); },
};
const staff = (kind, len, r) => (p, s) => { const L = len*s; shaft(p, L, r); STAFF[kind](p, L); };

/* ---------- escudos ---------- */
const poly = (n, r, k = 1, turn = 0) => Array.from({ length:n }, (_, i) => { const a = i/n*T + turn; return [Math.cos(a)*r, Math.sin(a)*r*k]; });
function face(p, pts, boss = .1){
  plate(p, 'deta', pts.map(([x,y]) => [x*1.1, y*1.1]), .04);
  plate(p, 'prin', pts.map(([x,y]) => [x*.92, y*.92]), .04, 0, 0, .03);
  if (boss){ const g = new THREE.SphereGeometry(boss, 14, 8, 0, T, 0, Math.PI/2); g.rotateX(Math.PI/2); put(p, 'deta', g, 0, 0, .06); gem(p, boss*.55, 0, 0, .06 + boss); }
}
const SHIELDS = {
  redondo:p => { face(p, poly(28, .36)); for (let i = 0; i < 8; i++){ const a = i*T/8; ball(p,'deta', .024, Math.cos(a)*.28, Math.sin(a)*.28, .08); } },
  torre:p => { face(p, [[-.26,-.45],[.26,-.45],[.29,.36],[.14,.45],[-.14,.45],[-.29,.36]], .09); for (const y of [-.28,.28]) put(p,'deta', new THREE.BoxGeometry(.5,.05,.03), 0, y, .08); },
  gota:p => face(p, [[0,-.5],[.2,-.22],[.32,.12],[.3,.36],[0,.42],[-.3,.36],[-.32,.12],[-.2,-.22]], .09),
  brasao:p => { face(p, [[0,-.42],[.3,-.14],[.32,.32],[.16,.26],[0,.34],[-.16,.26],[-.32,.32],[-.3,-.14]], 0); plate(p,'brilho', [[0,-.2],[.07,0],[.2,.06],[.08,.1],[0,.22],[-.08,.1],[-.2,.06],[-.07,0]], .02, 0, 0, .09); },
  espinhos:p => { face(p, poly(24, .32), .08); for (let i = 0; i < 8; i++){ const a = i*T/8; cone(p,'prin', .06,.18, Math.cos(a)*.42, Math.sin(a)*.42, 0, a - Math.PI/2); } },
  hexagono:p => { face(p, poly(6, .38, 1, Math.PI/2)); ring(p,'brilho', .19,.016, 0,0,.085); },
  lua:p => { face(p, [[0,-.42],[.28,-.28],[.4,.04],[.32,.36],[.16,.12],[0,.06],[-.16,.12],[-.32,.36],[-.4,.04],[-.28,-.28]], .07); },
  asas:p => { face(p, [[0,-.44],[.14,-.2],[.44,-.06],[.3,.02],[.48,.2],[.28,.2],[.4,.42],[.1,.32],[0,.4],[-.1,.32],[-.4,.42],[-.28,.2],[-.48,.2],[-.3,.02],[-.44,-.06],[-.14,-.2]], .09); },
};
const BUCKLERS = {
  disco:p => { face(p, poly(24, .25), .08); ring(p,'deta', .15,.015, 0,0,.08); },
  octogono:p => face(p, poly(8, .28, 1, T/16), .09),
  flor:p => { face(p, Array.from({ length:36 }, (_, i) => { const a = i/36*T, r = .26 + Math.cos(a*6)*.05; return [Math.cos(a)*r, Math.sin(a)*r]; }), .085); },
  sol:p => { face(p, Array.from({ length:28 }, (_, i) => { const a = i/28*T, r = i%2 ? .22 : .36; return [Math.cos(a)*r, Math.sin(a)*r]; }), .1); },
};

/* ---------- armaduras e joias ---------- */
const dome = (p, role, r, y, k = 1) => { const g = new THREE.SphereGeometry(r, 18, 10, 0, T, 0, Math.PI*.55); g.scale(1,k,1); put(p, role, g, 0, y); };
const helm = (p, k = 1) => { dome(p,'prin', .29, 0, k); ring(p,'deta', .29,.035, 0, -.02, 0, T, 0, Math.PI/2); };
const HELMS = {
  casco:p => { helm(p); put(p,'deta', new THREE.BoxGeometry(.06,.2,.05), 0,-.08,.28); gem(p,.045, 0,.08,.29); },
  chifres:p => { helm(p); for (const s of [-1,1]){ cone(p,'deta', .085,.24, s*.34,.08, 0, -s*1.1); cone(p,'deta', .055,.2, s*.46,.22, 0, -s*.25); } },
  alado:p => { helm(p); for (const s of [-1,1]) plate(p,'deta', [[0,0],[s*.12,.08],[s*.28,.36],[s*.16,.24],[s*.17,.36],[s*.06,.18],[0,.12]], .025, s*.27, 0); },
  crista:p => { helm(p); plate(p,'brilho', [[-.2,.2],[-.24,.4],[-.05,.48],[.18,.4],[.24,.18],[.06,.28]], .03, 0, 0); },
  fechado:p => { put(p,'prin', new THREE.CylinderGeometry(.28,.3,.4,18), 0,-.02); dome(p,'prin', .28,.18); put(p,'cabo', new THREE.BoxGeometry(.34,.055,.05), 0,.05,.28); put(p,'deta', new THREE.BoxGeometry(.05,.34,.05), 0,-.08,.29); },
  pontudo:p => { helm(p, .9); cone(p,'prin', .14,.34, 0,.34); ball(p,'brilho', .045, 0,.53); },
};
const CROWNS = {
  pontas:p => { put(p,'prin', new THREE.CylinderGeometry(.25,.26,.11,24,1,true), 0,.06); ring(p,'deta', .26,.022, 0,.01, 0, T,0, Math.PI/2); for (let i = 0; i < 7; i++){ const a = i*T/7; cone(p,'prin', .055,.17, Math.sin(a)*.25, .19, Math.cos(a)*.25); gem(p,.032, Math.sin(a)*.27, .06, Math.cos(a)*.27); } },
  tiara:p => { ring(p,'prin', .26,.024, 0,.08, 0, T,0, Math.PI/2); gem(p,.085, 0,.17,.27, 1.5); for (const s of [-1,1]){ gem(p,.045, s*.12,.12,.245, 1.4); } },
  louros:p => { for (let i = 0; i < 18; i++){ const a = .5 + i/17*(T - 1); const g = new THREE.OctahedronGeometry(.075,0); g.scale(.55,1.2,.25); g.rotateZ((i%2 ? 1 : -1)*.7); g.rotateY(a); put(p,'prin', g, Math.sin(a)*.27, .09, Math.cos(a)*.27); } gem(p,.05, 0,.1,.28); },
  imperial:p => { put(p,'deta', new THREE.CylinderGeometry(.27,.27,.09,24,1,true), 0,.05); for (let i = 0; i < 3; i++){ const g = new THREE.TorusGeometry(.25,.025,6,20,Math.PI); g.rotateY(i*Math.PI/3); put(p,'prin', g, 0,.09); } ball(p,'brilho', .06, 0,.37); },
};
const torso = (p, role = 'prin') => { plate(p, role, [[-.27,0],[.27,0],[.33,.34],[.4,.55],[.18,.63],[.09,.52],[-.09,.52],[-.18,.63],[-.4,.55],[-.33,.34]], .2); };
const pads = (p, r, spikes) => { for (const s of [-1,1]){ const g = new THREE.SphereGeometry(r, 14, 8, 0, T, 0, Math.PI/2); put(p,'deta', g, s*.38,.51,0, 0,0,-s*.35); if (spikes) cone(p,'prin', .045,.17, s*.43,.66,0, -s*.45); } };
const CHESTS = {
  placa:p => { torso(p); pads(p,.15); gem(p,.075, 0,.34,.14); put(p,'cabo', new THREE.BoxGeometry(.56,.07,.25), 0,.06); },
  costelas:p => { torso(p,'cabo'); for (let i = 0; i < 4; i++) put(p,'prin', new THREE.BoxGeometry(.5 + i*.04,.075,.26), 0,.09 + i*.11); pads(p,.12); },
  guerra:p => { torso(p); pads(p,.19, true); plate(p,'deta', [[0,.14],[.12,.34],[0,.48],[-.12,.34]], .02, 0,0,.14); },
  colete:p => { torso(p,'cabo'); for (const s of [-1,1]) plate(p,'prin', [[s*.03,.02],[s*.28,.02],[s*.36,.5],[s*.17,.6],[s*.08,.46]], .05, 0,0,.11); for (let i = 0; i < 4; i++) ball(p,'deta', .025, 0,.1 + i*.11,.13); },
  cruz:p => { torso(p); put(p,'deta', new THREE.BoxGeometry(.09,.44,.04), 0,.27,.135); put(p,'deta', new THREE.BoxGeometry(.38,.09,.04), 0,.36,.135); gem(p,.055, 0,.36,.16); },
  escamas:p => { torso(p,'cabo'); for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r%2); i++){ const g = new THREE.CircleGeometry(.075, 10, Math.PI, Math.PI); put(p,'prin', g, (i - (4 - (r%2))/2)*.12, .45 - r*.11, .14 + r*.002); } pads(p,.14); },
};
const boot = (p, h) => { put(p,'prin', new THREE.CylinderGeometry(.115,.13,h,14), 0,.12 + h/2); const toe = new THREE.SphereGeometry(.14, 16, 10); toe.scale(.95,.75,1.6); put(p,'prin', toe, 0,.1,.07); put(p,'cabo', new THREE.BoxGeometry(.28,.05,.45), 0,.025,.06); ring(p,'deta', .12,.026, 0,.12 + h, 0, T,0, Math.PI/2); };
const BOOTS = {
  curta:p => { boot(p,.16); gem(p,.04, 0,.21,.13); },
  alta:p => { boot(p,.42); for (const y of [.26,.4]) ring(p,'deta', .122,.016, 0,y,0, T,0, Math.PI/2); },
  bico:p => { boot(p,.26); cone(p,'deta', .06,.22, 0,.14,.34, 0, Math.PI/2 - .5); },
  alada:p => { boot(p,.26); for (const s of [-1,1]) plate(p,'deta', [[0,0],[-.08,.1],[-.26,.22],[-.13,.1],[-.2,.08],[-.05,.0]], .012, -.02, .22, s*.125); },
  blindada:p => { boot(p,.34); put(p,'deta', new THREE.BoxGeometry(.16,.3,.05), 0,.3,.12); for (const s of [-1,1]) cone(p,'deta', .035,.12, s*.14,.34,0, -s*1.1); },
};
const band = (p, r = .2, t = .045) => ring(p,'prin', r, t, 0, 0);
const RINGS = {
  liso:p => { band(p,.21,.06); ring(p,'deta', .21,.015, 0,0,.055); },
  gema:p => { band(p); put(p,'deta', new THREE.CylinderGeometry(.09,.06,.08,10), 0,.23); gem(p,.11, 0,.33); },
  duplo:p => { band(p,.22,.03); ring(p,'deta', .17,.03, 0,0); gem(p,.065, 0,.24); gem(p,.05, 0,-.24); },
  espinhos:p => { band(p,.2,.05); for (let i = 0; i < 7; i++){ const a = i/7*T; cone(p,'deta', .035,.11, Math.cos(a)*.27, Math.sin(a)*.27, 0, a - Math.PI/2); } },
  serpente:p => { ring(p,'prin', .2,.05, 0,0,0, T*.86, T*.3); ball(p,'prin', .085, -.07,.2); for (const s of [-1,1]) ball(p,'brilho', .024, -.09 + s*.025,.23,.065); },
};
const cord = p => { ring(p,'cabo', .22,.014, 0,.22, 0, Math.PI*1.3, Math.PI*.85); ring(p,'deta', .045,.015, 0,.02); };
const AMULETS = {
  gota:p => { cord(p); plate(p,'deta', [[0,-.25],[.13,-.11],[.08,0],[-.08,0],[-.13,-.11]], .03); gem(p,.075, 0,-.12,.05, 1.4); },
  cruz:p => { cord(p); put(p,'prin', new THREE.BoxGeometry(.07,.3,.05), 0,-.14); put(p,'prin', new THREE.BoxGeometry(.21,.07,.05), 0,-.09); gem(p,.04, 0,-.09,.05); },
  presa:p => { cord(p); cone(p,'prin', .07,.28, 0,-.14, 0, Math.PI); ring(p,'deta', .06,.022, 0,-.01, 0, T,0, Math.PI/2); },
  estrela:p => { cord(p); const pts = []; for (let i = 0; i < 10; i++){ const a = i/10*T + Math.PI/2, r = i%2 ? .065 : .16; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } plate(p,'prin', pts, .03, 0,-.13); gem(p,.045, 0,-.13,.05); },
  olho:p => { cord(p); plate(p,'prin', [[-.18,-.12],[-.08,-.03],[.08,-.03],[.18,-.12],[.08,-.21],[-.08,-.21]], .03); ball(p,'brilho', .055, 0,-.12,.04); },
  lua:p => { cord(p); ring(p,'prin', .11,.038, 0,-.13, 0, T*.68, T*.16 + Math.PI); gem(p,.04, 0,-.14,.02); },
};

/* ---------- catálogo ---------- */
// cada formato: id, nome (já no gênero da peça), desenho e o que ele muda nos atributos
const V = (nome, draw, mods) => ({ nome, draw, mods:mods || {} });
const table = (map, list) => list.map(([k, nome, mods]) => V(nome, map[k], mods));
export const SHAPES = {
  espada:[ V('Reta', sword('reta', .92, .25, 'barra', 'bola')), V('Larga', sword('larga', .86, .26, 'asas', 'gema'), { atk:1.15, speed:.92 }), V('Florete', sword('florete', .95, .24, 'aro', 'ponta'), { atk:.85, speed:1.18, crit:8 }),
    V('Cimitarra', sword('cimitarra', .9, .24, 'presas', 'aro'), { crit:5 }), V('Serrilhada', sword('serrilhada', .9, .25, 'barra', 'ponta'), { atk:1.08, crit:3 }), V('Flamejante', sword('flamejante', .96, .27, 'curva', 'gema'), { cdmg:20 }),
    V('Folha', sword('folha', .84, .24, 'curva', 'bola'), { speed:1.08 }), V('Gancho', sword('gancho', .9, .25, 'disco', 'aro'), { crit:6 }), V('Bífida', sword('bifida', .92, .26, 'presas', 'gema'), { cdmg:30 }), V('Cristalina', sword('cristal', .88, .25, 'asas', 'gema'), { crit:4, cdmg:15 }) ],
  espadao:[ V('Real', sword('reta', 1.3, .4, 'asas', 'gema', .24)), V('Dentado', sword('dentes', 1.25, .4, 'barra', 'ponta', .26), { atk:1.08, crit:4 }), V('Ondulado', sword('flamejante', 1.3, .4, 'curva', 'bola', .24), { cdmg:25 }),
    V('Cutelo', sword('cutelo', 1.1, .38, 'disco', 'aro', .2), { atk:1.18, speed:.9 }), V('Rúnico', sword('runica', 1.3, .42, 'barra', 'gema', .25), { crit:5, cdmg:10 }), V('Draconiano', sword('dragao', 1.28, .4, 'presas', 'gema', .24), { atk:1.06, cdmg:20 }) ],
  adaga:[ V('Punhal', sword('reta', .46, .2, 'barra', 'bola', .1)), V('Curva', sword('kukri', .5, .2, 'disco', 'ponta', .08), { atk:1.08 }), V('Serrilhada', sword('serrilhada', .48, .2, 'presas', 'aro', .09), { crit:6 }),
    V('Ondulada', sword('flamejante', .52, .2, 'curva', 'gema', .1), { cdmg:20 }), V('Tridente', sword('tridente', .5, .2, 'barra', 'bola', .09), { speed:.95, crit:9 }), V('Estilete', sword('estilete', .56, .2, 'disco', 'ponta', .08), { atk:.85, speed:1.15, crit:12 }) ],
  sabre:[ V('Clássico', sword('cimitarra', .86, .24, 'aro', 'bola')), V('Katana', sword('katana', .92, .34, 'disco', 'aro'), { crit:8, speed:1.05 }), V('Alfanje', sword('alfanje', .86, .25, 'curva', 'gema'), { atk:1.14, speed:.94 }),
    V('Pirata', sword('kukri', .78, .24, 'aro', 'gema'), { speed:1.12 }), V('Serpente', sword('flamejante', .9, .24, 'presas', 'ponta'), { cdmg:25 }) ],
  machado:[ V('Simples', axe('simples', 1)), V('Duplo', axe('duplo', 1.02), { atk:1.15, speed:.88 }), V('Barbudo', axe('barbudo', 1.05), { atk:1.08 }), V('Crescente', axe('crescente', 1), { crit:7 }), V('Picareta', axe('picareta', 1), { crit:5, cdmg:20 }), V('Alabarda', axe('alabarda', 1.15), { speed:.95, range:.3 }) ],
  martelo:[ V('de Bloco', axe('bloco', 1)), V('Maça', axe('maca', .92), { speed:1.1, atk:.95 }), V('de Espinhos', axe('espinhos', .92), { crit:6 }), V('Estrela', axe('estrela', 1), { cdmg:25 }), V('Marreta', axe('marreta', 1.12), { atk:1.2, speed:.85 }) ],
  lanca:table({ folha:spear('folha', 1.45), tridente:spear('tridente', 1.35), alada:spear('alada', 1.42), longa:spear('longa', 1.3), alabarda:spear('alabarda', 1.45), arpao:spear('arpao', 1.4), cristal:spear('cristal', 1.38) },
    [['folha','Folha'],['tridente','Tridente',{ atk:1.12, speed:.92 }],['alada','Alada',{ speed:1.08 }],['longa','Perfurante',{ crit:8 }],['alabarda','Alabarda',{ atk:1.08 }],['arpao','Arpão',{ cdmg:25 }],['cristal','Cristalina',{ crit:4, cdmg:15 }]]),
  foice:[ V('Ceifadora', scythe('classica')), V('Dupla', scythe('dupla'), { atk:1.15, speed:.9 }), V('Serrilhada', scythe('serra'), { crit:7 }), V('Gancho', scythe('gancho'), { cdmg:25 }) ],
  cajado:table(Object.fromEntries(['orbe','cristal','lua','anel','tridente','garra','caveira','galho','estrela'].map(k => [k, staff(k, 1.25, .032)])),
    [['orbe','do Orbe'],['cristal','de Cristal',{ crit:5 }],['lua','Lunar',{ speed:1.1 }],['anel','do Portal',{ cdmg:20 }],['tridente','Tridente',{ atk:1.12, speed:.92 }],['garra','da Garra',{ atk:1.06 }],['caveira','Sombrio',{ cdmg:35, speed:.93 }],['galho','Druida',{ speed:1.06, crit:3 }],['estrela','Estelar',{ crit:8 }]]),
  varinha:table(Object.fromEntries(['estrela','cristal','espiral','lua','coracao','raio'].map(k => [k, staff(k, .48, .024)])),
    [['estrela','Estrelada'],['cristal','de Cristal',{ crit:6 }],['espiral','Espiral',{ atk:1.08 }],['lua','Lunar',{ speed:1.1 }],['coracao','do Coração',{ atk:.95, speed:1.15 }],['raio','do Raio',{ cdmg:30 }]]),
  escudo:table(SHIELDS, [['redondo','Redondo'],['torre','Torre',{ def:1.35, spd:-4 }],['gota','Gota',{ def:1.12 }],['brasao','de Brasão',{ hp:18 }],['espinhos','de Espinhos',{ atk:3 }],['hexagono','Hexagonal',{ crit:4 }],['lua','Meia-Lua',{ spd:4 }],['asas','Alado',{ def:.95, spd:7 }]]),
  broquel:table(BUCKLERS, [['disco','Disco',{ spd:4 }],['octogono','Octogonal',{ def:1.15 }],['flor','Flor',{ hp:16 }],['sol','Solar',{ crit:5 }]]),
  elmo:table(HELMS, [['casco','de Guerra'],['chifres','com Chifres',{ atk:3 }],['alado','Alado',{ spd:4 }],['crista','com Crista',{ cdmg:15 }],['fechado','Fechado',{ def:1.3, crit:-1 }],['pontudo','Pontudo',{ crit:4 }]]),
  coroa:table(CROWNS, [['pontas','de Pontas'],['tiara','Tiara',{ crit:5 }],['louros','de Louros',{ spd:5 }],['imperial','Imperial',{ hp:24 }]]),
  peitoral:table(CHESTS, [['placa','de Placas'],['costelas','Listrado',{ def:1.1 }],['guerra','de Guerra',{ def:1.2, atk:2, spd:-3 }],['colete','Colete',{ def:.8, spd:6 }],['cruz','do Cavaleiro',{ hp:25 }],['escamas','de Escamas',{ def:1.08, hp:12 }]]),
  bota:table(BOOTS, [['curta','Curta'],['alta','de Cano Alto',{ def:1.3 }],['bico','de Bico',{ crit:4 }],['alada','Alada',{ spd:8, def:.7 }],['blindada','Blindada',{ def:1.7, spd:-3 }]]),
  anel:table(RINGS, [['liso','Liso',{ hp:12 }],['gema','com Gema',{ crit:5 }],['duplo','Duplo',{ spd:5 }],['espinhos','de Espinhos',{ atk:4 }],['serpente','da Serpente',{ cdmg:20 }]]),
  amuleto:table(AMULETS, [['gota','Gota',{ hp:30 }],['cruz','Sagrado',{ def:1.5 }],['presa','da Presa',{ atk:4 }],['estrela','da Estrela',{ crit:6 }],['olho','do Olho',{ cdmg:25 }],['lua','da Lua',{ spd:6 }]]),
};
// arcos: a haste curva, a corda e o punho (o Y é o comprimento da peça)
const bowDraw = (size, extra) => (p, s) => {
  const h = size*s;
  put(p, 'prin', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,-h,0), new THREE.Vector3(0,0,h*.85), new THREE.Vector3(0,h,0)), 24, .036, 8));
  rod(p, 'cabo', h*1.98, .007, 0, 0); rod(p, 'deta', .26, .05, 0, 0, h*.42);
  for (const k of [-1,1]){ ball(p, 'deta', .05, 0, h*k); if (extra) cone(p, 'deta', .05, .22, 0, h*k*1.12, 0, 0, k < 0 ? Math.PI : 0); }
  if (extra) gem(p, .07, 0, 0, h*.42 + .07, 1.4);
};
SHAPES.arco = [{ id:'curto', nome:'de Caça', draw:bowDraw(.6) }, { id:'longo', nome:'Longo', mods:{ atk:1.12, speed:.92 }, draw:bowDraw(.8) }, { id:'runico', nome:'Rúnico', mods:{ crit:6 }, draw:bowDraw(.7, true) }];
const cache = new Map();
// as peças 3D de um formato (s = tamanho: armas curtas, normais ou longas)
export function forge(base, i, s = 1){
  const key = base + i + '.' + s; if (cache.has(key)) return cache.get(key);
  const p = []; SHAPES[base][i].draw(p, s);
  for (const part of p) part.geo = toCreasedNormals(part.geo, .7);
  cache.set(key, p); return p;
}
