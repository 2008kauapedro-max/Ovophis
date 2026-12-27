// As Relíquias em 3D: cada uma é uma peça com volume, no formato e nas cores do desenho dela.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { forge, put, plate, rod, ball, cone, gem, ring } from './forge.js';

const T = Math.PI*2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- materiais ---------- */
// cor, metal, aspereza, textura
const KINDS = {
  aco:[0xcfd6de,.95,.28,'metal'], ferro:[0x7d838c,.9,.45,'metal'], escuro:[0x45434a,.85,.5,'metal'], ouro:[0xf0b84a,1,.28,'metal'], bronze:[0xb5783c,.95,.38,'metal'],
  azulaco:[0x7fc8f0,.85,.2,'metal'], osso:[0xeadfc2,0,.62,'pedra'], couro:[0x7a4a2a,0,.75,'couro'], couroesc:[0x45291a,0,.8,'couro'], madeira:[0x8a5a32,0,.65,'madeira'],
  azul:[0x2b3f8f,.05,.8,'couro'], roxo:[0x55307c,.05,.85,'couro'], vermelho:[0x9c2226,.05,.75,'couro'], verde:[0x4f7a34,.25,.55,'couro'], verdeesc:[0x2f5426,.2,.6,'couro'],
  pena:[0xd8c6a4,0,.8,'couro'], penaesc:[0x8c7054,0,.8,'couro'], pele:[0xb7a288,0,.95,'pedra'], peleesc:[0x6d5842,0,.95,'pedra'], preto:[0x17141a,.2,.6,'couro'],
};
const GEMS = { rubi:0xe0263a, safira:0x2f7dff, esmeralda:0x22d36a, ametista:0xa64bff, ambar:0xffa422 };
let TEX = {};
export async function loadReliq(){
  const tl = new THREE.TextureLoader();
  await Promise.all(['metal','madeira','couro','pedra'].map(async n => { const [map, normal] = await Promise.all([tl.loadAsync(`assets/p/${n}.jpg`), tl.loadAsync(`assets/p/${n}_n.jpg`)]);
    for (const t of [map, normal]) t.wrapS = t.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; TEX[n] = { map, normal }; }));
}
const mats = {};
function mat(name){
  if (mats[name]) return mats[name];
  if (GEMS[name]) return mats[name] = new THREE.MeshStandardMaterial({ color:GEMS[name], metalness:.6, roughness:.08, emissive:GEMS[name], emissiveIntensity:.3, flatShading:true });
  const [color, metalness, roughness, tex] = KINDS[name];
  return mats[name] = new THREE.MeshStandardMaterial({ color, metalness, roughness, map:TEX[tex].map, normalMap:TEX[tex].normal, side:THREE.DoubleSide });
}

/* ---------- formas ---------- */
// tubo que afina: chifres, garras, presas
function horn(p, role, pts, r, tip = .08){
  const curve = new THREE.CatmullRomCurve3(pts.map(q => V3(...q))), seg = 16, rad = 8, g = new THREE.TubeGeometry(curve, seg, r, rad);
  const pos = g.attributes.position, c = V3(), v = V3();
  for (let i = 0; i <= seg; i++){ curve.getPointAt(i/seg, c); const k = 1 - (1 - tip)*i/seg;
    for (let j = 0; j <= rad; j++){ const n = i*(rad + 1) + j; v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(k).add(c); pos.setXYZ(n, v.x, v.y, v.z); } }
  g.computeVertexNormals(); put(p, role, g);
}
// casca girada em volta do corpo: perfil [raio, altura], achatada na frente e atrás
const body = (p, role, profile, flat = .82, seg = 28) => { const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.scale(1, 1, flat); put(p, role, g); };
const band = (p, role, r, y, tube = .016, flat = .82) => { const g = new THREE.TorusGeometry(r, tube, 8, 36); g.rotateX(Math.PI/2); g.scale(1, 1, flat); put(p, role, g, 0, y); };
// uma folha/escama/pena deitada sobre o tronco, no ângulo a
function leaf(p, role, a, rx, rz, y, w, h, tilt = .18){
  const s = new THREE.Shape(); s.moveTo(-w/2, 0); s.quadraticCurveTo(-w*.55, -h*.6, 0, -h); s.quadraticCurveTo(w*.55, -h*.6, w/2, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth:.012, bevelThickness:.006, bevelSize:.005, bevelSegments:1 });
  g.rotateX(-tilt); g.rotateY(Math.atan2(Math.sin(a)/rx, Math.cos(a)/rz)); put(p, role, g, Math.sin(a)*rx, y, Math.cos(a)*rz);
}
const scales = (p, roles, rows, y0, step, w, h, rx = .25, rz = .208) => { for (let r = rows - 1; r >= 0; r--){ const n = 16; for (let i = 0; i < n; i++) leaf(p, roles[(r + i) % roles.length], (i + (r % 2)*.5)/n*T, rx + r*.001, rz + r*.001, y0 - r*step, w, h); } };
const shoulder = (p, role, s, r = .14, y = 1.1) => { const g = new THREE.SphereGeometry(r, 16, 10, 0, T, 0, Math.PI*.5); g.scale(1, .85, 1.05); put(p, role, g, s*.27, y, 0, 0, 0, -s*.45); };
const TORSO = [[.245,.56],[.215,.68],[.262,.92],[.268,1.07],[.2,1.18],[.13,1.22]];

