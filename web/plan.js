// BLOCKING 도면 코드(BLK1.내용.확인값)를 읽고, 등록한 조명과 짝을 짓습니다. 조명에 명령을 보내지 않습니다.
(function (root) {
  'use strict';
  const { MODELS } = typeof module !== 'undefined' && module.exports ? require('./brands.js') : root.LRBrands;
  const KINDS = ['person', 'camera', 'table', 'window', 'door'];
  const num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  const text = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
  // FNV-1a. 메신저에서 잘리거나 바뀐 코드를 걸러 냅니다. BLOCKING의 만드는 쪽과 같아야 합니다.
  const check = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36).padStart(7, '0'); };

  function read(raw) {
    const s = String(raw || '').replace(/\s+/g, ''), m = /BLK(\d+)\.([\w-]+)\.([0-9a-z]{7})/.exec(s);
    if (!m) throw new Error(/BLK\d+\./.test(s) ? '코드가 잘렸습니다. BLOCKING에서 다시 복사해 전체를 붙여넣으세요.' : 'BLOCKING 도면 코드가 아닙니다. BLOCKING 도면의 "리모컨"에서 복사하세요.');
    if (m[1] !== '1') throw new Error('이 리모컨보다 새로운 도면 코드입니다. 리모컨을 최신 버전으로 업데이트하세요.');
    if (m[2].length > 200000 || check(m[2]) !== m[3]) throw new Error('코드가 잘렸거나 바뀌었습니다. BLOCKING에서 다시 복사하세요.');
    let o; try { o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { throw new Error('도면 코드를 읽지 못했습니다. BLOCKING에서 다시 복사하세요.'); }
    const at = q => ({ x: num(q.x, 0, 1, .5), y: num(q.y, 0, 1, .5), r: Math.round(num(q.r, -720, 720, 0)) % 360 }), list = (a, n) => (Array.isArray(a) ? a : []).filter(q => q && typeof q === 'object').slice(0, n), seen = new Set();
    const lights = list(o && o.lights, 60).map((q, i) => ({ id: text(q.id, 40) || 'L' + i, name: text(q.name, 40) || '조명 ' + (i + 1), ...at(q), int: num(q.int, 0, 100, null), mode: q.mode === 'hsi' ? 'hsi' : 'cct', cct: num(q.cct, 1000, 20000, null), hue: num(q.hue, 0, 360, null), sat: num(q.sat, 0, 100, null), note: text(q.note, 120) })).filter(l => !seen.has(l.id) && seen.add(l.id));
    if (!lights.length) throw new Error('이 도면에는 조명이 없습니다.');
    return { src: text(o.src, 60) || 'blocking', project: text(o.project, 40), scene: text(o.scene, 40) || '도면', no: text(o.no, 12), ratio: num(o.ratio, .1, 10, 1), lights, props: list(o.props, 60).filter(q => KINDS.includes(q.kind)).map(q => ({ kind: q.kind, name: text(q.name, 12), ...at(q) })) };
  }

  // 도면의 가로세로 비율을 지키며 배치도(stage: 가로/세로)에 맞춥니다. 이름이 잘리지 않게 가장자리를 비웁니다.
  function fit(p, stage) {
    stage = num(stage, .2, 5, 1); const w = Math.min(.84, .8 * p.ratio / stage), h = Math.min(.8, .84 * stage / p.ratio), put = q => ({ ...q, x: .5 + (q.x - .5) * w, y: .48 + (q.y - .5) * h });
    return { ...p, lights: p.lights.map(put), props: p.props.map(put) };
  }

  // 지난번 짝 → 같은 이름 → 이름에 든 기종 순서로 제안합니다. 한 조명을 두 번 쓰지 않습니다.
  function match(p, lights, was) {
    const map = {}, used = new Set(), key = s => s.toLowerCase().replace(/[\s·_-]/g, ''), take = (q, l) => { if (l && !map[q.id] && !used.has(l.id)) { map[q.id] = l.id; used.add(l.id); } };
    for (const q of p.lights) take(q, was && lights.find(l => l.id === was[q.id]));
    for (const q of p.lights) take(q, lights.find(l => !used.has(l.id) && key(l.name) === key(q.name)));
    for (const q of p.lights) take(q, lights.find(l => !used.has(l.id) && MODELS[l.model].find.test(q.name)));
    return map;
  }

  const value = q => ({ on: q.int !== 0, int: q.int == null ? 50 : q.int, mode: q.mode, ...(q.cct == null ? {} : { cct: q.cct }), ...(q.hue == null ? {} : { hue: q.hue }), ...(q.sat == null ? {} : { sat: q.sat }), fx: null });
  const api = { read, fit, match, value, check };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRPlan = api;
})(typeof self !== 'undefined' ? self : this);
