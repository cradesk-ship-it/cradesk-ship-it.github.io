(function () {
  var form = document.getElementById('a14-form');
  if (!form) return;
  var out = document.getElementById('a14-result');
  var fixWrap = document.getElementById('a14-fix-wrap');

  var STEPS = {
    vuln: [
      { h: 24, t: 'Early warning', what: ['That an actively exploited vulnerability exists in your product.', 'The EU countries where the product is sold, if you know them.'] },
      { h: 72, t: 'Vulnerability notification', what: ['General information about the product.', 'What the exploit and the vulnerability are, in general terms.', 'Fixes or workarounds you have applied, and what users can do now.', 'How sensitive the information is.'] },
      { fix: true, t: 'Final report', what: ['Description of the vulnerability, how severe it is and its impact.', 'What you know about the attacker, if anything.', 'Details of the security update or other fix.'], note: 'Due 14 days after a fix or workaround is available.' }
    ],
    inc: [
      { h: 24, t: 'Early warning', what: ['That a severe incident affects the security of your product.', 'Whether you suspect unlawful or malicious acts.', 'The EU countries where the product is sold, if you know them.'] },
      { h: 72, t: 'Incident notification', what: ['General information about the incident.', 'Your first assessment: how bad it is and what it affects.', 'Fixes or workarounds applied, and what users can do now.', 'How sensitive the information is.'] },
      { month: true, t: 'Final report', what: ['Detailed description of the incident, its severity and impact.', 'The type of threat or root cause that probably caused it.', 'Fixes applied and still in progress.'], note: 'Due one month after you send the incident notification. Shown here from the 72-hour deadline, so send it earlier if you notified earlier.' }
    ]
  };

  function fmt(d) {
    return d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function left(d) {
    var ms = d - new Date();
    if (ms <= 0) return '<span class="a14-late">deadline passed</span>';
    var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return h >= 48 ? Math.floor(h / 24) + ' days ' + (h % 24) + ' h left' : h + ' h ' + m + ' min left';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function icsDate(d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }

  var last = [];
  function build() {
    var type = form.elements.type.value;
    var aware = new Date(form.elements.aware.value);
    if (isNaN(aware)) return;
    var fix = form.elements.fix.value ? new Date(form.elements.fix.value) : null;
    last = [];
    var h = '<ol class="a14-steps">';
    STEPS[type].forEach(function (s) {
      var due = null;
      if (s.h) due = new Date(aware.getTime() + s.h * 3600000);
      if (s.month) { due = new Date(aware.getTime() + 72 * 3600000); due.setMonth(due.getMonth() + 1); }
      if (s.fix && fix && !isNaN(fix)) due = new Date(fix.getTime() + 14 * 86400000);
      if (due) last.push({ t: s.t, d: due });
      h += '<li><div class="a14-when"><b>' + (s.h ? s.h + ' hours' : s.fix ? '14 days after fix' : '1 month') + '</b>' +
        (due ? '<span>' + esc(fmt(due)) + '</span><small>' + left(due) + '</small>' : '<span>enter the fix date above</span>') + '</div>' +
        '<div class="a14-what"><h3>' + esc(s.t) + '</h3><ul>' + s.what.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' +
        (s.note ? '<p>' + esc(s.note) + '</p>' : '') + '</div></li>';
    });
    h += '</ol><p class="a14-also"><b>Also:</b> tell affected users about the ' + (type === 'vuln' ? 'vulnerability' : 'incident') + ' and what they can do, without undue delay. Reports go through the ENISA Single Reporting Platform to the CSIRT of the EU country where your main establishment is.</p>' +
      '<div class="act"><small>Times are in your browser\'s time zone.</small><button class="btn sm" id="a14-ics" type="button">Add deadlines to calendar (.ics)</button></div>';
    out.innerHTML = h;
    out.hidden = false;
  }

  form.addEventListener('input', function (e) {
    fixWrap.hidden = form.elements.type.value !== 'vuln';
    if (form.elements.aware.value) build();
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.elements.aware.value) { form.elements.aware.focus(); return; }
    build();
    requestAnimationFrame(function () { out.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  });
  document.getElementById('a14-now').addEventListener('click', function () {
    var d = new Date(); d.setSeconds(0, 0);
    var p = function (n) { return String(n).padStart(2, '0'); };
    form.elements.aware.value = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
    build();
  });
  out.addEventListener('click', function (e) {
    if (e.target.id !== 'a14-ics' || !last.length) return;
    var stamp = icsDate(new Date());
    var ev = last.map(function (x, i) {
      return ['BEGIN:VEVENT', 'UID:cra-a14-' + stamp + '-' + i + '@cradesk', 'DTSTAMP:' + stamp, 'DTSTART:' + icsDate(new Date(x.d.getTime() - 3600000)), 'DTEND:' + icsDate(x.d),
        'SUMMARY:CRA Article 14 deadline: ' + x.t, 'DESCRIPTION:Submit via the ENISA Single Reporting Platform.', 'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:CRA deadline in 3 hours', 'END:VALARM', 'END:VEVENT'].join('\r\n');
    });
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CRA Desk//Article 14 calculator//EN'].concat(ev, ['END:VCALENDAR']).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'cra-article-14-deadlines.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  setInterval(function () { if (!out.hidden && form.elements.aware.value) build(); }, 60000);
})();
