/* ===== v11: online.js — sinkron member, login host (emoji), dashboard host, notifikasi ===== */
(() => {
'use strict';
const EMO = ['🌸','🌙','⭐','🔥','💖','🍙','🦊','🐱','🍓','🎐','🐼','🦋','🍡','🐰','🐜','🍵'];
const HK = 'ss-host';
let isHost = false, started = false, noServer = false, gone = false;

/* ---------- util ---------- */
const API = async (p, b, tok) => {
  const r = await fetch('/api/' + p, { method: 'POST', keepalive: !!(b && b.keep), headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(b) });
  let j = {}; try { j = await r.json(); } catch (e) { /* bukan JSON (mis. halaman 404) */ }
  return { s: r.status, j };
};
const dn = s => Date.parse(s + 'T00:00:00Z') / 864e5;
const gapOf = last => last ? Math.round(dn(day()) - dn(last)) : null;
const ago = ms => { const s = Math.max(0, Math.floor(ms / 1000)); if (s < 60) return 'baru saja'; const m = Math.floor(s / 60); if (m < 60) return m + ' menit lalu'; const h = Math.floor(m / 60); if (h < 24) return h + ' jam lalu'; return Math.floor(h / 24) + ' hari lalu'; };
const u8 = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* abaikan */ } };
const $$ = (s, r = document) => r.querySelector(s);

const swReg = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 5000))]);
async function pushSub() {
  const reg = await swReg();
  const k = await API('sync', { a: 'key' });
  if (!k.j.pub) throw new Error('kunci');
  const key = u8(k.j.pub);
  let sub = await reg.pushManager.getSubscription();
  if (sub) { const cur = sub.options && sub.options.applicationServerKey; if (!cur || !same(new Uint8Array(cur), key)) { await sub.unsubscribe(); sub = null; } }
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}
const pushHint = () => isIos() && !stand() ? 'Di iPhone: pasang dulu ke Layar Utama (Bagikan ⬆️ → Tambah ke Layar Utama), lalu buka dari ikonnya.' : 'Browser ini belum mendukung notifikasi latar belakang.';
const localNotify = (title, body, tag) => {
  try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker)
    navigator.serviceWorker.getRegistration().then(r => r && r.showNotification(title, { body, icon: 'icon-192.png', tag, data: { url: './index.html' } })); } catch (e) { /* abaikan */ }
};