/* ---------- elmos (centro da cabeça em y 1.43) ---------- */
const HY = 1.43;
const cap = (p, role, r, y, part = .5) => { const g = new THREE.SphereGeometry(r, 24, 14, 0, T, 0, Math.PI*part); put(p, role, g, 0, y); };
const HEADS = {
  viking:p => { cap(p,'ferro', .285, HY + .03); ring(p,'bronze', .284,.028, 0, HY + .04, 0, T, 0, Math.PI/2); ring(p,'bronze', .288,.018, 0, HY + .03, 0, Math.PI, 0, 0);
    put(p,'bronze', new THREE.BoxGeometry(.05,.19,.03), 0, HY - .02, .283);
    for (const s of [-1,1]){ horn(p,'osso', [[s*.24,HY+.1,0],[s*.42,HY+.14,0],[s*.52,HY+.29,0],[s*.48,HY+.46,.02]], .075); ring(p,'bronze', .072,.018, s*.29, HY + .11, 0, T, 0, 0); }
    for (let i = 0; i < 26; i++){ const a = i/26*T; if (Math.abs(a - Math.PI) > 2.3) continue; cone(p, i%2 ? 'pele' : 'peleesc', .05,.14, Math.sin(a)*.27, HY - .05, Math.cos(a)*.27, 0, Math.PI); } },
  cavaleiro:p => { cap(p,'aco', .285, HY + .06); put(p,'aco', new THREE.CylinderGeometry(.285,.265,.27,24,1,true), 0, HY - .07);
    put(p,'preto', new THREE.BoxGeometry(.33,.045,.03), 0, HY + .03, .272); for (let i = -2; i <= 2; i++) if (i) put(p,'preto', new THREE.BoxGeometry(.018,.09,.02), i*.05, HY - .1, .27);
    put(p,'ouro', new THREE.BoxGeometry(.035,.34,.04), 0, HY + .1, .268); ring(p,'ouro', .286,.02, 0, HY + .07, 0, T, 0, Math.PI/2); ring(p,'ouro', .268,.02, 0, HY - .2, 0, T, 0, Math.PI/2);
    for (let i = 0; i < 9; i++) horn(p,'vermelho', [[(i%3 - 1)*.035, HY + .33, -.02*i/3],[(i%3 - 1)*.06, HY + .5 - i*.012, -.12 - i*.012],[(i%3 - 1)*.08, HY + .3 - i*.035, -.36]], .045); },
  capuz:p => { const g = new THREE.SphereGeometry(.3, 28, 16, Math.PI/2 + .95, T - 1.9, 0, Math.PI*.74); put(p,'roxo', g, 0, HY + .01);
    const top = new THREE.SphereGeometry(.302, 20, 6, 0, T, 0, Math.PI*.22); put(p,'roxo', top, 0, HY + .012);
    horn(p,'roxo', [[0,HY+.27,-.08],[0,HY+.36,-.2],[0,HY+.28,-.34]], .12, .05);
    horn(p,'ouro', [[-.19,HY-.19,.17],[-.245,HY+.02,.18],[-.15,HY+.2,.19],[0,HY+.255,.17],[.15,HY+.2,.19],[.245,HY+.02,.18],[.19,HY-.19,.17]], .022, 1);
    put(p,'roxo', new THREE.CylinderGeometry(.2,.3,.14,24,1,true), 0, 1.2); ring(p,'ouro', .298,.014, 0, 1.135, 0, T, 0, Math.PI/2); gem(p,.045, 0, 1.19, .25, 1.4); },
  caveira:p => { cap(p,'couroesc', .268, HY + .03, .42); ring(p,'osso', .272,.035, 0, HY + .1, 0, T, 0, Math.PI/2);
    const skull = new THREE.SphereGeometry(.15, 18, 12); skull.scale(1.1,.95,.55); put(p,'osso', skull, 0, HY + .2, .23);
    put(p,'osso', new THREE.BoxGeometry(.15,.07,.06), 0, HY + .09, .285); for (const s of [-1,1]){ ball(p,'preto', .046, s*.065, HY + .19, .296); gem(p,.018, s*.065, HY + .19, .34);
      horn(p,'osso', [[s*.18,HY+.19,.13],[s*.33,HY+.33,.06],[s*.3,HY+.53,.05]], .058); horn(p,'osso', [[s*.25,HY+.1,-.04],[s*.42,HY+.16,-.09],[s*.47,HY+.34,-.1]], .048);
      horn(p,'osso', [[s*.08,HY+.3,.18],[s*.11,HY+.44,.15],[s*.07,HY+.52,.13]], .03); horn(p,'osso', [[s*.265,HY+.06,.08],[s*.28,HY-.08,.15],[s*.22,HY-.18,.18]], .035); }
    for (let i = -2; i <= 2; i++) cone(p,'osso', .014,.06, i*.028, HY + .045, .29, 0, Math.PI); },
};

