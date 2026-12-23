/* שוב ביחד – גרסה ראשונה. הכל נשמר רק בטלפון (localStorage). */
(function () {
  'use strict';
  var C = window.CONTENT;
  var KEY = 'shuv-beyachad-v1';
  var app = document.getElementById('app');
  var S = load();
  var ui = {};            // מצב זמני של המסך (לא נשמר)
  var installEvt = null;

  /* ---------- שמירה ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* אין מקום */ }
  }

  /* ---------- תאריכים ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return window.__TODAY__ || ymd(new Date()); }
  function utc(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function daysBetween(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }
  function dayIdx() { return Math.max(0, daysBetween(S.start, today())); }
  function heDate(s) { var p = s.split('-'); return +p[2] + '.' + +p[1] + '.' + p[0]; }

  /* ---------- סדר אקראי קבוע לכל זוג ---------- */
  function rng(seed) {
    return function () { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function order(n, salt) {
    var r = rng((S.seed ^ salt) >>> 0), a = [], i, j, t;
    for (i = 0; i < n; i++) a.push(i);
    for (i = n - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- טקסט ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nl(s) { return esc(s).replace(/\n/g, '<br>'); }
  function P(k) { return S[k]; }
  function O(k) { return k === 'a' ? 'b' : 'a'; }
  function gw(k, m, f) { return P(k).g === 'm' ? m : f; }
  // self = מי שעונה, other = בן או בת הזוג, subj = מי שהשאלה עליו (במשחק)
  function fill(str, self, other, subj) {
    var g = subj || self;
    return str
      .replace(/\{me\}/g, self.name)
      .replace(/\{you\}/g, other.name)
      .replace(/\{s\}/g, (subj || self).name)
      .replace(/\[([^\]|]*)\|([^\]]*)\]/g, function (m, a, b) { return g.g === 'm' ? a : b; })
      .replace(/<([^>|]*)\|([^>]*)>/g, function (m, a, b) { return other.g === 'm' ? a : b; });
  }
  function both() { return S.a.name + ' ו' + S.b.name; }

  /* ---------- ניווט ---------- */
  function go(route) {
    ui = {};
    if (location.hash === '#' + route) render(); else location.hash = route;
  }
  window.addEventListener('hashchange', function () { ui = {}; render(); });

  function route() { return (location.hash || '#home').slice(1) || 'home'; }

  var NAV = [
    ['home', '🏠', 'בית'],
    ['daily', '💬', 'שאלה'],
    ['game', '🎯', 'משחק'],
    ['challenge', '⭐', 'אתגר'],
    ['journey', '🧭', 'מסע']
  ];

  function render() {
    if (!S) { app.innerHTML = viewSetup(); bindSetup(); return; }
    var r = route(), body;
    switch (r) {
      case 'daily': body = viewDaily(); break;
      case 'history': body = viewHistory(); break;
      case 'game': body = viewGame(); break;
      case 'challenge': body = viewChallenge(); break;
      case 'journey': body = viewJourney(); break;
      case 'settings': body = viewSettings(); break;
      default: r = 'home'; body = viewHome();
    }
    var nav = NAV.map(function (n) {
      var on = n[0] === r || (r === 'history' && n[0] === 'daily');
      return '<button class="nav-btn' + (on ? ' on' : '') + '" data-go="' + n[0] + '" aria-label="' + n[2] + '">' +
        '<span class="nav-ic">' + n[1] + '</span><span>' + n[2] + '</span></button>';
    }).join('');
    app.innerHTML =
      '<header class="top"><div class="brand" data-go="home"><span class="logo">♥</span> שוב ביחד</div>' +
      '<button class="icon-btn" data-go="settings" aria-label="הגדרות">⚙︎</button></header>' +
      '<main class="screen" id="screen">' + body + '</main>' +
      '<nav class="bottom">' + nav + '</nav>';
    window.scrollTo(0, 0);
    var ta = app.querySelector('textarea[autofocus]');
    if (ta) try { ta.focus(); } catch (e) {}
  }

  /* ---------- פעולות ---------- */
  var A = {};
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go],[data-act]');
    if (!el || el.disabled) return;
    if (el.hasAttribute('data-go')) { go(el.getAttribute('data-go')); return; }
    var fn = A[el.getAttribute('data-act')];
    if (fn) { fn(el.getAttribute('data-arg'), el); }
  });
  function btn(label, act, arg, cls) {
    return '<button class="btn ' + (cls || 'primary') + '" data-act="' + act + '"' +
      (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + '>' + label + '</button>';
  }
  function goBtn(label, to, cls) {
    return '<button class="btn ' + (cls || 'ghost') + '" data-go="' + to + '">' + label + '</button>';
  }

  /* ========== פתיחה ========== */
  function genderPick(k, val) {
    return '<div class="seg" role="radiogroup">' +
      '<label><input type="radio" name="g' + k + '" value="m"' + (val === 'm' ? ' checked' : '') + '><span>הוא</span></label>' +
      '<label><input type="radio" name="g' + k + '" value="f"' + (val === 'f' ? ' checked' : '') + '><span>היא</span></label></div>';
  }
  function viewSetup() {
    return '<main class="screen setup">' +
      '<div class="hero"><div class="hero-logo">♥</div><h1>שוב ביחד</h1>' +
      '<p class="lead">עשר דקות ביום, רק שניכם. שאלות, משחק, אתגרים ומסע של 30 יום, כדי לגלות זה את זו מחדש ולמצוא שוב על מה לדבר.</p></div>' +
      '<div class="card">' +
      '<p class="muted">טלפון אחד, שניכם. כשמגיע תור של מישהו, מעבירים לו את הטלפון.</p>' +
      '<label class="field"><span>השם הראשון</span><input id="na" maxlength="20" placeholder="למשל: יוסי" autocomplete="off"></label>' +
      genderPick('a', 'm') +
      '<label class="field"><span>השם השני</span><input id="nb" maxlength="20" placeholder="למשל: דנה" autocomplete="off"></label>' +
      genderPick('b', 'f') +
      '<p class="err" id="err" hidden>צריך למלא את שני השמות.</p>' +
      '<button class="btn primary big" id="startBtn">מתחילים</button>' +
      '</div><p class="tiny center">הכל נשמר רק בטלפון הזה. שום דבר לא נשלח לאף אחד.</p></main>';
  }
  function bindSetup() {
    document.getElementById('startBtn').addEventListener('click', function () {
      var a = document.getElementById('na').value.trim(), b = document.getElementById('nb').value.trim();
      if (!a || !b) { document.getElementById('err').hidden = false; return; }
      var ga = (document.querySelector('input[name=ga]:checked') || {}).value || 'm';
      var gb = (document.querySelector('input[name=gb]:checked') || {}).value || 'f';
      S = {
        v: 1, a: { name: a, g: ga }, b: { name: b, g: gb }, start: today(),
        seed: (Math.random() * 4294967295) >>> 0,
        daily: {}, game: { score: { a: 0, b: 0 }, tries: { a: 0, b: 0 }, next: 'b', cur: null, used: [], rounds: [] },
        ch: { off: {}, done: {}, steps: {} }, j: { done: {}, notes: {} }
      };
      save(); location.hash = 'home'; render();
    });
  }

  /* ========== בית ========== */
  function viewHome() {
    var n = dayIdx() + 1;
    var d = dailyRec(false), dTxt, dCls = '';
    if (!d || (!d.a && !d.b)) dTxt = 'מחכה לשניכם';
    else if (!d.a || !d.b) dTxt = 'מחכה ל' + (d.a ? S.b.name : S.a.name);
    else if (!d.open) { dTxt = 'מוכנה לפתיחה!'; dCls = 'hot'; }
    else { dTxt = 'נפתחה היום ✓'; dCls = 'ok'; }

    var g = S.game, gTxt;
    if (g.cur) gTxt = 'יש סבב באמצע';
    else if (g.tries.a + g.tries.b === 0) gTxt = 'עוד לא שיחקתם';
    else gTxt = S.a.name + ' ' + g.score.a + ' · ' + S.b.name + ' ' + g.score.b;

    var c = chCurrent(), cDone = S.ch.done[c.w];
    var jn = jNext(), jTxt;
    if (jn.n > 30) jTxt = 'סיימתם את המסע! 🎉';
    else if (jn.open) jTxt = 'יום ' + jn.n + ' מחכה לכם';
    else jTxt = 'יום ' + jn.n + ' ייפתח מחר';

    return '<section class="greet"><h1>שלום ' + esc(both()) + '</h1>' +
      '<p class="muted">היום ה־' + n + ' שלכם ב"שוב ביחד"</p></section>' +
      installBanner() +
      '<div class="tiles">' +
      tile('daily', '💬', 'שאלה של היום', dTxt, dCls) +
      tile('game', '🎯', 'כמה אתה מכיר אותי?', gTxt, g.cur ? 'hot' : '') +
      tile('challenge', '⭐', 'האתגר של השבוע', esc(C.challenges[c.idx].t) + (cDone ? ' ✓' : ''), cDone ? 'ok' : '') +
      tile('journey', '🧭', 'מסע של 30 יום', jTxt, jn.open && jn.n <= 30 ? 'hot' : '') +
      '</div>' +
      '<p class="tip">💡 ' + esc(tipOfDay()) + '</p>';
  }
  function tile(to, ic, title, sub, cls) {
    return '<button class="tile ' + (cls || '') + '" data-go="' + to + '"><span class="tile-ic">' + ic + '</span>' +
      '<span class="tile-t">' + title + '</span><span class="tile-s">' + sub + '</span></button>';
  }
  var TIPS = [
    'כשהשני מדבר, נסו להקשיב עד הסוף לפני שאתם עונים.',
    'שאלה טובה שווה יותר מעצה טובה: "ומה הרגשת אז?"',
    'עשר דקות בלי טלפונים עושות יותר מערב שלם מול מסך.',
    'אין תשובות נכונות. יש רק סקרנות.',
    'מחמאה קטנה ביום עושה הבדל גדול בשבוע.',
    'אם נושא מסוים כואב, מותר לעצור ולחזור אליו מחר.',
    'צחוק משותף הוא דרך מצוינת להתקרב מחדש.'
  ];
  function tipOfDay() { return TIPS[dayIdx() % TIPS.length]; }

  function installBanner() {
    if (isStandalone() || S.noInstall) return '';
    var how = installEvt ? btn('הוספה למסך הבית', 'install', null, 'small') :
      (isIOS() ? '<span class="tiny">בספארי: כפתור השיתוף ⬆︎ ואז "הוספה למסך הבית".</span>' :
        '<span class="tiny">בתפריט הדפדפן: "הוספה למסך הבית" או "התקנת אפליקציה".</span>');
    return '<div class="banner"><div><b>שימו את "שוב ביחד" במסך הבית</b><br>' + how + '</div>' +
      '<button class="x" data-act="noInstall" aria-label="סגירה">✕</button></div>';
  }
  function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
  A.noInstall = function () { S.noInstall = true; save(); render(); };
  A.install = function () {
    if (!installEvt) return;
    installEvt.prompt();
    installEvt.userChoice && installEvt.userChoice.then(function () { installEvt = null; render(); });
  };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (S) render(); });

  /* ========== 1. שאלה של היום ========== */
  function dailyRec(create) {
    var t = today(), r = S.daily[t];
    if (!r && create) {
      var ord = order(C.daily.length, 101);
      r = S.daily[t] = { qi: ord[dayIdx() % ord.length], a: null, b: null, open: false, skip: 0 };
      save();
    }
    return r || null;
  }
  function qFor(r, k) { return fill(C.daily[r.qi], P(k), P(O(k))); }

  function viewDaily() {
    var r = dailyRec(true), k = ui.who;
    var head = '<h2 class="sec-t">💬 שאלה של היום</h2>';

    // מסך פרטיות לפני שעונים
    if (k && ui.step === 'confirm') {
      return head + passScreen(k, 'רק ' + esc(P(k).name) + ' ' + gw(k, 'מסתכל', 'מסתכלת') + ' עכשיו?',
        'השאלה והתשובה הן רק בשבילך עד ששניכם תענו.', 'dailyGo', 'כן, זה אני');
    }
    if (k && ui.step === 'answer') {
      return head + '<div class="card">' + who(k) +
        '<p class="q">' + esc(qFor(r, k)) + '</p>' +
        '<textarea id="ans" rows="5" maxlength="800" placeholder="' + gw(k, 'כתוב', 'כתבי') + ' כאן, בכנות ובחופשיות…" autofocus></textarea>' +
        btn('שמירה והסתרה 🔒', 'dailySave', k, 'primary big') +
        btn('ביטול', 'dailyCancel', null, 'ghost') + '</div>';
    }
    if (k && ui.step === 'saved') {
      var o = O(k);
      return head + '<div class="card center pass">' +
        '<div class="lock">🔒</div><h3>התשובה של ' + esc(P(k).name) + ' נשמרה ומוסתרת</h3>' +
        '<p>עכשיו ' + gw(o, 'תורו', 'תורה') + ' של ' + esc(P(o).name) + '. העבירו ' + gw(o, 'לו', 'לה') + ' את הטלפון.</p>' +
        btn(esc(P(o).name) + ', לתורך', 'dailyStart', o, 'primary big') +
        goBtn('אחר כך', 'home') + '</div>';
    }

    // שניהם ענו
    if (r.a && r.b) {
      if (!r.open) {
        return head + '<div class="card center pass"><div class="lock pulse">💌</div>' +
          '<h3>שניכם עניתם!</h3><p>שבו יחד, ופתחו את התשובות ביחד.</p>' +
          btn('לפתוח את התשובות', 'dailyOpen', null, 'primary big') + '</div>';
      }
      return head + reveal(r) +
        '<div class="card soft"><b>עכשיו דברו על זה:</b><ul class="talk">' +
        '<li>מה הפתיע אתכם בתשובה של השני?</li><li>איזו תשובה הייתם רוצים לשמוע עליה עוד?</li></ul></div>' +
        goBtn('השאלות הקודמות שלנו', 'history') + goBtn('חזרה לבית', 'home');
    }

    // מסך פתיחה
    var st = function (kk) {
      var done = !!r[kk];
      return '<div class="st ' + (done ? 'ok' : '') + '"><span class="av">' + esc(P(kk).name.charAt(0)) + '</span>' +
        '<span>' + esc(P(kk).name) + '</span><span class="st-s">' + (done ? gw(kk, 'ענה ✓', 'ענתה ✓') : 'עוד לא') + '</span></div>';
    };
    var btns = '';
    ['a', 'b'].forEach(function (kk) {
      if (!r[kk]) btns += btn(esc(P(kk).name) + ' ' + gw(kk, 'עונה', 'עונה') + ' עכשיו', 'dailyStart', kk, btns ? 'secondary big' : 'primary big');
    });
    return head + '<div class="card">' +
      '<p>שניכם עונים על אותה שאלה, כל אחד בנפרד. התשובות ייפתחו רק כששניכם תענו, ואז תוכלו לדבר עליהן.</p>' +
      '<div class="status">' + st('a') + st('b') + '</div>' + btns +
      (!r.a && !r.b ? btn('להחליף שאלה', 'dailySkip', null, 'link') : '') + '</div>' +
      (Object.keys(S.daily).length > 1 ? goBtn('השאלות הקודמות שלנו', 'history') : '');
  }
  function who(k) {
    return '<div class="who"><span class="av">' + esc(P(k).name.charAt(0)) + '</span>' + esc(P(k).name) + '</div>';
  }
  function passScreen(k, title, sub, act, label) {
    return '<div class="card center pass"><div class="av big">' + esc(P(k).name.charAt(0)) + '</div>' +
      '<h3>' + title + '</h3><p class="muted">' + sub + '</p>' +
      btn(label, act, k, 'primary big') + btn('לא, חזרה', 'dailyCancel', null, 'ghost') + '</div>';
  }
  function reveal(r) {
    return '<div class="reveal">' + ['a', 'b'].map(function (k) {
      return '<div class="card ans"><div class="who"><span class="av">' + esc(P(k).name.charAt(0)) + '</span>' + esc(P(k).name) + '</div>' +
        '<p class="q small">' + esc(qFor(r, k)) + '</p><p class="a-txt">' + nl(r[k]) + '</p></div>';
    }).join('') + '</div>';
  }
  A.dailyStart = function (k) { ui = { who: k, step: 'confirm' }; render(); };
  A.dailyGo = function (k) { ui = { who: k, step: 'answer' }; render(); };
  A.dailyCancel = function () { ui = {}; render(); };
  A.dailySave = function (k) {
    var v = (document.getElementById('ans') || {}).value || '';
    v = v.trim();
    if (!v) { var t = document.getElementById('ans'); if (t) { t.classList.add('shake'); t.placeholder = 'צריך לכתוב משהו, אפילו משפט אחד 🙂'; } return; }
    var r = dailyRec(true);
    r[k] = v; save();
    if (r[O(k)]) { ui = {}; } else { ui = { who: k, step: 'saved' }; }
    render();
  };
  A.dailyOpen = function () { var r = dailyRec(true); r.open = true; save(); render(); };
  A.dailySkip = function () {
    var r = dailyRec(true), ord = order(C.daily.length, 101);
    r.skip = (r.skip || 0) + 1;
    r.qi = ord[(dayIdx() + r.skip * 7) % ord.length];
    save(); render();
  };

  function viewHistory() {
    var days = Object.keys(S.daily).filter(function (d) { return d !== today(); }).sort().reverse();
    var t = S.daily[today()];
    if (t && t.open) days.unshift(today());
    var list = days.map(function (d) {
      var r = S.daily[d];
      if (!(r.a && r.b)) {
        return '<details class="card hist"><summary><span>' + heDate(d) + '</span><span class="muted">לא הושלמה</span></summary>' +
          '<p class="muted">רק ' + esc(r.a ? S.a.name : S.b.name) + ' ' + gw(r.a ? 'a' : 'b', 'ענה', 'ענתה') + ' באותו יום.</p></details>';
      }
      return '<details class="card hist"><summary><span>' + heDate(d) + '</span><span class="muted">' + esc(qFor(r, 'a').slice(0, 38)) + '…</span></summary>' +
        reveal(r) + '</details>';
    }).join('');
    return '<h2 class="sec-t">💬 השאלות הקודמות שלנו</h2>' + (list || '<p class="muted center">עוד אין כאן שאלות קודמות.</p>') +
      goBtn('חזרה לשאלה של היום', 'daily');
  }

  /* ========== 2. כמה אתה מכיר אותי ========== */
  var ROUND = 5;
  function viewGame() {
    var g = S.game, c = g.cur;
    var head = '<h2 class="sec-t">🎯 כמה אתה מכיר אותי?</h2>';
    if (!c) {
      var s = g.next, gu = O(s);
      var score = (g.tries.a + g.tries.b) ?
        '<div class="score">' + ['a', 'b'].map(function (k) {
          return '<div><b>' + esc(P(k).name) + '</b><span>' + g.score[k] + ' / ' + g.tries[k] + '</span><small>ניחושים נכונים</small></div>';
        }).join('') + '</div>' : '';
      return head + score + '<div class="card">' +
        '<p>' + esc(P(s).name) + ' ' + gw(s, 'עונה', 'עונה') + ' בסתר על ' + ROUND + ' שאלות על ' + gw(s, 'עצמו', 'עצמה') +
        ', ואז ' + esc(P(gu).name) + ' ' + gw(gu, 'מנסה', 'מנסה') + ' לנחש מה ' + gw(s, 'הוא ענה', 'היא ענתה') + '. אחר כך מתחלפים.</p>' +
        btn('מתחילים סבב', 'gNew', null, 'primary big') +
        btn('להחליף מי עונה', 'gSwap', null, 'link') + '</div>' + lastRounds();
    }
    var subj = c.s, gu2 = O(subj), q, i;
    if (c.phase === 'ready') {
      return head + '<div class="card center pass"><div class="av big">' + esc(P(subj).name.charAt(0)) + '</div>' +
        '<h3>העבירו את הטלפון ל' + esc(P(subj).name) + '</h3><p class="muted">' + esc(P(gu2).name) + ', לא להציץ 🙈</p>' +
        btn('אני ' + esc(P(subj).name) + ', ' + gw(subj, 'מוכן', 'מוכנה'), 'gPhase', 'answer', 'primary big') +
        btn('ביטול הסבב', 'gCancel', null, 'ghost') + '</div>';
    }
    if (c.phase === 'answer') {
      i = c.ans.length; q = C.game[c.qs[i]];
      return head + progress(i, ROUND) + '<div class="card">' + who(subj) +
        '<p class="muted small">' + gw(subj, 'ענה', 'עני') + ' בכנות על ' + gw(subj, 'עצמך', 'עצמך') + ':</p>' +
        '<p class="q">' + esc(fill(q.q, P(subj), P(gu2), P(subj))) + '</p>' +
        '<div class="opts">' + q.o.map(function (o, j) { return btn(esc(o), 'gAns', j, 'opt'); }).join('') + '</div></div>';
    }
    if (c.phase === 'pass') {
      return head + '<div class="card center pass"><div class="lock">🔒</div>' +
        '<h3>' + esc(P(subj).name) + ' ' + gw(subj, 'סיים', 'סיימה') + '!</h3>' +
        '<p>עכשיו העבירו את הטלפון ל' + esc(P(gu2).name) + '.</p>' +
        btn('אני ' + esc(P(gu2).name) + ', ' + gw(gu2, 'מוכן לנחש', 'מוכנה לנחש'), 'gPhase', 'guess', 'primary big') + '</div>';
    }
    if (c.phase === 'guess') {
      i = c.guess.length; q = C.game[c.qs[i]];
      var fb = ui.fb != null;
      var opts = q.o.map(function (o, j) {
        var cls = 'opt';
        if (fb) { if (j === c.ans[i]) cls += ' right'; else if (j === ui.fb) cls += ' wrong'; }
        return '<button class="btn ' + cls + '" data-act="gGuess" data-arg="' + j + '"' + (fb ? ' disabled' : '') + '>' + esc(o) + '</button>';
      }).join('');
      var res = '';
      if (fb) {
        var ok = ui.fb === c.ans[i];
        res = '<p class="fb ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'בדיוק! ' + pick(['🎉', '👏', '💛']) :
          'לא הפעם. ' + esc(P(subj).name) + ' ' + gw(subj, 'בחר', 'בחרה') + ': ' + esc(q.o[c.ans[i]])) + '</p>' +
          '<p class="tiny">רוצים? ' + esc(P(subj).name) + ' ' + gw(subj, 'יכול', 'יכולה') + ' לספר למה.</p>' +
          btn(i + 1 < ROUND ? 'לשאלה הבאה' : 'לתוצאה', 'gNext', null, 'primary big');
      }
      return head + progress(i, ROUND) + '<div class="card">' + who(gu2) +
        '<p class="muted small">מה ' + esc(P(subj).name) + ' ' + gw(subj, 'ענה', 'ענתה') + '?</p>' +
        '<p class="q">' + esc(fill(q.q, P(subj), P(gu2), P(subj))) + '</p>' +
        '<div class="opts">' + opts + '</div>' + res + '</div>';
    }
    if (c.phase === 'done') {
      var right = c.guess.filter(function (x, j) { return x === c.ans[j]; }).length;
      var msg = right === ROUND ? 'מושלם! ' + esc(P(gu2).name) + ' ' + gw(gu2, 'מכיר', 'מכירה') + ' את ' + esc(P(subj).name) + ' לעומק 💯' :
        right >= 3 ? 'יפה מאוד! ' + gw(gu2, 'אתה מכיר', 'את מכירה') + ' טוב 💛' :
          right >= 1 ? 'יש עוד מה לגלות, וזה החלק הכיף 😊' : 'הפתעות! זו בדיוק ההזדמנות להכיר מחדש 🌱';
      return head + '<div class="card center"><div class="big-num">' + right + ' / ' + ROUND + '</div>' +
        '<h3>' + msg + '</h3><p class="muted">שבו רגע יחד ועברו על התשובות שהפתיעו.</p></div>' +
        '<div class="card">' + c.qs.map(function (qi, j) {
          var qq = C.game[qi], ok = c.guess[j] === c.ans[j];
          return '<div class="row-a"><span>' + (ok ? '✅' : '💭') + '</span><div><div class="small">' + esc(fill(qq.q, P(subj), P(gu2), P(subj))) + '</div>' +
            '<b>' + esc(qq.o[c.ans[j]]) + '</b>' + (ok ? '' : ' <span class="muted small">(ניחוש: ' + esc(qq.o[c.guess[j]]) + ')</span>') + '</div></div>';
        }).join('') + '</div>' +
        btn('עכשיו מתחלפים: ' + esc(P(gu2).name) + ' ' + gw(gu2, 'עונה', 'עונה'), 'gFinish', 'again', 'primary big') +
        btn('סיימנו להיום', 'gFinish', 'home', 'ghost');
    }
    return head;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function progress(i, n) {
    var s = '';
    for (var j = 0; j < n; j++) s += '<span class="' + (j < i ? 'd' : j === i ? 'c' : '') + '"></span>';
    return '<div class="dots">' + s + '</div>';
  }
  function lastRounds() {
    var r = S.game.rounds.slice(-5).reverse();
    if (!r.length) return '';
    return '<div class="card"><b>סבבים אחרונים</b>' + r.map(function (x) {
      return '<div class="row-a"><span>🎯</span><div>' + esc(P(x.g).name) + ' ' + gw(x.g, 'ניחש', 'ניחשה') + ' את ' + esc(P(x.s).name) +
        ': <b>' + x.r + ' / ' + ROUND + '</b> <span class="muted small">' + heDate(x.d) + '</span></div></div>';
    }).join('') + '</div>';
  }
  A.gSwap = function () { S.game.next = O(S.game.next); save(); render(); };
  A.gNew = function () {
    var g = S.game, all = order(C.game.length, 202), qs = [];
    for (var i = 0; i < all.length && qs.length < ROUND; i++) if (g.used.indexOf(all[i]) < 0) qs.push(all[i]);
    if (qs.length < ROUND) { g.used = []; qs = all.slice(0, ROUND); }
    g.used = g.used.concat(qs);
    g.cur = { s: g.next, qs: qs, ans: [], guess: [], phase: 'ready' };
    save(); ui = {}; render();
  };
  A.gCancel = function () { S.game.used = S.game.used.filter(function (x) { return S.game.cur.qs.indexOf(x) < 0; }); S.game.cur = null; save(); render(); };
  A.gPhase = function (p) { S.game.cur.phase = p; save(); ui = {}; render(); };
  A.gAns = function (j) {
    var c = S.game.cur; c.ans.push(+j);
    if (c.ans.length >= ROUND) c.phase = 'pass';
    save(); render();
  };
  A.gGuess = function (j) { if (ui.fb != null) return; ui.fb = +j; render(); };
  A.gNext = function () {
    var c = S.game.cur;
    if (ui.fb == null) return;
    c.guess.push(ui.fb); ui = {};
    if (c.guess.length >= ROUND) {
      c.phase = 'done';
      var gu = O(c.s), right = c.guess.filter(function (x, j) { return x === c.ans[j]; }).length;
      S.game.score[gu] += right; S.game.tries[gu] += ROUND;
      S.game.rounds.push({ s: c.s, g: gu, r: right, d: today() });
      if (S.game.rounds.length > 50) S.game.rounds.shift();
      S.game.next = gu;
    }
    save(); render();
  };
  A.gFinish = function (how) {
    S.game.cur = null; save();
    if (how === 'again') A.gNew(); else go('home');
  };

  /* ========== 3. אתגר שבועי ========== */
  function chCurrent() {
    var w = Math.floor(dayIdx() / 7), ord = order(C.challenges.length, 303);
    var off = S.ch.off[w] || 0;
    var d = S.ch.done[w];
    var idx = d ? d.idx : ord[(w + off) % ord.length];
    return { w: w, idx: idx, left: 7 - (dayIdx() % 7) };
  }
  function viewChallenge() {
    var c = chCurrent(), ch = C.challenges[c.idx], d = S.ch.done[c.w];
    var steps = S.ch.steps[c.w + ':' + c.idx] || [];
    var head = '<h2 class="sec-t">⭐ האתגר של השבוע</h2>';
    var stepHtml = ch.s.map(function (s, j) {
      var on = steps.indexOf(j) >= 0;
      return '<button class="step' + (on ? ' on' : '') + '" data-act="chStep" data-arg="' + j + '"><span class="chk">' + (on ? '✓' : '') + '</span>' + esc(s) + '</button>';
    }).join('');
    var body = '<div class="card ch"><div class="ch-ic">' + ch.i + '</div><h3>' + esc(ch.t) + '</h3>' +
      '<p>' + esc(ch.d) + '</p><div class="steps">' + stepHtml + '</div>';
    if (d) {
      body += '<div class="done-box">🎉 עשיתם את זה ב־' + heDate(d.date) + (d.note ? '<p class="a-txt">"' + nl(d.note) + '"</p>' : '') + '</div></div>' +
        '<p class="muted center">אתגר חדש יחכה לכם ' + (c.left === 1 ? 'מחר' : 'בעוד ' + c.left + ' ימים') + '.</p>';
    } else if (ui.note) {
      body += '<label class="field"><span>מה היה הכי טוב? (לא חובה)</span><textarea id="chNote" rows="3" maxlength="400" autofocus></textarea></label>' +
        btn('שמירה', 'chSave', null, 'primary big') + btn('ביטול', 'chNoteOff', null, 'ghost') + '</div>';
    } else {
      body += '<p class="muted small">' + (c.left === 1 ? 'זה היום האחרון לאתגר הזה.' : 'נשארו עוד ' + c.left + ' ימים לאתגר הזה.') + '</p>' +
        btn('עשינו את זה! 🎉', 'chDone', null, 'primary big') +
        btn('לא מתאים לנו השבוע, אתגר אחר', 'chSkip', null, 'link') + '</div>';
    }
    var past = Object.keys(S.ch.done).filter(function (w) { return +w !== c.w; }).sort(function (x, y) { return y - x; });
    if (past.length) {
      body += '<div class="card"><b>אתגרים שעשיתם</b>' + past.map(function (w) {
        var x = S.ch.done[w], cc = C.challenges[x.idx];
        return '<div class="row-a"><span>' + cc.i + '</span><div><b>' + esc(cc.t) + '</b> <span class="muted small">' + heDate(x.date) + '</span>' +
          (x.note ? '<div class="small">"' + esc(x.note) + '"</div>' : '') + '</div></div>';
      }).join('') + '</div>';
    }
    return head + body;
  }
  A.chStep = function (j) {
    var c = chCurrent(), key = c.w + ':' + c.idx, arr = S.ch.steps[key] || (S.ch.steps[key] = []);
    j = +j; var p = arr.indexOf(j);
    if (p >= 0) arr.splice(p, 1); else arr.push(j);
    save(); var keepNote = ui.note; render(); ui.note = keepNote;
  };
  A.chDone = function () { ui.note = true; render(); };
  A.chNoteOff = function () { ui = {}; render(); };
  A.chSave = function () {
    var c = chCurrent(), note = ((document.getElementById('chNote') || {}).value || '').trim();
    S.ch.done[c.w] = { idx: c.idx, date: today(), note: note };
    save(); ui = {}; render();
  };
  A.chSkip = function () {
    var c = chCurrent();
    S.ch.off[c.w] = (S.ch.off[c.w] || 0) + 1;
    if (S.ch.off[c.w] % C.challenges.length === 0) S.ch.off[c.w]++;
    save(); render();
  };

  /* ========== 4. מסע של 30 יום ========== */
  function jNext() {
    var n = 1;
    while (n <= 30 && S.j.done[n]) n++;
    var open = n <= 30 && (n === 1 || S.j.done[n - 1] < today());
    return { n: n, open: open };
  }
  function stageOf(n) {
    for (var i = 0; i < C.stages.length; i++) if (n >= C.stages[i].from && n <= C.stages[i].to) return C.stages[i];
    return C.stages[C.stages.length - 1];
  }
  function viewJourney() {
    var nx = jNext(), doneCount = nx.n - 1;
    var view = ui.day || (nx.n <= 30 ? nx.n : 30);
    var head = '<h2 class="sec-t">🧭 מסע של 30 יום</h2>';
    var bar = '<div class="bar"><span style="width:' + Math.round(doneCount / 30 * 100) + '%"></span></div>' +
      '<p class="muted small center">' + doneCount + ' מתוך 30 ימים</p>';
    var grid = '<div class="grid">';
    for (var n = 1; n <= 30; n++) {
      var cls = S.j.done[n] ? 'd' : (n === nx.n ? (nx.open ? 'c' : 'l') : 'l');
      var can = S.j.done[n] || n === nx.n;
      grid += '<button class="g ' + cls + (n === view ? ' sel' : '') + '" ' + (can ? 'data-act="jView" data-arg="' + n + '"' : 'disabled') +
        ' aria-label="יום ' + n + '">' + (S.j.done[n] ? '✓' : n) + '</button>';
    }
    grid += '</div>';

    if (nx.n > 30 && !ui.day) {
      return head + bar + '<div class="card center"><div class="big-num">🎉</div><h3>סיימתם את המסע!</h3>' +
        '<p>שלושים ימים של שיחות, זיכרונות וחלומות. מגיע לכם לחגוג.</p>' +
        '<p class="muted">אפשר להמשיך עם שאלה של היום, המשחק והאתגר השבועי, ולחזור לכל יום במסע.</p>' +
        btn('להתחיל את המסע מההתחלה', 'jReset', null, 'link') + '</div>' + grid;
    }

    var d = C.journey[view - 1], st = stageOf(view);
    var card = '<div class="card jday"><div class="stage">שלב: ' + esc(st.name) + '</div>' +
      '<h3>יום ' + view + ': ' + esc(d.t) + '</h3>' +
      (view === st.from ? '<p class="muted small">' + esc(st.note) + '</p>' : '') +
      '<div class="jblock"><b>💬 מדברים על</b><p>' + esc(d.talk) + '</p></div>' +
      '<div class="jblock"><b>✋ עושים היום</b><p>' + esc(d.act) + '</p></div>';
    if (S.j.done[view]) {
      card += '<div class="done-box">✓ השלמתם ב־' + heDate(S.j.done[view]) +
        (S.j.notes[view] ? '<p class="a-txt">"' + nl(S.j.notes[view]) + '"</p>' : '') + '</div></div>';
    } else if (view === nx.n && nx.open) {
      card += '<label class="field"><span>משהו שתרצו לזכור מהיום (לא חובה)</span><textarea id="jNote" rows="3" maxlength="400"></textarea></label>' +
        btn('סיימנו את יום ' + view, 'jDone', view, 'primary big') + '</div>';
    } else {
      card += '<p class="locked">🔒 יום ' + view + ' ייפתח מחר. יום אחד בכל פעם, כדי שיהיה זמן לעכל.</p></div>';
    }
    return head + bar + card + grid;
  }
  A.jView = function (n) { ui.day = +n; render(); };
  A.jDone = function (n) {
    n = +n; var nx = jNext();
    if (n !== nx.n || !nx.open) return;
    var note = ((document.getElementById('jNote') || {}).value || '').trim();
    S.j.done[n] = today();
    if (note) S.j.notes[n] = note;
    save(); ui = { day: n, justDone: true }; render();
  };
  A.jReset = function () {
    if (!confirm('להתחיל את המסע מיום 1? הסימונים מהמסע הקודם יימחקו.')) return;
    S.j = { done: {}, notes: {} }; save(); ui = {}; render();
  };

  /* ========== הגדרות ========== */
  function viewSettings() {
    var how = isStandalone() ? '<p>✓ האפליקציה כבר במסך הבית.</p>' :
      (installEvt ? btn('הוספה למסך הבית', 'install', null, 'secondary') :
        '<p><b>אייפון:</b> בספארי לוחצים על כפתור השיתוף ⬆︎ ואז "הוספה למסך הבית".<br><b>אנדרואיד:</b> בכרום לוחצים על ⋮ ואז "הוספה למסך הבית" או "התקנת אפליקציה".</p>');
    return '<h2 class="sec-t">⚙︎ הגדרות</h2>' +
      '<div class="card"><b>השמות שלכם</b>' +
      '<label class="field"><span>שם</span><input id="na" maxlength="20" value="' + esc(S.a.name) + '"></label>' + genderPick('a', S.a.g) +
      '<label class="field"><span>שם</span><input id="nb" maxlength="20" value="' + esc(S.b.name) + '"></label>' + genderPick('b', S.b.g) +
      btn('שמירה', 'setSave', null, 'primary') + '<span class="tiny" id="saved" hidden> נשמר ✓</span></div>' +
      '<div class="card"><b>במסך הבית</b>' + how + '</div>' +
      '<div class="card"><b>על "שוב ביחד"</b><p class="small">כל התשובות והסימונים נשמרים רק בטלפון הזה, ולא נשלחים לשום מקום. אם מוחקים את נתוני הדפדפן, הם נמחקים.</p>' +
      '<p class="small">האפליקציה נועדה לעזור לזוגות להתקרב מחדש בעזרת שיחה וסקרנות. היא לא מחליפה ייעוץ זוגי. אם יש פגיעה, פחד או משבר עמוק, כדאי לפנות לאיש או אשת מקצוע.</p>' +
      '<p class="tiny">גרסה 1.0</p></div>' +
      '<div class="card"><b>התחלה מחדש</b><p class="small muted">מוחק את כל התשובות, המשחקים, האתגרים והמסע.</p>' +
      btn('מחיקת הכל והתחלה מחדש', 'reset', null, 'danger') + '</div>';
  }
  A.setSave = function () {
    var a = document.getElementById('na').value.trim(), b = document.getElementById('nb').value.trim();
    if (!a || !b) return;
    S.a.name = a; S.b.name = b;
    S.a.g = (document.querySelector('input[name=ga]:checked') || {}).value || S.a.g;
    S.b.g = (document.querySelector('input[name=gb]:checked') || {}).value || S.b.g;
    save(); render(); var el = document.getElementById('saved'); if (el) el.hidden = false;
  };
  A.reset = function () {
    if (!confirm('למחוק את כל מה ששמרתם ולהתחיל מחדש?')) return;
    localStorage.removeItem(KEY); S = null; location.hash = ''; render();
  };

  /* ---------- הפעלה ---------- */
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  window.__shuv = { get state() { return S; }, render: render, today: today };
})();
