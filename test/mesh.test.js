const { Mesh, split, joiner } = require('../web/mesh.js'), B = require('../web/brands.js'), C = require('../web/crypto.js'), a = require('assert');
const S = { netKey: '7dd7364cd842ad18c17c2b820c84c3d6', appKey: '63964771734fbd76e3b40519d1d94a48', iv: 0x12345678, src: 0x1201, seq: 1, next: 16 }, m = new Mesh({ ...S });
// 블루투스 메시 규격서 8.3절 메시지 #1, #6, 8.4.3절 비컨
a.strictEqual(C.hex(m.network(1, 0, 1, 0x1201, 0xfffd, C.unhex('034b50057e400000010000'), S.iv)), '68eca487516765b5e5bfdacbaf6cb7fb6bff871f035444ce83a670df');
a.strictEqual(C.hex(m.beacon(S.iv)), '0101' + '003ecaff672f67337012345678' + '8ea261582f364f6f');
const dev = C.unhex('9d6dd0e96eb25dc19a40ed9914f8f03f'), msg = C.unhex('0056341263964771734fbd76e3b40519d1d94a48');
const up = C.ccmEnc(dev, C.cat([2, 0], C.be(0x3129ab, 3), C.be(3, 2), C.be(0x1201, 2), C.be(S.iv, 4)), msg, 4);
a.strictEqual(C.hex(up), 'ee9dddfd2169326d23f3afdfcfdc18c52fdef772e0e17308');
// 분할 전송: 순서가 뒤섞이거나 중복되어도 복원되고 확인 응답이 돌아온다
const phone = new Mesh({ ...S, src: 0x7001 }), node = new Mesh({ ...S, src: 0x20 }); node.devKeys.set(0x20, dev); phone.devKeys.set(0x20, dev);
const seg = phone.access(0x20, msg, dev); a.strictEqual(seg.pdus.length, 2);
a.strictEqual(node.receive(seg.pdus[1], 0x20), null); a.strictEqual(node.receive(seg.pdus[1], 0x20), null);
const got = node.receive(seg.pdus[0], 0x20); a.strictEqual(C.hex(got.msg || new Uint8Array()), C.hex(msg)); a.ok(got.dev);
const ack = phone.receive(got.reply); a.deepStrictEqual([ack.ack, ack.zero, ack.block], [true, seg.zero, 3]);
// 재생·위조 방지
const one = phone.access(0x20, B.sidus.power(true)).pdus[0]; a.ok(node.receive(one, 0x20).msg); a.strictEqual(node.receive(one, 0x20), null);
const bad = phone.access(0x20, B.sidus.power(true)).pdus[0]; bad[12] ^= 1; a.strictEqual(node.receive(bad, 0x20), null);
// 번호는 재시작해도 뒤로 가지 않는다
const st = { ...S }, x = new Mesh(st); for (let i = 0; i < 700; i++) x.nextSeq(); a.ok(new Mesh(st).seq >= x.seq);
st.seq = 0xEFFFFF; const y = new Mesh(st), src = st.src; y.nextSeq(); y.nextSeq(); y.nextSeq(); a.ok(y.seq < 100 && st.src !== src);
// Sidus 명령: 공개 문서의 바이트 배치를 따로 계산해 비교하고, 다시 풀어 같은 값인지 확인
const sum = b => { b[0] = 0; b[0] = b.reduce((q, z) => q + z, 0) & 255; return '26' + C.hex(b); };
for (let i = 0; i <= 1000; i += 7) for (const [h, s] of [[0, 0], [359, 100], [240, 81], [17, 3]]) {
  const b = new Uint8Array(10); b[5] = (s & 3) << 6; b[6] = ((h & 7) << 5) | (s >> 2); b[7] = (h >> 3) | ((i & 3) << 6); b[8] = i >> 2; b[9] = 0x81;
  a.strictEqual(C.hex(B.sidus.hsi(i, h, s)), sum(b)); const d = B.sidus.decode(B.sidus.hsi(i, h, s)); a.deepStrictEqual([d.int, d.hue, d.sat], [i / 10, h, s]);
}
for (const k of [2000, 3200, 5600, 10000, 12000]) for (const g of [-100, 0, 70, 100]) { const d = B.sidus.decode(B.sidus.cct(437, k, g)); a.deepStrictEqual([d.int, d.cct, d.gm], [43.7, k, g]); }
{ const b = new Uint8Array(10); b[8] = 1; b[9] = 0x8c; a.strictEqual(C.hex(B.sidus.power(true)), sum(b)); }
for (const k of Object.values(B.MODELS)) for (const n of k.fx) a.strictEqual(B.sidus.effect(n, 500).length, 11);
a.strictEqual(C.hex(B.nanlite.set(3, 4000)).slice(8), '2001030fa00001'); a.strictEqual(C.hex(B.nanlite.set(1, 500)).slice(8), '20010101f40001');
// GATT 크기별 자르기
for (const n of [20, 23, 65, 66, 185]) { const p = C.cat([3], C.random(65)), j = joiner(); let r; for (const q of split(p, n)) { a.ok(q.length <= n); r = j(q) || r; } a.strictEqual(C.hex(r), C.hex(p)); }
console.log('메시 통신: 규격서 시험값, 분할 전송, 위조 방지, 명령 변환 통과');