/* ---------- peito ---------- */
const CHESTS = {
  coruja:p => { body(p,'couro', TORSO); scales(p, ['pena','penaesc','pena'], 6, 1.11, .1, .095, .16);
    for (const s of [-1,1]){ shoulder(p,'penaesc', s); for (let i = 0; i < 7; i++) horn(p, i%2 ? 'pena' : 'penaesc', [[s*.26,1.16,(i-3)*.045],[s*.4,1.13,(i-3)*.055],[s*.47,1.0,(i-3)*.065]], .034); }
    band(p,'ouro', .17, 1.19); gem(p,.062, 0, 1.06, .25, 1.3); ring(p,'ouro', .066,.014, 0, 1.06, .245); },
  escama:p => { body(p,'verdeesc', TORSO); scales(p, ['verde','verde','verdeesc'], 7, 1.12, .086, .09, .12);
    for (const s of [-1,1]){ shoulder(p,'verde', s, .15); for (let i = 0; i < 3; i++) horn(p,'osso', [[s*(.27+i*.04),1.19-i*.03,0],[s*(.33+i*.06),1.3-i*.05,-.02],[s*(.34+i*.08),1.37-i*.07,-.05]], .03); }
    band(p,'bronze', .235, .66, .022); band(p,'bronze', .17, 1.19); gem(p,.042, 0, 1.11, .235, 1.3); },
  dourada:p => { body(p,'ouro', TORSO); for (const [r,y] of [[.262,.62],[.248,.57],[.232,.52]]) body(p,'ouro', [[r + .012, y - .02],[r - .012, y + .045]]);
    band(p,'bronze', .225, .69, .022); band(p,'bronze', .165, 1.2, .022);
    for (const s of [-1,1]){ horn(p,'bronze', [[s*.02,.96,.222],[s*.11,1.04,.226],[s*.2,1.11,.15]], .016, .6); horn(p,'bronze', [[0,.72,.19],[s*.09,.82,.205],[s*.19,.9,.16]], .013, .6);
      for (let i = 0; i < 3; i++) shoulder(p,'ouro', s*(1 + i*.1), .15 - i*.022, 1.12 - i*.055); ball(p,'bronze', .025, s*.34, 1.21, .06); }
    const pts = []; for (let i = 0; i < 16; i++){ const a = i/16*T, r = i%2 ? .032 : .09; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } plate(p,'ouro', pts, .03, 0, 1.0, .232); gem(p,.035, 0, 1.0, .262); },
  patrulheiro:p => { body(p,'couro', TORSO); band(p,'couroesc', .228, .68, .032); band(p,'couroesc', .242, .78, .018);
    put(p,'bronze', new THREE.BoxGeometry(.09,.07,.03), 0, .68, .19);
    for (const s of [-1,1]){ horn(p,'couroesc', [[s*.19,1.15,.12],[0,.95,.232],[-s*.2,.74,.16]], .024, 1); for (let i = 0; i < 3; i++) ball(p,'bronze', .016, s*.1, .84 + i*.09, .218 + (i === 1 ? .01 : 0)); }
    const scarf = new THREE.TorusGeometry(.17,.055,10,28); scarf.rotateX(Math.PI/2); scarf.scale(1,1,.9); put(p,'verdeesc', scarf, 0, 1.19); plate(p,'verdeesc', [[-.09,0],[.09,0],[0,-.14]], .02, 0, 1.17, .19);
    const pts = []; for (let i = 0; i < 8; i++){ const a = i/8*T, r = i%2 ? .02 : .07; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } plate(p,'aco', pts, .02, .13, 1.06, .215); shoulder(p,'couroesc', -1, .15); },
  manto:p => { body(p,'azul', [[.36,.14],[.3,.34],[.24,.6],[.215,.7],[.262,.92],[.268,1.07],[.2,1.18],[.13,1.22]]);
    band(p,'ouro', .357, .16, .022); band(p,'ouro', .225, .69, .026); band(p,'ouro', .165, 1.2, .02);
    for (const s of [-1,1]){ horn(p,'ouro', [[s*.05,1.19,.15],[s*.04,.95,.222],[s*.045,.68,.19],[s*.08,.4,.245],[s*.11,.16,.295]], .017, 1); shoulder(p,'azul', s, .15); ring(p,'ouro', .1,.012, s*.3, 1.085, 0, T, 0, Math.PI/2);
      plate(p,'azul', [[0,0],[s*.12,.11],[s*.06,.19],[0,.09]], .025, s*.08, 1.16, .1); }
    gem(p,.05, 0, 1.02, .248, 1.4); gem(p,.038, 0, .69, .2); ring(p,'ouro', .055,.012, 0, 1.02, .24); },
  pele:p => { body(p,'couroesc', TORSO); band(p,'couro', .228, .68, .03);
    for (let r = 0; r < 4; r++){ const n = 26 - r*2; for (let i = 0; i < n; i++){ const a = (i + r*.5)/n*T, R = .36 - r*.06, x = Math.sin(a)*R, z = Math.cos(a)*R*.72; if (z > .12 && Math.abs(x) < .1 && r < 2) continue;
      horn(p, (i + r)%3 ? 'pele' : 'peleesc', [[x*.62, 1.2 + r*.014, z*.62],[x*.92, 1.15 + r*.014, z*.95],[x*1.1, 1.01 + r*.03, z*1.1]], .048); } }
    ring(p,'aco', .055,.022, 0, 1.08, .25); gem(p,.028, 0, 1.08, .262); },
  espinhos:p => { body(p,'escuro', TORSO); band(p,'couroesc', .228, .68, .032); const collar = new THREE.TorusGeometry(.16,.05,10,28); collar.rotateX(Math.PI/2); put(p,'vermelho', collar, 0, 1.19);
    plate(p,'vermelho', [[-.1,0],[.1,0],[.05,-.2],[0,-.14],[-.05,-.24]], .02, 0, 1.14, .232);
    for (const s of [-1,1]){ for (let i = 0; i < 3; i++) shoulder(p, i === 1 ? 'escuro' : 'ferro', s*(1 + i*.13), .175 - i*.025, 1.14 - i*.06);
      for (let i = 0; i < 4; i++){ const z = (i - 1.5)*.075; horn(p,'aco', [[s*.32,1.22,z],[s*.4,1.33,z*1.3],[s*.47,1.4,z*1.5]], .03); } } },
};

