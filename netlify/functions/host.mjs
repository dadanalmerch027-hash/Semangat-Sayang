// POST /api/host : status, setup/login emoji, daftar member, hapus member, push host
import { J, body, MID, okCode, hostStatus, checkCode, saveCode, mkToken, authed, lockLeft, failed, okLogin,
  allMembers, isOn, delMember, addHostSub, delHostSub, hostSubs } from '../lib/core.mjs';

export default async (req) => {
  try {
    const b = await body(req);
    if (!b) return J({ e: 'bad' }, 400);
    const a = b.a, now = Date.now();

    if (a === 'status') return J(await hostStatus());

    if (a === 'setup') {                       // hanya bila host belum pernah diatur
      const s = await hostStatus();
      if (s.configured) return J({ e: 'sudah' }, 409);
      if (!okCode(b.code)) return J({ e: 'kode' }, 400);
      await saveCode(b.code);
      return J({ ok: 1, token: await mkToken() });
    }
    if (a === 'login') {
      const lk = await lockLeft();
      if (lk) return J({ e: 'lock', menit: lk }, 429);
      if (!okCode(b.code)) return J({ e: 'kode' }, 400);
      if (!(await checkCode(b.code))) { await failed(); return J({ e: 'salah' }, 401); }
      await okLogin();
      return J({ ok: 1, token: await mkToken() });
    }

    if (!(await authed(req))) return J({ e: 'auth' }, 401);

    if (a === 'members') {
      const list = (await allMembers()).map(m => ({
        mid: m.mid, name: m.name, seen: m.seen || 0, on: isOn(m, now), xp: m.xp || 0, rk: m.rk || 0, rn: m.rn || '',
        st: m.st || 0, hf: m.hf || 0, w: m.w || 0, l: m.l || 0, kb: m.kb || 0, ms: m.ms || 0, n: m.n || 0, td: m.td || '',
        hist: m.hist || {}, last: m.last || '', created: m.created || 0, push: !!m.sub
      }));
      return J({ now, list, hosts: (await hostSubs()).length });
    }
    if (a === 'del') {
      if (!MID.test(b.mid || '')) return J({ e: 'mid' }, 400);
      await delMember(b.mid);
      return J({ ok: 1 });
    }
    if (a === 'sub') { await addHostSub(b.sub); return J({ ok: 1 }); }
    if (a === 'unsub') { await delHostSub(b.endpoint); return J({ ok: 1 }); }
    if (a === 'code') {                        // ganti emoji (mengeluarkan perangkat host lain)
      if ((await hostStatus()).env) return J({ e: 'env' }, 409);
      if (!okCode(b.code)) return J({ e: 'kode' }, 400);
      await saveCode(b.code);
      return J({ ok: 1, token: await mkToken() });
    }
    return J({ e: 'aksi' }, 400);
  } catch (e) {
    console.error('host', e);
    return J({ e: 'server' }, 500);
  }
};
export const config = { path: '/api/host' };
