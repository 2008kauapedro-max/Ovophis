// Esqueleto dos dragões: os modelos vieram parados, então as juntas são marcadas aqui (em altura = 1, frente = +z)
// e cada ponto da malha ganha o peso dos ossos perto dele. Depois é só girar os ossos para animar.
import * as THREE from 'three';

// spine: quadril, peito, pescoço (2) e cabeça · tail: do começo à ponta · leg: coxa e joelho · wing: raiz e meio
// wingBox(x,y,z): 0..1, quanto o ponto é asa · fix: giro de descanso para o pescoço olhar para a frente
const S = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);
export const RIGS = [
  { spine:[[.2,.05],[.34,.14],[.45,.2],[.5,.23],[.55,.27]], tail:[[.14,-.04],[.07,-.22],[.06,-.42],[.14,-.66]],
    leg:{ hip:[.16,.22,.06], knee:[.2,.11,.09], top:.24, side:.05 }, arm:{ at:[.17,.4,.2], lo:.24, hi:.44, side:.14, z:.22 },
    wing:{ root:[.17,.46,.1], mid:.42, box:(x,y,z) => S(.17,.25,x)*S(.34,.4,y)*(1 - S(.2,.27,z)) } },
  { spine:[[.2,.12],[.34,.14],[.45,.18],[.5,.2],[.55,.22]], tail:[[.14,-.02],[.1,-.2],[.15,-.36],[.26,-.5]],
    leg:{ hip:[.18,.24,.16], knee:[.24,.11,.22], top:.27, side:.13 }, arm:null,
    wing:{ root:[.16,.43,.12], mid:.37, box:(x,y,z) => S(.17,.24,x)*S(.28,.34,y)*(1 - S(.63,.67,y))*(1 - S(.24,.3,z)) } },
  { spine:[[.22,.13],[.45,.18],[.57,.22],[.65,.25],[.72,.28]], tail:[[.17,.0],[.08,-.15],[.1,-.3],[.24,-.44]],
    leg:{ hip:[.12,.27,.14], knee:[.17,.13,.2], top:.28, side:.05 }, arm:{ at:[.12,.46,.2], lo:.21, hi:.47, side:.12, z:.2 },
    wing:{ root:[.09,.53,.11], mid:.32, box:(x,y,z) => S(.1,.17,x)*S(.45,.52,y)*(1 - S(.17,.23,z))*(1 - S(.66,.72,y)*(1 - S(.16,.2,x))) } },
  { spine:[[.28,0],[.5,.1],[.66,.13],[.75,.15],[.84,.17]], tail:[[.3,-.13],[.14,-.4],[.1,-.7],[.1,-1.0]],
    leg:{ hip:[.1,.34,.07], knee:[.17,.18,.13], top:.34, side:.05 }, arm:null, head:{ x0:-.13, x1:.13, z:.0 },
    wing:{ root:[.1,.6,.07], mid:.34, box:(x,y,z) => S(.1,.16,x)*S(.47,.54,y) } },
];

const NAMES = ['hips','chest','neck1','neck2','head','tail1','tail2','tail3','tail4','thighL','shinL','thighR','shinR','armL','armR','wingL1','wingL2','wingR1','wingR2'];
const I = Object.fromEntries(NAMES.map((n, i) => [n, i]));

// pesos de cada ponto; feito uma vez por modelo
export function skin(geo, form){
  const R = RIGS[form], pos = geo.attributes.position, n = pos.count, idx = new Uint16Array(n*4), wt = new Float32Array(n*4), w = new Float32Array(NAMES.length);
  const mix = (name, g) => { if (g <= 0) return; for (let i = 0; i < w.length; i++) w[i] *= 1 - g; w[I[name]] += g; };
  const spineNames = ['hips','chest','neck1','neck2','head'];
  for (let v = 0; v < n; v++){
    const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v), ax = Math.abs(x), side = x > 0 ? 'L' : 'R';
    // coluna: sobe do quadril até a cabeça pela altura
    w.fill(0); w[I.hips] = 1;
    for (let i = 1; i < 5; i++){ const at = R.spine[i][0], soft = i === 1 ? .07 : .035; // pescoço e cabeça só pegam o que está no miolo: asa e chifre de asa não vão junto quando a cabeça vira
      const H = R.head, own = i < 2 || !H ? 1 : S(H.x0 - .03, H.x0 + .03, x)*(1 - S(H.x1 - .03, H.x1 + .03, x))*S(H.z - .03, H.z + .03, z);
      mix(spineNames[i], S(at - soft, at + soft, y)*own); }
    // cauda: tudo que fica atrás, dividido ao longo do comprimento
    const behind = (1 - S(R.tail[0][1] - .05, R.tail[0][1] + .05, z))*(1 - S(R.tail[0][0] + .14, R.tail[0][0] + .24, y));
    if (behind > 0){ const t = R.tail; let k = 0; while (k < 3 && z < t[k+1][1]) k++;
      const next = k < 3 ? S(0, 1, (t[k][1] - z)/(t[k][1] - t[k+1][1])) : 0, mine = new Float32Array(w.length);
      mine[I['tail' + (k+1)]] = 1 - next; if (next) mine[I['tail' + (k+2)]] = next;
      for (let i = 0; i < w.length; i++) w[i] = w[i]*(1 - behind) + mine[i]*behind; }
    // pernas
    const L = R.leg, leg = (1 - S(L.top - .05, L.top + .03, y))*S(L.side, L.side + .06, ax)*S(R.tail[0][1] - .06, R.tail[0][1] + .04, z);
    if (leg > 0){ const low = 1 - S(L.knee[1] - .03, L.knee[1] + .04, y); mix('thigh' + side, leg*(1 - low)); mix('shin' + side, leg*low); }
    const A = R.arm; if (A) mix('arm' + side, S(A.side, A.side + .05, ax)*S(A.lo - .03, A.lo + .03, y)*(1 - S(A.hi - .05, A.hi, y))*S(A.z - .02, A.z + .06, z));
    const wing = R.wing.box(ax, y, z, x);
    if (wing > 0){ const tip = S(R.wing.mid - .06, R.wing.mid + .06, ax); mix('chest', wing); w[I.chest] -= wing; w[I['wing' + side + '1']] += wing*(1 - tip); w[I['wing' + side + '2']] += wing*tip; }
    const best = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = best.reduce((s, i) => s + Math.max(0, w[i]), 0) || 1;
    best.forEach((b, k) => { idx[v*4+k] = b; wt[v*4+k] = Math.max(0, w[b])/sum; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4));
}

