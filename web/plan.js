// BLOCKING 도면 코드(BLK1.내용.확인값)를 읽고, 등록한 조명과 짝을 짓습니다. 조명 값을 바꾸는 것은 engine.js의 plan.load입니다.
(function (root) {
  'use strict';
  const { match: model } = typeof module !== 'undefined' && module.exports ? require('./brands.js') : root.LRBrands;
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
    return clean(o);
  }

  // 코드로 받았든 로그인해서 받았든 여기서 값의 범위와 길이를 거릅니다.
  function clean(o) {
    const at = q => ({ x: num(q.x, 0, 1, .5), y: num(q.y, 0, 1, .5), r: Math.round(num(q.r, -720, 720, 0)) % 360 }), list = (a, n) => (Array.isArray(a) ? a : []).filter(q => q && typeof q === 'object').slice(0, n), seen = new Set();
    const lights = list(o && o.lights, 60).map((q, i) => ({ id: text(q.id, 40) || 'L' + i, name: text(q.name, 40) || '조명 ' + (i + 1), ...at(q), int: num(q.int, 0, 100, null), mode: q.mode === 'hsi' ? 'hsi' : 'cct', cct: num(q.cct, 1000, 20000, null), hue: num(q.hue, 0, 360, null), sat: num(q.sat, 0, 100, null), note: text(q.note, 120) })).filter(l => !seen.has(l.id) && seen.add(l.id));
    if (!lights.length) throw new Error('이 도면에는 조명이 없습니다.');
    return { src: text(o.src, 60) || 'blocking', project: text(o.project, 40), scene: text(o.scene, 40) || '도면', no: text(o.no, 12), ratio: num(o.ratio, .1, 10, 1), lights, props: list(o.props, 60).filter(q => KINDS.includes(q.kind)).map(q => ({ kind: q.kind, name: text(q.name, 12), ...at(q) })), ...(o.room ? { room: clear(o.room, list, at) } : {}) };
  }
  // 벽, 바닥, 가구처럼 바닥에 그리기만 하는 것. x·y는 배치도 비율, w·h·t는 도면 단위이고 ux·uy가 한 단위의 비율입니다.
  function clear(o, list, at) {
    const p = v => num(v, -1, 2, 0), size = (v, d) => num(v, 1, 5000, d);
    return { ux: num(o.ux, 1e-6, 1, .001), uy: num(o.uy, 1e-6, 1, .001), walls: list(o.walls, 400).map(q => ({ x1: p(q.x1), y1: p(q.y1), x2: p(q.x2), y2: p(q.y2), t: size(q.t, 8) })),
      shapes: list(o.shapes, 400).map(q => ({ kind: text(q.kind, 12), name: text(q.name, 12), ...at(q), x: p(q.x), y: p(q.y), w: size(q.w, 28), h: size(q.h, 28), fx: !!q.fx, fy: !!q.fy })), paths: (Array.isArray(o.paths) ? o.paths : []).slice(0, 60).map(q => list(q, 40).map(k => ({ x: p(k.x), y: p(k.y) }))).filter(q => q.length > 1) };
  }

  // 로그인해서 받은 BLOCKING 도면(items, walls)을 코드에 담기는 것과 같은 모양으로 바꿉니다. 조명 값은 BLOCKING public/index.html의 rcPlan과 같아야 합니다. 코드와 달리 벽과 나머지 물건도 모두 담습니다(room).
  const NAMES = { cam: 'Camera', light: 'Light', lantern: 'Lantern · China Ball', person: 'Person · Cast' };
  // 물건 크기(도면 단위, 40 = 1m). BLOCKING public/index.html의 ADEF와 SYM을 따릅니다. 앞의 것만 ln·wd로 크기를 바꿀 수 있습니다.
  const SIZE = { sofa: [96, 42], armchair: [46, 46], bench: [70, 26], chair: [24, 24], stool: [20, 20], table: [90, 50], rtable: [60, 60], desk: [100, 50], nightstand: [30, 30], bed: [80, 100], wardrobe: [90, 30], shelf: [80, 24], counter: [100, 36], tv: [68, 10], plant: [30, 30], rug: [120, 80], rrug: [100, 100], tub: [90, 44], toilet: [28, 40], sink: [80, 36], fridge: [36, 40], furn: [80, 44], prop: [28, 28], car: [140, 66], bike: [64, 22], floor: [160, 120] };
  const FIXED = { win: [64, 10], door: [36, 36], stairs: [80, 120], column: [26, 26], flag: [76, 10], bounce: [76, 9], silk: [76, 10], slider: [104, 10], gimbal: [30, 30], crane: [146, 18], dolly: [140, 24], axis: [520, 1], tripod: [48, 48], boom: [72, 14], mic: [30, 30], cart: [44, 32], spk: [50, 30], noise: [34, 34] };
  const FLOOR = ['floor', 'ftile', 'fconc', 'fdeck', 'fgrav', 'fgrass', 'fsolid', 'fwater'];
  const GEAR = { spot: 'Spot (Ellipsoidal)', fresnel: 'Fresnel', soft: 'Softbox', snoot: 'Snoot', reflector: 'Reflector (Dish)', lantern: 'Lantern · China Ball', barn: 'Barn Door' };
  function from({ project, scene, items, walls }) {
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), known = k => has(NAMES, k) || has(SIZE, k) || has(FIXED, k) || FLOOR.includes(k), kind = i => known(i.type) ? i.type : known(i.icon) ? i.icon : 'prop', name = i => String(i.label || (has(NAMES, i.type) ? NAMES[i.type] : '장비')).trim(), val = v => v === '' || v == null || isNaN(+v) ? null : +v, cl = (v, a, b) => v == null ? null : Math.min(b, Math.max(a, v)), turn = i => Math.round((+i.rot || 0) % 360);
    const all = items.filter(i => Number.isFinite(i.x) && Number.isFinite(i.y)), seen = new Set(), count = {}, line = walls.filter(w => [w.x1, w.y1, w.x2, w.y2].every(Number.isFinite)).slice(0, 400), pins = ['light', 'lantern', 'cam', 'person'];
    const L = all.filter(i => ['light', 'lantern'].includes(kind(i))).slice(0, 60), O = all.filter(i => { const k = kind(i); if (k !== 'cam') return k === 'person'; const q = Math.round(i.x) + ',' + Math.round(i.y); return !seen.has(q) && !!seen.add(q); }).sort((a, b) => (kind(a) === 'person') - (kind(b) === 'person')).slice(0, 60);
    const shapes = all.filter(i => !pins.includes(kind(i))).sort((a, b) => (+a.z || 0) - (+b.z || 0)).slice(0, 400).map(i => {
      const k = kind(i), [w, h] = SIZE[k] || FIXED[k] || SIZE.floor, len = ['win', 'flag', 'bounce', 'silk'].includes(k) && (+i.ln || +i.len), fit = has(SIZE, k) || FLOOR.includes(k), s = Math.abs(+i.s) || 1, fx = +i.fx || 1, fy = +i.fy || 1;
      return { kind: FLOOR.includes(k) ? 'floor' : k, name: i.label || '', x: i.x, y: i.y, r: turn(i), w: (len || fit && +i.ln || w) * s * Math.abs(fx), h: (fit && +i.wd || h) * s * Math.abs(fy), fx: fx < 0, fy: fy < 0 };
    });
    // 카메라와 장비의 이동 경로. BLOCKING처럼 첫 점이 멀면 물건에서부터 잇습니다.
    const paths = all.filter(i => Array.isArray(i.path) && (['dolly', 'slider', 'gimbal', 'crane'].includes(i.type) || i.type === 'cam' && i.mount && i.mount !== 'tripod')).map(i => { const p = i.path.filter(q => q && Number.isFinite(q.x) && Number.isFinite(q.y)); return p.length && Math.hypot(i.x - p[0].x, i.y - p[0].y) > 24 ? [i, ...p] : p; }).filter(p => p.length > 1);
    // 큰 물건이 배치도 밖으로 나가지 않게 네 모서리까지 범위에 넣습니다.
    const edge = shapes.filter(s => s.kind !== 'axis').flatMap(s => { const a = s.r * Math.PI / 180, c = Math.abs(Math.cos(a)), d = Math.abs(Math.sin(a)), x = s.kind === 'door' ? 0 : (s.w * c + s.h * d) / 2, y = s.kind === 'door' ? 0 : (s.w * d + s.h * c) / 2; return [{ x: s.x - x, y: s.y - y }, { x: s.x + x, y: s.y + y }]; });
    const pts = [...line.flatMap(w => [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]), ...L, ...O, ...edge, ...paths.flat()], low = k => pts.reduce((m, q) => Math.min(m, q[k]), Infinity), high = k => pts.reduce((m, q) => Math.max(m, q[k]), -Infinity), x0 = low('x'), y0 = low('y'), w = Math.max(40, high('x') - x0), h = Math.max(40, high('y') - y0), px = v => +((v - x0) / w).toFixed(4), py = v => +((v - y0) / h).toFixed(4), at = i => ({ x: px(i.x), y: py(i.y), r: turn(i) });
    return clean({ src: check(project.id + '/' + scene.id), project: project.name, scene: scene.name, no: scene.no, ratio: +(w / h).toFixed(3),
      lights: L.map(i => {
        const l = i.lt || {}, n = name(i), c = count['$' + n] = (count['$' + n] || 0) + 1, hsi = l.m === 'HSI' && val(l.h) != null, k = parseFloat(String(l.k == null ? '' : l.k).replace(/[^0-9.]/g, ''));
        return { id: i.id, name: c > 1 ? n + ' ' + c : n, ...at(i), int: cl(val(l.d), 0, 100), mode: hsi ? 'hsi' : 'cct', cct: isNaN(k) ? null : cl(k < 100 ? k * 1000 : k, 1000, 20000), ...(hsi ? { hue: cl(val(l.h), 0, 360), sat: cl(val(l.s), 0, 100) } : {}), note: [has(GEAR, i.acc) && GEAR[i.acc], val(l.z) != null && '높이 ' + val(l.z) + 'cm', i.tl != null && i.tl !== '' && '틸트 ' + i.tl + '°', l.g, l.n].filter(Boolean).join(', ').slice(0, 120) };
      }),
      props: O.map(i => kind(i) === 'cam' ? { kind: 'camera', name: name(i).slice(0, 12), ...at(i) } : { kind: 'person', name: name(i).slice(0, 12), ...at(i), r: 0 }),
      room: { ux: 1 / w, uy: 1 / h, walls: line.map(q => ({ x1: px(q.x1), y1: py(q.y1), x2: px(q.x2), y2: py(q.y2), t: +q.th || 8 })), shapes: shapes.map(q => ({ ...q, x: px(q.x), y: py(q.y) })), paths: paths.map(p => p.map(q => ({ x: px(q.x), y: py(q.y) }))) } });
  }

  // 도면의 가로세로 비율을 지키며 배치도(stage: 가로/세로)에 맞춥니다. 이름이 잘리지 않게 가장자리를 비웁니다.
  function fit(p, stage) {
    // 벽이 있으면 배치도 자체를 도면 비율로 두어, 화면을 돌리거나 조절판이 열려도 방이 찌그러지지 않습니다.
    stage = p.room ? num(p.ratio, .2, 5, 1) : num(stage, .2, 5, 1); const w = Math.min(.84, .8 * p.ratio / stage), h = Math.min(.8, .84 * stage / p.ratio), put = q => ({ ...q, x: .5 + (q.x - .5) * w, y: .48 + (q.y - .5) * h });
    return { ...p, lights: p.lights.map(put), props: p.props.map(put), ...(p.room ? { room: { ...p.room, ratio: stage, ux: p.room.ux * w, uy: p.room.uy * h, walls: p.room.walls.map(q => { const a = put({ x: q.x1, y: q.y1 }), b = put({ x: q.x2, y: q.y2 }); return { ...q, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }), shapes: p.room.shapes.map(put), paths: p.room.paths.map(k => k.map(put)) } } : {}) };
  }

  // 지난번 짝 → 같은 이름 → 이름에 든 기종 순서로 제안합니다. 한 조명을 두 번 쓰지 않습니다.
  // was: 같은 도면의 지난 짝, pals: 같은 작품의 다른 도면에서 고른 짝(도면 이름 → 조명)
  const key = s => s.toLowerCase().replace(/[\s·_-]/g, '');
  function match(p, lights, was, pals) {
    const map = {}, used = new Set(), take = (q, l) => { if (l && !map[q.id] && !used.has(l.id)) { map[q.id] = l.id; used.add(l.id); } };
    for (const q of p.lights) take(q, was && lights.find(l => l.id === was[q.id]));
    if (pals) for (const q of p.lights) take(q, lights.find(l => !used.has(l.id) && Object.hasOwn(pals, key(q.name)) && l.id === pals[key(q.name)]));
    for (const q of p.lights) take(q, lights.find(l => !used.has(l.id) && key(l.name) === key(q.name)));
    for (const q of p.lights) take(q, lights.find(l => !used.has(l.id) && model(q.name) === l.model));
    return map;
  }

  const value = q => ({ on: q.int !== 0, int: q.int == null ? 50 : q.int, mode: q.mode, ...(q.cct == null ? {} : { cct: q.cct }), ...(q.hue == null ? {} : { hue: q.hue }), ...(q.sat == null ? {} : { sat: q.sat }), fx: null });
  const api = { read, from, fit, match, key, value, check };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRPlan = api;
})(typeof self !== 'undefined' ? self : this);
