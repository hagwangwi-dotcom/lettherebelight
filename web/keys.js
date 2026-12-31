// 앱 안의 화면 키보드. 아이패드 키보드가 뜨지 않을 때만 나옵니다. (Swift Playgrounds 4.7과 iPadOS 27에서 실행한 앱은 키보드가 뜨지 않습니다)
(function (root) {
  'use strict';
  // ── 한글 조합(두벌식) ──
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const MIX = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ', ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' }, CUT = Object.fromEntries(Object.entries(MIX).map(([k, v]) => [v, k]));
  const syl = s => s.c && s.v ? String.fromCharCode(0xac00 + (CHO.indexOf(s.c) * 21 + JUNG.indexOf(s.v)) * 28 + (s.t ? JONG.indexOf(s.t) : 0)) : s.c || s.v || '';
  // 누를 때마다 { del: 지울 글자 수, ins: 넣을 글자 }를 돌려줍니다. 조합 중인 글자는 늘 커서 바로 앞의 한 글자입니다.
  class Hangul {
    constructor() { this.end(); }
    end() { this.s = { c: '', v: '', t: '' }; }
    get on() { return !!syl(this.s); }
    press(k) {
      const s = this.s, del = this.on ? 1 : 0, fresh = n => { const old = syl(s); this.s = { c: '', v: '', t: '', ...n }; return old; }; let kept = '';
      if (JUNG.includes(k)) {
        if (s.t) { const p = CUT[s.t], c = p ? p[1] : s.t; s.t = p ? p[0] : ''; kept = fresh({ c, v: k }); }
        else if (!s.v) s.v = k; else if (MIX[s.v + k]) s.v = MIX[s.v + k]; else kept = fresh({ v: k });
      } else if (s.c && s.v && !s.t && JONG.includes(k)) s.t = k; else if (s.t && MIX[s.t + k]) s.t = MIX[s.t + k]; else kept = fresh({ c: k });
      return { del, ins: kept + syl(this.s) };
    }
    back() { const s = this.s, k = s.t ? 't' : s.v ? 'v' : 'c'; s[k] = CUT[s[k]] ? CUT[s[k]][0] : ''; return { del: 1, ins: syl(s) }; }
  }
  root.LRHangul = Hangul;
  if (typeof document === 'undefined') return;

  // ── 자판 ──
  const rows = s => s.split('|').map(r => r.split(' ')), NUM = '1 2 3 4 5 6 7 8 9 0', FOOT = ['lang', 'page', '@', ' ', '.', '-', 'enter'];
  const PAD = {
    ko: [rows(`${NUM}|ㅂ ㅈ ㄷ ㄱ ㅅ ㅛ ㅕ ㅑ ㅐ ㅔ|ㅁ ㄴ ㅇ ㄹ ㅎ ㅗ ㅓ ㅏ ㅣ|shift ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ del`), rows(`${NUM}|ㅃ ㅉ ㄸ ㄲ ㅆ ㅛ ㅕ ㅑ ㅒ ㅖ|ㅁ ㄴ ㅇ ㄹ ㅎ ㅗ ㅓ ㅏ ㅣ|shift ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ del`)],
    en: [rows(`${NUM}|q w e r t y u i o p|a s d f g h j k l|shift z x c v b n m del`), rows(`${NUM}|Q W E R T Y U I O P|A S D F G H J K L|shift Z X C V B N M del`)],
    sym: rows(`${NUM}|! # $ % ^ & * ( ) _|+ = / \\ | < > [ ] ~`.replace('| <', '\u0001 <') + `|' " : ; ? \` { } , del`).map(r => r.map(k => k === '\u0001' ? '|' : k)),
    num: rows('1 2 3|4 5 6|7 8 9|. 0 del')
  };
  const NAME = { del: '지우기', shift: '윗글쇠', ' ': '띄어쓰기', hide: '키보드 닫기' }, ART = {
    del: '<path d="M9 6h11v12H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5"/>', shift: '<path d="M12 4l7.5 8H16v7H8v-7H4.5z"/>', hide: '<path d="M4 5h16v9H4zM7.5 8h.01M11 8h.01M14.5 8h.01M8 11h8M9 18l3 3 3-3"/>'
  };
  const TYPE = 'textarea,input:not([type]),input[type=text],input[type=email],input[type=password],input[type=search]';
  const latin = el => /email|password/.test(el.type) || /password/.test(el.autocomplete); // 이메일과 비밀번호는 영문부터, 나머지는 마지막에 쓰던 자판부터
  const text = el => !!(el && el.matches && el.matches(TYPE) && !el.readOnly && !el.disabled);

  root.LRKeys = o => {
    const box = document.createElement('div'), H = new Hangul(), html = document.documentElement, view = root.visualViewport; box.id = 'keys'; box.popover = 'manual'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '화면 키보드');
    let el = null, last = 'ko', lang = 'ko', page = 'ko', up = 0, shown = false, missing = false, off = false, dirty = false, mark = null, timer, watch, hold, tall = 0, wide = 0, tapped = 0;
    const height = () => view ? view.height * view.scale : innerHeight, system = () => { if (wide !== innerWidth) { wide = innerWidth; tall = 0; } tall = Math.max(tall, innerHeight, height()); return tall - height() > 120; };
    const caret = () => { try { return el.selectionStart === el.selectionEnd ? el.selectionStart : -1; } catch { return null; } };

    // ── 글자 넣기. 되도록 브라우저의 입력으로 넣어 커서, 최대 글자 수, 입력 이벤트가 그대로 동작하게 합니다 ──
    function put(del, ins) {
      if (del) edit('delete', '', () => [1, '']); if (ins) edit('insertText', ins, () => [0, ins]); mark = [el, el.value, caret()];
    }
    function edit(cmd, ins, raw) {
      const was = el.value; let sel = false; try { sel = el.selectionStart !== el.selectionEnd; } catch {}
      try { document.execCommand(cmd, false, ins); } catch {} if (el.value !== was) return;
      let a = was.length, b = a; try { if (el.selectionStart != null) { a = el.selectionStart; b = el.selectionEnd; } } catch {}
      const [d, add] = raw(); if (d && !sel) a = Math.max(0, a - 1); if (a === b && !add) return; const v = was.slice(0, a) + add + was.slice(b); if (el.maxLength >= 0 && v.length > el.maxLength) return;
      el.value = v; dirty = true; try { el.setSelectionRange(a + add.length, a + add.length); } catch {} el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: d ? 'deleteContentBackward' : 'insertText', data: add || null }));
    }
    function key(k) {
      if (!el || !el.isConnected) return hide(); if (document.activeElement !== el) el.focus({ preventScroll: true });
      if (!mark || mark[0] !== el || mark[1] !== el.value || mark[2] !== caret()) H.end(); // 커서를 옮겼거나 다른 곳에서 바꿨으면 조합을 끝냅니다
      if (k === 'hide') return hide(); if (k === 'shift') { up = up === 2 ? 0 : up === 1 ? (Date.now() - tapped < 400 ? 2 : 0) : 1; tapped = Date.now(); return draw(); }
      if (k === 'lang') { lang = page = page === 'sym' ? lang : page === 'ko' ? 'en' : 'ko'; if (!latin(el)) last = lang; up = 0; H.end(); return draw(); }
      if (k === 'page') { page = page === 'sym' ? lang : 'sym'; up = 0; H.end(); return draw(); }
      if (k === 'enter') { H.end(); return enter(); }
      if (k === 'del') { if (H.on) { const r = H.back(); put(r.del, r.ins); } else put(1, ''); return; }
      if (/[ㄱ-ㅣ]/.test(k)) { const r = H.press(k); put(r.del, r.ins); const c = caret(); if (!(c == null ? el.value.includes(r.ins) : el.value.slice(0, c).endsWith(r.ins))) H.end(); } else { H.end(); put(0, k); }
      if (up === 1) { up = 0; draw(); }
    }
    const rest = () => { const f = el.form, L = f ? [...f.elements].filter(x => text(x) && x.offsetParent) : []; return L[L.indexOf(el) + 1]; };
    function enter() {
      if (el.tagName === 'TEXTAREA') return put(0, '\n'); const n = rest(), f = el.form;
      if (n) { settle(); n.focus({ preventScroll: true }); return show(n); }
      const go = f && f.querySelector('button:not([type=button])'); settle(); hide(); if (go) { if (!go.disabled) go.click(); } else document.activeElement && document.activeElement.blur();
    }
    const settle = () => { if (dirty && el) { dirty = false; el.dispatchEvent(new Event('change', { bubbles: true })); } };

    // ── 그리기 ──
    function draw() {
      const num = page === 'num', P = num ? PAD.num : page === 'sym' ? PAD.sym : PAD[page][up ? 1 : 0], end = el.tagName === 'TEXTAREA' ? '줄바꿈' : rest() ? '다음' : '완료';
      const cap = k => ART[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ART[k]}</svg>` : k === 'lang' ? (page === 'sym' ? (lang === 'ko' ? '가나다' : 'abc') : '한/영') : k === 'page' ? (page === 'sym' ? (lang === 'ko' ? '가나다' : 'abc') : '#+=') : k === 'enter' ? end : k === ' ' ? '' : k.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
      const foot = num ? ['-', 'hide', 'enter'] : [...FOOT.filter(k => page !== 'sym' || k !== 'lang'), 'hide'];
      box.className = num ? 'num' : ''; box.innerHTML = [...P, foot].map(r => `<div>${r.map(k => { const q = k.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), w = { ' ': 'sp', enter: 'go', shift: 'fn', del: 'fn', lang: 'fn', page: 'fn', hide: 'fn' }[k] || ''; return `<button type="button" tabindex="-1" data-k="${q}" class="${w}"${NAME[k] ? ` aria-label="${NAME[k]}"` : ''}${k === 'shift' ? ` aria-pressed="${!!up}"${up === 2 ? ' data-lock' : ''}` : ''}>${cap(k)}</button>`; }).join('')}</div>`).join('');
    }
    function show(to) {
      if (!text(to)) return; if (el !== to) { settle(); H.end(); mark = null; el = to; up = 0; lang = latin(to) ? 'en' : last; page = /numeric|decimal/.test(to.inputMode) ? 'num' : lang; }
      const home = to.closest('dialog') || document.body; if (box.parentNode !== home) { if (box.isConnected && box.matches(':popover-open')) box.hidePopover(); home.append(box); }
      draw(); if (!box.matches(':popover-open')) box.showPopover(); shown = true; html.classList.add('kb'); html.style.setProperty('--kb', box.offsetHeight + 'px'); to.scrollIntoView({ block: 'nearest' });
      clearInterval(watch); watch = setInterval(() => { if (!el || !el.isConnected || document.activeElement !== el) hide(); else if (system()) { missing = false; hide(); } }, 250); // 아이패드 키보드가 뜨면 비켜 줍니다
    }
    function hide() { clearInterval(watch); clearInterval(hold); clearTimeout(hold); settle(); H.end(); el = mark = null; if (!shown) return; shown = false; if (box.matches(':popover-open')) box.hidePopover(); box.remove(); html.classList.remove('kb'); }

    document.addEventListener('click', e => {
      const to = e.target; if (off || !text(to)) return; clearTimeout(timer); if (missing || shown) return show(to);
      system(); timer = setTimeout(() => { if (document.activeElement === to && !system()) { missing = true; show(to); } }, o && o.wait || 700);
    });
    // 진짜 키보드로 치면 이번에는 더 띄우지 않습니다.
    document.addEventListener('keydown', e => { if (e.isTrusted && text(e.target) && e.key.length === 1) { off = true; clearTimeout(timer); hide(); } }, true);
    box.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; clearTimeout(hold); clearInterval(hold);
      if (o && o.tap) o.tap(); if (k === 'enter' || k === 'hide') return; key(k); if (k === 'del') hold = setTimeout(() => { hold = setInterval(() => key('del'), 70); }, 450);
    });
    // 창이 바뀌는 글쇠는 손을 뗄 때 움직입니다. 누를 때 움직이면 뒤에 있던 버튼까지 눌립니다.
    box.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (b && (b.dataset.k === 'enter' || b.dataset.k === 'hide')) key(b.dataset.k); });
    for (const v of ['pointerup', 'pointercancel']) document.addEventListener(v, () => { clearTimeout(hold); clearInterval(hold); }, true);
    for (const v of ['mousedown', 'touchend']) box.addEventListener(v, e => { if (v === 'mousedown') e.preventDefault(); });
    addEventListener('resize', () => { if (shown) html.style.setProperty('--kb', box.offsetHeight + 'px'); });
    return { hide, get shown() { return shown; } };
  };
})(typeof self !== 'undefined' ? self : this);
