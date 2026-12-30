// BLOCKING 도면 불러오기: 코드 읽기, 짝짓기, 배치도와 씬 만들기
const assert = require('assert'), P = require('../web/plan.js'), { Engine } = require('../web/engine.js');
// BLOCKING 앱의 '리모컨 → 코드 복사'가 실제로 만든 코드 (둘러보기 샘플 도면)
const CODE = 'BLK1.eyJzcmMiOiIwYWFuZnhoIiwicHJvamVjdCI6IiIsInNjZW5lIjoi65GY65-s67O06riwIOuPhOuptCIsIm5vIjoiIiwicmF0aW8iOjEuNzgzLCJsaWdodHMiOlt7ImlkIjoiZDMzIiwibmFtZSI6IuywveuwliDtlofruZsiLCJ4IjowLCJ5IjowLjUsInIiOjAsImludCI6MTAwLCJtb2RlIjoiY2N0IiwiY2N0Ijo1NjAwLCJub3RlIjoiRnJlc25lbCwg64aS7J20IDI4MGNtIn0seyJpZCI6ImQzNCIsIm5hbWUiOiJLZXkiLCJ4IjowLjI0NSwieSI6MC44MzMsInIiOi01NSwiaW50Ijo3MCwibW9kZSI6ImNjdCIsImNjdCI6NTYwMCwibm90ZSI6IlNvZnRib3gifSx7ImlkIjoiZDM1IiwibmFtZSI6IuyjvOuwqSDrsLDqsr0iLCJ4IjowLjk0OCwieSI6MC41NzMsInIiOi0xMjksImludCI6MzAsIm1vZGUiOiJjY3QiLCJjY3QiOjMyMDAsIm5vdGUiOiJGcmVzbmVsIn1dLCJwcm9wcyI6W3sia2luZCI6IndpbmRvdyIsIm5hbWUiOiIiLCJ4IjowLjE3OCwieSI6MC41LCJyIjo5MH0seyJraW5kIjoid2luZG93IiwibmFtZSI6IiIsIngiOjAuODYsInkiOjAsInIiOjB9LHsia2luZCI6ImRvb3IiLCJuYW1lIjoiIiwieCI6MC44OTcsInkiOjEsInIiOjB9LHsia2luZCI6ImRvb3IiLCJuYW1lIjoiIiwieCI6MC43OTQsInkiOjAuNzY3LCJyIjo5MH0seyJraW5kIjoidGFibGUiLCJuYW1lIjoi7IaM7YyMIiwieCI6MC40MzksInkiOjAuMSwiciI6MH0seyJraW5kIjoidGFibGUiLCJuYW1lIjoi6rGw7IukIO2FjOydtOu4lCIsIngiOjAuNDM5LCJ5IjowLjM0NywiciI6MH0seyJraW5kIjoidGFibGUiLCJuYW1lIjoi7Iud7YOBIiwieCI6MC44NzMsInkiOjAuNDE3LCJyIjowfSx7ImtpbmQiOiJjYW1lcmEiLCJuYW1lIjoiQSBDYW0iLCJ4IjowLjQ1OCwieSI6MC43NCwiciI6LTc3fSx7ImtpbmQiOiJjYW1lcmEiLCJuYW1lIjoiQiBDYW0iLCJ4IjowLjYwNCwieSI6MC44MiwiciI6LTEwOX0seyJraW5kIjoicGVyc29uIiwibmFtZSI6IuyYge2drCIsIngiOjAuNDc3LCJ5IjowLjEzMywiciI6MH0seyJraW5kIjoicGVyc29uIiwibmFtZSI6IuuvvOyImCIsIngiOjAuNjE1LCJ5IjowLjM0NywiciI6MH1dfQ.0g2zt6a';
let n = 0; const ok = (m, c) => { assert(c, m); n++; }, fails = (m, f, re) => { assert.throws(f, re, m); n++; }, copy = o => JSON.parse(JSON.stringify(o));
const make = o => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return `BLK1.${b}.${P.check(b)}`; };
const engine = () => { const e = new Engine(); for (const [id, model, name] of [['a', 'storm1200x', '창'], ['b', 'ls600c', 'Key'], ['c', 'ls600d', '데이라이트'], ['d', 'mcpro', '선반']]) e.do({ t: 'light.add', id, model, name }, 0); return e; };
const load = (e, p, map, values) => e.do({ t: 'plan.load', plan: { ...p, lights: p.lights.map(q => ({ ...q, value: P.value(q) })) }, map, values }, 0);

