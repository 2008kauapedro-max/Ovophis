// Colisão e escalada. Um sólido é um círculo {x,z,r} ou uma caixa girada {x,z,box:[meiaLargura,meioFundo],rot}.
// Com "top" (altura no mundo) ou "h(u,v)" (telhado) dá para subir nele; sem isso, é parede até o céu.
const local = (o, x, z) => { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), dx = x - o.x, dz = z - o.z; return [dx*c - dz*s, dx*s + dz*c]; };
const mundo = (o, u, v) => { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); return [o.x + u*c + v*s, o.z - u*s + v*c]; };
export const escalavel = o => !o.ghost && (o.top !== undefined || !!o.h);
const altura = (o, u, v) => o.h ? o.h(u, v) : o.top;

// ponto do sólido mais perto de (x,z): [x, z, distância até ele (negativa por dentro)]
export function perto(o, x, z){
  if (!o.box){ const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || .001; return [o.x + dx/d*Math.min(d, o.r), o.z + dz/d*Math.min(d, o.r), d - o.r]; }
  const [u, v] = local(o, x, z), [a, b] = o.box, cu = Math.max(-a, Math.min(a, u)), cv = Math.max(-b, Math.min(b, v)), d = Math.hypot(u - cu, v - cv);
  return [...mundo(o, cu, cv), d > 0 ? d : -Math.min(a - Math.abs(u), b - Math.abs(v))];
}
// altura do topo debaixo de (x,z), com folga de "m" na beirada; null se não está em cima dele
export function topoEm(o, x, z, m = .15){
  if (!escalavel(o)) return null;
  if (!o.box) return Math.hypot(x - o.x, z - o.z) <= o.r + m ? o.top : null;
  const [u, v] = local(o, x, z), [a, b] = o.box; return Math.abs(u) <= a + m && Math.abs(v) <= b + m ? altura(o, u, v) : null;
}
// empurra o ponto para fora do sólido (r = raio de quem anda; pes = altura dos pés)
export function empurra(o, p, r, pes){
  if (o.ghost) return;
  if (!o.box){
    if (pes !== undefined && o.top !== undefined && pes > o.top - .2) return;
    const dx = p.x - o.x, dz = p.z - o.z, m = o.r + r, q = dx*dx + dz*dz;
    if (q < m*m){ const d = Math.sqrt(q) || .001; p.x = o.x + (dx || .001)/d*m; p.z = o.z + dz/d*m; }
    return;
  }
  if (Math.abs(p.x - o.x) > o.box[0] + o.box[1] + r || Math.abs(p.z - o.z) > o.box[0] + o.box[1] + r) return;
  let [u, v] = local(o, p.x, p.z); const [a, b] = o.box, cu = Math.max(-a, Math.min(a, u)), cv = Math.max(-b, Math.min(b, v)), du = u - cu, dv = v - cv, d = Math.hypot(du, dv);
  if (d >= r) return;
  // telhado inclinado: em cima dele o degrau tolerado é maior
  if (pes !== undefined && escalavel(o) && pes > altura(o, cu, cv) - (o.h ? .6 : .2)) return;
  if (d > 0){ u = cu + du/d*r; v = cv + dv/d*r; }
  else if (a - Math.abs(u) < b - Math.abs(v)) u = (u < 0 ? -1 : 1)*(a + r); else v = (v < 0 ? -1 : 1)*(b + r);
  [p.x, p.z] = mundo(o, u, v);
}
// a superfície mais alta que dá para pisar debaixo dos pés
export function apoio(obstacles, x, z, pes, chao){
  let top = chao;
  for (const o of obstacles){ if (Math.abs(o.x - x) > 12 || Math.abs(o.z - z) > 12) continue; const h = topoEm(o, x, z); if (h !== null && h > top && h <= pes + (o.h ? .6 : .35)) top = h; }
  return top;
}
// beirada à frente: onde dá para pôr as mãos e subir. "chao(x,z)" é o piso (inclui os muros do castelo)
export function beirada(obstacles, x, z, dir, pes, chao, alcance = 9){
  const fx = Math.sin(dir), fz = Math.cos(dir);
  for (let d = .5; d <= 1.15; d += .13){
    const px = x + fx*d, pz = z + fz*d;
    let top = chao(px, pz), dono = null;
    for (const o of obstacles){ if (Math.abs(o.x - px) > 12 || Math.abs(o.z - pz) > 12) continue; const h = topoEm(o, px, pz, 0); if (h !== null && h > top){ top = h; dono = o; } }
    if (!dono) continue;   // degrau, escada e morro se sobem andando
    const sobe = top - pes; if (sobe < .45 || sobe > alcance) continue;
    // o lugar onde os pés vão parar: um passo para dentro
    let lx = px + fx*.45, lz = pz + fz*.45, lt = chao(lx, lz), h = dono && topoEm(dono, lx, lz, 0);
    if (dono){ if (h === null){ lx = px; lz = pz; h = topoEm(dono, lx, lz, 0); } lt = h; }
    if (lt - pes < .45) continue;
    // não sobe se em cima houver uma parede
    if (obstacles.some(o => !o.ghost && !escalavel(o) && perto(o, lx, lz)[2] < .25)) continue;
    return { x:lx, z:lz, top:lt, sobe };
  }
  return null;
}
