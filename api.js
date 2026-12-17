/* 자판기 ↔ 서버(구글 Apps Script). config.js 의 COUPON_API 가 비어 있으면 '시험판'(이 폰 안에서만, TEST- 번호) */
var API = (function () {
  var URL_ = String(window.COUPON_API || '').trim();
  var demo = !URL_;
  var DKEY = 'ohc_demo_db_v1';
  function r4() { return Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function demoLoad() {
    try { var s = localStorage.getItem(DKEY); if (s) return JSON.parse(s); } catch (e) {}
    var rows = [];
    for (var i = 0; i < 12; i++) rows.push({ code: 'TEST-' + r4() + '-' + r4(), wpl: '', kakao: '', dev: '', at: '' });
    var db = { rows: rows, open: true, key: 'test' };
    demoSave(db);
    return db;
  }
  function demoSave(db) { try { localStorage.setItem(DKEY, JSON.stringify(db)); } catch (e) {} }
  function nowStr() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function call(req) {
    if (demo) {
      return new Promise(function (ok) {
        setTimeout(function () {
          var db = demoLoad(), r = CORE.handle(req, db, nowStr());
          if (r.dirty) demoSave(db);
          ok(JSON.parse(JSON.stringify(r.res)));
        }, 300 + Math.random() * 400);
      });
    }
    return once(req, req.a === 'claim' ? 35000 : 20000).catch(function (e) {
      /* 폰 연결이 중간에 끊기면 한 번 더 (같은 폰·같은 닉네임은 서버가 같은 번호를 돌려줘서 두 장 안 나감) */
      return new Promise(function (ok) { setTimeout(ok, 800); }).then(function () { return once(req, 35000); });
    });
  }
  /* 응답이 안 오면 끝없이 '덜컹덜컹'에 멈추지 않게 시간 제한 (서버는 몰릴 때 최대 25초 줄 섬) */
  function once(req, ms) {
    var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer;
    var f = fetch(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow',
      cache: 'no-store',
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
    var t = new Promise(function (_, no) {
      timer = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} no(new Error('timeout')); }, ms);
    });
    return Promise.race([f, t]).then(function (v) { clearTimeout(timer); return v; },
      function (e) { clearTimeout(timer); throw e; });
  }
  function demoReset() { try { localStorage.removeItem(DKEY); localStorage.removeItem('ohc_mine'); } catch (e) {} }
  return { call: call, demo: demo, demoReset: demoReset };
})();