/* ---------- botas, manoplas, colares, anéis ---------- */
const leg = (p, role, s, top, r = .112) => { put(p, role, new THREE.CylinderGeometry(r, r*.94, top - .06, 18), s*.17, .06 + (top - .06)/2, 0); const toe = new THREE.SphereGeometry(.115, 18, 12); toe.scale(1.02,.75,1.55); put(p, role, toe, s*.17, .085, .07); };
const sole = (p, role, s) => { const g = new THREE.CylinderGeometry(.118,.122,.035,20); g.scale(1,1,1.55); put(p, role, g, s*.17, .02, .07); };
const BOOTS = {
  botas:(p, s) => { leg(p,'couro', s, .36); sole(p,'couroesc', s); ring(p,'couroesc', .11,.022, s*.17, .355, 0, T, 0, Math.PI/2);
    for (const y of [.15,.27]){ ring(p,'couroesc', .11,.012, s*.17, y, 0, T, 0, Math.PI/2); put(p,'bronze', new THREE.BoxGeometry(.05,.045,.025), s*.17 + s*.06, y, .12); } },
  grevas:(p, s) => { leg(p,'aco', s, .37, .114); sole(p,'escuro', s); for (const y of [.14,.3,.38]) ring(p,'escuro', .113,.011, s*.17, y, 0, T, 0, Math.PI/2);
    const knee = new THREE.SphereGeometry(.075,14,10); knee.scale(1,1.15,.7); put(p,'aco', knee, s*.17, .39, .1); cone(p,'aco', .03,.11, s*.17, .47, .122); put(p,'ferro', new THREE.BoxGeometry(.025,.3,.03), s*.17, .23, .112); },
};
// manopla desenhada ao redor da origem, com os dedos para -y
function glove(p){
  put(p,'ferro', new THREE.CylinderGeometry(.084,.072,.1,16), 0, .045); ring(p,'aco', .085,.011, 0, .095, 0, T, 0, Math.PI/2); ring(p,'vermelho', .074,.015, 0, 0, 0, T, 0, Math.PI/2);
  const fist = new THREE.SphereGeometry(.082,16,12); fist.scale(1,.95,1); put(p,'ferro', fist, 0, -.05);
  const plateBack = new THREE.SphereGeometry(.06,12,8); plateBack.scale(1.1,.8,.6); put(p,'aco', plateBack, 0, -.045, .065);
  for (let i = -1.5; i <= 1.5; i++){ ball(p,'aco', .022, i*.034, -.095, .06); horn(p,'aco', [[i*.034,-.11,.045],[i*.04,-.165,.055],[i*.043,-.19,.03]], .016); }
}
const chain = p => { horn(p,'bronze', [[-.14,1.22,.1],[-.09,1.12,.222],[0,1.04,.262],[.09,1.12,.222],[.14,1.22,.1]], .01, 1); };
const NECKS = {
  presa:p => { chain(p); ring(p,'aco', .025,.012, 0, 1.015, .275, T, 0, Math.PI/2); gem(p,.018, 0, 1.015, .3); horn(p,'osso', [[0,1.0,.278],[.015,.93,.292],[-.035,.86,.284]], .03); },
  sol:p => { chain(p); const pts = []; for (let i = 0; i < 24; i++){ const a = i/24*T, r = i%2 ? .042 : .095; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } plate(p,'ouro', pts, .02, 0, .96, .268); ball(p,'ouro', .033, 0, .96, .28); },
  penas:p => { chain(p); ring(p,'bronze', .045,.012, 0, 1.0, .272); ball(p,'couroesc', .032, 0, 1.0, .27); for (let i = -2; i <= 2; i++) horn(p, i%2 ? 'vermelho' : 'penaesc', [[i*.018,.975,.275],[i*.038,.91,.285],[i*.055,.84 + Math.abs(i)*.012,.27]], .02); },
  cristal:p => { chain(p); ring(p,'aco', .028,.01, 0, 1.015, .272); gem(p,.042, 0, .94, .28, 1.9); },
};

