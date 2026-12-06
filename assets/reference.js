// Resource reference (reference/index.html). Loads one studio's generator sources, in
// manifest order, into this page and builds the list from that studio's own catalog:
// RES_INFO (summary, arguments, attributes), RES_GUIDE (deeper notes) and SERVICES
// (which service generates each type). Only one cloud is loaded per page view, because
// the three studios declare the same global names.
(function () {
  'use strict';
  var CLOUDS = { aws: 'AWS', azure: 'Azure', gcp: 'Google Cloud' };
  var params = new URLSearchParams(location.search);
  var last = null;
  try { last = localStorage.getItem('tf-studio:last-provider'); } catch (e) { /* ignore */ }
  var cloud = CLOUDS[params.get('cloud')] ? params.get('cloud') : CLOUDS[last] ? last : 'aws';
  var listEl, countEl, catsEl, qEl, items = [], activeCat = '';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function loadScripts(files, done, fail) {
    var i = 0;
    (function next() {
      if (i >= files.length) { done(); return; }
      var s = document.createElement('script');
      s.src = '../src/' + cloud + '/' + files[i++];
      s.async = false;
      s.onload = next;
      s.onerror = function () { fail(s.src); };
      document.body.appendChild(s);
    })();
  }

  function build() {
    /* global RES_INFO, RES_GUIDE, SERVICES, CATS */
    var bySvc = {};
    SERVICES.forEach(function (s) { s.res.forEach(function (t) { (bySvc[t] = bySvc[t] || []).push(s); }); });
    var types = Object.keys(RES_INFO);
    SERVICES.forEach(function (s) { s.res.forEach(function (t) { if (types.indexOf(t) < 0) types.push(t); }); });
    items = types.map(function (t) {
      var info = RES_INFO[t] || ['', [], []], svcs = bySvc[t] || [];
      var cat = svcs.length ? svcs[0].cat : 'other';
      var g = (typeof RES_GUIDE !== 'undefined' && RES_GUIDE[t]) || null;
      return {
        type: t, data: t.indexOf('data.') === 0, summary: info[0] || '', args: info[1] || [], attrs: info[2] || [],
        svcs: svcs, cat: cat, guide: g,
        hay: [t, info[0], (info[1] || []).join(' '), svcs.map(function (s) { return s.name + ' ' + (s.kw || ''); }).join(' ')].join(' ').toLowerCase()
      };
    }).sort(function (a, b) { return a.type.replace(/^data\./, '').localeCompare(b.type.replace(/^data\./, '')); });

    var cats = Object.keys(CATS).filter(function (k) { return items.some(function (it) { return it.cat === k; }); });
    if (items.some(function (it) { return it.cat === 'other'; })) cats.push('other');
    catsEl.innerHTML = ['<button type="button" data-cat="" aria-pressed="true">All <span>' + items.length + '</span></button>']
      .concat(cats.map(function (k) {
        var n = items.filter(function (it) { return it.cat === k; }).length;
        return '<button type="button" data-cat="' + k + '" aria-pressed="false">' + esc(k === 'other' ? 'Shared lookups' : CATS[k].label) + ' <span>' + n + '</span></button>';
      })).join('');
    catsEl.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        activeCat = b.dataset.cat;
        catsEl.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });
    render();
    if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) { el.open = true; el.scrollIntoView(); } }
  }

  function card(it) {
    var g = it.guide, id = 'r-' + it.type.replace(/[^a-z0-9_]/gi, '-');
    var chips = function (a) { return a.length ? a.map(function (x) { return '<code>' + esc(x) + '</code>'; }).join('') : '<span class="muted">see the generated file</span>'; };
    var svc = it.svcs.length ? it.svcs.map(function (s) { return '<span class="svc">' + esc(s.name) + '</span>'; }).join('') : '<span class="muted">shared by several services</span>';
    var deep = g ? '<div class="ref-deep">' +
      (g.why ? '<div><h4>Why it is needed</h4><p>' + esc(g.why) + '</p></div>' : '') +
      (g.deps ? '<div><h4>Depends on</h4><p>' + esc(g.deps) + '</p></div>' : '') +
      (g.arch ? '<div><h4>How it fits</h4><p>' + esc(g.arch) + '</p></div>' : '') +
      (g.mistakes && g.mistakes.length ? '<div><h4>Common mistakes</h4><ul>' + g.mistakes.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>' : '') +
      (g.example ? '<div class="wide"><h4>Example</h4><pre class="code">' + esc(g.example) + '</pre></div>' : '') + '</div>' : '';
    return '<details class="ref-item" id="' + id + '"><summary><span class="ref-type">' + esc(it.type) + '</span>' +
      (it.data ? '<span class="pill data">data source</span>' : '') + (g ? '<span class="pill guide">in-depth</span>' : '') +
      '<span class="ref-sum">' + esc(it.summary) + '</span></summary>' +
      '<div class="ref-body"><p>' + esc(it.summary) + '</p>' +
      '<div class="ref-cols"><div><h4>You usually set</h4><div class="chips-code">' + chips(it.args) + '</div></div>' +
      '<div><h4>It returns</h4><div class="chips-code">' + chips(it.attrs) + '</div></div>' +
      '<div><h4>Generated by</h4><div class="svcs">' + svc + '</div></div></div>' + deep +
      '<div class="ref-actions"><a class="btn sm" href="../' + cloud + '/">Open ' + CLOUDS[cloud] + ' Studio</a><a class="btn sm ghost" href="#' + id + '">Link to this entry</a></div></div></details>';
  }

  function render() {
    var q = qEl.value.trim().toLowerCase();
    var words = q.split(/\s+/).filter(Boolean);
    var shown = items.filter(function (it) {
      return (!activeCat || it.cat === activeCat) && words.every(function (w) { return it.hay.indexOf(w) >= 0; });
    });
    countEl.textContent = shown.length + ' of ' + items.length + ' ' + CLOUDS[cloud] + ' resource types and data sources' + (q ? ' matching "' + qEl.value.trim() + '"' : '');
    listEl.innerHTML = shown.length ? shown.map(card).join('') : '<div class="ref-empty"><h3>No match</h3><p>Try a service name such as <code>database</code>, or clear the search.</p></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    listEl = document.getElementById('refList'); countEl = document.getElementById('refCount');
    catsEl = document.getElementById('refCats'); qEl = document.getElementById('refQ');
    document.querySelectorAll('.cloud-tabs [data-cloud]').forEach(function (a) {
      var on = a.dataset.cloud === cloud;
      a.setAttribute('aria-selected', String(on));
      if (on) a.setAttribute('aria-current', 'page');
    });
    qEl.value = params.get('q') || '';
    var t; qEl.addEventListener('input', function () { clearTimeout(t); t = setTimeout(render, 120); });
    fetch('../src/' + cloud + '/manifest.json')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (m) { loadScripts(m.generator, build, function (src) { countEl.textContent = 'Could not load ' + src + '.'; }); })
      .catch(function () { countEl.textContent = 'Could not load the ' + CLOUDS[cloud] + ' catalog. Open this page from the site, not from a file.'; });
  });
})();
