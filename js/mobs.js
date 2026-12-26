// Quem segura a sala é a autoridade dos monstros: vida, morte e hora de voltar. Só lógica, sem nada de 3D.
// spec(id) devolve { x, z, hp } do monstro, calculado aqui (nunca se aceita a vida máxima que veio de fora).
export function createMobs({ spec, respawn, now = () => Date.now() }){
  const reg = new Map();   // id -> { hp, max, until, owner, hitAt, by:Map(jogador -> quando), x, z }
  const rate = new Map();  // jogador -> { t, n }
  const state = (id, m) => ({ id, hp:Math.ceil(m.hp), left:m.until ? Math.max(0, m.until - now()) : 0, owner:m.owner || '' });
  function fresh(id){ const s = spec(id); if (!s) return null; const m = { hp:s.hp, max:s.hp, until:0, owner:'', hitAt:0, by:new Map(), x:s.x, z:s.z }; reg.set(id, m); return m; }
  return {
    // mortes que já estavam salvas neste aparelho
    load(slain){ reg.clear(); for (const [id, until] of Object.entries(slain || {})) if (until > now()){ const m = fresh(id); if (m){ m.hp = 0; m.until = Math.min(until, now() + respawn); } } },
    // who = { id, x, z, lv, me }. Devolve null se o golpe não vale. me = o próprio anfitrião, sem limites (como no jogo sozinho)
    hit(id, dmg, who){
      if (typeof id !== 'string' || id.length > 40 || !Number.isFinite(dmg) || dmg <= 0) return null;
      const t = now(), r = rate.get(who.id) || { t, n:0 }; if (t - r.t > 1000){ r.t = t; r.n = 0; } rate.set(who.id, r); if (++r.n > 40 && !who.me) return null;
      let m = reg.get(id);
      if (m?.until){ if (m.until > t) return null; reg.delete(id); m = null; }
      m ||= fresh(id); if (!m) return null;
      if (!who.me && Math.hypot(who.x - m.x, who.z - m.z) > 70) return null;          // longe demais para ter acertado
      const lv = Math.min(100, Math.max(1, who.lv || 1));
      m.hp -= who.me ? dmg : Math.min(dmg, Math.max(500 + lv*60, m.max*.4)); m.hitAt = t; m.by.set(who.id, t);   // teto por golpe
      if (!m.owner || t - (m.by.get(m.owner) || 0) > 6000) m.owner = who.id;
      if (m.hp > 0) return state(id, m);
      m.hp = 0; m.until = t + respawn;
      const by = [...m.by].filter(([, at]) => t - at < 30000).map(([p]) => p);
      return Object.assign(state(id, m), { by });
    },
    // chamar de vez em quando: devolve o que mudou (voltou à vida ou se curou)
    tick(){
      const out = [], t = now();
      for (const [id, m] of reg){
        if (m.until){ if (m.until <= t){ reg.delete(id); out.push({ id, hp:m.max, left:0, owner:'' }); } }
        else if (t - m.hitAt > 10000){ reg.delete(id); out.push({ id, hp:m.max, left:0, owner:'' }); }
      }
      return out;
    },
    drop(player){ for (const m of reg.values()){ if (m.owner === player) m.owner = ''; } rate.delete(player); },
    snapshot(){ return [...reg].slice(0, 400).map(([id, m]) => [id, Math.ceil(m.hp), m.until ? Math.max(0, m.until - now()) : 0]); },
    where:id => reg.get(id),
  };
}