/* ---------- CSS ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
#hbtn{background:none;box-shadow:none;color:var(--fg);opacity:.75;font-size:.85rem;padding:8px 14px;margin:6px 0 0;border:1px dashed #ffffff55}
#hbtn:hover,#hbtn:focus-visible{opacity:1}
#ihint{font-size:.78rem;opacity:.75;margin:6px 16px 0;text-align:center}
#ol,#hv{position:fixed;inset:0;overflow:auto;-webkit-overflow-scrolling:touch}
#ol{z-index:32;background:#0009;display:flex;align-items:center;justify-content:center;padding:12px;backdrop-filter:blur(6px)}
#ol[hidden],#hv[hidden]{display:none}
.oc{width:min(360px,100%);background:var(--bg);border:2px solid var(--ac);border-radius:26px;padding:18px 16px;text-align:center;box-shadow:0 20px 50px #000a}
.oc h2{margin:0 0 4px}.oc p{margin:6px 0;font-size:.9rem}
#ods{font-size:1.5rem;letter-spacing:6px;min-height:2.2rem;color:var(--gold)}
#opd{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}
#opd button{margin:0;padding:12px 0;font-size:1.7rem;background:var(--card);color:var(--fg);border:2px solid var(--ac);border-radius:16px;box-shadow:none}
#opd button:active{transform:scale(.92)}
#olm{min-height:1.3em;color:var(--gold);font-weight:800}
.or{display:flex;gap:8px;justify-content:center}.or button,.oc .ox{margin:4px}
.oc .ox{background:none;box-shadow:none;color:var(--fg);opacity:.8}
#hv{z-index:19;background:var(--bg);color:var(--fg);padding:calc(env(safe-area-inset-top,0px) + 8px) 12px calc(24px + env(safe-area-inset-bottom,0px))}
#hv .hd{display:flex;align-items:center;gap:6px;position:sticky;top:0;background:var(--bg);padding:6px 0;z-index:2}
#hv .hd b{flex:1;font:400 1.2rem 'Mochiy Pop One',sans-serif;color:var(--gold)}
#hv .hd button{margin:0;padding:8px 11px;font-size:1rem;box-shadow:none;background:var(--card);color:var(--fg);border:1px solid #ffffff30}
#hv .w{max-width:640px;margin:0 auto}
.mc{background:var(--card);border:1px solid #ffffff24;border-radius:20px;padding:12px 14px;margin:10px 0}
.mc .mh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.mc .mh b{font-size:1.15rem}.mc .mh small{opacity:.85;margin-left:auto}
.dot{width:12px;height:12px;border-radius:50%;background:#888;flex:none}.dot.on{background:#3ddc84;box-shadow:0 0 10px #3ddc84;animation:op 1.6s infinite}@keyframes op{50%{opacity:.45}}
.mc .ms{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;font-size:.85rem}.mc .ms span{background:#0004;border-radius:99px;padding:3px 10px}
.mc .mw{display:flex;align-items:flex-end;gap:4px;height:38px;margin:6px 0}.mc .mw i{flex:1;background:var(--ac);border-radius:4px 4px 0 0;opacity:.85}.mc .mw i.z{background:#ffffff30;opacity:1}
.mc .wn{margin:6px 0;padding:6px 10px;border-radius:12px;background:#ff5a4d33;border:1px solid #ff5a4d;font-weight:800;font-size:.9rem}.mc .wn.k{background:#f4d58d22;border-color:var(--gold)}.mc .wn.g{background:#3ddc8433;border-color:#3ddc84}
.mc details{margin-top:6px}.mc summary{cursor:pointer;opacity:.85;font-size:.85rem}.mc .hm{margin:8px 0}
.mc .dl{background:none;box-shadow:none;color:#ff9a9a;border:1px solid #ff9a9a55;font-size:.8rem;padding:6px 12px}
#hsum{margin:8px 0;font-weight:800}#hnt{margin:8px 0;padding:10px 12px;border-radius:16px;background:var(--card);border:1px solid #ffffff24;font-size:.88rem}#hnt button{margin:6px 0 0;font-size:.85rem;padding:8px 14px}
body.oh #cat,body.oh .h{display:none!important}
</style>`);

/* ============ MEMBER ============ */
const mid = () => { if (!/^[a-f0-9]{32}$/.test(S.mid || '')) { const a = new Uint8Array(16); crypto.getRandomValues(a); S.mid = [...a].map(x => x.toString(16).padStart(2, '0')).join(''); save(); } return S.mid; };
function payload() {
  const h = {}; for (let i = 27; i >= 0; i--) { const d = day(-i), v = (S.hist || {})[d]; if (v) h[d] = v; }
  const r = rk();
  return { mid: mid(), name: S.name, xp: S.xp || 0, rk: r, rn: RK[r][1] + ' ' + RK[r][0], st: S.d >= day(-1) ? (S.streak || 0) : 0,
    hf: Object.values(S.lv || {}).filter(v => v > 2).length, w: S.win || 0, l: S.lose || 0, kb: S.kb || 0, ms: S.ms || 0, n: S.d === day() ? (S.n || 0) : 0, td: day(), hist: h, q: Date.now() };
}
let inflight = null, lastOk = 0, lastTry = 0;
function syncNow(force) {
  if (isHost || !started || !S.name || noServer || gone) return Promise.resolve(false);
  if (inflight) return inflight;
  if (!force && Date.now() - lastTry < 15000) return Promise.resolve(false);
  lastTry = Date.now();
  inflight = API('sync', payload()).then(r => {
    if (r.s === 404 || r.s === 405) noServer = true;
    if (r.s === 200) lastOk = Date.now();
    return r.s === 200;
  }).catch(() => false).then(ok => { inflight = null; showStat(); return ok; });
  return inflight;
}
function startMember() {
  if (started || isHost) return; started = true; syncNow(true).then(() => { if (S.rem && canPush() && Notification.permission === 'granted') remSub(true); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
}
const gain0 = gain; let gt = 0;
gain = function (n) { gain0(n); clearTimeout(gt); gt = setTimeout(() => syncNow(), 8000); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (started && !isHost && !noServer) syncNow(true); } else { if (started) syncNow(true); if (isHost) hostPoll(); } });
addEventListener('pageshow', e => { if (e.persisted && gone) { gone = false; syncNow(true); } });
addEventListener('pagehide', () => { gone = true; if (started && !isHost && !noServer && navigator.sendBeacon) { try { navigator.sendBeacon('/api/sync', new Blob([JSON.stringify({ a: 'bye', mid: mid(), q: Date.now() })], { type: 'text/plain' })); } catch (e) { /* abaikan */ } } });
$('start').addEventListener('click', () => setTimeout(() => { if (S.name && $('intro').hidden) startMember(); }, 0));

