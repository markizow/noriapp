import { connect } from './core.js';
const L = {
  ru: 'Чаты|Настройки|Контакты|Поиск|Добавить контакт|Имя пользователя|Пароль (от 10 знаков)|Адрес сервера|Войти|Регистрация|Пароль восстановить нельзя|Сообщение|Отправить|Закрепить|Заблокировать|Удалить чат|Удалить у себя|Удалить у обоих|Отмена|Выйти|Код безопасности|Не удалось расшифровать: проверьте собеседника|Ошибка|Добавить|Без forward secrecy: не для критичных секретов|Сменить язык|Повторите пароль|Пароли не совпадают|Неверное имя или пароль|Это имя занято|Имя: 3–32 символа, a–z, 0–9, _|Пароль слишком короткий|Нет соединения|Слишком много попыток, подождите минуту|Такого пользователя нет|Выберите, с кем хотите поболтать <3|Доступно обновление|Обновить|У вас последняя версия|Позвонить|Поиск в чате|в сети|не в сети|Мой профиль|Никнейм|О себе|День рождения|Аватар|Сохранить|В контакты|Убрать из контактов|Отметить проверенным|✓ Проверен|Очистить чат|Принять|Завершить|Звонок',
  be: 'Чаты|Налады|Кантакты|Пошук|Дадаць кантакт|Імя карыстальніка|Пароль (ад 10 знакаў)|Адрас сервера|Увайсці|Рэгістрацыя|Пароль аднавіць нельга|Паведамленне|Даслаць|Замацаваць|Заблакіраваць|Выдаліць чат|Выдаліць у сябе|Выдаліць у абодвух|Скасаваць|Выйсці|Код бяспекі|Не ўдалося расшыфраваць: праверце суразмоўцу|Памылка|Дадаць|Без forward secrecy: не для крытычных сакрэтаў|Змяніць мову|Паўтарыце пароль|Паролі не супадаюць|Няправільнае імя ці пароль|Гэта імя занята|Імя: 3–32 сімвалы, a–z, 0–9, _|Пароль занадта кароткі|Няма злучэння|Занадта шмат спроб, пачакайце хвіліну|Такога карыстальніка няма|Выберыце, з кім хочаце пагаварыць <3|Даступна абнаўленне|Абнавіць|У вас апошняя версія|Патэлефанаваць|Пошук у чаце|у сетцы|не ў сетцы|Мой профіль|Нікнэйм|Пра сябе|Дзень нараджэння|Аватар|Захаваць|У кантакты|Прыбраць з кантактаў|Пазначыць правераным|✓ Правераны|Ачысціць чат|Прыняць|Завяршыць|Званок',
  en: 'Chats|Settings|Contacts|Search|Add contact|Username|Password (10+ characters)|Server address|Sign in|Register|The password cannot be recovered|Message|Send|Pin|Block|Delete chat|Delete for me|Delete for both|Cancel|Sign out|Safety number|Cannot decrypt: verify this contact|Error|Add|No forward secrecy: not for critical secrets|Change language|Repeat password|Passwords do not match|Wrong name or password|This name is taken|Name: 3–32 characters, a–z, 0–9, _|Password is too short|No connection|Too many attempts, wait a minute|No such user|Choose who you want to chat with <3|Update available|Update|You are up to date|Call|Search in chat|online|offline|My profile|Nickname|About|Birthday|Avatar|Save|Add to contacts|Remove from contacts|Mark as verified|✓ Verified|Clear chat|Accept|End|Call',
};
const K = 'chats settings contacts search addc user pass server login reg lost msg send pin block del me both cancel out safety warn err add nofs lchange rep mism auth taken name short net rate nouser pick upd doupd latest call find online offline me nick bio bday ava save addct rmct verify verified clear accept end ring'.split(' ');
let lang = localStorage.lang || '', app, tab = 'chats', cur, t, drafts = {};
const $ = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter(Boolean)); return e;
};
const btn = (text, onclick, className = '') => $('button', { textContent: text, onclick, className });
const root = document.getElementById('root');
const CODES = 'auth taken name short net rate nouser mism'.split(' ');
const fail = e => alertBox(CODES.includes(e.message) ? t[e.message] : `${t.err}: ${e.message}`);
const server = new URLSearchParams(location.search).get('server');
const close = () => document.querySelectorAll('.veil,.menu').forEach(e => e.remove());
function modal(...kids) {
  close();
  root.append($('div', { className: 'veil', onmousedown: e => e.target.className === 'veil' && close() }, $('div', { className: 'modal' }, kids)));
}
const alertBox = s => modal($('p', { textContent: s }), btn('OK', close));
const langs = () => $('div', { className: 'row' }, Object.keys(L).map(l => btn(l.toUpperCase(), () => { localStorage.lang = lang = l; render(); })));