export function bones(form){
  const R = RIGS[form], at = {}, parent = {};
  const add = (name, p, pos) => { at[name] = new THREE.Vector3(...pos); parent[name] = p; };
  const sp = R.spine.map(([y, z]) => [0, y, z]);
  add('hips', null, sp[0]); add('chest', 'hips', sp[1]); add('neck1', 'chest', sp[2]); add('neck2', 'neck1', sp[3]); add('head', 'neck2', sp[4]);
  R.tail.forEach(([y, z], i) => add('tail' + (i+1), i ? 'tail' + i : 'hips', [0, y, z]));
  for (const [s, k] of [['L',1],['R',-1]]){
    const h = R.leg.hip, kn = R.leg.knee, a = R.arm?.at || R.spine[1] && [.12, R.spine[1][0], R.spine[1][1]], r = R.wing.root;
    add('thigh' + s, 'hips', [h[0]*k, h[1], h[2]]); add('shin' + s, 'thigh' + s, [kn[0]*k, kn[1], kn[2]]);
    add('arm' + s, 'chest', [a[0]*k, a[1], a[2]]);
    add('wing' + s + '1', 'chest', [r[0]*k, r[1], r[2]]); add('wing' + s + '2', 'wing' + s + '1', [R.wing.mid*k, r[1] + .07, r[2]]);
  }
  const map = {}, list = NAMES.map(name => { const b = new THREE.Bone(); b.name = name; map[name] = b; return b; });
  for (const name of NAMES){ const p = parent[name]; map[name].position.copy(at[name]); if (p){ map[name].position.sub(at[p]); map[p].add(map[name]); } }
  return { list, map };
}

// s: { walk (0..1), fly (0..1), step (fase das pernas), flap (fase das asas), t, attack (0..1), ride (0..1), evo (bool), look }
export function pose(map, form, s){
  const { walk, fly, step, flap, t, attack, ride } = s, fix = RIGS[form].fix, sin = Math.sin, set = (n, x = 0, y = 0, z = 0) => map[n].rotation.set(x, y, z);
  const idle = 1 - Math.min(1, walk + fly), breath = sin(t*2.4)*.035, bite = sin(Math.PI*attack);
  set('chest', breath*idle + fly*.08 + sin(step*2)*.03*walk);
  // pescoço e cabeça: olha em volta parado, estica para a frente no voo, recua e dá o bote quando cospe fogo
  const look = (sin(t*.7)*.3 + sin(t*1.9)*.06)*idle, up = -ride*.3;
  const f = fix || [[0,0,0],[0,0,0],[0,0,0]];
  set('neck1', f[0][0] + fly*.1 - bite*.22 + up, f[0][1] + look*.3);
  set('neck2', f[1][0] + fly*.06 - bite*.12 + up + sin(step*2 + 1)*.05*walk, f[1][1] + look*.3);
  set('head', f[2][0] - fly*.12 + bite*.34 + up + sin(t*1.3)*.05*idle, f[2][1] + look*.5, sin(t*.9)*.05*idle);
  // cauda em onda
  for (let i = 1; i <= 4; i++){ const k = i/4;
    set('tail' + i, fly*(.14 - ride*.17) + sin(t*3 - i)*.05*fly, sin((walk > .2 ? step : t*1.8) - i*.9)*(.12 + .22*k)*(1 - fly*.6)); }
  // pernas: andando uma de cada vez, voando ficam recolhidas
  for (const [n, ph, k] of [['L', 0, 1], ['R', Math.PI, -1]]){
    const swing = sin(step + ph), lift = Math.max(0, Math.cos(step + ph));
    set('thigh' + n, swing*-.55*walk - lift*.3*walk + fly*(.5 + sin(t*3 + ph)*.08), 0, k*fly*.05);
    set('shin' + n, lift*.85*walk + fly*.6);
    set('arm' + n, swing*.45*walk - fly*.5 - bite*.5 + sin(t*2.4 + ph)*.05*idle);
    // asas: batem em duas partes; no chão ficam meio fechadas
    const power = fly ? .75 : .1, beat = sin(flap), late = sin(flap - .9), fold = idle*.35 + walk*.45;
    // com alguém nas costas a asa sobe só um pouco e bate para baixo, para não engolir o boneco
    const up = beat*power*(1 - ride) + (beat*.42 - .34)*ride;
    set('wing' + n + '1', 0, k*(fold*.5 - (fly ? beat*.12*(1 - ride) : 0)), k*(up*fly + sin(t*1.6)*.07*idle + walk*sin(step*2)*.06 - fold*.25));
    set('wing' + n + '2', 0, k*fold*.45, k*((late*.65*(1 - ride) + (late*.35 - .22)*ride)*fly - fold*.2));
  }
}