function showStat() {
  const e = $('osm'); if (!e) return;
  e.textContent = noServer ? '⚠️ Server host belum aktif di situs ini (butuh deploy dengan Netlify Functions).'
    : lastOk ? '✅ Tersambung ke host · terakhir terkirim ' + new Date(lastOk).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : started ? '📡 Menyambung ke host…' : 'Tekan はじめる dulu untuk tersambung.';
}
async function remSub(silent) {
  try {
    if (!canPush()) { if (!silent) toast(pushHint()); return false; }
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { if (!silent) toast('Izin notifikasi ditolak 🥺'); return false; }
    if (!(await syncNow(true)) && !lastOk) { if (!silent) toast('Belum tersambung ke server 🥺'); return false; }
    const sub = await pushSub(), r = await API('sync', { a: 'sub', mid: mid(), sub: sub.toJSON() });
    if (r.s !== 200) throw new Error('sub');
    S.rem = 1; save(); if (!silent) { toast('Pengingat aktif 🔔'); hearts(20); } return true;
  } catch (e) { if (!silent) toast('Gagal mengaktifkan pengingat 🥺'); return false; }
}
async function remOff() { try { await API('sync', { a: 'unsub', mid: mid() }); } catch (e) { /* abaikan */ } S.rem = 0; save(); toast('Pengingat dimatikan'); }

const c0 = card;
card = function () {
  c0();
  $('c').insertAdjacentHTML('beforeend', `<div class="box"><h2>🔔 Pengingat & Host</h2><p>Progres belajarmu bisa dilihat oleh host 💞</p><p id="osm"></p><p><small>Pengingat akan datang bila kamu sudah beberapa hari tidak belajar, walau aplikasi sedang tertutup.</small></p><button id="orm">${S.rem ? '🔕 Matikan pengingat' : '🔔 Aktifkan pengingat'}</button></div>`);
  $('orm').onclick = async () => { $('orm').disabled = true; if (S.rem) await remOff(); else await remSub(); $('orm').disabled = false; $('orm').textContent = S.rem ? '🔕 Matikan pengingat' : '🔔 Aktifkan pengingat'; };
  showStat();
};
/* pengingat di dalam aplikasi: tanpa server pun tetap jalan */
(function lazyBanner() {
  const last = Object.keys(S.hist || {}).filter(k => S.hist[k] > 0).sort().pop(), g = gapOf(last);
  if (g != null && g >= 2) { const dm = $('dm'); if (dm) dm.insertAdjacentHTML('afterbegin', `<b>🥺 Sudah ${g} hari tidak belajar</b><br>Yuk mulai lagi, 5 menit saja cukup 💕<br>`); }
})();
if (!$('ihint')) $('start').insertAdjacentHTML('afterend', '<button id="hbtn" type="button">👑 Masuk sebagai host</button><p id="ihint">💞 Progres belajarmu dapat dilihat oleh host</p>');

