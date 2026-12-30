// 가상 조명: 광고, 연결, 등록, 암호화 명령, 상태 응답까지 실제 조명 쪽 절차를 흉내 냅니다. 미리보기와 자동 시험에 씁니다.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const C = node ? require('./crypto.js') : root.LRCrypto, { Mesh, split, joiner } = node ? require('./mesh.js') : root.LRMesh, { MODELS, nanlite: NAN } = node ? require('./brands.js') : root.LRBrands;
  const { cat, be, rd, hex, unhex } = C;

  class SimLight {
    constructor(world, id, model) { this.w = world; this.id = id; this.model = model; this.m = MODELS[model]; this.sidus = this.m.brand === 'sidus'; this.dim = world.o.dim100 || !!this.m.dim100; this.powered = true; this.battery = 80; this.reset(); }
    reset() { this.net = null; this.s = { on: true, int: 20, mode: 'cct', cct: 5600, gm: 0, hue: 0, sat: 0, fx: null }; this.app = false; this.bound = false; this.binds = new Set(); this.pv = null; this.got = 0; }
    adopt(net, addr, devKey, ready) { this.addr = addr; this.net = new Mesh({ ...net, src: addr, seq: 1 }); this.net.devKeys.set(addr, unhex(devKey)); this.devKey = devKey; if (!ready) this.net.app = null; this.app = this.bound = !!ready; this.slot = ready ? net.appKey : this.sidus || this.w.o.slot === null ? null : this.w.o.slot || NAN.factoryKey; }
    adv() {
      const name = this.label != null ? this.label : this.sidus ? this.m.maker + ' ' + this.m.name : 'NanGuang';
      return this.net ? { id: this.id, name, rssi: -55, services: ['1828'], data: { 1828: hex(cat([0], this.net.netId)) } } : { id: this.id, name, rssi: -48, services: ['1827'], data: { 1827: hex(cat(new Uint8Array(16).fill(this.id.length), [0, 0])) } };
    }
    chars() { return [...(this.net ? ['2add', '2ade'] : ['2adb', '2adc']), ...(this.sidus ? [] : ['fff1', 'fff2'])]; }
    // ── 등록 절차의 조명 쪽 ──
    prov(p) {
      const v = this.pv = p[1] === 0 ? { in: [] } : this.pv, d = p.slice(2), out = (t, x) => this.notify(cat([3, t], x)); if (!v) return;
      if (p[1] === 0) { v.in.push(d); const caps = Uint8Array.of(1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0); v.in.push(caps); out(1, caps); }
      if (p[1] === 2) v.in.push(d);
      if (p[1] === 3) { v.in.push(d); v.kp = C.keyPair(); v.in.push(v.kp.pub); v.z = C.ecdh(v.kp.d, d); out(3, v.kp.pub); }
      if (p[1] === 5) { v.salt = C.s1(cat(...v.in)); v.ck = C.k1(v.z, v.salt, 'prck'); v.r = C.random(16); v.conf = d; out(5, C.cmac(v.ck, cat(v.r, new Uint8Array(16)))); }
      if (p[1] === 6) { if (hex(C.cmac(v.ck, cat(d, new Uint8Array(16)))) !== hex(v.conf)) return out(9, [4]); v.ps = C.s1(cat(v.salt, d, v.r)); out(6, v.r); }
      if (p[1] === 7) {
        const x = C.ccmDec(C.k1(v.z, v.ps, 'prsk'), C.k1(v.z, v.ps, 'prsn').slice(3), d, 8); if (!x) return out(9, [6]);
        out(8, []); const dev = hex(C.k1(v.z, v.ps, 'prdk'));
        this.adopt({ netKey: hex(x.subarray(0, 16)), appKey: '00'.repeat(16), iv: rd(x, 19, 4) }, rd(x, 23, 2), dev, false); this.w.later(() => this.w.drop(this.id), 30);
      }
    }
    notify(pdu) { const c = this.w.conn.get(this.id); if (c) for (const x of split(pdu, this.w.o.max)) this.w.later(() => this.w.conn.get(this.id) === c && this.w.emit('notify', { id: this.id, char: this.net && (pdu[0] & 63) !== 3 ? '2ade' : '2adc', hex: hex(x) })); }
    // ── 메시 메시지 처리 ──
    hear(pdu) {
      if (!this.powered || !this.net || (pdu[0] & 63) !== 0) return;
      const r = this.net.receive(pdu, this.addr); if (!r) return;
      if (r.reply) this.w.spread(this, r.reply); if (!r.msg) return;
      const m = r.msg, say = (x, key) => { const a = this.net.access(this.sidus && !key && this.w.o.reply1 ? 1 : r.src, x, key, this.addr); for (const p of a.pdus) this.w.spread(this, p); if (a.n) this.w.later(() => { if (this.net && this.powered) for (let o = 0; o <= a.n; o++) this.w.spread(this, a.again(o)); }, 200); }; // 긴 응답은 한 번 더 보냅니다
      if (r.dev) {
        // Aputure는 표준 기능(0x1000)까지 연결해야 명령을 듣는 것으로 엄하게 흉내 냅니다. 실제로도 꼭 그런지는 확인되지 않았습니다.
        // 시험용: nocomp는 구성 정보에 답하지 않는 조명, mute는 설정을 받되 아무 답도 하지 않는 조명, dead는 설정을 무시하는 조명
        const key = unhex(this.devKey), q = this.w.o.config; if (q === 'dead' || (q === 'nocomp' && m[0] === 0x80 && m[1] === 0x08)) return;
        if (q === 'mute') { if (m[0] === 0 && m.length === 20) { this.net.app = m.slice(4); this.net.aid = C.k4(this.net.app); this.app = true; } else if (m[0] === 0x80 && m[1] === 0x3d) this.bound = this.app && hex(m.subarray(6)) === '11111111'; return; }
        if (m[0] === 0x80 && m[1] === 0x08) { const ven = this.sidus ? [0x11, 2, 0, 0] : [0x11, 0x11, 0x11, 0x11]; say(cat([2, 0], [0x11, 2, 1, 2, 0x33, 0x33, 0x69, 0, 10, 0], [0, 0, 4, 1], [0, 0, 2, 0, 3, 0, 0, 0x10], ven), key); }
        // 제어 키 자리에 다른 키가 있으면 실제 난라이트처럼 코드 6으로 거절합니다
        else if (m[0] === 0 && m.length === 20 && this.slot && this.slot !== hex(m.subarray(4))) say(Uint8Array.of(0x80, 3, 6, 0, 0, 0), key);
        else if (m[0] === 0x80 && m[1] === 0 && m.length === 5) { this.slot = null; this.app = this.bound = false; this.binds.clear(); say(Uint8Array.of(0x80, 3, 0, 0, 0, 0), key); }
        else if (m[0] === 0 && m.length === 20) { this.slot = hex(m.subarray(4)); this.net.app = m.slice(4); this.net.aid = C.k4(this.net.app); this.app = true; say(Uint8Array.of(0x80, 3, 0, 0, 0, 0), key); }
        else if (m[0] === 0x80 && m[1] === 0x3d) { const ok = this.app && rd(m, 2, 1) + rd(m, 3, 1) * 256 === this.addr; if (ok) this.binds.add(hex(m.subarray(6))); this.bound = this.sidus ? this.binds.has('11020000') && this.binds.has('0010') : this.binds.has('11111111'); say(cat([0x80, 0x3e, ok ? 0 : 3], m.subarray(2)), key); }
        else if (m[0] === 0x80 && m[1] === 0x49) { say(Uint8Array.of(0x80, 0x4a), key); this.w.later(() => { this.reset(); this.w.drop(this.id); }, 20); }
        return;
      }
      if (!this.bound) return;
      if (this.sidus && r.src >= 0x7000 && !this.w.o.anysrc) return; // 실제 amaran처럼 0x7xxx에서 온 제어 명령은 무시합니다
      this.got++; const s = this.s; if (this.sidus ? m[0] !== 0x26 : m[0] !== 0xC1) return;
      if (this.sidus) {
        const b = m.subarray(1), bits = b.reduceRight((v, x) => (v << 8n) | BigInt(x), 0n), g = (at, n) => Number((bits >> BigInt(at)) & ((1n << BigInt(n)) - 1n)), c = b[9];
        if (b[0] !== (b.reduce((a, x) => a + x, 0) - b[0]) % 256) { this.w.errors.push('체크섬 오류'); return; }
        // 꺼져 있을 때 값을 받으면: 저장만(기본), 무시, 켜짐. 실제 조명이 어느 쪽인지 모르므로 시험에서 모두 돌립니다.
        const sets = c === 0x8f || c === 0x82 || c === 0x81; if (sets && !s.on && this.w.o.asleep === 'ignore') return; if (sets && this.w.o.asleep === 'wake') s.on = true;
        if (c === 0x8c) s.on = b[8] === 1;
        else if (c === 0x8f) s.int = g(62, 10) / 10;
        else if (c === 0x82) { if (!this.m.cct) this.w.errors.push(this.model + ': 색온도 명령을 받을 수 없는 기종'); Object.assign(s, { mode: 'cct', int: g(62, 10) / 10, cct: g(52, 10) * 10 + (g(42, 1) ? 10000 : 0), gm: (g(45, 7) - 10) * 10, fx: null }); }
        else if (c === 0x81) { if (!this.m.color) this.w.errors.push(this.model + ': 컬러 명령을 받을 수 없는 기종'); Object.assign(s, { mode: 'hsi', int: g(62, 10) / 10, hue: g(53, 9), sat: g(46, 7), fx: null }); }
        else if (c === 0x87) s.fx = b[8] === 15 ? null : b[8];
        else if (c === 0x0e) { const x = s.mode === 'hsi' ? this.pack(1, s, BigInt(s.hue) << 53n | BigInt(s.sat) << 46n) : this.pack(2, s, BigInt(Math.round(s.cct / 10)) << 52n | BigInt(s.gm / 10 + 10) << 45n); say(x); }
        else if (c === 0x0a) say(this.raw(BigInt(10) << 72n | BigInt(this.battery) << 33n | 42n << 24n));
      } else {
        const p = m.subarray(3), v = rd(p, 4, 2);
        if (p[1] === 0x20 && p[2] === 9) s.mode = p[3] === 3 ? 'hsi' : 'cct';
        else if (p[1] === 0x20 && p[2] === 1) { if (p[3] === 1) { if (this.dim && v > 100) return; s.int = v / (this.dim ? 1 : 10); s.on = v > 0; } else if (p[3] === 3) { if (s.mode !== 'cct') this.w.errors.push('튜브: 모드와 맞지 않는 색온도 명령'); s.cct = v; } else if (p[3] === 5) { if (s.mode !== 'hsi') this.w.errors.push('튜브: 모드와 맞지 않는 색상 명령'); s.hue = v; } else if (p[3] === 12) s.sat = p[4]; else this.w.errors.push('튜브: 모르는 항목 ' + p[3]); }
        else if (p[1] === 1 && p[2] === 3) say(cat([0xC1, 0x11, 0x11], [p[0], 2, 0, 0, 1, 1, 4, 3, 1, 0, 0, 0, 0], s.mode === 'hsi' ? cat([7], be(Math.round(s.int * (this.dim ? 1 : 10)), 2), [3, 1], be(s.hue, 2), [s.sat]) : cat([10], be(Math.round(s.int * (this.dim ? 1 : 10)), 2), [2, 2, 0], be(s.cct, 2), [0, 0, 0])));
      }
    }
    raw(v) { const b = new Uint8Array(10); for (let i = 0; i < 10; i++) { b[i] = Number(v & 255n); v >>= 8n; } b[0] = 0; b[0] = b.reduce((a, x) => a + x, 0) & 255; return cat([0x26], b); }
    pack(cmd, s, rest) { return this.raw(BigInt(cmd) << 72n | BigInt(Math.round(s.int * 10)) << 62n | rest | (s.on ? 256n : 0n)); }
  }

  // 블루투스 어댑터와 같은 모양의 가상 세계
  class SimBT {
    constructor(o) { this.o = Object.assign({ loss: 0, max: 65, delay: 1, advert: 300 }, o); this.lights = []; this.conn = new Map(); this.h = {}; this.errors = []; this.writes = 0; this.up = true; this.timer = null; }
    on(e, f) { (this.h[e] = this.h[e] || []).push(f); if (e === 'state') this.later(() => f(this.up ? 'on' : 'off')); return () => { this.h[e] = this.h[e].filter(x => x !== f); }; }
    emit(e, d) { for (const f of [...(this.h[e] || [])]) f(d); }
    later(f, ms) { setTimeout(f, ms == null ? this.o.delay : ms); }
    add(id, model) { const l = new SimLight(this, id, model); this.lights.push(l); return l; }
    get(id) { return this.lights.find(l => l.id === id); }
    scan(on) { clearInterval(this.timer); this.timer = null; if (on) { const f = () => { if (this.up) for (const l of this.lights) if (l.powered && !this.conn.has(l.id)) this.emit('adv', l.adv()); }; this.timer = setInterval(f, this.o.advert); this.later(f, 5); } }
    async connect(id) { await new Promise(r => this.later(r, this.o.delay * 3)); const l = this.get(id); if (!this.up || !l || !l.powered || this.conn.has(id)) throw new Error('조명에 연결하지 못했습니다.'); this.conn.set(id, { join: joiner(), allow: new Set(), all: false }); return { max: this.o.max, chars: l.chars() }; }
    async notify(id, char) { const l = this.get(id); if (char === '2ade') this.later(() => this.conn.has(id) && l.net && l.notify(l.net.beacon(l.net.s.iv))); }
    async disconnect(id) { this.conn.delete(id); }
    drop(id) { if (this.conn.delete(id)) this.emit('disconnect', { id }); }
    async write(id, char, h) {
      const c = this.conn.get(id), l = this.get(id); if (!c || !l.powered) throw new Error('조명과 연결이 끊겼습니다.');
      this.writes++; await new Promise(r => this.o.delay ? this.later(r) : r());
      if (char === 'fff2') { l.hello = true; return; }
      if (!l.sidus && !l.hello) return; // 인사 전에는 명령을 무시
      const pdu = c.join(unhex(h)); if (!pdu) return;
      if (char === '2adb') return this.later(() => l.prov(pdu));
      // 연결 필터. 난라이트는 차단 목록으로 바꾸라는 요청을 무시하는 것으로 엄하게 흉내 냅니다
      if ((pdu[0] & 63) === 2) { const f = l.net && l.net.openNetwork(pdu.subarray(1), true); if (f && f.lower[0] === 0) { c.all = l.sidus && f.lower[1] === 1; c.allow.clear(); } if (f && f.lower[0] === 1) for (let i = 1; i + 1 < f.lower.length; i += 2) c.allow.add(rd(f.lower, i, 2)); return; }
      const to = this.dst(l, pdu);
      this.later(() => this.lights.forEach(x => { if (x === l || Math.random() >= this.o.loss) x.hear(pdu); }));
      // 다른 휴대폰이 붙은 조명도 이 명령을 중계해 줍니다(deaf면 안 해 줌).
      if (!this.o.deaf && l.net && (pdu[0] & 63) === 0) for (const i of this.conn.keys()) { const x = this.get(i); if (i !== id && x && x.net && x.net.k.nid === l.net.k.nid && this.pass(i, to) && Math.random() >= this.o.loss) this.later(() => x.notify(pdu)); }
    }
    pass(id, to) { const c = this.conn.get(id); return c.all || c.allow.has(to); }
    dst(l, pdu) { const p = l.net && (pdu[0] & 63) === 0 && l.net.openNetwork(pdu.subarray(1)); return p ? p.dst : -1; }
    spread(from, pdu) { const to = this.conn.size ? this.dst(from, pdu) : 0; for (const id of this.conn.keys()) { const l = this.get(id); if (l && l.net && from.net && l.net.k.nid === from.net.k.nid && this.pass(id, to) && Math.random() >= this.o.loss) l.notify(pdu); } this.lights.forEach(x => x !== from && x.hear(pdu)); }
    power(id, on) { const l = this.get(id); l.powered = on; if (!on) { l.hello = false; this.drop(id); } }
    radio(on) { this.up = on; if (!on) for (const id of [...this.conn.keys()]) this.drop(id); this.emit('state', on ? 'on' : 'off'); }
  }
  // 이미 등록된 상태의 가상 현장을 만듭니다.
  function stage(engine, nets, opts) {
    const w = new SimBT(opts);
    for (const l of engine.lights) {
      const net = nets[l.brand]; if (!l.node) { l.node = { addr: net.next++, key: hex(C.random(16)), elements: 1, ready: true }; }
      const s = w.add('sim-' + l.id, l.model); s.adopt(net, l.node.addr, l.node.key, true); s.hello = true; s.battery = 35 + (l.node.addr * 13) % 60; const v = engine.values[l.id]; Object.assign(s.s, { on: v.on, int: v.on || s.sidus ? v.int : 0, mode: v.mode, cct: v.cct, gm: v.gm, hue: v.hue, sat: v.sat });
    }
    return w;
  }
  const api = { SimBT, stage };
  if (node) module.exports = api; else root.LRSim = api;
})(typeof self !== 'undefined' ? self : this);
