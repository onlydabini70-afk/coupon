/* 오사방 WPL 쿠폰 자판기 — 규칙 한 곳 (브라우저 시험판 + 구글 Apps Script 가 같이 씀)
   db = { rows:[{code,wpl,kakao,dev,at}], open:true/false, key:'관리자 열쇠' }
   handle(req, db, now) → { res:{...}, dirty:true/false }  (dirty 면 저장) */
var CORE = (function () {
  function norm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function clean(s, n) {
    return String(s || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').replace(/^[=+\-@\s]+/, '').trim().slice(0, n || 20);
  }
  function cleanCode(s) { return String(s || '').replace(/[\s\u0000-\u001f<>"'`\\]/g, '').slice(0, 64); }
  function counts(db) {
    var used = 0;
    for (var i = 0; i < db.rows.length; i++) if (db.rows[i].wpl) used++;
    return { total: db.rows.length, used: used, left: db.rows.length - used };
  }
  function splitCodes(text) {
    var parts = String(text || '').split(/[\r\n,;\t ]+/), out = [];
    for (var i = 0; i < parts.length; i++) { var c = cleanCode(parts[i]); if (c) out.push(c); }
    return out;
  }
  function handle(req, db, now) {
    req = req || {};
    var a = req.a, i, r, c;
    if (a === 'status') {
      c = counts(db);
      return { res: { ok: true, open: !!db.open, left: c.left, total: c.total } };
    }
    if (a === 'claim') {
      var wpl = clean(req.wpl, 20), kakao = clean(req.kakao, 20), dev = clean(req.dev, 64);
      var nk = norm(wpl);
      if (!nk || !norm(kakao)) return { res: { ok: false, err: 'bad' } };
      for (i = 0; i < db.rows.length; i++) {           // 같은 WPL 닉네임 = 이미 받은 사람
        r = db.rows[i];
        if (r.wpl && norm(r.wpl) === nk) {
          if (dev && r.dev === dev) return { res: { ok: true, again: true, code: r.code, wpl: r.wpl, at: r.at } };
          return { res: { ok: false, err: 'taken' } };
        }
      }
      if (dev) for (i = 0; i < db.rows.length; i++) {  // 같은 폰 = 다른 닉네임으로 또 받기 막기
        r = db.rows[i];
        if (r.wpl && r.dev === dev) return { res: { ok: false, err: 'devtaken', code: r.code, wpl: r.wpl, at: r.at } };
      }
      if (!db.open) return { res: { ok: false, err: 'closed' } };
      for (i = 0; i < db.rows.length; i++) {
        r = db.rows[i];
        if (!r.wpl) {
          r.wpl = wpl; r.kakao = kakao; r.dev = dev || ('x' + now); r.at = now;
          c = counts(db);
          return { res: { ok: true, code: r.code, wpl: wpl, at: now, left: c.left }, dirty: true };
        }
      }
      return { res: { ok: false, err: 'soldout' } };
    }
    /* ---- 여기부터 관리자 ---- */
    if (!db.key || String(req.key || '') !== String(db.key)) return { res: { ok: false, err: 'key' } };
    if (a === 'admin') {
      c = counts(db);
      return { res: { ok: true, open: !!db.open, total: c.total, used: c.used, left: c.left, rows: db.rows } };
    }
    if (a === 'add') {
      var list = splitCodes(req.codes), seen = {}, added = 0, dup = 0;
      for (i = 0; i < db.rows.length; i++) seen[db.rows[i].code] = 1;
      for (i = 0; i < list.length; i++) {
        if (seen[list[i]]) { dup++; continue; }
        seen[list[i]] = 1; db.rows.push({ code: list[i], wpl: '', kakao: '', dev: '', at: '' }); added++;
      }
      c = counts(db);
      return { res: { ok: true, added: added, dup: dup, total: c.total, left: c.left }, dirty: added > 0 };
    }
    if (a === 'open') { db.open = !!req.v; return { res: { ok: true, open: db.open }, dirty: true }; }
    if (a === 'cleartest') {
      var before = db.rows.length;
      db.rows = db.rows.filter(function (x) { return String(x.code).toUpperCase().indexOf('TEST-') !== 0; });
      return { res: { ok: true, removed: before - db.rows.length }, dirty: before !== db.rows.length };
    }
    if (a === 'release') {   // 받은 기록 지우고 번호를 다시 뽑을 수 있게
      for (i = 0; i < db.rows.length; i++) if (db.rows[i].code === req.code) {
        r = db.rows[i]; r.wpl = ''; r.kakao = ''; r.dev = ''; r.at = '';
        return { res: { ok: true }, dirty: true };
      }
      return { res: { ok: false, err: 'none' } };
    }
    if (a === 'delete') {    // 안 나간 번호 하나 빼기
      for (i = 0; i < db.rows.length; i++) if (db.rows[i].code === req.code && !db.rows[i].wpl) {
        db.rows.splice(i, 1); return { res: { ok: true }, dirty: true };
      }
      return { res: { ok: false, err: 'none' } };
    }
    return { res: { ok: false, err: 'what' } };
  }
  return { handle: handle, splitCodes: splitCodes, counts: counts };
})();
