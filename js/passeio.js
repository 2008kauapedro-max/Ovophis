// Tutorial guiado: setas no chão levando a cada lugar e um aviso no canto, sem tampar a tela.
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

const passos = (nome, touch) => [
  { titulo:'Bem-vindo, ' + nome + '!', texto:(touch ? 'Ande com o analógico da esquerda e arraste o dedo para girar a câmera. ' : 'Ande com W A S D e gire com o mouse. ') + 'Siga as setas até o castelo: as lojas ficam lá dentro.', vai:[0, -24.5] },
  ...LOJAS.map(l => ({ titulo:l.nome, texto:'Siga as setas.', chegou:l.texto, vai:[l.x, l.z], botao:'b-use' })),
  { titulo:'Seu pet luta', texto:'Perto de um monstro, toque no botão do pet: ele vai, rodeia e tira a atenção de você. Toque de novo para ele voltar. Se apanhar demais, desmaia por 20 segundos.', botao:'b-skill' },
  { titulo:'Agache para sumir', texto:'Agachado atrás de uma pedra ou árvore o monstro te perde de vista.', botao:'b-crouch' },
  { titulo:'Missões e masmorras', texto:'O caderno guarda suas missões. Os portais coloridos no mapa são masmorras, e há baús escondidos.', botao:'b-quest' },
  { titulo:'Cuidado fora da cidade', texto:'Se morrer lá fora, perde a mochila. Guarde no baú. Monstro com nome laranja ou vermelho é forte demais para você.', botao:'status' },
];

export function criarPasseio({ scene, ground, touch, fim }){
  let lista = null, i = 0, chegou = false, card, titulo, texto, conta, prox;
  const solta = () => document.querySelectorAll('.spot').forEach(n => n.classList.remove('spot'));
  function dom(){
    card = document.createElement('div'); card.id = 'passeio'; card.className = 'hidden';
    const mk = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
    titulo = mk('b'); texto = mk('p'); conta = mk('small'); prox = mk('button', 'primary'); const pular = mk('button'); pular.textContent = 'Pular';
    const linha = mk('div'); linha.append(conta, pular, prox); card.append(titulo, texto, linha); document.body.append(card);
    prox.onclick = () => avancar(); pular.onclick = () => parar(true);
    addEventListener('keydown', e => { if (lista && e.code === 'Enter' && !/INPUT|TEXTAREA/.test(e.target.tagName)) avancar(); });
  }
  function mostrar(){
    const s = lista[i]; solta();
    titulo.textContent = s.titulo; texto.textContent = chegou && s.chegou ? s.chegou : s.texto;
    conta.textContent = `${i + 1}/${lista.length}`;
    prox.textContent = i === lista.length - 1 ? 'Jogar!' : 'Próximo'; prox.style.display = s.vai && !chegou ? 'none' : '';
    if (s.botao && (!s.vai || chegou)) (document.getElementById(s.botao) || document.querySelector(`[data-hud="${s.botao}"]`))?.classList.add('spot');
  }
  function avancar(){ if (!lista) return; const s = lista[i]; if (s.vai && !chegou) return; if (++i >= lista.length) return parar(true); chegou = false; mostrar(); }
  function parar(concluiu){
    lista = null; solta(); card?.classList.add('hidden'); document.body.classList.remove('passeando');
    desenhar(scene, ground, null, 0, null); if (concluiu) fim();
  }
  return {
    comecar(nome){ if (!card) dom(); lista = passos(nome, touch); i = 0; chegou = false; card.classList.remove('hidden'); document.body.classList.add('passeando'); mostrar(); },
    parar(){ if (lista) parar(false); },
    update(t, pos){
      if (!lista) return desenhar(scene, ground, pos, t, null);
      const s = lista[i];
      if (s.vai){
        const d = Math.hypot(pos.x - s.vai[0], pos.z - s.vai[1]);
        if (!chegou && d < 1.9){ chegou = true; if (!s.chegou) return avancar(); mostrar(); }
        else if (chegou && d > 4) return avancar();       // já saiu andando: segue para o próximo
      }
      desenhar(scene, ground, pos, t, s.vai && !chegou ? s.vai : null);
    },
    get passo(){ return lista ? { i, chegou, ...lista[i] } : null; },
    avancar,
  };
}
