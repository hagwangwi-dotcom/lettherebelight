// 시험용 BLOCKING 서버. Firebase의 로그인과 Firestore 응답 모양을 흉내 냅니다.
module.exports = () => {
  const enc = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: '' + v } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  const doc = (path, o) => ({ name: 'projects/x/databases/(default)/documents/' + path, fields: enc(o).mapValue.fields });
  const PJ = { p1: { name: '단편 막차' }, p2: { name: '광고 <b>촬영</b>', type: 'plan' }, p3: { name: '지우는 중', deleting: true } };
  // 일촬표의 1일차는 오늘, 2일차는 내일
  const ymd = n => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, s_ = { d1: ymd(0), d2: ymd(1) }, day = JSON.stringify;
  const COL = {
    'projects/p1/scenes': [['s2', { name: '복도', order: 2 }], ['s1', { name: '거실', order: 1, info: { no: '12', loc: '세트 A' } }], ['s3', { name: '침실', order: 3 }], ['sd', { name: '지움', order: 0, del: 1 }], ['lo', { name: '로케', loc: true, locName: '세트 a' }]],
    'projects/p1/scenes/s1/items': [['l1', { type: 'light', x: 0, y: 100, rot: 20, label: '창문 키', lt: { m: 'CCT', k: '5600K', d: 70 } }], ['a1', { type: 'person', x: 200, y: 120, label: '지우' }], ['c1', { type: 'cam', x: 210, y: 300, rot: -90, label: 'A캠' }], ['l2', { type: 'light', x: 400.5, y: 80, rot: 150, label: '배경 벽', lt: { m: 'HSI', h: 218, s: 78, d: 45 } }]],
    'projects/p1/scenes/s1/walls': [['w1', { x1: 0, y1: 0, x2: 420, y2: 0 }], ['w2', { x1: 420, y1: 0, x2: 420, y2: 320, th: 12 }], ['w3', { x1: 420, y1: 320, x2: 0, y2: 320 }], ['w4', { x1: 0, y1: 320, x2: 0, y2: 0 }]], 'projects/p1/scenes/lo/items': [['t1', { type: 'sofa', x: 260, y: 200, label: '소파' }], ['f1', { type: 'floor', x: 210, y: 160, ln: 420, wd: 320, z: -5 }], ['d1', { type: 'door', x: 60, y: 320 }], ['n1', { type: 'win', x: 300, y: 0, ln: 90 }], ['h1', { type: 'chair', x: 330, y: 200, rot: 90, s: 1.5, fx: -1 }], ['m1', { type: 'dolly', x: 120, y: 280, path: [{ x: 120, y: 280 }, { x: 330, y: 280 }] }]], 'projects/p1/scenes/lo/walls': [],
    'projects/p1/run/d1/tset': [['u9_조명', { uid: 'u9', team: '조명', ts: 2, vals: { r3: { kel: '3200', memo: '커튼 뒤 <b>젤</b>' } } }], ['u8_촬영', { uid: 'u8', team: '촬영', ts: 3, vals: { r3: { lens: '35' } } }]],
    'projects/p1/finalsched': [['d2', { d: day({ day: 2, date: s_.d2, start: '09:00', rows: [{ type: 'shoot', sc: '2', sn: '1', min: 60, scene: 's2' }] }) }], ['d1', { d: day({ day: 1, date: s_.d1, name: '거실 <i>촬영</i>', call: '06:30', start: '00:00', sunset: '17:24', weather: '맑음', hospital: '예시병원 02-000-0000', addr: '비밀 주소', rows: [{ id: 'r0', type: 'move', from: '집합', to: '세트 A', min: 0 }, { id: 'r1', type: 'shoot', scene: 's1', sc: '12', sn: '1', place: '세트 A', desc: '지우 <b>등장</b>', cast: '배우이름', min: 1440 }, { id: 'r2', type: 'meal', min: 10 }, { id: 'r3', type: 'shoot', scene: 'gone', sc: '#12', sn: '12-2', min: 10 }, { id: 'r4', type: 'setup', scene: 'gone', sc: '99', sn: '3', min: 5 }] }) }], ['bad', { d: '{깨짐' }]],
    'projects/p1/scenes/s2/items': [['x1', { type: 'chair', x: 1, y: 1 }]], 'projects/p1/scenes/s2/walls': [], 'projects/p1/scenes/s3/items': [['z1', { type: 'light', x: 0, y: 0, label: '창문 키', lt: { m: 'CCT', k: '3200K', d: 20 } }]], 'projects/p1/scenes/s3/walls': [], 'projects/p2/scenes': [['q1', { name: '도면', order: 1 }], ['q2', { name: '둘', order: 2 }]], 'projects/p2/scenes/q1/items': [['l9', { type: 'light', x: 5, y: 5, label: 'Key' }]], 'projects/p2/scenes/q1/walls': []
  };
  const s = { log: [], down: false, id: 1, refresh: 'REFRESH-secret-1', expire() { s.id++; }, revoke() { s.id++; s.refresh = 'gone'; } }, err = (status, message, st) => [status, { error: { code: status, message, status: st } }];
  s.answer = (url, method, headers, body) => {
    s.log.push({ url, method });
    if (s.nopw && /accounts:/.test(url) && !/sendOobCode/.test(url)) return err(400, 'PASSWORD_LOGIN_DISABLED'); if (/resetPassword/.test(url)) return err(400, 'INVALID_OOB_CODE');
    if (/signInWithPassword/.test(url)) { const b = JSON.parse(body); return b.password === 'right' ? [200, { localId: 'u1', email: b.email, idToken: 'id' + s.id, refreshToken: s.refresh, expiresIn: '3600' }] : err(400, 'INVALID_LOGIN_CREDENTIALS'); }
    if (/sendOobCode/.test(url)) return JSON.parse(body).email.startsWith('none') ? err(400, 'EMAIL_NOT_FOUND') : [200, { email: 'x' }];
    if (/\/token/.test(url)) return new URLSearchParams(body).get('refresh_token') === s.refresh ? [200, { id_token: 'id' + s.id, refresh_token: s.refresh, expires_in: '3600' }] : err(400, 'INVALID_REFRESH_TOKEN');
    if (headers.authorization !== 'Bearer id' + s.id) return err(401, 'Missing or invalid authentication.', 'UNAUTHENTICATED');
    if (/:commit$/.test(url)) { if (s.noreport) return err(403, 'Missing or insufficient permissions.', 'PERMISSION_DENIED'); (s.reports = s.reports || []).push(JSON.parse(body).writes[0]); return [200, { writeResults: [{}] }]; }
    if (/:runQuery$/.test(url)) return [200, [...Object.entries(PJ).map(([id, o]) => ({ document: doc('projects/' + id, o) })), { readTime: 'x' }]];
    const u = new URL(url), path = decodeURIComponent(u.pathname.split('/documents/')[1]), all = COL[path], from = +u.searchParams.get('pageToken') || 0, up = path.replace(/\/[^/]*$/, ''), last = path.slice(up.length + 1); if (/\/(run|finalsched)$/.test(up)) { const one = up.endsWith('run') ? s.run && last === 'd1' && [last, s.run] : COL[up].find(x => x[0] === last); return one ? [200, doc(path, one[1])] : err(404, 'Document not found.', 'NOT_FOUND'); } if (!all) return err(403, 'Missing or insufficient permissions.', 'PERMISSION_DENIED');
    return [200, { documents: all.slice(from, from + 3).map(([id, o]) => doc(path + '/' + id, o)), ...(from + 3 < all.length ? { nextPageToken: '' + (from + 3) } : {}) }];
  };
  s.fetch = async (url, o = {}) => { if (s.down) throw new TypeError('Failed to fetch'); const [status, j] = s.answer(url, o.method || 'GET', o.headers || {}, o.body); return { ok: status < 400, status, json: async () => j }; };
  // 화면 시험: 구글 서버로 가는 요청을 여기서 답합니다(p는 페이지나 컨텍스트).
  s.serve = p => p.route(/googleapis\.com/, r => {
    const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); if (s.down) return r.abort(); const [status, j] = s.answer(q.url(), q.method(), q.headers(), q.postData()); return r.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(j) });
  });
  s.signin = async p => { await p.waitForSelector('#q-mail'); await p.fill('#q-mail', 'a@b.co'); await p.fill('#q-pw', 'right'); await p.click('dialog .go'); await p.waitForFunction(() => !document.querySelector('dialog').open); };
  return s;
};
