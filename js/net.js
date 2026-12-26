// Jogadores ligados direto um no outro (sem banco de dados). Quem entra primeiro "segura a sala"
// e repassa as mensagens; se ele sair, outro assume sozinho.
// Só o anfitrião fala sobre monstros; e a posição de quem está longe é repassada bem menos.
const HOST_ONLY = new Set(['mob','mobs','hit']);   // mensagens que o anfitrião nunca repassa de um convidado
const NEAR = 90;
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const loadLib = () => window.Peer ? Promise.resolve() : new Promise((ok, fail) => { const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = fail; document.head.append(s); });

export function connect({ room, id:myId, onMessage, onLeave, onStatus }){
  const traffic = { up:0, down:0 }; let rates = { up:0, down:0 }, mine = null;
  const size = m => JSON.stringify(m).length;
  const put = (c, m) => { traffic.up += size(m); c.send(m); };
  // mensagem de movimento ('eu' sem a ficha) para quem está longe: no máximo uma por segundo
  function wanted(m, k){
    if (m.t !== 'eu' || m.look || !k.pos || !Number.isFinite(m.x)) return true;
    if (Math.hypot(m.x - k.pos.x, m.z - k.pos.z) < NEAR) return true;
    const now = Date.now(); k.far ||= new Map(); if (now - (k.far.get(m.from) || 0) < 1000) return false; k.far.set(m.from, now); return true;
  }
  // canal entupido (internet ruim): posição velha não vale a pena mandar
  const clogged = (c, m) => m.t === 'eu' && !m.look && c.dataChannel?.bufferedAmount > 65536;
  let peer = null, host = false, up = null, closed = false, lastHost = 0;
  const conns = new Map();   // só quem segura a sala usa: aparelho -> { c, id, seen }
  const retry = (ms = 800) => { if (closed) return; drop(); setTimeout(open, ms + Math.random()*1500); };
  function drop(){
    const old = peer; peer = null; up = null;
    for (const k of conns.values()) k.id && onLeave(k.id); conns.clear(); if (host === false) onLeave(null);
    try { old?.destroy(); } catch (e) {}
  }
  const make = id => new window.Peer(id, window.__peerOpts || {});
  function open(){
    if (closed) return;
    onStatus('ligando');
    const me = peer = make(room);
    me.on('open', () => { if (peer !== me) return; host = true; onStatus('sala'); });
    me.on('connection', c => {
      const k = { c, id:null, seen:Date.now() };
      c.on('open', () => { if (conns.size >= 15){ c.close(); return; } conns.set(c.peer, k); });
      c.on('data', m => { if (!m || typeof m !== 'object' || typeof m.from !== 'string') return;
        k.seen = Date.now(); k.id ||= m.from; m.from = k.id; traffic.down += size(m);   // ninguém troca de identidade no meio
        if (m.t === 'eu' && Number.isFinite(m.x) && Number.isFinite(m.z)) k.pos = { x:m.x, z:m.z };
        onMessage(m); if (HOST_ONLY.has(m.t)) return;
        for (const o of conns.values()) if (o !== k && o.c.open && (!m.to || o.id === m.to) && wanted(m, o) && !clogged(o.c, m)) put(o.c, m); });
      const gone = () => { if (conns.get(c.peer) !== k) return; conns.delete(c.peer); if (k.id){ onLeave(k.id); for (const o of conns.values()) o.c.open && put(o.c, { t:'tchau', from:k.id }); } };
      c.on('close', gone); c.on('error', gone);
    });
    me.on('error', e => {
      if (peer !== me) return;
      if (e.type === 'unavailable-id') join(); else if (e.type !== 'peer-unavailable'){ onStatus('sem'); retry(5000); }
    });
    me.on('disconnected', () => { if (peer === me) try { me.reconnect(); } catch (x) {} });
  }
  function join(){
    try { peer.destroy(); } catch (e) {}
    const me = peer = make(undefined); host = false;
    me.on('open', () => {
      if (peer !== me) return;
      const c = up = me.connect(room, { reliable:true });
      const giveUp = setTimeout(() => { if (peer === me && !c.open) retry(); }, 9000);
      c.on('open', () => { clearTimeout(giveUp); lastHost = Date.now(); onStatus('junto'); });
      c.on('data', m => { if (!m || typeof m !== 'object' || typeof m.from !== 'string') return; lastHost = Date.now(); traffic.down += size(m); onMessage(m); });
      c.on('close', () => { if (peer === me) retry(); });
    });
    me.on('error', () => { if (peer === me) retry(3000); });
  }
  // tira da sala quem sumiu sem avisar (aba fechada, celular bloqueado)
  const watch = setInterval(() => {
    const now = Date.now();
    if (host) for (const [key, k] of conns){ if (now - k.seen > 12000){ conns.delete(key); k.id && onLeave(k.id); try { k.c.close(); } catch (e) {} } }
    else if (up?.open && now - lastHost > 14000) retry();
  }, 3000);
  const meter = setInterval(() => { rates = { up:(traffic.up/2048).toFixed(1), down:(traffic.down/2048).toFixed(1) }; traffic.up = traffic.down = 0; }, 2000);
  addEventListener('pagehide', () => { try { peer?.destroy(); } catch (e) {} });
  // voltou do segundo plano: o celular costuma derrubar a ligação sem avisar
  addEventListener('visibilitychange', () => { if (document.hidden || closed) return; const now = Date.now();
    if (host){ for (const k of conns.values()) k.seen = now; }
    else if (up && !up.open) retry(300); else if (up){ lastHost = Math.min(lastHost, now - 9000); } });
  loadLib().then(open).catch(() => onStatus('sem'));
  return {
    send(m){
      if (m.t === 'eu') mine = m;
      if (host){ for (const k of conns.values()) k.c.open && (!m.to || k.id === m.to) && wanted(m, k) && !clogged(k.c, m) && put(k.c, m); }
      else if (up?.open && !clogged(up, m)) put(up, m);
    },
    stats:() => rates,
    close(){ closed = true; clearInterval(watch); clearInterval(meter); drop(); },
  };
}
