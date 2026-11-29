(function () {
  var form = document.getElementById('gen-form');
  if (!form) return;
  var outTxt = document.getElementById('out-txt');
  var outPol = document.getElementById('out-pol');
  var res = document.getElementById('gen-result');

  function val(n) { return (form.elements[n].value || '').trim(); }
  function host(s) {
    return s.replace(/^[a-z]+:\/\//i, '').split(/[\/?#]/)[0].toLowerCase();
  }
  function iso(d) { return d.toISOString().replace(/\.\d{3}Z$/, 'Z'); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function build() {
    var co = val('company'), em = val('email'), dom = host(val('domain'));
    var langs = val('langs') || 'en', prod = val('products'), key = val('key');
    var months = parseInt(val('expires'), 10) || 12, ack = val('ack') || '3';
    var exp = new Date(); exp.setMonth(exp.getMonth() + months); exp.setUTCHours(0, 0, 0, 0);
    var base = 'https://' + dom;

    var t = [
      '# security.txt for ' + co,
      '# Format: RFC 9116. Renew before the Expires date.',
      'Contact: mailto:' + em,
      'Expires: ' + iso(exp)
    ];
    if (key) t.push('Encryption: ' + key);
    t.push('Preferred-Languages: ' + langs.replace(/\s*,\s*/g, ', '));
    t.push('Canonical: ' + base + '/.well-known/security.txt');
    t.push('Policy: ' + base + '/security-policy');
    outTxt.textContent = t.join('\n') + '\n';

    var scope = prod
      ? 'This policy covers ' + prod + ', the software and apps that come with them, and the website at ' + dom + '.'
      : 'This policy covers all products and software that ' + co + ' sells, and the website at ' + dom + '.';
    var p = [
      '# Vulnerability disclosure policy: ' + co,
      '',
      'Last updated: ' + today(),
      '',
      co + ' wants to hear about security problems in its products. If you think you have found one, please tell us. This page explains how to report it and what happens next.',
      '',
      '## Scope',
      '',
      scope,
      '',
      '## How to report',
      '',
      'Email ' + em + '. Please include:',
      '',
      '- the product and its firmware or software version;',
      '- what the problem is and what an attacker could do with it;',
      '- steps to reproduce it, or a proof of concept;',
      '- how we can contact you.',
      '',
      'You can write to us in: ' + langs + '.' + (key ? ' To encrypt your report, use our key: ' + key : ''),
      '',
      '## What we do',
      '',
      '- We confirm that we received your report within ' + ack + ' working days.',
      '- We send you our first assessment within 10 working days.',
      '- We keep you updated at least every 30 days until the issue is fixed.',
      '- We agree a disclosure date with you. Our aim is to release a fix and a public advisory within 90 days of your report.',
      '- If you want, we name you in the advisory.',
      '',
      '## What we ask of you',
      '',
      '- Give us reasonable time to fix the issue before you make it public.',
      '- Do not access, change or delete data that is not yours. If you reach such data, stop and tell us.',
      '- Do not run denial-of-service, social engineering or physical attacks.',
      '- Use the vulnerability only as far as needed to show that it exists.',
      '',
      '## Safe harbour',
      '',
      'If you act in good faith and follow this policy, we will not take legal action against you over your research and will not ask anyone else to.',
      '',
      '## Actively exploited vulnerabilities',
      '',
      'Under the EU Cyber Resilience Act (Regulation (EU) 2024/2847, Article 14), we notify actively exploited vulnerabilities in our products to the designated CSIRT and to ENISA through the single reporting platform. The first warning is due within 24 hours, so please tell us as soon as you know something is being exploited.',
      '',
      '## Security updates',
      '',
      'We provide security updates for each product during its support period, which is stated in the product documentation. Security advisories are published at ' + base + '/security-policy.',
      ''
    ];
    outPol.textContent = p.join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = form.elements.domain;
    d.setCustomValidity(/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host(d.value.trim())) ? '' : 'Enter a website like acme.com');
    if (!form.checkValidity()) { form.classList.add('err'); form.reportValidity(); return; }
    form.classList.remove('err');
    build();
    res.hidden = false;
    requestAnimationFrame(function () { res.classList.add('in'); res.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy],[data-dl]');
    if (!b) return;
    var src = document.getElementById(b.dataset.copy || b.dataset.dl);
    var text = src.textContent;
    if (b.dataset.copy) {
      var done = function () {
        var o = b.textContent; b.textContent = 'Copied'; b.disabled = true;
        setTimeout(function () { b.textContent = o; b.disabled = false; }, 1600);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { fallback(); done(); });
      else { fallback(); done(); }
    } else {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = b.dataset.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove();
    }
  });
})();