/* ============ LOGIN HOST (emoji) ============ */
document.body.insertAdjacentHTML('beforeend', `<div id="ol" hidden role="dialog" aria-modal="true" aria-labelledby="olt"><div class="oc"><h2 id="olt">👑 Masuk Host</h2><p id="olp"></p><div id="ods" aria-live="polite"></div><div id="opd"></div><p id="olm" role="alert"></p><div class="or"><button id="obk" type="button" aria-label="Hapus satu">⌫</button><button id="ogo" type="button">Masuk</button></div><button class="ox" id="oxx" type="button">Batal</button></div></div>`);
let md = 'login', seq = [], first = null, busy = false;
const opd = $('opd');
EMO.forEach((e, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e; b.setAttribute('aria-label', 'Emoji ' + (i + 1)); b.onclick = () => { if (!busy && seq.length < 8) { seq.push(e); padUI(); } }; opd.append(b); });
function padUI() {
  $('ods').textContent = seq.length ? '●'.repeat(seq.length) : '';
  $('olt').textContent = md === 'login' ? '👑 Masuk Host' : md === 'setup' ? '👑 Atur Host' : '🔑 Ganti Emoji';
  $('olp').textContent = md === 'login' ? 'Ketuk emoji rahasia kamu (4–8 emoji, urutan penting)'
    : first ? 'Ulangi urutan emoji yang sama untuk konfirmasi' : (md === 'setup' ? 'Pertama kali: pilih 4–8 emoji rahasia. Ingat urutannya!' : 'Pilih urutan emoji yang baru (4–8)');
  $('ogo').textContent = md === 'login' ? 'Masuk' : first ? 'Simpan' : 'Lanjut';
  $('ogo').disabled = busy || seq.length < 4;
}
function padOpen(m) { md = m; seq = []; first = null; $('olm').textContent = ''; $('ol').hidden = false; padUI(); }
function padClose() { $('ol').hidden = true; seq = []; first = null; }
const errMsg = r => r.s === 404 || r.s === 405 || (r.s === 0) ? 'Server host belum aktif di situs ini 🥺 (butuh deploy Netlify Functions)'
  : r.j.e === 'salah' ? 'Emoji tidak cocok 🥺' : r.j.e === 'lock' ? `Terlalu banyak salah. Coba lagi ${r.j.menit} menit lagi ⏳` : r.j.e === 'sudah' ? 'Host sudah diatur, silakan masuk' : r.j.e === 'env' ? 'Emoji diatur lewat pengaturan Netlify (HOST_CODE)' : 'Terjadi masalah, coba lagi 🥺';
$('obk').onclick = () => { if (!busy) { seq.pop(); padUI(); } };
$('oxx').onclick = padClose;
$('ol').addEventListener('keydown', e => { if (e.key === 'Escape') padClose(); });
$('ogo').onclick = async () => {
  if (busy || seq.length < 4) return;
  busy = true; padUI(); const msg = $('olm'); msg.textContent = '';
  try {
    if (md === 'login') {
      const r = await API('host', { a: 'login', code: seq });
      if (r.s === 200 && r.j.token) { padClose(); enterHost(r.j.token); } else { msg.textContent = errMsg(r); seq = []; }
    } else if (!first) { first = seq.slice(); seq = []; }
    else if (first.join() !== seq.join()) { msg.textContent = 'Tidak sama 🥺 ulangi dari awal'; first = null; seq = []; }
    else {
      const r = md === 'setup' ? await API('host', { a: 'setup', code: first }) : await API('host', { a: 'code', code: first }, lsGet(HK));
      if (r.s === 200 && r.j.token) { const was = md; padClose(); enterHost(r.j.token); toast(was === 'setup' ? 'Host siap 👑' : 'Emoji diganti ✓'); }
      else { msg.textContent = errMsg(r); first = null; seq = []; }
    }
  } catch (e) { msg.textContent = 'Tidak bisa terhubung ke server 🥺 periksa internetmu'; seq = []; first = null; }
  busy = false; padUI();
};
$('hbtn').onclick = async () => {
  try { const r = await API('host', { a: 'status' }); if (r.s !== 200) { toast(errMsg(r)); return; } padOpen(r.j.configured ? 'login' : 'setup'); }
  catch (e) { toast('Tidak bisa terhubung ke server 🥺'); }
};

