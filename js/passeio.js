// Guia e tutorial.
// Guia: setas no chão até cada loja que o jogador ainda não abriu (vale mesmo para quem pula o tutorial).
// Tutorial: escurece a tela, deixa tocar só no que está piscando e explica em balões pequenos.
import * as THREE from 'three';
import { floorH, noSalao, LOJAS, OVO } from './cidadela.js';

const N = 26;
let setas = null, alvo = null;
function montar(scene){
  const s = new THREE.Shape(); s.moveTo(0, .42); s.lineTo(.46, -.1); s.lineTo(.46, -.38); s.lineTo(0, .1); s.lineTo(-.46, -.38); s.lineTo(-.46, -.1); s.closePath();
  const geo = new THREE.ShapeGeometry(s).rotateX(Math.PI/2).scale(1.15, 1, 1.15);       // ponta para +z
  const mat = () => new THREE.MeshBasicMaterial({ color:0xffa600, transparent:true, depthWrite:false, side:THREE.DoubleSide, fog:false });
  setas = [...Array(N)].map(() => { const m = new THREE.Mesh(geo, mat()); m.visible = false; m.renderOrder = 3; scene.add(m); return m; });
  alvo = new THREE.Mesh(new THREE.RingGeometry(.85, 1.15, 40).rotateX(-Math.PI/2), mat()); alvo.visible = false; alvo.renderOrder = 3; scene.add(alvo);
}
// caminho em linhas retas: escada, porta, corredor do salão, contornando o ovo
export function caminho(px, pz, tx, tz){
  const p = [[px, pz]], dentro = noSalao(tx, tz), ja = noSalao(px, pz);
  if (floorH(px, pz) < .5) p.push([0, 16], [0, 1]);
  const vai = () => p[p.length - 1];
  if (!ja){
    const z = vai()[1];
    if (z > OVO.z + 2 && tz < OVO.z - 2){ const s = px >= 0 ? 4.4 : -4.4; p.push([s, OVO.z + 2.5], [s, OVO.z - 2.5]); }
    if (dentro) p.push([0, -20.5], [0, -24]);
  } else if (Math.abs(px) > 1.5 && Math.abs(tz - pz) > 2.5) p.push([0, pz]);
  if (dentro && Math.abs(tx) > 1.5) p.push([0, tz]);
  p.push([tx, tz]);
  return p;
}
function desenhar(scene, ground, pos, t, dest){
  if (!setas) montar(scene);
  for (const m of setas) m.visible = false;
  alvo.visible = !!dest; if (!dest) return;
  const [tx, tz] = dest, pulso = 1 + Math.sin(t*5)*.1;
  alvo.position.set(tx, ground(tx, tz) + .16, tz); alvo.scale.set(pulso, 1, pulso); alvo.material.opacity = .85;
  const pts = caminho(pos.x, pos.z, tx, tz);
  let i = 0, anda = 1.3 + (t*1.6) % 1.25, feito = 0;
  const total = pts.reduce((n, p, k) => k ? n + Math.hypot(p[0] - pts[k-1][0], p[1] - pts[k-1][1]) : 0, 0);
  for (let k = 1; k < pts.length && i < N; k++){
    const [ax, az] = pts[k-1], [bx, bz] = pts[k], len = Math.hypot(bx - ax, bz - az); if (len < .01) continue;
    while (anda <= feito + len && anda < total - 1 && i < N){
      const f = (anda - feito)/len, x = ax + (bx - ax)*f, z = az + (bz - az)*f, m = setas[i++];
      const y = ground(x, z), frente = ground(x + (bx - ax)/len*.3, z + (bz - az)/len*.3), atras = ground(x - (bx - ax)/len*.3, z - (bz - az)/len*.3);
      m.position.set(x, Math.max(y, frente, atras) + .14, z); m.rotation.set(-Math.atan2(frente - atras, .6), Math.atan2(bx - ax, bz - az), 0, 'YXZ');
      m.material.opacity = Math.min(1, anda/3)*.95; m.visible = true; anda += 1.25;
    }
    feito += len;
  }
}

// o que mostrar dentro de cada loja: o que acender (se existir) e com que botão sair
const DENTRO = {
  mercado:{ alvo:'#m-body .slot', fala:'Toque num item para ver o que ele faz.', sair:'#m-close' },
  forja:{ alvo:'#m-body .slot', fala:'Toque num item. O botão Forjar deixa ele mais forte.', sair:'#m-close' },
  roupa:{ alvo:'#e-tabs button:nth-child(2)', fala:'Cada botão aqui troca uma parte do visual.', sair:'#editor .e-foot .primary' },
  bau:{ alvo:'#m-body .slot', fala:'Toque duas vezes num item para guardar. No baú nada se perde.', sair:'#m-close' },
  missoes:{ alvo:null, fala:'Aqui ficam as missões. Aceite só as que quiser.', sair:'#m-close' },
  criadouro:{ alvo:'#m-body .slot', fala:'Aqui ficam o nível e os itens do seu pet.', sair:'#m-close' },
};

