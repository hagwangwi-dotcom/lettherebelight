// 연결이 끊기는지 지켜보다가 어떤 경우인지 가려냅니다. 화면을 모르며, 언제 알릴지만 정합니다.
// 잠깐 끊겼다 스스로 붙는 것까지 알리면 촬영을 방해하므로, 오래가거나 되풀이될 때만 알립니다.
(function (root) {
  'use strict';
  const T = { bt: 2000, link: 12000, lost: 3000, often: 3, within: 180000, rest: 600000, back: 15000 };
  class Care {
    constructor() { this.links = {}; this.told = new Set(); this.offAt = 0; this.lostAt = new Map(); this.drops = []; this.last = 0; this.calm = 0; this.oftenAt = -Infinity; }
    // s: { now, awake(화면이 보이고 등록 중이 아님), power, links: [{ brand, ready }], lost: [조명 id] }. 알릴 것이 있으면 돌려주고, 보여 준 뒤 tell()을 부릅니다.
    look(s) {
      // 다른 앱에 다녀오거나 화면이 꺼졌다 켜지면 끊겨 있는 것이 정상이라, 다시 붙을 시간을 줍니다.
      if (!s.awake || s.now - this.last > 5000) { this.calm = s.now + T.back; this.offAt = 0; this.lostAt.clear(); for (const l of Object.values(this.links)) l.down = 0; }
      this.last = s.now; if (!s.awake) { this.now = null; return null; }
      const quiet = s.now < this.calm, off = s.power === 'off' || s.power === 'denied', found = [];
      this.offAt = off ? this.offAt || s.now : 0; if (!off) this.told.delete('bt'); if (off && s.now - this.offAt >= T.bt) found.push({ type: 'bt', key: 'bt', denied: s.power === 'denied' });
      const down = []; for (const { brand, ready } of s.links) {
        const l = this.links[brand] = this.links[brand] || { ever: false, ready: false, down: 0 };
        if (off) { l.ready = false; l.down = 0; continue; } // 블루투스가 꺼져서 끊긴 것은 따로 셉니다
        if (ready) { l.ever = true; l.down = 0; this.told.delete('link' + brand); } else { if (l.ready && !quiet) this.drops.push(s.now); l.down = l.down || Math.max(s.now, this.calm); if (l.ever && s.now - l.down >= T.link) down.push(brand); }
        l.ready = ready;
      }
      if (down.length) found.push({ type: 'link', key: 'link' + down[0], brands: down });
      this.drops = this.drops.filter(t => s.now - t < T.within); if (this.drops.length >= T.often && s.now - this.oftenAt > T.rest) found.push({ type: 'often', key: 'often' });
      for (const id of [...this.lostAt.keys()]) if (!s.lost.includes(id)) this.lostAt.delete(id);
      for (const id of s.lost) if (!this.lostAt.has(id)) this.lostAt.set(id, s.now);
      // 연결이 통째로 끊긴 동안에는 한 대씩의 응답을 알 수 없으므로, 다시 답한 것이 확인된 조명만 지웁니다.
      for (const id of s.heard || []) this.told.delete('lost' + id);
      const lost = s.lost.filter(id => s.now - this.lostAt.get(id) >= T.lost); if (lost.length) found.push({ type: 'lost', key: 'lost', ids: lost });
      this.now = found[0] || null;
      return found.find(f => f.type === 'lost' ? f.ids.some(id => !this.told.has('lost' + id)) : f.type === 'link' ? f.brands.some(b => !this.told.has('link' + b)) : !this.told.has(f.key)) || null;
    }
    tell(f, now) { if (f.type === 'lost') f.ids.forEach(id => this.told.add('lost' + id)); else if (f.type === 'link') f.brands.forEach(b => this.told.add('link' + b)); else if (f.type === 'often') { this.oftenAt = now; this.drops = []; } else this.told.add(f.key); }
    // 알린 문제가 풀렸는지
    solved(f, s) { return f.type === 'bt' ? s.power === 'on' : f.type === 'link' ? s.links.every(l => !f.brands.includes(l.brand) || l.ready) : f.type === 'lost' && f.ids.every(id => (s.heard || []).includes(id)); }
  }
  // 발열 안내: 조명이 켜진 채로 화면을 오래 켜 두었는지 셉니다. 온도를 재는 것이 아닙니다.
  const W = { after: 600000, again: 1800000, gap: 60000 }; // 10분, 다시 알리기까지 30분, 이보다 짧게 끄거나 다른 앱에 다녀온 것은 이어서 셉니다
  class Warm {
    constructor() { this.since = 0; this.seen = 0; this.told = 0; }
    // s: { now, awake(화면이 보임), lit(켜진 조명 수) }. 알릴 때가 되면 true. 보여 준 뒤 tell()을 부릅니다.
    look(s) {
      if (!s.awake || !s.lit) { if (s.now - this.seen > W.gap) this.since = 0; return false; }
      if (!this.since || s.now - this.seen > W.gap) { this.since = s.now; this.told = 0; } this.seen = s.now;
      return s.now - this.since >= W.after && (!this.told || s.now - this.told >= W.again);
    }
    tell(now) { this.told = now; }
    get mins() { return Math.floor((this.seen - this.since) / 60000); }
  }
  const api = { Care, Warm, T, W };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LRCare = api;
})(typeof self !== 'undefined' ? self : this);
