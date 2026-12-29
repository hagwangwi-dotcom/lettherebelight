// 기종 정보와 제조사별 명령. 명령 형식은 공개 문서(amaran-mcp·amaran-hacs, nanlite-reverse-engineering, 모두 MIT)와 nanparty 문서를 참고해 새로 작성했습니다.
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./crypto.js') : root.LRCrypto;
  const A = ['explosion', 'faulty', 'fireworks', 'lightning', 'paparazzi', 'pulse', 'strobe', 'tv'], K = ['police', 'faulty', 'fire', 'fireworks', 'lightning', 'paparazzi', 'party', 'pulse', 'tv'];
  const FULL = [...new Set([...A, ...K, 'candle', 'club', 'chase', 'welding'])];
  // watt: 최대 소비전력, est: 제조사 표기를 확인하지 못한 추정값
  const MODELS = {
    ls600c: { name: 'LS 600c Pro', maker: 'Aputure', brand: 'sidus', cct: [2300, 10000], color: true, gm: true, watt: 720, fx: FULL, find: /600c/i },
    ls600d: { name: 'LS 600d', maker: 'Aputure', brand: 'sidus', cct: null, color: false, gm: false, watt: 720, est: true, fx: A, find: /600d/i },
    storm700x: { name: 'STORM 700x', maker: 'Aputure', brand: 'sidus', cct: [2500, 10000], color: true, gm: true, watt: 880, fx: [...A, 'fire', 'candle'], find: /700x/i },
    ls1200d: { name: 'LS 1200d Pro', maker: 'Aputure', brand: 'sidus', cct: null, color: false, gm: false, watt: 1440, fx: A, find: /1200d/i },
    storm1200x: { name: 'STORM 1200x', maker: 'Aputure', brand: 'sidus', cct: [2500, 10000], color: false, gm: true, watt: 1550, fx: [...A, 'fire'], find: /1200x/i },
    mcpro: { name: 'MC Pro', maker: 'Aputure', brand: 'sidus', cct: [2000, 10000], color: true, gm: true, watt: 10, est: true, battery: true, fx: FULL, find: /mc ?pro/i },
    b7c: { name: 'B7c', maker: 'Aputure', brand: 'sidus', cct: [2000, 10000], color: true, gm: true, watt: 10, est: true, battery: true, fx: K, find: /b7c/i },
    f21c: { name: 'F21c', maker: 'amaran', brand: 'sidus', cct: [2500, 7500], color: true, gm: true, watt: 120, est: true, fx: K, find: /f21c/i },
    a150c: { name: '150c', maker: 'amaran', brand: 'sidus', cct: [2500, 7500], color: true, gm: true, watt: 180, est: true, fx: K, find: /150c/i },
    a300c: { name: '300c', maker: 'amaran', brand: 'sidus', cct: [2500, 7500], color: true, gm: true, watt: 360, fx: K, find: /300c/i },
    pt15x: { name: 'PavoTube II 15X', maker: 'Nanlite', brand: 'nanlite', cct: [2700, 12000], color: true, gm: false, watt: 35, battery: true, fx: [], find: /15x(?!r)/i },
    pt15xr: { name: 'PavoTube II 15XR', maker: 'Nanlite', brand: 'nanlite', cct: [2700, 12000], color: true, gm: false, watt: 35, battery: true, fx: [], find: /15xr/i },
    pt30x: { name: 'PavoTube II 30X', maker: 'Nanlite', brand: 'nanlite', cct: [2700, 12000], color: true, gm: false, watt: 70, battery: true, fx: [], find: /30x/i }
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ── Sidus (Aputure·amaran): 0x26 + 10바이트. 첫 바이트는 나머지의 합 ──
  const pack = v => { const b = new Uint8Array(10); for (let i = 0; i < 10; i++) { b[i] = Number(v & 255n); v >>= 8n; } b[0] = 0; b[0] = b.reduce((a, x) => a + x, 0) & 255; return C.cat([0x26], b); };
  const f = (v, bit) => BigInt(Math.round(v)) << BigInt(bit);
  // 조명 내장 효과: [명령, 번호, 기본 필드, 밝기 위치]
  const long = extra => f(100, 30) | f(5, 56) | f(1, 60) | extra;
  const FX1 = {
    club: [7, 0, f(5, 50), 54], paparazzi: [7, 1, f(10, 33) | f(560, 40) | f(5, 50), 54], lightning: [7, 2, f(5, 27) | f(2, 31) | f(10, 33) | f(560, 40) | f(5, 50), 54],
    tv: [7, 3, f(5, 50), 54], candle: [7, 4, f(5, 50), 54], fire: [7, 5, f(5, 50), 54], strobe: [7, 6, long(f(2, 28)), 46], explosion: [7, 7, long(f(1, 28)), 46],
    faulty: [7, 8, long(f(5, 24) | f(2, 28)), 46], pulse: [7, 9, long(f(5, 24) | f(2, 28)), 46], welding: [7, 10, long(f(18, 21) | f(2, 28)), 46],
    police: [7, 11, f(2, 46) | f(5, 50), 54], chase: [7, 12, f(100, 43) | f(5, 50), 54], party: [7, 13, f(100, 43) | f(5, 50), 54], fireworks: [7, 14, f(5, 50), 54]
  };
  const sidus = {
    low: true, // 제어 명령을 0x0001에서 보냄
    power: on => pack(f(0x8c, 72) | f(on ? 1 : 0, 64)),
    bright: i => pack(f(0x8f, 72) | f(i, 62)),
    cct(i, k, gm) { const c = clamp(Math.round(k / 10), 80, 2000); return pack(f(0x82, 72) | f(i, 62) | (c < 1001 ? f(c, 52) : f((c + 0x18) & 0x3ff, 52) | f(1, 42)) | f(clamp(Math.round(gm / 10), -10, 10) + 10, 45)); },
    hsi: (i, h, s) => pack(f(0x81, 72) | f(i, 62) | f(clamp(h, 0, 360), 53) | f(clamp(s, 0, 100), 46)),
    effect: (name, i) => { const [cmd, id, d, at] = FX1[name]; return pack(f(cmd | 128, 72) | f(id, 64) | d | f(1, 8) | f(i, at)); },
    effectOff: () => pack(f(0x87, 72) | f(15, 64)),
    ask: () => pack(f(0x0e, 72)), askPower: () => pack(f(0x0a, 72)),
    off: () => sidus.power(false),
    trial: () => [['켜기', sidus.power(true)], ['밝기 60%', sidus.cct(600, 5600, 0)], ['밝기 10%', sidus.cct(100, 5600, 0)]], // 점검용
    // 원하는 값(o)에 맞추려면 다음에 무엇을 보내야 하는지. sh: 마지막으로 보낸 값
    plan(l, o, sh) {
      if (!o.on) return sh.on === false ? null : { set: { on: false, pre: 0 }, msg: sidus.power(false), urgent: true };
      const i = Math.round(o.int * 10), plain = () => o.mode === 'hsi' ? sidus.hsi(i, o.hue, o.sat) : l.cct ? sidus.cct(i, o.cct, l.flipGm ? -o.gm : o.gm) : sidus.bright(i);
      // 그냥 켜면 마지막 밝기로 번쩍하므로 값을 먼저 맞춰 둡니다. 예전 밝기가 더 높았으면 유실에 대비해 두 번. 켠 뒤에 다시 한 번 맞춥니다.
      const gm = l.flipGm ? -o.gm : o.gm, look = o.mode === 'hsi' ? `h${i},${o.hue},${o.sat}` : l.cct ? `c${i},${o.cct},${gm}` : 'b' + i;
      // 조명이 이미 이 값을 갖고 있는 것이 확인됐으면(소등 해제 등) 켜기만 하면 됩니다.
      if (sh.on !== true && !o.fx && sh.sure === look) return { set: { on: true, look, pre: 0, sure: null }, msg: sidus.power(true), urgent: true };
      if (sh.on !== true && (sh.pre || 0) < (sh.lum <= i ? 1 : 2)) return { set: { pre: (sh.pre || 0) + 1 }, msg: plain(), urgent: true };
      if (sh.on !== true) return { set: { on: true, look: '', pre: 0 }, msg: sidus.power(true), urgent: true };
      if (o.fx) { const look = 'fx' + o.fx + i; return sh.look === look ? null : { set: { look, wasFx: true, sure: null, blind: 3 }, msg: sidus.effect(o.fx, i) }; }
      if (sh.wasFx) return { set: { wasFx: false, look: '', blind: 3 }, msg: sidus.effectOff() };
      if (sh.look === look) return null;
      return { set: { look, lum: i, sure: null }, msg: plain() };
    },
    isSet: m => m.length > 10 && m[0] === 0x26 && !!(m[10] & 128),
    decode(m) {
      if (m.length < 11 || m[0] !== 0x26) return null;
      const b = m.subarray(1, 11); if (b[0] !== ((b.reduce((a, x) => a + x, 0) - b[0]) & 255)) return null;
      let v = 0n; for (let i = 9; i >= 0; i--) v = (v << 8n) | BigInt(b[i]);
      const g = (at, n) => Number((v >> BigInt(at)) & ((1n << BigInt(n)) - 1n)), cmd = b[9] & 127, on = !!g(8, 1);
      if (cmd === 0x0a) return { battery: { pct: Math.min(100, g(33, 7)), min: g(24, 9), ac: g(56, 16) > 0 } };
      if (cmd === 2) return { on, mode: 'cct', int: Math.min(1000, g(62, 10)) / 10, cct: (g(52, 10) + (g(42, 1) ? 1000 : 0)) * 10, gm: (g(45, 7) - 10) * 10 };
      if (cmd === 1) return { on, mode: 'hsi', int: Math.min(1000, g(62, 10)) / 10, hue: Math.min(360, g(53, 9)), sat: Math.min(100, g(46, 7)) };
      return { other: cmd };
    }
  };

  // ── Nanlite: C1 11 11 + 8바이트. 밝기·색온도·색상을 하나씩 보냅니다 ──
  let roll = 0;
  const nan = (fn, type, opt, v) => { roll = (roll + 1) & 7; return Uint8Array.of(0xC1, 0x11, 0x11, roll, fn, type, opt, v >> 8, v & 255, 0, 1); };
  const nanlite = {
    listed: true, // 연결 필터로 허용 목록을 씀
    // 공장에서 제어 키 자리에 이 값이 이미 들어 있어 다른 키를 넣으면 거절합니다(코드 6). 메시 규격서에 실린 공개 예제 값이라 비밀이 아닙니다.
    // 남이 조작하지 못하게 막는 것은 앱이 무작위로 만드는 네트워크 키(netKey)입니다.
    factoryKey: '63964771734fbd76e3b40519d1d94a48',
    models: [{ element: 0, model: Uint8Array.of(0x11, 0x11, 0x11, 0x11) }], // 제어 기능 번호(회사 0x1111, 모델 0x1111). 공개 분석 문서(nicholasmullikin/nanlite, FS-300B) 기준
    set: (opt, v) => nan(0x20, 1, opt, Math.round(v)), mode: m => nan(0x20, 9, m, 0),
    ask: () => nan(1, 3, 1, 0), askPower: null, off: () => nan(0x20, 1, 1, 0),
    trial: () => [['색온도 모드', nanlite.mode(2)], ['밝기 값 60', nanlite.set(1, 60)], ['밝기 값 600', nanlite.set(1, 600)], ['색온도 3200K', nanlite.set(3, 3200)], ['밝기 값 10', nanlite.set(1, 10)]], // 점검용. 밝기 단위(0~100 또는 0~1000)를 가려냅니다
    scale: l => l.dim100 ? 1 : 10, // 밝기 단위가 0~100인 기종이면 조명 설정에서 바꿉니다.
    plan(l, o, sh) {
      const i = o.on ? Math.round(o.int * nanlite.scale(l)) : 0, bright = () => ({ set: { int: i }, msg: nanlite.set(1, i), urgent: i === 0 });
      if (i === 0) return sh.int === 0 ? null : bright();
      // 켜거나 바꿀 때는 색을 먼저 맞춰 엉뚱한 색이 번쩍이지 않게 합니다.
      const m = o.mode === 'hsi' ? 3 : 2;
      if (sh.mode !== m) return { set: { mode: m, cct: null, hue: null, sat: null, int: null }, msg: nanlite.mode(m) };
      if (sh.int > i) return bright();
      if (m === 2 && sh.cct !== o.cct) return { set: { cct: o.cct }, msg: nanlite.set(3, o.cct) };
      if (m === 3 && sh.hue !== o.hue) return { set: { hue: o.hue }, msg: nanlite.set(5, o.hue) };
      if (m === 3 && sh.sat !== o.sat) return { set: { sat: o.sat }, msg: nanlite.set(12, o.sat * 256) };
      return sh.int !== i ? bright() : null;
    },
    raw: m => m.length > 20 ? C.rd(m, 17, 2) : NaN,
    isSet: m => m.length > 5 && m[0] === 0xC1 && m[4] === 0x20,
    decode(m, l) {
      if (m.length < 3 || m[0] !== 0xC1 || m[1] !== 0x11 || m[2] !== 0x11) return null;
      const p = m.subarray(3); if (p.length < 21) return { other: p[2] };
      const int = Math.min(100, C.rd(p, 14, 2) / nanlite.scale(l)), on = int > 0;
      if (p[16] === 2 && p.length >= 24) return { on, mode: 'cct', int, cct: C.rd(p, 19, 2) };
      if (p[16] === 3) return { on, mode: 'hsi', int, hue: Math.min(360, C.rd(p, 18, 2)), sat: Math.min(100, p[20]) };
      return { other: p[16] };
    }
  };
  const BRANDS = { sidus: { label: 'Aputure · amaran', codec: sidus }, nanlite: { label: 'Nanlite', codec: nanlite } };
  const api = { MODELS, BRANDS, sidus, nanlite };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRBrands = api;
})(typeof self !== 'undefined' ? self : this);