export function criarPasseio({ scene, ground, touch, dados, salvar, parar, noJogo, tecla, soltar, menu }){
  let fila = [], i = 0, raiz = null, pill, veus, foco, dedo, fala, pular, ativo = false, loja = null, fim = false, espera = 0;
  const vistas = () => (dados().guia ||= []);
  const proxima = () => LOJAS.find(l => !vistas().includes(l.id));
  const acha = sel => { if (!sel) return null; const e = document.querySelector(sel); return e && e.getBoundingClientRect().width && getComputedStyle(e).visibility !== 'hidden' ? e : null; };
  const mk = (tag, cls, pai) => { const e = document.createElement(tag); if (cls) e.className = cls; pai?.append(e); return e; };
  function dom(){
    raiz = mk('div', 'hidden', document.body); raiz.id = 'tut';
    veus = [0,1,2,3].map(() => mk('div', 'veu', raiz)); foco = mk('div', 'foco', raiz); dedo = mk('div', 'dedo', raiz); fala = mk('div', 'fala', raiz);
    pular = mk('button', 'pular', raiz); pular.textContent = touch ? 'Pular tutorial ✕' : 'Pular tutorial (P)'; pular.onclick = () => encerrar();
    pill = mk('div', 'hidden', document.body); pill.id = 'guia';
    // tocou no que estava piscando: o toque passa para o botão de verdade e o tutorial avança
    addEventListener('pointerup', e => { const s = fila[i]; if (!ativo || !s?.alvo) return; const a = acha(s.alvo); if (a && a.contains(e.target) && !espera) espera = setTimeout(() => { espera = 0; avancar(); }, 220); }, true);
    addEventListener('keydown', e => {
      if (!ativo || menu()) return;
      const s = fila[i];
      if (e.code === 'KeyP'){ e.stopImmediatePropagation(); e.preventDefault(); return encerrar(); }
      if (s.alvo === '#b-use' && e.code === tecla()) return;             // no PC, a tecla de usar também vale
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.code === 'Enter' || e.code === 'ArrowRight' || e.code === 'Space'){ if (!s.alvo) avancar(); else acha(s.alvo)?.dispatchEvent(new PointerEvent('pointerup', { bubbles:true })), acha(s.alvo)?.click(); }
      else if (e.code === 'ArrowLeft') voltar();
    }, true);
    requestAnimationFrame(quadro);
  }
  const balao = (titulo, texto, extra) => ({ titulo, texto, ...extra });
  function mostrar(){
    const s = fila[i]; parar(); soltar();
    fala.replaceChildren(); mk('b', '', fala).textContent = s.titulo; mk('p', '', fala).textContent = s.texto;
    if (!s.alvo){
      const nav = mk('nav', '', fala), antes = mk('button', '', nav), pontos = mk('div', 'pontos', nav), prox = mk('button', 'vai', nav);
      antes.textContent = '‹'; antes.setAttribute('aria-label', 'Voltar'); antes.style.visibility = i && !fila[i-1].alvo ? '' : 'hidden'; antes.onclick = voltar;
      prox.textContent = '›'; prox.setAttribute('aria-label', 'Próximo'); prox.onclick = avancar;
      const textos = fila.filter(x => !x.alvo); if (textos.length > 1) textos.forEach(x => mk('i', x === s ? 'on' : '', pontos));
    }
    raiz.classList.remove('hidden'); ativo = true; posicionar();
  }
  function rodar(passos, depois){ if (!raiz) dom(); fila = passos; i = 0; fim = depois || null; pular.style.display = ''; mostrar(); }
  function fechar(){ ativo = false; fila = []; raiz?.classList.add('hidden'); clearTimeout(espera); espera = 0; }
  function encerrar(){ const d = fim; fechar(); loja = null; dados().tut2 = true; salvar(); d?.(); }
  function voltar(){ if (ativo && i && !fila[i-1].alvo){ i--; mostrar(); } }
  function avancar(){
    if (!ativo) return;
    do i++; while (i < fila.length && fila[i].alvo && fila[i].seHouver && !acha(fila[i].alvo));
    if (i < fila.length) return mostrar();
    const d = fim; fechar(); d?.();
  }
  // escurece em volta do alvo (quatro panos) e põe o balão longe dele
  function posicionar(){
    const s = fila[i]; if (!ativo || !s) return;
    const W = innerWidth, H = innerHeight, a = acha(s.alvo), r = a?.getBoundingClientRect(), m = 5;
    const x0 = r ? Math.max(0, r.left - m) : 0, y0 = r ? Math.max(0, r.top - m) : 0, x1 = r ? Math.min(W, r.right + m) : 0, y1 = r ? Math.min(H, r.bottom + m) : 0;
    const caixa = (e, x, y, w, h) => Object.assign(e.style, { left:x + 'px', top:y + 'px', width:Math.max(0, w) + 'px', height:Math.max(0, h) + 'px' });
    if (r){ caixa(veus[0], 0, 0, W, y0); caixa(veus[1], 0, y1, W, H - y1); caixa(veus[2], 0, y0, x0, y1 - y0); caixa(veus[3], x1, y0, W - x1, y1 - y0); caixa(foco, x0, y0, x1 - x0, y1 - y0); }
    else { caixa(veus[0], 0, 0, W, H); for (let k = 1; k < 4; k++) caixa(veus[k], 0, 0, 0, 0); }
    foco.style.display = dedo.style.display = r ? '' : 'none';
    foco.style.borderRadius = r && Math.abs(r.width - r.height) < 6 && r.width < 90 ? '50%' : '12px';
    const h = fala.offsetHeight, emBaixo = r && (y0 + y1)/2 < H/2;       // alvo em cima: balão embaixo
    fala.style.top = (r ? (emBaixo ? Math.min(H - h - 8, Math.max(y1 + 26, H*.55)) : Math.max(8, Math.min(y0 - h - 26, H*.3 - h/2))) : (H - h)/2) + 'px';
    if (r){ const sobe = y0 < 40; dedo.className = 'dedo' + (sobe ? ' sobe' : ''); dedo.style.left = (x0 + x1)/2 - 9 + 'px'; dedo.style.top = (sobe ? y1 + 6 : y0 - 22) + 'px'; }
  }
  function quadro(){
    requestAnimationFrame(quadro);
    // com o menu aberto o tutorial some, para não tampar nem travar os botões
    if (ativo){ raiz.classList.toggle('hidden', menu()); if (menu()) return; const s = fila[i]; if (s?.alvo && !acha(s.alvo)){ s.falta = (s.falta || 0) + 1; if (s.falta > 90) avancar(); } else if (s) s.falta = 0; posicionar(); }
  }
  // depois de todas as lojas: botões de combate, piscando um por um
  function final(){
    const t = 'Para terminar';
    const passos = [
      balao('Seu pet', 'Toque no botão que está piscando: seu pet ataca junto com você.', { alvo:'#b-skill', seHouver:true }),
      balao('Se esconder', 'Toque para agachar. Atrás de pedra ou árvore o monstro te perde.', { alvo:'#b-crouch', seHouver:true }),
      balao('Se esconder', 'Toque de novo para levantar.', { alvo:'#b-crouch', seHouver:true }),
      balao('Cuidado', 'Morrer fora da cidade faz perder a mochila. Guarde no cofre antes.'),
      balao('Pronto!', 'Portais no mapa são masmorras. Boa aventura!'),
    ];
    rodar(passos, () => { dados().tut2 = true; salvar(); });
  }
  return {
    // começa o tutorial do zero (entrada no jogo ou botão nas configurações)
    comecar(nome){
      dados().guia = [];
      rodar([
        balao('Bem-vindo, ' + nome, touch ? 'Arraste o lado esquerdo para andar e o resto da tela para olhar.' : 'Ande com W A S D e olhe com o mouse.'),
        balao('O castelo', 'As lojas ficam lá dentro. Siga as setas amarelas no chão.'),
      ], () => { loja = null; });
    },
    // o jogador abriu uma loja: marca como vista e, no tutorial, guia dentro dela
    abriu(id){
      const primeira = !vistas().includes(id); if (primeira){ vistas().push(id); salvar(); }
      if (dados().tut2 || !primeira) return;
      const l = LOJAS.find(x => x.id === id), d = DENTRO[id];
      fechar(); loja = id;
      setTimeout(() => rodar([
        balao(l.nome, l.texto),
        balao(l.nome, d.fala, d.alvo ? { alvo:d.alvo, seHouver:true } : {}),
        balao(l.nome, 'Agora toque para fechar e siga as setas.', { alvo:d.sair, seHouver:true }),
      ], () => { loja = null; if (!proxima()) setTimeout(() => noJogo() && final(), 500); }), 260);
    },
    update(t, pos){
      const l = proxima();
      if (!l){ if (pill) pill.classList.add('hidden'); return desenhar(scene, ground, pos, t, null); }
      if (!raiz) dom();
      const perto = Math.hypot(pos.x - l.x, pos.z - l.z) < 2.2;
      // chegou na loja durante o tutorial: só o botão de abrir fica aceso
      if (!dados().tut2 && !ativo && !loja && perto && acha('#b-use')) rodar([balao(l.nome, 'Toque no botão que está piscando.', { alvo:'#b-use' })]);
      else if (ativo && fila[i]?.alvo === '#b-use' && !perto) fechar();
      pill.classList.toggle('hidden', ativo); const tx = `➜ ${l.nome} · ${vistas().length + 1}/${LOJAS.length}`; if (pill.textContent !== tx) pill.textContent = tx;
      desenhar(scene, ground, pos, t, perto ? null : [l.x, l.z]);
    },
    get passo(){ return ativo ? { i, total:fila.length, ...fila[i] } : null; },
    avancar, encerrar,
  };
}
