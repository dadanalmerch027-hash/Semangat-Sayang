// Logika bersama: penyimpanan (Netlify Blobs), host, member, push.
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { genVapid, sendPush, okSub } from './webpush.mjs';

export const ON_MS = 100000;          // dianggap online bila ada detak < 100 detik
export const ONLINE_COOLDOWN = 600000; // notif "member online" maksimal 1x per 10 menit per member
export const EMOJI = ['🌸', '🌙', '⭐', '🔥', '💖', '🍙', '🦊', '🐱', '🍓', '🎐', '🐼', '🦋', '🍡', '🐰', '🐜', '🍵'];

const st = () => getStore('ss');
export const jget = async k => { try { return await st().get(k, { type: 'json' }); } catch (e) { return null; } };
export const jset = (k, v) => st().setJSON(k, v);
export const jdel = k => st().delete(k).catch(() => {});
export const jlist = async p => { try { return (await st().list({ prefix: p })).blobs.map(b => b.key); } catch (e) { return []; } };

export const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
export async function body(req, max = 20000) {
  if (req.method !== 'POST') return null;
  const t = await req.text();
  if (t.length > max) return null;
  try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
}

/* ---------- sanitasi ---------- */
export const num = (v, m = 1e9) => { v = +v; return Number.isFinite(v) ? Math.max(0, Math.min(m, Math.floor(v))) : 0; };
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : '';
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const MID = /^[a-f0-9]{32}$/;
const dnum = s => Date.parse(s + 'T00:00:00Z') / 864e5;
export const wibDay = (now, off = +process.env.TZ_OFFSET || 7) => new Date(now + off * 36e5).toISOString().slice(0, 10);
export const gapDays = (a, b) => (DAY.test(a) && DAY.test(b)) ? Math.round(dnum(b) - dnum(a)) : 0;

export function cleanState(b) {
  const hist = {};
  if (b.hist && typeof b.hist === 'object') {
    Object.keys(b.hist).filter(k => DAY.test(k)).sort().slice(-35).forEach(k => { hist[k] = num(b.hist[k], 1e6); });
  }
  const last = Object.keys(hist).filter(k => hist[k] > 0).sort().pop() || '';
  return {
    name: str(b.name, 16) || 'Tanpa nama', xp: num(b.xp), rk: num(b.rk, 99), rn: str(b.rn, 30),
    st: num(b.st, 9999), hf: num(b.hf, 9999), w: num(b.w, 1e6), l: num(b.l, 1e6), kb: num(b.kb, 1e5), ms: num(b.ms, 9999),
    n: num(b.n, 1e4), td: DAY.test(b.td) ? b.td : '', hist, last
  };
}

/* ---------- konfigurasi rahasia ---------- */
let _vap = null;
export async function vapid() {
  if (process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE_JWK) {
    try { return { pub: process.env.VAPID_PUBLIC, priv: JSON.parse(process.env.VAPID_PRIVATE_JWK) }; } catch (e) { /* jatuh ke blob */ }
  }
  if (_vap) return _vap;
  let v = await jget('cfg/vapid');
  if (!v || !v.pub || !v.priv) { v = genVapid(); await jset('cfg/vapid', v); v = (await jget('cfg/vapid')) || v; }
  return (_vap = v);
}
async function secret() {
  if (process.env.HOST_SECRET) return process.env.HOST_SECRET;
  let s = await jget('cfg/secret');
  if (!s || !s.s) { s = { s: crypto.randomBytes(32).toString('hex') }; await jset('cfg/secret', s); s = (await jget('cfg/secret')) || s; }
  return s.s;
}

/* ---------- login host (urutan emoji) ---------- */
const eq = (a, b) => { const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest(); return crypto.timingSafeEqual(x, y); };
export const okCode = c => Array.isArray(c) && c.length >= 4 && c.length <= 8 && c.every(e => EMOJI.includes(e));
const envCode = () => { const e = process.env.HOST_CODE; if (!e) return null; const a = Array.from(e).filter(x => EMOJI.includes(x)); return a.length >= 4 ? a : null; };

export async function hostStatus() {
  const cfg = await jget('cfg/host');
  return { configured: !!(envCode() || (cfg && cfg.hash)), env: !!envCode() };
}
export async function checkCode(code) {
  const env = envCode();
  if (env) return eq(env.join(','), code.join(','));
  const cfg = await jget('cfg/host');
  if (!cfg || !cfg.hash) return false;
  const h = crypto.scryptSync(code.join(','), Buffer.from(cfg.salt, 'hex'), 32).toString('hex');
  return eq(h, cfg.hash);
}
export async function saveCode(code) {
  const old = await jget('cfg/host');
  const salt = crypto.randomBytes(16);
  const cfg = { salt: salt.toString('hex'), hash: crypto.scryptSync(code.join(','), salt, 32).toString('hex'), ver: ((old && old.ver) || 0) + 1 };
  await jset('cfg/host', cfg);
  return cfg.ver;
}
export async function mkToken() {
  const cfg = await jget('cfg/host');
  const p = Buffer.from(JSON.stringify({ e: Date.now() + 30 * 864e5, v: (cfg && cfg.ver) || 0 })).toString('base64url');
  return p + '.' + crypto.createHmac('sha256', await secret()).update(p).digest('base64url');
}
export async function authed(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.get('authorization') || '');
  if (!m) return false;
  const [p, s] = m[1].split('.');
  if (!p || !s) return false;
  const good = crypto.createHmac('sha256', await secret()).update(p).digest('base64url');
  if (!eq(good, s)) return false;
  try {
    const o = JSON.parse(Buffer.from(p, 'base64url').toString());
    const cfg = await jget('cfg/host');
    return o.e > Date.now() && o.v === ((cfg && cfg.ver) || 0);
  } catch (e) { return false; }
}
export async function lockLeft() { const f = await jget('cfg/fail'); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 60000) : 0; }
export async function failed() { const f = (await jget('cfg/fail')) || { n: 0 }; const n = (f.until && f.until < Date.now() ? 0 : f.n) + 1; await jset('cfg/fail', n >= 5 ? { n: 0, until: Date.now() + 15 * 60000 } : { n }); }
export const okLogin = () => jdel('cfg/fail');

