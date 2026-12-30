// 불러온 도면의 벽, 바닥, 가구, 장비, 이동 경로를 배치도 바닥에 실제 크기 비율로 그립니다. 조작은 받지 않습니다.
(function (root) {
  'use strict';
  const LINE = '#8b8d92', SOFT = '#5b5e64', FILL = '#1b1c1fcc', PAPER = '#060607', TAU = Math.PI * 2;
  const ROUND = ['rtable', 'stool', 'plant', 'rrug', 'prop', 'mic', 'noise', 'gimbal'], BAR = ['slider', 'dolly', 'crane', 'boom'];
  // g의 원점은 물건 가운데, 단위는 도면 단위입니다. lw는 화면에서 약 1.5px인 선 굵기입니다.
  function shape(g, s, lw) {
    const { kind: k, w, h } = s, x = -w / 2, y = -h / 2, box = (a, b, c, d, r) => { g.beginPath(); g.rect(a, b, c, d); if (r) g.fill(); g.stroke(); }, line = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(p[i], p[i + 1]); g.lineTo(p[i + 2], p[i + 3]); } g.stroke(); }, oval = (a, b, c, d) => { g.beginPath(); g.ellipse(a, b, c, d, 0, 0, TAU); g.fill(); g.stroke(); };
    g.fillStyle = FILL; g.strokeStyle = LINE; g.lineWidth = lw; g.setLineDash([]);
    if (k === 'floor') { g.fillStyle = '#ffffff0a'; g.strokeStyle = '#ffffff26'; return box(x, y, w, h, true); }
    if (k === 'rug' || k === 'rrug' || k === 'silk') { g.fillStyle = '#ffffff0a'; g.strokeStyle = k === 'silk' ? LINE : SOFT; g.setLineDash([6, 4]); k === 'rrug' ? oval(0, 0, w / 2, h / 2) : box(x, y, w, h, true); return g.setLineDash([]); }
    if (k === 'axis') { g.strokeStyle = SOFT; g.setLineDash([14, 8]); line(x, 0, -x, 0); return g.setLineDash([]); }
    if (k === 'win') { g.fillStyle = PAPER; box(x, y, w, h, true); return line(x, 0, -x, 0); }
    // 문은 경첩이 원점이고 오른쪽으로 닫힙니다.
    if (k === 'door') { g.strokeStyle = PAPER; g.lineWidth = 9; line(0, 0, w, 0); g.strokeStyle = SOFT; g.lineWidth = lw; g.setLineDash([4, 3]); g.beginPath(); g.arc(0, 0, w, -Math.PI / 2, 0); g.stroke(); g.setLineDash([]); g.strokeStyle = LINE; g.lineWidth = Math.max(lw, 3); return line(0, 0, 0, -w); }
    if (k === 'column' || k === 'tv') { g.fillStyle = SOFT; return box(x, y, w, h, true); }
    if (k === 'flag') { g.fillStyle = '#000'; return box(x, y, w, h, true); }
    if (k === 'tripod') { line(0, 0, x, 0, 0, 0, w / 4, h * .43, 0, 0, w / 4, -h * .43); return; }
    if (k === 'bike') { oval(x + w * .22, 0, w * .22, h * .2); oval(-x - w * .22, 0, w * .22, h * .2); return line(x + w * .22, 0, -x - w * .22, 0, w * .3, y, w * .3, -y); }
    if (ROUND.includes(k)) return oval(0, 0, w / 2, h / 2);
    box(x, y, w, h, true);
    if (k === 'sofa' || k === 'armchair') { const t = Math.min(w, h) * .28; line(x + t, y + t, -x - t, y + t, x + t, y + t, x + t, -y, -x - t, y + t, -x - t, -y); }
    else if (k === 'chair') line(x, y + h * .28, -x, y + h * .28);
    else if (k === 'bed') { box(x + w * .08, y + h * .07, w * .38, h * .2); box(w * .04, y + h * .07, w * .38, h * .2); line(x, y + h * .4, -x, y + h * .4); }
    else if (k === 'stairs') { for (let i = 1; i < 8; i++) line(x, y + h * i / 8, -x, y + h * i / 8); line(0, -y - h * .08, 0, y + h * .08, 0, y + h * .08, -w * .1, y + h * .18, 0, y + h * .08, w * .1, y + h * .18); }
    else if (k === 'shelf' || k === 'wardrobe') { g.strokeStyle = SOFT; line(x, y, -x, -y, x, -y, -x, y); }
    else if (k === 'tub' || k === 'sink') box(x + w * .16, y + h * .2, w * .68, h * .6);
    else if (k === 'fridge' || k === 'toilet') line(x, y + h * .34, -x, y + h * .34);
    else if (k === 'car') { line(w * .12, y + h * .12, w * .28, y + h * .22, w * .28, y + h * .22, w * .28, -y - h * .22, w * .28, -y - h * .22, w * .12, -y - h * .12); line(-w * .32, y + h * .15, -w * .32, -y - h * .15); }
    else if (BAR.includes(k)) line(x, 0, -x, 0);
  }

  // at: { x, y, w, h } 배치도가 화면에 놓인 자리(px). pins: 이름이 겹치지 않게 비켜 갈 곳
  function draw(g, room, at, pins) {
    const X = v => at.x + v * at.w, Y = v => at.y + v * at.h, kx = at.w * room.ux, ky = at.h * room.uy, lw = 1.5 / Math.max(.01, Math.min(kx, ky));
    g.lineCap = g.lineJoin = 'round';
    const each = s => { g.save(); g.translate(X(s.x), Y(s.y)); g.scale(kx, ky); g.rotate(s.r * Math.PI / 180); g.scale(s.fx ? -1 : 1, s.fy ? -1 : 1); shape(g, s, lw); g.restore(); };
    room.shapes.filter(s => s.kind === 'floor').forEach(each);
    g.strokeStyle = '#6d7076'; for (const w of room.walls) { g.lineWidth = Math.max(2, w.t * Math.min(kx, ky)); g.beginPath(); g.moveTo(X(w.x1), Y(w.y1)); g.lineTo(X(w.x2), Y(w.y2)); g.stroke(); }
    room.shapes.filter(s => s.kind !== 'floor').forEach(each);
    g.strokeStyle = g.fillStyle = LINE; g.lineWidth = 1.5;
    for (const p of room.paths) {
      g.setLineDash([7, 6]); g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q.x), Y(q.y)) : g.moveTo(X(q.x), Y(q.y))); g.stroke(); g.setLineDash([]);
      const a = p[p.length - 2], b = p[p.length - 1], r = Math.atan2(Y(b.y) - Y(a.y), X(b.x) - X(a.x)); g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(r); g.beginPath(); g.moveTo(0, 0); g.lineTo(-10, -5); g.lineTo(-10, 5); g.fill(); g.restore();
    }
    // 이름은 물건 안에 들어갈 만큼 커졌을 때만 적습니다. 확대하면 더 보입니다. 반사판처럼 가는 것은 아래에 적습니다.
    g.font = '500 11px -apple-system, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = PAPER; g.fillStyle = '#a6a8ad'; const put = [];
    for (const s of room.shapes) {
      if (!s.name) continue; const w = g.measureText(s.name).width, a = s.r * Math.PI / 180, x = X(s.x), y = Y(s.y) + (s.h * ky < 16 ? (Math.abs(Math.sin(a)) * s.w + Math.abs(Math.cos(a)) * s.h) * ky / 2 + 9 : 0); if (w > Math.max(s.w * kx, s.h * ky) + 12) continue;
      const b = [x - w / 2 - 3, y - 8, x + w / 2 + 3, y + 8], hit = q => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3]; if (put.some(hit) || pins.some(hit)) continue; put.push(b); g.strokeText(s.name, x, y); g.fillText(s.name, x, y);
    }
  }
  root.LRRoom = { draw };
})(self);
