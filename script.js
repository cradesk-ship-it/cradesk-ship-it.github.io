// ---------- Visit statistics (GoatCounter, no cookies) ----------
// Counts clicks on Payhip, Fiverr, email links and PDF downloads as events.
window.gcEvent = function (name, title) {
  if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: name, title: title || name, event: true });
};
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  var h = a.getAttribute('href'), m = h.match(/payhip\.com\/b\/(\w+)/);
  if (m) gcEvent('buy-payhip-' + m[1], a.textContent.trim());
  else if (/fiverr\.com/.test(h)) gcEvent('click-fiverr');
  else if (/^mailto:/.test(h)) gcEvent('click-email');
  else if (/\.pdf$/.test(h)) gcEvent('download-' + h.replace(/.*\//, ''));
  else if (a.dataset.plan) gcEvent('plan-' + a.dataset.plan);
});

(function () {
  // ---------- Language and theme ----------
  var LANGS = window.CRA_LANGS;
  var EN = {}, DICT = {};
  var T = window.T = function (k) { return DICT[k] || EN[k] || k; };
  function apply(d) {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.dataset.i18n;
      if (!(k in EN)) EN[k] = el.tagName === 'TITLE' ? el.textContent : el.innerHTML;
      var v = d[k] || EN[k];
      if (el.tagName === 'TITLE') el.textContent = v; else if (el.innerHTML !== v) el.innerHTML = v;
    });
    ['placeholder', 'aria-label', 'content'].forEach(function (a) {
      document.querySelectorAll('[data-i18n-' + a + ']').forEach(function (el) {
        var k = el.getAttribute('data-i18n-' + a);
        if (!(k in EN)) EN[k] = el.getAttribute(a);
        el.setAttribute(a, d[k] || EN[k]);
      });
    });
  }
  function setLang(code, save) {
    if (save) try { localStorage.setItem('lang', code); } catch (e) {}
    document.documentElement.lang = code;
    var sel = document.getElementById('lang'); if (sel) sel.value = code;
    var done = function (d) { DICT = d; apply(d); setThemeLabel(); document.documentElement.classList.remove('i18n-wait'); };
    if (code === 'en') return done({});
    fetch('i18n/' + code + '.json?v=6').then(function (r) { return r.json(); }).then(done)
      .catch(function () { done({}); });
  }
  var sel = document.getElementById('lang');
  if (sel && LANGS) {
    Object.keys(LANGS).forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c.toUpperCase() + ' · ' + LANGS[c]; sel.appendChild(o); });
    sel.addEventListener('change', function () { setLang(sel.value, true); });
  }
  var themeBtn = document.getElementById('theme');
  function setThemeLabel() {
    if (!themeBtn) return;
    var dark = document.documentElement.dataset.theme === 'dark';
    var l = T(dark ? 'j15' : 'j14'); themeBtn.setAttribute('aria-label', l); themeBtn.title = l;
  }
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = next === 'dark' ? '#0A0A0A' : '#FCFCFC';
    try { localStorage.setItem('theme', next); } catch (e) {}
    setThemeLabel();
  });
  setLang(window.CRA_LANG || 'en', false);

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DAY = 86400000;
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var d = function (s) { return new Date(s + 'T00:00:00'); };

  // Header border on scroll
  var top = document.getElementById('top');
  if (top) {
    var onScroll = function () { top.classList.toggle('scrolled', window.scrollY > 4); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  // Counters with a short count-up
  function countTo(el, target) {
    if (reduce || target < 2) { el.textContent = target; return; }
    var start = performance.now(), dur = 900;
    (function step(t) {
      var p = Math.min(1, (t - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e);
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }
  document.querySelectorAll('[data-count]').forEach(function (el) {
    el._target = Math.max(0, Math.round((d(el.dataset.count) - today) / DAY));
    el.textContent = el._target;
  });
  document.querySelectorAll('[data-since]').forEach(function (el) {
    el._target = Math.max(0, Math.round((today - d(el.dataset.since)) / DAY));
    el.textContent = el._target;
  });

  // Reveal on scroll
  var items = document.querySelectorAll('.rv');
  function reveal(el) {
    el.classList.add('in');
    el.querySelectorAll('[data-count],[data-since]').forEach(function (n) { countTo(n, n._target); });
    el.querySelectorAll('[data-progress]').forEach(function (b) {
      var p = b.dataset.progress.split(',');
      var a = d(p[0]), z = d(p[1]);
      var v = Math.min(1, Math.max(0.02, (today - a) / (z - a)));
      b.style.transform = 'scaleX(' + v.toFixed(3) + ')';
    });
  }
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(reveal);
  }

  // Toasts
  var toaster = document.getElementById('toaster');
  var ICON_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="#30A46C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>';
  var ICON_ERR = '<svg viewBox="0 0 24 24" fill="none" stroke="#E5484D" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>';
  function toast(title, text, ok) {
    if (!toaster) return;
    var t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = (ok ? ICON_OK : ICON_ERR) + '<div><b></b><span></span></div>';
    t.querySelector('b').textContent = title;
    t.querySelector('span').textContent = text;
    toaster.appendChild(t);
    while (toaster.children.length > 3) toaster.removeChild(toaster.firstChild);
    requestAnimationFrame(function () { requestAnimationFrame(function () { t.classList.add('show'); }); });
    setTimeout(function () { t.classList.add('hide'); setTimeout(function () { t.remove(); }, 400); }, 4200);
  }

  // Free check / order form -> sent to our inbox via FormSubmit (no backend of our own)
  var form = document.getElementById('check-form');
  if (form) {
    var btn = form.querySelector('button[type=submit]');
    var busy = false;
    var send = function () {
      if (busy) return;
      var v = function (n) { return (form.elements[n].value || '').trim(); };
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'));
      if (!v('company') || !emailOk || !v('product')) {
        form.classList.add('err');
        var card = form.parentElement;
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
        toast(T('j5'), T('j6'), false);
        return;
      }
      if (v('_honey')) return; // bots fill the hidden field
      busy = true; btn.disabled = true; btn.style.opacity = '.6';
      var label = btn.innerHTML; btn.textContent = T('j7');
      // Google Form owned by cradesk@gmail.com; Google emails us on every response
      var body = new URLSearchParams();
      body.append('entry.324623318', v('plan'));
      body.append('entry.323335722', v('company'));
      body.append('entry.1084106595', v('email'));
      body.append('entry.692543322', v('market'));
      body.append('entry.1189624704', v('size'));
      body.append('entry.1646570900', v('product'));
      body.append('entry.716793688', document.documentElement.lang || 'en');
      fetch('https://docs.google.com/forms/d/e/1FAIpQLSe8ZghkLHDbJ8WbW91qVjH0oS26pe4b9f6PKYK9mRMTt8Gl_g/formResponse', {
        method: 'POST', mode: 'no-cors', body: body
      }).then(function () {
          gcEvent('form-sent-' + (v('plan') || 'request'));
          form.reset(); form.classList.remove('err');
          toast(T('j1'), T('j2'), true);
        })
        .catch(function () {
          toast(T('j3'), T('j4'), false);
        })
        .then(function () { busy = false; btn.disabled = false; btn.style.opacity = ''; btn.innerHTML = label; });
    };
    // Plan buttons in pricing preselect the request type
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-plan]');
      if (a) form.elements.plan.value = a.dataset.plan;
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); }
    });
  }

  // Pricing tabs with sliding pill
  var tabs = document.querySelector('.tabs');
  if (tabs) {
    var pill = tabs.querySelector('.pill');
    var btns = tabs.querySelectorAll('[role=tab]');
    var place = function (b) { pill.style.width = b.offsetWidth + 'px'; pill.style.transform = 'translateX(' + (b.offsetLeft - 3) + 'px)'; };
    var select = function (b) {
      btns.forEach(function (x) {
        var on = x === b;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      place(b);
    };
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { select(b); });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          var n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
          n.focus(); select(n);
        }
      });
    });
    var init = function () { place(tabs.querySelector('[aria-selected=true]')); };
    init(); window.addEventListener('resize', init);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(init);
  }

  // Accordion
  document.querySelectorAll('.qa > button').forEach(function (b) {
    b.addEventListener('click', function () {
      var qa = b.parentElement, open = qa.dataset.open === 'true';
      qa.dataset.open = !open; b.setAttribute('aria-expanded', !open);
    });
  });

  // Quiz
  var quiz = document.getElementById('quiz');
  if (quiz) {
    var ans = {}, out = document.getElementById('quiz-out');
    quiz.querySelectorAll('.qz').forEach(function (q) {
      q.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          q.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
          ans[q.dataset.q] = b.dataset.v; render();
        });
      });
    });
    function render() {
      out.classList.remove('yes', 'no');
      if (ans.excl === 'yes') { out.classList.add('no'); out.querySelector('.tx').textContent = T('j8'); return; }
      if (ans.eu === 'no') { out.classList.add('no'); out.querySelector('.tx').textContent = T('j9'); return; }
      if (ans.conn === 'no') { out.classList.add('no'); out.querySelector('.tx').textContent = T('j10'); return; }
      if (Object.keys(ans).length < 3) { out.querySelector('.tx').textContent = T('j11'); return; }
      out.classList.add('yes');
      out.querySelector('.tx').innerHTML = T('j12');
    }
  }
})();
