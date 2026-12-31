// 연결 끊김 알림 화면: 언제 뜨고, 무엇을 안내하고, 풀리면 닫히는지 가상 조명으로 확인합니다.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
let n = 0, bad = 0; const ok = (m, c, x) => { c ? n++ : (bad++, console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x))); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), errs = [], url = 'file://' + path.join(__dirname, '../web/app.html') + '#preview'; fs.mkdirSync('shots', { recursive: true });
  const open = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForSelector('.tile'); await p.waitForFunction(() => Object.values(LRApp.hub.links).every(l => l.state === 'ready')); await p.waitForTimeout(1500); return p; };
  const up = p => p.isVisible('#care'), shown = (p, ms) => p.waitForSelector('#care', { state: 'visible', timeout: ms }), gone = (p, ms) => p.waitForSelector('#care', { state: 'hidden', timeout: ms || 8000 }), radio = (p, v) => p.evaluate(v => LRWorld.radio(v), v);
  const maker = (p, k, v) => p.evaluate(([k, v]) => { for (const l of LRApp.E.lights) if (l.brand === k) LRWorld.power('sim-' + l.id, v); }, [k, v]), lamps = p => p.evaluate(() => JSON.stringify(LRApp.E.values));

  const phone = async () => {
    const p = await open(390, 844), was = await lamps(p); ok('정상이면 알림 없음', !await up(p));
    await radio(p, false); await shown(p, 6000); ok('블루투스 꺼짐 알림', /연결이 끊기나요\?/.test(await p.textContent('#care')) && /블루투스가 꺼져/.test(await p.textContent('#care p'))); await p.screenshot({ path: 'shots/care-bt.png' });
    const box = await p.locator('#care').boundingBox(); ok('알림이 화면 안에 들어감', box.x >= 8 && box.x + box.width <= 382, box); ok('알림이 떠도 OFF를 누를 수 있음', await p.evaluate(() => { const r = document.querySelector('#black').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#black'); }));
    await p.click('[data-do=care]'); const t = await p.textContent('dialog'); ok('경우에 맞는 해결 방법', /블루투스가 꺼져 있습니다/.test(await p.textContent('dialog h3')) && /비행기 모드/.test(t) && !await up(p)); ok('다른 경우도 볼 수 있음', await p.locator('dialog details').count() === 4); await p.screenshot({ path: 'shots/care-help.png' });
    await p.click('dialog summary >> nth=0'); ok('접힌 경우 펼치기', await p.isVisible('dialog details[open] li >> nth=0')); ok('창이 옆으로 넘치지 않음', await p.evaluate(() => { const d = document.querySelector('dialog'); return d.scrollWidth <= d.clientWidth; })); await p.screenshot({ path: 'shots/care-open.png' });
    await p.click('dialog [data-close]'); await p.waitForTimeout(2500); ok('같은 문제로 다시 뜨지 않음', !await up(p)); await p.click('#link'); ok('상태 문구를 누르면 해결 방법', /블루투스가 꺼져 있습니다/.test(await p.textContent('dialog'))); await p.click('dialog [data-close]');
    await radio(p, true); await p.waitForFunction(() => Object.values(LRApp.hub.links).every(l => l.state === 'ready')); await p.waitForTimeout(1200); await radio(p, false); await shown(p, 6000); await radio(p, true); await gone(p); ok('풀리면 알림이 닫히고 알려 줌', /다시 연결됐습니다/.test(await p.textContent('#toast')));
    await p.click('[data-v=tools]'); await p.click('#v-tools [data-do=care]'); ok('더보기에서 열기', await p.locator('dialog details').count() === 5 && /연결이 끊기나요/.test(await p.textContent('dialog'))); await p.screenshot({ path: 'shots/care-menu.png' }); await p.click('#q-alert'); await p.click('dialog [data-close]');
    await p.waitForTimeout(600); await radio(p, false); await p.waitForTimeout(4000); ok('알림을 끄면 뜨지 않음', !await up(p)); ok('끊기고 이어지는 동안 조명 값은 그대로', await lamps(p) === was); await radio(p, true);
  };
  const pad = async () => {
    const p = await open(1180, 820); await p.waitForTimeout(16000); await maker(p, 'nanlite', false); await p.waitForTimeout(6000); ok('끊긴 직후에는 기다림', !await up(p));
    await p.click('[data-v=tools]'); await p.click('[data-do=ab]'); await p.waitForTimeout(9000); ok('창을 쓰는 동안에는 가리지 않음', !await up(p)); await p.click('dialog [data-close]'); await shown(p, 4000); ok('제조사 연결 끊김 알림', /Nanlite 조명과 연결이 끊겨/.test(await p.textContent('#care p'))); await p.screenshot({ path: 'shots/care-link.png' });
    await p.click('[data-do=care]'); ok('제조사 앱을 닫으라고 안내', /NANLINK/.test(await p.textContent('dialog .steps >> nth=0')) && !/Sidus/.test(await p.textContent('dialog .steps >> nth=0'))); await p.screenshot({ path: 'shots/care-link-help.png' }); await maker(p, 'nanlite', true); await p.click('dialog [data-x="0"]'); await p.waitForFunction(() => LRApp.hub.links.nanlite.state === 'ready'); ok('지금 다시 찾기', true);
  };
  const often = async () => {
    const p = await open(390, 844); await p.waitForTimeout(16000); for (let i = 0; i < 3; i++) { await p.evaluate(() => { for (const k of [...LRWorld.conn.keys()]) if (LRApp.hub.links.sidus.id === k) { LRWorld.up = false; LRWorld.drop(k); setTimeout(() => { LRWorld.up = true; }, 1200); } }); await p.waitForTimeout(1500); await p.waitForFunction(() => LRApp.hub.links.sidus.state === 'ready'); await p.waitForTimeout(1200); }
    await shown(p, 4000); ok('자꾸 끊김 알림', /여러 번 끊겼습니다/.test(await p.textContent('#care p'))); await p.click('[data-do=care]'); await p.click('dialog [data-x="0"]'); ok('안정 우선으로 바꾸기', await p.evaluate(() => LRApp.E.settings.speed === 'safe'));
  };
  const lost = async () => {
    const p = await open(390, 844), id = await p.evaluate(() => { const on = [...LRWorld.conn.keys()], l = LRApp.E.lights.find(l => !on.includes('sim-' + l.id)); LRWorld.power('sim-' + l.id, false); return l.id; });
    await shown(p, 60000); const name = await p.evaluate(i => LRApp.E.light(i).name, id); ok('한 대 응답 없음 알림', (await p.textContent('#care p')).includes(name)); await p.screenshot({ path: 'shots/care-lost.png' }); await p.click('#care [data-do=uncare]'); await p.click('#link'); await p.click('dialog [data-x=care]'); ok('조명 관리에서 해결 방법', (await p.textContent('dialog')).includes(name));
  };
  const heat = async () => {
    const p = await open(390, 844), see = '#heat', late = ms => p.evaluate(ms => { LRApp.warm.since -= ms; }, ms), was = await lamps(p); await late(500000); await p.waitForTimeout(1200); ok('10분 전에는 발열 안내 없음', !await p.isVisible(see)); await p.click('[data-v=tools]'); await p.click('[data-do=ab]'); await late(100000); await p.waitForTimeout(1200); ok('창을 쓰는 동안에는 기다림', !await p.isVisible(see)); await p.click('dialog [data-close]'); await p.click('[data-v=lights]');
    await p.waitForSelector(see, { state: 'visible' }); ok('10분이 지나면 발열 안내', /뜨거울 수 있습니다/.test(await p.textContent(see)) && /\d+대를 켠 채로 10분/.test(await p.textContent(see + ' p')), await p.textContent(see + ' p')); await p.screenshot({ path: 'shots/heat.png' }); const x = await p.locator(see).boundingBox(); ok('발열 안내가 화면 안에 들어감', x.x >= 8 && x.x + x.width <= 382); ok('안내가 떠도 OFF를 누를 수 있음', await p.evaluate(() => { const r = document.querySelector('#black').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#black'); }));
    await p.click(see + ' [data-do=unheat]'); await late(300000); await p.waitForTimeout(1200); ok('닫으면 한동안 뜨지 않음', !await p.isVisible(see)); await p.evaluate(() => { LRApp.warm.told -= 1800000; }); await p.waitForSelector(see, { state: 'visible' }); await p.click(see + ' [data-do=heat]'); ok('주의할 점', /통풍구/.test(await p.textContent('dialog')) && !await p.isVisible(see) && await p.evaluate(() => { const d = document.querySelector('dialog'); return d.scrollWidth <= d.clientWidth; })); await p.screenshot({ path: 'shots/heat-help.png' });
    await p.click('#q-heat'); await p.click('dialog [data-close]'); await p.evaluate(() => { LRApp.warm.told -= 1800000; }); await p.waitForTimeout(1200); ok('알림을 끄면 뜨지 않음', !await p.isVisible(see)); ok('안내는 조명을 바꾸지 않음', await lamps(p) === was); await p.click('[data-v=tools]'); ok('더보기에서 열기', await p.isVisible('#v-tools [data-do=heat]'));
  };
  await Promise.all([phone(), pad(), often(), lost(), heat()].map((x, i) => x.catch(e => ok('흐름 ' + i, false, e.message))));
  ok('화면 오류 없음', !errs.length, errs); await b.close(); console.log(`연결 끊김 알림 ${n}개 통과, ${bad}개 실패`); process.exit(bad ? 1 : 0);
})();
