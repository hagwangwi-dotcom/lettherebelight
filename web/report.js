// 문제 보내기: 최근 오류를 모아 두고, 보낼 글을 만듭니다. 조명 키와 로그인 정보, 이름은 넣지 않습니다. 화면과 통신을 모릅니다.
(function (root) {
  'use strict';
  const MAX = 40, two = n => String(n).padStart(2, '0'), clock = t => { const d = new Date(t); return `${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
  // 저장 내용에서 밖으로 나가면 안 되는 글자를 모두 모읍니다. 새 항목이 생겨도 이름에 key, refresh 등이 들면 걸립니다.
  function secrets(o, out = new Set(), k = '') {
    if (typeof o === 'string') { if (o.length > 3 && /key|refresh|token|uid|email|password/i.test(k)) out.add(o); } else if (o && typeof o === 'object') for (const [n, v] of Object.entries(o)) secrets(v, out, Array.isArray(o) ? k : n);
    return out;
  }
  function names(o, out = new Set()) { if (o && typeof o === 'object') for (const [n, v] of Object.entries(o)) { if ((n === 'name' || n === 'note') && typeof v === 'string' && v.trim().length > 1) out.add(v.trim()); else names(v, out); } return out; }
  // 목록에 있는 글자를 먼저 지우고, 목록에 없더라도 키나 이메일처럼 생긴 것은 모두 지웁니다.
  function scrub(text, state) {
    const long = s => [...s].sort((a, b) => b.length - a.length); let t = String(text);
    for (const s of long(secrets(state))) t = t.split(s).join('(지움)'); for (const s of long(names(state))) t = t.split(s).join('(이름)');
    return t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '(이메일)').replace(/[0-9a-f]{32,}/gi, '(긴 값)').replace(/[\w-]{40,}/g, '(긴 값)').replace(/([?&](?:key|token|code)=)[^&\s]+/gi, '$1(지움)');
  }
  class Log {
    constructor(old) { this.list = (Array.isArray(old) ? old : []).filter(x => x && typeof x.m === 'string' && Number.isFinite(x.t)).slice(-MAX); }
    // 같은 일이 되풀이되면 횟수만 셉니다.
    add(kind, m, t) { m = String(m).slice(0, 300); const p = this.list[this.list.length - 1]; if (p && p.k === kind && p.m === m) { p.n = (p.n || 1) + 1; p.t = t; return false; } const fresh = !this.list.some(x => x.k === kind && x.m === m); this.list.push({ k: kind, m, t }); if (this.list.length > MAX) this.list.shift(); return fresh; }
    // Error에서 이유와 처음 위치 두 곳만
    static why(e) { if (!e || typeof e !== 'object') return String(e); const at = String(e.stack || '').split('\n').filter(l => /:\d+:\d+/.test(l)).slice(0, 2).map(l => l.trim().replace(/(?:https?|file|about|blob):\S*\/(?=[^/\s]*:\d+:\d+)/g, '')).join(' < '); return `${e.name || '오류'}: ${e.message || ''}${at ? ' @ ' + at : ''}`; }
    lines() { return this.list.map(x => `${clock(x.t)} ${x.k} ${x.m}${x.n > 1 ? ` ×${x.n}` : ''}`); }
  }
  // o: { said, facts: [[이름, 값]], lights: [글], log, state(저장 내용) }. 사용자가 적은 말은 키와 이메일만 지우고 그대로 둡니다.
  function write(o) {
    const part = (h, L) => L.length ? `\n── ${h} ──\n${L.join('\n')}` : '';
    const said = scrub(o.said.trim(), { ...o.state, projects: null, lights: (o.state && o.state.lights || []).map(l => ({ node: l.node })), palette: null, circuits: null }), body = scrub(`── 기기 ──\n${o.facts.map(([k, v]) => `${k}: ${v}`).join('\n')}${part('조명', o.lights)}${part('최근 기록', o.log)}`, o.state);
    return { said, body, text: `조명 리모컨 문제 보고\n\n[무엇이 안 됐나요]\n${said || '(적지 않음)'}\n\n${body}` };
  }
  const api = { Log, write, scrub };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRReport = api;
})(typeof self !== 'undefined' ? self : this);
