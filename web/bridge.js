// 실행 환경과 이어 주는 부분. app: iOS 앱, web: 블루투스를 지원하는 브라우저(Bluefy, Chrome), demo: 가상 조명 미리보기
(function (root) {
  'use strict';
  const port = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.native;
  const calls = new Map(); let n = 0; const subs = {};
  const call = (op, args) => new Promise((ok, no) => { const id = ++n; calls.set(id, { ok, no }); port.postMessage({ id, op, ...args }); });
  root.LRNative = {
    done(id, value, error) { const c = calls.get(id); if (!c) return; calls.delete(id); error ? c.no(new Error(error)) : c.ok(value); },
    event(e, d) { for (const f of [...(subs[e] || [])]) f(d); }
  };
  const on = (e, f) => { (subs[e] = subs[e] || []).push(f); return () => { subs[e] = subs[e].filter(x => x !== f); }; };
  const bt = { on: (e, f) => { const off = on(e, f); if (e === 'state') call('bt.state', {}).then(f); return off; }, scan: v => { call('bt.scan', { on: !!v }).catch(() => {}); }, connect: id => call('bt.connect', { dev: id }), disconnect: id => call('bt.disconnect', { dev: id }), notify: (id, char) => call('bt.notify', { dev: id, char }), write: (id, char, hex) => call('bt.write', { dev: id, char, hex }) };

  // ── 웹 블루투스: 주변을 마음대로 찾을 수 없고, 사용자가 창에서 고른 조명에만 연결할 수 있습니다 ──
  function webBluetooth(api) {
    // Bluefy는 숫자로 쓴 서비스 번호를 읽지 못한다고 알려져 있어 전체 주소로 적습니다.
    const devs = new Map(), open = new Map(), full = c => `0000${c}-0000-1000-8000-00805f9b34fb`, S = ['1827', '1828', 'fff0'].map(full), short = u => String(u).toLowerCase().replace(/^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/, '$1'), KNOWN = 'light-remote-devices';
    const fire = (e, d) => root.LRNative.event(e, d), limit = (p, ms, m) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(m)), ms))]);
    let known = {}; try { known = JSON.parse(localStorage.getItem(KNOWN)) || {}; } catch {}
    const keep = () => { try { localStorage.setItem(KNOWN, JSON.stringify(known)); } catch {} };
    const add = d => { if (devs.has(d.id)) return d; devs.set(d.id, d); d.addEventListener('gattserverdisconnected', () => { if (open.delete(d.id)) fire('disconnect', { id: d.id }); }); return d; };
    if (api.getDevices) api.getDevices().then(l => l.forEach(add), () => {});
    let fresh = null; setInterval(() => { if (fresh) fire('adv', fresh); }, 3000);
    return {
      manual: true,
      on(e, f) { const off = on(e, f); if (e === 'state') Promise.resolve(api.getAvailability ? api.getAvailability() : true).then(v => f(v ? 'on' : 'off'), () => f('on')); return off; },
      scan() {},
      // 새 조명 고르기(등록 전) 또는 등록된 조명 고르기(연결). 브라우저가 서비스로 가려내지 못하는 경우가 있어 all이면 주변 기기를 모두 보여 줍니다.
      async pick(kind, all) {
        let d; try { d = await api.requestDevice(all ? { acceptAllDevices: true, optionalServices: S } : { filters: [{ services: [full(kind === 'new' ? '1827' : '1828')] }], optionalServices: S }); if (!d) throw 0; }
        catch (e) { if (e && e.message) throw e; throw Object.assign(new Error('기기를 고르지 못했습니다.'), { name: 'NotFoundError', raw: String(e) }); } // Bluefy는 목록이 그냥 닫히면 오류 대신 숫자만 돌려줍니다
        add(d); if (kind === 'new') { fresh = { id: d.id, name: d.name || '', rssi: -50, services: ['1827'], data: {} }; fire('adv', fresh); } return d.id; },
      known: brand => (known[brand] || []).filter(id => devs.has(id)),
      remember(brand, id) { if (fresh && fresh.id === id) fresh = null; known[brand] = [id, ...(known[brand] || []).filter(x => x !== id)].slice(0, 20); keep(); },
      forget(brand, id) { known[brand] = (known[brand] || []).filter(x => x !== id); keep(); },
      async connect(id) {
        const d = devs.get(id); if (!d) throw new Error('조명을 다시 골라 주세요.'); if (fresh && fresh.id === id) fresh = null;
        try {
          const g = await limit(d.gatt.connect(), 15000, '조명에 연결하지 못했습니다. 다른 앱이 연결 중이면 그 앱을 닫으세요.'), chars = {};
          for (const s of await g.getPrimaryServices()) for (const c of await s.getCharacteristics()) chars[short(c.uuid)] = c;
          open.set(id, { d, chars, tail: Promise.resolve() }); return { max: 20, chars: Object.keys(chars) };
        } catch (e) { try { d.gatt.disconnect(); } catch {} throw e; }
      },
      async disconnect(id) { const o = open.get(id); open.delete(id); if (o) o.d.gatt.disconnect(); },
      async notify(id, char) { const o = open.get(id), c = o && o.chars[char]; if (!c) throw new Error('조명과 연결이 끊겼습니다.'); if (!c.lrOn) { c.lrOn = true; c.addEventListener('characteristicvaluechanged', e => { const v = e.target.value; fire('notify', { id, char, hex: root.LRCrypto.hex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) }); }); } await c.startNotifications(); },
      // 브라우저는 동시에 하나만 쓸 수 있으므로 차례로 보냅니다.
      write(id, char, h) { const o = open.get(id), c = o && o.chars[char]; if (!c) return Promise.reject(new Error('조명과 연결이 끊겼습니다.')); const b = root.LRCrypto.unhex(h), p = o.tail.then(() => c.writeValueWithoutResponse ? c.writeValueWithoutResponse(b) : c.writeValue(b)); o.tail = p.catch(() => {}); return p; }
    };
  }
  const web = !port && root.navigator && navigator.bluetooth && root.self === root.top && !/preview/.test(location.hash) && /^http/.test(location.protocol);
  const mode = port ? 'app' : web ? 'web' : 'demo', KEY = web ? 'light-remote-web' : 'light-remote-ios-demo';
  if (web) {
    if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {}); // 인터넷이 없는 현장에서도 열리게 저장
    const awake = () => navigator.wakeLock && document.visibilityState === 'visible' && navigator.wakeLock.request('screen').catch(() => {}); document.addEventListener('visibilitychange', awake); document.addEventListener('pointerdown', awake, { once: true });
  }
  root.LRBridge = {
    native: !!port, mode, real: mode !== 'demo', bt: web ? webBluetooth(navigator.bluetooth) : bt, on,
    load: async () => { if (port) return JSON.parse(await call('load', {}) || 'null'); if (web) return JSON.parse(localStorage.getItem(KEY)); try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
    save: async s => { if (port) return call('save', { text: s }); if (web) return localStorage.setItem(KEY, s); try { localStorage.setItem(KEY, s); } catch {} },
    share: (name, text) => port ? call('share', { name, text }) : Promise.reject(new Error('여기서는 공유 대신 복사를 쓰세요.')),
    // 글을 바로 공유 창으로. 'copy'가 돌아오면 공유 창이 없는 브라우저입니다.
    send: async (name, text) => { if (port) { await call('share', { name, text }); return 'share'; } if (!navigator.share) return 'copy'; try { await navigator.share({ title: name, text }); return 'share'; } catch (e) { return e.name === 'AbortError' ? 'cancel' : 'copy'; } },
    // 앱: 새 버전을 미리 받아 둡니다. 웹: 배포된 버전 번호만 보고, 새로고침하면 받습니다. 화면이 끝까지 열렸다고 알려야 이 버전을 계속 씁니다.
    ready: () => { if (port) call('page.ready', {}).catch(() => {}); },
    update: port ? { state: () => call('update.state', {}), check: () => call('update.check', {}), apply: () => call('update.apply', {}) } : web ? { check: async () => { const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) throw new Error('버전 정보를 받지 못했습니다.'); const next = (await r.json()).build, build = +document.querySelector('meta[name=build]').content; return { build, next, state: next > build ? 'ready' : 'current' }; }, apply: async () => location.reload() } : null,
    haptic: k => { if (port) call('haptic', { kind: k || 'light' }).catch(() => {}); }
  };
})(typeof self !== 'undefined' ? self : this);
