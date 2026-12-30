const { Engine, sample, gel, rgbToHs } = require('../web/engine.js'), { Hub } = require('../web/hub.js'), { SimBT, stage } = require('../web/sim.js'), { Mesh } = require('../web/mesh.js'), { MODELS } = require('../web/brands.js'), a = require('assert');
const wait = ms => new Promise(r => setTimeout(r, ms)); let n = 0; const ok = (name, c, x) => { if (!c) { console.error('FAIL', name, JSON.stringify(x)); process.exitCode = 1; } else { n++; console.log('ok  ', name); } };
const same = (s, o, l) => (o.on ? s.on : !s.on || s.int === 0) && (!o.on || o.fx || (Math.abs(s.int - o.int) < .11 && s.mode === o.mode && (o.mode === 'hsi' ? s.hue === o.hue && s.sat === o.sat : !l.cct || s.cct === o.cct)));
const run = hub => { const t = setInterval(() => hub.tick().catch(e => { console.error('tick', e); process.exitCode = 1; }), 10); return () => clearInterval(t); };
const wrong = (e, w) => { const f = e.frame(Date.now()); return e.lights.filter(l => !e.phoneFx(l) && !same(w.get('sim-' + l.id).s, f[l.id], l)).map(l => [l.name, w.get('sim-' + l.id).s, f[l.id]]); };
const make = (opts, st) => { const e = new Engine(st || sample()), nets = { sidus: Mesh.create(), nanlite: Mesh.create() }, w = stage(e, nets, opts), hub = new Hub(e, w, { networks: nets, fast: true }); return { e, w, hub, nets, stop: run(hub) }; };
const settle = async (e, w, ms) => { const t = Date.now(); while (Date.now() - t < ms) { await wait(60); if (!wrong(e, w).length) return Date.now() - t; } return -1; };

