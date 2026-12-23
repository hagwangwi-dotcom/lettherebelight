const C = require('../web/crypto.js'), n = require('crypto'), a = require('assert'), H = C.unhex, h = C.hex;
const is = (x, y, m) => a.strictEqual(typeof x === 'number' ? x : h(x), y, m);
is(C.aes(H('2b7e151628aed2a6abf7158809cf4f3c'), new Uint8Array(16)), '7df76b0c1ab899b33e42f047b91b546f');
for (const [i, o] of [['', 'bb1d6929e95937287fa37d129b756746'], ['6bc1bee22e409f96e93d7e117393172a', '070a16b46b4d4144f79bdd9dd04a287c'], ['6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411', 'dfa66747de9ae63030ca32611497c827']]) is(C.cmac(H('2b7e151628aed2a6abf7158809cf4f3c'), H(i)), o);
// 블루투스 메시 규격서 8.1절 시험값
is(C.s1('test'), 'b73cefbd641ef2ea598c2b6efb62f79c');
is(C.k1(H('3216d1509884b533248541792b877f98'), H('2ba14ffa0df84a2831938d57d276cab4'), H('5a09d60797eeb4478aada59db3352a0d')), 'f6ed15a8934afbe7d83e8dcb57fcf5d7');
const net = H('7dd7364cd842ad18c17c2b820c84c3d6'), k = C.k2(net, [0]);
is(k.nid, 0x68); is(k.enc, '0953fa93e7caac9638f58820220a398e'); is(k.priv, '8b84eedec100067d670971dd2aa700cf'); is(C.k3(net), '3ecaff672f673370'); is(C.k4(H('63964771734fbd76e3b40519d1d94a48')), 0x26);
for (let i = 0; i < 200; i++) {
  const key = n.randomBytes(16), non = n.randomBytes(13), p = n.randomBytes(i % 50), t = i % 2 ? 4 : 8, c = n.createCipheriv('aes-128-ccm', key, non, { authTagLength: t }), e = Buffer.concat([c.update(p), c.final(), c.getAuthTag()]);
  is(C.ccmEnc(key, non, p, t), e.toString('hex')); is(C.ccmDec(key, non, e, t), p.toString('hex')); e[e.length - 1] ^= 1; a.strictEqual(C.ccmDec(key, non, e, t), null);
}
for (let i = 0; i < 12; i++) { const e = n.createECDH('prime256v1'); e.generateKeys(); const k = C.keyPair(), s = e.computeSecret(Buffer.concat([Buffer.from([4]), k.pub])); is(C.ecdh(k.d, new Uint8Array(e.getPublicKey().subarray(1))), s.toString('hex')); }
a.throws(() => C.ecdh(5n, new Uint8Array(64).fill(7)));
console.log('암호 계산: 표준 시험값과 Node 표준 라이브러리 결과가 모두 일치');
