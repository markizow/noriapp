import http from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import { WebSocketServer } from 'ws';

// DATABASE_URL → PostgreSQL, иначе локальный файл SQLite
async function openDb(file) {
  let q;
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    pool.on('error', console.error);
    q = (s, ...p) => { let i = 0; return pool.query(s.replace(/\?/g, () => '$' + ++i), p); };
  } else {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(file);
    q = async (s, ...p) => { const st = db.prepare(s); return s.startsWith('select') ? { rows: st.all(...p) } : { rowCount: st.run(...p).changes }; };
  }
  await q('create table if not exists users_v2(name text primary key, salt text, pepper text, hash text, pub text, profile text)');
  await q('create table if not exists queue_v2(sender text, id text, recipient text, body text, at bigint, primary key(sender,id,recipient))');
  return q;
}
// Шифрование данных в базе (AES-256-GCM). Ключ задаётся только в переменных сервера, не в коде.
const KEY = process.env.DATA_KEY && createHash('sha256').update(process.env.DATA_KEY).digest();
function enc(text, aad) {
  if (!KEY) return text;
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', KEY, iv);
  c.setAAD(Buffer.from(aad));
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return 'enc1:' + Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
// старые незашифрованные записи читаются как есть; при неверном ключе → null
function dec(text, aad) {
  if (!text.startsWith('enc1:')) return text;
  try {
    const b = Buffer.from(text.slice(5), 'base64'), d = createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12), { authTagLength: 16 });
    d.setAAD(Buffer.from(aad)); d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString();
  } catch { console.error('decrypt failed: check DATA_KEY'); return null; }
}
const hash = (auth, pepper) => scryptSync(auth, pepper, 32).toString('base64');
const clean = p => ({
  nick: String(p?.nick || '').slice(0, 40), bio: String(p?.bio || '').slice(0, 200), birthday: String(p?.birthday || '').slice(0, 10),
  avatar: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,20000}$/.test(p?.avatar) ? p.avatar : '',
});

export function start(port = 8080, file = 'nori.db', host) {
  if (process.env.DATABASE_URL && String(process.env.DATA_KEY || '').length < 32) throw Error('Задайте DATA_KEY (не короче 32 символов) в переменных сервера');
  const ready = openDb(file);
  ready.catch(e => { console.error(e); process.exitCode = 1; });
  const q = async (...a) => (await ready)(...a);
  const one = async (...a) => (await q(...a)).rows[0];
  const user = n => one('select * from users_v2 where name=?', n);
  const online = new Map(), hits = new Map();
  const push = (ws, m) => ws.send(JSON.stringify({ push: 'msg', from: m.sender, id: m.id, body: m.body }));
  const stored = x => { const body = dec(x.body, 'msg:' + x.recipient); if (body !== null) push(online.get(x.recipient), { ...x, body }); };
  // /health не трогает базу, чтобы пинг не будил Neon
  const server = http.createServer((req, res) => res.end('ok'));
  const wss = new WebSocketServer({ server, maxPayload: 65536 });
  const timers = [
    setInterval(() => hits.clear(), 60000),
    setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 30000),
  ];
  server.on('close', () => timers.forEach(clearInterval));
  wss.on('connection', (ws, req) => {
    const h = req.headers;
    const ip = process.env.TRUST_PROXY ? String(h['cf-connecting-ip'] || h['x-forwarded-for']).split(',')[0] : req.socket.remoteAddress;
    let me, chain = Promise.resolve();
    ws.alive = true;
    ws.on('pong', () => ws.alive = true);
    ws.on('error', () => ws.close());
    ws.on('close', () => { if (online.get(me) === ws) online.delete(me); });
    async function handle(data) {
      let m = {};
      const reply = o => ws.send(JSON.stringify({ rid: m.rid, ...o }));
      try {
        m = JSON.parse(data);
        if (['salt', 'register', 'login'].includes(m.op)) {
          hits.set(ip, (hits.get(ip) || 0) + 1);
          if (hits.get(ip) > 30) return reply({ error: 'rate' });
          if (!/^[a-z0-9_]{3,32}$/.test(m.name)) return reply({ error: 'name' });
          const u = await user(m.name);
          if (m.op === 'salt') return reply(u ? { salt: u.salt } : { error: 'auth' });
          if (typeof m.auth !== 'string') return reply({ error: 'bad' });
          if (m.op === 'register') {
            if (u) return reply({ error: 'taken' });
            const pepper = randomBytes(16).toString('base64');
            await q('insert into users_v2 values(?,?,?,?,?,?)', m.name, m.salt, pepper, hash(m.auth, pepper), m.pub, '{}');
          } else if (!u || !timingSafeEqual(Buffer.from(hash(m.auth, u.pepper)), Buffer.from(u.hash))) return reply({ error: 'auth' });
          online.get(m.name)?.close(4000);
          me = m.name; online.set(me, ws); reply({});
          return (await q('select * from queue_v2 where recipient=? order by at', me)).rows.forEach(stored);
        }
        if (!me || online.get(me) !== ws) return reply({ error: 'auth' });
        if (m.op === 'info') {
          const u = await user(m.name);
          return reply(u ? { pub: u.pub, profile: JSON.parse(dec(u.profile, 'profile:' + m.name) || '{}'), online: online.has(m.name) } : { error: 'nouser' });
        }
        if (m.op === 'profile') await q('update users_v2 set profile=? where name=?', enc(JSON.stringify(clean(m.profile)), 'profile:' + me), me);
        if (m.op === 'send') {
          if (String(m.body).length > 40000 || String(m.id).length > 40) return reply({ error: 'bad' });
          if (!await user(m.to)) return reply({ error: 'nouser' });
          if (Number((await one('select count(*) c from queue_v2 where sender=? and recipient=?', me, m.to)).c) >= 500) return reply({ error: 'full' });
          const r = await q('insert into queue_v2 values(?,?,?,?,?) on conflict do nothing', me, m.id, m.to, enc(String(m.body), 'msg:' + m.to), Date.now());
          const peer = online.get(m.to);
          if (r.rowCount && peer) push(peer, { sender: me, id: m.id, body: m.body });
        }
        if (m.op === 'ack') await q('delete from queue_v2 where recipient=? and sender=? and id=?', me, m.from, m.id);
        reply({});
      } catch (e) { console.error(e.message); reply({ error: 'bad' }); }
    }
    ws.on('message', d => chain = chain.then(() => handle(d)).catch(console.error));
  });
  server.listen(port, host);
  return server;
}
if (process.argv[1]?.endsWith('server.js')) start(Number(process.env.PORT || 8080), process.env.DB || 'nori.db');
