// Bluefy 같은 브라우저를 흉내 낸 웹 블루투스에 가상 조명을 붙여 시험
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'); let n = 0, bad = 0; const ok = (m, c, x) => { c ? n++ : (bad++, console.log('FAIL', m, JSON.stringify(x))); };
const srv = http.createServer((q, r) => { const f = path.join(__dirname, '../web', q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8096);
const fake = getDevices => `(() => {
  const full = c => '0000' + c + '-0000-1000-8000-00805f9b34fb', devs = new Map(); let w;
  const world = () => { if (w) return w; w = window.W = new LRSim.SimBT({ delay: 1, max: 20 }); w.add('u1', 'b7c'); w.add('u2', 'pt15xr'); w.add('u3', 'mcpro'); w.add('alien', 'a150c').adopt({ netKey: '11'.repeat(16), appKey: '22'.repeat(16), iv: 0 }, 16, '33'.repeat(16), true);
    const st = JSON.parse(sessionStorage.getItem('sim') || 'null'); if (st) for (const x of st) { const l = w.get(x.id); l.adopt(x.net, x.addr, x.dev, true); }
    addEventListener('pagehide', () => sessionStorage.setItem('sim', JSON.stringify(w.lights.filter(l => l.net && l.id !== 'alien').map(l => ({ id: l.id, addr: l.addr, dev: l.devKey, net: { netKey: LRCrypto.hex(l.net.net), appKey: LRCrypto.hex(l.net.app), iv: 0 } })))));
    w.on('disconnect', d => { const x = devs.get(d.id); if (x) x.dispatchEvent(new Event('gattserverdisconnected')); }); return w; };
  const dev = id => { if (devs.has(id)) return devs.get(id); const d = new EventTarget(); d.id = id; d.name = world().get(id).adv().name; let chars; devs.set(id, d);
    d.gatt = { connect: async () => { const g = await w.connect(id); chars = {}; for (const c of g.chars) { const t = chars[c] = new EventTarget(); t.uuid = full(c); let busy = false; t.writeValueWithoutResponse = async b => { if (d.busy) throw new Error('GATT operation already in progress.'); if (b.length > 20) throw new Error('too long'); d.busy = true; try { await w.write(id, c, LRCrypto.hex(b)); } finally { d.busy = false; } }; t.startNotifications = () => w.notify(id, c); }
      return { getPrimaryServices: async () => [{ getCharacteristics: async () => Object.values(chars) }] }; }, disconnect: () => w.disconnect(id) };
    w.on('notify', m => { if (m.id !== id || !chars[m.char]) return; chars[m.char].value = new DataView(LRCrypto.unhex(m.hex).buffer); const e = new Event('characteristicvaluechanged'); chars[m.char].dispatchEvent(e); }); return d; };
  const api = { getAvailability: async () => true, requestDevice: async o => { world(); const id = window.PICK, l = w.get(id), svc = o.filters[0].services[0]; if (!l || (svc === 0x1827) !== !l.net) throw new DOMException('취소', 'NotFoundError'); return dev(id); } };
  ${getDevices ? "api.getDevices = async () => { await new Promise(r => setTimeout(r)); world(); return w.lights.filter(l => l.net).map(l => dev(l.id)); };" : ''}
  Object.defineProperty(navigator, 'bluetooth', { value: api });
})()`;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-proxy-server'] }), errs = [];
  for (const gd of [true, false]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), T = gd ? '기억 지원' : '기억 미지원', wt = ms => p.waitForTimeout(ms); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(fake(gd)); await p.goto('http://127.0.0.1:8096/'); await wt(500);
    ok(T + ' 실제 조명 모드로 시작', await p.locator('.tile').count() === 0 && await p.evaluate(() => LRBridge.mode) === 'web');
    for (const [id, model] of [['u1', 'b7c'], ['u2', 'pt15xr'], ['u3', 'mcpro']]) { await p.click('[data-v=tools]'); await p.click('[data-do=discover]'); await p.evaluate(i => { window.PICK = i; }, id); await p.click('#q-pick'); await p.locator('#found button').first().click(); await p.selectOption('#q-model', model); await p.fill('#q-name', id); await p.click('dialog .go'); await p.waitForSelector('dialog [data-v]', { timeout: 60000 }); await p.click('dialog [data-close]'); }
    const all = v => p.evaluate(v => { const m = {}; LRApp.E.lights.forEach(l => { m[l.id] = { on: true, int: v, mode: 'hsi', hue: 200, sat: 90 }; }); LRApp.E.do({ t: 'set', map: m }, Date.now()); }, v), at = v => p.evaluate(v => ['u1', 'u2', 'u3'].every(i => W.get(i).s.int === v && W.get(i).s.hue === 200), v);
    await all(44); await wt(2500); ok(T + ' 등록 후 3대 제어', await at(44), await p.evaluate(() => W.lights.map(l => l.s)));
    await p.evaluate(() => [...W.conn.keys()].forEach(i => W.drop(i))); await all(61); await wt(5000); ok(T + ' 끊겨도 스스로 재연결', await at(61));
    await wt(700); await p.reload(); await wt(gd ? 4500 : 1500);
    if (!gd) { const t = await p.textContent('#link'); ok(T + ' 다시 열면 연결 안내', /연결하려면/.test(t), t); await p.evaluate(() => { window.PICK = 'alien'; }); await p.click('#link'); await p.locator('dialog .list button').first().click(); await wt(6500); ok(T + ' 남의 조명 거부', /등록된 조명이 아니/.test(await p.textContent('#toast')) && await p.evaluate(() => LRApp.hub.links.sidus.state) !== 'ready', await p.textContent('#toast')); for (const [i, k] of [['u3', 'Aputure'], ['u2', 'Nanlite']]) { await p.evaluate(i => { window.PICK = i; }, i); await p.click('#link'); await p.locator('dialog .list button', { hasText: k }).click(); await wt(2500); } }
    await all(33); await wt(2500); ok(T + ' 다시 연 뒤 제어', await p.locator('.tile').count() === 0 || await at(33), await p.evaluate(() => [LRApp.hub.links.sidus.state, LRApp.hub.links.nanlite.state, W.lights.map(l => l.s.int)])); await p.click('[data-v=lights]'); ok(T + ' 조명 유지', await p.locator('.tile').count() === 3);
    if (gd) { await wt(500); await c.setOffline(true); await p.reload(); await wt(800); ok('인터넷 없이도 열림', await p.locator('nav button').count() === 4); }
    await c.close();
  }
  ok('오류 없음', !errs.length, errs); console.log(`웹 블루투스 시험 ${n}개 통과, ${bad}개 실패`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('중단', e.message.slice(0, 400)); process.exit(1); });