(async () => {
  // 1. 새 조명 등록 13종 전부
  { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60 }), hub = new Hub(e, w, { fast: true }), stop = run(hub), steps = []; hub.discover = true;
    const KINDS = Object.keys(MODELS).filter(k => !MODELS[k].more); KINDS.forEach(k => w.add('x' + k, k)); await wait(200); // 나머지 기종은 models.test.js에서
    ok('주변의 새 조명 13대 발견', hub.found().length === 13, hub.found().length); ok('이름으로 Aputure·amaran 기종 자동 인식', hub.found().filter(f => f.model).length === 10 && hub.found().filter(f => f.brand === 'nanlite').length === 3, hub.found());
    let bad = null; for (const k of KINDS) { try { await hub.pair('x' + k, k, '', s => steps.push(s)); } catch (x) { bad = [k, x.message]; break; } }
    ok('13개 기종 모두 등록·설정 완료', !bad && e.lights.length === 13 && e.lights.every(l => l.node.ready) && w.lights.every(l => l.bound), bad);
    ok('등록 후 조명 상태를 읽어 옴(켜진 채 유지)', await (async () => { await wait(1800); return e.lights.every(l => e.values[l.id].on && e.values[l.id].int === 20) && w.lights.every(l => l.s.on && l.s.int === 20); })(), e.values);
    const map = {}; e.lights.forEach((l, i) => { map[l.id] = { on: true, int: 10 + i * 5, ...(l.color && i % 2 ? { mode: 'hsi', hue: i * 20, sat: 70 } : { mode: 'cct', cct: 4300 }) }; }); e.do({ t: 'set', map }, Date.now()); await wait(3500);
    const f = e.frame(Date.now()), miss = e.lights.filter(l => !same(w.get('x' + l.model).s, f[l.id], l)); ok('기종별 색과 밝기가 정확히 도착', !miss.length, miss.map(l => [l.model, w.get('x' + l.model).s, f[l.id]]));
    const l = e.lights.find(x => x.model === 'b7c'), freed = await hub.remove(l.id); await wait(60); ok('조명 해제하면 초기화되어 다른 앱에서 등록 가능', freed && !w.get('xb7c').net && e.lights.length === 12); stop(); w.scan(false); ok('잘못된 명령 없음', !w.errors.length, w.errors.slice(0, 3)); }

  // 1-2. 난라이트 설정: 구성 정보에 답하지 않거나, 설정 명령에 아예 답하지 않아도 끝나야 한다. 정말 안 되면 멈춘 단계를 알린다
  for (const config of ['nocomp', 'mute', 'dead']) { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60, config }), hub = new Hub(e, w, { fast: true }), stop = run(hub), steps = []; hub.discover = true; w.add('n', 'pt15x'); await wait(120);
    const err = await hub.pair('n', 'pt15x', '', s => steps.push(s)).then(() => null, x => x), l = e.lights[0];
    if (config !== 'dead') { e.do({ t: 'set', map: { [l.id]: { on: true, int: 40, mode: 'cct', cct: 3200 } } }, Date.now()); await wait(1500); ok(`난라이트 설정(${config}) 후 명령이 통함`, !err && l.node.ready && w.get('n').s.int === 40 && w.get('n').s.cct === 3200, [err && err.message, w.get('n').s]); }
    else { ok('난라이트 설정이 안 되면 멈춘 단계를 알림', err && err.lid === l.id && /응답 확인/.test(err.message) && !l.node.ready && hub.status(l).s === 'setup', err && err.message); w.o.config = null; const again = await hub.finish(l.id, () => {}).then(() => null, x => x.message); ok('설정 마저 하기로 이어서 끝냄', !again && l.node.ready, again); }
    stop(); w.scan(false); }

  // 난라이트의 제어 키 자리: 공장 키가 든 새 튜브, 옛 버전에서 코드 6으로 멈춘 튜브, 다른 키가 든 튜브, 이미 우리 키를 쓰는 튜브가 있을 때
  { const go = async (opts, prep) => { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60, ...opts }), nets = { sidus: Mesh.create(), nanlite: Mesh.create() }, own = nets.nanlite.appKey, hub = new Hub(e, w, { networks: nets, fast: true }), stop = run(hub); hub.discover = true; w.add('n', 'pt15x'); await wait(120); const r = await prep({ e, w, hub, nets, own }); stop(); w.scan(false); return r; };
    const works = async (e, w, l, id, int) => { e.do({ t: 'set', map: { [l.id]: { on: true, int, mode: 'cct', cct: 3200 } } }, Date.now()); await wait(1200); return w.get(id).s.int === int && w.get(id).s.cct === 3200; };
    ok('난라이트: 공장 키가 든 튜브', await go({}, async t => { const l = await t.hub.pair('n', 'pt15x', '', () => {}); return t.nets.nanlite.appKey !== t.own && await works(t.e, t.w, l, 'n', 35); }));
    ok('난라이트: 코드 6으로 멈췄던 튜브를 초기화 없이 이어서 설정', await go({ config: 'dead' }, async t => { const x = await t.hub.pair('n', 'pt15x', '', () => {}).catch(x => x); t.hub.links.nanlite.mesh.setApp(t.own); t.w.o.config = null; await t.hub.finish(x.lid, () => {}); return works(t.e, t.w, t.e.light(x.lid), 'n', 36); }));
    ok('난라이트: 다른 키가 든 튜브는 지우고 다시 넣음', await go({ slot: '12'.repeat(16) }, async t => { const l = await t.hub.pair('n', 'pt15x', '', () => {}); return works(t.e, t.w, l, 'n', 37); }));
    ok('난라이트: 이미 쓰던 튜브의 키는 바꾸지 않음', await go({ slot: null }, async t => { const a = await t.hub.pair('n', 'pt15x', '', () => {}); t.hub.links.nanlite.mesh.setApp(t.own); const n = t.w.get('n'); n.net.app = Uint8Array.from(Buffer.from(t.own, 'hex')); n.net.aid = t.hub.links.nanlite.mesh.aid; n.slot = t.own;
      t.w.o.slot = undefined; t.w.add('m', 'pt30x'); await wait(150); const b = await t.hub.pair('m', 'pt30x', '', () => {}); return t.nets.nanlite.appKey === t.own && await works(t.e, t.w, a, 'n', 38) && await works(t.e, t.w, b, 'm', 39); })); }

  // 버전 5에서 생긴 고장: 0x0001로 오는, 켜짐 표시가 없는 답을 믿어 조명이 꺼진 줄 알고 조작을 보내지 않음
  { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60, reply1: true }), hub = new Hub(e, w, { fast: true }), stop = run(hub); hub.discover = true; w.add('n', 'a150c'); await wait(120); const l = await hub.pair('n', 'a150c', '', () => {}), s = w.get('n').s, bad = [];
    e.do({ t: 'set', map: { [l.id]: { on: true, int: 50 } } }, Date.now()); await wait(2500); for (const v of [60, 70, 80]) { e.do({ t: 'set', map: { [l.id]: { int: v } } }, Date.now()); await wait(700); if (s.int !== v || !e.values[l.id].on) bad.push([v, s.int, e.values[l.id].on]); }
    ok('답을 믿을 수 없는 조명도 조작이 계속 통함', !bad.length, bad); const t = await hub.report(l.id), n = hub.nets.sidus; ok('점검 정보에 답은 있고 키는 없음', /답\(1\)/.test(t) && /답 있음/.test(t) && ![n.netKey, n.appKey, l.node.key].some(k => t.includes(k)), t); stop(); w.scan(false); }

  // 실제 조명이 보낸 답(사용자 기록)과 직접 시험, 막힌 상태가 점검 정보에 나오는지
  { const B = require('../web/brands.js'), x = h => Uint8Array.from(Buffer.from(h, 'hex')); const d = B.sidus.decode(x('26ac0100000040e11a6e02')); ok('실제 B7c의 답', d.on && d.int === 44 && d.cct === 4300, d); { const n = B.nanlite.decode(x('c11111030600010101040301336405000a000002020015e0000000'), {}); ok('실제 30X의 답', n.mode === 'cct' && n.cct === 5600 && n.int === 0, n); }
    for (const [k, brand] of [['a150c', 'sidus'], ['pt30x', 'nanlite']]) { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60 }), hub = new Hub(e, w, { fast: true }), stop = run(hub); hub.discover = true; w.add('n', k); await wait(120); const l = await hub.pair('n', k, '', () => {}), s = w.get('n').s; e.do({ t: 'set', map: { [l.id]: { on: true, int: 33, mode: 'cct', cct: 4300 } } }, Date.now()); await wait(900);
      const seen = new Set(), t = setInterval(() => seen.add(s.int), 5), r = await hub.trial(l.id, () => {}); clearInterval(t); ok('직접 시험: ' + brand, seen.has(60) && seen.has(brand === 'nanlite' ? 1 : 10) && r.length > 4, [[...seen], r]); await wait(1500); ok('직접 시험 뒤 화면 값으로 돌아옴: ' + brand, s.on && s.int === 33 && s.cct === 4300, s);
      e.do({ t: 'blackout', v: true }, Date.now()); ok('점검 정보에 소등 상태와 보낸 명령: ' + brand, await hub.report(l.id).then(t => /앱 상태: 전체 OFF/.test(t) && /보냄 /.test(t) && ![hub.nets[brand].netKey, hub.nets[brand].appKey, l.node.key].some(k => t.includes(k)))); stop(); w.scan(false); } }

  // 0~100 단위인 튜브는 스스로 맞추고, 0~1000 단위인 튜브는 명령이 사라져도 단위를 바꾸지 않는다
  for (const dim100 of [true, false]) { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60, dim100 }), hub = new Hub(e, w, { fast: true }), stop = run(hub); hub.discover = true; w.add('n', 'pt30x'); await wait(120); const l = await hub.pair('n', 'pt30x', '', () => {}), s = w.get('n').s; e.do({ t: 'set', map: { [l.id]: { on: true, int: 50, mode: 'cct', cct: 5600 } } }, Date.now()); await wait(dim100 ? 6000 : 1500);
    if (dim100) { if (!e.values[l.id].on || e.values[l.id].int !== 50) { e.do({ t: 'set', map: { [l.id]: { on: true, int: 50 } } }, Date.now()); await wait(4000); } ok('0~100 단위 튜브에 스스로 맞춤', l.dim100 && s.on && s.int === 50, [l.dim100, s, e.values[l.id]]); }
    else { w.o.loss = 1; const hear = w.get('n').hear; w.get('n').hear = function (p) { const was = { ...s }; hear.call(this, p); Object.assign(s, was); }; e.do({ t: 'set', map: { [l.id]: { int: 80 } } }, Date.now()); await wait(3000); ok('0~1000 단위 튜브는 명령이 사라져도 단위를 바꾸지 않음', !l.dim100 && l.wide, [l.dim100, l.wide]); } stop(); w.scan(false); }
  // 다른 기기가 같은 번호로 훨씬 앞서 나간 뒤에도 따라잡는다. 예전 번호로 보낸 제어 명령은 조명이 무시한다
  { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60 }), hub = new Hub(e, w, { fast: true }), stop = run(hub); hub.discover = true; w.add('n', 'a150c'); await wait(120); const l = await hub.pair('n', 'a150c', '', () => {}), x = w.get('n'), m = hub.links.sidus.mesh; await wait(500);
    const was = x.s.int; x.hear(m.access(l.node.addr, require('../web/brands.js').sidus.bright(990), null, m.s.src).pdus[0]); ok('예전 번호로 보낸 명령은 무시됨', x.s.int === was);
    x.net.last.set(1, m.seq + 60000); e.do({ t: 'set', map: { [l.id]: { on: true, int: 61 } } }, Date.now()); const end = Date.now() + 40000; while (Date.now() < end && x.s.int !== 61) await wait(50); ok('순서 번호가 뒤처져도 따라잡음', x.s.int === 61, [m.seq, x.net.last.get(1), hub.links.sidus.jumps]);
    e.do({ t: 'light.edit', id: l.id, model: 'ls600c' }, Date.now()); ok('기종 바꾸기', l.model === 'ls600c' && l.watt === 720 && l.name === 'LS 600c Pro' && l.node && l.cct[1] === 10000, l); let no = ''; try { e.do({ t: 'light.edit', id: l.id, model: 'pt30x' }, 0); } catch (q) { no = q.message; } ok('다른 제조사로는 바꾸지 않음', /제조사/.test(no) && l.model === 'ls600c'); stop(); w.scan(false); }

  // 새 조명 목록: 가까운 순서, 신호가 출렁여도 순서 유지, 기억한 기종은 저장 뒤에도 남음
  { const e = new Engine(), w = new SimBT({}), hub = new Hub(e, w, { fast: true }), a = (id, rssi, key) => hub.onAdv({ id, name: 'mesh device', rssi, services: ['1827'], data: { 1827: key || '' } }), U1 = 'a1b2c3d4e5f60718293a4b5c6d7e8f900000'; a('x', -90); a('y', -50, U1); ok('가까운 조명이 위로', hub.found().map(f => f.id).join() === 'y,x' && !hub.found()[0].model); for (const r of [-62, -50, -64, -52]) a('y', r); ok('신호가 출렁여도 거리 표시 유지', hub.found()[0].near === 3);
    e.do({ t: 'light.add', id: 'L1', model: 'a150c', name: '새 조명', unsure: true, tags: hub.tags(hub.seen.get('y')) }, 0); ok('고르기 전에는 기억하지 않음', !hub.found()[0].model); e.do({ t: 'light.edit', id: 'L1', model: 'a150c', sure: true }, 0); const e2 = new Engine(JSON.parse(JSON.stringify(e.save()))), h2 = new Hub(e2, w, { fast: true }); h2.onAdv({ id: '다른기기', name: 'mesh device', rssi: -50, services: ['1827'], data: { 1827: U1 } }); ok('다른 기기에서도 고유 번호로 기종을 기억', h2.found()[0].model === 'a150c' && h2.found()[0].again && !e.light('L1').unsure, h2.found()); w.scan(false); }

  // 1-2-2. 삭제: 응답한 조명만 목록에서 지우고, 연결을 이어 주던 조명을 풀어 끊겨도 나머지를 이어서 지운다
  { const { e, w, hub, stop } = make({ delay: 1 }); await wait(700); const all = e.lights.map(l => l.id); w.radio(false); await wait(60); let lost = 0; for (const id of all) if (!await hub.remove(id)) lost++;
    ok('블루투스가 꺼져 있으면 삭제하지 않고 남김', lost === 13 && e.lights.length === 13); w.radio(true); await wait(700); let done = 0; for (const id of all) { if (await hub.remove(id)) done++; await wait(30); } ok('13대를 이어서 삭제하면 모두 초기화됨', done === 13 && !e.lights.length && w.lights.every(l => !l.net), [done, e.lights.length]); stop(); w.scan(false); }
  { const { e, w, hub, stop } = make({ delay: 1 }); await wait(700); w.power('sim-a1', false); await wait(700); const f = await hub.remove('a1'); ok('꺼진 조명은 목록에 남음', !f && !!e.light('a1')); await hub.remove('a1', true); ok('목록에서만 지우기', !e.light('a1') && !!w.get('sim-a1').net); stop(); w.scan(false); }
  // 1-3. Aputure: 등록 직후 바로 눌러도 통하고, 옛 버전처럼 제조사 기능에만 연결된 조명은 "다시 설정"로 고친다
  { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60, max: 20 }), hub = new Hub(e, w, { fast: true }), stop = run(hub); hub.discover = true; w.add('b', 'b7c'); await wait(120); const l = await hub.pair('b', 'b7c', '', () => {}), x = w.get('b');
    ok('B7c 등록 때 응답까지 확인', hub.status(l).s === 'ok' && x.binds.size === 4, [hub.status(l), [...x.binds]]);
    const go = async v => { e.do({ t: 'set', map: { [l.id]: { on: true, mode: 'cct', ...v } } }, Date.now()); await wait(1200); return x.s.on && x.s.int === v.int && x.s.cct === v.cct; }; ok('등록 직후 바로 눌러도 명령이 통함', await go({ int: 10, cct: 3200 }), x.s);
    x.binds = new Set(['11020000']); x.bound = false; const dead = !(await go({ int: 50, cct: 5600 })); await hub.finish(l.id, () => {}); ok('예전에 등록한 조명도 설정을 다시 하면 명령이 통함', dead && await go({ int: 60, cct: 4300 }), [dead, x.s]); stop(); w.scan(false); }

  // 2. 앱을 켜도 조명이 바뀌지 않는다. 본체에서 바꾼 값은 화면이 따라간다
  { const st = sample(), t = make({ delay: 0 }, st); t.w.get('sim-a1').s.int = 12; t.w.get('sim-a1').s.cct = 3200; const before = t.w.lights.map(l => JSON.stringify(l.s)); await wait(1500);
    ok('앱을 켜도 조명은 그대로', t.w.lights.every((l, i) => l.id === 'sim-a9' || JSON.stringify(l.s) === before[i]), 0); ok('본체에서 바꾼 값이 화면에 반영', t.e.values.a1.int === 12 && t.e.values.a1.cct === 3200, t.e.values.a1);
    for (let i = 0; i < 90 && !t.hub.status(t.e.light('a10')).battery; i++) await wait(100); ok('배터리 표시', t.hub.status(t.e.light('a10')).battery > 0, t.hub.status(t.e.light('a10')));
    // 3. 씬, 소등, 솔로
    t.e.do({ t: 'scene.go', id: 's1' }, Date.now()); let ms = await settle(t.e, t.w, 5000); ok(`씬 전환 완료 (${ms}ms)`, ms >= 0, wrong(t.e, t.w));
    const t0 = Date.now(); t.e.do({ t: 'blackout', v: true }, t0); while (t.w.lights.some(l => l.s.on && l.s.int > 0) && Date.now() - t0 < 3000) await wait(5); const off = Date.now() - t0; ok(`전체 소등 (13대 ${off}ms)`, off < 300, off);
    await wait(500); t.e.do({ t: 'blackout', v: false }, Date.now()); ms = await settle(t.e, t.w, 5000); ok(`소등 해제 후 원래대로 (${ms}ms)`, ms >= 0, wrong(t.e, t.w));
    { let left = 0; for (let k = 0; k < 8; k++) { t.e.do({ t: 'blackout', v: true }, Date.now()); await wait(15 + k * 12); t.e.do({ t: 'blackout', v: false }, Date.now()); if (await settle(t.e, t.w, 2500) < 0) left++; } ok('소등을 눌렀다 바로 풀어도 모두 다시 켜짐', !left, wrong(t.e, t.w)); }
    t.e.do({ t: 'solo', ids: ['a1'] }, Date.now()); ms = await settle(t.e, t.w, 4000); ok('선택 조명만 켜기', ms >= 0 && t.w.lights.filter(l => l.s.on && l.s.int > 0).length === 1, wrong(t.e, t.w)); t.e.do({ t: 'solo' }, Date.now());
    t.e.do({ t: 'scene.go', id: 's3', fade: 1 }, Date.now()); await wait(1100); ms = await settle(t.e, t.w, 5000); ok('페이드 끝값 정확', ms >= 0, wrong(t.e, t.w)); await wait(300); ok('내장 효과 시작', t.w.get('sim-a9').s.fx === 5 || t.e.values.a9.fx === 'candle', t.w.get('sim-a9').s);
    // 4. 연결 끊김
    const conn = [...t.w.conn.keys()]; ok('제조사별로 한 대씩 연결', conn.length === 2, conn); conn.forEach(i => t.w.drop(i)); t.e.do({ t: 'set', map: { a2: { int: 77 }, n1: { int: 33 } } }, Date.now()); ms = await settle(t.e, t.w, 8000); ok(`연결이 끊겨도 다시 붙어 밀린 조작 반영 (${ms}ms)`, ms >= 0, wrong(t.e, t.w));
    const px = [...t.w.conn.keys()].find(i => /sim-a/.test(i)); t.w.power(px, false); t.e.do({ t: 'set', map: { [px === 'sim-a2' ? 'a6' : 'a2']: { int: 41 } } }, Date.now()); await wait(2500); ok('연결된 조명의 전원이 꺼지면 다른 조명으로 갈아탐', t.w.get(px === 'sim-a2' ? 'sim-a6' : 'sim-a2').s.int === 41, t.hub.links.sidus.state);
    t.w.radio(false); await wait(100); ok('블루투스 꺼짐 감지', t.hub.status(t.e.light('a1')).s === 'bt'); t.w.radio(true); await wait(1500); ok('블루투스 켜면 자동 복구', t.hub.links.sidus.state === 'ready' && t.hub.links.nanlite.state === 'ready'); t.w.radio(false); for (const l of Object.values(t.hub.links)) { l.fails = 5; l.retryAt = t.hub.now() + 15000; } await wait(100); t.w.radio(true); { const end = Date.now() + 5000; while (Date.now() < end && !Object.values(t.hub.links).every(l => l.state === 'ready')) await wait(50); } ok('실패 뒤 대기 중이어도 블루투스를 켜면 바로 복구', Object.values(t.hub.links).every(l => l.state === 'ready')); t.stop(); t.w.scan(false); ok('잘못된 명령 없음(운용)', !t.w.errors.length, t.w.errors.slice(0, 3)); }

  // 상태 응답이 도착하는 바로 그 순간에 조작해도 되돌아가지 않는다
  { const t = make({ delay: 0 }); await wait(1500); const link = t.hub.links.sidus, C = require('../web/crypto.js'), B = require('../web/brands.js'), l = t.e.light('a1'), s = t.w.get('sim-a1'); await wait(400); const old = s.net.access(link.mesh.s.src, B.sidus.cct(700, 5600, 0), null, s.addr).pdus[0]; t.e.do({ t: 'set', map: { a1: { int: 42.5 } } }, Date.now()); await link.onData(old); ok('응답과 조작이 겹쳐도 조작이 이김', t.e.values.a1.int === 42.5, t.e.values.a1); await wait(500); ok('겹친 조작도 조명에 도착', s.s.int === 42.5, s.s); t.stop(); t.w.scan(false); }
  // 연결이 이뤄지는 도중 아무 때나 끊겨도 멈추지 않는다
  { const t = make({ delay: 1, advert: 50 }); await wait(1000); for (let k = 0; k < 120; k++) { for (const i of [...t.w.conn.keys()]) t.w.drop(i); await wait(420 + k % 40); } t.e.do({ t: 'scene.go', id: 's1' }, Date.now()); const ms = await settle(t.e, t.w, 9000); ok(`연결 도중 끊김 120회 뒤에도 정상 (${ms}ms)`, ms >= 0, [t.hub.links.sidus.state, t.hub.links.sidus.id]);
    const link = t.hub.links.sidus; link.id = null; t.e.do({ t: 'scene.go', id: 's2', fade: 0 }, Date.now()); ok('연결됐다고 착각해도 스스로 복구', await settle(t.e, t.w, 6000) >= 0, link.state); t.stop(); t.w.scan(false); }
  // 5. 전파가 나쁜 현장: 무선 패킷 25% 유실
  { const t = make({ delay: 0, loss: .25 }); await wait(2500); let miss = 0; for (let k = 0; k < 6; k++) { t.e.do({ t: 'scene.go', id: ['s1', 's2', 's4'][k % 3], fade: 0 }, Date.now()); await wait(4500); miss += wrong(t.e, t.w).length; } ok(`패킷 25% 유실에서도 씬 6회 전환, 어긋난 조명 ${miss}/78`, miss <= 8, wrong(t.e, t.w)); t.stop(); t.w.scan(false); }
  // 6. 슬라이더를 계속 움직이는 동안의 지연
  { const t = make({ delay: 0 }); await wait(1500); const ids = ['a1', 'a2', 'a5', 'a6']; for (let k = 0; k < 60; k++) { t.e.do({ t: 'set', map: Object.fromEntries(ids.map(i => [i, { on: true, int: k }])) }, Date.now()); await wait(20); } const ms = await settle(t.e, t.w, 3000); ok(`4대를 끌어도 손 뗀 뒤 ${ms}ms 안에 맞춰짐`, ms >= 0 && ms < 600, ms); t.stop(); t.w.scan(false); }

  // 7. 아이폰+아이패드 동시 사용: 같은 키, 다른 발신 주소
  { const st = sample(), e1 = new Engine(st), nets = { sidus: Mesh.create(), nanlite: Mesh.create() }, w = stage(e1, nets, { delay: 0 }), h1 = new Hub(e1, w, { networks: nets, fast: true }), s1 = run(h1), n2 = JSON.parse(JSON.stringify(nets)); for (const k in n2) { n2[k].src = Mesh.source(); n2[k].seq = 1; }
    const e2 = new Engine(JSON.parse(JSON.stringify(e1.save()))), w2 = Object.create(w), h2 = new Hub(e2, w2, { networks: n2, fast: true }), s2 = run(h2); await wait(2000); e2.do({ t: 'set', map: { a2: { int: 64 } } }, Date.now()); await wait(400); e1.do({ t: 'set', map: { a6: { int: 18 } } }, Date.now()); await wait(9000);
    ok('두 기기가 함께 조작하고 서로의 변경을 따라감', w.get('sim-a2').s.int === 64 && w.get('sim-a6').s.int === 18 && e1.values.a2.int === 64 && e2.values.a6.int === 18, [e1.values.a2, e2.values.a6]); s1(); s2(); w.scan(false); w2.scan(false); }

  // 8. 등록 도중 실패
  { const e = new Engine(), w = new SimBT({ delay: 0, advert: 60 }), hub = new Hub(e, w, { fast: true }), stop = run(hub); hub.discover = true; w.add('q', 'mcpro'); await wait(120); const p = hub.pair('q', 'mcpro', '', s => { if (/암호/.test(s)) w.power('q', false); }).then(() => null, x => x.message); const m = await p; ok('등록 중 전원이 꺼지면 안내 후 원상 복구', m && !e.lights.length && !hub.pairing, m); w.power('q', true); await wait(200); ok('다시 시도하면 등록 성공', await hub.pair('q', 'mcpro', '', () => {}).then(l => l.node.ready, x => x.message) === true); stop(); w.scan(false); }

  // 9. 계산
  ok('젤 환산: 5600K + 풀 CTO ≈ 2960K', Math.abs(gel(5600, 159) - 2960) < 20, gel(5600, 159)); ok('사진 색 변환', JSON.stringify(rgbToHs(255, 0, 128)) === '{"hue":330,"sat":100}', rgbToHs(255, 0, 128));
  { const e = new Engine(sample()), c = e.power(); ok('회로 부하 계산', c[0].max === e.lights.filter(l => l.circuit === 'c1').reduce((x, l) => x + l.watt, 0) && c[0].cap === 3520, c.map(x => [x.max, x.level])); ok('기록 내보내기', /S#12 C#3 T2 OK/.test(e.report()));
    let threw = 0; for (const t of ['scene.go', 'scene.edit', 'take.go', 'light.edit', 'identify', 'group.edit']) try { e.do({ t, id: '없음' }, 0); } catch (x) { threw += /삭제/.test(x.message); } ok('없는 항목 조작은 안내문', threw === 6); e.do({ t: 'set', map: { a1: { int: 'abc', cct: 99999, gm: -900 }, zz: { int: 1 } } }, 0); ok('이상한 값은 범위 안으로', e.values.a1.int === 70 && e.values.a1.cct === 10000 && e.values.a1.gm === -100, e.values.a1); }
  { const e = new Engine(sample()), n = e.p.scenes[1].name; e.do({ t: 'scene.go', id: e.p.scenes[0].id }, 0); const at = e.p.at; e.do({ t: 'cue', by: 1 }, 0); e.do({ t: 'undo' }, 0); ok('다음 씬을 되돌리면 씬 위치도 돌아옴', e.p.at === at && e.p.scenes[e.p.at + 1].name === n); e.do({ t: 'take.save' }, 0); e.do({ t: 'master', v: 40 }, 0); e.do({ t: 'take.go', id: e.p.takes[0].id }, 0); e.do({ t: 'undo' }, 0); ok('테이크 불러오기를 되돌리면 전체 밝기도 돌아옴', e.master === 40, e.master); }
  console.log(n + '개 통과'); process.exit();
})().catch(x => { console.error(x); process.exit(1); });
