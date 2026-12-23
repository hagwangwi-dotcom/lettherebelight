// AES-128, CMAC, CCM, P-256 — 블루투스 메시에 필요한 암호 계산. 외부 라이브러리와 보안 컨텍스트 없이 동작합니다.
(function (root) {
  'use strict';
  const SB = new Uint8Array(256);
  (() => {
    let p = 1, q = 1;
    do {
      p = p ^ ((p << 1) & 255) ^ (p & 128 ? 0x1b : 0);
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9;
      const x = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4));
      SB[p] = (x ^ 0x63) & 255;
    } while (p !== 1);
    SB[0] = 0x63;
  })();
  const xt = x => ((x << 1) ^ (x & 128 ? 0x1b : 0)) & 255;
  const keys = new Map();
  function expand(key) {
    const id = hex(key); let w = keys.get(id); if (w) return w;
    w = new Uint8Array(176); w.set(key);
    for (let i = 16, r = 1; i < 176; i += 4) {
      let a = w[i - 4], b = w[i - 3], c = w[i - 2], d = w[i - 1];
      if (i % 16 === 0) { [a, b, c, d] = [SB[b] ^ r, SB[c], SB[d], SB[a]]; r = xt(r); }
      w[i] = w[i - 16] ^ a; w[i + 1] = w[i - 15] ^ b; w[i + 2] = w[i - 14] ^ c; w[i + 3] = w[i - 13] ^ d;
    }
    if (keys.size > 64) keys.clear();
    keys.set(id, w); return w;
  }
  function aes(key, block) {
    const w = expand(key), s = new Uint8Array(16), t = new Uint8Array(16);
    for (let i = 0; i < 16; i++) s[i] = block[i] ^ w[i];
    for (let r = 1; r <= 10; r++) {
      for (let c = 0; c < 4; c++) for (let j = 0; j < 4; j++) t[c * 4 + j] = SB[s[((c + j) % 4) * 4 + j]];
      for (let c = 0; c < 16; c += 4) {
        const a = t[c], b = t[c + 1], d = t[c + 2], e = t[c + 3], x = a ^ b ^ d ^ e, k = r * 16 + c;
        if (r < 10) { s[c] = a ^ x ^ xt(a ^ b) ^ w[k]; s[c + 1] = b ^ x ^ xt(b ^ d) ^ w[k + 1]; s[c + 2] = d ^ x ^ xt(d ^ e) ^ w[k + 2]; s[c + 3] = e ^ x ^ xt(e ^ a) ^ w[k + 3]; }
        else { s[c] = a ^ w[k]; s[c + 1] = b ^ w[k + 1]; s[c + 2] = d ^ w[k + 2]; s[c + 3] = e ^ w[k + 3]; }
      }
    }
    return s;
  }
  const hex = b => { let s = ''; for (const x of b) s += (x < 16 ? '0' : '') + x.toString(16); return s; };
  const unhex = s => Uint8Array.from((s.match(/../g) || []).map(x => parseInt(x, 16)));
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const ascii = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const be = (v, n) => { const o = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { o[i] = v % 256; v = Math.floor(v / 256); } return o; };
  const rd = (b, i, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 256 + b[i + k]; return v; };
  const eq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };
  const random = n => globalThis.crypto.getRandomValues(new Uint8Array(n));

  function cmac(key, m) {
    const dbl = b => { const o = new Uint8Array(16); for (let i = 0; i < 16; i++) o[i] = (b[i] << 1) | (i < 15 ? b[i + 1] >> 7 : 0); if (b[0] & 128) o[15] ^= 0x87; return o; };
    const k1 = dbl(aes(key, new Uint8Array(16))), n = Math.max(1, Math.ceil(m.length / 16)), full = m.length > 0 && m.length % 16 === 0;
    let x = new Uint8Array(16);
    for (let i = 0; i < n; i++) {
      const b = new Uint8Array(16); b.set(m.subarray(i * 16, i * 16 + 16));
      if (i === n - 1) { if (!full) b[m.length - i * 16] = 0x80; const k = full ? k1 : dbl(k1); for (let j = 0; j < 16; j++) b[j] ^= k[j]; }
      for (let j = 0; j < 16; j++) b[j] ^= x[j];
      x = aes(key, b);
    }
    return x;
  }
  // 13바이트 nonce, 추가 데이터 없는 CCM
  function ccmTag(key, nonce, p, n) {
    const b0 = new Uint8Array(16); b0[0] = ((n - 2) / 2 << 3) | 1; b0.set(nonce, 1); b0[14] = p.length >> 8; b0[15] = p.length & 255;
    let x = aes(key, b0);
    for (let i = 0; i < p.length; i += 16) { for (let j = 0; j < 16 && i + j < p.length; j++) x[j] ^= p[i + j]; x = aes(key, x); }
    return x;
  }
  function ctr(key, nonce, d, from) {
    const a = new Uint8Array(16), o = new Uint8Array(d.length); a[0] = 1; a.set(nonce, 1);
    for (let i = 0, c = from; i < d.length; i += 16, c++) { a[14] = c >> 8; a[15] = c & 255; const s = aes(key, a); for (let j = 0; j < 16 && i + j < d.length; j++) o[i + j] = d[i + j] ^ s[j]; }
    return o;
  }
  const ccmEnc = (key, nonce, p, n) => cat(ctr(key, nonce, p, 1), ctr(key, nonce, ccmTag(key, nonce, p, n).subarray(0, n), 0));
  function ccmDec(key, nonce, c, n) {
    if (c.length < n) return null;
    const p = ctr(key, nonce, c.subarray(0, c.length - n), 1), t = ctr(key, nonce, c.subarray(c.length - n), 0);
    return eq(t, ccmTag(key, nonce, p, n).subarray(0, n)) ? p : null;
  }

  // P-256 (야코비안 좌표)
  const P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn, N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
    B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
    G = [0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n];
  const m = x => { x %= P; return x < 0n ? x + P : x; };
  const inv = a => { let [r, s, t, u] = [m(a), P, 1n, 0n]; while (s) { const q = r / s; [r, s] = [s, r - q * s]; [t, u] = [u, t - q * u]; } return m(t); };
  function dbl([X, Y, Z]) {
    if (!Z) return [X, Y, Z];
    const d = m(Z * Z), g = m(Y * Y), b = m(X * g), a = m(3n * (X - d) * (X + d)), x = m(a * a - 8n * b);
    return [x, m(a * (4n * b - x) - 8n * g * g), m((Y + Z) * (Y + Z) - g - d)];
  }
  function add(p, q) {
    if (!p[2]) return q; if (!q[2]) return p;
    const a = m(p[2] * p[2]), b = m(q[2] * q[2]), u = m(p[0] * b), v = m(q[0] * a), s = m(p[1] * q[2] * b), t = m(q[1] * p[2] * a), h = m(v - u), r = m(t - s);
    if (!h) return r ? [1n, 1n, 0n] : dbl(p);
    const hh = m(h * h), hhh = m(h * hh), w = m(u * hh), x = m(r * r - hhh - 2n * w);
    return [x, m(r * (w - x) - s * hhh), m(p[2] * q[2] * h)];
  }
  function mul(k, [x, y]) {
    let r = [1n, 1n, 0n]; const q = [x, y, 1n];
    for (let i = 255n; i >= 0n; i--) { r = dbl(r); if ((k >> i) & 1n) r = add(r, q); }
    const z = inv(r[2]), z2 = m(z * z); return [m(r[0] * z2), m(r[1] * z2 * z)];
  }
  const big = b => BigInt('0x' + hex(b)), b32 = v => unhex(v.toString(16).padStart(64, '0'));
  const pub = xy => cat(b32(xy[0]), b32(xy[1]));
  function keyPair(secret) { let d; do d = big(secret || random(32)); while (d === 0n || d >= N); return { d, pub: pub(mul(d, G)) }; }
  function ecdh(d, peer) {
    const x = big(peer.subarray(0, 32)), y = big(peer.subarray(32, 64));
    if (x >= P || y >= P || m(y * y - (x * x * x - 3n * x + B)) !== 0n) throw new Error('조명이 보낸 공개키가 올바르지 않습니다.');
    return b32(mul(d, [x, y])[0]);
  }

  // 블루투스 메시 키 유도
  const s1 = v => cmac(new Uint8Array(16), typeof v === 'string' ? ascii(v) : v);
  const k1 = (n, salt, p) => cmac(cmac(salt, n), typeof p === 'string' ? ascii(p) : p);
  function k2(n, p) {
    const t = cmac(s1('smk2'), n), a = cmac(t, cat(p, [1])), b = cmac(t, cat(a, p, [2])), c = cmac(t, cat(b, p, [3]));
    return { nid: a[15] & 127, enc: b, priv: c };
  }
  const k3 = n => cmac(cmac(s1('smk3'), n), cat(ascii('id64'), [1])).slice(8);
  const k4 = n => cmac(cmac(s1('smk4'), n), cat(ascii('id6'), [1]))[15] & 63;

  const api = { aes, cmac, ccmEnc, ccmDec, keyPair, ecdh, s1, k1, k2, k3, k4, hex, unhex, cat, ascii, be, rd, eq, random };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRCrypto = api;
})(typeof self !== 'undefined' ? self : this);
