(function () {
  var drop = document.getElementById('sb-drop');
  if (!drop) return;
  var file = document.getElementById('sb-file');
  var text = document.getElementById('sb-text');
  var out = document.getElementById('sb-result');
  var errBox = document.getElementById('sb-err');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function has(v) { return v != null && v !== '' && v !== 'NOASSERTION' && v !== 'NONE' && !(Array.isArray(v) && !v.length); }

  // Fields checked for every component. Based on the component fields that BSI TR-03183-2 marks as required.
  var FIELDS = [
    ['name', 'Name'],
    ['version', 'Version'],
    ['creator', 'Supplier / creator'],
    ['licence', 'Licence'],
    ['hash', 'Hash'],
    ['id', 'Unique ID (purl or CPE)'],
    ['deps', 'Dependencies listed']
  ];

  function cyclonedx(b) {
    var md = b.metadata || {};
    var depMap = {};
    (b.dependencies || []).forEach(function (d) { if (d && d.ref) depMap[d.ref] = true; });
    var list = [];
    (function walk(arr) {
      (arr || []).forEach(function (c) { list.push(c); if (c.components) walk(c.components); });
    })(b.components);
    var comps = list.map(function (c) {
      return {
        label: (c.name || '(no name)') + (c.version ? ' ' + c.version : ''),
        name: has(c.name), version: has(c.version),
        creator: has(c.supplier && (c.supplier.name || c.supplier.url)) || has(c.manufacturer && (c.manufacturer.name || c.manufacturer.url)) || has(c.author) || has(c.authors) || has(c.publisher),
        licence: has(c.licenses) || has(c.evidence && c.evidence.licenses),
        hash: has(c.hashes),
        id: has(c.purl) || has(c.cpe) || has(c.swid),
        deps: !!(c['bom-ref'] && depMap[c['bom-ref']])
      };
    });
    var spec = parseFloat(b.specVersion || '0');
    var doc = [
      ['Format', 'CycloneDX ' + (b.specVersion || '?'), spec >= 1.6, 'BSI TR-03183-2 asks for CycloneDX 1.6 or newer (or SPDX 3.0.1 or newer).'],
      ['Timestamp', md.timestamp || 'missing', has(md.timestamp), 'Add metadata.timestamp: when the SBOM was made.'],
      ['SBOM creator', (md.manufacturer && md.manufacturer.name) || (md.supplier && md.supplier.name) || (md.authors && md.authors[0] && (md.authors[0].name || md.authors[0].email)) || 'missing',
        has(md.manufacturer) || has(md.supplier) || has(md.authors), 'Add metadata.manufacturer or metadata.authors, with an email or URL.'],
      ['Main product', md.component ? (md.component.name || '?') + ' ' + (md.component.version || '') : 'missing',
        !!(md.component && md.component.name && md.component.version), 'Add metadata.component with the name and version of your product.'],
      ['Dependency graph', (b.dependencies || []).length + ' entries', (b.dependencies || []).length > 0, 'Add the dependencies array so it is clear what contains what.']
    ];
    return { doc: doc, comps: comps };
  }

  function spdx(b) {
    var ci = b.creationInfo || {};
    var rel = {};
    (b.relationships || []).forEach(function (r) {
      if (/DEPENDS_ON|CONTAINS|DEPENDENCY_OF|CONTAINED_BY/.test(r.relationshipType || '')) { rel[r.spdxElementId] = true; rel[r.relatedSpdxElement] = true; }
    });
    var comps = (b.packages || []).map(function (p) {
      var refs = p.externalRefs || [];
      return {
        label: (p.name || '(no name)') + (p.versionInfo ? ' ' + p.versionInfo : ''),
        name: has(p.name), version: has(p.versionInfo),
        creator: has(p.supplier) || has(p.originator),
        licence: has(p.licenseConcluded) || has(p.licenseDeclared),
        hash: has(p.checksums),
        id: refs.some(function (r) { return /purl|cpe/i.test(r.referenceType || ''); }),
        deps: !!rel[p.SPDXID]
      };
    });
    var doc = [
      ['Format', b.spdxVersion || 'SPDX', false, 'This is SPDX 2.x. It works, but BSI TR-03183-2 asks for SPDX 3.0.1 or newer, or CycloneDX 1.6 or newer.'],
      ['Timestamp', ci.created || 'missing', has(ci.created), 'Add creationInfo.created.'],
      ['SBOM creator', (ci.creators || []).join(', ') || 'missing', has(ci.creators), 'Add creationInfo.creators with your organisation and a contact.'],
      ['Main product', (b.documentDescribes || []).join(', ') || 'see relationships', has(b.documentDescribes) || (b.relationships || []).some(function (r) { return r.relationshipType === 'DESCRIBES'; }), 'Add a DESCRIBES relationship to your product package.'],
      ['Dependency graph', Object.keys(rel).length ? 'present' : 'missing', Object.keys(rel).length > 0, 'Add DEPENDS_ON or CONTAINS relationships.']
    ];
    return { doc: doc, comps: comps };
  }

  function report(r) {
    var n = r.comps.length;
    var cover = FIELDS.map(function (f) {
      var k = r.comps.filter(function (c) { return c[f[0]]; }).length;
      return [f[1], k, n ? Math.round(k * 100 / n) : 0];
    });
    var full = r.comps.filter(function (c) { return FIELDS.every(function (f) { return c[f[0]]; }); }).length;
    var h = '<div class="sb-sum"><div><b>' + n + '</b><span>components</span></div><div><b>' + full + '</b><span>complete</span></div><div><b>' + (n ? Math.round(full * 100 / n) : 0) + '%</b><span>ready</span></div></div>';
    h += '<h3>Document</h3><ul class="sb-list">';
    r.doc.forEach(function (d) {
      h += '<li class="' + (d[2] ? 'ok' : 'no') + '"><span class="sb-ic" aria-hidden="true">' + (d[2] ? '✓' : '!') + '</span><span><b>' + esc(d[0]) + ':</b> ' + esc(d[1]) + (d[2] ? '' : '<small>' + esc(d[3]) + '</small>') + '</span></li>';
    });
    h += '</ul><h3>Component fields</h3><div class="sb-bars">';
    cover.forEach(function (c) {
      h += '<div class="sb-bar"><span>' + esc(c[0]) + '</span><i><em style="width:' + c[2] + '%" class="' + (c[2] === 100 ? 'full' : '') + '"></em></i><code>' + c[1] + '/' + n + '</code></div>';
    });
    h += '</div>';
    var bad = r.comps.filter(function (c) { return !FIELDS.every(function (f) { return c[f[0]]; }); });
    if (bad.length) {
      h += '<h3>Components with gaps' + (bad.length > 100 ? ' (first 100 of ' + bad.length + ')' : '') + '</h3><div class="sb-table"><table><thead><tr><th>Component</th><th>Missing</th></tr></thead><tbody>';
      bad.slice(0, 100).forEach(function (c) {
        var miss = FIELDS.filter(function (f) { return !c[f[0]]; }).map(function (f) { return f[1]; });
        h += '<tr><td>' + esc(c.label) + '</td><td>' + esc(miss.join(', ')) + '</td></tr>';
      });
      h += '</tbody></table></div>';
    } else if (n) {
      h += '<p class="sb-good">Every component has all seven fields. Nice work.</p>';
    }
    return h;
  }

  function run(raw) {
    errBox.hidden = true; out.hidden = true;
    var b;
    try { b = JSON.parse(raw); } catch (e) { return fail('This is not valid JSON. The checker reads CycloneDX JSON and SPDX 2.x JSON. XML and tag-value files need converting first.'); }
    var r;
    if (b.bomFormat === 'CycloneDX') r = cyclonedx(b);
    else if (b.spdxVersion) r = spdx(b);
    else if (b['@context'] && /spdx/i.test(JSON.stringify(b['@context']))) return fail('SPDX 3 (JSON-LD) is not supported here yet. Export CycloneDX JSON or SPDX 2.3 JSON to check it.');
    else return fail('Could not find "bomFormat": "CycloneDX" or "spdxVersion" in the file.');
    if (!r.comps.length) return fail('The file has no components or packages. Generate the SBOM from the firmware image or the full build, not only the top-level project.');
    out.innerHTML = report(r);
    out.hidden = false;
    requestAnimationFrame(function () { out.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }
  function fail(m) { errBox.textContent = m; errBox.hidden = false; }

  function readFile(f) {
    if (!f) return;
    if (f.size > 30 * 1024 * 1024) return fail('The file is larger than 30 MB.');
    var rd = new FileReader();
    rd.onload = function () { run(rd.result); };
    rd.readAsText(f);
  }
  file.addEventListener('change', function () { readFile(file.files[0]); });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { readFile(e.dataTransfer.files[0]); });
  document.getElementById('sb-run').addEventListener('click', function () { if (text.value.trim()) run(text.value); else fail('Paste the SBOM JSON first, or choose a file.'); });
  document.getElementById('sb-demo').addEventListener('click', function () {
    var demo = { bomFormat: 'CycloneDX', specVersion: '1.6', metadata: { timestamp: '2026-11-30T10:00:00Z', manufacturer: { name: 'Acme Devices', url: ['https://acme.example'] }, component: { name: 'acme-lock-firmware', version: '2.4.1', 'bom-ref': 'fw' } },
      components: [
        { 'bom-ref': 'mbedtls', name: 'mbedtls', version: '3.6.2', supplier: { name: 'Trusted Firmware' }, licenses: [{ license: { id: 'Apache-2.0' } }], purl: 'pkg:github/Mbed-TLS/mbedtls@3.6.2', hashes: [{ alg: 'SHA-512', content: 'ab12' }] },
        { 'bom-ref': 'lwip', name: 'lwip', version: '2.2.0', licenses: [{ license: { id: 'BSD-3-Clause' } }], purl: 'pkg:generic/lwip@2.2.0' },
        { 'bom-ref': 'cjson', name: 'cJSON', version: '1.7.18', supplier: { name: 'Dave Gamble' }, purl: 'pkg:github/DaveGamble/cJSON@1.7.18' }
      ],
      dependencies: [{ ref: 'fw', dependsOn: ['mbedtls', 'lwip'] }, { ref: 'mbedtls' }, { ref: 'lwip' }] };
    text.value = JSON.stringify(demo, null, 2);
    run(text.value);
  });
})();
