// 화면. 값은 엔진이, 통신은 허브가 맡고 여기서는 보여 주고 누르는 일만 합니다.
(function () {
  'use strict';
  const { Engine, FX, COLOR_FX, GELS, gel, rgbToHs, sample } = LREngine, { MODELS, BRANDS } = LRBrands, { Hub } = LRHub, { Cloud } = LRCloud, { Care, Warm } = LRCare, { Log, write } = LRReport, BR = LRBridge, Plan = LRPlan, Days = LRDays, Shoot = LRShoot;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], now = () => Date.now();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const IC = { lights: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 1 3.6 10.8c-.7.6-1.1 1.3-1.1 2.2h-5c0-.9-.4-1.6-1.1-2.2A6 6 0 0 1 12 3z"/>', plot: '<path d="M4 4h16v16H4zM4 12h6M14 4v6M14 14v6h-0"/>', scenes: '<path d="M4 6h16M4 12h10M4 18h10M18 11l4 3.5-4 3.5z"/>', log: '<path d="M4 11h16v9H4zM4 11L3.200 7.600 18.800 3.800 19.600 7.200zM7.900 6.500l2.600 2.900M12.900 5.200l2.600 3"/>', tools: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3"/>', lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>', power: '<path d="M12 4v8M7 7.500a7 7 0 1 0 10 0"/>', dots: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>', rot: '<path d="M19 12a7 7 0 1 1-2.500-5.400M17 3v4h-4"/>', person: '<circle cx="12" cy="7" r="3.500"/><path d="M5 20c0-4 3-7 7-7s7 3 7 7"/>', camera: '<path d="M3 8h11v9H3zM14 11l6-3v9l-6-3"/>', table: '<path d="M4 7h16v10H4z"/>', window: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', lamp: '<path d="M4 8h9v8H4zM13 9l6-3v12l-6-3"/>', door: '<path d="M5 20V4M5 4a16 16 0 0 1 14 16H5"/>' };
  const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  IC.zin = '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L20 20M10.500 7.500v6M7.500 10.500h6"/>'; IC.zout = '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L20 20M7.500 10.500h6"/>';
  IC.grip = '<path d="M5 8h14M5 12h14M5 16h14"/>'; IC.x = '<path d="M6 6l12 12M18 6L6 18"/>'; IC.more = '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'; IC.prev = '<path d="M15 5l-7 7 7 7"/>';
  const PROPS = { person: '인물', camera: '카메라', table: '가구', window: '창문', door: '문', lamp: '연결 안 한 조명' };
  const cloud = new Cloud({ onChange: () => { if (!cloud.user) daily = follow = null; if (E) store(); } }); let follow = null, daily = null; // 마지막에 받은 일촬표. 백업에는 넣지 않고 로그아웃하면 지웁니다
  let E, hub, out = {}, view = 'lights', sel = new Set(), tab = null, ratio = false, active = null, dirty = false, saveT, toastT, shape = '', pick = null, last = 0, gelOn = false, okTake = false, many = false, copied = null, tapped = {}, told = false, looked = false; // many: 여러 조명을 골라 관리하는 중, copied: 복사한 밝기와 색

  // 되돌리기 알림의 자리: 휴대폰에서는 조절판, 전체 밝기, '다음' 버튼을 가리지 않는 바로 위. 배치도의 확대 버튼도 비켜 갑니다.
  const seat = () => { const s = $('#toast').style, m = $('main').getBoundingClientRect(), g = $('.view:not([hidden]) .gobar .go'), b = Math.min(m.bottom, g ? g.getBoundingClientRect().top : m.bottom), z = $('#zoom').getBoundingClientRect(); s.setProperty('--tb', Math.max(8, Math.min(innerHeight - 130, innerHeight - b + 10)) + 'px'); s.setProperty('--tr', (z.width ? innerWidth - z.left + 10 : 12) + 'px'); };
  const toast = (m, act) => { jot('안내', m); const t = $('#toast'); t.textContent = m; t.classList.toggle('has', !!act); for (const [n, fn] of act ? Array.isArray(act[0]) ? act : [act] : []) { const b = document.createElement('button'); b.textContent = n; b.onclick = e => { e.stopPropagation(); t.hidePopover(); fn(); }; t.append(b); } seat(); try { t.hidePopover(); } catch {} t.showPopover(); clearTimeout(toastT); toastT = setTimeout(() => t.hidePopover(), act ? 7000 : 3200); };
  // 오류를 모아 두고, 처음 보는 오류면 바로 보낼 수 있게 알립니다. 앱을 다시 열어도 남도록 기기에만 적어 둡니다.
  const LOG = 'light-remote-log', log = new Log((() => { try { return JSON.parse(localStorage.getItem(LOG)); } catch { return null; } })()); let askedAt = 0;
  const jot = (k, m) => { const fresh = log.add(k, m, now()); try { localStorage.setItem(LOG, JSON.stringify(log.list)); } catch {} return fresh; };
  const broke = e => { if (!jot('오류', Log.why(e)) || now() - askedAt < 60000 || !E || D.open) return; askedAt = now(); toast('앱에 문제가 생겼습니다.', ['문제 보내기', () => complain()]); };
  addEventListener('error', e => broke(e.error || e.message)); addEventListener('unhandledrejection', e => broke(e.reason));
  const store = () => { clearTimeout(saveT); saveT = null; dirty = false; return BR.save(JSON.stringify({ ...E.save(), networks: hub ? hub.nets : null, account: cloud.save(), daily, follow: follow && follow.save() })).catch(() => toast('저장하지 못했습니다. 기기 저장 공간을 확인하세요.')); };
  const later = () => { dirty = true; if (!saveT) saveT = setTimeout(store, 500); };
  const run = (c, quiet) => { try { E.do(c, now()); later(); if (!quiet) draw(); return true; } catch (e) { toast(e.message); return false; } };
  // 지우거나 덮어쓴 뒤 알림에서 바로 되돌립니다. 위쪽 되돌리기 버튼으로도 됩니다.
  const undo = bin => { const u = bin ? E.undo.find(x => x._bin && x._bin.id === bin) : E.undo[E.undo.length - 1]; if (u && run({ t: 'undo', bin }) && u._bin) toast('되돌렸습니다.'); };
  const undoable = (c, m) => { if (!run(c)) return false; const u = E.undo[E.undo.length - 1]; toast(m, u && u._bin && ['되돌리기', () => undo(u._bin.id)]); return true; };
  const picked = () => E.lights.filter(l => sel.has(l.id));

  // ── 색 ──
  function kelvin(k) { const t = k / 100, c = x => Math.max(0, Math.min(255, x)); return [c(t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -.1332)), c(t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -.0755)), c(t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04)]; }
  function color(o) { if (o.mode === 'hsi') return `hsl(${o.hue} 100% ${100 - o.sat * .45}%)`; let [r, g, b] = kelvin(o.cct); const m = (o.gm || 0) / 100; if (m > 0) { r *= 1 - m * .25; b *= 1 - m * .25; } else g *= 1 + m * .25; return `rgb(${r | 0} ${g | 0} ${b | 0})`; }
  const lamp = (l, o) => color(l.cct || o.mode === 'hsi' ? o : { mode: 'cct', cct: 5600, gm: 0 });
  const kGrad = (a, b) => `linear-gradient(90deg,${[0, .25, .5, .75, 1].map(t => color({ mode: 'cct', cct: a + (b - a) * t, gm: 0 })).join()})`;
  const STAT = { none: '등록 안 됨', setup: '설정 덜 됨', lost: '응답 없음', lit: '켜져 있음' };

  // ── 그리기 ──
  function draw() {
    sel = new Set([...sel].filter(id => E.light(id)));
    $('#proj').textContent = E.p.name; $('#undo').disabled = !E.undo.length; document.body.classList.toggle('black', E.blackout); document.body.classList.toggle('night', !!E.settings.night);
    if (active !== 'master') $('#master').value = E.master; $('#master-o').value = $('#master').value + '%'; $('#black').setAttribute('aria-pressed', E.blackout); $('#black').textContent = E.blackout ? 'ON' : 'OFF'; $('#black').setAttribute('aria-label', E.blackout ? 'ON, 모든 조명 다시 켜기' : 'OFF, 모든 조명 끄기'); $('#map').hidden = view !== 'lights' && view !== 'plot'; $('#map').setAttribute('aria-pressed', view === 'plot');
    const fresh = news && news.state === 'ready' && news.next !== skipped, bar = $('#bar'), stuck = E.blackout ? ['전체 OFF 상태라 조명이 켜지지 않습니다'] : !E.master ? ['전체 밝기가 0%라 조명이 켜지지 않습니다', 'full', '100%로'] : null; bar.hidden = !E.solo && !fresh && !stuck && !copied; bar.innerHTML = (stuck ? `<div role="status"><span>${stuck[0]}</span>${stuck[1] ? `<button data-do="${stuck[1]}">${stuck[2]}</button>` : ''}</div>` : '') + (E.solo ? `<div><span>${E.solo.length}대만 켜는 중</span><button data-do="unsolo">모두 보기</button></div>` : '') + (copied ? `<div class="new"><span>'${esc(copied.name)}' 복사함<small>붙여넣을 조명을 고르세요</small></span><button data-do="uncopy">닫기</button><button data-do="paste">붙여넣기</button></div>` : '') + (fresh ? '<div class="new" role="status"><span>새 버전이 나왔습니다<small>새로고침하는 동안 조명과 잠시 끊깁니다</small></span><button data-do="later">나중에</button><button data-do="renew">새로고침</button></div>' : '');
    for (const b of $$('#nav button')) b.dataset.v === (view === 'plot' ? 'lights' : view) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    for (const v of $$('.view')) v.hidden = v.id !== 'v-' + view;
    ({ lights: drawLights, plot: drawPlot, scenes: drawScenes, log: drawLog, tools: drawTools })[view](); paint(); panel(); links();
    shotBar();
    if (view === 'plot') { zoom(Z.k, 0, 0); beams(); } // 아래 조절판이 바뀌면 배치도 높이도 바뀌므로 정해진 뒤 다시 맞춥니다. 안 그러면 조명 표시가 열자마자 밀립니다
  }
  function drawLights() {
    const key = JSON.stringify([E.lights.map(l => [l.id, l.name]), E.p.groups, E.cur, many]); if (key === shape) return; shape = key;
    $('#groups').innerHTML = E.lights.length ? `<button data-g="*">전체</button>` + E.p.groups.map(g => `<button data-g="${esc(g.id)}">${esc(g.name)}</button>`).join('') : ''; $('#gbar [data-do]').hidden = many || !E.lights.length;
    $('#grid').innerHTML = E.lights.map(l => `<div class="tile" data-id="${esc(l.id)}"><button class="pick" aria-pressed="false"><b>${esc(l.name)}</b><span class="v"></span><span class="fxn"></span></button><button class="pw" aria-pressed="false" aria-label="${esc(l.name)} 전원"><u>${ic('power')}</u></button></div>`).join('');
    if (!E.lights.length) $('#grid').innerHTML = '<p class="empty" style="grid-column:1/-1">아직 등록된 조명이 없습니다.<br><button class="go" id="add">조명 추가</button></p>';
  }
  function paint() {
    if (view === 'lights') for (const t of $$('.tile')) {
      const id = t.dataset.id, l = E.light(id), v = E.values[id], o = out[id] && out[id].show; if (!l || !o) continue;
      const st = hub.status(l), bad = STAT[st.s], on = v.on; t.classList.toggle('off', !on); t.classList.toggle('bad', !!bad); t.classList.toggle('lit', st.s === 'lit'); t.classList.toggle('cut', on && !o.on);
      t.style.cssText = `--c:${lamp(l, o)};--w:${o.on ? (.08 + Math.sqrt(o.int / 100) * .32).toFixed(3) : 0};--l:${o.on ? o.int : 0}%`; // 칸의 빛(--w)과 아래 밝기 막대(--l)
      const low = st.battery != null && st.battery <= 20, h = bad || (low ? `배터리 ${st.battery}%` : on ? '' + Math.round(v.int) : '꺼짐');
      const b = t.children[0], n = b.children[1]; if (n.textContent !== h) n.textContent = h; n.classList.toggle('pc', on && !bad && !low); const fx = on && v.fx ? FX[v.fx] : ''; if (b.children[2].textContent !== fx) b.children[2].textContent = fx; b.setAttribute('aria-pressed', sel.has(id)); t.children[1].setAttribute('aria-pressed', on); t.children[1].setAttribute('aria-label', many ? l.name + (sel.has(id) ? ' 선택 해제' : ' 선택') : l.name + ' 전원');
    }
    if (!$('#lit').hidden) litList(true); if (view === 'plot') beams(); passing();
    for (const b of $$('#groups [data-g]')) { const g = ids(b.dataset.g); b.setAttribute('aria-pressed', g.length > 0 && g.length === sel.size && g.every(i => sel.has(i))); }
  }
  // 씬 전환이 진행되는 동안 씬 줄과 다음 씬 버튼에 진행 막대와 남은 시간을 보여 줍니다.
  let pass = false;
  function passing() {
    const f = E.fading(now()); if (!f && !pass) return; pass = !!f; const s = E.p.scenes[E.p.at], row = $('.cue.at'), nx = $('#nx');
    for (const e of [row, nx]) if (e) { e.classList.toggle('go-on', pass); e.style.setProperty('--p', pass ? f.k : 0); }
    const say = (e, a, b) => { const t = pass ? a : b; if (e && e.textContent !== t) e.textContent = t; }; if (!s) return;
    say(row && row.querySelector('.fd'), pass && `전환 중 · ${f.left}초 남음`, s.fade ? s.fade + '초 전환' : '즉시'); say(nx.querySelector('i'), pass && `${f.left}초`, '');
  }
  // 슬라이더의 채워진 길이. 손잡이 폭을 빼고 계산합니다.
  function fills() { for (const e of $$('.fill')) { const k = (e.value - e.min) / (e.max - e.min); e.classList.toggle('max', k >= 1); e.style.setProperty('--f', k <= 0 ? '0%' : k >= 1 ? '100%' : `calc(15px + (100% - 30px) * ${k})`); } }
  function links() {
    const b = $('#link'); let bad = false, m = '';
    if (!BR.real) m = '미리보기';
    if (hub.power === 'off' || hub.power === 'denied') { bad = true; m = hub.power === 'off' ? '블루투스가 꺼져 있음' : '블루투스 권한 필요'; }
    else { const w = Object.entries(hub.links).filter(([, l]) => l.lights.length && l.state !== 'ready' && l.state !== 'pairing').map(([k]) => k === 'sidus' ? 'Aputure' : 'Nanlite'); if (w.length) { m = w.join('·') + ' 연결 중'; const no = manual(); if (no.length) { bad = true; m = no.map(k => k === 'sidus' ? 'Aputure' : 'Nanlite').join('·') + ' 연결하려면 누르기'; } }  const lost = E.lights.filter(l => hub.status(l).s === 'lost').length; if (!w.length && lost) { bad = true; m = `${lost}대 응답 없음`; } else if (!w.length) { const lit = E.lights.filter(l => hub.status(l).s === 'lit').length; if (lit) { bad = true; m = `${lit}대가 아직 켜져 있음`; } } }
    b.textContent = m; b.classList.toggle('bad', bad);
  }
  // ── 연결 끊김 알림 ──
  const MAKER = { sidus: 'Aputure·amaran', nanlite: 'Nanlite' }, REMOTE = { sidus: 'Sidus Link', nanlite: 'NANLINK' };
  let care = new Care(), warm = new Warm(), careAt = 0, warned = null;
  const whom = ids => { const n = ids.map(i => E.light(i)).filter(Boolean).map(l => l.name); return n.slice(0, 3).join(', ') + (n.length > 3 ? ` 외 ${n.length - 3}대` : ''); };
  // 끊긴 모습마다 지금 상황, 해볼 순서, 바로 할 수 있는 버튼
  function careCase(f) {
    const web = BR.mode === 'web', app = web ? 'Bluefy' : '조명 리모컨', b = f.brands || Object.keys(MAKER).filter(k => E.lights.some(l => l.brand === k && l.node)), rival = (b.length ? b : Object.keys(REMOTE)).map(k => REMOTE[k]).join(', ');
    return {
      bt: f.denied ? ['블루투스 권한이 없습니다', `${app}가 블루투스를 쓸 수 없어 조명을 조작할 수 없습니다.`, ['기기의 설정 앱을 엽니다.', `개인정보 보호 및 보안 → Bluetooth에서 <b>${app}</b>를 켭니다. 목록에 없으면 Swift Playgrounds를 확인하세요.`, '이 앱으로 돌아옵니다. 그래도 안 되면 앱을 완전히 닫았다가 엽니다.']] : ['블루투스가 꺼져 있습니다', '블루투스가 꺼져 조명을 조작할 수 없습니다.', ['제어 센터나 설정 앱에서 블루투스를 켭니다. 비행기 모드를 켰다면 블루투스도 꺼졌을 수 있습니다.', '켜면 자동으로 다시 연결합니다. 10초쯤 기다리세요.', '이미 켜져 있으면 블루투스를 껐다가 다시 켭니다.']],
      link: ['연결이 끊긴 뒤 다시 붙지 않습니다', `${b.map(k => MAKER[k]).join(', ')} 조명과 연결이 끊겨 다시 찾고 있습니다.`, ['조명 전원이 켜져 있는지 봅니다. 차단기나 배터리도 확인하세요.', '조명 가까이(5미터 안)로 갑니다. 벽, 금속, 사람이 가리면 신호가 약해집니다.', `다른 기기까지 포함해 ${rival} 앱을 완전히 닫습니다. 그 앱이 조명을 붙잡고 있을 수 있습니다.`, ...(web ? ['아래 버튼으로 조명을 다시 고릅니다.'] : []), '조명을 껐다가 10초 뒤에 켭니다.', '그래도 안 되면 기기의 블루투스를 껐다 켭니다.'], web ? b.map(k => [MAKER[k] + ' 조명 고르기', () => { D.close(); reach(k); }]) : [['지금 다시 찾기', () => { for (const l of Object.values(hub.links)) { l.fails = 0; l.retryAt = 0; } D.close(); toast('조명을 다시 찾고 있습니다.'); }]]],
      often: ['자꾸 끊겼다가 다시 붙습니다', '최근 3분 동안 연결이 여러 번 끊겼습니다. 신호가 약하거나 방해를 받는 상황입니다.', ['조명과 기기 사이의 거리를 줄이고, 가리는 것을 치웁니다.', '등록한 조명 하나를 기기 가까이에 켜 둡니다. 그 조명이 신호를 이어 줍니다.', `${rival} 앱을 쓰는 다른 기기가 있으면 닫습니다.`, '이 앱을 화면에 띄워 둡니다. 다른 앱으로 넘어가거나 화면이 꺼지면 끊길 수 있습니다.', '통신 속도를 "안정 우선"으로 바꾸면 보내는 양이 줄어 덜 끊길 수 있습니다.'], E.settings.speed === 'safe' ? [] : [['안정 우선으로 바꾸기', () => { run({ t: 'settings', v: { speed: 'safe' } }); D.close(); toast('통신 속도를 안정 우선으로 바꿨습니다.'); }]]],
      lost: ['일부 조명만 응답하지 않습니다', f.ids ? `${whom(f.ids)}에서 응답이 없습니다. 다른 조명은 연결되어 있습니다.` : '연결은 되어 있지만 답하지 않는 조명이 있습니다.', ['그 조명의 전원과 배터리를 확인합니다. 일부러 껐다면 그대로 두면 됩니다.', '멀리 있으면 중간에 등록한 조명을 하나 켜 둡니다. 조명끼리 신호를 이어 줍니다.', '조명을 껐다가 10초 뒤에 켭니다.', '빛은 바뀌는데 응답만 없으면 그대로 써도 됩니다. 화면의 값이 실제와 다를 수 있습니다.', '계속 안 되면 조명을 꾹 눌러 <b>다시 설정</b>을 누릅니다. 조명을 초기화했다면 삭제하지 말고 조명 추가에서 다시 등록한 뒤 전에 쓰던 조명을 고릅니다.'], [['조명 관리 열기', () => manage()]]],
      first: ['처음부터 연결되지 않습니다', '', ['조명 전원을 켜고 2미터 안으로 갑니다.', `${rival} 앱을 완전히 닫습니다.`, ...(web ? ['화면 위의 "연결하려면 누르기"를 누르고 등록한 조명을 고릅니다. Bluefy는 다시 열 때마다 필요할 수 있습니다.'] : ['화면 위에 "연결 중"이 보이면 10초쯤 기다립니다.']), `조명 추가 목록에 없으면 조명의 블루투스를 초기화합니다.<br>Aputure · amaran: ${RESET.sidus}<br>Nanlite: ${RESET.nanlite}`]]
    }[f.type];
  }
  // 문제 보내기. 로그인했으면 버튼 한 번으로 BLOCKING 서버에 쌓이고(관리자 페이지에서 봄), 안 되면 공유 창으로 보냅니다.
  function complain(back) {
    const facts = [['버전', `${VER} · ${BR.mode}`], ['시각', new Date().toString().replace(/ \(.*/, '')], ['기기', navigator.userAgent], ['화면', `${innerWidth}x${innerHeight} · ${navigator.onLine === false ? '인터넷 없음' : '인터넷 있음'}`], ['로그인', cloud.user ? '됨' : '안 됨']], L = [];
    if (E && hub) {
      facts.push(['블루투스', hub.power], ['연결', Object.entries(hub.links).filter(([, l]) => l.lights.length).map(([k, l]) => `${k} ${l.state}${l.fails ? ` 실패 ${l.fails}` : ''}`).join(', ') || '등록한 조명 없음'], ['상태', `전체 ${E.blackout ? 'OFF' : 'ON'} ${E.master}% · 일부만 켜기 ${E.solo ? '켜짐' : '꺼짐'} · 속도 ${E.settings.speed}`]);
      E.lights.forEach((l, i) => { const v = E.values[l.id], s = hub.status(l); L.push(`${i + 1}. ${MODELS[l.model].name} · ${s.s}${s.battery == null ? '' : ` · 배터리 ${s.battery}%`} · ${v.on ? `${v.int}% ${v.fx || (v.mode === 'hsi' ? `색상 ${v.hue} 채도 ${v.sat}` : v.cct + 'K')}` : '꺼짐'}`); });
    }
    const state = { ...(E ? E.save() : {}), networks: hub && hub.nets, account: cloud.save() }, make = () => write({ said: $('#q-said').value, facts, lights: L, log: log.lines(), state });
    const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join(''), direct = !!cloud.user; // 다시 눌러도 같은 번호라 두 번 쌓이지 않습니다
    delete D.dataset.hold; dialog(`<h2 data-shut>문제 보내기</h2><div class="f"><label for="q-said">무엇이 안 됐나요? (적지 않아도 됩니다)</label><textarea id="q-said" rows="3" maxlength="1000" data-first placeholder="예: 창문 키만 밝기가 안 변해요"></textarea></div><p id="q-step" role="status">${direct ? '' : '로그인하지 않아 공유 창으로 보냅니다. 앱을 알려 준 사람에게 보내세요.'}</p><div class="act"><button class="go" data-x="send">보내기</button><button data-x="share" hidden>다른 방법으로 보내기</button></div><details><summary>함께 보내는 내용 보기</summary><textarea id="q-text" readonly rows="10" aria-label="함께 보내는 내용"></textarea></details><p>앱 버전, 기기 종류, 조명 기종과 상태, 최근 오류${direct ? ', 보낸 BLOCKING 계정' : ''}을 보냅니다. <b>조명 키와 비밀번호는 넣지 않고, 조명과 프로젝트 이름은 지웁니다.</b> 위에 직접 적은 말은 그대로 갑니다.</p>`, back);
    const box = $('#q-text'), s = $('#q-step'), go = D.querySelector('[data-x=send]'), alt = D.querySelector('[data-x=share]'), fill = () => { box.value = make().body; }; fill();
    const share = async () => {
      const t = make().text; let how = 'copy'; try { how = await BR.send('조명리모컨-문제.txt', t); } catch {} if (how !== 'copy') return;
      try { await navigator.clipboard.writeText(t); } catch { box.value = t; box.closest('details').open = true; box.select(); document.execCommand('copy'); } if (s.isConnected) s.textContent = '공유 창을 열 수 없어 복사했습니다. 메시지에 붙여넣어 보내세요.';
    };
    alt.onclick = share; go.onclick = async () => {
      if (!direct) return share(); go.disabled = true; s.textContent = '보내는 중입니다…'; const r = make();
      try { await cloud.report(id, { ver: +BUILD, ...r }); if (D.open && s.isConnected) D.close(); toast('문제를 보냈습니다. 고맙습니다.'); }
      catch (e) { if (!s.isConnected) return; s.textContent = /PERMISSION_DENIED/.test(e.code || '') ? '지금은 바로 보낼 수 없습니다. 아래 버튼으로 앱을 알려 준 사람에게 보내세요.' : e.message + ' 연결된 뒤 다시 누르거나 다른 방법으로 보내세요.'; go.disabled = false; alt.hidden = false; }
    };
  }
  function careHelp(f) {
    hush(); const step = L => `<ol class="steps">${L.map(x => `<li>${x}</li>`).join('')}</ol>`, c = f && careCase(f);
    dialog(`<h2 data-shut>연결이 끊기나요?</h2>${c ? `<h3>${esc(c[0])}</h3><p>${esc(c[1])}</p>${step(c[2])}${c[3] && c[3].length ? `<div class="act">${c[3].map(([n], i) => `<button data-x="${i}" ${i ? '' : 'class="go"'}>${esc(n)}</button>`).join('')}</div>` : ''}<h3>다른 경우</h3>` : '<p>지금 모습과 가까운 것을 누르세요.</p>'}${['bt', 'link', 'often', 'lost', 'first'].filter(t => !f || t !== f.type).map(t => { const q = careCase({ type: t }); return `<details><summary>${esc(q[0])}</summary>${step(q[2])}</details>`; }).join('')}<div class="act"><button data-say>그래도 안 되면 문제 보내기</button></div><label class="ck"><input type="checkbox" id="q-alert" ${E.settings.alert === false ? '' : 'checked'}>연결이 끊기면 알리기</label>`);
    for (const b of D.querySelectorAll('[data-x]')) b.onclick = c[3][b.dataset.x][1]; D.querySelector('[data-say]').onclick = () => complain(); $('#q-alert').onchange = e => run({ t: 'settings', v: { alert: e.target.checked } }, true);
  }
  const hush = () => { warned = null; try { $('#care').hidePopover(); } catch {} };
  const cool = () => { try { $('#heat').hidePopover(); } catch {} };
  // 조명이 켜진 채로 화면을 10분 넘게 켜 두면 알립니다. 조작을 막지 않고, 닫으면 30분 동안 다시 뜨지 않습니다.
  function hot(busy) {
    const n = E.lights.filter(l => out[l.id] && out[l.id].on && out[l.id].int > 0).length, due = warm.look({ now: careAt, awake: document.visibilityState === 'visible', lit: n });
    if (!n || E.settings.heat === false) return cool(); if (!due || busy || $('#care').matches(':popover-open')) return;
    warm.tell(careAt); $('#heat p').textContent = `조명 ${n}대를 켠 채로 ${warm.mins}분이 지났습니다. 조명 몸체와 젤이 뜨거울 수 있으니 맨손으로 만지지 말고, 통풍구가 막히지 않았는지 보세요.`; try { $('#heat').showPopover(); } catch {} BR.haptic('medium');
  }
  function heatHelp() {
    const L = a => `<ul class="tips">${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
    dialog(`<h2 data-shut>발열 안내</h2><p>열은 블루투스 연결보다 <b>조명의 밝기</b>에서 주로 납니다. 밝게, 오래 켤수록 뜨거워집니다.</p><h3>조명</h3>${L(['끈 직후에도 뜨거울 수 있습니다. 옮기거나 접기 전에 식히세요.', '통풍구와 팬을 천, 젤, 테이프로 막지 마세요.', '천과 종이, 커튼에서 떨어뜨려 놓으세요. 정해진 거리는 조명 설명서를 따르세요.', '쉬는 동안에는 끄거나 밝기를 낮추세요.', '타는 냄새가 나거나 저절로 어두워지면 본체에서 바로 끄고 전원을 빼세요.'])}<h3>아이폰·아이패드</h3>${L(['화면 밝기를 낮추고 햇볕에 두지 마세요.', '뜨거우면 충전을 멈추고 케이스를 벗기세요.', '화면을 꺼도 조명은 켜져 있습니다. 앱이 만드는 효과와 페이드만 멈춥니다.'])}<p>온도를 재는 것이 아니라 켜 둔 시간으로 알립니다. 안내가 없어도 뜨거울 수 있습니다.</p><label class="ck"><input type="checkbox" id="q-heat" ${E.settings.heat === false ? '' : 'checked'}>10분 넘게 켜 두면 알리기</label>`);
    $('#q-heat').onchange = e => run({ t: 'settings', v: { heat: e.target.checked } }, true);
  }
  // 0.5초마다 살핍니다. 창이 열려 있거나 막대를 끄는 중, 화면을 잠근 동안에는 기다렸다가 알립니다.
  function watch() {
    if (now() - careAt < 500) return; careAt = now(); chase(); const st = E.lights.map(l => [l.id, hub.status(l).s]);
    const s = { now: careAt, awake: document.visibilityState === 'visible' && !hub.pairing, power: hub.power, links: Object.entries(hub.links).filter(([, l]) => l.lights.length).map(([brand, l]) => ({ brand, ready: l.state === 'ready' })), lost: st.filter(x => x[1] === 'lost').map(x => x[0]), heard: st.filter(x => x[1] === 'ok' || x[1] === 'lit').map(x => x[0]) };
    const busy = D.open || active || !$('#shield').hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'range';
    hot(busy); if (!s.links.length) return hush(); const f = care.look(s);
    if (warned && (care.solved(warned, s) || E.settings.alert === false)) { const back = warned.type !== 'often' && E.settings.alert !== false; hush(); if (back) toast('다시 연결됐습니다.'); }
    if (!f || E.settings.alert === false || busy) return;
    cool(); care.tell(f, careAt); warned = f; $('#care p').textContent = careCase(f)[1]; try { $('#care').showPopover(); } catch {} BR.haptic('medium');
  }
  // 웹에서 사용자가 직접 골라 줘야 연결되는 제조사
  const manual = () => hub.bt.manual ? Object.entries(hub.links).filter(([k, l]) => l.lights.length && l.state === 'idle' && (!hub.bt.known(k).length || l.fails > 2)).map(([k]) => k) : [];
  const reach = async (k, all) => { try { await hub.choose(k, all); toast('연결했습니다.'); draw(); } catch (e) { if (e.name !== 'NotFoundError') toast(e.message); else if (!all) toast('조명이 목록에 없었나요?', ['모든 기기 보기', () => reach(k, true)]); } };
  const ids = g => g === '*' ? E.lights.map(l => l.id) : (E.p.groups.find(x => x.id === g) || { ids: [] }).ids;

  // 선택한 조명 관리: 켜고 끄기, 찾기, 그룹, 회로, 다시 설정, 삭제
  function drawMany() {
    const n = sel.size, box = $('#many'); box.innerHTML = `<div class="hd"><strong role="status">${n ? n + '대 선택' : '조명을 고르세요'}</strong><button data-m="all">${n && n === E.lights.length ? '모두 해제' : '모두 선택'}</button><button class="go" data-m="done">완료</button></div><div class="ops">${[['on', '켜기'], ['off', '끄기'], ['find', '깜빡이기'], ['solo', '이것만'], ['group', '그룹'], ['circ', '회로'], ['setup', '다시 설정'], ['del', '삭제']].map(([k, t]) => `<button data-m="${k}" ${k === 'del' ? 'class="danger"' : ''} ${n ? '' : 'disabled'}>${t}</button>`).join('')}</div>`;
  }
  const manyOn = v => { many = v; if (v && view !== 'lights') view = 'lights'; if (!v) sel.clear(); tab = null; draw(); };
  const MANY = {
    done: () => manyOn(false), all: () => { sel = new Set(sel.size === E.lights.length ? [] : E.lights.map(l => l.id)); paint(); panel(); },
    on: () => run({ t: 'set', start: true, map: Object.fromEntries([...sel].map(i => [i, { on: true }])) }), off: () => run({ t: 'set', start: true, map: Object.fromEntries([...sel].map(i => [i, { on: false }])) }),
    find: () => dark(() => { for (const id of sel) run({ t: 'identify', id }, true); }), solo: () => run({ t: 'solo', ids: [...sel] }),
    group: () => menu(`조명 ${sel.size}대`, [['새 그룹 만들기', DO.group], ...E.p.groups.map(g => {
      const add = [...sel].filter(i => !g.ids.includes(i)), cut = g.ids.filter(i => sel.has(i)), left = g.ids.filter(i => !sel.has(i)), gone = left.length ? '' : ' · 그룹도 지워짐';
      const put = () => { run({ t: 'group.edit', id: g.id, ids: [...g.ids, ...add] }); toast(`${add.length}대를 '${g.name}'에 넣었습니다.`); }, pull = () => { if (!left.length) return undoable({ t: 'group.del', id: g.id }, `남은 조명이 없어 '${g.name}' 그룹을 지웠습니다.`); run({ t: 'group.edit', id: g.id, ids: left }); toast(`${cut.length}대를 '${g.name}'에서 뺐습니다.`); };
      return add.length && cut.length ? [esc(g.name), () => menu(g.name, [['넣기', put, add.length + '대'], ['빼기', pull, cut.length + '대' + gone]]), `${cut.length}대 들어 있음`] : [esc(g.name), add.length ? put : pull, add.length ? `${add.length}대 넣기` : `${cut.length}대 빼기${gone}`];
    })]),
    circ: () => menu('꽂은 회로', E.circuits.map(c => [esc(c.name), () => { for (const id of sel) run({ t: 'light.edit', id, circuit: c.id }, true); draw(); toast(`${sel.size}대를 '${c.name}'에 꽂은 것으로 바꿨습니다.`); }, picked().filter(l => l.circuit === c.id).length ? `이 중 ${picked().filter(l => l.circuit === c.id).length}대` : ''])),
    setup: () => { const p = picked().filter(l => l.node); batch(p, '다시 설정', `<p>${p.length}대를 한 대씩 다시 설정합니다. 조명을 초기화하지 않아도 되고, 끝날 때까지 조작이 잠시 멈춥니다. 조명은 켜져 있고 가까이 있어야 합니다.</p>`, '설정 시작', (l, say) => hub.finish(l.id, say)); },
    del: () => { const p = picked(); batch(p, `조명 ${p.length}대 삭제`, `<p>${GONE} <b>되돌릴 수 없고</b>, 다시 쓰려면 새로 등록해야 합니다.</p>`, `${p.length}대 삭제`, free, true); }
  };
  const GONE = '블루투스 등록이 풀리고 그룹, 배치도, 저장한 씬에서도 빠집니다.';
  const free = async l => { if (!await hub.remove(l.id)) throw new Error('조명이 응답하지 않아 목록에 남겨 두었습니다. 조명을 켜고 가까이에서 다시 시도하세요.'); };
  const names = p => p.slice(0, 5).map(l => esc(l.name)).join(', ') + (p.length > 5 ? ` 외 ${p.length - 5}대` : '');
  // 전체 OFF 중에 깜빡이면 조명이 켜지므로 먼저 묻습니다.
  function dark(fn) {
    if (!E.blackout) return fn(); dialog('<h2>전체 OFF 상태입니다</h2><p>깜빡이는 2초 동안 <b>조명이 켜집니다.</b> 촬영 중이면 취소하세요.</p><div class="act"><button data-x="run">깜빡이기</button><button data-close data-first>취소</button></div>');
    D.querySelector('[data-x=run]').onclick = () => { const was = D.firstChild; fn(); if (D.firstChild === was) D.close(); };
  }
  // 여러 조명에 같은 작업을 한 대씩 하고, 안 된 조명만 모아 알려 줍니다.
  function batch(p, title, note, label, work, danger) {
    dialog(`<h2>${esc(title)}</h2>${note}<p>${names(p)}</p><p id="q-step" role="status"></p><div class="act foot"><button data-x="run" class="${danger ? 'danger' : 'go'}">${esc(label)}</button><button data-close ${danger ? 'data-first' : ''}>취소</button></div>`);
    const b = D.querySelector('[data-x=run]'), go = () => each(p, work, danger); b.disabled = !p.length; if (danger) sure(b, go, `한 번 더 누르면 ${label}`); else b.onclick = go;
  }
  async function each(p, work, danger) {
    if (hub.pairing) return toast('다른 조명을 등록하는 중입니다. 끝난 뒤 다시 하세요.');
    for (const k of Object.values(hub.links)) k.gave = 0; for (const x of D.querySelectorAll('button')) x.disabled = true; D.dataset.hold = 1; const s = D.querySelector('#q-step'), bad = new Map(), lost = [];
    for (const [i, l] of p.entries()) { const at = p.length > 1 ? `${i + 1}/${p.length} ${l.name}` : l.name; s.textContent = at + '…'; try { await work(l, m => { s.textContent = `${at}: ${m}…`; }); } catch (e) { lost.push(l); bad.set(e.message, [...(bad.get(e.message) || []), l]); } }
    delete D.dataset.hold; later(); draw(); BR.haptic(lost.length ? 'medium' : 'success'); if (!E.lights.length && many) manyOn(false);
    if (!lost.length) { D.close(); return toast(danger ? (p.length > 1 ? `${p.length}대를 삭제했습니다.` : `'${p[0].name}' 조명을 삭제했습니다.`) : `${p.length}대를 마쳤습니다.`); }
    // 같은 이유끼리 묶어 보여 줍니다.
    dialog(`<h2>${p.length > 1 ? `${p.length}대 중 ${lost.length}대를` : '조명을'} ${danger ? '삭제하지 못했습니다' : '설정하지 못했습니다'}</h2>${[...bad].map(([m, q]) => `<p><b>${q.map(l => esc(l.name)).join(', ')}</b><br>${esc(m)}</p>`).join('')}${danger ? '<p>목록에서만 지우면 조명에는 등록이 남습니다. 다시 쓰려면 <b>본체에서 블루투스를 초기화</b>해야 합니다.</p>' : ''}<p id="q-step" role="status"></p><div class="act foot"><button class="go" data-x="again">다시 시도</button>${danger ? '<button class="danger" data-x="drop">목록에서만 지우기</button>' : ''}<button data-close>닫기</button></div>`);
    D.querySelector('[data-x=again]').onclick = () => each(lost, work, danger);
    if (danger) sure(D.querySelector('[data-x=drop]'), () => each(lost, l => hub.remove(l.id, true), true), '한 번 더 누르면 목록에서 지움');
  }
  // 넓은 화면에서 씬, 기록, 더보기를 볼 때 오른쪽에 지금 켜진 조명을 보여 줍니다. 누르면 그 조명을 바로 조절합니다.
  function litList(show) {
    const b = $('#lit'); b.hidden = !show; if (!show) return;
    const L = E.lights.filter(l => out[l.id] && out[l.id].show.on), h = `<h2>${L.length ? `켜진 조명 ${L.length}대` : '켜진 조명이 없습니다'}</h2>` + L.map(l => { const v = E.values[l.id]; return `<button data-lit="${esc(l.id)}" style="--c:${lamp(l, v)}"><i></i><span>${esc(l.name)}</span><b>${v.fx ? `<small>${esc(FX[v.fx])}</small> ` : ''}${Math.round(v.int)}%</b></button>`; }).join('');
    if (b._h !== h) { b._h = h; b.innerHTML = h; }
  }
  function panel() {
    document.body.classList.toggle('many', many); $('#many').hidden = !many; if (many) { litList(false); drawMany(); $('#panel').hidden = true; $('#idle').hidden = innerWidth < 820; $('#idle').classList.add('dock'); fills(); return; }
    const p = picked(), wide = innerWidth >= 820, here = view === 'lights' || view === 'plot' || wide; $('#panel').hidden = !p.length || !here; $('#idle').hidden = (!!p.length && !wide) || !here || !E.lights.length; $('#idle').classList.toggle('dock', wide && !!p.length); $('#idle p').textContent = view === 'lights' || view === 'plot' ? '조절할 조명을 누르세요. 꾹 누르면 편집하거나 삭제하고, "선택"으로 여러 대를 한꺼번에 관리합니다' : ''; const list = wide && !p.length && !!E.lights.length && view !== 'lights' && view !== 'plot'; litList(list); $('#idle p').hidden = list; const S = E.p.scenes, nx = S[E.p.at + 1], at = S[E.p.at], go = $('#nx'); go.hidden = !S.length || (wide ? view === 'scenes' : view !== 'lights'); go.disabled = !nx; go.setAttribute('aria-label', (at ? `지금 ${at.name}. ` : '') + (nx ? `다음 씬 ${nx.name}` : '마지막 씬')); go.innerHTML = (at ? `<small>지금 ${esc(at.name)} <i></i></small>` : '') + `<span>${nx ? '다음 ' + esc(nx.name) : '마지막 씬'}</span>`; passing(); fills(); if (!p.length) return;
    const w = p.filter(l => l.cct), c = p.filter(l => l.color), f = E.values[p[0].id]; $('#int').style.setProperty('--lc', lamp(p[0], f)); let t = tab || (f.fx ? 'fx' : f.mode); if (t === 'hsi' && !c.length) t = 'cct'; if (t === 'cct' && !w.length) t = 'fx';
    $('#who strong').textContent = p.length === 1 ? p[0].name : `${p[0].name} 외 ${p.length - 1}대`; const lit = p.every(l => E.values[l.id].on); $('#pwr').setAttribute('aria-pressed', lit); $('#pwr').setAttribute('aria-label', lit ? '선택한 조명 끄기' : '선택한 조명 켜기');
    for (const b of $$('#tabs button')) { b.setAttribute('aria-pressed', b.dataset.tab === t); b.classList.toggle('live', b.dataset.tab === (f.fx ? 'fx' : f.mode)); b.setAttribute('aria-description', b.classList.contains('live') ? '지금 조명에 적용 중' : ''); b.disabled = b.dataset.tab === 'cct' ? !w.length : b.dataset.tab === 'hsi' ? !c.length : false; }
    for (const k of ['cct', 'hsi', 'fx']) { $('#p-' + k).hidden = k !== t; $('#p-' + k).classList.toggle('idle', k !== 'fx' && (k !== f.mode || COLOR_FX.includes(f.fx))); }
    const put = (id, v, s) => { const e = $('#' + id); if (active !== id) e.value = v; $(`[data-num=${id}]`).textContent = s(active === id ? +e.value : v); };
    const all = p.map(l => E.values[l.id].int); put('int', ratio && p.length > 1 ? Math.max(...all) : all.reduce((a, x) => a + x, 0) / all.length, v => Math.round(v * 10) / 10 + '%');
    if (w.length) { const lo = Math.min(...w.map(l => l.cct[0])), hi = Math.max(...w.map(l => l.cct[1])), v = E.values[w[0].id], g = w.filter(l => l.gm), e = $('#cct'); e.min = lo; e.max = hi; e.style.setProperty('--t', kGrad(lo, hi)); put('cct', v.cct, x => x + 'K'); $('#gmrow').hidden = !g.length || !gelOn; if (g.length) put('gm', E.values[g[0].id].gm, x => x ? (x > 0 ? 'G ' : 'M ') + Math.abs(x) : 'G/M 0'); }
    if (c.length) { const v = E.values[c[0].id]; put('hue', v.hue, x => x + '°'); $('#sat').style.setProperty('--t', `linear-gradient(90deg,#fff,hsl(${v.hue} 100% 55%))`); put('sat', v.sat, x => x + '%'); }
    if (t === 'cct') $('#k').innerHTML = (gelOn ? GELS.map(([n, m]) => `<button data-gel="${m}">${n}</button>`).join('') : [3200, 4300, 5600, 6500].map(k => `<button data-k="${k}">${k}K</button>`).join('')) + E.palette.filter(x => x.mode === 'cct').map(x => `<button data-pal="${esc(x.id)}">${x.cct}K${x.gm ? (x.gm > 0 ? ' G' : ' M') + Math.abs(x.gm) : ''}</button>`).join('');
    if (t === 'hsi') $('#h').innerHTML = E.palette.filter(x => x.mode === 'hsi').map(x => `<button class="dot" data-pal="${esc(x.id)}" aria-label="저장한 색 ${x.hue}도" style="--c:${color(x)}"></button>`).join('') + [['빨강', 0, 100], ['주황', 24, 95], ['노랑', 50, 90], ['초록', 130, 90], ['파랑', 225, 95], ['분홍', 325, 75]].map(([n, h, s]) => `<button class="dot" data-h="${h},${s}" aria-label="${n}" style="--c:${color({ mode: 'hsi', hue: h, sat: s })}"></button>`).join('');
    if (t === 'fx') { $('#fx').innerHTML = `<button data-fx="" aria-pressed="${!f.fx}">없음</button>` + Object.entries(FX).map(([k, n]) => `<button data-fx="${k}" aria-pressed="${f.fx === k}" ${COLOR_FX.includes(k) && !c.length ? 'disabled' : ''}>${n}</button>`).join(''); put('speed', f.speed, x => x); }
    const phone = p.some(l => E.values[l.id].fx && !(E.settings.builtinFx && MODELS[l.model].fx.includes(E.values[l.id].fx)));
    $('#sprow').hidden = !phone; const n = $('#note'), msg = t === 'fx' ? (!f.fx ? '' : phone ? '이 효과는 앱이 직접 만들어 보냅니다. 앱을 켜 둔 동안만 움직입니다.' : '조명에 내장된 효과라 앱을 닫아도 계속됩니다.') : ''; n.hidden = !msg; n.textContent = msg; fills();
  }

  // ── 배치도 ──
  // 배치도만 확대합니다. k는 배율, x·y는 밀린 거리(px). 조명 표시는 커지지 않고 사이가 벌어집니다. 저장하지 않습니다.
  const Z = { k: 1, x: 0, y: 0 };
  // 배치도가 차지하는 크기(배율 1일 때, px). 벽이 있는 도면은 비율을 지키고, 없으면 화면을 다 씁니다.
  function area() { const s = $('#stage'), W = s.clientWidth, H = s.clientHeight, a = E.p.plot.room && E.p.plot.room.ratio; return a ? { W: Math.min(W, H * a), H: Math.min(H, W / a) } : { W, H }; }
  function zoom(k, cx, cy, dx = 0, dy = 0) {
    const s = $('#stage'), { W, H } = area(), was = Z.k; Z.k = Math.min(4, Math.max(1, k)); if (Z.k < 1.02) Z.k = 1;
    // 화면보다 크면 빈 곳이 보이지 않게 밀고, 작으면 가운데에 둡니다.
    const hold = (v, all, size) => size > all ? Math.min(0, Math.max(all - size, v)) : (all - size) / 2; Z.x = hold(cx + dx - (cx - Z.x) * Z.k / was, s.clientWidth, W * Z.k); Z.y = hold(cy + dy - (cy - Z.y) * Z.k / was, s.clientHeight, H * Z.k);
    s.style.setProperty('--w', W * Z.k + 'px'); s.style.setProperty('--h', H * Z.k + 'px'); s.style.setProperty('--z', Z.k); s.style.setProperty('--x', Z.x + 'px'); s.style.setProperty('--y', Z.y + 'px');
    const [less, now, more] = $$('#zoom button'); less.disabled = now.disabled = Z.k === 1; more.disabled = Z.k === 4; now.textContent = Math.round(Z.k * 100) + '%';
  }
  function drawPlot() {
    const P = E.p.plot, un = E.lights.filter(l => !P.pos[l.id]);
    $('#plotbar').innerHTML = (E.p.plan ? '<button data-do="again">도면 새로 받기</button>' : '') + (un.length ? `<button data-do="place">배치 안 한 조명 ${un.length}대 놓기</button>` : '') + (P.room ? `<button data-do="room" aria-pressed="${!P.room.off}">벽·가구</button>` : '') + Object.entries(PROPS).filter(([k]) => k !== 'lamp').map(([k, n]) => `<button data-prop="${k}">+ ${n}</button>`).join(''); zoom(Z.k, 0, 0);
    const pin = (id, x, y, body, cls, name) => `<button class="pin ${cls}" data-pin="${esc(id)}" style="left:${x * 100}%;top:${y * 100}%" aria-pressed="false" aria-label="${esc(name)}">${body}<span>${esc(name)}</span></button>`;
    $('#pins').innerHTML = [...P.props].sort((a, b) => (a.kind === 'person') - (b.kind === 'person')).map(o => pin(o.id, o.x, o.y, `<u style="transform:rotate(${o.r}deg)">${ic(o.kind)}</u>`, o.kind === 'person' ? 'prop man' : 'prop', o.name)).join('') + E.lights.filter(l => P.pos[l.id]).map(l => pin(l.id, P.pos[l.id].x, P.pos[l.id].y, '<u></u>', '', l.name)).join('');
    if (!pick || !(P.pos[pick] || P.props.some(o => o.id === pick))) pick = null; $('#rot').innerHTML = ic('rot'); beams();
  }
  // 지금 보이는 곳에서 가운데와 가장 가까운 빈자리. 빈자리가 없으면 가장 덜 붐비는 곳입니다.
  function spot() {
    const s = $('#stage'), W = s.clientWidth, H = s.clientHeight, A = area(), w = A.W * Z.k, h = A.H * Z.k, P = E.p.plot, used = [...Object.values(P.pos), ...P.props].map(o => [Z.x + o.x * w, Z.y + o.y * h]); used.push([W - 36, H - 36]);
    let best = null; for (let y = Math.max(40, Z.y); y <= Math.min(H - 50, Z.y + h); y += 12) for (let x = Math.max(40, Z.x); x <= Math.min(W - 40, Z.x + w); x += 12) { const room = Math.min(1, ...used.map(([a, b]) => Math.max(Math.abs(a - x) / 72, Math.abs(b - y) / 60))), far = Math.hypot(x - W / 2, y - H / 2); if (!best || room > best.room || room === best.room && far < best.far) best = { x, y, room, far }; }
    return best ? { x: (best.x - Z.x) / w, y: (best.y - Z.y) / h } : {};
  }
  // 이름은 아래에 적고, 화면 끝에서 잘리면 위에 적습니다. 소품 이름은 겹치면 위, 오른쪽, 왼쪽을 차례로 보고, 그래도 겹칠 때만 감춥니다. 조명 이름은 늘 보입니다.
  function thin() {
    const A = area(), W = A.W * Z.k, H = A.H * Z.k, P = E.p.plot, put = [], late = [], wide = $('#stage').clientWidth - Z.x, end = Math.max(H, $('#stage').clientHeight - Z.y), hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const set = (p, side, no) => { for (const k of ['up', 'rt', 'lt']) p.classList.toggle(k, side === k); p.lastChild.classList.toggle('mute', !!no); };
    for (const p of $$('#pins .pin')) {
      const id = p.dataset.pin, l = P.pos[id], o = l || P.props.find(x => x.id === id), t = p.lastChild; if (!o) continue;
      const x = o.x * W, y = o.y * H, w = (t._w = t._w || t.offsetWidth) / 2, low = y + 34 > end, at = { dn: [x - w, y + 17, x + w, y + 32], up: [x - w, y - 30, x + w, y - 15], rt: [x + 16, y - 8, x + 18 + 2 * w, y + 8], lt: [x - 18 - 2 * w, y - 8, x - 16, y + 8] };
      put.push([x - 12, y - 12, x + 12, y + 12, id]);
      if (l || pick === id) { const side = low ? 'up' : 'dn'; put.push([...at[side], id]); set(p, side); } else late.push({ p, id, at, sides: low ? ['up', 'rt', 'lt'] : ['dn', 'up', 'rt', 'lt'], first: o.kind === 'person' ? 0 : o.kind === 'camera' ? 1 : 2 });
    }
    for (const { p, id, at, sides } of late.sort((a, b) => a.first - b.first)) { const side = sides.find(k => at[k][0] > -Z.x && at[k][2] < wide && !put.some(q => q[4] !== id && hit(at[k], q))); set(p, side || sides[0], !side); if (side) put.push([...at[side], id]); }
  }
  // 불러온 배치가 화면에 차게 맞춥니다.
  function fitPlot() {
    zoom(1, 0, 0); if (E.p.plot.room) return beams(); const s = $('#stage'), W = s.clientWidth, H = s.clientHeight, a = [...Object.values(E.p.plot.pos), ...E.p.plot.props]; if (!W || !a.length) return;
    const X = a.map(o => o.x * W), Y = a.map(o => o.y * H), x0 = Math.min(...X) - 36, x1 = Math.max(...X) + 36, y0 = Math.min(...Y) - 30, y1 = Math.max(...Y) + 44, k = Math.min(3, W / (x1 - x0), H / (y1 - y0)), x = (x0 + x1) / 2, y = (y0 + y1) / 2; if (k > 1.1) zoom(k, x, y, W / 2 - x, H / 2 - y); beams();
  }
  function handle() { const P = E.p.plot, o = P.pos[pick] || P.props.find(x => x.id === pick), b = $('#rot'), A = area(); b.hidden = !o; if (!o) return; const a = o.r * Math.PI / 180; b.style.left = Z.x + o.x * A.W * Z.k + Math.cos(a) * 64 + 'px'; b.style.top = Z.y + o.y * A.H * Z.k + Math.sin(a) * 64 + 'px'; }
  // 벽과 가구. 밀거나 확대하거나 도면이 바뀔 때만 다시 그립니다.
  let drawn = '';
  function floor(r) {
    const s = $('#stage'), c = $('#room'), P = E.p.plot, R = P.room && !P.room.off ? P.room : null, A = area(), W = Math.round(s.clientWidth * r), H = Math.round(s.clientHeight * r), at = [Z.x, Z.y, A.W * Z.k, A.H * Z.k], key = R ? JSON.stringify([E.cur, W, H, at, P.pos, P.props.map(o => [o.x, o.y])]) : 'x' + W + H;
    if (key === drawn && c._r === R) return; drawn = key; c._r = R; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, s.clientWidth, s.clientHeight);
    if (R) LRRoom.draw(g, R, { x: at[0], y: at[1], w: at[2], h: at[3] }, [...Object.values(P.pos), ...P.props].map(o => { const x = at[0] + o.x * at[2], y = at[1] + o.y * at[3]; return [x - 24, y - 14, x + 24, y + 32]; }));
  }
  function beams() {
    const s = $('#stage'), c = $('#beams'), W = s.clientWidth, H = s.clientHeight, r = Math.min(2, devicePixelRatio || 1), A = area(); if (!W) return; floor(r);
    if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
    const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (const l of E.lights) {
      const q = E.p.plot.pos[l.id], o = out[l.id] && out[l.id].show; if (!q || !o || !o.on) continue; const x = Z.x + q.x * A.W * Z.k, y = Z.y + q.y * A.H * Z.k, R = Z.k * Math.min(A.W, A.H) * (.35 + .5 * Math.sqrt(o.int / 100)), a = q.r * Math.PI / 180, w = /pt|f21|b7/.test(l.model) ? 1.2 : .42, f = g.createRadialGradient(x, y, 0, x, y, R);
      g.globalAlpha = (.12 + .5 * o.int / 100) * (sel.has(l.id) ? 1 : .6); f.addColorStop(0, lamp(l, o)); f.addColorStop(1, 'transparent'); g.fillStyle = f; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, a - w, a + w); g.fill();
    }
    g.globalAlpha = 1; for (const p of $$('#pins .pin')) { const id = p.dataset.pin, l = E.light(id); p.setAttribute('aria-pressed', sel.has(id) || pick === id); if (l && out[id]) { const o = out[id].show; p.firstChild.style.setProperty('--c', o.on ? lamp(l, o) : '#292b2f'); } } thin(); handle();
  }
  function plotEvents() {
    const st = $('#stage'); let d = null, pan = null; const on = new Map(), at = e => { const b = $('#pins').getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, b]; };
    // 손가락들의 가운데와 벌어진 거리
    const hold = () => { const b = st.getBoundingClientRect(), p = [...on.values()], x = p.reduce((s, q) => s + q[0], 0) / p.length - b.left, y = p.reduce((s, q) => s + q[1], 0) / p.length - b.top; return { x, y, r: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1 : 0 }; };
    st.addEventListener('pointerdown', e => {
      if (e.target.closest('#zoom') || on.size > 1) return; const p = e.target.closest('.pin'), r = e.target.closest('#rot'), [x, y] = at(e); e.preventDefault(); st.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]);
      if (on.size > 1) { d = null; pan = { ...hold(), moved: true }; return; } if (!p && !r) { pan = { ...hold(), moved: false }; return; }
      const id = r ? pick : p.dataset.pin, o = E.p.plot.pos[id] || E.p.plot.props.find(k => k.id === id); d = { id, r: !!r, o: { ...o }, x, y, moved: false, light: !!E.p.plot.pos[id], el: p };
    });
    st.addEventListener('pointermove', e => {
      if (on.has(e.pointerId)) on.set(e.pointerId, [e.clientX, e.clientY]);
      if (pan) { if (!on.has(e.pointerId)) return; const h = hold(); if (!pan.moved && Math.hypot(h.x - pan.x, h.y - pan.y) < 6) return; zoom(h.r && pan.r ? Z.k * h.r / pan.r : Z.k, pan.x, pan.y, h.x - pan.x, h.y - pan.y); pan = { ...h, moved: true }; beams(); return; }
      if (!d) return; const [x, y, b] = at(e); if (!d.moved && Math.hypot((x - d.x) * b.width, (y - d.y) * b.height) < 6) return; d.moved = true; const n = { ...d.o };
      if (d.r) n.r = Math.round(Math.atan2((y - d.o.y) * b.height, (x - d.o.x) * b.width) * 180 / Math.PI / 5) * 5; else { n.x = Math.min(.97, Math.max(.03, d.o.x + x - d.x)); n.y = Math.min(.95, Math.max(.05, d.o.y + y - d.y)); pick = d.id; }
      run({ t: d.light ? 'plot.light' : 'plot.prop', id: d.id, x: n.x, y: n.y, r: n.r }, true); if (d.el) { d.el.style.left = n.x * 100 + '%'; d.el.style.top = n.y * 100 + '%'; } else if (!d.light) { const u = $(`[data-pin="${CSS.escape(d.id)}"] u`); u.style.transform = `rotate(${n.r}deg)`; } beams();
    });
    const up = () => { if (!d) return; const k = d; d = null; if (k.moved || k.r) return; if (k.light) { sel.has(k.id) ? sel.delete(k.id) : sel.add(k.id); pick = sel.has(k.id) ? k.id : null; tab = null; draw(); } else { if (pick === k.id) editProp(k.id); pick = k.id; beams(); } };
    // 손가락 하나를 떼면 남은 하나로 이어서 밀 수 있습니다. 빈 곳을 누르기만 했으면 선택을 풉니다.
    const lift = (e, ok) => { if (!on.delete(e.pointerId)) return; if (!pan) { if (ok) up(); else d = null; return; } if (on.size) { pan = { ...hold(), moved: true }; return; } const tap = ok && !pan.moved; pan = null; if (tap) { pick = null; sel.clear(); tab = null; draw(); } };
    st.addEventListener('pointerup', e => lift(e, true)); st.addEventListener('pointercancel', e => lift(e, false));
    st.addEventListener('wheel', e => { e.preventDefault(); const b = st.getBoundingClientRect(); zoom(Z.k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), e.clientX - b.left, e.clientY - b.top); beams(); }, { passive: false });
    $('#zoom').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; zoom({ '-1': Z.k / 1.5, 0: 1, 1: Z.k * 1.5 }[b.dataset.z], st.clientWidth / 2, st.clientHeight / 2); beams(); };
    new ResizeObserver(() => { if (view === 'plot') { zoom(Z.k, 0, 0); beams(); } }).observe(st); new ResizeObserver(seat).observe($('main'));
    // 화면 전체는 확대되지 않게 합니다. 사파리 계열은 뷰포트 설정을 무시하기도 해서 손짓도 막습니다.
    for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
    document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  }

  // ── 씬 ──
  // 지금 씬을 부른 뒤 조명을 바꿨는지
  const moved = () => { const s = E.p.scenes[E.p.at]; return !!s && E.lights.some(l => !s.values[l.id] || E.describe(l, s.values[l.id]) !== E.describe(l)); };
  function drawScenes() {
    const S = E.p.scenes, nx = S[E.p.at + 1];
    $('#v-scenes').innerHTML = 
      (S.map((s, i) => `<div class="cue ${i === E.p.at ? 'at' : ''}"><button class="play" data-scene="${esc(s.id)}"><em class="n">${i + 1}</em><span><b>${esc(s.name)}</b><small class="fd">${s.fade ? s.fade + '초 전환' : '즉시'}</small>${s.note ? `<small class="memo">${esc(s.note)}</small>` : ''}</span><span class="mix">${E.lights.filter(l => s.values[l.id] && s.values[l.id].on).map(l => { const v = s.values[l.id]; return `<i style="--l:${v.int}%;--c:${lamp(l, v)}"></i>`; }).join('')}</span></button><button class="dots" data-sedit="${esc(s.id)}" aria-label="${esc(s.name)} 편집">${ic('dots')}</button></div>`).join('') || '<p class="empty">조명을 맞춘 뒤 저장하면 씬이 됩니다.<br>촬영 순서대로 쌓아 두고 다음 버튼으로 넘기세요.</p>') +
      (moved() ? `<button class="save" data-do="rescene">바꾼 조명을 '${esc(S[E.p.at].name)}'에 저장</button>` : '') + `<button class="save" data-do="scene">+ 지금 조명을 ${moved() ? '새 ' : ''}씬으로 저장</button>` + (S.length ? `<div class="gobar"><button data-cue="-1" ${E.p.at > 0 ? '' : 'disabled'} aria-label="이전 씬">${ic('prev')}</button><button class="go" data-cue="1" ${nx ? '' : 'disabled'}>${nx ? `다음 <small>${esc(nx.name)}</small>` : '마지막 씬'}</button></div>` : ''); passing();
  }

  // ── 테이크 기록 ──
  function drawLog() {
    if ($('#v-log').contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const s = E.p.slate, K = E.p.takes, hm = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    $('#v-log').innerHTML = `<div class="slate"><label>씬<input id="s-scene" value="${esc(s.scene)}" maxlength="12"></label><label>컷<input id="s-cut" value="${esc(s.cut)}" maxlength="12"></label><label>테이크<input id="s-take" inputmode="numeric" value="${s.take}"></label></div>
      <div class="rec"><button class="go" data-do="rec">조명 기록</button><button class="okb" data-do="okt" aria-pressed="${okTake}">OK</button></div>` +
      (K.length ? `<div class="takes">` + K.map(k => `<button class="take" data-tedit="${esc(k.id)}"><span>S${esc(k.scene)} · C${esc(k.cut)} · T${k.take}<small>${esc(k.note) || hm(k.time)}</small></span>${k.ok ? '<em>OK</em>' : ''}</button>`).join('') + '</div>' : '<p class="empty">테이크의 조명을 기록해 두면<br>언제든 그대로 되돌릴 수 있습니다.</p>');
    for (const x of ['scene', 'cut', 'take']) $('#s-' + x).onchange = e => { const was = E.p.slate, c = { t: 'slate', [x]: e.target.value }; if (x !== 'take' && e.target.value.trim() !== was[x]) c.take = 1; run(c, true); $('#s-take').value = E.p.slate.take; };
  }

  // ── 도구 ──
  const kw = n => n >= 1000 ? (n / 1000).toFixed(2).replace(/0$/, '') + 'kW' : n + 'W';
  // ── 버전과 업데이트 ──
  // 화면에는 10으로 나눈 숫자를 보입니다(29 → 2.9). 업데이트 비교와 문제 보고에는 원래 번호(BUILD)를 씁니다.
  const BUILD = document.querySelector('meta[name=build]').content, ver = n => (n / 10).toFixed(1), VER = ver(BUILD); let news = null, skipped = 0, lookedAt = 0;
  const heard = u => { news = u; if (E) draw(); };
  // 켜 둔 채로도 새 버전을 알 수 있게 가끔 확인합니다. 인터넷이 없으면 조용히 넘어갑니다.
  const lookout = () => { if (!BR.update || document.visibilityState !== 'visible' || now() - lookedAt < 600000) return; lookedAt = now(); BR.update.check().then(heard, () => {}); };
  const renew = async () => { if (hub.pairing) return toast('조명 등록이 끝난 뒤 새로고침하세요.'); await store(); BR.update.apply().catch(e => toast(e.message)); };
  function version() {
    const show = (u, wait) => { news = u || news; const s = news && news.state, m = wait ? '새 버전을 확인하고 있습니다…' : !BR.update ? '이 화면은 인터넷에 연결된 상태로 다시 열면 최신 버전이 됩니다.' : s === 'ready' && BR.mode === 'web' ? `새 버전이 나왔습니다(버전 ${ver(news.next)}). 새로고침하면 바로 적용됩니다. 조명과 잠시 끊기고, 브라우저에 따라 조명을 다시 골라야 할 수 있습니다.` : s === 'ready' ? `새 버전을 받아 두었습니다(버전 ${ver(news.next)}). 다음에 앱을 켤 때 저절로 적용됩니다. 지금 새로고침하면 조명과 잠시 끊겼다가 다시 연결됩니다.` : s === 'app' ? '새 버전을 쓰려면 앱 파일을 새로 받아 Swift Playgrounds에서 열어야 합니다. 그 전까지는 지금 버전을 그대로 쓸 수 있습니다.' : s === 'offline' ? '새 버전을 확인하지 못했습니다. 인터넷 연결을 확인하세요. 지금 버전은 그대로 쓸 수 있습니다.' : '최신 버전입니다.';
      dialog(`<h2 data-shut>버전 ${VER}</h2><p id="q-news">${m}</p>${!wait && BR.update ? `<div class="act">${s === 'ready' ? '<button class="go" id="q-apply">새로고침</button>' : '<button id="q-check">다시 확인</button>'}</div>` : ''}`);
      const a = $('#q-apply'), c = $('#q-check'); if (a) a.onclick = renew; if (c) c.onclick = look; };
    const look = () => { show(null, true); const open = $('#q-news'); BR.update.check().catch(() => ({ state: 'offline' })).then(u => { if (D.open && open.isConnected) show(u); }); };
    BR.update && !(news && news.state === 'ready') ? look() : show();
  }
  function drawTools() {
    const over = E.power().filter(c => c.level === 'over').length, warn = E.power().filter(c => c.level === 'warn').length, row = (k, n, v) => `<button data-do="${k}"><span>${n}</span><small>${v || ''}</small></button>`;
    $('#v-tools').innerHTML = `<h3>조명</h3><div class="list">${row('discover', '조명 추가')}${row('manage', '조명 관리', E.lights.length + '대')}${row('power', '전력', over ? '<b class="danger">용량 초과</b>' : warn ? '<b class="warn">주의</b>' : '여유')}</div>
      <h3>촬영</h3><div class="list">${row('projects', '프로젝트', esc(E.p.name))}${row('ab', 'A/B 비교')}${E.p.takes.length ? row('report', '기록 내보내기') : ''}${row('daily', '일촬표')}${row('plan', 'BLOCKING 도면 불러오기', cloud.user ? '로그인됨' : '')}${row('backup', '백업과 기기 옮기기', backed())}</div>
      <h3>앱</h3><div class="list">${row('lock', '화면 잠금')}${row('night', '암부 화면', E.settings.night ? '켜짐' : '꺼짐')}${row('prefs', '고급 설정')}${innerWidth >= 820 ? row('shortcuts', '키보드 단축키') : ''}${row('aid', '도움말과 문제 보내기')}${row('version', '버전', news && news.state === 'ready' ? '<b>새 버전 있음</b>' : VER)}</div>`;
  }
  function power() {
    dialog(`<h2 data-shut>전력</h2>` + E.power().map(c => `<div class="circ ${c.level}"><h3><span>${esc(c.name)}</span><button data-c="${esc(c.id)}">편집</button></h3><div class="m"><i style="width:${Math.min(100, c.max / c.cap * 100)}%"></i><em></em></div><p>${c.level === 'over' ? `차단기 용량을 ${kw(c.max - c.cap)} 넘습니다. 조명을 다른 회로로 옮기세요.` : c.level === 'warn' ? '80%를 넘었습니다. 오래 켜 두면 차단기가 내려갈 수 있습니다.' : `80%까지 ${kw(c.safe - c.max)} 여유`}</p><small>최대 ${kw(c.max)} / ${kw(c.cap)} · 조명 ${c.lights.length}대</small></div>`).join('') + `<p>모든 조명을 최대로 켰을 때 기준입니다. 조명의 회로는 조명 관리에서 바꿉니다.</p><div class="act"><button data-x="new">회로 추가</button></div>`);
    for (const b of D.querySelectorAll('[data-c]')) b.onclick = () => editCircuit(b.dataset.c); D.querySelector('[data-x=new]').onclick = () => editCircuit();
  }
  // 고르면 실행하고 닫히는 목록. 항목이 새 창을 열면 그 창으로 바뀝니다.
  function menu(title, items) {
    items = items.filter(Boolean); dialog(`<h2 data-shut>${esc(title)}</h2><div class="list">${items.map(([n, , v], i) => `<button data-i="${i}"><span>${n}</span><small>${v || ''}</small></button>`).join('')}</div>`);
    for (const b of D.querySelectorAll('.list [data-i]')) b.onclick = () => { const was = D.firstChild; items[b.dataset.i][1](); if (D.firstChild === was) D.close(); };
  }
  function etc() {
    const p = picked(), w = p.some(l => l.cct), c = p.some(l => l.color), one = p.length === 1;
    menu(one ? p[0].name : `조명 ${p.length}대`, [[one ? '이 조명만 켜기' : '이 조명들만 켜기', () => run({ t: 'solo', ids: [...sel] })], !one && ['밝기 비율 유지', () => { ratio = !ratio; }, ratio ? '켜짐' : '꺼짐'], w && ['젤과 그린/마젠타', () => { gelOn = !gelOn; if (gelOn) { tab = 'cct'; $('#panel').classList.remove('mini'); } }, gelOn ? '켜짐' : '꺼짐'], c && ['사진에서 색 고르기', photo], ['지금 색 저장', DO.keep], ['그룹으로 묶기', DO.group], one && ['밝기와 색 복사', () => copy(p[0].id)], one && ['조명 편집', () => editLight(p[0].id)]]);
  }
  // 한 조명의 밝기, 색, 효과를 다른 조명에 그대로 옮깁니다.
  function copy(id) { const l = E.light(id); copied = { name: l.name, l, v: { ...E.values[id] } }; sel.clear(); if (view !== 'plot') view = 'lights'; draw(); }
  function paste() {
    if (!sel.size) return toast('붙여넣을 조명을 먼저 고르세요.'); const { l: from, v } = copied, plainly = { on: v.on, int: v.int, fx: v.fx, speed: v.speed };
    if (run({ t: 'set', start: true, map: Object.fromEntries(picked().map(l => [l.id, (v.mode === 'hsi' ? l.color : l.cct && from.cct) ? { ...v } : plainly])) })) toast(`${sel.size}대에 붙여넣었습니다.`);
  }
  // 조명 칸을 꾹 누르면 나오는 메뉴. 고른 조명과 관계없이 누른 조명 한 대에만 적용합니다.
  function lightMenu(id) {
    const l = E.light(id); if (!l) return; const st = STAT[hub.status(l).s];
    menu(l.name, [['조명 편집', () => editLight(id)], ['여러 대 선택', () => { sel = new Set([id]); manyOn(true); }], ['깜빡이기', () => dark(() => run({ t: 'identify', id }))], ['이 조명만 켜기', () => run({ t: 'solo', ids: [id] })], l.node && [l.node.ready ? '다시 설정' : '설정 마저 하기', () => editLight(id, true), st || ''], ['밝기와 색 복사', () => copy(id)]]);
    D.insertAdjacentHTML('beforeend', `<p class="gone">삭제하면 ${GONE}</p><div class="act"><button data-x="del" class="danger">조명 삭제</button></div>`); drop(D.querySelector('[data-x=del]'), l);
  }
  const drop = (b, l) => sure(b, () => { if (!D.querySelector('#q-step')) b.closest('.act').insertAdjacentHTML('beforebegin', '<p id="q-step" role="status"></p>'); each([l], free, true); });
  const ab = () => menu('A/B 비교', [...['A', 'B'].map(k => [`지금 조명을 ${k}에 담기`, () => { run({ t: 'ab.save', k }); toast(`${k}에 담았습니다.`); ab(); }, E.ab[k] ? '담김' : '']), ...['A', 'B'].filter(k => E.ab[k]).map(k => [`${k} 보기`, () => { run({ t: 'ab.go', k }); ab(); }])]);
  const prefs = () => menu('고급 설정', [['조명 내장 효과 사용', () => { DO.fxmode(); prefs(); }, E.settings.builtinFx ? '켜짐' : '꺼짐 · 앱이 직접 만듦'], ['블루투스 통신 속도', () => { DO.speed(); prefs(); }, { safe: '안정 우선', normal: '보통', fast: '빠르게' }[E.settings.speed]]]);

  // ── 대화상자 ──
  const D = $('#dlg'); let closing = null;
  function dialog(html, onClose) {
    closing = null; D.innerHTML = html; closing = onClose || null;
    // 긴 창에서도 닫을 수 있게 제목 줄을 위에 고정합니다. 처음 초점은 닫기가 아니라 원래 첫 항목에 둡니다.
    const h = D.querySelector('h2'), first = D.querySelector('[data-first]') || D.querySelector('input,select,textarea,button'); if (h) { const shut = D.querySelector('[data-close],h2[data-shut]'), bar = document.createElement('div'); bar.className = 'dh'; h.replaceWith(bar); bar.append(h); if (shut) bar.insertAdjacentHTML('beforeend', `<button type="button" data-close aria-label="닫기">${ic('x')}</button>`); if (first) first.autofocus = true; }
    hush(); cool(); if (!D.open) D.showModal(); D.scrollTop = 0; for (const n of D.querySelectorAll('[data-close]')) n.onclick = () => D.close();
  }
  D.addEventListener('close', () => { if (barred() && E) return gate(); const f = closing; closing = null; if (f) f(); if (E) draw(); }); D.addEventListener('click', e => { if (e.target === D && !D.dataset.hold) D.close(); }); D.addEventListener('cancel', e => { if (D.dataset.hold) e.preventDefault(); });
  const sure = (b, fn, ask) => { const t = b.textContent; b.onclick = () => { if (b.dataset.s) return fn(); b.dataset.s = 1; b.textContent = ask || '한 번 더 누르면 삭제'; setTimeout(() => { delete b.dataset.s; b.textContent = t; }, 3000); }; };
  function form(title, body, ok, extra) { dialog(`<h2>${esc(title)}</h2><form>${body}<div class="act"><button class="go">저장</button><button type="button" data-close>취소</button></div></form>${extra || ''}`); D.querySelector('form').onsubmit = e => { e.preventDefault(); if (ok() !== false) D.close(); }; }
  const field = (id, label, v, a) => `<div class="f"><label for="${id}">${label}</label><input id="${id}" value="${esc(v)}" maxlength="40" ${a || ''}></div>`;
  const FADES = [0, 1, 2, 3, 5, 10, 30, 60];
  const fadeSel = v => `<div class="f"><label for="q-fade">전환 시간</label><select id="q-fade">${[...new Set([...FADES, v])].sort((a, b) => a - b).map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${x ? x + '초 페이드' : '즉시'}</option>`).join('')}</select></div>`;

  function editScene(id) {
    const s = E.p.scenes.find(x => x.id === id); const keep = () => run({ t: 'scene.edit', id, name: $('#q-name').value, fade: $('#q-fade').value, note: $('#q-note').value }); form('씬 편집', field('q-name', '이름', s.name) + fadeSel(s.fade) + `<div class="f"><label for="q-note">메모</label><textarea id="q-note" maxlength="200">${esc(s.note)}</textarea></div>`, keep, `<section><h3>순서</h3><p>씬 ${E.p.scenes.length}개 중 ${E.p.scenes.indexOf(s) + 1}번째</p><div class="act pair"><button type="button" data-x="order" ${E.p.scenes.length > 1 ? '' : 'disabled'}>순서 바꾸기</button></div></section><section><h3>지금 조명으로 바꾸기</h3><p>이 씬에 저장한 조명을 지금 켜진 모습으로 바꿉니다.</p><div class="act pair"><button data-x="over">바꾸기</button></div></section><section><h3>삭제</h3><div class="act"><button data-x="del" class="danger">씬 삭제</button></div></section>`);
    sure(D.querySelector('[data-x=over]'), () => { D.close(); undoable({ t: 'scene.save', id }, `'${s.name}' 씬을 지금 조명으로 바꿨습니다.`); }, '한 번 더 누르면 바꾸기'); D.querySelector('[data-x=order]').onclick = () => { keep(); order(true); }; sure(D.querySelector('[data-x=del]'), () => { D.close(); undoable({ t: 'scene.del', id }, `'${s.name}' 씬을 삭제했습니다.`); });
  }
  function editGroup(id) { const g = E.p.groups.find(x => x.id === id); form('그룹 편집', field('q-name', '이름', g.name) + `<p>${g.ids.map(i => esc(E.light(i).name)).join(', ')}</p>`, () => run({ t: 'group.edit', id, name: $('#q-name').value }), `<div class="act">${sel.size ? `<button data-x="set">지금 선택한 ${sel.size}대로 바꾸기</button>` : ''}<button data-x="del" class="danger">그룹 삭제</button></div>`); const b = D.querySelector('[data-x=set]'); if (b) b.onclick = () => { run({ t: 'group.edit', id, name: $('#q-name').value, ids: [...sel] }); D.close(); }; sure(D.querySelector('[data-x=del]'), () => { D.close(); undoable({ t: 'group.del', id }, `'${g.name}' 그룹을 삭제했습니다.`); }); }
  function editProp(id) { const o = E.p.plot.props.find(x => x.id === id); form(PROPS[o.kind], field('q-name', '이름', o.name), () => run({ t: 'plot.prop', id, name: $('#q-name').value }), `<div class="act"><button data-x="del" class="danger">배치도에서 삭제</button></div>`); D.querySelector('[data-x=del]').onclick = () => { D.close(); undoable({ t: 'plot.del', id }, `'${o.name}'을(를) 배치도에서 지웠습니다.`); }; }
  function editTake(id) { const i = E.p.takes.findIndex(x => x.id === id), k = E.p.takes[i], q = E.p.takes[i + 1], ch = q ? E.lights.filter(l => k.values[l.id] && q.values[l.id] && E.describe(l, k.values[l.id]) !== E.describe(l, q.values[l.id])) : [];
    form(`S#${k.scene} C#${k.cut} T${k.take}`, `<button type="button" data-x="back" style="width:100%;min-height:54px">이 조명으로 되돌리기</button>${ch.length ? `<p><b>앞 테이크와 달라진 조명</b><br>${ch.map(l => `${esc(l.name)} ${esc(E.describe(l, q.values[l.id]))} → ${esc(E.describe(l, k.values[l.id]))}`).join('<br>')}</p>` : ''}<div class="f"><label for="q-note">메모</label><textarea id="q-note" maxlength="300">${esc(k.note)}</textarea></div><label class="ck"><input type="checkbox" id="q-ok" ${k.ok ? 'checked' : ''}>OK 테이크</label><p>${E.lights.filter(l => k.values[l.id] && k.values[l.id].on).map(l => `<b>${esc(l.name)}</b> ${esc(E.describe(l, k.values[l.id]))}`).join('<br>') || '켜진 조명 없음'}</p>`, () => run({ t: 'take.edit', id, note: $('#q-note').value, ok: $('#q-ok').checked }), `<div class="act"><button data-x="del" class="danger">기록 삭제</button></div>`); D.querySelector('[data-x=back]').onclick = () => { run({ t: 'take.go', id }); D.close(); toast('기록한 조명으로 되돌렸습니다.'); }; sure(D.querySelector('[data-x=del]'), () => { D.close(); undoable({ t: 'take.del', id }, `S${k.scene} · C${k.cut} · T${k.take} 기록을 삭제했습니다.`); }); }
  function editCircuit(id) { const c = E.circuits.find(x => x.id === id) || { name: '회로 ' + (E.circuits.length + 1), amp: 16 }; form(id ? '회로 편집' : '회로 추가', `<div class="two">${field('q-name', '이름', c.name)}${field('q-amp', '차단기 용량 (A)', c.amp, 'inputmode="numeric"')}</div><p>차단기에 적힌 숫자를 입력하세요. 멀티탭의 허용 용량이 더 작으면 그 값을 쓰세요.</p>`, () => run({ t: 'circuit.save', id, name: $('#q-name').value, amp: $('#q-amp').value }), id ? '<div class="act"><button data-x="del" class="danger">회로 삭제</button></div>' : ''); if (id) sure(D.querySelector('[data-x=del]'), () => { if (run({ t: 'circuit.del', id })) D.close(); }); }

  function manage() {
    const bad = l => +!!STAT[hub.status(l).s], L = [...E.lights].sort((a, b) => bad(b) - bad(a)); // 문제가 있는 조명을 먼저
    dialog(`<h2 data-shut>조명 관리</h2><div class="act top"><button class="go" data-x="add">조명 추가</button>${L.length > 1 ? '<button data-x="order">순서 바꾸기</button>' : ''}</div>${L.length ? '<p>전구 버튼을 누르면 그 조명만 2초 동안 깜빡입니다.</p>' : ''}${L.map((l, i) => { const s = hub.status(l); return `<div class="li"><div>${esc(l.name)}<small>${esc(l.unsure ? '기종을 고르지 않음' : MODELS[l.model].maker + ' ' + MODELS[l.model].name)}${STAT[s.s] ? ' · ' + STAT[s.s] : ''}${s.battery != null ? ` · 배터리 ${s.battery}%${s.min ? ` (${s.min}분)` : ''}` : ''}</small></div><button class="ico" data-x="find" data-i="${i}" aria-label="${esc(l.name)} 깜빡이기">${ic('lights')}</button><button data-x="edit" data-i="${i}">편집</button></div>`; }).join('') || '<p>등록된 조명이 없습니다.</p>'}${L.some(l => hub.status(l).s === 'lost') ? '<div class="act"><button data-x="care">응답 없는 조명 해결 방법</button></div>' : ''}`);
    D.querySelector('[data-x=add]').onclick = discover; const ob = D.querySelector('[data-x=order]'); if (ob) ob.onclick = order; const cb = D.querySelector('[data-x=care]'); if (cb) cb.onclick = () => careHelp({ type: 'lost', ids: E.lights.filter(l => hub.status(l).s === 'lost').map(l => l.id) }); for (const b of D.querySelectorAll('[data-i]')) b.onclick = () => b.dataset.x === 'find' ? dark(() => { const was = E.blackout; run({ t: 'identify', id: L[b.dataset.i].id }); if (was) manage(); }) : editLight(L[b.dataset.i].id);
  }
  // 조명 순서. 손잡이를 끌어 옮깁니다. 끄는 줄은 그대로 두고 이웃 줄을 옮겨야 손가락을 놓치지 않습니다.
  // 끌어서 순서 바꾸기. scenes면 씬, 아니면 조명
  function order(what) {
    const scenes = what === true, L = scenes ? E.p.scenes.map((s, i) => [s.id, s.name, s.note || (s.fade ? s.fade + '초 전환' : '즉시')]) : E.lights.map(l => [l.id, l.name, MODELS[l.model].maker + ' ' + MODELS[l.model].name]);
    dialog(`<h2 data-shut>순서 바꾸기</h2><p>오른쪽 손잡이를 끌어 옮기세요.${innerWidth >= 820 ? ' 키보드로는 손잡이에서 ↑↓를 누릅니다.' : ''}</p><div id="q-order">${L.map(([id, n, m]) => `<div class="li" data-l="${esc(id)}"><div>${esc(n)}<small class="memo">${esc(m)}</small></div><button class="ico grip" aria-label="${esc(n)} 옮기기">${ic('grip')}</button></div>`).join('')}</div><p id="q-step" class="sr" role="status"></p><div class="act foot"><button class="go" data-x="ok">완료</button></div>`);
    const box = $('#q-order'), rows = () => [...box.children], save = r => { run({ t: scenes ? 'scene.order' : 'light.order', ids: rows().map(x => x.dataset.l) }, true); $('#q-step').textContent = `${rows().length}${scenes ? '개' : '대'} 중 ${rows().indexOf(r) + 1}번째`; };
    D.querySelector('[data-x=ok]').onclick = scenes ? () => D.close() : manage;
    for (const g of box.querySelectorAll('.grip')) {
      const r = g.closest('.li'); let y = null, t;
      const mid = x => { const b = x.getBoundingClientRect(); return b.top + b.height / 2; };
      const fit = () => { if (y == null) return; const b = D.getBoundingClientRect(), v = y < b.top + 90 ? -10 : y > b.bottom - 100 ? 10 : 0; if (v) D.scrollTop += v; for (let n; (n = r.nextElementSibling) && y > mid(n);) r.before(n); for (let n; (n = r.previousElementSibling) && y < mid(n);) r.after(n); };
      const end = () => { if (y == null) return; y = null; clearInterval(t); r.classList.remove('held'); save(r); };
      g.onpointerdown = e => { e.preventDefault(); g.focus(); g.setPointerCapture(e.pointerId); y = e.clientY; r.classList.add('held'); BR.haptic(); clearInterval(t); t = setInterval(() => D.open && r.isConnected ? fit() : clearInterval(t), 30); };
      g.onpointermove = e => { if (y != null) { y = e.clientY; fit(); } }; g.onpointerup = g.onpointercancel = g.onlostpointercapture = end;
      g.onkeydown = e => { const up = e.key === 'ArrowUp', n = up ? r.previousElementSibling : e.key === 'ArrowDown' ? r.nextElementSibling : null; if (!/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); if (n) { up ? r.after(n) : r.before(n); r.scrollIntoView({ block: 'nearest' }); save(r); } };
    }
  }
  // 기종이 많아 제조사별로 묶고 이름 순서로 놓습니다. 목록에 없는 기종은 맨 아래에.
  const kinds = brand => Object.entries(MODELS).filter(([, m]) => !brand || m.brand === brand).sort(([, a], [, b]) => !!a.other - !!b.other || a.maker.localeCompare(b.maker, 'en', { sensitivity: 'base' }) || a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }));
  const options = (brand, now) => { const G = {}; for (const [k, m] of kinds(brand)) (G[m.other ? '목록에 없는 기종' : m.maker] ||= []).push(`<option value="${k}" ${k === now ? 'selected' : ''}>${esc(m.maker + ' ' + m.name)}</option>`); return Object.entries(G).map(([g, o]) => `<optgroup label="${esc(g)}">${o.join('')}</optgroup>`).join(''); };
  function editLight(id, setup) {
    const l = E.light(id), m = MODELS[l.model], tube = l.brand === 'nanlite';
    form('조명 편집', `${l.unsure ? '<p><b>기종을 아직 고르지 않았습니다.</b> 전력 계산과 색온도 범위가 맞지 않을 수 있습니다.</p><div class="act"><button type="button" data-x="which">깜빡여서 기종 고르기</button></div>' : ''}<div class="f"><label for="q-model">기종</label><select id="q-model">${options(l.brand, l.model)}</select></div>` + field('q-name', '이름', l.name) + `<div class="two">${field('q-watt', '최대 소비전력 (W)' + (m.est && l.watt === m.watt ? ' · 추정값' : ''), l.watt, 'inputmode="numeric"')}<div class="f"><label for="q-circ">꽂은 회로</label><select id="q-circ">${E.circuits.map(c => `<option value="${esc(c.id)}" ${c.id === l.circuit ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div></div>` + (l.gm ? `<label class="ck"><input type="checkbox" id="q-flip" ${l.flipGm ? 'checked' : ''}>그린/마젠타 방향이 반대로 나올 때 켜기</label>` : '') + (tube ? `<label class="ck"><input type="checkbox" id="q-dim" ${l.dim100 ? 'checked' : ''}>10%만 올려도 최대로 밝아질 때 켜기</label>` : ''),
      () => run({ t: 'light.edit', id, model: $('#q-model').value, sure: !l.unsure || $('#q-model').value !== l.model, name: $('#q-name').value, watt: $('#q-watt').value, circuit: $('#q-circ').value, ...(l.gm ? { flipGm: $('#q-flip').checked } : {}), ...(tube ? { dim100: $('#q-dim').checked } : {}) }), `<section><h3>순서</h3><p id="q-pos" role="status"></p><div class="act pair"><button data-x="up">앞으로</button><button data-x="down">뒤로</button></div></section>${l.node ? `<section><h3>반응이 없을 때</h3><p>${l.node.ready ? '다시 설정해 보세요. 조명을 초기화하지 않아도 됩니다.' : '등록은 됐지만 설정이 끝나지 않았습니다.'}</p><p id="q-fin" role="status"></p><div class="act pair"><button data-x="fin">${l.node.ready ? '다시 설정' : '설정 마저 하기'}</button>${BR.real ? '<button type="button" data-x="rep">점검 정보 보기</button>' : ''}</div></section>` : ''}<section><h3>삭제</h3><p>${GONE} 그 뒤 제조사 앱에서 다시 등록할 수 있습니다.</p><div class="act"><button data-x="del" class="danger">조명 삭제</button></div></section>`);
    const pos = () => { const i = E.lights.findIndex(x => x.id === id), n = E.lights.length; $('#q-pos').textContent = `조명 화면에서 ${n}대 중 ${i + 1}번째`; D.querySelector('[data-x=up]').disabled = !i; D.querySelector('[data-x=down]').disabled = i === n - 1; };
    for (const [k, by] of [['up', -1], ['down', 1]]) D.querySelector(`[data-x=${k}]`).onclick = () => { run({ t: 'light.move', id, by }); pos(); };
    pos();
    drop(D.querySelector('[data-x=del]'), l);
    const wh = D.querySelector('[data-x=which]'); if (wh) wh.onclick = () => dark(() => which(id));
    $('#q-model').onchange = e => { const to = MODELS[e.target.value]; $('#q-watt').value = e.target.value === l.model ? l.watt : to.watt; if (to.dim100 && $('#q-dim')) $('#q-dim').checked = true; if (Object.keys(MODELS).some(k => E.auto($('#q-name').value, k))) $('#q-name').value = e.target.value === l.model ? l.name : E.free(to.name, id); };
    const rep = D.querySelector('[data-x=rep]'); if (rep) rep.onclick = async () => { rep.disabled = true; rep.textContent = '조명에 묻는 중'; const t = `버전 ${VER} · ${BR.mode}\n` + await hub.report(id); if (!D.open || !rep.isConnected) return; dialog(`<h2>점검 정보</h2><p>조명이 반응하지 않을 때 이 내용을 복사해 보내 주세요. 조명 키는 들어 있지 않습니다.</p><textarea id="q-rep" readonly rows="10">${esc(t)}</textarea><div class="act"><button class="go" data-x="copy">복사</button><button data-x="try">직접 시험</button><button data-close>닫기</button></div><p>직접 시험은 이 조명의 밝기를 60%와 10%로 바꿔 보고 결과를 위에 덧붙입니다. 어퓨쳐·아마란은 마지막에 모든 어퓨쳐·아마란 조명이 함께 바뀔 수 있습니다. 20초쯤 걸리고, 끝나면 화면의 값으로 돌아갑니다.</p>`); let all = t; const go = D.querySelector('[data-x=try]'); go.onclick = async () => { go.disabled = true; try { all += '\n── 직접 시험 ──\n' + (await hub.trial(id, s => { go.textContent = s; })).join('\n'); } catch (e) { toast(e.message); } go.disabled = false; go.textContent = '직접 시험'; const a = $('#q-rep'); if (a && go.isConnected) { a.value = all; a.scrollTop = a.scrollHeight; } }; D.querySelector('[data-x=copy]').onclick = async () => { const a = $('#q-rep'); a.select(); try { await navigator.clipboard.writeText(all); } catch { document.execCommand('copy'); } toast('복사했습니다.'); }; };
    const fin = D.querySelector('[data-x=fin]'); if (fin) fin.onclick = () => finish(id, fin, D.querySelector('#q-fin')); if (fin && setup) fin.onclick();
  }
  // 등록만 되고 설정이 안 끝난 조명. 어디서 멈췄는지 화면에 남겨 둡니다.
  async function finish(id, b, s) {
    b.disabled = true; b.textContent = '설정하는 중'; D.dataset.hold = 1; b.scrollIntoView({ block: 'nearest' });
    try { await hub.finish(id, m => { s.textContent = m + '…'; }); delete D.dataset.hold; later(); after(id); } catch (e) { delete D.dataset.hold; s.textContent = e.message; b.disabled = false; b.textContent = '설정 마저 하기'; }
  }
  const RESET = { sidus: '조명 메뉴의 Bluetooth Reset, 또는 BT Reset 버튼을 길게 누르기', nanlite: '튜브 메뉴의 BT: RESET 실행' };
  function discover() {
    hub.discover = true; let t; const list = () => { const f = hub.found(), box = $('#found'); if (!box) return; const key = f.map(x => x.id + x.near + x.model + x.name + x.was).join(); if (box.dataset.k === key) return; box.dataset.k = key; box.innerHTML = f.map((x, i) => `<div class="li"><div>${esc(x.model ? MODELS[x.model].maker + ' ' + MODELS[x.model].name : (x.brand === 'nanlite' ? 'Nanlite 조명 ' : '새 조명 ') + x.no)}<small>${hub.bt.manual ? '고른 조명' : ['', '멀리 있음', '가까움', '아주 가까움'][x.near]}${x.was.length ? ` · 전에 쓰던 '${esc(E.light(x.was[0]).name)}'` : x.again ? ' · 전에 등록한 조명' : ''}</small></div><button class="go" data-i="${i}">추가</button></div>`).join('') || `<p>${hub.bt.manual ? '아래 버튼을 누르고 조명을 고르세요. 조명이 켜져 있고 초기화되어 있어야 보입니다.' : '찾는 중입니다. 새 조명이 켜져 있고 초기화되었는지 확인하세요.'}</p>`; for (const b of box.querySelectorAll('button')) b.onclick = () => { clearInterval(t); join(f[b.dataset.i]); }; };
    dialog(`<h2 data-shut>조명 추가</h2><div id="found"></div>${hub.bt.manual ? '<div class="act"><button class="go" id="q-pick">주변 조명 찾기</button><button id="q-all">모든 기기 보기</button></div><p id="q-none" role="status" hidden></p>' : ''}<details class="miss" ${E.lights.length ? '' : 'open'}><summary>조명이 안 보이나요?</summary><p>제조사 앱에 등록된 조명은 먼저 블루투스를 초기화해야 보입니다. 초기화하면 <b>제조사 앱에서는 빠집니다.</b></p><ol class="steps"><li>Aputure · amaran: ${RESET.sidus}</li><li>Nanlite: ${RESET.nanlite}</li><li>한 대씩, 2미터 안에서 진행</li></ol><p>가까운 조명부터 보입니다. 모델명이 없는 조명은 등록한 뒤 깜빡이는 것을 보고 기종을 고릅니다.</p></details>`, () => { clearInterval(t); hub.discover = false; }); list(); t = setInterval(list, 400); if (!hub.bt.manual) return;
    const none = $('#q-none'), seek = all => { none.hidden = true; hub.bt.pick('new', all).then(list, e => { const why = ` (버전 ${VER}, 블루투스 ${hub.power === 'off' ? '꺼짐' : '켜짐'}, 응답 ${e.raw || e.name})`; none.textContent = (e.name !== 'NotFoundError' ? `조명을 찾지 못했습니다. ${e.message}` : all ? '고른 기기가 없습니다. 조명 이름이 목록에 없었다면 아이폰 설정에서 이 브라우저의 블루투스 권한을 확인하고, 조명을 껐다 켠 뒤 다시 찾으세요.' : '고른 조명이 없습니다. 목록이 비어 있었다면 "모든 기기 보기"를 눌러 조명 이름을 고르세요. 이어폰 같은 다른 기기도 함께 나옵니다.') + why; none.hidden = false; }); };
    $('#q-pick').onclick = () => seek(false); $('#q-all').onclick = () => seek(true);
  }
  function join(f) {
    const was = f.was.map(i => E.light(i)).filter(Boolean)[0];
    dialog(`<h2>조명 등록</h2><form>${was ? `<p>전에 <b>'${esc(was.name)}'</b>(으)로 쓰던 조명입니다. 등록한 뒤 씬과 그룹을 그대로 이어 쓸지 고릅니다.</p>` : ''}<div class="f"><label for="q-model">기종</label><select id="q-model"><option value="">등록한 뒤 깜빡이는 것을 보고 고르기</option>${options(f.brand, f.model)}</select></div><div class="f" id="q-maker"><label for="q-brand">제조사</label><select id="q-brand"><option value="">제조사 선택</option>${Object.entries(BRANDS).map(([k, b]) => `<option value="${k}" ${k === f.brand ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}</select></div>${was ? '<input id="q-name" type="hidden" value="">' : field('q-name', '이름', '', 'placeholder="예: 창문 키"')}<p id="q-step"></p><div class="act"><button class="go">등록</button><button type="button" id="q-back">뒤로</button></div></form>`, () => { hub.discover = false; }); $('#q-back').onclick = discover;
    const maker = () => { const ask = !$('#q-model').value && !f.brand; $('#q-maker').hidden = !ask; $('#q-brand').required = ask; }; $('#q-model').onchange = maker; maker();
    D.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const go = D.querySelector('.go'); go.disabled = $('#q-back').disabled = true; D.dataset.hold = 1; const s = $('#q-step');
      try { const l = await hub.pair(f.id, $('#q-model').value, $('#q-name').value, m => { s.textContent = m + '…'; }, $('#q-brand').value); later(); delete D.dataset.hold; BR.haptic('success'); sel = new Set([l.id]); after(l.id, !!$('#q-name').value.trim()); } catch (x) { delete D.dataset.hold; s.textContent = x.message; go.disabled = $('#q-back').disabled = false; later(); if (x.lid) { go.type = 'button'; go.textContent = '설정 마저 하기'; go.onclick = () => finish(x.lid, go, s); } }
    };
  }
  const after = (id, named) => { if (!mate(id, named)) next(id); }, next = id => E.light(id).unsure ? which(id) : test(id);
  // 전에 쓰던 조명을 초기화해 다시 등록했으면 그 자리에 잇습니다. 고유 번호가 같거나 답이 없는 조명만 보이고, 깜빡임을 보고 사용자가 고릅니다.
  let mated = '';
  function mate(id, named) {
    const l = E.light(id), t0 = now(), tags = hub.before(l.tags || []).filter(x => x.id !== id && x.brand === l.brand), sure = new Set(tags.map(x => x.id)), exact = tags.some(x => x.tags[0] === (l.tags || [])[0]), rest = named || exact ? [] : E.lights.filter(x => x.id !== id && x.brand === l.brand && !sure.has(x.id) && ['lost', 'unsure', 'none'].includes(hub.status(x).s)), L = [...tags, ...rest], key = rest.map(x => x.id).join();
    if (!L.length || !tags.length && key === mated) return false; let left = 6, t; const go = f => { clearInterval(t); f(); };
    dialog(`<h2>전에 쓰던 조명인가요?</h2><p>방금 등록한 조명이 깜빡입니다. 전에 쓰던 조명이면 고르세요. 이름, 씬, 그룹, 배치도를 그대로 이어 씁니다.</p><div class="picks">${L.map(x => `<button data-l="${esc(x.id)}"><span>${esc(x.name)}<br><small>${esc(MODELS[x.model].maker + ' ' + MODELS[x.model].name)}</small></span><small>${sure.has(x.id) ? '같은 조명으로 보임' : '응답 없음'}</small></button>`).join('')}<button data-x="new"><span>새 조명입니다</span></button></div><p>다른 조명을 고르면 그 조명은 초기화하고 다시 등록해야 합니다.</p>`, () => clearInterval(t));
    const blink = () => { if (left-- > 0 && E.light(id)) run({ t: 'identify', id }, true); };
    // 지금 답하는 조명은 초기화한 조명일 수 없으므로 목록에서 뺍니다.
    const tick = () => { for (const b of D.querySelectorAll('[data-l]')) { const x = E.light(b.dataset.l); if (!x || hub.heard(x) > t0) b.remove(); } if (!D.querySelector('[data-l]')) go(() => next(id)); };
    let n = 0; t = setInterval(() => { tick(); if (++n % 9 === 0) blink(); }, 300); blink();
    for (const b of D.querySelectorAll('[data-l]')) b.onclick = () => go(() => { try { const o = hub.rejoin(id, b.dataset.l); shape = ''; later(); sel = new Set([o.id]); next(o.id); toast(`'${o.name}' 조명을 이어 씁니다.`); } catch (e) { toast(e.message); } });
    D.querySelector('[data-x=new]').onclick = () => go(() => { mated = key; next(id); }); return true;
  }
  // 기종을 모르고 등록한 조명을 깜빡여 보이고, 눈으로 본 조명의 기종을 고르게 합니다.
  function which(id) {
    const l = E.light(id); let left = 0, t;
    dialog(`<h2>깜빡이는 조명이 무엇인가요?</h2><p>방금 등록한 조명의 기종을 고르세요. 다음에 다시 등록할 때도 기억합니다.</p>${field('q-find', '모델명으로 찾기', '', 'placeholder="예: 60c" autocomplete="off" autocapitalize="off"')}<div class="act kinds" tabindex="0" role="group" aria-label="기종">${kinds(l.brand).map(([k, m]) => `<button data-k="${k}"><small>${esc(m.maker)}</small><br>${esc(m.name)}</button>`).join('')}</div><p id="q-none" role="status" hidden>맞는 이름이 없습니다. 지우고 "그 밖의" 조명에서 고르세요.</p><div class="act"><button class="go" data-x="again">다시 깜빡이기</button><button data-close>나중에 고르기</button></div><details class="miss"><summary>목록에 없거나 깜빡이지 않나요?</summary><p>목록에 없으면 맨 아래의 "그 밖의" 조명에서 고르고, 조명 편집에서 최대 소비전력을 고치세요.</p><p>아무 조명도 깜빡이지 않으면 "나중에 고르기"를 누르고 조명 편집에서 "다시 설정"을 눌러 보세요.</p></details>`, () => clearInterval(t));
    const blink = () => { if (left-- > 0 && E.light(id)) run({ t: 'identify', id }, true); }, go = () => { left = 6; blink(); }; t = setInterval(blink, 2700); go(); D.querySelector('[data-x=again]').onclick = go;
    const flat = s => s.toLowerCase().replace(/[\s_-]/g, ''); $('#q-find').oninput = e => { const q = flat(e.target.value); let n = 0; for (const b of D.querySelectorAll('[data-k]')) { const m = MODELS[b.dataset.k]; b.hidden = !flat(m.maker + m.name).includes(q); if (!b.hidden) n++; } $('#q-none').hidden = n > 0; };
    for (const b of D.querySelectorAll('[data-k]')) b.onclick = () => { const m = MODELS[b.dataset.k]; clearInterval(t); run({ t: 'light.edit', id, model: b.dataset.k, sure: true, name: /^새 조명( \d+)?$/.test(l.name) ? E.free(m.name, id) : l.name, watt: m.watt }); test(id); };
  }
  // 등록 직후 실제로 말을 듣는지 눈으로 확인
  function test(id) {
    const l = E.light(id), l0 = l.name, v = (p, t) => `<button data-v='${JSON.stringify(p)}'>${t}</button>`;
    dialog(`<h2 data-shut>${esc(l.name)} 확인</h2>${field('q-name', '이름', l.name)}<p>버튼을 누르고 조명이 맞게 바뀌는지 보세요.</p><div class="act tries" style="--n:${4 - (2 + (l.cct ? 2 : 0) + (l.color ? 2 : 0)) % 4}">${v({ on: true, int: 10 }, '10%')}${v({ on: true, int: 50 }, '50%')}${l.cct ? v({ on: true, mode: 'cct', cct: 3200 }, '3200K') + v({ on: true, mode: 'cct', cct: 5600 }, '5600K') : ''}${l.color ? v({ on: true, mode: 'hsi', hue: 0, sat: 100 }, '빨강') + v({ on: true, mode: 'hsi', hue: 225, sat: 100 }, '파랑') : ''}${v({ on: false }, '끄기')}</div><p>이상하면 조명 편집에서 고치고, 변하지 않으면 거기서 "점검 정보 보기"를 눌러 내용을 보내 주세요.</p><div class="act"><button data-x="fix">조명 편집</button></div><div class="act foot"><button class="go" data-x="more">다음 조명 추가</button><button data-x="done" data-first>완료</button></div>`);
    // 바로 고쳐 적을 수 있게 하되, 비우면 원래 이름을 씁니다.
    $('#q-name').oninput = e => run({ t: 'light.edit', id, name: e.target.value.trim() || l0 }, true); D.querySelector('[data-x=done]').onclick = () => { D.close(); urge(); };
    for (const b of D.querySelectorAll('[data-v]')) b.onclick = () => run({ t: 'set', start: true, map: { [id]: JSON.parse(b.dataset.v) } }); D.querySelector('[data-x=more]').onclick = discover; D.querySelector('[data-x=fix]').onclick = () => editLight(id);
  }
  function photo() {
    dialog(`<h2>사진에서 색 고르기</h2><p>로케이션 사진이나 레퍼런스에서 원하는 곳을 누르세요. 모니터와 조명은 색이 달라 보일 수 있으니 카메라로 확인하세요.</p><button class="file" id="q-open">사진 고르기</button><input type="file" accept="image/*" id="q-file" aria-label="사진 고르기" hidden><canvas id="shot" hidden style="margin-top:10px"></canvas><div class="sw" id="q-sw" hidden></div><div class="act"><button class="go" id="q-use" disabled>이 색 쓰기</button><button data-close>닫기</button></div>`);
    const c = $('#shot'), g = c.getContext('2d', { willReadFrequently: true }); let got = null;
    $('#q-open').onclick = () => $('#q-file').click(); $('#q-file').onchange = e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { const k = Math.min(1, 900 / Math.max(i.width, i.height)); c.width = i.width * k; c.height = i.height * k; g.drawImage(i, 0, 0, c.width, c.height); c.hidden = false; URL.revokeObjectURL(u); }; i.onerror = () => toast('이 사진은 열 수 없습니다.'); i.src = u; };
    const at = e => { const b = c.getBoundingClientRect(), x = Math.max(0, Math.min(c.width - 9, (e.clientX - b.left) / b.width * c.width - 4)), y = Math.max(0, Math.min(c.height - 9, (e.clientY - b.top) / b.height * c.height - 4)), d = g.getImageData(x, y, 9, 9).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; got = rgbToHs(...s.map(v => v / 81)); $('#q-sw').hidden = false; $('#q-sw').style.setProperty('--c', color({ mode: 'hsi', ...got })); $('#q-use').disabled = false; };
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); at(e); }; c.onpointermove = e => { if (e.buttons || e.pressure) at(e); };
    $('#q-use').onclick = () => { apply(l => l.color ? { ...got, mode: 'hsi', ...plain(l) } : {}, true); tab = 'hsi'; D.close(); };
  }
  function projects() {
    dialog(`<h2 data-shut>프로젝트</h2><p>조명은 모든 프로젝트가 함께 쓰고, 그룹·씬·배치도·기록은 따로 저장됩니다.</p>${E.projects.map((p, i) => `<div class="li"><div>${esc(p.name)}<small>씬 ${p.scenes.length} · 기록 ${p.takes.length}</small></div><button data-e="${i}">편집</button><button data-i="${i}" ${p.id === E.cur ? 'disabled' : 'class="go"'}>${p.id === E.cur ? '사용 중' : '열기'}</button></div>`).join('')}<div class="act"><button id="q-new">+ 새 프로젝트</button></div>`);
    for (const b of D.querySelectorAll('[data-i]')) b.onclick = () => { run({ t: 'project.go', id: E.projects[b.dataset.i].id }); shape = ''; D.close(); };
    for (const b of D.querySelectorAll('[data-e]')) b.onclick = () => { const p = E.projects[b.dataset.e]; form('프로젝트 편집', field('q-name', '이름', p.name), () => run({ t: 'project.edit', id: p.id, name: $('#q-name').value }), '<div class="act"><button data-x="del" class="danger">프로젝트 삭제</button></div><p>삭제하면 이 프로젝트의 씬과 기록도 함께 사라집니다.</p>'); sure(D.querySelector('[data-x=del]'), () => { if (run({ t: 'project.del', id: p.id })) { shape = ''; D.close(); } }); };
    $('#q-new').onclick = () => form('새 프로젝트', field('q-name', '이름', '', 'placeholder="작품 이름"'), () => { shape = ''; return run({ t: 'project.add', name: $('#q-name').value }); });
  }
  // 실제 조명은 BLOCKING 계정으로 로그인해야 조작할 수 있습니다. 한 번 로그인하면 인터넷이 없어도 열립니다. 가상 조명 미리보기는 막지 않습니다.
  const barred = () => BR.real && !cloud.user;
  function gate(why) { planLogin(why, true); D.dataset.hold = 1; }
  // 켤 때 한 번, 계정이 아직 유효한지 묻습니다. 서버가 분명히 아니라고 할 때만 막고, 인터넷이 없으면 그대로 씁니다. 조작하는 중에는 묻지 않습니다.
  const vouch = () => barred() ? gate() : BR.real && cloud.pass_().catch(e => { if (e.out) gate(e.message); });
  // BLOCKING 도면 불러오기: 로그인해서 고르거나 코드 붙여넣기 → 조명 짝짓기 → 연결한 조명을 도면 값으로
  // 마지막에 연 작품이 있으면 그 도면 목록부터 엽니다. 다른 작품은 그 창의 '다른 프로젝트'에 있습니다.
  const loadPlan = () => !cloud.user ? planLogin() : cloud.user.last ? planScenes(cloud.user.last) : planProjects();
  // 지금 배치도의 도면을 다시 받습니다. 도면 목록을 거치지 않고 조명 연결로 갑니다. 예전에 불러와 찾을 곳을 모르면 고르는 창부터 엽니다.
  function planAgain() {
    const o = E.p.plan; if (!o.ref) return E.p.plot.room ? loadPlan() : planCode(); if (!cloud.user) return planLogin(); const p = o.ref.project;
    planGet('도면 새로 받기', async () => { const s = (await cloud.scenes(p)).find(q => q.id === o.ref.scene); if (!s) throw new Error('BLOCKING에서 이 도면을 찾지 못했습니다. 지워졌을 수 있습니다.'); return cloud.plan(p, s); }, raw => planTake(raw, p, () => planScenes(p)), planAgain);
  }
  function planLogin(why, only, next = planProjects) {
    dialog(`${only ? '<h2 tabindex="-1" data-first>BLOCKING 로그인</h2><p>BLOCKING 계정으로 로그인해야 조명을 조작할 수 있습니다. 한 번 로그인하면 <b>인터넷이 없는 현장에서도</b> 그대로 열립니다.</p>' : `<h2 data-shut>${next === planProjects ? 'BLOCKING 도면 불러오기' : '일촬표'}</h2><p>BLOCKING 계정으로 로그인하면 내 프로젝트의 ${next === planProjects ? '도면을 골라 불러옵니다' : '일촬표를 봅니다'}.</p>`}<form><div class="mp"><div class="f"><label for="q-mail">이메일</label><input id="q-mail" type="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required></div><div class="f pw"><label for="q-pw">비밀번호</label><input id="q-pw" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required><button type="button" data-x="see" aria-pressed="false" aria-label="비밀번호 보기">보기</button></div></div><p id="q-step" role="status">${esc(why)}</p><div class="act"><button class="go">로그인</button></div></form><section><h3>구글로 가입했거나 비밀번호를 잊었을 때</h3><p>위에 이메일을 적고 누르면 비밀번호를 만드는 메일이 갑니다. 구글 로그인도 그대로 쓸 수 있습니다.</p><div class="act"><button data-x="reset">비밀번호 메일 받기</button></div></section><section>${only ? '<h3>계정이 없을 때</h3><p>BLOCKING(blocking.web.app)에서 먼저 가입하세요.</p><div class="act"><button data-say>로그인이 안 되면 문제 보내기</button></div>' : next === planProjects ? '<h3>로그인하지 않을 때</h3><p>BLOCKING 도면에서 복사한 코드를 붙여넣습니다.</p><div class="act"><button data-x="code">코드로 불러오기</button></div>' : '<h3>계정이 없을 때</h3><p>BLOCKING(blocking.web.app)에서 먼저 가입하세요.</p>'}</section>`);
    const s = $('#q-step'), go = D.querySelector('.go'), re = D.querySelector('[data-x=reset]'), busy = v => { go.disabled = re.disabled = v; }, pw = $('#q-pw'), see = D.querySelector('[data-x=see]'), show = v => { pw.type = v ? 'text' : 'password'; see.textContent = v ? '숨기기' : '보기'; see.setAttribute('aria-pressed', v); };
    see.onpointerdown = e => e.preventDefault(); see.onclick = () => { const at = pw.selectionStart; show(pw.type === 'password'); if (document.activeElement === pw) pw.setSelectionRange(at, at); }; if (only) D.querySelector('[data-say]').onclick = () => complain(); else if (next === planProjects) D.querySelector('[data-x=code]').onclick = planCode;
    D.querySelector('form').onsubmit = async e => { e.preventDefault(); show(false); busy(true); s.textContent = '로그인하는 중입니다…'; try { await cloud.login($('#q-mail').value, $('#q-pw').value); if (only) { delete D.dataset.hold; D.close(); toast('로그인했습니다.'); } else if (D.open && s.isConnected) next(); else toast('BLOCKING에 로그인했습니다.'); } catch (x) { s.textContent = x.message; busy(false); } };
    re.onclick = async () => { const m = $('#q-mail'); if (!m.value.trim() || !m.checkValidity()) { s.textContent = '이메일 주소를 먼저 적으세요.'; return m.focus(); } busy(true); s.textContent = '메일을 보내는 중입니다…'; try { await cloud.reset(m.value); s.textContent = `가입된 주소라면 ${m.value.trim()}(으)로 메일이 갑니다. 메일에서 비밀번호를 만든 뒤 여기서 로그인하세요. 안 보이면 스팸함을 확인하세요.`; } catch (x) { s.textContent = x.message; } busy(false); s.scrollIntoView({ block: 'nearest' }); };
  }
  // 받는 동안 창을 닫거나 다른 창으로 넘어가면 결과를 버립니다.
  async function planGet(title, work, show, retry, back) {
    dialog(`<h2 data-shut>${esc(title)}</h2><p id="q-step" role="status">불러오는 중입니다…</p>`); const s = $('#q-step'), here = () => D.open && s.isConnected;
    try { const r = await work(); if (here()) show(r); } catch (e) { if (!here()) return; if (e.out) return BR.real ? gate(e.message) : planLogin(e.message, false, back ? dayOpen : undefined); s.textContent = e.message; if (back) { s.insertAdjacentHTML('afterend', `<div class="act"><button class="go" data-x="again">다시 시도</button><button data-x="back">${back[0]}</button></div>`); D.querySelector('[data-x=again]').onclick = retry; D.querySelector('[data-x=back]').onclick = back[1]; return; } s.insertAdjacentHTML('afterend', '<div class="act"><button class="go" data-x="again">다시 시도</button><button data-x="code">코드로 불러오기</button>' + (retry === planProjects ? '' : '<button data-x="others">다른 프로젝트</button>') + '</div>'); D.querySelector('[data-x=again]').onclick = retry; if (retry !== planProjects) D.querySelector('[data-x=others]').onclick = planProjects; D.querySelector('[data-x=code]').onclick = planCode; }
  }
  const planList = (items, pick) => { for (const b of D.querySelectorAll('.list [data-i]')) b.onclick = () => pick(items[b.dataset.i]); };
  const planRow = (n, v, i) => `<button data-i="${i}"><span>${esc(n)}</span><small>${esc(v)}</small></button>`;
  function planProjects() {
    planGet('BLOCKING 프로젝트', () => cloud.projects(), P => {
      dialog(`<h2 data-shut>BLOCKING 프로젝트</h2>${P.length ? `<div class="list">${P.map((p, i) => planRow(p.name, { ad: '광고', plan: '도면' }[p.type] || '영화', i)).join('')}</div>` : '<p>이 계정에는 프로젝트가 없습니다. BLOCKING에서 프로젝트를 만들거나 초대를 받으세요.</p>'}<section><h3>계정</h3><p>${esc(cloud.user.email)}${BR.real ? '<br>로그아웃하면 다시 로그인할 때까지 조명을 조작할 수 없습니다.' : ''}</p><div class="act"><button data-x="code">코드로 불러오기</button><button data-x="out">로그아웃</button></div></section>`);
      planList(P, planScenes); D.querySelector('[data-x=code]').onclick = planCode; sure(D.querySelector('[data-x=out]'), () => { cloud.logout(); (BR.real ? gate : planLogin)('로그아웃했습니다.'); }, '한 번 더 누르면 로그아웃');
    }, planProjects);
  }
  function planScenes(p) {
    planGet(p.name, () => cloud.scenes(p), S => {
      cloud.recall(p.type === 'plan' ? null : p);
      if (p.type === 'plan' && S.length) return planOpen(p, S[0], planProjects);
      dialog(`<h2 data-shut>${esc(p.name)}</h2>${S.length ? `<div class="list">${S.map((s, i) => planRow((s.no ? s.no + '. ' : '') + s.name, s.loc, i)).join('')}</div>` : '<p>이 프로젝트에는 아직 도면이 없습니다.</p>'}<div class="act"><button data-x="back">다른 프로젝트</button></div>`);
      planList(S, s => planOpen(p, s, () => planScenes(p))); D.querySelector('[data-x=back]').onclick = planProjects;
    }, () => planScenes(p));
  }
  function planOpen(p, s, back) {
    planGet(s.name, () => cloud.plan(p, s), raw => planTake(raw, p, back), () => planOpen(p, s, back));
  }
  function planTake(raw, p, back, name = '다른 도면 고르기') {
    let q; try { q = Plan.from(raw); } catch (e) { $('#q-step').textContent = e.message; $('#q-step').insertAdjacentHTML('afterend', `<div class="act"><button data-x="back">${name}</button></div>`); D.querySelector('[data-x=back]').onclick = back; return; } pairPlan(q, { project: { id: p.id, name: p.name, type: p.type }, scene: raw.scene.id });
  }
  // 일촬표: 최종 저장한 것만 읽습니다. 줄을 누르면 그 씬의 도면으로 갑니다. 조명은 도면을 새로 불러올 때 '불러오기'를 눌러야만 바뀝니다.
  const dayOpen = () => !cloud.user ? planLogin('', false, dayOpen) : cloud.user.last ? dayGet(cloud.user.last) : daily ? dayGet(daily.project) : dayProjects();
  function dayProjects() {
    planGet('일촬표', () => cloud.projects(), all => {
      const P = all.filter(p => p.type !== 'plan'); // 도면 프로젝트에는 일촬표가 없습니다
      dialog(`<h2 data-shut>일촬표</h2>${P.length ? `<p>프로젝트를 고르세요.</p><div class="list">${P.map((p, i) => planRow(p.name, p.type === 'ad' ? '광고' : '영화', i)).join('')}</div>` : '<p>일촬표를 볼 프로젝트가 없습니다. BLOCKING에서 프로젝트를 만들거나 초대를 받으세요.</p>'}`); planList(P, dayGet);
    }, dayProjects, ['닫기', () => D.close()]);
  }
  // 받아 둔 일정이 있으면 인터넷이 없거나 4초 안에 답이 없을 때 그것을 보여 줍니다.
  function dayGet(p) {
    const old = daily && daily.project.id === p.id ? daily : null, u = cloud.user;
    planGet('일촬표', async () => {
      const get = cloud.days(p).then(q => { const days = Days.read(q); if (cloud.user === u) { cloud.recall(p); daily = { uid: u.uid, at: now(), project: { id: p.id, name: p.name, type: p.type }, days: Days.keep(days, now()) }; later(); } return { days }; });
      if (!old) return get; let t; const slow = new Promise(f => { t = setTimeout(() => f({ days: old.days, at: old.at }), 4000); });
      try { return await Promise.race([get, slow]); } catch (e) { if (e.out || e.http && e.http < 500) throw e; return { days: old.days, at: old.at }; } finally { clearTimeout(t); get.catch(() => {}); }
    }, r => dayShow(p, r.days, r.at), () => dayGet(p), ['다른 프로젝트', dayProjects]);
  }
  const hm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const dayName = d => { const m = d.date.split('-'); return [d.day ? 'Day ' + d.day : '', d.date ? `${+m[1]}월 ${+m[2]}일(${'일월화수목금토'[new Date(+m[0], m[1] - 1, +m[2]).getDay()]})` : '날짜 없음', d.name].filter(Boolean).join(' · '); };
  function dayShow(p, days, at, id) {
    const d = days.find(q => q.id === id) || Days.pick(days, now()), T = d && Days.times(d), cur = d ? Days.current(d, now()) : -1, mine = r => r.scene && E.projects.find(o => o.plan && o.plan.src === Plan.check(p.id + '/' + r.scene));
    const row = (r, i) => { const shot = Days.isShot(r) && (r.scene || r.sc), way = r.type === 'move' ? [r.from, r.to].filter(Boolean).join(' → ') : '', tag = shot ? 'button' : 'div', what = [r.type === 'setup' ? '세팅' : '', way || r.place].filter(Boolean).join(' · ');
      return `<li${i === cur ? ' aria-current="time"' : ''}><${tag}${shot ? ` data-r="${i}"` : ' class="x"'}><time>${T ? hm(T[i][0]) : ''}</time><b>${esc(Days.label(r, i))}${i === cur ? '<em>예정상 지금</em>' : ''}${shot && mine(r) ? '<i>도면 있음</i>' : ''}</b>${what ? `<span>${esc(what)}</span>` : ''}${r.desc ? `<span>${esc(r.desc)}</span>` : ''}${r.note ? `<span>${esc(r.note)}</span>` : ''}</${tag}></li>`; };
    const facts = d ? [d.call && '콜 ' + d.call, d.start && '시작 ' + d.start, T && T.length && '예상 종료 ' + (new Date(T[T.length - 1][1]).getDate() === new Date(T[0][0]).getDate() ? '' : '다음 날 ') + hm(T[T.length - 1][1]), d.sunrise && '일출 ' + d.sunrise, d.sunset && '일몰 ' + d.sunset, d.weather].filter(Boolean).join(' · ') : '';
    dialog(`<h2 data-shut tabindex="-1" data-first>일촬표</h2><p>${esc(p.name)}</p>${at ? `<p class="warn" id="q-old">BLOCKING에 연결하지 못해 ${new Date(at).getMonth() + 1}월 ${new Date(at).getDate()}일 ${hm(at)}에 받은 일정을 보여 줍니다.</p>` : ''}${d ? `<div class="f"><label for="q-day">촬영일</label><select id="q-day">${days.map(q => `<option value="${esc(q.id)}" ${q === d ? 'selected' : ''}>${esc(dayName(q))}</option>`).join('')}</select></div>${facts ? `<p>${esc(facts)}</p>` : ''}${d.note ? `<p>${esc(d.note)}</p>` : ''}${d.rows.length ? `<p>줄을 누르면 그 씬의 도면으로 갑니다.</p><ol class="day">${d.rows.map(row).join('')}</ol>` : '<p>이 날에는 아직 일정이 없습니다.</p>'}` : '<p>최종 저장한 일촬표가 없습니다. BLOCKING의 Schedule에서 최종 저장하면 여기에 보입니다.</p>'}<div class="act"><button data-x="new">새로 받기</button><button data-x="back">다른 프로젝트</button></div>`); const on = d && follow && follow.day.id === d.id && follow.project.id === p.id;
    if (d && d.rows.length && (on || !Shoot.ended(d, now()))) { $('#q-day').closest('.f').insertAdjacentHTML('afterend', `<div class="act"><button ${on ? '' : 'class="go"'} data-x="follow">${on ? '촬영 모드 따라가기 끄기' : '촬영 모드 따라가기'}</button></div>${on ? '' : '<p>조감독이 촬영 모드에서 샷을 넘기면 그 샷의 조명 세팅을 화면 위에 안내합니다. 조명은 저절로 바뀌지 않습니다.</p>'}`); D.querySelector('[data-x=follow]').onclick = () => { follow = on ? null : new Shoot.Follow(cloud, { uid: cloud.user.uid, project: { id: p.id, name: p.name, type: p.type }, day: d }); later(); D.close(); draw(); chase(); toast(on ? '따라가기를 껐습니다.' : '촬영 모드를 따라갑니다. 화면 위의 칸을 누르면 세팅이 보입니다.'); }; }
    D.querySelector('[data-x=new]').onclick = () => dayGet(p); D.querySelector('[data-x=back]').onclick = dayProjects; if (!d) return;
    $('#q-day').onchange = e => dayShow(p, days, at, e.target.value); for (const b of D.querySelectorAll('[data-r]')) b.onclick = () => dayGo(p, d.rows[b.dataset.r], mine(d.rows[b.dataset.r]), () => dayShow(p, days, at, d.id), Days.label(d.rows[b.dataset.r], +b.dataset.r));
    const li = D.querySelector('[aria-current]'); if (li) D.scrollTop = Math.max(0, li.offsetTop - D.clientHeight / 3);
  }
  // ── 촬영 모드 따라가기 ── 샷이 넘어가면 화면 위에 알리고 기록의 씬·컷 번호를 맞춥니다. 조명은 안내 창에서 눌러야만 바뀝니다.
  let shotWas = '', shotRef = '';
  async function chase() {
    const f = follow; if (!f || !E) return; if (Shoot.ended(f.day, now())) { follow = null; later(); return shotBar(); } shotBar();
    if (document.visibilityState !== 'visible' || hub.pairing || !f.due(now())) return; const turned = await f.ask(now()); if (follow !== f) return; later(); shotBar();
    if (turned) { BR.haptic('success'); const e = $('#onshot'); e.classList.remove('turn'); void e.offsetWidth; e.classList.add('turn'); if (D.open && D.querySelector('[data-x=stop]')) guide(); } slate();
  }
  // 지금 프로젝트가 이 샷의 도면일 때만. 직접 고친 번호는 샷이 바뀔 때까지 둡니다.
  function slate() {
    const { row: r, i } = follow.now; if (!r || !Days.isShot(r)) return; const t = Shoot.target(E.projects, follow.project.id, r), k = Shoot.key(r) + '/' + E.cur; if (!t || t.project.id !== E.cur || shotRef === k) return; shotRef = k;
    const [, sc, cut] = /^#(?:(.*?)-)?([^-]*(?:-.*)?)$/.exec(Days.label(r, i)) || [], s = E.p.slate; if (cut && (sc && sc !== s.scene || cut !== s.cut)) { run({ t: 'slate', ...(sc ? { scene: sc } : {}), cut, take: 1 }, true); if (view === 'log') drawLog(); }
  }
  const shotSee = () => { const f = follow, q = f.now, pid = f.project.id, shot = q.row && Days.isShot(q.row), t = shot ? Shoot.target(E.projects, pid, q.row) : null, nt = q.next ? Shoot.target(E.projects, pid, q.next) : null; return { ...q, shot, t, nt, todo: Shoot.diff(E, E.values, t), ahead: Shoot.diff(E, t && t.scene ? { ...E.values, ...Object.fromEntries(Object.entries(t.scene.values).filter(([id]) => !t.only || t.only.includes(id))) } : E.values, nt) }; };
  function shotBar() {
    const e = $('#onshot'); let html = '', todo = false; if (follow) {
      const s = shotSee(), old = follow.error && follow.at ? `${hm(follow.at)} 기준 · ` : '', then = s.next ? `다음 ${s.nextLabel}` : '마지막 샷';
      todo = s.shot && (!s.t || !s.t.scene || s.todo.length > 0); const say = !follow.at ? follow.error || '촬영 모드에 연결하는 중입니다' : !s.row ? '일정이 없습니다' : !s.shot ? then : !s.t ? '도면을 아직 불러오지 않았습니다' : !s.t.scene ? '저장한 세팅이 없습니다' : s.todo.length ? `바꿀 조명 ${s.todo.length}대` : `세팅대로입니다 · ${then}${s.next && s.nt && s.nt.scene ? s.ahead.length ? ` ${s.ahead.length}대 바뀜` : ' 변화 없음' : ''}`;
      html = `<b>지금 ${esc(s.label)}${s.row && s.row.desc ? ' ' + esc(s.row.desc) : ''}${s.rec ? '<em>● 녹화 중</em>' : ''}</b><small>${esc(old + say)}</small><i>안내</i>`;
    }
    if (html + todo === shotWas) return; const size = !!html !== !e.hidden; shotWas = html + todo; e.hidden = !html; e.innerHTML = html; e.classList.toggle('todo', !!todo); if (size && view === 'plot') { zoom(Z.k, 0, 0); beams(); }
  }
  function guide() {
    const f = follow; if (!f) return dayOpen(); const s = shotSee(), pid = f.project.id, note = r => r ? Shoot.note(f.notes, r) : '', what = r => [r.type === 'setup' ? '세팅' : '', r.place, r.desc, r.note].filter(Boolean).join(' · '), list = L => `<ul class="diff">${L.map(x => `<li><b>${esc(x.name)}</b><span>${esc(x.a)} → <em>${esc(x.b)}</em></span></li>`).join('')}</ul>`;
    const from = t => t.own ? '이 샷에 저장한 세팅입니다.' : '씬 도면의 세팅입니다. 샷마다 다르면 조명을 맞춘 뒤 이 샷에 저장하세요.', memo = r => note(r) ? `<p>조명팀 메모: ${esc(note(r))}</p>` : '';
    dialog(`<h2 data-shut tabindex="-1" data-first>샷 조명 안내</h2>${f.error ? `<p class="warn">${esc(f.error)}${f.at ? ` ${hm(f.at)}에 받은 진행을 보여 줍니다.` : ''}${f.out ? ' 앱을 다시 켜면 로그인 창이 나옵니다.' : ''}</p>` : ''}${s.row ? `<h3>지금 ${esc(s.label)}${s.rec ? ' · 녹화 중' : ''}</h3>${what(s.row) ? `<p>${esc(what(s.row))}</p>` : ''}${s.shot ? memo(s.row) + (!s.t ? '<p>이 씬의 도면을 아직 불러오지 않았습니다.</p><div class="act"><button class="go" data-x="load">도면 불러오기</button></div>' : !s.t.scene ? '<p>저장한 세팅이 없습니다. 조명을 맞춘 뒤 저장하면 다음부터 안내합니다.</p>' : `<p>${from(s.t)}</p>` + (s.todo.length ? list(s.todo) : '<p><b>조명이 세팅대로입니다.</b></p>')) : ''}${s.t ? `<div class="act">${s.todo.length ? '<button class="go" data-x="go">이 세팅으로 바꾸기</button>' : ''}${s.t.own && !s.todo.length ? '' : '<button data-x="keep">지금 조명을 이 샷에 저장</button>'}</div>` : ''}` : '<p>이 날에는 일정이 없습니다.</p>'}${s.next ? `<section><h3>다음 ${esc(s.nextLabel)}</h3>${what(s.next) ? `<p>${esc(what(s.next))}</p>` : ''}${memo(s.next)}${!s.nt ? '<p>이 씬의 도면을 아직 불러오지 않았습니다. 불러오면 연결한 조명이 바로 도면 값으로 바뀌니, 이 샷이 끝난 뒤에 하세요.</p>' : !s.nt.scene ? '<p>저장한 세팅이 없습니다.</p>' : s.ahead.length ? `<p>${s.shot && s.t && s.t.scene ? '지금 샷의 세팅에서' : '지금 조명에서'} ${s.ahead.length}대가 바뀝니다.</p>${list(s.ahead)}` : '<p>조명 변화가 없습니다.</p>'}</section>` : ''}<div class="act foot"><button data-x="day">일촬표</button><button data-x="stop">따라가기 끄기</button></div>`);
    const on = (x, fn) => { const b = D.querySelector(`[data-x=${x}]`); if (b) b.onclick = fn; return b; }, still = () => { if (follow === f && Shoot.key(f.now.row || {}) === Shoot.key(s.row)) return true; toast('그 사이 샷이 넘어갔습니다. 다시 확인하세요.'); guide(); return false; };
    const enter = () => { if (E.cur !== s.t.project.id) { run({ t: 'project.go', id: s.t.project.id }, true); shape = ''; sel.clear(); pick = null; } };
    const apply = () => { if (!still()) return; enter(); if (!run({ t: 'scene.go', id: s.t.scene.id, ...(s.t.only ? { only: s.t.only } : {}) })) return; slate(); D.close(); BR.haptic('success'); toast(`${s.label} 세팅으로 바꿨습니다${E.blackout ? '. OFF를 풀면 켜집니다' : ''}`, ['되돌리기', () => undo()]); };
    const b = on('go', apply); if (b && s.rec) sure(b, apply, '녹화 중입니다. 한 번 더 누르면 바꿈');
    const keep = () => { if (!still()) return; enter(); const own = s.t.own; if (!run({ t: 'scene.save', shot: Shoot.key(s.row), ...(own ? { id: s.t.scene.id } : { name: s.label }) })) return; slate(); guide(); toast(`지금 조명을 ${s.label} 세팅으로 저장했습니다.`); }, kb = on('keep', keep); if (kb && s.t.own && s.todo.length) sure(kb, keep, '한 번 더 누르면 덮어씀');
    on('load', () => dayGo(f.project, s.row, null, guide, s.label)); on('day', () => dayOpen()); on('stop', () => { follow = null; later(); D.close(); draw(); toast('따라가기를 껐습니다.'); });
  }
  function dayGo(p, r, have, back, name) {
    const show = o => { run({ t: 'project.go', id: o.id }, true); shape = ''; sel.clear(); pick = null; D.close(); go('plot'); fitPlot(); toast('도면을 열었습니다. 조명은 바꾸지 않았습니다.'); }; if (have) return show(have);
    planGet(name + ' 도면', async () => { const s = Days.scene(r, await cloud.scenes(p)); if (!s) throw new Error('이 줄에 이어진 씬을 BLOCKING에서 찾지 못했습니다. 일촬표의 씬 번호를 확인하세요.'); return E.projects.find(o => o.plan && o.plan.src === Plan.check(p.id + '/' + s.id)) || cloud.plan(p, s); },
      raw => raw.items ? planTake(raw, p, back, '일촬표로 돌아가기') : show(raw), () => dayGo(p, r, have, back, name), ['일촬표로 돌아가기', back]);
  }
  function planCode() {
    dialog(`<h2>코드로 불러오기</h2><p>BLOCKING 도면에서 <b>리모컨</b>을 눌러 복사한 코드를 붙여넣으세요. 다음 화면에서 도면의 조명이 실제로 어느 조명인지 고릅니다.</p><div class="f"><label for="q-plan">도면 코드</label><textarea id="q-plan" rows="6" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea></div><div class="act"><button class="go" id="q-next">다음</button><button data-close>닫기</button></div>`);
    $('#q-next').onclick = () => { try { pairPlan(Plan.read($('#q-plan').value)); } catch (e) { toast(e.message); } };
  }
  function pairPlan(p, ref) {
    const work = ref ? 'p:' + ref.project.id : p.project ? 'n:' + p.project : null, pals = {}; if (work) for (const o of E.projects) if (o.plan && o.plan.work === work) Object.assign(pals, o.plan.names);
    const old = E.projects.find(o => o.plan && o.plan.src === p.src), map = Plan.match(p, E.lights, old && old.plan.map, pals), look = q => [q.int == null ? '밝기 없음(50%로 넣음)' : q.int + '%', q.mode === 'hsi' ? `색상 ${q.hue || 0}° 채도 ${q.sat == null ? 80 : q.sat}` : q.cct ? q.cct + 'K' : ''].filter(Boolean).join(' ');
    dialog(`<h2>조명 연결</h2><p>${esc([p.project, p.scene].filter(Boolean).join(' · '))}. 도면의 조명이 실제로 어느 조명인지 고르세요. 연결하지 않은 조명은 배치도에 표시만 됩니다.</p>${E.lights.length ? '' : '<p class="warn">등록된 조명이 없어 배치도만 만듭니다. 조명을 등록한 뒤 같은 도면을 다시 불러오면 연결할 수 있습니다.</p>'}${p.room && p.room.walls.length + p.room.shapes.length ? `<p>벽 ${p.room.walls.length}개와 가구·장비 ${p.room.shapes.length}개도 배치도에 그립니다.</p>` : ''}${p.lights.map((q, i) => `<div class="f"><label for="q-m${i}">${esc(q.name)} · ${esc(look(q))}</label><select id="q-m${i}"><option value="">연결 안 함</option>${E.lights.map(l => `<option value="${esc(l.id)}" ${map[q.id] === l.id ? 'selected' : ''}>${esc(l.name)}${l.name === MODELS[l.model].name ? '' : ` (${esc(MODELS[l.model].name)})`}</option>`).join('')}</select></div>`).join('')}<p id="q-step" role="status"></p>${old ? `<p>전에 불러온 '${esc(old.name)}'의 배치를 새 도면으로 바꿉니다.</p><label class="ck"><input type="checkbox" id="q-vals" checked> 밝기와 색도 도면 값으로 바꾸기</label><p>끄면 배치만 바뀌고, 현장에서 맞춘 밝기와 색은 그대로입니다.</p>` : '<p>불러오면 연결한 조명이 바로 도면의 밝기와 색으로 바뀝니다. 연결하지 않은 조명은 그대로입니다.</p>'}${E.lights.length ? '<label class="ck"><input type="checkbox" id="q-rest"> 연결하지 않은 조명은 끄기</label>' : ''}<div class="act"><button class="go" id="q-ok">불러오기</button><button data-close>취소</button></div>`);
    // 한 조명은 한 자리에만. 이미 고른 조명에는 어느 자리인지 적고, 다른 자리에서 고르면 앞자리를 풉니다.
    const slots = p.lights.map((q, i) => $('#q-m' + i)), names = slots.map(s => [...s.options].map(o => o.textContent)), rest = $('#q-rest'), sync = () => {
      slots.forEach((s, i) => [...s.options].forEach((o, k) => { const j = o.value ? slots.findIndex((t, n) => n !== i && t.value === o.value) : -1, t = names[i][k] + (j < 0 ? '' : ` · ${p.lights[j].name}에 연결됨`); if (o.textContent !== t) o.textContent = t; }));
      if (rest) rest.disabled = !slots.some(s => s.value) || !!$('#q-vals') && !$('#q-vals').checked;
    };
    slots.forEach((s, i) => { s.onchange = () => { const j = s.value ? slots.findIndex((t, n) => n !== i && t.value === s.value) : -1; if (j >= 0) slots[j].value = ''; $('#q-step').textContent = j < 0 ? '' : `'${p.lights[j].name}' 자리는 연결을 풀었습니다. 다른 조명을 고르세요.`; sync(); }; }); if ($('#q-vals')) $('#q-vals').onchange = sync; sync();
    $('#q-ok').onclick = () => {
      const vals = !$('#q-vals') || $('#q-vals').checked, m = {}; p.lights.forEach((q, i) => { const v = $('#q-m' + i).value; if (v) m[q.id] = v; });
      const s = $('.view:not([hidden])').getBoundingClientRect(), f = Plan.fit(p, s.width / Math.max(200, s.height - 60)), n = Object.keys(m).length, dull = p.lights.filter(q => m[q.id] && q.mode === 'hsi' && !E.light(m[q.id]).color).length, off = rest && rest.checked && !rest.disabled, used = Object.values(m), dark = off ? E.lights.filter(l => !used.includes(l.id) && E.values[l.id].on).length : 0;
      if (!run({ t: 'plan.load', plan: { ...f, lights: f.lights.map(q => ({ ...q, value: Plan.value(q) })) }, map: m, values: vals, rest: off, ref, work, names: Object.fromEntries(p.lights.filter(q => m[q.id]).map(q => [Plan.key(q.name), m[q.id]])) }, true)) return;
      shape = ''; sel.clear(); pick = null; D.close(); go('plot'); fitPlot(); toast(n ? vals ? `조명 ${n}대를 도면 값으로 ${dark ? `바꾸고 ${dark}대는 껐습니다` : '바꿨습니다'}${E.blackout ? '. OFF를 풀면 켜집니다' : dull ? `. ${dull}대는 색이 없어 흰빛입니다` : ''}` : '도면 배치만 바꿨습니다' : '도면을 불러왔습니다. 연결한 조명은 없습니다', n && vals && ['되돌리기', () => undo()]);
    };
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  function give(title, name, text, note, done) { dialog(`<h2>${esc(title)}</h2>${note || ''}<textarea readonly rows="9" id="q-text" aria-label="${esc(title)}"></textarea><div class="act">${BR.native ? '<button class="go" id="q-share">공유</button>' : ''}<button id="q-copy" ${BR.native ? '' : 'class="go"'}>복사</button><button data-close>닫기</button></div>`); $('#q-text').value = text; $('#q-copy').onclick = async () => { try { await navigator.clipboard.writeText(text); } catch { $('#q-text').select(); document.execCommand('copy'); } if (done) done(); toast('복사했습니다.'); }; if (BR.native) $('#q-share').onclick = () => BR.share(name, text).then(() => done && done(), e => toast(e.message)); }
  // 백업에 담긴 조명. 다시 등록하면 키가 바뀌므로 번호까지 봅니다.
  const keyed = (L = E.lights) => L.filter(l => l.node).map(l => l.id + ':' + l.node.addr), fresh = () => { const b = E.settings.backup; return keyed().filter(k => !b || !b.ids.includes(k)).length; };
  const backed = () => { const n = fresh(), b = E.settings.backup, d = b && new Date(b.at); return !b ? n ? '<b class="warn">아직 안 함</b>' : '' : `${d.getMonth() + 1}월 ${d.getDate()}일${n ? ` · <b class="warn">새 조명 ${n}대 빠짐</b>` : ''}`; };
  let urged = false;
  function urge() {
    if (urged || !fresh()) return; urged = true;
    dialog('<h2>백업해 두세요</h2><p>앱이나 브라우저 데이터를 지우면 조명 키도 사라집니다. 그러면 조명을 모두 초기화하고 다시 등록해야 합니다.</p><p>등록을 모두 마친 뒤 한 번 하면 됩니다.</p><div class="act"><button class="go" data-x="ok">백업하기</button><button data-close>나중에</button></div>'); D.querySelector('[data-x=ok]').onclick = backup;
  }
  function backup() {
    dialog(`<h2 data-shut>백업과 기기 옮기기</h2><p>아이폰에서 내보낸 파일을 아이패드에서 불러오면, 조명을 다시 등록하지 않고 <b>두 기기에서 함께</b> 조작할 수 있습니다.</p><p>백업에는 조명을 조작할 수 있는 키가 들어 있습니다. 믿을 수 있는 사람에게만 보내세요.</p><div class="act"><button class="go" id="q-out">내보내기</button></div><h3>불러오기</h3><p>지금 이 기기의 조명, 씬, 기록이 백업 내용으로 바뀝니다.</p><button class="file" id="q-open">백업 파일 고르기</button><input type="file" id="q-in" accept=".json,application/json,text/plain" aria-label="백업 파일" hidden><div class="f"><label for="q-paste">또는 백업 내용 붙여넣기</label><textarea id="q-paste"></textarea></div><div class="act"><button id="q-load">불러오기</button></div>`);
    $('#q-out').onclick = () => give('백업', `조명리모컨-백업-${today()}.json`, JSON.stringify({ app: 'light-remote', ...E.save(), networks: hub.nets }), '<p>백업에는 조명 키가 들어 있습니다.</p>', () => run({ t: 'settings', v: { backup: { at: now(), ids: keyed() } } }));
    $('#q-open').onclick = () => $('#q-in').click(); $('#q-in').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('#q-paste').value = await f.text(); $('#q-open').textContent = f.name; };
    $('#q-load').onclick = async () => { let s; try { s = JSON.parse($('#q-paste').value); if (s.app !== 'light-remote' || !Array.isArray(s.lights) || !s.networks || !s.networks.sidus || !Array.isArray(s.projects) || s.lights.some(l => !MODELS[l.model])) throw 0; } catch { return toast('조명 리모컨 백업이 아니거나 내용이 잘렸습니다.'); }
      for (const k in s.networks) { s.networks[k].src = LRMesh.Mesh.source(); s.networks[k].seq = 1; } delete s.app; s.settings = { ...s.settings, backup: { at: now(), ids: keyed(s.lights) } }; for (const l of Object.values(hub.links)) await l.close(); await start(s); store(); D.close(); toast('백업을 불러왔습니다.'); };
  }
  const help = () => dialog(`<h2 data-shut>처음 연결하는 방법</h2><ol class="steps"><li>Sidus Link나 NANLINK에 등록된 조명이면 본체에서 블루투스를 초기화합니다.<br>Aputure · amaran: ${RESET.sidus}<br>Nanlite: ${RESET.nanlite}</li><li>더보기의 "조명 추가"를 누르고 목록에서 고릅니다.</li><li>기종과 이름을 정하고 등록합니다. 10초쯤 걸립니다.</li><li>확인 화면에서 밝기와 색이 맞게 바뀌는지 봅니다.</li></ol><p>처음에는 <b>B7c나 MC Pro 한 대</b>로 시험하세요. 잘 되면 나머지를 등록합니다.</p><p>앱은 조명 한 대에만 직접 연결하고, 나머지는 조명끼리 신호를 이어 줍니다. 멀리 있는 조명이 응답하지 않으면 중간에 등록된 조명을 하나 켜 두세요.</p><h3>빠르게 쓰기</h3><p>조명을 <b>두 번 누르면</b> 그 조명만 고르고, <b>꾹 누르면</b> 편집, 복사, 삭제 메뉴가 나옵니다. 밝기 옆의 − + 는 1%씩 바꾸고, 누르고 있으면 이어서 바뀝니다.</p><p>OFF는 빛만 끕니다. 정비하기 전에는 전원 코드를 뽑으세요.</p>`);

  // ── 조작 ──
  const plain = l => COLOR_FX.includes(E.values[l.id].fx) ? { fx: null } : {};
  const apply = (p, start) => { const map = {}; for (const l of picked()) map[l.id] = typeof p === 'function' ? p(l) : p; run({ t: 'set', map, start }, true); if (start) $('#undo').disabled = false; paint(); panel(); };
  const change = (k, v, start, base) => k === 'int' ? apply(l => { const max = base && Math.max(...Object.values(base)); return { int: ratio && sel.size > 1 && max > 0 ? base[l.id] * v / max : v, ...(v > 0 ? { on: true } : {}) }; }, start) : apply(l => k === 'cct' || k === 'gm' ? l.cct ? { [k]: v, mode: 'cct', ...plain(l) } : {} : k === 'hue' || k === 'sat' ? l.color ? { [k]: v, mode: 'hsi', ...plain(l) } : {} : { [k]: v }, start);
  // 밝기를 조금씩: 여러 대면 서로의 차이를 지키고, 꺼 둔 조명은 켜지 않습니다. 이어서 누르면 한 번에 되돌아갑니다.
  let nudged = 0, mark;
  const nudge = (by, fresh = now() - nudged > 1500 || mark !== E.undo[E.undo.length - 1]) => { const b = ints(), top = Math.max(...Object.values(b)), to = v => Math.min(100, Math.max(0, Math.round(v) + by)); nudged = now(); if (ratio && sel.size > 1) change('int', to(top), fresh, b); else apply(l => sel.size > 1 && !E.values[l.id].on ? {} : { int: to(b[l.id]), ...(to(b[l.id]) > 0 ? { on: true } : {}) }, fresh); mark = E.undo[E.undo.length - 1]; };
  const ints = () => Object.fromEntries(picked().map(l => [l.id, E.values[l.id].int]));
  function sliders() {
    for (const k of ['int', 'cct', 'gm', 'hue', 'sat', 'speed']) { const e = $('#' + k); let base; e.addEventListener('input', () => { const first = active !== k; if (first) { active = k; base = ints(); } change(k, +e.value, first, base); }); e.addEventListener('change', () => { active = null; panel(); }); }
    $('#gm').style.setProperty('--t', 'linear-gradient(90deg,#d95fc4,#eee 50%,#5fcf6a)'); $('#hue').style.setProperty('--t', 'linear-gradient(90deg,red,#ff0,lime,cyan,blue,#f0f,red)');
    $('#lit').onclick = e => { const b = e.target.closest('[data-lit]'); if (b) { sel = new Set([b.dataset.lit]); tab = null; draw(); } };
    $('#master').oninput = e => { active = 'master'; $('#master-o').value = e.target.value + '%'; run({ t: 'master', v: e.target.value }, true); paint(); fills(); }; $('#master').onchange = () => { active = null; draw(); };
  }
  const DO = {
    many: () => manyOn(true), paste, uncopy: () => { copied = null; draw(); },
    rescene: () => { const s = E.p.scenes[E.p.at]; dialog(`<h2>'${esc(s.name)}' 바꾸기</h2><p>저장한 씬을 지금 조명으로 바꿉니다. 바로 되돌리기를 누르면 이전 씬으로 돌아갑니다.</p><div class="act"><button class="go" data-x="ok">바꾸기</button><button data-close data-first>취소</button></div>`); D.querySelector('[data-x=ok]').onclick = () => { D.close(); undoable({ t: 'scene.save', id: s.id }, `'${s.name}' 씬을 지금 조명으로 바꿨습니다.`); }; },
    full: () => run({ t: 'master', v: 100 }), renew, later: () => { skipped = news.next; draw(); toast('더보기의 버전에서 언제든 새로고침할 수 있습니다.'); }, unsolo: () => run({ t: 'solo' }), group: () => sel.size ? form('그룹 만들기', field('q-name', '이름', '그룹 ' + (E.p.groups.length + 1)) + `<p>${picked().map(l => esc(l.name)).join(', ')}</p>`, () => run({ t: 'group.save', name: $('#q-name').value, ids: [...sel] })) : toast('그룹에 넣을 조명을 먼저 선택하세요.'),
    keep: () => { const l = picked().find(x => tab === 'hsi' || E.values[x.id].mode === 'hsi' ? x.color : x.cct); if (l && run({ t: 'color.save', id: l.id }, true)) { panel(); toast('내 색에 저장했습니다. 길게 누르면 지울 수 있습니다.'); } }, photo,
    care: () => careHelp(warned || care.now), uncare: hush, heat: heatHelp, unheat: cool, again: planAgain, daily: () => dayOpen(), guide: () => guide(), aid: () => menu('도움말과 문제 보내기', [['문제 보내기', () => complain()], ['처음 연결하는 방법', help], ['연결이 끊길 때', () => careHelp(warned || care.now)], ['발열 안내', heatHelp]]), complain: () => complain(),
    room: () => run({ t: 'plot.room', v: E.p.plot.room.off }),
    place: () => { const u = E.lights.filter(l => !E.p.plot.pos[l.id]); u.forEach((l, i) => run({ t: 'plot.light', id: l.id, x: .12 + .19 * (i % 5), y: .12 + .14 * Math.floor(i / 5), r: 90 }, true)); draw(); },
    scene: () => { const s = E.p.scenes[E.p.at], mid = s && E.p.at < E.p.scenes.length - 1; form('씬 저장', field('q-name', '이름', '씬 ' + (E.p.scenes.length + 1)) + fadeSel(0) + (mid ? `<div class="f"><label for="q-at">넣을 자리</label><select id="q-at"><option value="">맨 끝</option><option value="${esc(s.id)}">지금 씬 '${esc(s.name)}' 다음</option></select></div>` : ''), () => run({ t: 'scene.save', name: $('#q-name').value, fade: $('#q-fade').value, after: mid ? $('#q-at').value : '' })); },
    report: () => give('조명 기록', `${E.p.name.replace(/[^\p{L}\p{N} _-]/gu, '')}-조명기록-${today()}.txt`, E.report()), circ: () => editCircuit(), night: () => run({ t: 'settings', v: { night: !E.settings.night } }), fxmode: () => run({ t: 'settings', v: { builtinFx: !E.settings.builtinFx } }),
    speed: () => { const o = ['safe', 'normal', 'fast']; run({ t: 'settings', v: { speed: o[(o.indexOf(E.settings.speed) + 1) % 3] } }); }, manage, projects, plan: loadPlan, backup, help, version, power, shortcuts, ab, prefs, discover, lock: () => lock(),
    okt: () => { okTake = !okTake; drawLog(); }, rec: () => {
      const s = { ...E.p.slate }, ok = okTake; if (!run({ t: 'take.save', ok })) return; okTake = false; drawLog(); BR.haptic('success');
      // 방금 기록한 테이크에 바로 OK와 메모를 붙입니다.
      const id = E.p.takes[0].id, memo = ['메모', () => { const k = E.p.takes.find(x => x.id === id); if (k) form(`T${k.take} 메모`, `<div class="f"><label for="q-note">메모</label><textarea id="q-note" maxlength="300">${esc(k.note)}</textarea></div>`, () => run({ t: 'take.edit', id, note: $('#q-note').value })); }];
      toast(`T${s.take} 기록했습니다.`, ok ? memo : [['OK', () => { if (run({ t: 'take.edit', id, ok: true })) toast(`T${s.take} OK로 표시했습니다.`, memo); }], memo]);
    }
  };
  function go(v) { if (many && v !== 'lights') { many = false; sel.clear(); } if (innerWidth < 820 && view !== v) $('#panel').classList.toggle('mini', v === 'plot' || innerHeight < 700); view = v; draw(); $('#v-' + view).scrollTop = 0; }
  function clicks() {
    let hold, held = false; let from = null; const HOLD = '#groups [data-g],[data-pal],.tile';
    document.addEventListener('pointerdown', e => { const b = e.target.closest(HOLD); held = false; clearTimeout(hold); if (!b || b.dataset.g === '*' || many) return; from = e; hold = setTimeout(() => { held = true; BR.haptic('medium'); if (b.dataset.pal) { run({ t: 'color.del', id: b.dataset.pal }, true); panel(); toast('저장한 색을 지웠습니다.'); } else if (b.dataset.id) lightMenu(b.dataset.id); else editGroup(b.dataset.g); }, 550); });
    // − + 를 누르고 있으면 이어서 바뀝니다.
    const rep = { n: 0 }; let repT; document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-step]'); clearInterval(repT); rep.n = 0; if (!b) return; const t0 = now(); repT = setInterval(() => { if (now() - t0 > 450) { rep.n++; nudge(+b.dataset.step); } }, 90); });
    for (const v of ['pointerup', 'pointercancel']) addEventListener(v, () => clearInterval(repT), true); addEventListener('blur', () => clearInterval(repT));
    document.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 12) clearTimeout(hold); });
    for (const v of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(v, () => clearTimeout(hold), true); document.addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || D.contains(b)) return; if (held) { held = false; return; } const d = b.dataset, t = b.closest('.tile');
      if (t) { const id = t.dataset.id; BR.haptic(); if (!many && b.classList.contains('pw') && hub.status(E.light(id)).s === 'lit') { hub.enforce(id); paint(); links(); } else if (!many && b.classList.contains('pw')) run({ t: 'set', start: true, map: { [id]: { on: !E.values[id].on } } }); else {
        // 이어서 두 번 누르면 다른 조명을 모두 해제하고 그 조명만 고릅니다.
        if (!many && tapped.id === id && now() - tapped.at < 320) { sel = new Set([id]); tapped = {}; } else { sel.has(id) ? sel.delete(id) : sel.add(id); tapped = { id, at: now() }; if (!many && !told && sel.size === 2) { told = true; toast('함께 조절합니다. 한 대만 고르려면 두 번 누르세요.'); } }
        tab = null; paint(); panel(); if (sel.has(id) && innerWidth < 820) requestAnimationFrame(() => t.scrollIntoView({ block: 'nearest' })); } }
      else if (d.m) MANY[d.m](); else if (d.v) go(d.v); else if (d.do) DO[d.do]();
      else if (d.g) { sel = new Set(b.getAttribute('aria-pressed') === 'true' ? [] : ids(d.g)); tab = null; paint(); panel(); }
      else if (d.tab) { tab = d.tab; panel(); if (!looked && $('#p-' + tab).classList.contains('idle')) { looked = true; toast('조명은 그대로입니다. 값을 바꾸면 적용됩니다.'); } } // 탭은 보기만 합니다. 촬영 중에 열어 봐도 빛이 바뀌지 않습니다
      else if (d.num) { const el = $('#' + d.num); form({ int: '밝기 (%)', cct: '색온도 (K)', gm: '그린(+) / 마젠타(−)', hue: '색상 (0~360°)', sat: '채도 (%)', speed: '효과 속도' }[d.num], `<div class="step"><button type="button" data-s="-1" aria-label="내리기">−</button><input id="q-num" type="text" inputmode="${d.num === 'gm' ? 'text' : 'decimal'}" aria-label="값" value="${esc(+el.value)}"><button type="button" data-s="1" aria-label="올리기">+</button></div>`, () => { const v = parseFloat($('#q-num').value.replace(',', '.')); if (!Number.isFinite(v)) { toast('숫자를 입력하세요.'); return false; } change(d.num, Math.min(+el.max, Math.max(+el.min, v)), true, ints()); }); $('#q-num').select(); const st = { cct: 100, gm: 10, speed: 5 }[d.num] || 1; for (const x of D.querySelectorAll('[data-s]')) x.onclick = () => { const v = Math.min(+el.max, Math.max(+el.min, (parseFloat($('#q-num').value) || 0) + st * x.dataset.s)); $('#q-num').value = v; change(d.num, v, true, ints()); }; }
      else if (d.k) apply(l => l.cct ? { cct: +d.k, mode: 'cct', ...plain(l) } : {}, true); else if (d.gel) apply(l => l.cct ? { cct: gel(E.values[l.id].cct, +d.gel), mode: 'cct', ...plain(l) } : {}, true);
      else if (d.h) { const [h, s] = d.h.split(',').map(Number); apply(l => l.color ? { hue: h, sat: s, mode: 'hsi', ...plain(l) } : {}, true); } else if (d.pal) { const x = E.palette.find(k => k.id === d.pal); if (x) apply(l => (x.mode === 'hsi' ? l.color : l.cct) ? { ...x, id: undefined, ...plain(l) } : {}, true); }
      else if ('fx' in d) { tab = 'fx'; apply({ fx: d.fx || null, ...(d.fx ? { on: true } : {}) }, true); }
      else if (d.prop) run({ t: 'plot.add', kind: d.prop, name: PROPS[d.prop], ...spot() }); else if (d.scene) { BR.haptic('medium'); tab = null; run({ t: 'scene.go', id: d.scene }); } else if (d.sedit) editScene(d.sedit); else if (d.cue) { BR.haptic('medium'); tab = null; run({ t: 'cue', by: +d.cue }); }
      else if (d.step) { if (rep.n) rep.n = 0; else nudge(+d.step); }
      else if (b.id === 'pwr') { BR.haptic(); const on = !picked().every(l => E.values[l.id].on); run({ t: 'set', start: true, map: Object.fromEntries([...sel].map(i => [i, { on }])) }); }
      else if (d.tedit) editTake(d.tedit);
      else if (b.id === 'black') { BR.haptic('heavy'); run({ t: 'blackout', v: !E.blackout }); } else if (b.id === 'undo') undo(); else if (b.id === 'clear') { sel.clear(); pick = null; tab = null; draw(); } else if (b.id === 'fold') $('#panel').classList.toggle('mini'); else if (b.id === 'etc') etc(); else if (b.id === 'add') discover(); else if (b.id === 'link') { const no = manual(); no.length ? menu('조명 연결', no.map(k => [BRANDS[k].label + ' 조명 고르기', () => reach(k)])) : care.now && care.now.type !== 'lost' ? careHelp(care.now) : manage(); } else if (b.id === 'proj') projects(); else if (b.id === 'map') go(view === 'plot' ? 'lights' : 'plot');
    });
  }
  // 아이패드 키보드: 스페이스 다음 씬, ← 이전 씬, ↑↓ 밝기, B 전체 OFF, 1~9 씬, Esc 선택 해제, ⌘Z 되돌리기, ⌘A 전체 선택
  function keys() {
    document.addEventListener('keydown', e => {
      if (!E || D.open || !$('#shield').hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return;
      const k = e.key, cmd = e.metaKey || e.ctrlKey; let hit = true;
      if (cmd && k.toLowerCase() === 'z') undo(); else if (cmd && k.toLowerCase() === 'a') { sel = new Set(ids('*')); tab = null; draw(); }
      else if (cmd || e.altKey) hit = false;
      else if (k === ' ' || k === 'ArrowRight') { if (!e.repeat) { tab = null; run({ t: 'cue', by: 1 }); } } else if (k === 'ArrowLeft') { if (!e.repeat) { tab = null; run({ t: 'cue', by: -1 }); } }
      else if ((k === 'ArrowUp' || k === 'ArrowDown') && sel.size) nudge((k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1), !e.repeat);
      else if (e.code === 'KeyB') { if (!e.repeat) run({ t: 'blackout', v: !E.blackout }); } else if (k === 'Escape') { many = false; sel.clear(); tab = null; draw(); }
      else if (/^[1-9]$/.test(k) && E.p.scenes[k - 1]) { if (!e.repeat) { tab = null; run({ t: 'scene.go', id: E.p.scenes[k - 1].id }); } } else hit = false;
      if (hit) { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
    });
  }
  // 조절판 손잡이: 잡고 끌면 손가락을 따라오고, 놓으면 펼침·접힘·닫힘(선택 해제) 중 가까운 곳에 섭니다. 조명 값은 바꾸지 않습니다.
  function grab() {
    const P = $('#panel'), F = $('#fold'), W = $('#who'); let d = null, moved = false, t;
    const fit = () => { if (view === 'plot') { zoom(Z.k, 0, 0); beams(); } }, rest = () => { clearTimeout(t); P.classList.remove('drag', 'land'); P.style.height = ''; };
    const down = e => {
      moved = false; if (e.button || d || e.target.closest('button') && e.target !== F || getComputedStyle(F).display === 'none') return; rest();
      const mini = P.classList.contains('mini'), now0 = P.offsetHeight; P.classList.toggle('mini'); const other = P.offsetHeight; P.classList.toggle('mini', mini);
      d = { id: e.pointerId, y: e.clientY, h: now0, at: now0, mini, small: mini ? now0 : other, full: mini ? other : now0, v: 0, ly: e.clientY, lt: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId);
    };
    const move = e => {
      if (!d || e.pointerId !== d.id) return; const dy = e.clientY - d.y; if (!moved) { if (Math.abs(dy) < 6) return; moved = true; P.classList.remove('mini'); P.classList.add('drag'); }
      const dt = e.timeStamp - d.lt; if (dt > 0) { d.v = d.v * .4 + (e.clientY - d.ly) / dt * .6; d.ly = e.clientY; d.lt = e.timeStamp; }
      const h = d.h - dy; d.at = Math.max(24, h > d.full ? d.full + (h - d.full) * .15 : h); P.style.height = d.at + 'px'; fit();
    };
    const up = e => {
      if (!d || e.pointerId !== d.id) return; const k = d; d = null; if (!moved) return; setTimeout(() => { moved = false; }); const v = e.type === 'pointercancel' || e.timeStamp - k.lt > 80 ? 0 : k.v, to = e.type === 'pointercancel' ? k.h : v > .3 ? (k.at > k.small + 4 ? k.small : 0) : v < -.3 ? k.full : k.at; // 튕기면 그 방향의 다음 자리로
      const shut = to < k.small * .55, mini = !shut && Math.abs(to - k.small) < Math.abs(to - k.full); BR.haptic();
      const end = () => { rest(); P.classList.toggle('mini', mini); if (shut) { P.classList.toggle('mini', k.mini); sel.clear(); pick = null; tab = null; } draw(); };
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) return end(); P.offsetHeight; P.classList.add('land'); P.style.height = (shut ? 0 : mini ? k.small : k.full) + 'px'; t = setTimeout(end, 250);
    };
    for (const x of [F, W]) { x.addEventListener('pointerdown', down); x.addEventListener('pointermove', move); for (const v of ['pointerup', 'pointercancel']) x.addEventListener(v, up); }
    F.addEventListener('click', e => { if (moved) e.stopPropagation(); }); // 끌고 나서 놓은 것은 누른 것으로 치지 않습니다
  }
  function shortcuts() { dialog(`<h2 data-shut>키보드 단축키</h2>${[['스페이스 또는 →', '다음 씬'], ['←', '이전 씬'], ['1 ~ 9', '해당 순서의 씬'], ['↑ ↓', '밝기 1%씩 (Shift와 함께 10%)'], ['B', '전체 OFF, 다시 ON'], ['Esc', '선택 해제'], ['⌘A', '모든 조명 선택'], ['⌘Z', '되돌리기']].map(([a, b]) => `<div class="li"><div>${b}</div><b>${a}</b></div>`).join('')}`); }
  function lock() { const s = $('#shield'), b = s.querySelector('button'); s.hidden = false; let t0 = 0, r; const step = () => { const p = Math.min(1, (now() - t0) / 900); b.style.setProperty('--p', p * 100 + '%'); if (p >= 1) { s.hidden = true; b.style.setProperty('--p', '0%'); BR.haptic('success'); } else r = requestAnimationFrame(step); }; b.onpointerdown = () => { t0 = now(); step(); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { cancelAnimationFrame(r); b.style.setProperty('--p', '0%'); }; }

  // ── 시작 ──
  let loop; async function start(s) {
    clearInterval(loop); E = new Engine(s); const nets = (s && s.networks) || {}; let bt = BR.bt;
    if (!BR.real) { for (const k in BRANDS) if (!nets[k]) nets[k] = LRMesh.Mesh.create(); bt = LRSim.stage(E, nets, { delay: 0, advert: 700 }); window.LRWorld = bt; ['b7c', 'pt15x'].forEach((m, i) => bt.add('new' + i, m)); }
    hub = new Hub(E, bt, { networks: nets, onSave: later, fast: !BR.real, onChange: v => { if (v) { later(); if (!active) draw(); else paint(); } else { links(); paint(); } } }); warm = new Warm(); window.LRApp = { E, hub, warm }; shape = ''; care = new Care(); hush();
    loop = setInterval(async () => { try { const f = E.frame(now()); out = f; await hub.tick(); watch(); if (E.animating && now() - last > 66) { last = now(); paint(); } else passing(); } catch (e) { console.error(e); broke(e); } }, 25); out = E.frame(now()); draw();
  }
  $('#undo').innerHTML = ic('undo'); $('#zoom [data-z="-1"]').innerHTML = ic('zout'); $('#zoom [data-z="1"]').innerHTML = ic('zin'); $('#map').innerHTML = ic('plot'); $('#etc').innerHTML = ic('more'); $('#pwr').innerHTML = ic('power'); $('#clear').innerHTML = ic('x'); $('#nav').innerHTML = [['lights', '조명'], ['scenes', '씬'], ['log', '기록'], ['tools', '더보기']].map(([k, n]) => `<button data-v="${k}">${ic(k === 'tools' ? 'more' : k)}<span>${n}</span></button>`).join('');
  if (innerHeight < 700 && innerWidth < 820) $('#panel').classList.add('mini');
  // 앱에서만: 아이패드 키보드가 뜨지 않으면 앱의 키보드를 띄웁니다.
  if (BR.native) LRKeys({ tap: () => BR.haptic() });
  sliders(); keys(); clicks(); grab(); plotEvents(); addEventListener('resize', () => E && (panel(), paint())); for (const v of ['pagehide', 'visibilitychange']) addEventListener(v, () => { if (dirty) store(); }); BR.on('update', heard); document.addEventListener('visibilitychange', lookout); setInterval(lookout, 60000); BR.on('background', () => { if (dirty) store(); });
  BR.load().then(s => { cloud.restore(s && s.account); daily = Days.restore(s && s.daily); if (daily && (!cloud.user || daily.uid !== cloud.user.uid)) daily = null; follow = Shoot.restore(cloud, s && s.follow, now()); return start(s || (BR.real ? null : sample())); }).then(() => { if (!BR.real && E.light('n1')) { sel = new Set(['n1', 'n2'].filter(i => E.light(i))); draw(); } vouch(); BR.ready(); setTimeout(lookout, 3000); }).catch(e => {
    // 저장 내용을 읽지 못했을 때 빈 상태로 시작하면 조명 키를 덮어쓰므로 멈추고 알립니다.
    jot('오류', Log.why(e)); const stop = () => { D.dataset.hold = 1; D.innerHTML = '<h2>저장된 내용을 열 수 없습니다</h2><p>조명 키를 지키기 위해 아무것도 바꾸지 않았습니다. 앱을 완전히 닫았다가 다시 열어 보세요.</p><p id="q-why"></p><div class="act"><button data-say>문제 보내기</button></div>'; $('#q-why').textContent = e.message; D.querySelector('[data-say]').onclick = () => complain(stop); if (!D.open) D.showModal(); }; stop();
  });
})();
