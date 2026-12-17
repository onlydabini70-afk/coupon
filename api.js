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
    return fetch(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow'
    }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  function demoReset() { try { localStorage.removeItem(DKEY); localStorage.removeItem('ohc_mine'); } catch (e) {} }
  return { call: call, demo: demo, demoReset: demoReset };
})();