const p = P.read(CODE); ok('BLOCKING이 만든 코드를 읽음', p.lights.length === 3 && p.lights[1].name === 'Key' && p.lights[1].int === 70 && p.lights[1].cct === 5600 && p.props.some(q => q.kind === 'person' && q.name === '영희'));
ok('줄바꿈과 앞뒤 글이 섞여도 읽음', P.read('도면입니다\n' + CODE.replace(/(.{60})/g, '$1\r\n') + '\n확인 부탁해요').lights.length === 3);
fails('엉뚱한 글', () => P.read('안녕하세요'), /도면 코드가 아닙니다/); fails('빈칸', () => P.read(''), /도면 코드가 아닙니다/); fails('뒤가 잘림', () => P.read(CODE.slice(0, -20)), /잘렸/); fails('가운데가 빠짐', () => P.read(CODE.slice(0, 300) + CODE.slice(310)), /잘렸거나/);
fails('새 형식', () => P.read(CODE.replace('BLK1', 'BLK2')), /최신 버전/); fails('조명 없음', () => P.read(make({ lights: [] })), /조명이 없습니다/); fails('내용이 객체가 아님', () => P.read(make(null)), /조명이 없습니다/);
{ const q = P.read(make({ ratio: 1e9, lights: [{ id: 'x', name: 'a'.repeat(999), x: 9, y: 'z', r: 1e9, int: 900, cct: 'NaN' }, { id: 'x' }, 7, null], props: [{ kind: '__proto__' }, { kind: 'person', x: -5 }] })); ok('이상한 값은 범위 안으로', q.lights.length === 1 && q.lights[0].name.length === 40 && q.lights[0].x === 1 && q.lights[0].y === .5 && q.lights[0].int === 100 && q.lights[0].cct === null && q.props.length === 1 && q.props[0].x === 0 && q.ratio === 10); }

for (const s of [.45, 1, 2.2]) for (const r of [.3, 1, 1.78, 6]) { const f = P.fit({ ...p, ratio: r, lights: [{ x: 0, y: 0 }, { x: 1, y: 1 }], props: [] }, s), [a, b] = f.lights; ok('배치도 안에 들어감', a.x >= .04 && b.x <= .96 && a.y >= .04 && b.y <= .92); ok('비율 유지', Math.abs((b.x - a.x) * s / (b.y - a.y) / r - 1) < .06); }