/* ---------- member ---------- */
export const isOn = (m, now) => !!(m && m.seen && now - m.seen < ON_MS && !(m.bye && m.bye >= m.seen));
// Data member dipecah agar penulis berbeda tidak saling menimpa:
//   m/<mid>  : progres + detak (hanya ditulis oleh /api/sync)
//   b/<mid>  : tanda "tab ditutup" (hanya ditulis oleh aksi bye)
//   x/<mid>  : langganan push member + tanggal pengingat terakhir
export const getAux = async mid => (await jget('x/' + mid)) || {};
export const setAux = async (mid, patch) => { const a = await getAux(mid); await jset('x/' + mid, { ...a, ...patch }); };
export const setBye = (mid, q) => jset('b/' + mid, { t: Date.now(), q });
export const delMember = mid => Promise.all([jdel('m/' + mid), jdel('b/' + mid), jdel('x/' + mid)]);
export async function getMember(mid) {
  const m = await jget('m/' + mid);
  if (!m || !m.mid) return null;
  const [b, x] = await Promise.all([jget('b/' + mid), jget('x/' + mid)]);
  return { ...m, bye: (b && b.t) || 0, byeq: (b && b.q) || 0, sub: (x && x.sub) || null, nd: (x && x.nd) || '' };
}
export const putMember = m => { const { bye, byeq, sub, nd, ...rest } = m; return jset('m/' + m.mid, rest); };
export async function allMembers() {
  const keys = await jlist('m/');
  return (await Promise.all(keys.map(k => getMember(k.slice(2))))).filter(Boolean);
}

/* ---------- push ---------- */
const subKey = ep => 'hs/' + crypto.createHash('sha256').update(ep).digest('hex').slice(0, 40);
export async function addHostSub(sub) { if (okSub(sub)) await jset(subKey(sub.endpoint), { sub, t: Date.now() }); }
export async function delHostSub(ep) { if (typeof ep === 'string') await jdel(subKey(ep)); }
export async function hostSubs() { const ks = await jlist('hs/'); return (await Promise.all(ks.map(async k => ({ k, v: await jget(k) })))).filter(x => x.v && x.v.sub); }

/** push ke semua perangkat host; langganan mati dibersihkan otomatis */
export async function pushHosts(msg) {
  const v = await vapid(), list = await hostSubs();
  const r = await Promise.all(list.map(async x => {
    const s = await sendPush(v, x.v.sub, { role: 'host', ...msg });
    if (s === 404 || s === 410) await jdel(x.k);
    return s;
  }));
  return r.filter(s => s >= 200 && s < 300).length;
}
/** push ke member; mengembalikan true bila terkirim, false bila langganan hilang/mati */
export async function pushMember(m, msg) {
  if (!m.sub) return false;
  const s = await sendPush(await vapid(), m.sub, { role: 'member', ...msg });
  if (s === 404 || s === 410) { m.sub = null; await setAux(m.mid, { sub: null }); return false; }
  return s >= 200 && s < 300;
}

/* ---------- pengingat "lama tidak belajar" (dipanggil terjadwal tiap jam) ---------- */
export async function nudgeRun(now = Date.now()) {
  const days = +process.env.INACTIVE_DAYS || 2, off = +process.env.TZ_OFFSET || 7;
  const hour = new Date(now + off * 36e5).getUTCHours();
  const out = { checked: 0, nudged: 0, skipped: 'quiet' };
  if (hour < 8 || hour > 21) return out;
  out.skipped = '';
  const today = wibDay(now, off);
  for (const m of await allMembers()) {
    out.checked++;
    const last = m.last || wibDay(m.created || now, off);
    const gap = gapDays(last, today);
    if (gap < days || m.nd === today || isOn(m, now) || now - (m.seen || 0) < 600000) continue;
    m.nd = today; await setAux(m.mid, { nd: today });
    const nm = m.name || 'Member';
    await pushMember(m, { title: 'Kangen kamu 🥺', body: `Sudah ${gap} hari belum belajar. Ayo 5 menit saja, ${nm} 💕`, tag: 'kangen', url: './index.html' });
    await pushHosts({ title: `🥺 ${nm} belum belajar`, body: `${nm} sudah ${gap} hari tidak belajar. Semangati yuk 💌`, tag: 'lama-' + m.mid, url: './index.html' });
    out.nudged++;
  }
  return out;
}
