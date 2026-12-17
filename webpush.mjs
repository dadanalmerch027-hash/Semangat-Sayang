// Web Push tanpa dependensi: VAPID (RFC 8292) + enkripsi aes128gcm (RFC 8188/8291).
import crypto from 'node:crypto';

const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s), 'base64url');

export function genVapid() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const j = publicKey.export({ format: 'jwk' });
  const pub = Buffer.concat([Buffer.from([4]), unb64u(j.x), unb64u(j.y)]);
  return { pub: b64u(pub), priv: privateKey.export({ format: 'jwk' }) };
}

function vapidHeader(v, endpoint, subject) {
  const aud = new URL(endpoint).origin;
  const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const c = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const key = crypto.createPrivateKey({ key: v.priv, format: 'jwk' });
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + c), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${h}.${c}.${b64u(sig)}, k=${v.pub}`;
}

export function encrypt(sub, plain) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  if (ua.length !== 65 || ua[0] !== 4 || auth.length < 16) throw new Error('kunci langganan tidak valid');
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const asPub = ecdh.getPublicKey();
  const secret = ecdh.computeSecret(ua);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', secret, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32));
  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const data = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(plain), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, data]);
}

export const okSub = s => !!(s && typeof s.endpoint === 'string' && s.endpoint.length < 600 && /^https:\/\//.test(s.endpoint)
  && s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' && s.keys.p256dh.length < 200 && s.keys.auth.length < 80);

/** Kirim 1 push. Mengembalikan status HTTP (0 = gagal jaringan). 404/410 = langganan sudah mati. */
export async function sendPush(vapid, sub, obj, opt = {}) {
  try {
    const body = encrypt(sub, JSON.stringify(obj));
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), opt.timeout || 6000);
    const r = await fetch(sub.endpoint, {
      method: 'POST', signal: ctl.signal, body,
      headers: {
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', 'Content-Length': String(body.length),
        TTL: String(opt.ttl || 3600), Urgency: opt.urgency || 'normal',
        Authorization: vapidHeader(vapid, sub.endpoint, opt.subject || 'mailto:admin@example.com')
      }
    });
    clearTimeout(to);
    return r.status;
  } catch (e) { return 0; }
}