function language() {
  return $('div', { className: 'card' }, $('h1', { textContent: 'Nori' }),
    [['ru', 'Русский'], ['be', 'Беларуская'], ['en', 'English']].map(([l, n]) => btn(n, () => { localStorage.lang = lang = l; render(); })));
}
function login() {
  let reg = false;
  const user = $('input', { placeholder: t.user }), pass = $('input', { placeholder: t.pass, type: 'password' });
  const rep = $('input', { placeholder: t.rep, type: 'password', hidden: true });
  const note = $('small', { textContent: t.lost, hidden: true });
  const go = async () => {
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      if (reg && pass.value !== rep.value) throw Error('mism');
      await open(user.value.trim().toLowerCase(), pass.value, reg);
      render();
    } catch (e) { submit.disabled = false; fail(e); }
  };
  const submit = btn(t.login, go, 'main');
  const mode = r => { reg = r; rep.hidden = note.hidden = !r; submit.textContent = r ? t.reg : t.login; tabs.forEach((x, i) => x.className = i === +r ? 'on' : ''); };
  const tabs = [btn(t.login, () => mode(false), 'on'), btn(t.reg, () => mode(true))];
  return $('div', { className: 'card', onkeydown: e => e.key === 'Enter' && e.target.tagName === 'INPUT' && go() },
    $('h1', { textContent: 'Nori' }), $('div', { className: 'row seg' }, tabs), user, pass, rep, note, submit,
    $('small', { textContent: t.nofs }), btn(t.lchange, () => { lang = ''; render(); }, 'link'));
}
let creds, offline, finding = null, call, pc, stream, upd = {};
const infos = {}, audio = new Audio(); audio.autoplay = true;
async function open(name, password, register) {
  let live = false;
  const next = await connect({ url: server, name, password, register,
    store: { get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) },
    onChange: () => app && render(), onCall,
    onClose: code => live && lost(code) });
  live = true; offline = false; app = next; creds = { name, password }; refresh(name);
}
function lost(code) {
  endCall(false);
  if (!creds || code === 4000) { creds = app = cur = undefined; offline = false; drafts = {}; close(); return render(); }
  offline = true; render();
  const retry = () => creds && open(creds.name, creds.password).then(render, () => setTimeout(retry, 3000));
  setTimeout(retry, 3000);
}
async function refresh(name) {
  if (!app || offline || !name) return;
  try { const i = await app.info(name); if (JSON.stringify(i) !== JSON.stringify(infos[name])) { infos[name] = i; render(); } } catch {}
}
setInterval(() => refresh(cur), 15000);
const nick = n => infos[n]?.profile.nick || n;
const av = n => {
  const src = infos[n]?.profile.avatar;
  return src?.startsWith('data:image/jpeg;base64,') ? $('img', { className: 'av', src }) : $('i', { className: 'av', textContent: nick(n)[0].toUpperCase() });
};
const pick = n => { app.chats()[n].hidden = false; cur = n; finding = null; render(); refresh(n); };

/* Звонки: SDP идёт внутри E2EE-сообщений, поэтому отпечатки DTLS нельзя подменить на сервере */
async function peerFor() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  stream.getTracks().forEach(x => pc.addTrack(x, stream));
  pc.ontrack = e => audio.srcObject = e.streams[0];
  pc.onconnectionstatechange = () => ['failed', 'closed'].includes(pc?.connectionState) && endCall(false);
}
async function sdp() {
  await pc.setLocalDescription();
  if (pc.iceGatheringState !== 'complete') await new Promise(r => { pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); setTimeout(r, 3000); });
  return pc.localDescription.sdp;
}
async function startCall(name) {
  if (call) return;
  const mine = call = { name, id: crypto.randomUUID(), state: 'out' }; render();
  try { await peerFor(); const offer = await sdp(); if (call === mine) await app.signal(name, { k: 'offer', id: mine.id, sdp: offer }); } catch (e) { endCall(); fail(e); }
}
async function accept() {
  try {
    call.state = 'on'; render(); await peerFor();
    await pc.setRemoteDescription({ type: 'offer', sdp: call.sdp });
    await app.signal(call.name, { k: 'answer', id: call.id, sdp: await sdp() });
  } catch (e) { endCall(); fail(e); }
}
function onCall(from, d) {
  if (d.k === 'offer') {
    if (call) return app.signal(from, { k: 'end', id: d.id }).catch(() => {});
    call = { name: from, id: d.id, sdp: d.sdp, state: 'in' }; refresh(from);
  } else if (call?.id !== d.id || call.name !== from) return;
  else if (d.k === 'answer') { call.state = 'on'; pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).catch(() => endCall()); }
  else endCall(false);
  render();
}
function endCall(tell = true) {
  if (!call) return;
  if (tell && app) app.signal(call.name, { k: 'end', id: call.id }).catch(() => {});
  stream?.getTracks().forEach(x => x.stop()); pc?.close(); pc = stream = call = undefined; render();
}

