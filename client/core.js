import sodium from 'libsodium-wrappers-sumo';

export async function connect({ url, name, password, register, store, onChange = () => {}, onClose = () => {}, onCall = () => {} }) {
  await sodium.ready;
  const u = new URL(url);
  if (u.protocol !== 'wss:' && !(u.protocol === 'ws:' && ['localhost', '127.0.0.1'].includes(u.hostname))) throw Error('tls');
  if (password.length < 10) throw Error('short');
  const ws = new WebSocket(url), wait = new Map();
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(Error('net')); });
  let n = 0, chain = Promise.resolve(), ready;
  const loaded = new Promise(r => ready = r);
  const api = (op, data) => new Promise((ok, no) => {
    const rid = ++n; wait.set(rid, { ok, no });
    ws.send(JSON.stringify({ rid, op, ...data }));
  });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.push) { chain = chain.then(() => loaded).then(() => receive(m)).catch(console.error); return; }
    const w = wait.get(m.rid); wait.delete(m.rid);
    if (w) m.error ? w.no(Error(m.error)) : w.ok(m);
  };
  ws.onclose = ev => { wait.forEach(w => w.no(Error('net'))); onClose(ev.code); };
  const b64 = x => sodium.to_base64(x), un = s => sodium.from_base64(s);
  const salt = register ? b64(sodium.randombytes_buf(16)) : (await api('salt', { name })).salt;
  const master = sodium.crypto_pwhash(32, password, un(salt), 3, 64 * 1024 * 1024, sodium.crypto_pwhash_ALG_ARGON2ID13);
  const sub = i => sodium.crypto_kdf_derive_from_key(32, i, 'noriapp_', master);
  const vault = sub(2), keys = sodium.crypto_box_seed_keypair(sub(3));
  await api(register ? 'register' : 'login', { name, salt, auth: b64(sub(1)), pub: b64(keys.publicKey) });

  const slot = `nori:${url}:${name}`, saved = store.get(slot);
  let state = { chats: {}, seen: [] };
  if (saved) { const x = un(saved); state = JSON.parse(sodium.to_string(sodium.crypto_secretbox_open_easy(x.slice(24), x.slice(0, 24), vault))); }
  const save = () => {
    const nonce = sodium.randombytes_buf(24);
    store.set(slot, b64(new Uint8Array([...nonce, ...sodium.crypto_secretbox_easy(JSON.stringify(state), nonce, vault)])));
    onChange();
  };
  async function add(peer) {
    if (peer === name) throw Error('self');
    if (!Object.hasOwn(state.chats, peer)) {
      const { pub } = await api('info', { name: peer });
      state.chats[peer] ??= { pub, msgs: [] }; save();
    }
    return state.chats[peer];
  }
  async function receive(m) {
    const chat = await add(m.from), tag = m.from + ':' + m.id;
    if (!chat.blocked && !state.seen.includes(tag)) {
      let p;
      try {
        const x = un(m.body);
        p = JSON.parse(sodium.to_string(sodium.crypto_box_open_easy(x.slice(24), x.slice(0, 24), un(chat.pub), keys.privateKey)));
      } catch { chat.warn = true; return save(); }
      if (p.from !== m.from || p.to !== name || p.id !== m.id) return;
      if (p.type === 'delete') chat.msgs = [];
      else if (p.type === 'call') { if (Math.abs(Date.now() - p.ts) < 120000) onCall(m.from, JSON.parse(p.text)); }
      else { chat.msgs.push({ text: String(p.text), ts: p.ts }); chat.hidden = false; }
      state.seen = [...state.seen, tag].slice(-5000); save();
    }
    await api('ack', { from: m.from, id: m.id });
  }
  async function post(to, type, text) {
    const chat = await add(to), id = b64(sodium.randombytes_buf(16)), ts = Date.now(), nonce = sodium.randombytes_buf(24);
    const box = sodium.crypto_box_easy(JSON.stringify({ id, from: name, to, ts, type, text }), nonce, un(chat.pub), keys.privateKey);
    await api('send', { id, to, body: b64(new Uint8Array([...nonce, ...box])) });
    return { chat, ts };
  }
  save(); ready();
  return {
    name, add, chats: () => state.chats, close: () => ws.close(),
    info: peer => api('info', { name: peer }),
    profile: profile => api('profile', { profile }),
    signal: (to, data) => post(to, 'call', JSON.stringify(data)),
    async send(to, text) { const { chat, ts } = await post(to, 'text', text); chat.msgs.push({ text, ts, mine: true }); save(); },
    async remove(peer, both) { if (both) await post(peer, 'delete'); state.chats[peer].msgs = []; state.chats[peer].hidden = true; save(); },
    toggle(peer, k) { state.chats[peer][k] = !state.chats[peer][k]; save(); },
    safety(peer) {
      const [a, b] = [b64(keys.publicKey), state.chats[peer].pub].sort();
      return sodium.to_hex(sodium.crypto_generichash(30, a + b)).match(/.{5}/g).join(' ');
    },
  };
}
