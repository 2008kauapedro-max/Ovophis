// Jogadores ligados direto um no outro (sem banco de dados). Quem entra primeiro "segura a sala"
// e repassa as mensagens; se ele sair, outro assume sozinho.
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const loadLib = () => window.Peer ? Promise.resolve() : new Promise((ok, fail) => { const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = fail; document.head.append(s); });

export function connect({ room, id:myId, onMessage, onLeave, onStatus }){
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
        k.seen = Date.now(); k.id ||= m.from; m.from = k.id;   // ninguém troca de identidade no meio
        onMessage(m); for (const o of conns.values()) if (o !== k && o.c.open && (!m.to || o.id === m.to)) o.c.send(m); });
      const gone = () => { if (conns.get(c.peer) !== k) return; conns.delete(c.peer); if (k.id){ onLeave(k.id); for (const o of conns.values()) o.c.open && o.c.send({ t:'tchau', from:k.id }); } };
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
      c.on('data', m => { if (!m || typeof m !== 'object' || typeof m.from !== 'string') return; lastHost = Date.now(); onMessage(m); });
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
  addEventListener('pagehide', () => { try { peer?.destroy(); } catch (e) {} });
  loadLib().then(open).catch(() => onStatus('sem'));
  return {
    send(m){ if (host){ for (const k of conns.values()) k.c.open && (!m.to || k.id === m.to) && k.c.send(m); } else if (up?.open) up.send(m); },
    close(){ closed = true; clearInterval(watch); drop(); },
  };
}
