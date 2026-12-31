// 연결 끊김 판단: 진짜 문제일 때만, 한 번만 알리는지 확인합니다.
const { Care } = require('../web/care.js');
let bad = 0; const ok = (n, v, x) => { console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); if (!v) bad++; };
// 단계 [초, 상태]를 0.5초마다 넣고, 알린 것을 모읍니다.
function play(steps, c = new Care()) {
  let t = c.t || 1e6; const out = [], s = { awake: true, power: 'on', sidus: true, nanlite: true, lost: [], heard: [] };
  for (const [sec, d] of steps) { Object.assign(s, d); for (let i = 0; i < sec * 2; i++) { t += d.jump && !i ? d.jump : 500; const f = c.look({ now: t, awake: s.awake, power: s.power, links: [{ brand: 'sidus', ready: s.sidus }, { brand: 'nanlite', ready: s.nanlite }], lost: s.lost, heard: s.heard }); if (f) { out.push(f); c.tell(f, t); } } }
  c.t = t; return out;
}
const kinds = r => r.map(f => f.type).join();
let r = play([[60, {}]]); ok('정상이면 알리지 않음', !r.length, r);
r = play([[30, {}], [5, { sidus: false }], [60, { sidus: true }]]); ok('잠깐 끊겼다 붙으면 알리지 않음', !r.length, r);
r = play([[30, {}], [120, { sidus: false }]]); ok('오래 끊기면 한 번만 알림', kinds(r) === 'link' && r[0].brands.join() === 'sidus', r);
r = play([[30, {}], [20, { sidus: false }], [60, { sidus: true }], [20, { sidus: false }]]); ok('다시 붙었다가 또 끊기면 다시 알림', kinds(r) === 'link,link', r);
r = play([[30, {}], [60, { sidus: false, nanlite: false }]]); ok('두 제조사가 함께 끊겨도 한 번', kinds(r) === 'link' && r[0].brands.length === 2, r);
r = play([[120, { sidus: false }]]); ok('한 번도 연결된 적 없으면 끊김으로 알리지 않음', !r.length, r);
r = play([[30, {}], ...[1, 2, 3].flatMap(() => [[3, { sidus: false }], [15, { sidus: true }]])]); ok('자꾸 끊기면 알림', kinds(r) === 'often', r);
r = play([[30, {}], ...Array(12).fill(0).flatMap(() => [[3, { sidus: false }], [15, { sidus: true }]])]); ok('자꾸 끊겨도 10분 안에는 한 번', kinds(r) === 'often', r);
r = play([[30, {}], [30, { power: 'off', sidus: false, nanlite: false }]]); ok('블루투스를 끄면 그것만 알림', kinds(r) === 'bt' && !r[0].denied, r);
r = play([[30, {}], ...[1, 2, 3, 4].flatMap(() => [[1, { power: 'off', sidus: false, nanlite: false }], [8, { power: 'on' }], [8, { sidus: true, nanlite: true }]])]); ok('블루투스를 껐다 켠 것은 자꾸 끊김이 아님', !r.length, r);
r = play([[10, { power: 'denied', sidus: false, nanlite: false }]]); r = r.length ? r : play([[40, { power: 'denied', sidus: false, nanlite: false }]]); ok('권한이 없으면 알림', kinds(r) === 'bt' && r[0].denied, r);
r = play([[30, {}], [60, { lost: ['a'] }]]); ok('한 대가 응답 없으면 한 번 알림', kinds(r) === 'lost' && r[0].ids.join() === 'a', r);
r = play([[30, {}], [30, { lost: ['a'] }], [30, { lost: ['a', 'b'] }]]); ok('다른 조명도 응답이 없어지면 다시 알림', kinds(r) === 'lost,lost' && r[1].ids.length === 2, r);
r = play([[30, {}], [30, { lost: ['a'], heard: ['b'] }], [5, { lost: [], heard: [], sidus: false }], [40, { lost: ['a'], heard: ['b'], sidus: true }]]); ok('다시 이어진 뒤 같은 조명을 또 알리지 않음', kinds(r) === 'lost', r);
r = play([[30, {}], [20, { lost: ['a'] }], [20, { lost: [], heard: ['a'] }], [20, { lost: ['a'], heard: [] }]]); ok('응답했다가 또 없어지면 다시 알림', kinds(r) === 'lost,lost', r);
r = play([[30, {}], [60, { awake: false, sidus: false, nanlite: false }], [10, { awake: true }], [30, { sidus: true, nanlite: true }]]); ok('다른 앱에 다녀온 직후에는 알리지 않음', !r.length, r);
r = play([[30, {}], [10, { jump: 600000, sidus: false, nanlite: false }], [30, { sidus: true, nanlite: true }]]); ok('기기가 잠들었다 깨도 알리지 않음', !r.length, r);
r = play([[30, {}], [60, { awake: false, sidus: false }], [60, { awake: true }]]); ok('돌아와서도 계속 안 붙으면 알림', kinds(r) === 'link', r);
const c = new Care(), L = (a, b) => [{ brand: 'sidus', ready: a }, { brand: 'nanlite', ready: b }];
ok('풀렸는지: 연결', !c.solved({ type: 'link', brands: ['sidus'] }, { links: L(false, true) }) && c.solved({ type: 'link', brands: ['sidus'] }, { links: L(true, false) }));
ok('풀렸는지: 응답', !c.solved({ type: 'lost', ids: ['a', 'b'] }, { heard: ['a'] }) && c.solved({ type: 'lost', ids: ['a'] }, { heard: ['a'] }));
{ const { Warm } = require('../web/care.js'), run = steps => { const w = new Warm(); let t = 1e6, at = []; for (const [sec, s] of steps) for (let i = 0; i < sec; i++) { t += 1000; if (w.look({ now: t, awake: true, lit: 3, ...s })) { at.push(Math.round((t - 1e6) / 60000)); w.tell(t); } } return at.join(); };
  ok('발열: 10분 뒤 한 번, 30분 뒤 다시', run([[2460, {}]]) === '10,40', run([[2460, {}]])); ok('발열: 9분에는 알리지 않음', run([[540, {}]]) === ''); ok('발열: 조명이 꺼져 있으면 알리지 않음', run([[1800, { lit: 0 }]]) === ''); ok('발열: 화면이 꺼져 있으면 알리지 않음', run([[1800, { awake: false }]]) === '');
  ok('발열: 잠깐 끈 것은 이어서 셈', run([[300, {}], [30, { lit: 0 }], [300, {}]]) === '10'); ok('발열: 오래 끄면 새로 셈', run([[540, {}], [120, { lit: 0 }], [540, {}]]) === ''); const w = new Warm(); w.look({ now: 1e6, awake: true, lit: 1 }); ok('발열: 기기가 잠들었다 깨면 새로 셈', !w.look({ now: 1e6 + 3600000, awake: true, lit: 1 })); }
console.log(bad ? bad + '건 실패' : '연결 끊김 판단 시험 통과'); process.exit(bad ? 1 : 0);