const e = engine(), M = P.match(p, e.lights); ok('같은 이름을 제안', M[p.lights[1].id] === 'b' && Object.keys(M).length === 1);
ok('이름에 든 기종을 제안', P.match({ lights: [{ id: '1', name: '창밖 LS 600d' }, { id: '2', name: 'MC Pro' }, { id: '3', name: '600d 두 번째' }] }, e.lights)[1] === 'c' && P.match({ lights: [{ id: '3', name: '600d 1' }, { id: '4', name: '600d 2' }] }, e.lights)[4] === undefined);
const was = copy([e.values, e.master, e.blackout, e.projects[0]]), [L1, L2, L3] = p.lights.map(l => l.id);
fails('한 대를 두 자리에', () => load(e, p, { [L1]: 'a', [L2]: 'a' }), /두 자리/); fails('삭제된 조명', () => load(e, p, { [L1]: 'zz' }), /삭제된/); ok('실패하면 아무것도 만들지 않음', e.projects.length === 1);
load(e, p, { [L1]: 'a', [L2]: 'b' }); assert.deepStrictEqual(copy([e.values, e.master, e.blackout, e.projects[0]]), was); ok('불러와도 조명 값과 다른 프로젝트는 그대로', e.projects.length === 2 && e.undo.length === 0);
const o = e.p; ok('배치도', o.plot.pos.a && o.plot.pos.b && !o.plot.pos.c && o.plot.props.filter(q => q.kind === 'lamp').length === 1 && o.plot.props.length === p.props.length + 1);
ok('씬', o.scenes.length === 1 && o.at === -1 && o.scenes[0].values.a.on && o.scenes[0].values.a.int === 100 && o.scenes[0].values.b.int === 70 && !o.scenes[0].values.c.on && !o.scenes[0].values.d.on && /Softbox/.test(o.scenes[0].note));
e.do({ t: 'scene.go', id: o.scenes[0].id }, 0); ok('씬을 누르면 도면 값으로', e.values.b.on && e.values.b.int === 70 && !e.values.d.on);
// 다시 불러오기: 현장에서 맞춘 씬과 직접 놓은 소품은 지키고 배치만 새로
e.do({ t: 'set', map: { b: { int: 33 } } }, 0); e.do({ t: 'scene.save', id: o.scenes[0].id }, 0); e.do({ t: 'plot.add', kind: 'door', name: '내 문' }, 0); e.do({ t: 'project.edit', id: o.id, name: '바꾼 이름' }, 0);
const p2 = copy(p); p2.lights[1].x = .9; p2.lights[1].int = 80; ok('지난번 짝을 기억', P.match(p2, e.lights, o.plan.map)[L1] === 'a'); load(e, p2, { [L1]: 'a', [L2]: 'b', [L3]: 'c' });
ok('같은 도면은 프로젝트를 늘리지 않음', e.projects.length === 2 && e.p === o && o.name === '바꾼 이름' && o.scenes.length === 1); ok('맞춰 둔 밝기는 그대로, 새로 연결한 조명만 추가', o.scenes[0].values.b.int === 33 && o.scenes[0].values.c.on && o.scenes[0].values.c.int === 30);
ok('위치는 새 도면, 직접 놓은 소품은 남음', o.plot.pos.b.x === .9 && o.plot.props.some(q => q.name === '내 문') && !o.plot.props.some(q => q.kind === 'lamp') && o.plot.props.length === p.props.length + 1);
load(e, p2, { [L2]: 'b' }, true); ok('고르면 밝기와 색도 도면 값으로', o.scenes[0].values.b.int === 80 && !o.plot.pos.a);
// 등록된 조명이 없거나 하나도 연결하지 않으면 모두 끄는 씬을 만들지 않음
{ const q = engine(); load(q, p, {}); ok('연결이 없으면 씬도 없음', q.p.scenes.length === 0 && q.p.plot.props.filter(k => k.kind === 'lamp').length === 3); }
// 색을 못 내는 조명, 색온도 고정 조명
{ const q = engine(), c = P.read(make({ src: 's', lights: [{ id: '1', name: 'x', mode: 'hsi', hue: 200, sat: 90, int: 40 }, { id: '2', name: 'y', mode: 'hsi', hue: 200, sat: 90, int: 40 }, { id: '3', name: 'z', cct: 3200, int: 0 }] })); load(q, c, { 1: 'b', 2: 'a', 3: 'c' }); const v = q.p.scenes[0].values; ok('기종이 할 수 있는 값만', v.b.mode === 'hsi' && v.b.hue === 200 && v.a.mode === 'cct' && v.c.cct === 5600 && !v.c.on); }
{ const q = new Engine(copy(e.save())); ok('저장했다 열어도 다시 불러오기가 이어짐', q.p.plan.src === p.src && q.p.scenes.length === 1); }
// 벽과 가구
{ const raw = { project: { id: 'p', name: 'P' }, scene: { id: 's', name: 'S' }, walls: [{ x1: 0, y1: 0, x2: 400, y2: 0 }, { x1: 'x' }], items: [{ id: 'l', type: 'light', x: 0, y: 200, label: 'Key' }, { id: 'b', type: 'bed', x: 200, y: 100, rot: 90 }, { id: 'q', type: 'custom', icon: 'furn', x: 50, y: 50, label: '선반' }, { id: 'z', type: 'custom', x: 60, y: 60, label: '상자' }] };
  const r = P.from(raw), q = engine(); ok('모르는 물건도 빠뜨리지 않음', r.room.shapes.map(s => s.kind).join() === 'bed,furn,prop' && r.room.walls.length === 1); load(q, P.fit(r, 1), { l: 'a' }); ok('배치도에 저장', q.p.plot.room.walls.length === 1 && !q.p.plot.room.off);
  q.do({ t: 'plot.room', v: false }, 0); load(q, P.fit(r, 1), { l: 'a' }); ok('감춘 상태는 다시 불러와도 유지', q.p.plot.room.off === true); const old = new Engine(copy(q.save())); ok('저장했다 열어도 남음', old.p.plot.room.shapes.length === 3);
  const code = { ...r, room: undefined }; load(q, code, { l: 'a' }); ok('벽이 없는 코드로 다시 불러오면 어긋난 벽을 남기지 않음', !q.p.plot.room); q.do({ t: 'plot.room', v: true }, 0); n++;
  const odd = P.read(make({ lights: [{ id: '1' }], room: { ux: 'x', walls: [null, { x1: 1e9 }], shapes: [{ kind: 7, w: -5, x: NaN }], paths: [[1], 'x', [{}, {}]] } })).room; ok('이상한 값은 범위 안으로', odd.walls[0].x1 === 2 && odd.shapes[0].w === 1 && odd.shapes[0].x === 0 && odd.paths.length === 1); }
console.log(`도면 불러오기 ${n}개 통과`);