/* ---------- armas e escudos ---------- */
const lion = p => { plate(p,'ouro', [[-.09,-.2],[-.02,-.08],[-.12,.0],[-.05,.03],[-.11,.13],[0,.09],[.02,.2],[.12,.16],[.08,.08],[.14,.02],[.04,0],[.1,-.12],[.02,-.1],[.05,-.22],[-.03,-.15]], .02, 0, 0, .09); };
const OWN = {
  mangual:p => { rod(p,'couroesc', .5,.034, 0, .16); for (const y of [-.08,.4]) ring(p,'aco', .038,.012, 0, y, 0, T, 0, Math.PI/2);
    for (let i = 0; i < 5; i++) ring(p,'ferro', .04,.012, i*.03, .46 + i*.062, 0, T, -.45, i%2 ? Math.PI/2 : 0);
    const cx = .19, cy = .85; ball(p,'escuro', .13, cx, cy); for (const d of [[1,0,0],[-1,0,0],[0,1,0],[0,0,1],[0,0,-1],[.7,.7,0],[-.7,.7,0],[.7,-.7,0],[0,.7,.7],[0,.7,-.7]]){ const g = new THREE.ConeGeometry(.032,.11,8), v = V3(...d).normalize(); g.translate(0,.17,0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0), v)); put(p,'aco', g, cx, cy); } },
  besta:p => { put(p,'madeira', new THREE.BoxGeometry(.085,.72,.075), 0, .25); put(p,'couroesc', new THREE.BoxGeometry(.095,.18,.085), 0, .0); put(p,'bronze', new THREE.BoxGeometry(.11,.07,.09), 0, .52);
    for (const s of [-1,1]){ horn(p,'escuro', [[0,.56,0],[s*.2,.55,0],[s*.33,.46,0],[s*.38,.36,0]], .036, .35); horn(p,'osso', [[s*.38,.36,0],[0,.18,.045]], .006, 1); }
    rod(p,'madeira', .5,.011, 0, .42, .055); cone(p,'aco', .03,.09, 0, .71, .055); },
  garra:p => { put(p,'escuro', new THREE.CylinderGeometry(.1,.085,.2,16), 0, .0); ring(p,'vermelho', .098,.022, 0, -.05, 0, T, 0, Math.PI/2); ring(p,'aco', .1,.014, 0, .1, 0, T, 0, Math.PI/2);
    const back = new THREE.SphereGeometry(.1,16,10); back.scale(1.15,1,.75); put(p,'ferro', back, 0, .15);
    for (let i = -1.5; i <= 1.5; i++){ horn(p,'aco', [[i*.055,.17,.02],[i*.075,.36,.07],[i*.085,.5,.0],[i*.09,.56,-.08]], .028, .04); ball(p,'escuro', .032, i*.055, .2, .05); } },
  chakram:p => { ring(p,'bronze', .24,.028, 0, .2); ring(p,'aco', .275,.012, 0, .2); for (let i = 0; i < 4; i++){ const a = i*T/4 + .3, at = (r, da) => [Math.cos(a + da)*r, .2 + Math.sin(a + da)*r, 0];
      horn(p,'aco', [at(.27,0), at(.36,.35), at(.36,.75), at(.3,1.05)], .032, .04); horn(p,'bronze', [at(.23,.2), at(.17,.5), at(.2,.85)], .018, .1); } rod(p,'couroesc', .14,.038, 0, -.035); },
};
// [formato da forja, número, tamanho, cores: principal, detalhe, cabo, pedra]
const WEAPONS = {
  punhal:['adaga',1,1.25,'aco','ouro','couroesc','rubi'], maca:['martelo',2,1,'ferro','aco','couro','ambar'], lancalonga:['lanca',3,1,'aco','bronze','madeira','ambar'],
  montante:['espadao',0,1,'aco','ouro','couroesc','rubi'], arcoosso:['arco',2,1,'osso','bronze','couro','ambar'], varinha:['cajado',7,.65,'madeira','bronze','madeira','esmeralda'],
  martelao:['martelo',0,1.12,'ferro','bronze','couroesc','ambar'], katana:['sabre',1,1.1,'aco','ouro','preto','rubi'], machadosduplos:['machado',1,1.05,'ferro','bronze','couro','ambar'],
  tridente:['lanca',1,1,'azulaco','bronze','couroesc','safira'], cajadocristal:['cajado',1,1.05,'escuro','aco','couroesc','ametista'], ceifadora:['foice',0,1,'aco','vermelho','couroesc','rubi'],
  rodela:['broquel',3,1.1,'vermelho','ferro','couro','ambar'], torre:['escudo',2,1.05,'azul','ouro','couro','safira'],
};

