// 조명 값, 씬, 큐, 효과, 테이크 기록, 전력 계산. 화면과 통신에 의존하지 않습니다.
(function (root) {
  'use strict';
  const B = typeof module !== 'undefined' && module.exports ? require('./brands.js') : root.LRBrands;
  const { MODELS } = B;
  const FX = { candle: '촛불', fire: '모닥불', tv: 'TV 불빛', lightning: '번개', faulty: '고장난 전구', pulse: '숨쉬기', rainbow: '컬러 순환', police: '경광등', paparazzi: '플래시', fireworks: '불꽃놀이' };
  const COLOR_FX = ['rainbow', 'police'], LOOK = ['mode', 'cct', 'gm', 'hue', 'sat'];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const num = (v, a, b, d) => { v = typeof v === 'string' && !v.trim() ? NaN : Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
  const text = (v, d, n) => String(v == null ? '' : v).trim().slice(0, n || 40) || d;
  const copy = o => JSON.parse(JSON.stringify(o)), uid = () => Math.random().toString(36).slice(2, 10);
  const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const noise = t => { const i = Math.floor(t), f = t - i; return lerp(hash(i), hash(i + 1), f * f * (3 - 2 * f)); };
  const base = () => ({ on: false, int: 50, mode: 'cct', cct: 5600, gm: 0, hue: 30, sat: 80, fx: null, speed: 50 });
  const project = name => ({ id: uid(), name, groups: [], scenes: [], takes: [], plot: { pos: {}, props: [] }, slate: { scene: '1', cut: '1', take: 1 }, at: -1 });

  class Engine {
    constructor(s) {
      s = s || {};
      this.known = s.known || {}; this.lights = s.lights || []; this.values = s.values || {}; this.master = s.master == null ? 100 : s.master; this.blackout = !!s.blackout;
      this.projects = s.projects && s.projects.length ? s.projects : [project('새 프로젝트')];
      this.cur = this.projects.some(p => p.id === s.cur) ? s.cur : this.projects[0].id;
      this.palette = s.palette || []; this.circuits = s.circuits || [{ id: 'c1', name: '회로 1', amp: 16 }];
      this.settings = Object.assign({ speed: 'normal', builtinFx: true, volt: 220, night: false, alert: true, heat: true }, s.settings);
      this.solo = null; this.ab = {}; this.undo = []; this.fades = {}; this.ident = {};
      for (const l of this.lights) this.values[l.id] = Object.assign(base(), this.values[l.id]);
    }
    save() { const { lights, values, master, blackout, projects, cur, palette, circuits, settings, known } = this; return { v: 1, lights, values, master, blackout, projects, cur, palette, circuits, settings, known }; }
    // 등록 전 조명은 모델명을 알려 주지 않습니다. 한 번 고른 기종을 조명의 고유 번호로 기억해 두었다가 다시 등록할 때 제안합니다.
    learn(l) { for (const k of l.tags || []) { delete this.known[k]; this.known[k] = l.model; } const all = Object.keys(this.known); for (const k of all.slice(0, Math.max(0, all.length - 120))) delete this.known[k]; }
    get p() { return this.projects.find(p => p.id === this.cur); }
    light(id) { return this.lights.find(l => l.id === id); }
    mark() { const p = this.p, s = p.scenes[p.at]; this.undo.push({ ...copy(this.values), _at: { p: p.id, s: s ? s.id : null } }); if (this.undo.length > 40) this.undo.shift(); }

    // 지우거나 덮어쓴 항목도 되돌리기로 살릴 수 있게 남겨 둡니다.
    keep(key, id) { this.bin(this.p, key, id); }
    bin(p, key, id) { const list = key === 'props' ? p.plot.props : p[key], at = list.findIndex(x => x.id === id); if (at < 0) return; this.undo.push({ _bin: { id: uid(), p: p.id, key, at, item: copy(list[at]), on: key === 'scenes' && p.at === at } }); if (this.undo.length > 40) this.undo.shift(); }
    revive({ p, key, at, item, on }) {
      const q = this.projects.find(o => o.id === p); if (!q) return; const list = key === 'props' ? q.plot.props : q[key], cur = q.scenes[q.at], j = list.findIndex(x => x.id === item.id);
      if (key === 'groups') { item.ids = item.ids.filter(i => this.light(i)); if (!item.ids.length) return; }
      if (j >= 0) list[j] = item; else list.splice(Math.min(at, list.length), 0, item);
      if (key === 'scenes') q.at = on && (j === q.at || !cur) ? list.indexOf(item) : list.indexOf(cur);
    }
    // 같은 이름이 있으면 뒤에 번호를 붙입니다. auto는 사용자가 정하지 않고 앱이 붙인 이름인지 봅니다.
    free(name, skip) { const has = n => this.lights.some(l => l.id !== skip && l.name === n); let n = name; for (let i = 2; has(n); i++) n = `${name} ${i}`; return n; }
    auto(name, model) { const m = MODELS[model].name; return name === m || name.startsWith(m + ' ') && /^\d+$/.test(name.slice(m.length + 1)); }

    clean(l, v, p) {
      const o = Object.assign({}, v);
      if ('on' in p) o.on = !!p.on;
      if ('int' in p) o.int = Math.round(num(p.int, 0, 100, o.int) * 10) / 10;
      if (l.cct && 'cct' in p) o.cct = Math.round(num(p.cct, l.cct[0], l.cct[1], o.cct) / 10) * 10;
      if (l.gm && 'gm' in p) o.gm = Math.round(num(p.gm, -100, 100, o.gm));
      if (l.color && 'hue' in p) o.hue = Math.round(num(p.hue, 0, 360, o.hue));
      if (l.color && 'sat' in p) o.sat = Math.round(num(p.sat, 0, 100, o.sat));
      if ('mode' in p) o.mode = p.mode === 'hsi' && l.color ? 'hsi' : 'cct';
      if ('fx' in p) o.fx = FX[p.fx] && (l.color || !COLOR_FX.includes(p.fx)) ? p.fx : null;
      if ('speed' in p) o.speed = num(p.speed, 1, 100, o.speed);
      return o;
    }
    recall(values, sec, now) {
      this.mark();
      for (const l of this.lights) {
        const to = values[l.id]; if (!to) continue;
        const from = this.current(l, now), target = this.clean(l, this.values[l.id], to);
        if (sec > 0 && JSON.stringify(from) !== JSON.stringify(target)) this.fades[l.id] = { from, t0: now, dur: sec * 1000 }; else delete this.fades[l.id];
        this.values[l.id] = target;
      }
    }

    // 명령 처리. 할 수 없는 일이면 사용자에게 보여줄 문장을 던집니다.
    do(c, now) {
      const p = this.p, need = (list, id) => { const x = list.find(i => i.id === id); if (!x) throw new Error('이미 삭제된 항목입니다.'); return x; };
      const ids = list => (list || []).filter(id => this.light(id));
      switch (c.t) {
        case 'set':
          if (c.start) this.mark();
          for (const [id, v] of Object.entries(c.map)) { const l = this.light(id); if (l) { delete this.fades[id]; this.values[id] = this.clean(l, this.values[id], v); } }
          break;
        case 'undo': { const i = c.bin ? this.undo.findIndex(u => u._bin && u._bin.id === c.bin) : this.undo.length - 1, v = i < 0 ? null : this.undo.splice(i, 1)[0]; if (v && v._bin) { this.revive(v._bin); break; } if (v) for (const l of this.lights) if (v[l.id]) { delete this.fades[l.id]; this.values[l.id] = v[l.id]; } if (v && v._at.p === p.id) p.at = p.scenes.findIndex(s => s.id === v._at.s); if (v && v._master != null) this.master = v._master; break; } // 씬 위치와 전체 밝기도 함께 되돌립니다
        case 'master': this.master = Math.round(num(c.v, 0, 100, this.master)); break;
        case 'blackout': this.blackout = !!c.v; break;
        case 'solo': this.solo = c.ids && ids(c.ids).length ? ids(c.ids) : null; break;
        case 'ab.save': this.ab[c.k] = copy(this.values); break;
        case 'ab.go': if (!this.ab[c.k]) throw new Error('먼저 이 자리에 지금 상태를 저장하세요.'); this.recall(this.ab[c.k], 0, now); break;

        case 'scene.save':
          if (c.id) { const s = need(p.scenes, c.id); this.keep('scenes', c.id); s.values = copy(this.values); if (c.shot) p.at = p.scenes.indexOf(s); }
          else { // after: 이 씬 바로 뒤에 넣습니다. 없으면 맨 끝
            const i = c.after ? p.scenes.findIndex(s => s.id === c.after) : -1; p.scenes.splice(i < 0 ? p.scenes.length : i + 1, 0, { id: uid(), name: text(c.name, '씬 ' + (p.scenes.length + 1)), fade: num(c.fade, 0, 60, 0), note: '', values: copy(this.values), ...(c.shot ? { shot: c.shot } : {}) }); if (c.shot) p.at = p.scenes.length - 1; // shot: 촬영 모드의 샷에 붙인 세팅
          }
          break;
        case 'scene.edit': { const s = need(p.scenes, c.id); s.name = text(c.name, s.name); s.fade = num(c.fade, 0, 60, s.fade); s.note = text(c.note, '', 200); break; }
        case 'scene.move': { const i = p.scenes.findIndex(s => s.id === c.id), j = i + c.by; if (i < 0 || j < 0 || j >= p.scenes.length) break; const on = p.scenes[p.at]; p.scenes.splice(j, 0, p.scenes.splice(i, 1)[0]); p.at = p.scenes.indexOf(on); break; }
        case 'scene.order': { const at = new Map(c.ids.map((id, i) => [id, i])), on = p.scenes[p.at]; p.scenes = p.scenes.map((s, i) => [at.has(s.id) ? at.get(s.id) : 1e6 + i, s]).sort((a, b) => a[0] - b[0]).map(x => x[1]); p.at = p.scenes.indexOf(on); break; }
        case 'scene.del': { const on = p.scenes[p.at]; need(p.scenes, c.id); this.keep('scenes', c.id); p.scenes = p.scenes.filter(s => s.id !== c.id); p.at = p.scenes.indexOf(on); break; }
        case 'scene.go': { const s = need(p.scenes, c.id); this.recall(c.only ? Object.fromEntries(Object.entries(s.values).filter(([id]) => c.only.includes(id))) : s.values, num(c.fade, 0, 60, s.fade), now); p.at = p.scenes.indexOf(s); break; }
        case 'cue': { const i = p.at + c.by; if (!p.scenes[i]) throw new Error(c.by > 0 ? '마지막 씬입니다.' : '첫 씬입니다.'); this.recall(p.scenes[i].values, p.scenes[i].fade, now); p.at = i; break; }

        case 'group.save': { const g = ids(c.ids); if (!g.length) throw new Error('그룹에 넣을 조명을 먼저 선택하세요.'); p.groups.push({ id: uid(), name: text(c.name, '그룹 ' + (p.groups.length + 1)), ids: g }); break; }
        case 'group.edit': { const g = need(p.groups, c.id); g.name = text(c.name, g.name); if (c.ids && ids(c.ids).length) g.ids = ids(c.ids); break; }
        case 'group.del': this.keep('groups', c.id); p.groups = p.groups.filter(g => g.id !== c.id); break;

        case 'slate': p.slate = { scene: text(c.scene, p.slate.scene, 12), cut: text(c.cut, p.slate.cut, 12), take: Math.round(num(c.take, 1, 999, p.slate.take)) }; break;
        case 'take.save': p.takes.unshift({ id: uid(), ...p.slate, note: text(c.note, '', 300), ok: !!c.ok, time: c.time || Date.now(), master: this.master, values: copy(this.values) }); p.slate = { ...p.slate, take: Math.min(999, p.slate.take + 1) }; break;
        case 'take.edit': { const k = need(p.takes, c.id); if ('note' in c) k.note = text(c.note, '', 300); if ('ok' in c) k.ok = !!c.ok; break; }
        case 'take.del': this.keep('takes', c.id); p.takes = p.takes.filter(k => k.id !== c.id); break;
        case 'take.go': { const k = need(p.takes, c.id); const was = this.master; this.recall(k.values, 0, now); this.undo[this.undo.length - 1]._master = was; this.master = k.master; break; }

        case 'plot.light': if (this.light(c.id)) p.plot.pos[c.id] = { x: num(c.x, 0, 1, .5), y: num(c.y, 0, 1, .5), r: Math.round(num(c.r, -720, 720, 90)) % 360 }; break;
        case 'plot.add': p.plot.props.push({ id: uid(), kind: c.kind, x: num(c.x, 0, 1, .5), y: num(c.y, 0, 1, .5), r: 0, name: text(c.name, '', 12) }); break;
        case 'plot.prop': { const o = need(p.plot.props, c.id); o.x = num(c.x, 0, 1, o.x); o.y = num(c.y, 0, 1, o.y); o.r = Math.round(num(c.r, -720, 720, o.r)) % 360; if ('name' in c) o.name = text(c.name, '', 12); break; }
        case 'plot.room': if (p.plot.room) p.plot.room.off = !c.v; break;
        case 'plot.del': this.keep('props', c.id); p.plot.props = p.plot.props.filter(o => o.id !== c.id); break;

        case 'color.save': { const v = this.values[c.id]; if (!v) break; const k = v.mode === 'hsi' ? { mode: 'hsi', hue: v.hue, sat: v.sat } : { mode: 'cct', cct: v.cct, gm: v.gm }; if (!this.palette.some(x => ['mode', 'hue', 'sat', 'cct', 'gm'].every(q => x[q] === k[q]))) this.palette.unshift({ id: uid(), ...k }); this.palette = this.palette.slice(0, 24); break; }
        case 'color.del': this.palette = this.palette.filter(k => k.id !== c.id); break;
        case 'circuit.save': { const o = c.id ? need(this.circuits, c.id) : { id: uid() }; o.name = text(c.name, o.name || '회로 ' + (this.circuits.length + 1)); o.amp = num(c.amp, 1, 400, o.amp || 16); if (!c.id) this.circuits.push(o); break; }
        case 'circuit.del': if (this.circuits.length < 2) throw new Error('회로는 하나 이상 있어야 합니다.'); this.circuits = this.circuits.filter(o => o.id !== c.id); break;
        case 'settings': Object.assign(this.settings, c.v); break;

        case 'project.add': { const n = project(text(c.name, '새 프로젝트')); this.projects.push(n); this.cur = n.id; break; }
        case 'project.go': need(this.projects, c.id); this.cur = c.id; this.solo = null; break;
        case 'project.edit': { const o = need(this.projects, c.id); o.name = text(c.name, o.name); break; }
        case 'project.del': if (this.projects.length < 2) throw new Error('프로젝트는 하나 이상 있어야 합니다.'); this.projects = this.projects.filter(o => o.id !== c.id); if (this.cur === c.id) this.cur = this.projects[0].id; break;

        // BLOCKING 도면. 도면 하나가 프로젝트 하나입니다. 연결한 조명은 바로 도면 값으로 바뀌고, 연결하지 않은 조명은 그대로 둡니다. 다시 불러올 때 values를 끄면 이미 연결돼 있던 조명의 값과 씬은 건드리지 않습니다. rest는 사용자가 고른 경우에만 연결하지 않은 조명을 끕니다. ref(BLOCKING에서 찾을 곳), work(작품), names(도면 이름과 짝)는 다음에 불러올 때 씁니다.
        case 'plan.load': {
          const { plan, map } = c, old = this.projects.find(o => o.plan && o.plan.src === plan.src), hit = plan.lights.filter(k => map[k.id]), used = hit.map(k => need(this.lights, map[k.id]).id);
          if (new Set(used).size !== used.length) throw new Error('조명 한 대를 도면의 두 자리에 연결할 수 없습니다.');
          const last = old && old.plan.scene; if (last && c.values) this.bin(old, 'scenes', last); if (hit.length) this.mark(); const back = hit.length && this.undo[this.undo.length - 1]; // 되돌리면 조명 값이 먼저, 한 번 더 되돌리면 씬이 돌아옵니다
          const o = old || project(text(plan.project ? plan.project + ' · ' + plan.scene : plan.scene, 'BLOCKING 도면')), was = o.plan ? o.plan.map : {}; if (!old) { this.projects.push(o); o.slate.scene = text(plan.no, o.slate.scene, 12); }
          if (back) back._at = { p: o.id, s: (o.scenes[o.at] || {}).id || null }; // 되돌리면 이 도면의 '지금 씬'도 돌아갑니다
          for (const id of Object.values(was)) delete o.plot.pos[id];
          for (const k of hit) o.plot.pos[map[k.id]] = { x: k.x, y: k.y, r: k.r };
          o.plot.props = o.plot.props.filter(q => !q.plan).concat(plan.props.map(q => ({ id: uid(), kind: q.kind, x: q.x, y: q.y, r: q.r, name: q.name, plan: true })), plan.lights.filter(k => !map[k.id]).map(k => ({ id: uid(), kind: 'lamp', x: k.x, y: k.y, r: k.r, name: text(k.name, '', 12), plan: true })));
          if (plan.room) o.plot.room = { ...plan.room, off: !!(o.plot.room && o.plot.room.off) }; else delete o.plot.room; // 자리의 기준이 달라 옛 벽을 남기면 어긋납니다
          let s = o.scenes.find(q => q.id === (o.plan && o.plan.scene)); const made = !s;
          if (!s && hit.length) { s = { id: uid(), name: text(plan.scene, '도면'), fade: 0, note: '', values: {} }; for (const l of this.lights) s.values[l.id] = this.clean(l, { ...base(), cct: l.cct ? clamp(5600, ...l.cct) : 5600 }, {}); o.scenes.push(s); }
          if (s) for (const k of hit) if (made || c.values || was[k.id] !== map[k.id]) { const l = this.light(map[k.id]), v = { ...base(), cct: l.cct ? clamp(5600, ...l.cct) : 5600 }; s.values[l.id] = this.clean(l, v, k.value); delete this.fades[l.id]; this.values[l.id] = copy(s.values[l.id]); }
          if (c.rest && hit.length) for (const l of this.lights) if (!used.includes(l.id)) { delete this.fades[l.id]; this.values[l.id].on = false; }
          if (s && hit.length && (made || c.values)) o.at = o.scenes.indexOf(s); // 조명이 이미 이 씬의 값입니다
          if (s && (made || c.values)) s.note = text(plan.lights.filter(k => k.note).map(k => k.name + ': ' + k.note).join(' / '), '', 200);
          o.plan = { src: plan.src, map: Object.fromEntries(hit.map(k => [k.id, map[k.id]])), scene: s ? s.id : null, ref: c.ref || (o.plan && o.plan.ref) || null, work: c.work || null, names: c.names || {} }; this.cur = o.id; this.solo = null;
          break;
        }

        case 'light.add': {
          const m = MODELS[c.model]; if (!m) throw new Error('조명 기종을 선택하세요.');
          const l = { id: c.id || uid(), model: c.model, brand: m.brand, name: text(c.name, this.free(m.name)), cct: m.cct, color: m.color, gm: m.gm, watt: m.watt, circuit: this.circuits[0].id, node: c.node || null, flipGm: false, dim100: !!m.dim100 }; if (c.tags) l.tags = c.tags; if (c.unsure) l.unsure = true; else this.learn(l);
          this.lights.push(l); this.values[l.id] = this.clean(l, base(), c.value || {}); if (l.cct) this.values[l.id].cct = clamp(this.values[l.id].cct, ...l.cct);
          break;
        }
        case 'light.edit': { const l = need(this.lights, c.id), m = MODELS[c.model], old = MODELS[l.model]; if (m && m.brand === l.brand && (c.sure || c.model !== l.model)) { delete l.unsure; if (c.model === l.model) this.learn(l); } if (m && c.model !== l.model) { if (m.brand !== l.brand) throw new Error('같은 제조사의 기종으로만 바꿀 수 있습니다.'); if (this.auto(l.name, l.model)) { const was = l.name; l.name = this.free(m.name, l.id); if (c.name === was) c = { ...c, name: l.name }; } if (l.watt === old.watt) l.watt = m.watt; Object.assign(l, { model: c.model, cct: m.cct, color: m.color, gm: m.gm }); const v = this.values[l.id] = this.clean(l, this.values[l.id], {}); if (l.cct) v.cct = clamp(v.cct, ...l.cct); if (v.mode === 'hsi' && !l.color) v.mode = 'cct'; if (v.fx && !m.fx.includes(v.fx)) v.fx = null; this.learn(l); } l.name = text(c.name, l.name); if ('watt' in c) l.watt = num(c.watt, 0, 20000, l.watt); if ('circuit' in c && this.circuits.some(o => o.id === c.circuit)) l.circuit = c.circuit; if ('flipGm' in c) l.flipGm = !!c.flipGm; if ('dim100' in c) l.dim100 = !!c.dim100; if (m && old !== MODELS[l.model] && m.dim100) l.dim100 = true; break; }
        case 'light.move': { const i = this.lights.findIndex(l => l.id === c.id), j = i + c.by; if (i >= 0 && j >= 0 && j < this.lights.length) this.lights.splice(j, 0, this.lights.splice(i, 1)[0]); break; }
        case 'light.order': { const at = new Map(c.ids.map((id, i) => [id, i])); this.lights = this.lights.map((l, i) => [at.has(l.id) ? at.get(l.id) : 1e6 + i, l]).sort((a, b) => a[0] - b[0]).map(x => x[1]); break; }
        // 초기화하고 다시 등록한 조명(from)을 전에 쓰던 자리(id)에 잇습니다. 씬, 그룹, 배치도는 자리에 딸려 있어 그대로 남고, 지금 빛은 바꾸지 않습니다.
        case 'light.rejoin': {
          const o = need(this.lights, c.id), n = need(this.lights, c.from); if (o === n || o.brand !== n.brand) throw new Error('같은 제조사의 조명만 이을 수 있습니다.');
          if (!n.unsure) { if (n.model !== o.model) this.do({ t: 'light.edit', id: o.id, model: n.model }, now); delete o.unsure; }
          o.node = n.node; if (n.tags) o.tags = n.tags; delete this.fades[o.id]; this.values[o.id] = this.clean(o, this.values[o.id], this.values[n.id]); if (!o.unsure) this.learn(o);
          this.do({ t: 'light.del', id: n.id }, now); break;
        }
        case 'light.del':
          this.lights = this.lights.filter(l => l.id !== c.id); delete this.values[c.id]; delete this.fades[c.id]; delete this.ident[c.id]; if (this.solo) this.do({ t: 'solo', ids: this.solo }, now);
          for (const q of this.projects) { q.groups.forEach(g => { g.ids = g.ids.filter(i => i !== c.id); }); q.groups = q.groups.filter(g => g.ids.length); delete q.plot.pos[c.id]; }
          break;
        case 'identify': need(this.lights, c.id); this.ident[c.id] = now; break;
        default: throw new Error('알 수 없는 명령입니다.');
      }
    }

    // 조명 본체나 다른 기기에서 바뀐 값을 화면에 반영합니다(명령을 내보내지 않음).
    adopt(id, r) {
      const l = this.light(id); if (!l || this.fades[id] || this.ident[id] != null) return false;
      const v = this.values[id], plain = this.master > 0 && !this.blackout && !this.solo && !v.fx; if (!plain) return false;
      // 조명이 알려준 밝기는 마스터가 곱해진 값이므로 되돌려 비교합니다. 반올림 차이로 값이 바뀌지 않게 합니다.
      if (r.on && r.int != null) r = { ...r, int: v.on && Math.abs(r.int - v.int * this.master / 100) < .11 ? v.int : r.int * 100 / this.master };
      const n = this.clean(l, v, r.on ? r : { on: false }); if (JSON.stringify(n) === JSON.stringify(v)) return false;
      this.values[id] = n; return true;
    }

    phoneFx(l) { const v = this.values[l.id], m = MODELS[l.model]; return v.on && v.fx && !(this.settings.builtinFx && m && m.fx.includes(v.fx)); }
    get busy() { return Object.keys(this.fades).length > 0 || Object.keys(this.ident).length > 0 || this.lights.some(l => this.phoneFx(l)); }
    get animating() { return this.busy || this.lights.some(l => this.values[l.id].on && this.values[l.id].fx); }

    // 씬 전환이 얼마나 됐는지. k는 0~1, left는 남은 초. 전환 중이 아니면 null
    fading(now) { let f = null; for (const x of Object.values(this.fades)) if (x.t0 + x.dur > now && (!f || x.t0 + x.dur > f.t0 + f.dur)) f = x; return f && { k: clamp((now - f.t0) / f.dur, 0, 1), left: Math.ceil((f.t0 + f.dur - now) / 1000) }; }

    current(l, now) {
      const v = this.values[l.id], f = this.fades[l.id]; if (!f) return Object.assign({}, v);
      const t = clamp((now - f.t0) / f.dur, 0, 1); if (t >= 1) { delete this.fades[l.id]; return Object.assign({}, v); }
      const a = f.from, o = Object.assign({}, v), ai = a.on ? a.int : 0, bi = v.on ? v.int : 0;
      o.int = lerp(ai, bi, t); o.on = o.int > 0.05; o.fx = null;
      const src = !a.on ? v : !v.on ? a : null; if (src) { for (const k of LOOK) o[k] = src[k]; return o; }
      o.cct = lerp(a.cct, v.cct, t); o.gm = lerp(a.gm, v.gm, t);
      if (a.mode === 'hsi' && v.mode === 'hsi') { const d = ((v.hue - a.hue + 540) % 360) - 180; o.hue = (a.hue + d * t + 360) % 360; o.sat = lerp(a.sat, v.sat, t); }
      else if (v.mode === 'hsi') { o.hue = v.hue; o.sat = v.sat * t; } else if (a.mode === 'hsi') { o.mode = 'hsi'; o.hue = a.hue; o.sat = a.sat * (1 - t); }
      return o;
    }
    // 조명이 내야 할 값. fx가 남아 있으면 조명 내장 효과로 처리하라는 뜻이고, show는 화면 표시용 값입니다.
    frame(now) {
      const out = {};
      this.lights.forEach((l, i) => {
        const v = this.current(l, now), m = MODELS[l.model]; let built = null;
        const cut = this.blackout || (this.solo && !this.solo.includes(l.id));
        const id0 = this.ident[l.id], show = Object.assign({}, v);
        if (v.on && v.fx) { if (this.settings.builtinFx && m && m.fx.includes(v.fx)) { built = v.fx; this.effect(show, i, now / 1000); } else { this.effect(v, i, now / 1000); Object.assign(show, v); } }
        if (id0 != null) { if (now - id0 > 2400) delete this.ident[l.id]; else { built = null; v.on = show.on = true; v.int = show.int = Math.floor((now - id0) / 600) % 2 ? 5 : 60; } }
        const fin = o => { const x = o.int * this.master / 100, on = o.on && x > 0 && !(cut && id0 == null); return { on, int: on ? Math.round(x * 10) / 10 : 0, mode: o.mode, cct: Math.round(o.cct / 10) * 10, gm: Math.round(o.gm), hue: Math.round(o.hue) % 361, sat: Math.round(o.sat) }; };
        out[l.id] = fin(v); out[l.id].fx = out[l.id].on ? built : null; out[l.id].show = fin(show);
      });
      return out;
    }
    effect(v, i, t) {
      const k = Math.pow(4, (v.speed - 50) / 50), s = t * k, off = i * 37.3;
      switch (v.fx) {
        case 'candle': v.int *= .62 + .3 * noise(s * 2.6 + off) + .08 * noise(s * 7 + off); break;
        case 'fire': v.int *= .4 + .45 * noise(s * 3.4 + off) + .15 * noise(s * 8 + off); break;
        case 'tv': { const c = Math.floor(s * .9 + noise(s * .4) * 2); v.int *= .3 + .7 * hash(c + 5); if (v.mode === 'cct') v.cct *= .88 + .3 * hash(c + 11); break; }
        case 'lightning': case 'paparazzi': { const T = v.fx === 'lightning' ? 5 : 1.6, n = Math.floor(s / T), at = (s - n * T - T * .1 - hash(n) * T * .6) / k; v.int *= (at > 0 && at < .22) || (v.fx === 'lightning' && at > .46 && at < .7) ? 1 : .02; break; }
        case 'fireworks': { const n = Math.floor(s / 1.8), at = (s - n * 1.8) / 1.8; v.int *= Math.max(.02, 1 - at * 1.4); break; }
        case 'faulty': v.int *= noise(s * .7 + off) < .55 ? 1 : hash(Math.floor(s * 3) + off) < .5 ? .12 : .8; break;
        case 'pulse': v.int *= .1 + .9 * (.5 - .5 * Math.cos(s * 1.6)); break;
        case 'rainbow': v.mode = 'hsi'; v.hue = (s * 36) % 360; v.sat = 100; break;
        case 'police': v.mode = 'hsi'; v.sat = 100; v.hue = (Math.floor(s * 1.2) + i) % 2 ? 235 : 0; break;
      }
    }

    // 회로별 부하. 밝기와 관계없이 켤 수 있는 최대치로 계산해 차단기가 내려가는 일을 막습니다.
    power() {
      return this.circuits.map(c => {
        const own = this.lights.filter(l => (this.circuits.some(o => o.id === l.circuit) ? l.circuit : this.circuits[0].id) === c.id), max = own.reduce((a, l) => a + l.watt, 0), cap = c.amp * this.settings.volt;
        return { ...c, lights: own, max, on: own.filter(l => this.values[l.id].on).reduce((a, l) => a + l.watt, 0), cap, safe: Math.round(cap * .8), level: max > cap ? 'over' : max > cap * .8 ? 'warn' : 'ok' };
      });
    }
    describe(l, v) { v = v || this.values[l.id]; return !v.on ? '꺼짐' : `${Math.round(v.int * 10) / 10}%` + (v.fx ? ` ${FX[v.fx]}` : v.mode === 'hsi' ? ` 색상 ${v.hue}° 채도 ${v.sat}%` : l.cct ? ` ${v.cct}K` + (v.gm ? ` ${v.gm > 0 ? 'G' : 'M'}${Math.abs(v.gm)}` : '') : ' 주광'); }
    report() {
      const p = this.p, two = n => String(n).padStart(2, '0'), when = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
      return `${p.name} 조명 기록\n` + [...p.takes].reverse().map(k => `\n[S#${k.scene} C#${k.cut} T${k.take}${k.ok ? ' OK' : ''}] ${when(k.time)}${k.master < 100 ? ` · 전체 ${k.master}%` : ''}${k.note ? '\n메모: ' + k.note : ''}\n` + (this.lights.filter(l => k.values[l.id] && k.values[l.id].on).map(l => `- ${l.name} (${MODELS[l.model].name}): ${this.describe(l, k.values[l.id])}`).join('\n') || '- 켜진 조명 없음')).join('\n');
    }
  }

  // 젤: 미레드 값으로 환산합니다. (LEE 필터의 공칭 미레드 이동값)
  const GELS = [['풀 CTO', 159], ['1/2 CTO', 109], ['1/4 CTO', 64], ['1/8 CTO', 26], ['1/8 CTB', -18], ['1/4 CTB', -35], ['1/2 CTB', -78], ['풀 CTB', -137]];
  const gel = (k, mired) => Math.round(1e6 / (1e6 / k + mired) / 10) * 10;

  function rgbToHs(r, g, b) {
    const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; let h = 0;
    if (d) h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { hue: Math.round(h * 60) % 360, sat: x ? Math.round(d / x * 100) : 0 };
  }

  function sample() {
    const e = new Engine(); e.projects[0].name = '단편 〈막차〉'; e.projects[0].id = e.cur = 'p1'; e.circuits = [{ id: 'c1', name: '거실 콘센트', amp: 16 }, { id: 'c2', name: '주방 콘센트', amp: 16 }];
    const add = (id, model, name, value, pos, circuit) => { e.do({ t: 'light.add', id, model, name, value }, 0); e.light(id).circuit = circuit || 'c1'; if (pos) e.p.plot.pos[id] = { x: pos[0], y: pos[1], r: pos[2] }; };
    add('a1', 'storm1200x', '창문 키', { on: true, int: 70, cct: 5600 }, [.1, .3, 20]); add('a2', 'storm700x', '바운스', { on: true, int: 35, cct: 4300 }, [.88, .3, 160], 'c2');
    add('a3', 'ls1200d', '햇빛', { int: 80 }, [.08, .62, -10], 'c2'); add('a4', 'ls600d', '복도', { on: true, int: 20 }, [.92, .62, 190]);
    add('a5', 'ls600c', '배경 벽', { on: true, int: 45, mode: 'hsi', hue: 218, sat: 78 }, [.32, .08, 70]); add('a6', 'a300c', '필', { on: true, int: 25, cct: 4000 }, [.72, .74, 230], 'c2');
    add('a7', 'a150c', '헤어', { on: true, int: 30, cct: 6500 }, [.66, .1, 115]); add('a8', 'f21c', '천장 매트', { int: 40, cct: 3200 }, [.5, .24, 90]);
    add('a9', 'b7c', '스탠드 전구', { on: true, int: 40, cct: 2700, fx: 'candle' }, [.24, .5, 0]); add('a10', 'mcpro', '선반 MC', { on: true, int: 30, mode: 'hsi', hue: 24, sat: 88 }, [.8, .16, 140]);
    add('n1', 'pt15x', '튜브 15X', { on: true, int: 50, mode: 'hsi', hue: 332, sat: 82 }, [.2, .16, 60]); add('n2', 'pt15xr', '튜브 15XR', { on: true, int: 50, mode: 'hsi', hue: 188, sat: 85 }, [.46, .06, 90]); add('n3', 'pt30x', '튜브 30X', { int: 60, cct: 5600 }, [.3, .78, -45]);
    e.p.groups = [{ id: 'g1', name: '배경', ids: ['a5', 'a10', 'n1', 'n2'] }, { id: 'g2', name: '인물', ids: ['a1', 'a2', 'a6', 'a7'] }, { id: 'g3', name: '튜브', ids: ['n1', 'n2', 'n3'] }];
    const mk = (id, name, fade, over, all) => { const v = copy(e.values); for (const k in v) Object.assign(v[k], all, over[k]); e.p.scenes.push({ id, name, fade, note: '', values: v }); }, off = { on: false, fx: null };
    mk('s1', '낮 거실', 0, { a1: { on: true, int: 85 }, a3: { on: true, int: 60 }, a2: { on: true, int: 40, cct: 5600 }, a8: { on: true, int: 30, cct: 5600 } }, off);
    mk('s2', '해 질 녘', 10, { a1: { on: true, int: 45, cct: 3000 }, a5: { on: true, int: 20, hue: 28, sat: 70 }, a9: { on: true, int: 25, fx: null }, a2: { on: true, int: 12, cct: 3400 } }, off);
    mk('s3', '밤 네온', 3, {}, {}); mk('s4', '정전', 0, { a9: { on: true, int: 45, fx: 'candle' }, a1: { on: true, int: 4, cct: 7500 } }, off); e.p.at = 2;
    e.p.plot.props = [{ id: 'o1', kind: 'person', x: .48, y: .46, r: 0, name: '지우' }, { id: 'o2', kind: 'camera', x: .5, y: .88, r: -90, name: 'A캠' }, { id: 'o3', kind: 'table', x: .58, y: .56, r: 0, name: '식탁' }];
    e.p.slate = { scene: '12', cut: '3', take: 3 };
    const take = (n, note, ok, mins) => e.p.takes.unshift({ id: 't' + n, scene: '12', cut: '3', take: n, note, ok, time: Date.now() - mins * 60000, master: 100, values: copy(e.values) });
    take(1, '튜브 반사 보임', false, 19); take(2, '필 5% 올림', true, 12);
    return e.save();
  }
  const api = { Engine, FX, COLOR_FX, GELS, gel, rgbToHs, sample, copy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LREngine = api;
})(typeof self !== 'undefined' ? self : this);
