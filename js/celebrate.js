// Comemoração de subir de nível: faixa com brilho, faíscas e fanfarra. Uma de cada vez, em fila.
import { fanfare, play } from './sound.js';

const queue = [];
let box = null, timer = 0;
function next(){
  clearTimeout(timer); box?.remove(); box = null;
  const c = queue.shift(); if (!c) return;
  box = document.createElement('div'); box.id = 'cele'; if (c.big) box.className = 'big';
  box.innerHTML = '<div class="rays"></div><div class="card"><small></small><h2></h2><p></p></div>';
  box.querySelector('small').textContent = c.kicker; box.querySelector('h2').textContent = c.title; box.querySelector('p').textContent = c.text || '';
  for (let i = 0; i < (c.big ? 34 : 18); i++){ const s = document.createElement('i'), a = Math.random()*6.283, r = 90 + Math.random()*170;
    s.style.cssText = `--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r*.7}px;animation-delay:${Math.random()*.35}s`; box.append(s); }
  box.querySelector('.card').onclick = next; document.body.append(box);
  fanfare(c.big); play(c.big ? 'evolve' : 'levelup', c.big ? .8 : .6);
  timer = setTimeout(next, c.big ? 5200 : 2800);
}
export function celebrate(card, wait = 0){ setTimeout(() => { queue.push(card); if (!box) next(); }, wait); }
