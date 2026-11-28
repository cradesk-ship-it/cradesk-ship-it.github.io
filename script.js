(function () {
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
        toast('A few fields are missing', 'Company, a valid work email and the product are needed.', false);
        return;
      }
      if (v('_honey')) return; // bots fill the hidden field
      busy = true; btn.disabled = true; btn.style.opacity = '.6';
      var label = btn.innerHTML; btn.textContent = 'Sending… up to a minute';
      fetch('https://formsubmit.co/ajax/cradesk@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: v('plan') + ': ' + v('company'),
          _replyto: v('email'),
          _template: 'table',
          _captcha: 'false',
          Request: v('plan'),
          Company: v('company'),
          Email: v('email'),
          Market: v('market'),
          'Team size': v('size'),
          Product: v('product')
        })
      }).then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
          if (d && (d.success === true || d.success === 'true')) {
            form.reset(); form.classList.remove('err');
            toast('Request received', 'We reply within one working day from cradesk@gmail.com.', true);
          } else { throw new Error('rejected'); }
        })
        .catch(function () {
          toast('Could not send', 'Please email cradesk@gmail.com directly. Sorry about that.', false);
        })
        .then(function () { busy = false; btn.disabled = false; btn.style.opacity = ''; btn.innerHTML = label; });
    };
    // Plan buttons in pricing preselect the request type
    document.querySelectorAll('[data-plan]').forEach(function (a) {
      a.addEventListener('click', function () { form.elements.plan.value = a.dataset.plan; });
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
    var ans = {}, out = document.getElementById('quiz-out'), tx = out.querySelector('.tx');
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
      if (ans.excl === 'yes') { out.classList.add('no'); tx.textContent = 'Probably not CRA. Medical devices, vehicles, aviation and marine equipment have their own EU rules. The free check can confirm.'; return; }
      if (ans.eu === 'no') { out.classList.add('no'); tx.textContent = 'If you never sell in the EU, CRA does not apply. Once you plan to, it will.'; return; }
      if (ans.conn === 'no') { out.classList.add('no'); tx.textContent = 'With no data connection of any kind, CRA most likely does not apply.'; return; }
      if (Object.keys(ans).length < 3) { tx.textContent = 'Answer all three questions.'; return; }
      out.classList.add('yes');
      tx.innerHTML = 'CRA most likely applies. Reporting duties already apply since 11 September 2026. <a href="index.html#check">Get the free written check</a>.';
    }
  }
})();