function addContact() {
  const i = $('input', { placeholder: t.user });
  modal($('b', { textContent: t.addc }), i, btn(t.add, async () => {
    try {
      const name = i.value.trim().toLowerCase(), c = await app.add(name);
      if (!c.contact) app.toggle(name, 'contact');
      tab = 'chats'; close(); pick(name);
    } catch (e) { fail(e); }
  }), btn(t.cancel, close));
  i.focus();
}
function menu(ev, name) {
  ev.preventDefault(); close();
  const del = both => app.remove(name, both).then(() => { cur = undefined; close(); render(); }, fail);
  const m = $('div', { className: 'menu' },
    btn(t.pin, () => { close(); app.toggle(name, 'pinned'); }),
    btn(t.block, () => { close(); app.toggle(name, 'blocked'); }),
    btn(t.del, () => modal($('b', { textContent: name }), btn(t.me, () => del(false)), btn(t.both, () => del(true)), btn(t.cancel, close))));
  Object.assign(m.style, { left: Math.min(ev.clientX, innerWidth - 230) + 'px', top: Math.min(ev.clientY, innerHeight - 180) + 'px' });
  root.append(m);
}
function about(name) {
  const c = app.chats()[name], p = infos[name]?.profile || {};
  const flip = k => () => { app.toggle(name, k); about(name); };
  modal(av(name), $('b', { textContent: nick(name) }), $('small', { textContent: '@' + name }),
    p.bio && $('p', { textContent: p.bio }), p.birthday && $('small', { textContent: `${t.bday}: ${p.birthday}` }),
    $('small', { textContent: `${t.safety}: ${app.safety(name)}` }),
    btn(c.contact ? t.rmct : t.addct, flip('contact')), btn(c.verified ? t.verified : t.verify, flip('verified')),
    btn((c.blocked ? '⛔ ' : '') + t.block, flip('blocked')),
    btn(t.clear, () => app.remove(name, false).then(() => { c.hidden = false; close(); render(); }, fail)), btn(t.cancel, close));
}
async function myProfile() {
  const p = (await app.info(app.name)).profile;
  const field = (k, ph, type = 'text') => $('input', { placeholder: ph, value: p[k] || '', type, maxLength: k === 'nick' ? 40 : 200 });
  const nickIn = field('nick', t.nick), bio = field('bio', t.bio), bday = field('birthday', t.bday, 'date');
  const file = $('input', { type: 'file', accept: 'image/*', onchange: async () => {
    const img = await createImageBitmap(file.files[0]), s = Math.min(img.width, img.height);
    const c = $('canvas', { width: 96, height: 96 });
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96);
    p.avatar = c.toDataURL('image/jpeg', .8);
  } });
  modal($('b', { textContent: t.me }), nickIn, bio, $('small', { textContent: t.bday }), bday, $('small', { textContent: t.ava }), file,
    btn(t.save, () => app.profile({ nick: nickIn.value, bio: bio.value, birthday: bday.value, avatar: p.avatar }).then(() => { close(); refresh(app.name); }, fail), 'main'),
    btn(t.cancel, close));
}
function side() {
  const all = Object.entries(app.chats()).filter(([, c]) => tab === 'contacts' ? c.contact : !c.hidden).sort((a, b) => !!b[1].pinned - !!a[1].pinned);
  const rows = all.map(([n, c]) => {
    if (!infos[n]) { infos[n] = { profile: {} }; refresh(n); }
    return $('button', { className: n === cur ? 'on' : '', title: n, onclick: () => pick(n), oncontextmenu: e => menu(e, n) },
      av(n), $('span', { textContent: nick(n) }), c.pinned && '📌', c.blocked && '⛔');
  });
  const search = $('input', { id: 'search', placeholder: t.search, oninput: () => rows.forEach(r => r.hidden = !(r.title + ' ' + r.textContent).toLowerCase().includes(search.value.toLowerCase())) });
  return $('aside', { className: 'side' },
    offline && $('small', { textContent: t.net + '…' }),
    tab === 'settings' ? [$('b', { textContent: nick(app.name) }), btn(t.me, () => myProfile().catch(fail)), langs(),
        btn(t.out, () => { endCall(); creds = undefined; app.close(); }), $('small', { textContent: 'Nori ' + (upd.version || '') })]
      : [$('div', { className: 'row' }, search, btn('+', addContact)), $('div', { className: 'list' }, rows)],
    $('nav', { className: 'row dock' }, ['chats', 'settings', 'contacts'].map(k => btn(t[k], () => { tab = k; render(); }, tab === k ? 'on' : ''))));
}
function welcome() {
  return $('div', { className: 'empty' }, $('p', { textContent: t.pick }),
    upd.next ? [$('b', { textContent: `${t.upd}: Nori ${upd.next}` }), $('small', { textContent: upd.notes || '' }),
      btn(upd.percent === undefined ? t.doupd : upd.percent + '%', () => { if (upd.percent === undefined) { upd.percent = 0; render(); window.nori.install().catch(fail); } }, 'main'),
      upd.error && $('small', { textContent: t.err })]
      : upd.checked && $('small', { textContent: t.latest }),
    $('small', { textContent: 'Nori ' + (upd.version || '') }));
}
function chat() {
  const c = cur && app.chats()[cur];
  if (!c) return $('main', {}, welcome());
  const name = cur;
  const input = $('input', { id: 'composer', placeholder: t.msg, value: drafts[name] || '', maxLength: 4000, oninput: () => drafts[name] = input.value });
  const send = async () => {
    const text = input.value.trim(); if (!text || c.blocked) return;
    drafts[name] = input.value = '';
    try { await app.send(name, text); } catch (e) { drafts[name] = text; render(); fail(e); }
  };
  input.onkeydown = e => e.key === 'Enter' && !e.isComposing && send();
  const bubbles = c.msgs.map(m => $('p', { className: m.mine ? 'mine' : '', textContent: m.text }));
  const filter = () => bubbles.forEach(b => b.hidden = !!finding && !b.textContent.toLowerCase().includes(finding.toLowerCase()));
  const find = $('input', { id: 'find', placeholder: t.find, value: finding || '', oninput: () => { finding = find.value; filter(); } });
  filter();
  return $('main', {},
    $('header', {}, $('button', { className: 'who', onclick: () => about(name) }, av(name),
        $('span', {}, $('b', { textContent: nick(name) + (c.verified ? ' ✓' : '') }), $('small', { textContent: infos[name]?.online ? t.online : t.offline }))),
      btn('📞 ' + t.call, () => !c.blocked && infos[name]?.online && startCall(name)),
      btn('🔍', () => { finding = finding === null ? '' : null; render(); document.getElementById('find')?.focus(); })),
    finding !== null && find,
    c.warn && $('p', { textContent: '⚠ ' + t.warn }),
    $('div', { className: 'msgs' }, bubbles),
    $('div', { className: 'row' }, input, btn(t.send, send, 'main')));
}
function callBar() {
  return call && $('div', { className: 'call' }, $('b', { textContent: `${t.ring}: ${nick(call.name)}${call.state === 'on' ? '' : '…'}` }),
    call.state === 'in' && btn(t.accept, accept, 'main'), btn(t.end, () => endCall()));
}
function render() {
  t = Object.fromEntries(L[lang || 'ru'].split('|').map((v, i) => [K[i], v]));
  const focus = document.activeElement?.id;
  const keep = app ? [...root.querySelectorAll('.veil')] : [];
  root.replaceChildren(...[...(app ? [side(), chat()] : [lang ? login() : language()]), callBar(), ...keep].filter(Boolean));
  const box = root.querySelector('.msgs'); if (box) box.scrollTop = box.scrollHeight;
  if (focus) document.getElementById(focus)?.focus();
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.querySelector('.veil,.menu')) return close();
  if (app) { cur = undefined; render(); }
});
addEventListener('mousedown', e => !e.target.closest('.menu') && document.querySelector('.menu')?.remove());
addEventListener('contextmenu', e => e.preventDefault());
const onUpd = v => { upd = v; if (app) render(); };
window.nori?.get().then(onUpd); window.nori?.on(onUpd);
render();
