// 장시간·무작위 조작: 시계를 앞당기지 않고 짧은 시간에 많은 조작과 장애를 섞어 넣는다
const { Engine, sample, FX } = require('../web/engine.js'), { Hub } = require('../web/hub.js'), { stage } = require('../web/sim.js'), { Mesh } = require('../web/mesh.js');
const wait = ms => new Promise(r => setTimeout(r, ms)), R = n => Math.floor(Math.random() * n), pick = a => a[R(a.length)]; process.on('unhandledRejection', e => { console.error('처리되지 않은 오류', e); process.exit(1); });
(async () => {
  const e = new Engine(sample()), nets = { sidus: Mesh.create(), nanlite: Mesh.create() }, w = stage(e, nets, { delay: 0, loss: .1 }), hub = new Hub(e, w, { networks: nets, fast: true }); let ops = 0, faults = 0;
  const t = setInterval(() => hub.tick().catch(x => { console.error(x); process.exit(1); }), 10), end = Date.now() + 75000; await wait(1000);
  while (Date.now() < end) {
    const l = pick(e.lights), S = e.p.scenes, c = pick([() => ({ t: 'set', start: true, map: { [l.id]: { on: R(5) > 0, int: R(1001) / 10, cct: 2000 + R(9000), hue: R(361), sat: R(101), gm: R(201) - 100, mode: pick(['cct', 'hsi']), fx: R(6) ? null : pick(Object.keys(FX)) } } }), () => ({ t: 'scene.go', id: pick(S).id, fade: R(3) }), () => ({ t: 'undo' }), () => ({ t: 'blackout', v: !e.blackout }), () => ({ t: 'solo', ids: R(2) ? [l.id] : null }), () => ({ t: 'master', v: R(101) }), () => ({ t: 'identify', id: l.id }), () => ({ t: 'take.save' }), () => ({ t: 'settings', v: { builtinFx: !!R(2), speed: pick(['safe', 'normal', 'fast']) } })])();
    e.do(c, Date.now()); ops++; if (R(60) === 0) { faults++; pick([() => w.drop([...w.conn.keys()][0]), () => { const s = pick(w.lights); w.power(s.id, false); setTimeout(() => w.power(s.id, true), 700); }, () => { w.radio(false); setTimeout(() => w.radio(true), 300); }])(); }
    await wait(R(60));
  }
  // 조용해지면 모든 조명이 화면과 같아야 한다
  e.do({ t: 'blackout', v: false }, 0); e.do({ t: 'solo' }, 0); e.do({ t: 'master', v: 100 }, 0); e.do({ t: 'settings', v: { speed: 'normal' } }, 0); e.do({ t: 'set', map: Object.fromEntries(e.lights.map(l => [l.id, { fx: null }])) }, 0); await wait(12000);
  const f = e.frame(Date.now()), bad = e.lights.filter(l => { const s = w.get('sim-' + l.id).s, o = f[l.id]; return o.on ? !s.on || s.fx != null || Math.abs(s.int - o.int) > .11 || (l.cct && s.mode !== o.mode) || (o.mode === 'hsi' ? s.hue !== o.hue || s.sat !== o.sat : l.cct && s.cct !== o.cct) : s.on && s.int > 0; });
  clearInterval(t); w.errors = w.errors.filter(x => !/모드와 맞지/.test(x)); console.log(`무작위 조작 ${ops}회, 장애 ${faults}회, 보낸 패킷 ${hub.count}개 → 화면과 다른 조명 ${bad.length}대, 잘못된 명령 ${w.errors.length}개`); if (bad.length) console.log(JSON.stringify(bad.map(l => [l.model, w.get('sim-' + l.id).s, f[l.id]]), null, 0), w.errors.slice(0, 5)); process.exit(bad.length || w.errors.length ? 1 : 0);
})();
