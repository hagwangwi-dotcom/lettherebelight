// BLOCKING 촬영 모드의 '지금 샷'을 따라가며 샷마다 조명 세팅을 찾아 줍니다. 읽기만 하고, 조명을 바꾸지 않습니다. 화면은 모릅니다.
(function (root) {
  'use strict';
  const Days = typeof module !== 'undefined' && module.exports ? require('./days.js') : root.LRDays, Plan = typeof module !== 'undefined' && module.exports ? require('./plan.js') : root.LRPlan;
  // 묻는 간격. 물을 때마다 BLOCKING 서버의 읽기 횟수를 쓰므로 오래 그대로면 늦춥니다.
  const FAST = 10000, SLOW = 30000, IDLE = 20 * 60000, DEEP = 120000, STALE = 36 * 3600000;
  const key = r => r.shot || r.id || '';

  // 일촬표와 진행 상태로 지금 줄과 다음 샷을 정합니다. 줄 번호 계산은 shoot.html의 cur와 같습니다.
  function place(day, run) {
    const R = day.rows, i = Math.min(Math.max(0, Math.floor(+run.cur) || 0), Math.max(0, R.length - 1)), row = R[i] || null, j = R.findIndex((x, k) => k > i && Days.isShot(x));
    return { i, row, label: row ? Days.label(row, i) : '', rec: !!(row && run.rec && run.rec === row.id), next: j < 0 ? null : R[j], nextLabel: j < 0 ? '' : Days.label(R[j], j) };
  }
  // 샷의 세팅: 이 샷에 저장한 것이 먼저, 없으면 씬 도면의 값. 도면 값은 도면에 연결한 조명만 봅니다(only).
  function target(projects, pid, r) {
    const o = r && r.scene ? projects.find(q => q.plan && q.plan.src === Plan.check(pid + '/' + r.scene)) : null; if (!o) return null; const k = key(r), own = k ? o.scenes.find(s => s.shot === k) : null, base = own || o.scenes.find(s => s.id === o.plan.scene) || null;
    return { project: o, own: !!own, scene: base, only: own || !base ? null : Object.values(o.plan.map) };
  }
  // 바꿔야 할 조명. from은 지금 값, to는 target. describe는 엔진의 것
  function diff(e, from, t) {
    if (!t || !t.scene) return []; return e.lights.filter(l => t.scene.values[l.id] && (!t.only || t.only.includes(l.id))).map(l => ({ id: l.id, name: l.name, a: from[l.id] ? e.describe(l, from[l.id]) : '', b: e.describe(l, t.scene.values[l.id]) })).filter(x => x.a !== x.b);
  }
  // 조명팀이 촬영 모드에 적은 세팅값(색온도, 광량, 메모)
  function note(docs, r) {
    const o = {}; for (const x of (docs || []).filter(x => x && x.team === '조명' && x.vals && typeof x.vals === 'object' && x.vals[r.id]).sort((a, b) => (+a.ts || 0) - (+b.ts || 0))) Object.assign(o, x.vals[r.id]);
    const s = v => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, 60); return [s(o.kel) && s(o.kel).replace(/k$/i, '') + 'K', s(o.lux) && '광량 ' + s(o.lux), s(o.memo)].filter(Boolean).join(' · ');
  }

  class Follow {
    constructor(cloud, o) { this.cloud = cloud; this.uid = o.uid; this.project = o.project; this.day = o.day; this.run = o.run || {}; this.at = o.at || 0; this.seen = o.seen || ''; this.notes = []; this.S = null; this.asked = -1e15; this.deep = -1e15; this.moved = 0; this.busy = false; this.error = ''; this.out = false; }
    save() { const { uid, project, day, run, at, seen } = this; return { uid, project, day, run, at, seen }; }
    get now() { return place(this.day, this.run); }
    get old() { return !!this.error; }
    due(t) { return !this.busy && !this.out && t - this.asked >= (this.moved && t - this.moved > IDLE ? SLOW : FAST); }
    // 진행을 묻습니다. 지금 샷이 바뀌었으면 true. 줄 번호는 최종 저장본 기준이라 샷이 바뀌면 일촬표도 함께 새로 받습니다.
    async ask(t) {
      this.busy = true; this.asked = t; const p = this.project, id = this.day.id;
      try {
        const run = await this.cloud.run(p, id), turn = (+run.cur || 0) !== (+this.run.cur || 0) || !this.at; let day = this.day, notes = this.notes;
        if (turn || t - this.deep >= DEEP) {
          const [d, n] = await Promise.all([this.cloud.day(p, id), this.cloud.notes(p, id).catch(() => notes)]); notes = n; if (d) day = Days.read([d])[0] || day;
          if (day.rows.some(r => r.sc || r.scene) && (!this.S || day.rows.some(r => r.scene && !this.S.some(s => s.id === r.scene)))) this.S = await this.cloud.scenes(p);
          if (this.S) day = { ...day, rows: day.rows.map(r => { const s = Days.scene(r, this.S); return { ...r, scene: s ? s.id : '' }; }) }; this.deep = t;
        }
        this.day = day; this.notes = notes; this.run = { cur: +run.cur || 0, rec: typeof run.rec === 'string' ? run.rec : '' }; this.at = t; this.error = ''; const q = this.now, k = q.row ? key(q.row) || String(q.i) : '', first = !this.seen, turned = k !== this.seen; this.seen = k; if (turned || !this.moved) this.moved = t; return turned && !first;
      } catch (e) { this.error = e.message; this.out = !!e.out; return false; } finally { this.busy = false; }
    }
  }
  // 어제보다 오래된 촬영일은 이어서 따라가지 않습니다.
  function restore(cloud, o, t) {
    if (!o || typeof o !== 'object' || !o.day || !o.project || typeof o.project.id !== 'string' || !cloud.user || o.uid !== cloud.user.uid) return null; const day = Days.read([{ id: o.day.id, d: JSON.stringify(o.day) }])[0]; if (!day || ended(day, t)) return null;
    return new Follow(cloud, { uid: o.uid, project: { id: o.project.id, name: String(o.project.name || ''), type: String(o.project.type || '') }, day, run: { cur: +(o.run && o.run.cur) || 0, rec: '' }, at: +o.at || 0, seen: String(o.seen || '') });
  }
  const ended = (day, t) => !!day.date && t - new Date(day.date + 'T00:00:00').getTime() > STALE;

  const api = { Follow, restore, ended, place, target, diff, note, key };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRShoot = api;
})(typeof self !== 'undefined' ? self : this);
