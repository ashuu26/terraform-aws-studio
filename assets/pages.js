// Shared behaviour for the content pages (landing, guide, tutorials, reference):
// the mobile menu, synced cloud code tabs, the guide's table of contents and the
// tutorial filters. Each part only runs when its markup is on the page.
(function () {
  'use strict';
  var CLOUD_KEY = 'tf-studio:example-cloud';

  document.addEventListener('DOMContentLoaded', function () {
    /* ---------- mobile menu ---------- */
    var btn = document.getElementById('menuBtn'), nav = document.getElementById('siteNav');
    if (btn && nav) {
      var setOpen = function (open) {
        document.body.classList.toggle('menu-open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      };
      btn.addEventListener('click', function () { setOpen(!document.body.classList.contains('menu-open')); });
      nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
      matchMedia('(min-width: 981px)').addEventListener('change', function (m) { if (m.matches) setOpen(false); });
    }

    /* ---------- cloud code tabs: one choice drives every block ---------- */
    var groups = document.querySelectorAll('.codetabs');
    var picks = document.querySelectorAll('[data-pick]');
    if (groups.length) {
      var saved = null;
      try { saved = localStorage.getItem(CLOUD_KEY) || localStorage.getItem('tf-studio:last-provider'); } catch (e) { /* ignore */ }
      var show = function (cloud, store) {
        groups.forEach(function (g) {
          var has = g.querySelector('pre[data-cloud="' + cloud + '"]');
          var c = has ? cloud : g.querySelector('pre[data-cloud]').dataset.cloud;
          g.querySelectorAll('[role="tab"]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.cloud === c)); });
          g.querySelectorAll('pre[data-cloud]').forEach(function (p) { p.hidden = p.dataset.cloud !== c; });
        });
        picks.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pick === cloud)); });
        if (store) try { localStorage.setItem(CLOUD_KEY, cloud); } catch (e) { /* ignore */ }
      };
      groups.forEach(function (g) {
        g.querySelectorAll('[role="tab"]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.cloud, true); }); });
      });
      picks.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.pick, true); }); });
      show(['aws', 'azure', 'gcp'].indexOf(saved) >= 0 ? saved : 'aws', false);
    }

    /* ---------- guide: highlight the section in view ---------- */
    var toc = document.querySelectorAll('.toc nav a');
    if (toc.length && 'IntersectionObserver' in window) {
      var map = {};
      toc.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          toc.forEach(function (a) { a.removeAttribute('aria-current'); });
          var a = map[en.target.id]; if (a) a.setAttribute('aria-current', 'true');
        });
      }, { rootMargin: '-20% 0px -70% 0px' });
      document.querySelectorAll('.doc-sec').forEach(function (s) { io.observe(s); });
      // On small screens the table of contents starts collapsed.
      var d = document.querySelector('.toc details');
      if (d && matchMedia('(max-width: 980px)').matches) d.open = false;
      document.querySelectorAll('.toc nav a').forEach(function (a) {
        a.addEventListener('click', function () { if (d && matchMedia('(max-width: 980px)').matches) d.open = false; });
      });
    }

    /* ---------- tutorials: filter cards by cloud and level ---------- */
    var bar = document.querySelector('.filter-bar');
    if (bar) {
      var f = { cloud: '', level: '' };
      var apply = function () {
        document.querySelectorAll('.tut-card').forEach(function (c) {
          var okC = !f.cloud || c.dataset.cloud === f.cloud || c.dataset.cloud === 'all';
          var okL = !f.level || c.dataset.level === f.level;
          c.hidden = !(okC && okL);
        });
      };
      bar.querySelectorAll('.seg').forEach(function (seg) {
        seg.querySelectorAll('button').forEach(function (b) {
          b.addEventListener('click', function () {
            f[seg.dataset.filter] = b.dataset.v;
            seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            apply();
          });
        });
      });
    }
  });
})();
