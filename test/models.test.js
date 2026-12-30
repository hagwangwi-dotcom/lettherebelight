// 기종 목록: 이름으로 바르게 알아보는지, 모든 기종이 단색·색온도·컬러 조작을 받고 오류 없이 따라오는지 확인합니다.
const { MODELS: M, BRANDS, match } = require('../web/brands.js'), { Engine } = require('../web/engine.js'), { stage } = require('../web/sim.js'), { Hub } = require('../web/hub.js'), P = require('../web/plan.js');
let bad = 0; const ok = (n, v, x) => { console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); if (!v) bad++; }, wait = ms => new Promise(r => setTimeout(r, ms));
const K = Object.keys(M), named = K.filter(k => !M[k].other); let e = [];
for (const k of named) for (const t of [M[k].name, M[k].maker + ' ' + M[k].name, M[k].name.replace(/[ -]/g, ''), M[k].name.toUpperCase() + '-1A2B', M[k].name.replace(/ /g, '_')]) if (match(t) !== k) e.push([t, k, match(t)]);
ok(`이름으로 ${named.length}개 기종을 가림`, !e.length, e);
ok('기종 이름이 없으면 짐작하지 않음', ['mesh device', '조명', '', 'A캠', 'LED 60', 'Fsc BP'].every(t => match(t) === null)); ok('겹치는 숫자를 가림', match('Evoke 600C') === 'nanluxevoke600c' && match('600c') === 'ls600c' && match('Alien 150C') === 'nanlitealien150c' && match('150c') === 'a150c');
e = K.filter(k => { const m = M[k]; return !(m.name && m.maker && BRANDS[m.brand] && m.watt > 0 && (m.cct === null || m.cct.length === 2 && m.cct[0] < m.cct[1] && m.cct[0] >= 1000 && m.cct[1] <= 20000) && !(m.color && !m.cct)); }); ok('값이 빠진 기종 없음', !e.length, e);
ok('같은 이름 없음', new Set(K.map(k => M[k].maker + M[k].name)).size === K.length);
(async () => {
  // 메시 번호가 겹치지 않게 20대씩 나눠 실제 전송 경로로 조작합니다.
  for (const brand of Object.keys(BRANDS)) {
    const all = K.filter(k => M[k].brand === brand), late = [], errors = [];
    await Promise.all(Array.from({ length: Math.ceil(all.length / 20) }, (_, i) => all.slice(i * 20, i * 20 + 20)).map(async part => {
      const eng = new Engine(); part.forEach((k, i) => eng.do({ t: 'light.add', id: 'x' + i, model: k, name: k }, Date.now())); const nets = {}; for (const b in BRANDS) nets[b] = require('../web/mesh.js').Mesh.create();
      const w = stage(eng, nets, { delay: 0, advert: 60 }), hub = new Hub(eng, w, { networks: nets, fast: true }), t = setInterval(() => hub.tick(), 10), sims = eng.lights.map(l => [l, w.get('sim-' + l.id)]);
      const reach = async (n, f) => { const t0 = Date.now(); let left; do { await wait(100); left = sims.filter(([l, s]) => !f(l, s.s)); } while (left.length && Date.now() - t0 < 20000); for (const [l, s] of left) late.push([n, l.model, s.s, eng.values[l.id]]); };
      const set = v => eng.do({ t: 'set', map: Object.fromEntries(eng.lights.map(l => [l.id, v(l)])) }, Date.now());
      set(l => ({ on: true, int: 42, mode: 'cct', cct: l.cct ? l.cct[1] : 5600 })); await reach('흰빛', (l, s) => s.on && Math.abs(s.int - 42) < .6 && (!l.cct || s.cct === l.cct[1]));
      set(l => ({ cct: l.cct ? l.cct[0] : 5600, int: 7 })); await reach('낮은 색온도', (l, s) => Math.abs(s.int - 7) < .6 && (!l.cct || s.cct === l.cct[0]));
      set(l => l.color ? { mode: 'hsi', hue: 210, sat: 70 } : { int: 9 }); await reach('컬러', (l, s) => l.color ? s.mode === 'hsi' && s.hue === 210 && s.sat === 70 : s.mode !== 'hsi' && Math.abs(s.int - 9) < .6);
      set(() => ({ on: false })); await reach('끄기', (l, s) => !s.on); clearInterval(t); w.scan(false); errors.push(...w.errors);
    }));
    ok(`${BRANDS[brand].label} ${all.length}개 기종 조작`, !late.length && !errors.length, [late.slice(0, 4), late.length, errors.slice(0, 4)]);
  }
  { const { SimBT } = require('../web/sim.js'), eng = new Engine(), w = new SimBT({ delay: 0, advert: 60 }), hub = new Hub(eng, w, { fast: true }), t = setInterval(() => hub.tick(), 10), late = []; hub.discover = true; K.forEach(k => w.add('n' + k, k)); await wait(300); const f = hub.found();
    e = f.filter(x => M[x.id.slice(1)].brand === 'sidus' && !M[x.id.slice(1)].other && x.model !== x.id.slice(1)).map(x => [x.name, x.model]); ok('주변에서 찾은 이름으로 기종을 고름', f.length === K.length && !e.length, [f.length, e.slice(0, 5)]);
    for (const k of K) await hub.pair('n' + k, k, '', () => {}).catch(x => late.push([k, x.message])); clearInterval(t); w.scan(false); ok(`${K.length}개 기종 모두 등록·설정 완료`, !late.length && eng.lights.length === K.length && eng.lights.every(l => l.node.ready), late.slice(0, 5)); }
  const en = new Engine(); en.do({ t: 'light.add', id: 'w', model: 'nanlitewand' }, 0); ok('밝기 단위가 0~100인 기종', en.light('w').dim100); en.do({ t: 'light.add', id: 'p', model: 'pt15x' }, 0); en.do({ t: 'light.edit', id: 'p', model: 'nanlitewand' }, 0); ok('기종을 바꿔도 단위를 맞춤', en.light('p').dim100 && en.light('p').name === 'Wand 2');
  console.log(bad ? bad + '건 실패' : '기종 시험 통과'); process.exit(bad ? 1 : 0);
})();
