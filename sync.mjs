// POST /api/sync  : detak & progres member, langganan push member, kunci VAPID publik
import { J, body, num, MID, cleanState, getMember, putMember, setBye, setAux, isOn, vapid, pushHosts, ONLINE_COOLDOWN } from '../lib/core.mjs';
import { okSub } from '../lib/webpush.mjs';

export default async (req) => {
  try {
    const b = await body(req);
    if (!b) return J({ e: 'bad' }, 400);
    if (b.a === 'key') return J({ pub: (await vapid()).pub });
    if (!MID.test(b.mid || '')) return J({ e: 'mid' }, 400);
    const now = Date.now();
    const prev = await getMember(b.mid);

    if (b.a === 'bye') {            // tab ditutup -> langsung tampil offline di host
      if (prev) await setBye(b.mid, num(b.q, 1e15));
      return J({ ok: 1 });
    }
    if (b.a === 'sub' || b.a === 'unsub') {
      if (!prev) return J({ e: 'nomember' }, 404);
      const sub = b.a === 'sub' && okSub(b.sub) ? b.sub : null;
      await setAux(b.mid, { sub });
      return J({ ok: 1, on: !!sub });
    }

    // detak yang berangkat sebelum 'bye' tetapi tiba sesudahnya jangan membuat member tampak online lagi
    const stale = !!(prev && prev.byeq && num(b.q, 1e15) && num(b.q, 1e15) <= prev.byeq);
    const m = { ...(prev || {}), mid: b.mid, created: (prev && prev.created) || now, ...cleanState(b), seen: stale ? (prev.seen || 0) : now };
    if (stale) { await putMember(m); return J({ ok: 1, t: now, stale: 1 }); }
    const wasOn = isOn(prev, now);
    let announce = null;
    if (!wasOn && (!prev || !prev.on || now - prev.on > ONLINE_COOLDOWN)) {
      m.on = now;
      announce = !prev
        ? { title: `🎉 ${m.name} bergabung`, body: `${m.name} baru masuk dan siap belajar 💖`, tag: 'on-' + m.mid }
        : { title: `💚 ${m.name} online`, body: `${m.name} sedang membuka aplikasi sekarang`, tag: 'on-' + m.mid };
    }
    await putMember(m);
    if (announce) await Promise.race([pushHosts({ ...announce, url: './index.html' }), new Promise(r => setTimeout(r, 5000))]);
    return J({ ok: 1, t: now });
  } catch (e) {
    console.error('sync', e);
    return J({ e: 'server' }, 500);
  }
};
export const config = { path: '/api/sync' };