/* ---------- montagem ---------- */
const PARTS = {};
function build(name){
  if (PARTS[name]) return PARTS[name];
  const p = [], w = WEAPONS[name];
  if (w){ const [base, i, size, prin, deta, cabo, brilho] = w, roles = { prin, deta, cabo, brilho };
    for (const q of forge(base, i, size)) p.push({ geo:q.geo, role:roles[q.role] || q.role }); if (name === 'torre'){ const extra = []; lion(extra); for (const q of extra) p.push({ geo:toCreasedNormals(q.geo, .7), role:q.role }); } }
  else {
    (OWN[name] || HEADS[name] || CHESTS[name] || NECKS[name] || (() => {}))(p);
    // pedra de cada peça
    const stone = { escama:'esmeralda', dourada:'rubi', capuz:'safira', caveira:'rubi', presa:'rubi', cristal:'ametista', pele:'safira' }[name] || 'ambar';
    for (const q of p){ q.geo = toCreasedNormals(q.geo, .8); if (q.role === 'brilho') q.role = stone; }
  }
  // textura repetida na escala da peça
  for (const q of p){ const g = q.geo; if (g.userData.uv) continue; const pos = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(pos.count*2);
    for (let i = 0; i < pos.count; i++){ const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const [u, v] = ax > ay && ax > az ? [pos.getZ(i), pos.getY(i)] : ay > az ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)]; uv[i*2] = u*3; uv[i*2 + 1] = v*3; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.uv = true; }
  return PARTS[name] = p;
}
const paired = { boots:{} };
const sided = (name, s) => paired.boots[name + s] ||= (() => { const p = []; BOOTS[name](p, s); PARTS[name + '|' + s] = p; return build(name + '|' + s); })();
const gloveParts = () => PARTS.glove ||= (() => { const p = []; glove(p); PARTS['glove|'] = p; return build('glove|'); })();
const group = parts => { const g = new THREE.Group(); for (const q of parts){ const m = new THREE.Mesh(q.geo, mat(q.role)); m.castShadow = true; g.add(m); } return g; };

