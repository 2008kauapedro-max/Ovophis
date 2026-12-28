// HUD personalizável. A posição guardada é o CENTRO do botão, em fração da tela,
// e existe um desenho separado para celular deitado, celular em pé e PC.
import { loadHud, saveHud } from './save.js';

export const profile = () => matchMedia('(pointer:coarse)').matches
  ? (innerWidth > innerHeight ? 'deitado' : 'empe') : 'pc';
const NOMES = { deitado:'celular deitado', empe:'celular em pé', pc:'computador' };

// [distância da esquerda (+) ou da direita (-), distância do topo (+) ou de baixo (-)] em pixels
const DEF = {
  deitado:{ skills:['c',-34], prone:[-228,-118], status:[118,36], minimap:[-46,50], menu:[-156,26], joy:[100,-80], atk:[-60,-62], skill:[-136,-40], dodge:[-46,-138], potion:[-122,-102], use:[-240,-42], jump:[-196,-92], block:[-100,-184], chat:[34,152], crouch:[-164,-138], run:[-42,-214], ride:[-46,-286], flyup:[-46,-214], flydown:[-46,-140], tracker:[92,104] },
  empe:   { skills:['c',-308], prone:[-230,-112], status:[112,36], minimap:[-46,50], menu:[-70,120], joy:[76,-96], atk:[-52,-80], skill:[-122,-50], dodge:[-44,-156], potion:[-112,-122], use:[-70,-288], jump:[-46,-222], block:[-106,-192], chat:[34,158], crouch:[-166,-218], run:[-44,-286], ride:[-44,-348], flyup:[-44,-232], flydown:[-44,-160], tracker:[92,112] },
  pc:     { skills:['c',-42], prone:[-720,-70], status:[150,48], minimap:[-107,122], menu:[-314,36], joy:[120,-110], atk:[-90,-70], skill:[-90,-70], dodge:[-180,-70], potion:[-270,-70], use:[-90,-175], jump:[-360,-70], block:[-540,-70], chat:[40,184], crouch:[-630,-70], run:[-450,-70], ride:[-70,-270], flyup:[-70,-370], flydown:[-160,-370], tracker:[118,138] },
};
let layout = {}, editing = false, draft = null, selected = null, backup = null;
const els = () => [...document.querySelectorAll('[data-hud]')];
const box = () => document.getElementById('hud').getBoundingClientRect();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fallback(id){
  const b = box(), d = DEF[profile()][id] || DEF[profile()].block;
  return { x:d[0] === 'c' ? .5 : (d[0] < 0 ? b.width + d[0] : d[0]) / b.width, y:(d[1] < 0 ? b.height + d[1] : d[1]) / b.height, s:1 };
}
function fit(el, it){
  const b = box(), w = el.offsetWidth*it.s, h = el.offsetHeight*it.s;
  return { cx:clamp(it.x*b.width, w/2, Math.max(w/2, b.width - w/2)), cy:clamp(it.y*b.height, h/2, Math.max(h/2, b.height - h/2)) };
}
export function apply(){
  const source = editing ? draft : (loadedProfile()[0]);
  for (const el of els()){
    const it = source[el.dataset.hud] || fallback(el.dataset.hud), p = fit(el, it);
    el.style.left = p.cx + 'px'; el.style.top = p.cy + 'px';
    el.style.transform = `translate(-50%,-50%) scale(${it.s})`;
  }
}
function loadedProfile(){ layout = loadHud(); return [layout[profile()] || {}]; }

export function startEdit(onExit){
  editing = true; backup = onExit;
  draft = {}; const saved = loadedProfile()[0];
  for (const el of els()) draft[el.dataset.hud] = Object.assign(fallback(el.dataset.hud), saved[el.dataset.hud]);
  selected = null; document.body.classList.add('editing'); refreshBar(); apply();
}
function endEdit(){
  editing = false; draft = null; selected = null; document.body.classList.remove('editing');
  els().forEach(e => e.classList.remove('sel')); apply(); const cb = backup; backup = null; cb && cb();
}
export const isEditing = () => editing;
function refreshBar(){
  document.getElementById('edit-title').textContent = 'Editando: ' + NOMES[profile()];
  const size = document.getElementById('edit-size');
  size.disabled = !selected; size.value = selected ? draft[selected].s*100 : 100;
}

let drag = null;
// liga o arrastar de um botão (os mesclados são criados depois)
export function draggable(el){
    el.addEventListener('pointerdown', e => {
      if (!editing) return;
      e.preventDefault(); e.stopPropagation();
      selected = el.dataset.hud; els().forEach(o => o.classList.toggle('sel', o === el)); refreshBar();
      const p = fit(el, draft[selected]), b = box();
      drag = { el, id:e.pointerId, dx:e.clientX - b.left - p.cx, dy:e.clientY - b.top - p.cy };
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    }, true);
    el.addEventListener('pointermove', e => {
      if (!drag || drag.el !== el || drag.id !== e.pointerId) return;
      const b = box(), it = draft[el.dataset.hud];
      it.x = (e.clientX - b.left - drag.dx)/b.width; it.y = (e.clientY - b.top - drag.dy)/b.height;
      const p = fit(el, it); it.x = p.cx/b.width; it.y = p.cy/b.height; apply();
    });
    const stop = () => drag = null;
    el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
}
export function initHud(toast){
  for (const el of els()) draggable(el);
  document.getElementById('edit-size').addEventListener('input', e => { if (selected){ draft[selected].s = e.target.value/100; apply(); } });
  document.getElementById('edit-save').onclick = () => {
    const all = loadHud(); all[profile()] = draft;
    const ok = saveHud(all);
    toast(ok ? 'HUD salvo!' : 'Este navegador não deixa guardar: vale só até fechar.');
    endEdit();
  };
  document.getElementById('edit-cancel').onclick = endEdit;
  document.getElementById('edit-reset').onclick = () => { for (const el of els()) draft[el.dataset.hud] = fallback(el.dataset.hud); apply(); refreshBar(); };
  let last = profile();
  const relayout = () => {
    // virou o celular no meio da edição: cancela para não salvar no desenho errado
    if (editing && profile() !== last){ toast('A tela virou: edição cancelada.'); endEdit(); }
    last = profile(); apply();
  };
  addEventListener('resize', relayout); addEventListener('orientationchange', () => setTimeout(relayout, 250));
}
