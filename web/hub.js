// 엔진이 정한 값을 블루투스로 조명에 전달합니다. 제조사별로 네트워크와 연결을 따로 둡니다.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const C = node ? require('./crypto.js') : root.LRCrypto, M = node ? require('./mesh.js') : root.LRMesh, { BRANDS, MODELS, match } = node ? require('./brands.js') : root.LRBrands;
  const { Mesh, split, joiner, provision, config, ALL, REPLY } = M, U = C.unhex, H = C.hex;
  const SPEED = { safe: { gap: 60, each: 250 }, normal: { gap: 35, each: 150 }, fast: { gap: 20, each: 90 } };
  const GUESS = { sidus: 'a150c', nanlite: 'pt15x' }, NEW = '새 조명'; // 기종을 고르기 전에 임시로 쓰는 기종과 이름
  const wait = ms => new Promise(r => setTimeout(r, ms));

  class Link {
    constructor(hub, brand, saved) {
      this.hub = hub; this.brand = brand; this.codec = BRANDS[brand].codec; this.mesh = new Mesh(saved, () => hub.dirty()); this.mesh.low = !!this.codec.low; this.mute = 0; this.jumps = 0; this.jumpAt = 0;
      this.state = 'idle'; this.id = null; this.sh = new Map(); this.health = new Map(); this.next = 0; this.busy = false; this.waiters = []; this.fails = 0; this.retryAt = 0; this.pollAt = 0; this.wasCut = false; this.pausing = false; this.log = [];
      this.sync(); if (hub.engine) for (const l of this.lights) this.shadow(l);
    }
    get lights() { return this.hub.engine.lights.filter(l => l.brand === this.brand && l.node); }
    sync() { this.mesh.devKeys.clear(); for (const l of this.lights) this.mesh.devKeys.set(l.node.addr, U(l.node.key)); }
    shadow(l) { let s = this.sh.get(l.id); if (!s) { this.sh.set(l.id, s = { at: 0, settle: 0, ok: true, tries: 0 }); this.assume(l, s); } return s; }
    set(state) { if (this.state !== state) { this.state = state; this.hub.changed(); } }

    async attach(id, provisioning) {
      const g = await this.hub.bt.connect(id); this.id = id; this.nth = (this.nth || 0) + 1; this.max = Math.max(20, g.max || 20); this.proof = false; this.join = joiner(); this.inbox = []; this.want = null;
      if (g.chars.includes('fff2')) { // Nanlite 무선 모듈은 먼저 인사를 해야 명령을 받습니다.
        if (g.chars.includes('fff1')) await this.hub.bt.notify(id, 'fff1');
        await this.hub.bt.write(id, 'fff2', H(C.ascii('$FSCCMD001$\r\n'))); await wait(this.hub.fast ? 5 : 600);
      }
      const [rx, tx] = provisioning ? ['2adc', '2adb'] : ['2ade', '2add'];
      if (!g.chars.includes(tx)) throw new Error(provisioning && g.chars.includes('2add') ? '이미 다른 앱이나 기기에 등록된 조명입니다. 새로 등록하려면 조명의 블루투스를 초기화하세요.' : !provisioning && g.chars.includes('2adb') ? '아직 등록하지 않은 조명입니다. 더보기의 조명 추가에서 등록하세요.' : '조명의 블루투스 서비스를 찾지 못했습니다. 조명이 아닌 기기일 수 있습니다.');
      this.tx = tx; await this.hub.bt.notify(id, rx);
    }
    async raw(pdu) { const id = this.id; for (const p of split(pdu, this.max)) { if (this.id !== id || !id) throw new Error('조명과 연결이 끊겼습니다.'); await this.hub.bt.write(id, this.tx, H(p)); } }
    async allow() { for (const p of this.mesh.filter(this.codec.listed ? this.lights.map(l => l.node.addr) : null)) await this.raw(p); }
    async open(id) {
      this.set('connecting');
      try {
        await this.attach(id, false); await this.allow(); await wait(this.hub.fast ? 5 : 250);
        if (this.id !== id) throw new Error('조명과 연결이 끊겼습니다.'); // 연결이 끝나기 전에 끊긴 경우
        this.heard = this.hub.now();
        // 사용자가 직접 고른 조명은 다른 사람의 것일 수 있어, 우리 네트워크의 응답이 오는지 확인합니다.
        if (this.hub.bt.manual) { for (let i = 0; i < 40 && !this.proof; i++) await wait(this.hub.fast ? 10 : 100); if (this.id !== id) throw new Error('조명과 연결이 끊겼습니다.'); if (!this.proof) throw new Error('이 앱에 등록된 조명이 아니거나 응답이 없습니다.'); this.hub.bt.remember(this.brand, id); }
        this.fails = 0; this.pollAt = 0; for (const h of this.health.values()) h.asked = 0; for (const s of this.sh.values()) if (!s.ok) s.settle = 1; this.set('ready');
      } catch (e) { this.fails++; this.retryAt = this.hub.now() + Math.min(15000, 800 * 2 ** this.fails); await this.close(); this.set('idle'); throw e; }
    }
    async close() { const id = this.id; this.id = null; if (id) { try { await this.hub.bt.disconnect(id); } catch {} } }
    // 끊겨 있으면 다시 연결될 때까지 잠시 기다립니다. 방금 기다렸다 실패했으면 조명마다 또 기다리지 않습니다.
    async back() {
      const t = this.hub.now(), ms = this.hub.fast ? 1500 : 12000; if (this.state !== 'ready' && t - (this.gave || 0) < 5000) return false;
      while (this.state !== 'ready') { if (this.hub.power === 'off' || this.hub.power === 'denied') return false; if (this.hub.now() - t > ms) { this.gave = this.hub.now(); return false; } await wait(this.hub.fast ? 10 : 100); }
      return true;
    }
    lost() { this.id = null; if (this.want) { this.want.no(new Error('조명과 연결이 끊겼습니다. 가까이에서 다시 해보세요.')); this.want = null; } if (!this.pausing) { this.retryAt = this.hub.now() + 400; this.set('idle'); } }

    async onData(bytes) {
      this.heard = this.hub.now(); const pdu = this.join(bytes); if (!pdu) return;
      if ((pdu[0] & 63) === 3) { if (this.want) { const w = this.want; this.want = null; w.ok(pdu); } else this.inbox.push(pdu); return; }
      const iv = this.mesh.txIv, r = this.mesh.receive(pdu); if (!r) return; this.proof = true;
      if (r.beacon && this.codec.listed && this.mesh.txIv !== iv) this.allow().catch(() => {}); // 네트워크 번호가 바뀌면 앞서 보낸 허용 목록은 무시됐을 수 있습니다
      if (r.reply) this.raw(r.reply).catch(() => {});
      for (const w of [...this.waiters]) if (w.test(r)) { this.waiters.splice(this.waiters.indexOf(w), 1); w.ok(r); }
      if (r.msg && !r.other) this.note(r.dev ? '설정' : r.dst === REPLY ? '답(1)' : '답', r.src, r.msg);
      if (!r.msg || r.dev) return; if (!r.other) { this.mute = 0; if (this.hub.now() - this.jumpAt > 600000) this.jumps = 0; }
      // 다른 사람이 방금 이 조명을 조작함: 확인 안 된 우리 명령을 다시 보내 다투지 않고, 조명에 물어 결과를 따릅니다.
      if (r.other) { if (this.codec.isSet(r.msg)) for (const l of this.lights) if (r.dst === l.node.addr || r.dst === ALL) { const s = this.shadow(l); s.settle = s.nag = 0; s.redo = null; s.ok = true; s.yield = this.hub.now(); this.healthOf(l).asked = 0; this.pollAt = Math.max(this.pollAt, this.hub.now() + 150); } return; }
      const l = this.lights.find(x => x.node.addr === r.src); if (!l) return;
      const d = this.codec.decode(r.msg, l), h = this.healthOf(l); h.seen = this.hub.now(); h.miss = 0; h.ever = true; if (h.off) { h.off = false; this.hub.changed(); }
      if (!d || this.testing) return;
      if (this.codec.raw && !l.wide && this.codec.raw(r.msg) > 100) l.wide = true; // 100을 넘는 값을 쓰는 것이 확인된 튜브는 단위를 바꾸지 않습니다
      if (d.battery) { h.battery = d.battery; this.hub.changed(); }
      const s = this.shadow(l), want = this.hub.engine.frame(this.hub.now())[l.id]; // 방금 누른 조작까지 포함한 최신 값과 비교
      if (!d.mode) { if (d.other === 7 && !want.fx && !s.settle && !s.redo && s.tries++ < 4) this.again(s, true); else if (!d.battery) s.ok = true; return; }
      // 아직 보낼 것이 남았거나 방금 바꾼 조명이면, 늦게 도착한 옛 상태를 무시합니다.
      if (this.hub.now() - s.at < 300 || s.settle || s.redo || this.codec.plan(l, want, s)) return;
      const sig = JSON.stringify(d), lum = x => x.on ? x.int : 0, same = s.base === sig || (s.sent || []).some(x => Math.abs(x - lum(d)) < (l.dim100 ? .51 : .11)), cut = !want.on && (this.hub.engine.blackout || !!this.hub.engine.solo || !this.hub.engine.master);
      // 밝기 단위(0~100 또는 0~1000)가 기종 문서와 다른 튜브: 100을 넘는 값이 거듭 안 먹으면 단위를 바꿔 다시 보냅니다.
      if (this.codec.raw && !s.ok && want.on && !l.wide) {
        const got = this.codec.raw(r.msg), big = !l.dim100 && s.int > 100 && got <= 100, none = l.dim100 && h.unit === 1 && s.int > 0 && got === 0;
        if ((big && !h.unit || none) && (h.low = (h.low || 0) + 1) > 2) { h.low = 0; h.unit = (h.unit || 0) + 1; this.hub.engine.do({ t: 'light.edit', id: l.id, dim100: big }, this.hub.now()); Object.assign(s, { int: null, tries: 0, redo: null }); this.hub.changed(true); return; }
      }
      // 명령이 유실됐으면 다시 보냄. 다만 명령 전 상태도, 우리가 보낸 값도 아니라면 다른 사람이 만진 것일 수 있어 한 번만 고집합니다. 소등·솔로로 꺼야 할 때는 더 여러 번.
      if (!s.ok && !this.match(l, want, d) && s.tries++ < (cut ? 8 : same ? 4 : 1)) { this.again(s); return; }
      s.ok = true; s.nag = 0; s.yield = 0; s.base = sig; if (d.on && this.match(l, want, d)) s.sure = s.look; if (this.hub.engine.adopt(l.id, d)) { this.assume(l, s); this.hub.changed(true); }
      // 소등·솔로 중인데 본체에서 켰거나 전원이 다시 들어와 켜진 조명. 멋대로 끄지 않고 알려만 줍니다.
      const lit = !!d.on && cut; if (lit !== !!h.lit) { h.lit = lit; this.hub.changed(); }
    }
    match(l, o, d) { return !o.on ? !d.on : d.on && Math.abs(d.int - o.int) < (l.dim100 ? .51 : .11) && (o.mode === 'hsi' ? d.mode === 'hsi' && d.hue === o.hue && d.sat === o.sat : !l.cct || (d.mode === 'cct' && d.cct === o.cct)); }
    again(s, wasFx) { s.settle = 0; s.redo = { at: 0, wasFx: !!wasFx, look: '', lum: s.lum }; }
    // 앱을 켠 직후에는 "이미 화면과 같은 상태"라고 보고 아무것도 보내지 않습니다. 앱을 열었다고 현장 조명이 바뀌면 안 되기 때문입니다.
    assume(l, s) { const o = this.hub.engine.frame(this.hub.now())[l.id]; for (let i = 0; i < 8; i++) { const p = this.codec.plan(l, o, s); if (!p) break; Object.assign(s, p.set); } s.ok = true; s.settle = 0; s.redo = null; }
    healthOf(l) { let h = this.health.get(l.id); if (!h) this.health.set(l.id, h = { seen: 0, miss: 0, off: false, ever: false }); return h; }
    until(test, ms) { return new Promise((ok, no) => { const w = { test, ok }; this.waiters.push(w); setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) { this.waiters.splice(i, 1); no(new Error('조명이 응답하지 않습니다. 가까이에서 다시 해보세요.')); } }, ms); }); }

    // 확인 응답이 필요한 설정 명령
    async ask(addr, msg, key, op, ms, tries) {
      let err;
      for (let t = 0; t < (tries || 4); t++) {
        const got = this.until(r => r.msg && r.dev && r.src === addr && (typeof op === 'function' ? op(r.msg) : op.every((x, i) => r.msg[i] === x)), ms || (this.hub.fast ? 150 : 2500)); got.catch(() => {});
        const a = this.mesh.access(addr, msg, key); let block = 0;
        if (a.n) { const w = { test: r => { if (r.ack && r.src === addr && r.zero === a.zero) block |= r.block; return false; } }; this.waiters.push(w); for (const p of a.pdus) await this.raw(p); for (let k = 0; k < 3; k++) { await wait(this.hub.fast ? 20 : 500); if (block === 2 ** (a.n + 1) - 1) break; for (let o = 0; o <= a.n; o++) if (!(block & (1 << o))) await this.raw(a.again(o)); } this.waiters.splice(this.waiters.indexOf(w), 1); }
        else await this.raw(a.pdus[0]);
        try { return (await got).msg; } catch (e) { err = e; }
      }
      throw err;
    }

    // 연결은 됐는데 아무도 답하지 않으면, 다른 기기가 같은 번호로 더 앞선 순서 번호를 써서 우리 명령이 무시되는 것일 수 있습니다. 조금씩 크게 건너뛰어 봅니다.
    behind() { if (this.mesh.low && ++this.mute % 4 === 0 && this.jumps < 5) { this.mesh.skip(256 * 4 ** this.jumps++); this.jumpAt = this.hub.now(); } }
    note(what, addr, msg) { this.log.push(`${what} ${addr.toString(16)} ${H(msg)}`); if (this.log.length > 150) this.log.shift(); }
    // 엔진을 거치지 않고 밝기를 직접 바꿔 봅니다. 앱의 상태 때문인지, 조명이 명령을 무시하는지 가려냅니다.
    async trial(l, say) {
      const a = l.node.addr, out = [], T = this.hub.fast ? 60 : 1300; this.testing = true;
      const go = async (name, msg, dst, src) => { const seen = [], old = this.note; this.note = (w, x, m) => { if (x === a && w !== '보냄') seen.push(H(m)); old.call(this, w, x, m); }; try { say(name); if (msg) { await this.raw(this.mesh.access(dst || a, msg, null, src).pdus[0]); await wait(T); } await this.raw(this.mesh.access(a, this.codec.ask(), null, src).pdus[0]); await wait(T); } finally { delete this.note; } out.push(`${name}: ${[...new Set(seen)].join(' , ') || '답 없음'}`); };
      try {
        await go('처음'); for (const [name, msg] of this.codec.trial(l)) await go(name, msg);
        if (this.brand === 'sidus') { const m = this.codec.trial(l); await go('예전 번호 · ' + m[1][0], m[1][1], a, this.mesh.s.src); await go('전체에게 · ' + m[2][0], m[2][1], ALL); }
      } finally { this.testing = false; }
      return out;
    }

    // 설정 명령에 답하지 않는 조명이 실제로는 제어 명령을 알아듣는지, 상태를 물어 확인합니다.
    async probe(addr) {
      for (let t = 0; t < 3; t++) {
        const got = this.until(r => r.msg && !r.dev && !r.other && r.src === addr, this.hub.fast ? 150 : 2000); got.catch(() => {}); if (t && this.mesh.low && !this.testing) this.mesh.skip(256);
        await this.raw(this.mesh.access(addr, this.codec.ask()).pdus[0]); try { await got; return true; } catch {}
      }
      return false;
    }

    async step(out) {
      const now = this.hub.now(), e = this.hub.engine, sp = SPEED[e.settings.speed] || SPEED.normal; if (this.busy || this.testing || this.state !== 'ready') return;
      // 연결된 것처럼 보이지만 실제로는 끊겼거나, 평소 응답하던 조명들이 모두 15초 넘게 조용하면 다시 연결합니다.
      if (!this.id || (now - this.heard > 15000 && this.lights.some(l => this.healthOf(l).ever))) { await this.close(); this.lost(); return; }
      const cut = e.blackout; if (cut && !this.wasCut) this.wide = [0, 0, 500, 1500].map(x => now + x); if (!cut) this.wide = null; this.wasCut = cut;
      if (now < this.next - 12) return;
      let job = null;
      if (this.wide && this.wide.length && now >= this.wide[0]) { const first = this.wide.length > 2; job = { addr: ALL, msg: this.codec.off(), done: () => { if (this.wide) this.wide.shift(); if (first) for (const l of this.lights) Object.assign(this.shadow(l), { on: null, pre: 0, look: '', int: null, ok: false, tries: 0, nag: 0 }); } }; } // 전체 소등은 한 번에 모두에게. 받았는지 알 수 없으므로 뒤이어 한 대씩 확인합니다
      if (!job) {
        let best = null;
        for (const l of this.lights) {
          const s = this.shadow(l), o = out[l.id];
          let p = this.codec.plan(l, o, s); const h = this.healthOf(l);
          if (!p && s.settle && now >= s.settle && s.blind > 0 && o.on) { this.again(s, !o.fx); s.settle = now + 700; } // 효과를 켜고 끈 것은 응답으로 확인되지 않으므로 몇 번 더 보냅니다
          else if (!p && s.settle && now >= s.settle) { s.settle = 0; s.nags = 0; if (!s.ok) { s.nag = now + 350; h.asked = 0; this.pollAt = Math.min(this.pollAt, now); } }
          else if (!p && !s.ok && !s.redo && s.nag && now >= s.nag) this.again(s);
          if (!p && s.redo) { p = this.codec.plan(l, o, s.redo); if (!p) { s.redo = null; h.asked = 0; h.miss = 0; s.nag = (s.nags = (s.nags || 0) + 1) < (e.blackout ? 25 : 5) ? now + (e.blackout ? 600 : 400 * 2 ** s.nags) : 0; this.pollAt = Math.min(this.pollAt, now + 120); } else p = { ...p, redo: true }; }
          if (!p || now - s.at < (p.urgent && !p.redo ? 30 : sp.each)) continue;
          const score = (p.redo ? 1e12 : 0) + (p.urgent ? 0 : 1e11) + (h.off ? 5e11 : 0) + s.at; if (!best || score < best.score) best = { l, s, p, score };
        }
        // 앱이 만드는 효과는 쉬지 않고 명령을 내므로, 상태 확인이 밀리면 한 번 양보합니다.
        if (best && now > this.pollAt + 400 && e.phoneFx(best.l)) best = null;
        if (best) job = { addr: best.l.node.addr, msg: best.p.msg, done: () => { const s = best.s; Object.assign(best.p.redo ? s.redo : s, best.p.set); s.at = this.hub.now(); if (best.p.redo && best.p.set.wasFx != null) s.blind--; if (!best.p.redo) { const i = out[best.l.id].on ? out[best.l.id].int : 0; if (!s.sent || s.sent[0] !== i) s.sent = [i, ...(s.sent || [])].slice(0, 5); s.ok = false; s.tries = 0; s.redo = null; s.nag = 0; s.settle = e.phoneFx(best.l) ? 0 : s.at + 450; } } };
        else if (now >= this.pollAt && this.lights.length) {
          const due = x => { const q = this.healthOf(x); return q.asked ? (now - q.asked) / (!this.shadow(x).yield && (this.shadow(x).ok || this.hub.engine.phoneFx(x)) ? (q.miss && q.miss < 5 ? 2500 : 6000) : q.miss < 6 ? 500 : 3000) : 1e9; }, l = this.lights.reduce((a, b) => due(a) >= due(b) ? a : b), h = this.healthOf(l), power = this.codec.askPower && MODELS[l.model].battery && this.shadow(l).ok && !this.shadow(l).yield && (!h.battery || (h.turn = ((h.turn || 0) + 1) % 5) === 0) && !(h.flip = !h.flip && !h.battery);
          this.pollAt = now + (this.lights.some(x => !this.healthOf(x).asked) ? 80 : this.lights.some(x => this.shadow(x).yield || (!this.shadow(x).ok && !this.hub.engine.phoneFx(x))) ? 250 : Math.max(400, 6000 / this.lights.length));
          job = { addr: l.node.addr, msg: power ? this.codec.askPower() : this.codec.ask(), done: () => { h.asked = this.hub.now(); h.miss++; this.behind(); if (h.miss > 4 && now - h.seen > 20000 && h.ever && !h.off) { h.off = true; this.hub.changed(); } } };
        }
      }
      if (!job) return;
      this.busy = true; this.next = Math.max(this.next, now - 12) + sp.gap;
      try { await this.raw(this.mesh.access(job.addr, job.msg).pdus[0]); job.done(); this.hub.count++; if (this.codec.isSet(job.msg)) this.note('보냄', job.addr, job.msg); } catch { /* 연결이 끊기면 lost()가 처리하고 다시 연결된 뒤 이어서 보냅니다 */ } finally { this.busy = false; }
    }
  }

  class Hub {
    // bt: 블루투스 어댑터, opts: { networks, onChange(값도바뀜), onSave, now, fast }
    constructor(engine, bt, opts) {
      Object.assign(this, { engine, bt, now: opts.now || Date.now, fast: !!opts.fast, onChange: opts.onChange || (() => {}), onSave: opts.onSave || (() => {}) });
      this.nets = opts.networks || {}; for (const b in BRANDS) if (!this.nets[b]) this.nets[b] = Mesh.create();
      this.links = {}; for (const b in BRANDS) this.links[b] = new Link(this, b, this.nets[b]);
      this.seen = new Map(); this.power = 'unknown'; this.count = 0; this.scanning = false; this.discover = false; this.pairing = false; this.last = null;
      bt.on('state', s => { this.power = s; for (const l of Object.values(this.links)) if (s === 'on') { l.fails = 0; l.retryAt = 0; } else if (l.id) l.lost(); this.changed(); });
      bt.on('adv', a => this.onAdv(a));
      bt.on('notify', n => { for (const l of Object.values(this.links)) if (l.id === n.id && n.char !== 'fff1') l.onData(U(n.hex)); });
      bt.on('disconnect', d => { for (const l of Object.values(this.links)) if (l.id === d.id) l.lost(); });
    }
    dirty() { this.onSave(); }
    changed(values) { this.onChange(!!values); }
    onAdv(a) {
      const prov = a.data && a.data['1827'], prox = a.data && a.data['1828'], t = this.now();
      if (a.services.includes('1827')) { const old = this.seen.get(a.id), rssi = old ? old.rssi + (a.rssi - old.rssi) * .3 : a.rssi, at = x => x > -58 ? 3 : x > -75 ? 2 : 1; // 신호가 출렁여도 목록 순서가 자꾸 바뀌지 않게 다듬습니다
        if (!old) this.no = (this.no || 0) + 1; const near = !old ? at(rssi) : at(rssi + 3) < old.near ? old.near - 1 : at(rssi - 3) > old.near ? old.near + 1 : old.near;
        this.seen.set(a.id, { id: a.id, no: old ? old.no : this.no, name: a.name || (old && old.name) || '', rssi, near, at: t, key: prov || (old && old.key) || '' }); if (!old) this.changed(); }
      else this.seen.delete(a.id);
      if (!prox || this.pairing) return;
      for (const l of Object.values(this.links)) {
        if (l.state !== 'idle' || !l.lights.length || t < l.retryAt) continue;
        if (l.mesh.owns(U(prox), l.lights.map(x => x.node.addr))) { l.open(a.id).catch(() => {}); break; }
      }
    }
    async tick() {
      const now = this.now(), out = this.last = this.engine.frame(now);
      // 웹 블루투스에서는 광고를 볼 수 없으므로, 전에 연결했던 조명들에 차례로 다시 연결합니다.
      if (this.bt.manual && !this.pairing && this.power !== 'off') for (const l of Object.values(this.links)) if (l.state === 'idle' && l.lights.length && now >= l.retryAt) { const k = this.bt.known(l.brand); if (k.length) l.open(k[l.fails % k.length]).catch(() => {}); }
      const need = this.discover || Object.values(this.links).some(l => l.state === 'idle' && l.lights.length);
      if (this.power === 'on' && need !== this.scanning) { this.scanning = need; this.bt.scan(need); }
      for (const [k, v] of this.seen) if (now - v.at > 12000) { this.seen.delete(k); this.changed(); }
      if (!this.pairing) await Promise.all(Object.values(this.links).map(l => l.step(out)));
      return out;
    }
    tags(d) { return [d.id, ...(d.key.length >= 32 && !/^(..)\1{15}/.test(d.key) ? ['u' + d.key.slice(0, 32)] : [])]; }
    // 가까운 조명부터. 이름으로 기종을 모르면 전에 고른 기종을 제안합니다.
    found() { return [...this.seen.values()].sort((a, b) => b.near - a.near || a.no - b.no).map(d => { const model = match(d.name), old = !model && this.tags(d).map(k => this.engine.known[k]).find(k => MODELS[k]); return { ...d, model: model || old || null, again: !!old, was: this.before(this.tags(d)).map(l => l.id) }; }).map(d => ({ ...d, brand: d.model ? MODELS[d.model].brand : /nan|pavo/i.test(d.name) ? 'nanlite' : /aputure|amaran|ls |storm|mc|b7c/i.test(d.name) ? 'sidus' : null })); }

    // 고유 번호가 같은, 이미 등록된 조명. 초기화했다가 다시 등록하는 조명일 수 있습니다.
    before(tags) { return this.engine.lights.filter(l => l.tags && l.tags.some(t => tags.includes(t))); }
    // 마지막으로 답한 시각. 초기화한 조명은 옛 번호로 다시 답하지 않습니다.
    heard(l) { return this.links[l.brand].healthOf(l).seen || 0; }
    // 방금 등록한 조명(lid)을 전에 쓰던 조명(old)의 자리에 잇습니다.
    rejoin(lid, old) {
      if (this.pairing) throw new Error('다른 조명을 등록하는 중입니다.'); const l = this.engine.light(lid), link = l && this.links[l.brand]; if (!l) throw new Error('이미 삭제된 항목입니다.');
      this.engine.do({ t: 'light.rejoin', id: old, from: lid }, this.now());
      for (const m of [link.sh, link.health]) { if (m.has(lid)) m.set(old, m.get(lid)); else m.delete(old); m.delete(lid); }
      link.sync(); this.dirty(); this.changed(true); return this.engine.light(old);
    }

    // 새 조명 등록. 성공하면 엔진에 넣고 그 조명을 돌려줍니다.
    async pair(id, model, name, onStep, brand) {
      if (this.pairing) throw new Error('다른 조명을 등록하는 중입니다.');
      const unsure = !model, tags = this.seen.has(id) ? this.tags(this.seen.get(id)) : [id]; if (unsure) model = GUESS[brand]; const m = MODELS[model]; if (!m) throw new Error('조명 기종을 선택하세요.');
      const link = this.links[m.brand], mesh = link.mesh, addr = mesh.s.next; this.pairing = true; link.pausing = true; let info = null;
      try {
        await link.close(); link.set('pairing'); onStep('조명에 연결하는 중');
        await link.attach(id, true);
        const io = { send: p => link.raw(p), recv: ms => link.inbox.length ? Promise.resolve(link.inbox.shift()) : new Promise((ok, no) => { const w = { ok, no }; link.want = w; setTimeout(() => { if (link.want === w) { link.want = null; no(new Error('조명이 응답하지 않습니다. 가까이에서 다시 해보세요.')); } }, this.fast ? 1500 : ms); }) };
        info = await provision(io, mesh, addr, onStep);
        // 등록된 순간부터 키를 잃으면 조명을 초기화해야 하므로 설정이 끝나기 전에 먼저 저장합니다.
        mesh.s.next = addr + info.elements; this.dirty();
        const lid = 'L' + H(C.random(4)); this.engine.do({ t: 'light.add', id: lid, model, unsure, tags, name: name || (unsure ? this.engine.free(NEW) : ''), node: { addr, key: info.devKey, elements: info.elements, ready: false } }, this.now()); link.sync(); this.seen.delete(id); this.dirty();
        await link.close(); onStep('조명을 설정하는 중'); await this.configure(lid, id, onStep);
        return this.engine.light(lid);
      } catch (e) {
        const l = info && this.engine.lights.find(x => x.node && x.node.addr === addr && x.brand === m.brand);
        if (l) throw Object.assign(new Error('등록은 됐지만 설정을 마치지 못했습니다. ' + e.message), { lid: l.id });
        throw e;
      } finally { this.pairing = false; link.pausing = false; if (link.state !== 'ready') { await link.close(); link.set('idle'); } this.changed(true); }
    }
    async configure(lid, hint, onStep) {
      const l = this.engine.light(lid), link = this.links[l.brand], { addr } = l.node, key = U(l.node.key), say = s => { stage = s; if (onStep) onStep('조명 설정: ' + s); }; let err, stage = '', keyed = false;
      for (let t = 0; t < 4; t++) {
        try {
          if (link.state !== 'ready') { say('다시 연결'); await wait(this.fast ? 20 : 1200); const id = await this.findProxy(link, addr, hint); await link.attach(id, false); await link.allow(); await wait(this.fast ? 5 : 300); if (link.id !== id) throw new Error('조명과 연결이 끊겼습니다.'); link.heard = this.now(); link.set('ready'); }
          const known = link.codec.models, one = async (x, tries) => { const m = config.bind(addr + x.element, x.model), r = await link.ask(addr, m, key, r => r[0] === 0x80 && r[1] === 0x3e && m.subarray(2).every((b, i) => r[i + 3] === b), 0, tries); return r[2] === 0; };
          // 제조사 기능은 하나 이상 꼭 연결돼야 하고, 표준 기능은 거절하거나 답이 없어도 넘어갑니다.
          const bind = async v => {
            const id = link.id, own = v.filter(x => x.model.length === 4); let ok = 0, quiet = 0; for (const x of own) if (await one(x)) ok++; if (!ok) return 0;
            const rest = v.filter(x => x.model.length === 2); for (let i = 0; i < rest.length && quiet < 3; i++) { say(`제어 기능 연결 ${i + 1}/${rest.length}`); try { await one(rest[i], 2); } catch (e) { if (link.id !== id) throw e; quiet++; } }
            return ok;
          };
          const addKey = async tries => { const k = await link.ask(addr, config.appKeyAdd(link.mesh.app), key, [0x80, 0x03], 0, tries); if (k[2] === 6 && known) return 'taken'; if (k[2] !== 0) throw Object.assign(new Error(`조명이 제어 키를 거절했습니다(코드 ${k[2]}).`), { no: true }); keyed = true; };
          const listed = async () => { say('구성 정보 확인'); const v = config.models(await link.ask(addr, config.composition(), key, [2])); if (!v.some(x => x.model.length === 4)) throw new Error('이 조명에서 제어 기능을 찾지 못했습니다.'); return v; };
          if (known) {
            // 제어 기능 번호를 이미 아는 제조사(Nanlite)는 구성 정보를 묻지 않습니다. 답이 없어도 명령은 받았을 수 있어, 끝에 실제로 말을 듣는지로 판단합니다.
            const id = link.id, quiet = async f => { try { return await f(); } catch (e) { if (e.no || !id || link.id !== id) throw e.no ? e : new Error('조명과 연결이 끊겼습니다.'); return null; } };
            // 이미 우리 키로 쓰고 있는 튜브가 없으면 공장 키에 맞춥니다.
            if (link.codec.factoryKey && link.mesh.s.appKey !== link.codec.factoryKey && !link.lights.some(x => x.id !== lid && x.node.ready)) { link.mesh.setApp(link.codec.factoryKey); keyed = false; this.dirty(); }
            let taken = false; if (!keyed) { say('제어 키 전달'); taken = await quiet(() => addKey(2)) === 'taken'; }
            // 자리가 차 있다고 해도 같은 키일 수 있으니 먼저 말을 듣는지 보고, 아니면 옛 키를 지우고 다시 넣습니다.
            if (taken) {
              say('기존 키 확인'); await quiet(() => one(known[0], 2));
              if (!await link.probe(addr)) {
                say('기존 키 교체'); const d = await quiet(() => link.ask(addr, config.appKeyDelete(), key, [0x80, 0x03], 0, 2)); if (d && d[2] !== 0) throw new Error(`조명이 기존 제어 키를 지우지 못하게 합니다(코드 ${d[2]}).`);
                say('제어 키 전달'); if (await quiet(() => addKey(2)) === 'taken') throw new Error('조명이 제어 키를 거절했습니다(코드 6).');
              }
            }
            say('제어 기능 연결'); const ok = await quiet(() => one(known[0], 2));
            if (ok === false) { const v = await listed(); say('제어 기능 연결'); if (!await bind(v)) throw new Error('조명이 제어 기능 연결을 거절했습니다.'); }
            else if (!ok) { say('응답 확인'); if (!await link.probe(addr)) throw new Error('조명이 설정 명령에 답하지 않습니다.'); }
          } else {
            const v = await listed(); if (!keyed) { say('제어 키 전달'); await addKey(); } say('제어 기능 연결'); if (!await bind(v)) throw new Error('조명이 제어 기능 연결을 거절했습니다.');
            say('응답 확인'); await link.probe(addr); // 답이 없어도 등록은 마치고, 확인 화면에서 알려 줍니다
          }
          l.node.ready = true; if (hint && this.bt.manual) this.bt.remember(l.brand, hint); link.sh.delete(lid); link.shadow(l); link.healthOf(l).asked = 0; // 첫 조작 전에 기준값을 잡아 둬야, 등록 직후 누른 버튼을 이미 보낸 값으로 착각하지 않습니다
          link.pollAt = 0; this.dirty(); return;
        } catch (e) { err = new Error(`[${stage}] ${e.message}`); await link.close(); link.state = 'pairing'; }
      }
      throw err;
    }
    async choose(brand, all) { const l = this.links[brand], id = await this.bt.pick('mesh', all); if (l.state === 'ready') return; await l.close(); await l.open(id); }
    findProxy(link, addr, hint) {
      if (this.bt.manual) { const id = hint || this.bt.known(link.brand)[0]; return id ? Promise.resolve(id) : Promise.reject(new Error('먼저 조명에 연결하세요.')); }
      return new Promise((ok, no) => {
        let any = null; const off = this.bt.on('adv', a => { const d = a.data && a.data['1828']; if (!d) return; const o = link.mesh.owns(U(d), [addr]); if (a.id === hint && (o || !hint)) return end(a.id); if (o && o.addr === addr) return end(a.id); if (o) any = a.id; });
        const end = id => { clearTimeout(t1); clearTimeout(t2); off(); if (!this.scanning) this.bt.scan(false); id ? ok(id) : no(new Error('등록한 조명을 다시 찾지 못했습니다.')); };
        const t1 = setTimeout(() => any && end(any), this.fast ? 60 : 4000), t2 = setTimeout(() => end(any), this.fast ? 400 : 12000); this.bt.scan(true);
      });
    }
    async finish(lid, onStep) {
      const l = this.engine.light(lid), link = this.links[l.brand]; if (this.pairing) throw new Error('다른 조명을 등록하는 중입니다.');
      this.pairing = link.pausing = true;
      try { await this.configure(lid, null, onStep); } finally { this.pairing = link.pausing = false; if (link.state !== 'ready') { await link.close(); link.set('idle'); } this.changed(true); }
    }
    // 조명을 우리 네트워크에서 풀어 제조사 앱에서 다시 쓸 수 있게 합니다. 
    // 응답이 없으면 목록에 남기고 false를 돌려줍니다. 지워 버리면 키를 잃어 본체에서 초기화해야 하기 때문입니다. force면 응답과 관계없이 지웁니다.
    async remove(lid, force) {
      const l = this.engine.light(lid), link = this.links[l.brand]; let freed = false;
      if (this.pairing) throw new Error('다른 조명을 등록하는 중입니다.');
      // 연결을 이어 주던 조명을 풀면 연결이 끊깁니다. 묻는 사이에 끊겼으면 다시 연결한 뒤 한 번 더 묻습니다.
      if (l.node && !force) for (let k = 0; k < 2 && !freed; k++) { if (!await link.back()) break; const n = link.nth; try { await link.ask(l.node.addr, config.reset(), U(l.node.key), [0x80, 0x4a], this.fast ? 100 : 1200); freed = true; } catch { if (link.nth === n && link.state === 'ready') break; } }
      if (!this.engine.light(lid)) return freed; if (l.node && !freed && !force) return false;
      this.engine.do({ t: 'light.del', id: lid }, this.now()); link.sh.delete(lid); link.health.delete(lid); link.sync(); if (!link.lights.length) { await link.close(); link.set('idle'); }
      this.dirty(); this.changed(true); return freed;
    }
    // 문제를 찾을 때 쓰는 점검 정보. 조명이 보낸 답만 담고 키는 넣지 않습니다.
    async report(lid) {
      const l = this.engine.light(lid), link = this.links[l.brand]; if (!l.node) return '등록되지 않은 조명입니다.';
      let heard = null; if (link.state === 'ready' && !this.pairing) { heard = await link.probe(l.node.addr).catch(() => false); }
      return [`${MODELS[l.model].maker} ${MODELS[l.model].name}`, `연결 ${link.state} · 설정 ${l.node.ready ? '끝남' : '덜 됨'} · 기능 묶음 ${l.node.elements}개 · 번호 ${l.node.addr.toString(16)}`, `상태 질문에 답 ${heard == null ? '확인 못 함' : heard ? '있음' : '없음'}`, `앱 상태: 전체 ${this.engine.blackout ? 'OFF' : 'ON'} · 전체 밝기 ${this.engine.master}% · 일부만 켜기 ${this.engine.solo ? '켜짐' : '꺼짐'}`, `화면 값 ${JSON.stringify(this.engine.values[lid])}`, `보낼 값 ${JSON.stringify(this.engine.frame(this.now())[lid])}`, ...link.log.filter(x => [l.node.addr.toString(16), 'ffff'].includes(x.split(' ')[1])).reduce((o, x) => { const p = o[o.length - 1]; if (p && p[0] === x) p[1]++; else o.push([x, 1]); return o; }, []).slice(-40).map(([x, n]) => n > 1 ? `${x} ×${n}` : x)].join('\n');
    }
    async trial(lid, say) {
      const l = this.engine.light(lid), link = this.links[l.brand]; if (link.state !== 'ready' || this.pairing || link.testing) throw new Error('조명이 연결된 뒤 다시 해보세요.');
      try { return await link.trial(l, say); } finally { for (const x of link.lights) this.enforce(x.id); }
    }
    // 소등 중에 본체에서 켜진 조명을 다시 끕니다.
    enforce(id) { const l = this.engine.light(id), link = l && l.node && this.links[l.brand]; if (link) { Object.assign(link.shadow(l), { on: null, pre: 0, int: null, look: '', ok: false, tries: 0 }); link.healthOf(l).lit = false; this.changed(); } }
    status(l) {
      const link = this.links[l.brand], h = link.healthOf(l), battery = h.battery && !h.battery.ac ? h.battery.pct : null;
      const s = !l.node ? 'none' : !l.node.ready ? 'setup' : this.power !== 'on' ? 'bt' : link.state !== 'ready' ? 'link' : h.off ? 'lost' : h.lit && (this.engine.blackout || this.engine.solo || !this.engine.master) ? 'lit' : h.ever ? 'ok' : 'unsure';
      return { s, battery, min: h.battery ? h.battery.min : 0 };
    }
  }
  const api = { Hub, SPEED };
  if (node) module.exports = api; else root.LRHub = api;
})(typeof self !== 'undefined' ? self : this);
