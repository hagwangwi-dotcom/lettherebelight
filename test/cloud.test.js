// BLOCKING 로그인과 도면 읽기. 진짜 서버 대신 가짜 응답을 씁니다.
const assert = require('assert'), { Cloud } = require('../web/cloud.js'), P = require('../web/plan.js'), fake = require('./blocking.fake.js');
let n = 0; const ok = (m, c) => { assert(c, m); n++; }, no = async (m, f, re) => { await assert.rejects(f, re, m); n++; };
(async () => {
  const s = fake(), c = new Cloud({ fetch: s.fetch }); let saved = 0; c.changed = () => { saved++; };
  await no('로그인 전에는 읽지 않음', () => c.projects(), /로그인하세요/); ok('로그인 전에는 서버에 아무것도 보내지 않음', s.log.length === 0);
  await no('틀린 비밀번호', () => c.login('a@b.co', 'x'), /맞지 않습니다/); ok('실패하면 로그인되지 않음', !c.user && !saved);
  await c.login(' a@b.co ', 'right'); ok('로그인', c.user.uid === 'u1' && saved === 1); ok('비밀번호와 짧은 열쇠는 저장하지 않음', assert.deepStrictEqual(Object.keys(c.save()).sort(), ['email', 'refresh', 'uid']) === undefined && !/right|"id/.test(JSON.stringify(c.save())));
  const p = await c.projects(); ok('이름순, 삭제 중인 것은 뺌', p.map(x => x.id).join() === 'p2,p1'); const sc = await c.scenes(p[1]); ok('순서대로, 지운 씬과 로케이션 도면은 뺌', sc.map(x => x.id).join() === 's1,s2,s3' && sc[0].no === '12' && sc[0].base === 'lo');
  const raw = await c.plan(p[1], sc[0]), q = P.from(raw); ok('여러 쪽으로 나뉜 도면도 모두 읽음', q.lights.length === 2 && q.lights[0].name === '창문 키' && q.lights[0].int === 70 && q.lights[0].cct === 5600); const R = q.room, S = k => R.shapes.find(o => o.kind === k), near = (a, b) => Math.abs(a - b) < .002; ok('로케이션 도면의 가구, 창문, 문, 바닥, 장비까지 모두 넣음', ['floor', 'sofa', 'door', 'win', 'chair', 'dolly'].every(S) && R.shapes[0].kind === 'floor' && S('sofa').name === '소파' && S('win').w === 90 && S('chair').w === 36 && S('chair').fx && R.paths.length === 1);
  ok('벽을 모두 넣음', R.walls.length === 4 && R.walls[1].t === 12 && R.walls.every(k => [k.x1, k.y1, k.x2, k.y2].every(v => v >= 0 && v <= 1))); ok('사람과 카메라는 따로 움직일 수 있음', q.props.map(o => o.kind).join() === 'camera,person');
  { const f = P.fit(q, .5), k = f.room; ok('도면 비율을 지킴', Math.abs(k.ux * k.ratio / k.uy - 1) < .01 && near(k.walls[0].x1, f.lights[0].x)); } ok('도면 프로젝트는 첫 씬만', (await c.scenes({ id: 'p2', type: 'plan' })).length === 1);
  const same = P.from({ ...raw, items: raw.items.map(i => ({ ...i })) }); ok('같은 도면은 같은 표시', same.src === q.src && q.src === P.check('p1/s1')); assert.throws(() => P.from({ ...raw, items: [] }), /조명이 없습니다/); n++;
  ok('이상한 도면 값에도 멈추지 않음', P.from({ project: { id: 'a', name: null }, scene: { id: 'b' }, items: [{ id: 'x', type: 'light', x: 1, y: 2, lt: { d: {}, k: [] } }, { id: 'y', type: '__proto__', x: 1, y: 1 }, { id: 'z', type: 'light', x: 'q' }], walls: [{ x1: null }] }).lights.length === 1);
  ok('읽기만 함', s.log.every(r => r.method === 'GET' || /signInWithPassword|\/token|:runQuery/.test(r.url)));
  // 짧은 열쇠가 끝나면 조용히 새로 받고, 로그인이 풀리면 알립니다.
  const c2 = new Cloud({ fetch: s.fetch }); c2.restore(JSON.parse(JSON.stringify(c.save()))); await Promise.all([c2.projects(), c2.projects()]); ok('다시 켜도 로그인 유지, 새 열쇠는 한 번만 받음', s.log.filter(r => /\/token/.test(r.url)).length === 1);
  s.expire(); ok('열쇠가 거절되면 새로 받아 다시 읽음', (await c2.projects()).length === 2);
  s.down = true; await no('인터넷이 없으면 안내', () => c2.projects(), /인터넷 연결/); ok('인터넷이 없어도 로그아웃하지 않음', !!c2.user); s.down = false;
  s.revoke(); let out; await c2.projects().catch(e => { out = e; }); ok('비밀번호를 바꾸면 다시 로그인', out && out.out && /다시 로그인/.test(out.message) && !c2.user);
  for (const bad of [null, {}, { uid: 1, email: 'a', refresh: 'b' }, 'x']) { c2.restore(bad); ok('이상한 저장 값은 무시', c2.user === null); }
  { const k = s.log.length; s.nopw = true; await no('이메일 로그인이 꺼져 있으면 로그인에서 알림', () => c.login('a@b.co', 'right'), /꺼져 있습니다/); await no('메일을 보내기 전에 알림', () => c.reset('a@b.co'), /꺼져 있습니다/); ok('쓸 수 없는 메일은 보내지 않음', !s.log.slice(k).some(r => /sendOobCode/.test(r.url))); s.nopw = false; await c.reset('a@b.co'); ok('켜져 있으면 메일을 보냄', /sendOobCode/.test(s.log.at(-1).url)); }
  await c.reset('none@b.co'); ok('없는 주소인지 알려 주지 않음', true); c.logout(); ok('로그아웃하면 지움', c.save() === null);
  console.log(`BLOCKING 로그인 ${n}개 통과`);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
