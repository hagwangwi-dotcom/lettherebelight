// Bluetooth Mesh: 네트워크 암호화, 분할 전송, 조명 등록(프로비저닝), 초기 설정
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./crypto.js') : root.LRCrypto;
  const { cat, be, rd, hex, unhex, eq } = C;
  const SEQ_BLOCK = 256, SEQ_LIMIT = 0xF00000, FIRST_NODE = 0x0010, ALL = 0xFFFF, REPLY = 0x0001; // REPLY: Aputure 조명은 누가 물었든 이 주소로 답합니다

  class Mesh {
    // s: { netKey, appKey, iv, src, seq, next } (키는 hex 문자열), save: 저장이 필요할 때 호출
    constructor(s, save) {
      this.s = s; this.save = save || (() => {});
      this.net = unhex(s.netKey); this.app = unhex(s.appKey);
      this.k = C.k2(this.net, [0]); this.aid = C.k4(this.app); this.netId = C.k3(this.net);
      this.beaconKey = C.k1(this.net, C.s1('nkbk'), cat(C.ascii('id128'), [1]));
      this.idKey = C.k1(this.net, C.s1('nkik'), cat(C.ascii('id128'), [1]));
      this.seq = s.seq; this.reserved = s.seq; this.updating = false;
      this.rx = new Map(); this.done = new Map(); this.last = new Map(); this.devKeys = new Map();
      this.low = false; this.mine = new Set();
    }
    // 제어 명령을 보낼 때 쓰는 번호. 실제 amaran 조명이 0x7xxx에서 보낸 제어 명령은 무시하고 0x0001에서 보낸 것만 받아들였습니다(설정 명령은 어느 번호든 받음).
    // 두 기기가 이 번호를 함께 쓰므로, 상대가 보낸 순서 번호를 들으면 그보다 앞으로 맞춥니다. 뒤처진 번호는 조명이 무시합니다.
    get user() { return this.low ? this.s.user || REPLY : this.s.src; }
    skip(n) { if (this.seq + n < SEQ_LIMIT) this.seq += n; }
    static create() {
      return { netKey: hex(C.random(16)), appKey: hex(C.random(16)), iv: 0, src: Mesh.source(), seq: 1, next: FIRST_NODE };
    }
    // 아이폰과 아이패드가 같은 네트워크를 쓸 때 주소가 겹치지 않도록 기기마다 따로 정합니다.
    static source() { return 0x7000 + (rd(C.random(2), 0, 2) % 0x0F00); }
    // 제어 키를 바꿉니다. 이미 다른 키로 설정된 조명은 말을 듣지 않게 되므로 그런 조명이 없을 때만 씁니다.
    setApp(key) { this.s.appKey = key; this.app = unhex(key); this.aid = C.k4(this.app); this.save(); }
    // 앱이 갑자기 꺼져도 번호가 되돌아가지 않도록 미리 묶어서 저장합니다.
    nextSeq() {
      if (this.seq >= SEQ_LIMIT) { this.s.src = Mesh.source(); if (this.low) this.s.user = this.user % 15 + 1; this.seq = 1; this.reserved = 1; }
      if (this.seq >= this.reserved) { this.reserved = this.seq + SEQ_BLOCK; this.s.seq = this.reserved; this.save(); }
      return this.seq++;
    }
    get txIv() { return this.updating && this.s.iv > 0 ? this.s.iv - 1 : this.s.iv; }

    network(ctl, ttl, seq, src, dst, lower, iv, proxy) {
      const head = cat([(ctl << 7) | ttl], be(seq, 3), be(src, 2)), ivb = be(iv, 4);
      const nonce = proxy ? cat([3, 0], head.subarray(1), [0, 0], ivb) : cat([0], head, [0, 0], ivb);
      const enc = C.ccmEnc(this.k.enc, nonce, cat(be(dst, 2), lower), ctl ? 8 : 4);
      const pecb = C.aes(this.k.priv, cat(new Uint8Array(5), ivb, enc.subarray(0, 7)));
      return cat([((iv & 1) << 7) | this.k.nid], head.map((x, i) => x ^ pecb[i]), enc);
    }
    openNetwork(pdu, proxy) {
      if (pdu.length < 14 || (pdu[0] & 127) !== this.k.nid) return null;
      let iv = this.s.iv; if ((iv & 1) !== pdu[0] >> 7) { if (!iv) return null; iv--; }
      const ivb = be(iv, 4), enc = pdu.subarray(7), pecb = C.aes(this.k.priv, cat(new Uint8Array(5), ivb, enc.subarray(0, 7)));
      const head = pdu.slice(1, 7).map((x, i) => x ^ pecb[i]), ctl = head[0] >> 7;
      const nonce = proxy ? cat([3, 0], head.subarray(1), [0, 0], ivb) : cat([0], head, [0, 0], ivb);
      const p = C.ccmDec(this.k.enc, nonce, enc, ctl ? 8 : 4);
      return p && { ctl, ttl: head[0] & 127, seq: rd(head, 1, 3), src: rd(head, 4, 2), dst: rd(p, 0, 2), lower: p.subarray(2), iv };
    }
    // access 메시지를 프록시 패킷 목록으로. 긴 메시지는 분할하고 재전송용 정보를 함께 돌려줍니다.
    access(dst, msg, devKey, src) {
      src = src || (devKey ? this.s.src : this.user);
      const seq0 = this.nextSeq(), key = devKey || this.app, iv = this.txIv, ttl = 7, head = devKey ? 0 : 64 | this.aid; if (src < FIRST_NODE) { this.mine.add(seq0); if (this.mine.size > 400) this.mine.delete(this.mine.values().next().value); }
      const up = C.ccmEnc(key, cat([devKey ? 2 : 1, 0], be(seq0, 3), be(src, 2), be(dst, 2), be(iv, 4)), msg, 4);
      if (up.length <= 15) return { pdus: [cat([0], this.network(0, ttl, seq0, src, dst, cat([head], up), iv))], n: 0 };
      const n = Math.ceil(up.length / 12) - 1, zero = seq0 & 0x1fff;
      const seg = (o, seq) => cat([0], this.network(0, ttl, seq, src, dst, cat([128 | head], be(zero * 1024 + o * 32 + n, 3), up.subarray(o * 12, o * 12 + 12)), iv));
      return { pdus: Array.from({ length: n + 1 }, (_, o) => seg(o, o ? this.nextSeq() : seq0)), n, zero, dst, again: o => seg(o, this.nextSeq()) };
    }
    control(dst, op, params, src) { return cat([0], this.network(1, 7, this.nextSeq(), src || this.s.src, dst, cat([op], params), this.txIv)); }
    // 연결한 조명이 우리에게 넘겨줄 메시지를 정합니다. addrs가 없으면 빈 차단 목록(모두 받기), 있으면 허용 목록입니다.
    // Aputure·amaran은 빈 차단 목록으로 실제 조명이 움직인 것이 확인됐으므로 바꾸지 않습니다. Nanlite는 공개 분석 문서대로 허용 목록을 씁니다.
    // 우리 주소, Aputure가 답을 보내는 0x0001, 전체, 조명 그룹, 그리고 다른 휴대폰의 조작을 보기 위한 조명 주소들 순서입니다.
    filter(addrs) {
      const pdu = p => cat([2], this.network(1, 0, this.nextSeq(), this.s.src, 0, p, this.txIv, true)), all = [this.s.src, REPLY, ALL, 0xC000, ...(addrs || [])]; if (!addrs) return [pdu(Uint8Array.of(0, 1))]; const out = [pdu(Uint8Array.of(0, 0))];
      for (let i = 0; i < all.length; i += 5) out.push(pdu(cat([1], ...all.slice(i, i + 5).map(a => be(a, 2)))));
      return out;
    }

    beacon(iv, flags) { const b = cat([flags || 0], this.netId, be(iv, 4)); return cat([1, 1], b, C.cmac(this.beaconKey, b).subarray(0, 8)); }
    // 이 광고가 우리 네트워크의 조명인지. 숨김형 광고면 주소까지 확인합니다.
    owns(data, addrs) {
      if (data.length >= 9 && data[0] === 0) return eq(data.subarray(1, 9), this.netId) ? { any: true } : null;
      if (data.length >= 17 && data[0] === 1) for (const a of addrs) {
        if (eq(C.aes(this.idKey, cat(new Uint8Array(6), data.subarray(9, 17), be(a, 2))).subarray(8), data.subarray(1, 9))) return { addr: a };
      }
      return null;
    }
    // 받은 패킷 처리: {beacon} | {filter} | {ack} | {src,dst,msg,dev} | null. reply에는 보내야 할 확인 응답이 담깁니다.
    receive(pdu, me) {
      const type = pdu[0] & 63, body = pdu.subarray(1), self = me || this.s.src;
      if (type === 1) {
        if (body.length !== 22 || body[0] !== 1 || !eq(body.subarray(2, 10), this.netId)) return null;
        if (!eq(C.cmac(this.beaconKey, body.subarray(1, 14)).subarray(0, 8), body.subarray(14))) return null;
        const iv = rd(body, 10, 4); if (iv < this.s.iv) return null;
        const up = !!(body[1] & 2); if (iv !== this.s.iv) { this.s.iv = iv; this.save(); }
        this.updating = up; return { beacon: true };
      }
      if (type === 2) return this.openNetwork(body, true) ? { filter: true } : null;
      if (type !== 0) return null;
      const p = this.openNetwork(body); if (!p || p.src === self) return null;
      const b0 = p.lower[0];
      if (p.ctl) return p.dst === self && b0 === 0 && p.lower.length >= 7 ? { ack: true, src: p.src, zero: (rd(p.lower, 1, 2) >> 2) & 0x1fff, block: rd(p.lower, 3, 4) } : null;
      const low = !me && p.src < FIRST_NODE; if (low && this.mine.has(p.seq)) return null;
      const other = low || p.src >= 0x7000 && p.src < 0x8000; // 같은 네트워크를 쓰는 다른 휴대폰이 조명에 보낸 명령
      if (p.dst !== self && p.dst < 0xC000 && (me || p.dst !== REPLY) && (me || !other || !(b0 & 64) || b0 & 128)) return null;
      const akf = b0 & 64; if (akf && (b0 & 63) !== this.aid) return null;
      const open = (up, seq, n) => {
        const key = akf ? this.app : this.devKeys.get(me ? self : p.src); if (!key) return null;
        return C.ccmDec(key, cat([akf ? 1 : 2, n === 8 ? 128 : 0], be(seq, 3), be(p.src, 2), be(p.dst, 2), be(p.iv, 4)), up, n);
      };
      const fresh = seq => { const now = p.iv * 0x1000000 + seq, was = this.last.get(p.src); if (was != null && now <= was) return false; this.last.set(p.src, now); return true; };
      if (!(b0 & 128)) {
        const msg = open(p.lower.subarray(1), p.seq, 4);
        if (msg && low && p.seq >= this.seq && p.seq < SEQ_LIMIT) this.seq = p.seq + 1;
        return msg && fresh(p.seq) ? { src: p.src, dst: p.dst, msg, dev: !akf, other } : null;
      }
      const h = rd(p.lower, 1, 3), zero = (h >> 10) & 0x1fff, o = (h >> 5) & 31, n = h & 31, id = p.src + ':' + zero;
      const ack = block => p.dst === self ? this.control(p.src, 0, cat(be(zero * 4, 2), be(block, 4)), me) : null;
      if (this.done.has(id)) return { reply: ack(this.done.get(id)) };
      let r = this.rx.get(id); if (!r) { if (this.rx.size > 16) this.rx.clear(); this.rx.set(id, r = { seg: [], got: 0 }); }
      if (!(r.got & (1 << o))) { r.got |= 1 << o; r.seg[o] = p.lower.slice(4); }
      const full = 2 ** (n + 1) - 1; if ((r.got >>> 0) !== full) return null;
      this.rx.delete(id); if (this.done.size > 16) this.done.clear(); this.done.set(id, full);
      let seq = (p.seq & ~0x1fff) | zero; if (seq > p.seq) seq -= 0x2000;
      const msg = open(cat(...r.seg), seq, h >> 23 ? 8 : 4);
      if (!msg || !fresh(p.seq)) return { reply: ack(full) };
      return { src: p.src, dst: p.dst, msg, dev: !akf, reply: ack(full) };
    }
  }

  // GATT 크기에 맞춰 자르고 다시 잇습니다.
  function split(pdu, max) {
    if (pdu.length <= max) return [pdu];
    const t = pdu[0] & 63, d = pdu.subarray(1), o = [];
    for (let i = 0; i < d.length; i += max - 1) o.push(cat([(i === 0 ? 64 : i + max - 1 >= d.length ? 192 : 128) | t], d.subarray(i, i + max - 1)));
    return o;
  }
  function joiner() {
    let buf = null;
    return d => {
      const sar = d[0] >> 6; if (sar === 0) { buf = null; return d; }
      if (sar === 1) { buf = cat([d[0] & 63], d.subarray(1)); return null; }
      if (!buf) return null;
      buf = cat(buf, d.subarray(1)); if (sar === 3) { const r = buf; buf = null; return r; }
      return null;
    };
  }

  const FAIL = { 3: '조명이 다른 단계에 있습니다. 블루투스를 다시 초기화하세요.', 4: '인증 확인에 실패했습니다.', 5: '조명에 저장 공간이 부족합니다.' };
  // 등록: 우리 네트워크 키를 조명에 넣습니다. io = { send(pdu), recv(ms) → pdu }
  async function provision(io, mesh, addr, onStep) {
    const inputs = [], expect = async type => {
      const p = await io.recv(15000);
      if (p[1] === 9) throw new Error('등록이 거절되었습니다. ' + (FAIL[p[2]] || `(코드 ${p[2]})`));
      if (p[1] !== type) throw new Error('조명이 예상과 다르게 응답했습니다. 블루투스를 초기화하고 다시 해보세요.');
      return p.subarray(2);
    };
    const send = (type, d) => io.send(cat([3, type], d));
    onStep('조명과 인사하는 중'); inputs.push(Uint8Array.of(5)); await send(0, [5]);
    const caps = await expect(1); inputs.push(caps);
    if (!(rd(caps, 1, 2) & 1)) throw new Error('이 조명은 지원하지 않는 보안 방식을 씁니다.');
    const start = new Uint8Array(5); inputs.push(start); await send(2, start);
    onStep('암호 키를 교환하는 중'); const kp = C.keyPair(); inputs.push(kp.pub); await send(3, kp.pub);
    const peer = await expect(3); inputs.push(peer); const secret = C.ecdh(kp.d, peer);
    const salt = C.s1(cat(...inputs)), ck = C.k1(secret, salt, 'prck'), mine = C.random(16), auth = new Uint8Array(16);
    await send(5, C.cmac(ck, cat(mine, auth))); const conf = await expect(5);
    await send(6, mine); const theirs = await expect(6);
    if (!eq(C.cmac(ck, cat(theirs, auth)), conf)) throw new Error('조명 인증에 실패했습니다. 다시 시도하세요.');
    const ps = C.s1(cat(salt, mine, theirs));
    onStep('조명을 등록하는 중');
    const data = cat(mesh.net, [0, 0, mesh.updating ? 2 : 0], be(mesh.s.iv, 4), be(addr, 2));
    await send(7, C.ccmEnc(C.k1(secret, ps, 'prsk'), C.k1(secret, ps, 'prsn').slice(3), data, 8));
    await expect(8);
    return { devKey: hex(C.k1(secret, ps, 'prdk')), elements: Math.max(1, caps[0]) };
  }

  const le = v => [v & 255, v >> 8];
  const config = {
    composition: () => Uint8Array.of(0x80, 0x08, 0),
    appKeyAdd: key => cat([0, 0, 0, 0], key),
    appKeyDelete: () => Uint8Array.of(0x80, 0, 0, 0, 0),
    bind: (el, model) => cat([0x80, 0x3d], le(el), [0, 0], model),
    reset: () => Uint8Array.of(0x80, 0x49),
    // 구성 정보에서 제어 키를 연결할 기능 찾기 → [{ element, model }]. 제조사 기능(4바이트)이 앞, 표준 기능(2바이트)이 뒤.
    // Aputure는 제조사 기능에만 연결하면 설정은 끝나도 명령을 무시할 수 있어 모두 연결합니다. 설정용 기능(0, 1)은 뺍니다.
    models(d) {
      const out = [], sig = []; let i = 12, e = 0;
      while (i + 4 <= d.length) { const s = d[i + 2], v = d[i + 3]; i += 4; for (let k = 0; k < s && i + 2 <= d.length; k++, i += 2) if (d[i + 1] || d[i] > 1) sig.push({ element: e, model: d.slice(i, i + 2) }); for (let k = 0; k < v && i + 4 <= d.length; k++, i += 4) out.push({ element: e, model: d.slice(i, i + 4) }); e++; }
      return out.concat(sig);
    }
  };
  const api = { Mesh, split, joiner, provision, config, ALL, REPLY, FIRST_NODE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRMesh = api;
})(typeof self !== 'undefined' ? self : this);