/* ============ DASHBOARD HOST ============ */
document.body.insertAdjacentHTML('beforeend', `<div id="hv" hidden><div class="w"><div class="hd"><b>👑 Host</b><button id="hmu" type="button" aria-label="Musik">🎵</button><button id="hrf" type="button" aria-label="Segarkan">🔄</button><button id="hcg" type="button" aria-label="Ganti emoji">🔑</button><button id="hlo" type="button" aria-label="Keluar">🚪</button></div><div id="hsum"></div><div id="hnt"></div><div id="hls"></div></div></div>`);
let prev = null, poll = 0, polling = false, hostSeen = false;
const tok = () => lsGet(HK);
function enterHost(t) {
  lsSet(HK, t); isHost = true; prev = null; document.body.classList.add('oh');
  $('intro').hidden = true; $('hv').hidden = false; hostNtUI(); hostPoll();
  clearInterval(poll); poll = setInterval(() => { if (!document.hidden) hostPoll(); }, 20000);
  if (canPush() && Notification.permission === 'granted') hostSub(true);
}
function leaveHost(msg) {
  clearInterval(poll); isHost = false; document.body.classList.remove('oh');
  $('hv').hidden = true; $('intro').hidden = false; lsSet(HK, null); prev = null; if (msg) toast(msg);
}
async function hostSub(silent) {
  try {
    if (!canPush()) { if (!silent) toast(pushHint()); return; }
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { if (!silent) toast('Izin notifikasi ditolak 🥺'); hostNtUI(); return; }
    const sub = await pushSub(), r = await API('host', { a: 'sub', sub: sub.toJSON() }, tok());
    if (r.s === 401) return leaveHost('Sesi habis, masuk lagi ya');
    if (r.s !== 200) throw new Error('sub');
    if (!silent) { toast('Notifikasi host aktif 🔔'); hearts(15); }
  } catch (e) { if (!silent) toast('Gagal mengaktifkan notifikasi 🥺'); }
  hostNtUI();
}
function hostNtUI(hosts) {
  const on = canPush() && Notification.permission === 'granted';
  $('hnt').innerHTML = on ? '🔔 Notifikasi aktif: kamu diberi tahu saat member online atau lama tidak belajar, walau aplikasi tertutup.'
    : `🔔 Aktifkan notifikasi agar tahu saat member online dan saat ada yang lama tidak belajar.<br><button type="button" id="hnb">Aktifkan notifikasi</button>${canPush() ? '' : '<br><small>' + esc(pushHint()) + '</small>'}`;
  const b = $('hnb'); if (b) b.onclick = () => hostSub(false);
}
function card2(m, now) {
  const g = gapOf(m.last), todayXp = (m.hist || {})[day()] || 0;
  const bars = Array.from({ length: 7 }, (_, i) => { const d = day(i - 6), v = (m.hist || {})[d] || 0; return `<i class="${v ? '' : 'z'}" style="height:${v ? Math.max(8, Math.min(38, 6 + v / 2)) : 4}px" title="${d}: ${v} XP"></i>`; }).join('');
  const heat = Array.from({ length: 28 }, (_, i) => { const v = (m.hist || {})[day(i - 27)] || 0; return `<i style="background:rgba(255,143,191,${v ? Math.min(1, .25 + v / 60) : .1})"></i>`; }).join('');
  const warn = g == null ? '<div class="wn k">🌱 Belum pernah belajar</div>' : todayXp > 0 ? `<div class="wn g">✅ Sudah belajar hari ini (+${todayXp} XP)</div>` : g >= 2 ? `<div class="wn">🥺 Sudah ${g} hari belum belajar</div>` : '<div class="wn k">⏳ Belum belajar hari ini</div>';
  return `<div class="mc" data-mid="${m.mid}"><div class="mh"><span class="dot${m.on ? ' on' : ''}"></span><b>${esc(m.name)}</b><small>${m.on ? '🟢 Online sekarang' : '⚪ ' + (m.seen ? 'Terakhir ' + ago(now - m.seen) : 'Belum pernah online')}</small></div>
<div>${esc(m.rn || '')} · <b>${m.xp}</b> XP</div>
<div class="ms"><span>🔥 ${m.st} hari</span><span>📚 ${m.hf} kanji hafal</span><span>⚔️ ${m.w}/${m.l}</span><span>⚡ ${m.kb}</span>${m.push ? '<span>🔔 pengingat aktif</span>' : ''}</div>
<div class="mw" aria-label="XP 7 hari terakhir">${bars}</div>${warn}
<details><summary>Detail 28 hari</summary><div class="hm">${heat}</div><small>Rekor streak ${m.ms} hari · bergabung ${m.created ? new Date(m.created).toLocaleDateString('id-ID') : '-'}</small><br><button type="button" class="dl" data-del="${m.mid}">🗑 Hapus member</button></details></div>`;
}
async function hostPoll() {
  if (!isHost || polling) return; polling = true;
  try {
    const r = await API('host', { a: 'members' }, tok());
    if (r.s === 401) { leaveHost('Sesi habis, masuk lagi ya'); return; }
    if (r.s !== 200) throw new Error('poll');
    const { list, now } = r.j;
    list.sort((a, b) => (b.on - a.on) || (b.seen - a.seen));
    if (prev) list.forEach(m => {
      const was = prev.get(m.mid);
      if (was === undefined) { notify(`🎉 ${m.name} bergabung`, `${m.name} baru masuk 💖`, 'on-' + m.mid); }
      else if (!was && m.on) notify(`💚 ${m.name} online`, `${m.name} sedang membuka aplikasi`, 'on-' + m.mid);
    });
    prev = new Map(list.map(m => [m.mid, m.on]));
    const nOn = list.filter(m => m.on).length, nSt = list.filter(m => ((m.hist || {})[day()] || 0) > 0).length;
    $('hsum').textContent = list.length ? `👥 ${list.length} member · 🟢 ${nOn} online · ✅ ${nSt} sudah belajar hari ini` : '';
    $('hls').innerHTML = list.length ? list.map(m => card2(m, now)).join('') : '<div class="mc">Belum ada member. Minta mereka membuka aplikasi dan menulis namanya 💌</div>';
    hostSeen = true;
  } catch (e) {
    if (!hostSeen) $('hls').innerHTML = '<div class="mc">Tidak bisa mengambil data 🥺 periksa internet atau coba 🔄</div>';
  }
  polling = false;
}
function notify(t, b, tag) { toast(t); sfx(1); localNotify(t, b, tag); }
$('hrf').onclick = hostPoll;
$('hmu').onclick = () => { au.paused ? au.play().catch(() => {}) : au.pause(); };
$('hcg').onclick = () => padOpen('change');
$('hlo').onclick = async () => { if (!confirm('Keluar dari mode host di perangkat ini?')) return; try { if (canPush()) { const reg = await navigator.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription(); if (s) await API('host', { a: 'unsub', endpoint: s.endpoint }, tok()); } } catch (e) { /* abaikan */ } leaveHost('Keluar dari host'); };
$('hls').onclick = async e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  if (!confirm('Hapus member ini beserta datanya? (bisa muncul lagi bila ia membuka aplikasi)')) return;
  const r = await API('host', { a: 'del', mid: b.dataset.del }, tok()).catch(() => ({ s: 0 }));
  if (r.s === 200) { toast('Member dihapus'); hostPoll(); } else if (r.s === 401) leaveHost('Sesi habis, masuk lagi ya'); else toast('Gagal menghapus 🥺');
};
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.push && isHost) hostPoll(); });

/* masuk otomatis bila perangkat ini sudah login host */
if (tok()) enterHost(tok());
})();
