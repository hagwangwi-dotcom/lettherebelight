// BLOCKING 계정으로 로그인해 도면을 읽어 옵니다. 쓰는 것은 사용자가 '문제 보내기'를 눌렀을 때의 보고 하나뿐이고, 조명 키는 보내지 않습니다.
// 비밀번호는 저장하지 않고, 로그인 유지에 쓰는 값(refresh)만 기기에 둡니다. 백업 파일에는 넣지 않습니다.
(function (root) {
  'use strict';
  // BLOCKING 웹 화면에 그대로 공개된 식별 값입니다. 데이터는 BLOCKING의 firestore.rules가 지킵니다.
  const HOSTS = { key: 'AIzaSyAc8Z2w0_U_7bn3O2qED6RoXfUZU2z_6KQ', auth: 'https://identitytoolkit.googleapis.com/v1/', token: 'https://securetoken.googleapis.com/v1/token', data: 'https://firestore.googleapis.com/v1/projects/movieplan-780c8/databases/(default)/documents' };
  const SAY = [
    [/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/, '이메일이나 비밀번호가 맞지 않습니다. 구글로 가입했다면 아래에서 비밀번호를 먼저 만드세요.'], [/INVALID_EMAIL|MISSING_EMAIL/, '이메일 주소를 확인하세요.'], [/MISSING_PASSWORD/, '비밀번호를 입력하세요.'],
    [/PASSWORD_LOGIN_DISABLED|OPERATION_NOT_ALLOWED/, 'BLOCKING에서 이메일·비밀번호 로그인이 꺼져 있습니다. 관리자가 Firebase 콘솔의 로그인 방법에서 켜야 합니다.'],
    [/USER_DISABLED/, '사용이 중지된 계정입니다.'], [/TOO_MANY_ATTEMPTS|RESET_PASSWORD_EXCEED/, '여러 번 시도해 잠시 막혔습니다. 몇 분 뒤 다시 하세요.'], [/PERMISSION_DENIED/, '이 프로젝트를 볼 권한이 없습니다. BLOCKING에서 멤버인지 확인하세요.'], [/NOT_FOUND/, 'BLOCKING에서 지워진 도면입니다.'], [/RESOURCE_EXHAUSTED/, 'BLOCKING 서버가 붐빕니다. 잠시 뒤 다시 하세요.']
  ];
  const GONE = /TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED|UNAUTHENTICATED/;
  const plain = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? +v.doubleValue : 'booleanValue' in v ? v.booleanValue : v.mapValue ? fields(v.mapValue.fields) : v.arrayValue ? (v.arrayValue.values || []).map(plain) : null;
  const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, plain(v)])), doc = d => ({ ...fields(d.fields), id: d.name.split('/').pop() });
  const str = v => typeof v === 'string' ? v : '', by = f => (a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0);

  class Cloud {
    constructor(o = {}) { this.at = { ...HOSTS, ...o.hosts }; this.fetch = o.fetch || ((...a) => fetch(...a)); this.changed = o.onChange || (() => {}); this.user = null; this.pass = null; }
    save() { return this.user && { ...this.user }; }
    restore(s) { this.pass = null; this.user = s && ['uid', 'email', 'refresh'].every(k => typeof s[k] === 'string' && s[k]) ? { uid: s.uid, email: s.email, refresh: s.refresh, ...(s.last && typeof s.last.id === 'string' ? { last: { id: s.last.id, name: str(s.last.name), type: str(s.last.type) } } : {}) } : null; }
    // 마지막에 연 작품. 다음에는 그 도면 목록부터 엽니다. 로그아웃하면 함께 지워집니다.
    recall(p) { const u = this.user; if (!u || (u.last && u.last.id) === (p && p.id)) return; if (p) u.last = { id: p.id, name: p.name, type: p.type }; else delete u.last; this.changed(); }
    async ask(url, o = {}) {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000); let r, j;
      try { r = await this.fetch(url, { ...o, signal: stop.signal }); j = await r.json().catch(() => null); } catch { throw new Error('BLOCKING에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); } finally { clearTimeout(t); }
      const bad = Array.isArray(j) ? (j[0] || {}).error : j && j.error; if (r.ok && !bad && j) return j;
      const code = bad ? `${bad.status || ''} ${bad.message || bad}` : '', e = new Error((SAY.find(([k]) => k.test(code)) || [0, 'BLOCKING에서 답을 받지 못했습니다. 잠시 뒤 다시 하세요.'])[1]); e.code = code; e.http = r.status; throw e;
    }
    post(url, body) { return this.ask(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
    async login(email, password) {
      const r = await this.post(`${this.at.auth}accounts:signInWithPassword?key=${this.at.key}`, { email: email.trim(), password, returnSecureToken: true });
      this.user = { uid: r.localId, email: r.email || email.trim(), refresh: r.refreshToken }; this.keep(r.idToken, r.expiresIn); this.changed();
    }
    // 비밀번호 만들기와 재설정. 구글로 가입한 계정도 이 메일로 비밀번호를 더할 수 있습니다.
    async reset(email) {
      // 비밀번호 로그인이 꺼져 있어도 메일은 가고, 그 링크는 "만료됨"으로만 나옵니다. 없는 코드로 먼저 물어 꺼져 있으면 보내지 않습니다.
      try { await this.post(`${this.at.auth}accounts:resetPassword?key=${this.at.key}`, { oobCode: 'check' }); } catch (e) { if (/PASSWORD_LOGIN_DISABLED|OPERATION_NOT_ALLOWED/.test(e.code)) throw e; }
      try { await this.post(`${this.at.auth}accounts:sendOobCode?key=${this.at.key}`, { requestType: 'PASSWORD_RESET', email: email.trim() }); } catch (e) { if (!/EMAIL_NOT_FOUND/.test(e.code)) throw e; }
    }
    logout() { this.user = this.pass = null; this.changed(); }
    keep(id, sec) { this.pass = { id, until: Date.now() + (+sec || 3600) * 1000 - 60000 }; }
    async pass_() {
      if (!this.user) throw Object.assign(new Error('BLOCKING에 로그인하세요.'), { out: true }); if (this.pass && Date.now() < this.pass.until) return this.pass.id; const u = this.user;
      this.wait = this.wait || (async () => {
        try { const r = await this.ask(`${this.at.token}?key=${this.at.key}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(u.refresh)}` }); if (this.user === u) { if (r.refresh_token && r.refresh_token !== u.refresh) { u.refresh = r.refresh_token; this.changed(); } this.keep(r.id_token, r.expires_in); } return r.id_token; }
        catch (e) { throw this.gone(e, u); }
      })().finally(() => { this.wait = null; });
      return this.wait;
    }
    // 비밀번호를 바꿨거나 계정이 지워지면 다시 로그인해야 합니다. 인터넷이 끊긴 것만으로는 로그아웃하지 않습니다.
    gone(e, u) { if (!GONE.test(e.code || '')) return e; if (this.user === u && !this.quiet) this.logout(); return Object.assign(new Error('로그인이 풀렸습니다. 다시 로그인하세요.'), { out: true }); }
    async read(path, body, again) {
      const u = this.user, id = await this.pass_(), headers = { authorization: 'Bearer ' + id, ...(body ? { 'content-type': 'application/json' } : {}) };
      try { return await this.ask(this.at.data + path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers }); }
      catch (e) { if (e.http === 401 && !again) { this.pass = null; return this.read(path, body, true); } throw e.http === 401 ? this.gone(e, u) : e; }
    }
    // 문제 보고. 새 문서만 만듭니다. 필드는 BLOCKING firestore.rules의 rcreports와 같아야 합니다.
    async report(id, o) {
      const s = v => ({ stringValue: v }), at = this.at.data.replace(/^.*\/v1\//, ''); await this.pass_(); const u = this.user; if (!u) throw Object.assign(new Error('BLOCKING에 로그인하세요.'), { out: true });
      try { await this.read(':commit', { writes: [{ update: { name: `${at}/rcreports/${id}`, fields: { uid: s(u.uid), ver: { integerValue: String(o.ver) }, said: s(o.said.slice(0, 1000)), body: s(o.body.slice(0, 30000)), done: { booleanValue: false } } }, updateTransforms: [{ fieldPath: 'ts', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }); }
      catch (e) { if (/ALREADY_EXISTS/.test(e.code || '')) return; throw e; } // 답만 못 받고 이미 들어간 것
    }
    async list(path, only) {
      const all = []; let next = '';
      do { const r = await this.read(`/${path}?pageSize=300${(only || []).map(f => '&mask.fieldPaths=' + f).join('')}${next && '&pageToken=' + encodeURIComponent(next)}`); all.push(...(r.documents || []).map(doc)); next = r.nextPageToken; } while (next);
      return all;
    }
    async projects() {
      const u = this.user, r = await this.read(':runQuery', { structuredQuery: { select: { fields: ['name', 'type', 'deleting'].map(fieldPath => ({ fieldPath })) }, from: [{ collectionId: 'projects' }], where: { fieldFilter: { field: { fieldPath: 'uids' }, op: 'ARRAY_CONTAINS', value: { stringValue: u ? u.uid : '' } } } } });
      return r.filter(x => x.document).map(x => doc(x.document)).filter(p => !p.deleting).map(p => ({ id: p.id, name: str(p.name) || '이름 없는 프로젝트', type: str(p.type) })).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
    }
    // BLOCKING 화면과 같은 순서와 조건: 지운 씬과 로케이션 도면은 빼고, 도면 프로젝트는 첫 씬만
    async scenes(p) {
      const all = (await this.list(`projects/${encodeURIComponent(p.id)}/scenes`, ['name', 'info', 'order', 'loc', 'locName', 'del'])).sort(by(s => +s.order || 0)), own = all.filter(s => !s.loc && !s.del), key = v => String(v || '').trim().toLowerCase();
      return (p.type === 'plan' ? own.slice(0, 1) : own).map(s => { const i = s.info && typeof s.info === 'object' ? s.info : {}, base = key(i.loc) && all.find(q => q.loc && key(q.locName) === key(i.loc)); return { id: s.id, name: str(s.name) || 'Scene', no: String(i.no || ''), loc: str(i.loc), base: base ? base.id : null }; });
    }
    // 최종 저장한 일촬표. 작성 중인 것(sched)은 읽지 않습니다. 정리는 days.js의 read가 합니다.
    days(p) { return this.list(`projects/${encodeURIComponent(p.id)}/finalsched`, ['d']); }
    // 촬영 모드. 진행 상태(run), 그날의 최종 일촬표, 팀이 적은 세팅값. 아직 시작하지 않았으면 문서가 없습니다.
    // 촬영 중에 되풀이해 묻는 것이라, 로그인이 풀렸다는 답을 받아도 여기서는 로그아웃하지 않습니다. 조작을 막지 않으려는 것이고, 다음에 앱을 켤 때 vouch가 확인합니다.
    async soft(work) { this.quiet = (this.quiet || 0) + 1; try { return await work(); } catch (e) { if (/NOT_FOUND/.test(e.code || '') && !/USER/.test(e.code)) return null; throw e; } finally { this.quiet--; } }
    async one(path, only) { return doc(await this.read(`/${path}?${only.map(f => 'mask.fieldPaths=' + f).join('&')}`)); }
    async run(p, id) { return await this.soft(() => this.one(`projects/${encodeURIComponent(p.id)}/run/${encodeURIComponent(id)}`, ['cur', 'rec'])) || {}; }
    day(p, id) { return this.soft(() => this.one(`projects/${encodeURIComponent(p.id)}/finalsched/${encodeURIComponent(id)}`, ['d'])); }
    async notes(p, id) { return await this.soft(() => this.list(`projects/${encodeURIComponent(p.id)}/run/${encodeURIComponent(id)}/tset`, ['team', 'vals', 'ts'])) || []; }
    async plan(p, s) {
      const get = id => Promise.all(['items', 'walls'].map(k => this.list(`projects/${encodeURIComponent(p.id)}/scenes/${encodeURIComponent(id)}/${k}`))), [[items, walls], [bi, bw]] = await Promise.all([get(s.id), s.base ? get(s.base).catch(() => [[], []]) : [[], []]]);
      return { project: p, scene: s, items: items.concat(bi.map(i => ({ ...i, id: 'b~' + i.id }))), walls: walls.concat(bw) };
    }
  }
  const api = { Cloud };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRCloud = api;
})(typeof self !== 'undefined' ? self : this);
