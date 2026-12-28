// Modo de teste (endereço com ?teste): equipar qualquer item e escolher o nível do herói e do pet.
import * as Items from './items.js';
import { STAGES, stageOf } from './snake.js';
import { levelOf, xpFor } from './balance.js';
const MAXLV = 5000;

export function setupTest(c){
  const { data, el, btn, PETS } = c;
  let rar = 4, mat = Items.MATS.length - 1;
  const row = (box, ...kids) => { const d = el('div', undefined, 'trow'); d.append(...kids); box.append(d); return d; };
  const select = (list, value, pick) => { const s = el('select'); list.forEach(([v, t]) => { const o = el('option', t); o.value = v; s.append(o); }); s.value = value; s.onchange = () => pick(s.value); return s; };
  const level = (box, label, value, apply) => { const i = el('input'); i.type = 'number'; i.min = 1; i.max = MAXLV; i.value = value;
    row(box, el('b', label), i, btn('Aplicar', () => apply(Math.max(1, Math.min(MAXLV, Math.round(+i.value) || 1))), 'primary')); };
  function open(){
    c.openModal('Modo teste', body => {
      const box = el('div', undefined, 'tbox'); body.append(box);
      level(box, `Nível do herói (1 a ${MAXLV})`, levelOf(data.xp).lv, n => { data.xp = xpFor(n); if (!c.changed()) open(); });
      const xp = data.petXp[data.petKind] || 0;
      level(box, `Nível de ${PETS[data.petKind]} (fase ${stageOf(xp) + 1} de ${STAGES.length})`, levelOf(xp).lv, n => { data.petXp[data.petKind] = xpFor(n); if (!c.changed()) open(); });
      row(box, el('b', 'Escolha o pet (só no teste)'));
      row(box, ...Object.entries(PETS).sort((a, b) => (b[0] === 'dragao') - (a[0] === 'dragao')).map(([k, nome]) => btn(nome, () => { data.petKind = k; if (!c.changed()) open(); }, k === data.petKind ? 'primary' : '')));
      row(box, ...STAGES.map((s, i) => btn(`Fase ${i + 1}`, () => { data.petXp[data.petKind] = xpFor(s.lv); if (!c.changed()) open(); }, i === stageOf(xp) ? 'primary' : '')));
      row(box, btn('Moedas e poções', () => { data.coins = 999999; data.potions = 5; data.bandages = 3; c.changed(); c.toast('Moedas e poções cheias'); }),
        btn('Tirar tudo', () => { data.equip = {}; c.changed(); c.toast('Sem equipamento'); }));
      row(box, el('b', 'Raridade'), select(Items.RARS.map((r, i) => [i, r.m]), rar, v => { rar = +v; open(); }), el('b', 'Material'), select(Items.MATS.map((m, i) => [i, m.nome]), mat, v => { mat = +v; open(); }));
      row(box, el('b', 'Níveis prontos'), ...[1, 10, 50, 99, 100, 101, 500, 1000, 5000].map(n => btn(String(n), () => { data.xp = xpFor(n); data.petXp[data.petKind] = xpFor(n); if (!c.changed()) open(); })));
      for (const [slot, title] of Object.entries(Items.SLOTS)){
        const d = el('details'); d.open = c.opened.has(slot); d.ontoggle = () => c.opened[d.open ? 'add' : 'delete'](slot); d.append(el('summary', title));
        const list = el('div', undefined, 'trow');
        for (const [base, B] of Object.entries(Items.BASES)) if (B.slot === slot) for (let v = 0; v < Items.variants(base); v++){
          const id = Items.key(base, mat, rar, v), it = Items.info(id); if (!it) continue;
          list.append(btn(it.nome, () => { data.equip[slot] = id; c.changed(); c.toast(`Equipado: ${it.nome}`); }, data.equip[slot] === id ? 'primary' : ''));
        }
        d.append(list); box.append(d);
      }
    }, false, true);
  }
  const b = el('button', 'TESTE', 'tbtest'); b.id = 'b-test'; b.onclick = open; document.querySelector('#hud .menu').prepend(b);
}
