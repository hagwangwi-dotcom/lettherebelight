// BLOCKING에서 최종 저장한 일촬표(일일촬영계획표)를 읽어 정리합니다. 읽기만 하고, 화면과 통신은 모릅니다.
// 줄의 모양은 BLOCKING public/index.html의 schOut, 샷 번호는 shoot.html의 label, 시각은 planTimes와 같습니다.
(function (root) {
  'use strict';
  const TYPES = { shoot: '촬영', setup: '세팅', move: '이동', meal: '식사', rest: '휴식', etc: '기타' };
  const text = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/\s+/g, ' ').trim().slice(0, n), clock = v => /^\d{1,2}:\d{2}$/.test(text(v, 5)) ? text(v, 5) : '';
  const by = (a, b) => a.date.localeCompare(b.date) || a.day - b.day, list = v => (Array.isArray(v) ? v : []).filter(o => o && typeof o === 'object');
  const isShot = r => r.type === 'shoot' || r.type === 'setup';

  // 주소와 병원 연락처, 배우 이름은 이 앱에 필요 없으므로 받아도 남기지 않습니다.
  function clean(id, o) {
    return { id: text(id, 60), name: text(o.name, 40), date: /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : '', day: Math.max(0, Math.round(+o.day)) || 0, call: clock(o.call), start: clock(o.start), note: text(o.note, 300), sunrise: clock(o.sunrise), sunset: clock(o.sunset), weather: text(o.weather, 40),
      rows: list(o.rows).slice(0, 150).map(r => ({ id: text(r.id, 60), shot: text(r.shot, 60), type: Object.hasOwn(TYPES, r.type) ? r.type : r.type ? 'etc' : 'shoot', scene: text(r.scene, 60), sc: text(r.sc, 12), sn: text(r.sn, 16), place: text(r.place, 60), desc: text(r.desc, 200), note: text(r.note, 200), min: Math.min(1440, Math.max(0, +r.min || 0)), ...(r.type === 'move' ? { from: text(r.from, 60), to: text(r.to, 60) } : {}) })) };
  }
  // 서버 문서({ id, d: JSON 글 })를 날짜 순서로. 망가진 문서 하나 때문에 나머지를 버리지 않습니다.
  const read = docs => list(docs).flatMap(q => { try { const o = JSON.parse(q.d); return o && typeof o === 'object' ? [clean(q.id, o)] : []; } catch { return []; } }).sort(by);

  const at = (d, t) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.date), c = t.split(':'); return m && t ? new Date(+m[1], m[2] - 1, +m[3], +c[0], +c[1]).getTime() : null; };
  // 줄마다 [시작, 끝]. 시작 시각이나 날짜가 없으면 null
  function times(d) { let t = at(d, d.start || d.call); return t == null ? null : d.rows.map(r => { const a = t; t += r.min * 60000; return [a, t]; }); }
  const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  // 처음 보여 줄 날: 지금 찍는 중인 날(자정을 넘긴 밤 촬영 포함) → 오늘 → 가장 가까운 다음 날 → 마지막 날
  function pick(days, now) {
    const on = days.find(d => { const t = times(d); return t && t.length && now >= t[0][0] && now < t[t.length - 1][1]; }), day = ymd(now);
    return on || days.find(d => d.date === day) || days.find(d => d.date > day) || days[days.length - 1] || null;
  }
  // 예정 시각으로 지금 줄. 실제 진행이 아닙니다.
  const current = (d, now) => (times(d) || []).findIndex(([a, b]) => now >= a && now < b);
  function label(r, i) { if (!isShot(r)) return TYPES[r.type]; const n = r.sn || String(i + 1); return n.includes('-') ? '#' + n.replace(/^#/, '') : r.sc ? `#${r.sc}-${n}` : '#' + n; }
  // 줄의 씬. 이어진 씬이 없거나 지워졌으면 BLOCKING처럼 씬 번호로 찾습니다.
  const key = v => String(v == null ? '' : v).trim().toLowerCase().replace(/^#/, '');
  const scene = (r, S) => S.find(s => r.scene && s.id === r.scene) || (key(r.sc) ? S.find(s => key(s.no) === key(r.sc)) : null) || null;
  // 인터넷이 없을 때 볼 것만 남깁니다: 어제부터 다섯 날. 지난 일정뿐이면 마지막 다섯 날
  function keep(days, now) { const y = ymd(now - 86400000), next = days.filter(d => d.date >= y); return next.length ? next.slice(0, 5) : days.slice(-5); }
  // 기기에 저장했던 것. 모양이 다르면 버립니다.
  function restore(o) { return o && typeof o === 'object' && typeof o.uid === 'string' && o.project && typeof o.project.id === 'string' && +o.at ? { uid: o.uid, at: +o.at, project: { id: o.project.id, name: text(o.project.name, 80), type: text(o.project.type, 12) }, days: list(o.days).map(d => clean(d.id, d)) } : null; }

  const api = { read, times, pick, current, label, scene, keep, restore, isShot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRDays = api;
})(typeof self !== 'undefined' ? self : this);