// a peça solta (na mão, no chão): armas com o cabo na origem, o resto centralizado
export function reliqModel(name){
  if (WEAPONS[name] || OWN[name]) return group(build(name));
  const g = group(BOOTS[name] ? sided(name, -1).concat(sided(name, 1)) : name === 'manoplas' ? gloveParts() : build(name)), box = new THREE.Box3().setFromObject(g), c = box.getCenter(V3()), wrap = new THREE.Group();
  g.position.sub(c); wrap.add(g); return wrap;
}
// veste as peças no boneco (chamar logo depois de criado, ainda parado)
export function dress(hero, names){
  const root = hero.group; root.updateMatrixWorld(true);
  const bone = n => hero.body.getObjectByName(n), at = n => root.worldToLocal(bone(n).getWorldPosition(V3()));
  // no corpo de gente, a peça é reduzida e levada do ponto do boneco antigo para o ponto do novo
  const human = !!hero.body.userData.human;
  const fit = (g, f, from, to) => { if (human){ g.scale.setScalar(f); g.position.copy(to).addScaledVector(from, -f); } return g; };
  const put_ = (parts, b, f, from, to) => { const g = fit(group(parts), f, from, to); root.add(g); root.updateMatrixWorld(true); bone(b).attach(g); };
  for (const name of names){
    if (!bone('chest')) break;
    if (HEADS[name]) put_(build(name), 'head', .53, V3(0,1.43,0), at('head').add(V3(0,.075,.02)));
    else if (CHESTS[name] || NECKS[name]) put_(build(name), 'chest', .62, V3(0,.99,0), at('chest').add(V3(0,0,.0)));
    else if (BOOTS[name]) for (const sd of ['l','r']){ const k = at('foot' + sd).x < 0 ? -1 : 1; put_(sided(name, k), 'lowerleg' + sd, .75, V3(.16*k,.1,0), at('foot' + sd)); }
    else if (name === 'manoplas') for (const sd of ['l','r']){
      const hand = at('hand' + sd), arm = at('lowerarm' + sd), dir = hand.clone().sub(arm).normalize(), g = group(gloveParts());
      g.quaternion.setFromUnitVectors(V3(0,-1,0), dir); g.position.copy(hand).addScaledVector(dir, .02); if (human) g.scale.setScalar(.55); root.add(g); root.updateMatrixWorld(true); bone('hand' + sd).attach(g); }
  }
}
