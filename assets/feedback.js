// Feedback form: a "Feedback" button and a dialog for reporting an issue, asking a question or
// suggesting a feature. Settings live in assets/feedback-config.js (window.TF_STUDIO_FEEDBACK).
// Any element with a data-feedback attribute opens the form, and so does a #feedback link.
// Recipients are stored base64-encoded and reversed. To encode a new address:
//   node assets/feedback.js --encode name@example.com
const encodeRecipient = (e) => (typeof btoa === 'function' ? btoa : (x) => Buffer.from(x).toString('base64'))(String(e).trim().split('').reverse().join(''));
if (typeof window === 'undefined') {
  const i = process.argv.indexOf('--encode');
  if (i > -1) process.argv.slice(i + 1).forEach((e) => console.log(encodeRecipient(e)));
} else (function () {
  'use strict';
  const cfg = Object.assign({ recipients: [], formsubmitAlias: '', label: 'Feedback' }, window.TF_STUDIO_FEEDBACK || {});
  const decode = (v) => { try { return atob(v).split('').reverse().join(''); } catch (e) { return ''; } };
  const recipients = (cfg.recipients || []).map(decode).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (!recipients.length) return;

  const LIMITS = { subject: 120, details: 4000, steps: 2000 };
  const RATE_KEY = 'tf-studio:feedback-sent';
  const RATE_MS = 60 * 1000;

  const TYPES = [
    { v: 'bug', t: 'Something is wrong', d: 'Generated code, a page or a control does not work as expected' },
    { v: 'feature', t: 'Suggest an improvement', d: 'A service, option or page you would like to see' },
    { v: 'question', t: 'Ask a question', d: 'How to use the studio or the code it generates' }
  ];
  const AREAS = [
    { v: 'aws', t: 'AWS Studio' },
    { v: 'azure', t: 'Azure Studio' },
    { v: 'gcp', t: 'GCP Studio' },
    { v: 'learn', t: 'Guide, tutorials or reference' },
    { v: 'site', t: 'Landing page, sign-in or general' }
  ];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const typeName = (v) => (TYPES.find((x) => x.v === v) || TYPES[0]).t;
  const areaName = (v) => (AREAS.find((x) => x.v === v) || AREAS[4]).t;

  // Which part of the site the reporter is on.
  function detectArea() {
    const p = location.pathname;
    if (/\/aws\//.test(p)) return 'aws';
    if (/\/azure\//.test(p)) return 'azure';
    if (/\/gcp\//.test(p)) return 'gcp';
    if (/\/(guide|tutorials|reference)\//.test(p)) {
      const c = new URLSearchParams(location.search).get('cloud');
      return c && /\/reference\//.test(p) && ['aws', 'azure', 'gcp'].includes(c) ? c : 'learn';
    }
    return 'site';
  }

  // Studio pages declare `state`, `SVC` and `DEFAULT_GLOBAL` as top-level constants, which other
  // classic scripts can read. Only the selection and version settings are taken, never field values.
  function studioSetup() {
    try {
      /* global state, SVC */
      if (typeof state === 'undefined' || !state || !Array.isArray(state.sel)) return null;
      const g = state.g || {};
      const names = state.sel.map((id) => (typeof SVC !== 'undefined' && SVC[id] && SVC[id].name) || id);
      return {
        services: names,
        terraform: g.tf || '',
        provider: g.provider || '',
        region: g.region || '',
        layout: g.layout || '',
        mode: g.projMode || g.subMode || ''
      };
    } catch (e) { return null; }
  }

  function signedInUser() {
    try {
      const u = window.TF_STUDIO_USER;
      if (u && !u.preview) return { name: u.displayName || '', email: u.email || '' };
    } catch (e) { /* ignore */ }
    return { name: '', email: '' };
  }

  function browserSummary() {
    const ua = navigator.userAgent;
    const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
      : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other browser';
    const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android'
      : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other OS';
    const theme = document.documentElement.getAttribute('data-theme') || 'system';
    return `${b} on ${os}, ${window.innerWidth}x${window.innerHeight}, theme ${theme}`;
  }

  // ---------- markup ----------
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'fb-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 8.5h7M8.5 11.5h4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
    + `<span>${esc(cfg.label)}</span>`;

  const dlg = document.createElement('dialog');
  dlg.className = 'fb-dialog';
  dlg.setAttribute('aria-labelledby', 'fbTitle');
  dlg.setAttribute('aria-describedby', 'fbLead');
  dlg.innerHTML = `
  <form class="fb-form" id="fbForm" novalidate>
    <header class="fb-head">
      <div>
        <h2 id="fbTitle">Send feedback</h2>
        <p id="fbLead">Found a problem or have an idea? Tell the Terraform Studio team. Reports go straight to the maintainers.</p>
      </div>
      <button type="button" class="fb-x" data-fb-close aria-label="Close feedback form">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    </header>

    <div class="fb-body" data-fb-view="form">
      <fieldset class="fb-types">
        <legend>What would you like to do?</legend>
        ${TYPES.map((t, i) => `
        <label class="fb-type">
          <input type="radio" name="type" value="${t.v}"${i === 0 ? ' checked' : ''}>
          <span><b>${esc(t.t)}</b><small>${esc(t.d)}</small></span>
        </label>`).join('')}
      </fieldset>

      <div class="fb-row">
        <label class="fb-field">
          <span>Area</span>
          <select name="area">${AREAS.map((a) => `<option value="${a.v}">${esc(a.t)}</option>`).join('')}</select>
        </label>
        <label class="fb-field">
          <span>Your email</span>
          <input type="email" name="email" required autocomplete="email" maxlength="200" placeholder="name@company.com">
          <small class="fb-hint">So the team can reply to you. Not shared.</small>
          <small class="fb-err" data-for="email" hidden></small>
        </label>
      </div>

      <label class="fb-field">
        <span>Summary</span>
        <input type="text" name="subject" required maxlength="${LIMITS.subject}" placeholder="For example: Cloud SQL tier is ignored for the Enterprise Plus edition">
        <small class="fb-err" data-for="subject" hidden></small>
      </label>

      <label class="fb-field">
        <span>Details</span>
        <textarea name="details" required rows="5" maxlength="${LIMITS.details}" placeholder="What happened, and what did you expect instead?"></textarea>
        <small class="fb-count" data-count="details">0 / ${LIMITS.details}</small>
        <small class="fb-err" data-for="details" hidden></small>
      </label>

      <label class="fb-field" data-fb-bugonly>
        <span>Steps to reproduce <em>optional</em></span>
        <textarea name="steps" rows="3" maxlength="${LIMITS.steps}" placeholder="1. Select Cloud SQL&#10;2. Set edition to Enterprise Plus&#10;3. Open main.tf"></textarea>
      </label>

      <label class="fb-check" data-fb-setup hidden>
        <input type="checkbox" name="setup" checked>
        <span><b>Attach my studio setup</b><small data-fb-setup-text></small></span>
      </label>

      <input type="text" name="_honey" class="fb-honey" tabindex="-1" autocomplete="off" aria-hidden="true">

      <p class="fb-note">The page address and browser type are attached to help reproduce the issue. Do not include passwords, keys or other secrets.</p>
      <p class="fb-alert" role="alert" data-fb-alert hidden></p>
    </div>

    <div class="fb-body fb-done" data-fb-view="done" hidden>
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="var(--ok)" opacity=".14"/><path d="M15 24.5l6 6 12-13" fill="none" stroke="var(--ok)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <h3 data-fb-done-title>Thank you, your feedback was sent</h3>
      <p data-fb-done-text>The team reads every report and will reply by email.</p>
    </div>

    <footer class="fb-foot" data-fb-view="form">
      <button type="button" class="fb-btn ghost" data-fb-close>Cancel</button>
      <button type="submit" class="fb-btn primary" data-fb-submit>Send feedback</button>
    </footer>
    <footer class="fb-foot" data-fb-view="done" hidden>
      <button type="button" class="fb-btn ghost" data-fb-again>Send another</button>
      <button type="button" class="fb-btn primary" data-fb-close>Done</button>
    </footer>
  </form>`;

  document.body.appendChild(trigger);
  document.body.appendChild(dlg);

  const form = dlg.querySelector('#fbForm');
  const $ = (sel) => dlg.querySelector(sel);
  const F = (name) => form.elements.namedItem(name);
  const alertBox = $('[data-fb-alert]');
  const submitBtn = $('[data-fb-submit]');
  let lastFocus = null;
  let setup = null;

  function view(name) {
    dlg.querySelectorAll('[data-fb-view]').forEach((el) => { el.hidden = el.getAttribute('data-fb-view') !== name; });
  }

  function syncType() {
    const t = F('type').value;
    $('[data-fb-bugonly]').hidden = t !== 'bug';
    F('details').placeholder = t === 'bug' ? 'What happened, and what did you expect instead?'
      : t === 'feature' ? 'What would you like the studio to do, and what problem would it solve?'
      : 'What are you trying to do?';
  }

  function showError(name, msg) {
    const el = $(`[data-for="${name}"]`);
    const input = F(name);
    if (el) { el.textContent = msg || ''; el.hidden = !msg; }
    if (input) { if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }

  function showAlert(html) { alertBox.innerHTML = html || ''; alertBox.hidden = !html; }

  function open() {
    lastFocus = document.activeElement;
    view('form');
    showAlert('');
    F('area').value = detectArea();
    const u = signedInUser();
    if (u.email && !F('email').value) F('email').value = u.email;
    setup = studioSetup();
    const setupRow = $('[data-fb-setup]');
    if (setup) {
      const n = setup.services.length;
      $('[data-fb-setup-text]').textContent = `${n} selected service${n === 1 ? '' : 's'}, Terraform ${setup.terraform}, provider ${setup.provider}, region ${setup.region}. Field values are not included.`;
      setupRow.hidden = false;
    } else setupRow.hidden = true;
    syncType();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    document.documentElement.classList.add('fb-open');
    setTimeout(() => (F('subject').value ? F('details') : F('subject')).focus(), 30);
  }

  function close() {
    if (dlg.open) { if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); }
  }

  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('fb-open');
    if (location.hash === '#feedback') history.replaceState(null, '', location.pathname + location.search);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  });
  // Keep keystrokes inside the dialog away from page shortcuts (provider keys, the studio drawer's Esc).
  dlg.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' && typeof dlg.showModal !== 'function') close();
  });
  // Click on the backdrop closes the dialog.
  dlg.addEventListener('mousedown', (e) => { if (e.target === dlg) close(); });

  trigger.addEventListener('click', open);
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-feedback], a[href$="#feedback"]');
    if (t) { e.preventDefault(); open(); }
  });
  if (location.hash === '#feedback') setTimeout(open, 0);

  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-fb-close]')) close();
    if (e.target.closest('[data-fb-again]')) { const em = F('email').value; form.reset(); F('email').value = em; syncType(); view('form'); F('area').value = detectArea(); F('subject').focus(); }
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'type') syncType(); });
  form.addEventListener('input', (e) => {
    if (e.target.name === 'details') $('[data-count="details"]').textContent = `${e.target.value.length} / ${LIMITS.details}`;
    if (['subject', 'details', 'email'].includes(e.target.name)) showError(e.target.name, '');
  });

  // ---------- report ----------
  function collect() {
    const d = {
      type: F('type').value,
      area: F('area').value,
      email: F('email').value.trim(),
      subject: F('subject').value.trim(),
      details: F('details').value.trim(),
      steps: F('type').value === 'bug' ? F('steps').value.trim() : '',
      page: location.origin + location.pathname + location.search,
      browser: browserSummary(),
      sent: new Date().toISOString(),
      setup: setup && F('setup').checked ? setup : null
    };
    const u = signedInUser();
    if (u.name) d.name = u.name;
    return d;
  }

  function validate(d) {
    let ok = true;
    if (d.subject.length < 5) { showError('subject', 'Add a short summary of at least 5 characters.'); ok = false; }
    if (d.details.length < 15) { showError('details', 'Describe it in a little more detail, at least 15 characters.'); ok = false; }
    if (!d.email) { showError('email', 'Enter your email so the team can reply.'); ok = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { showError('email', 'That email address does not look right.'); ok = false; }
    if (!ok) { const bad = dlg.querySelector('[aria-invalid="true"]'); if (bad) bad.focus(); }
    return ok;
  }

  const mailSubject = (d) => `[Terraform Studio] ${typeName(d.type)} - ${areaName(d.area)}: ${d.subject}`;

  async function sendFormSubmit(d) {
    const target = cfg.formsubmitAlias || recipients[0];
    const payload = {
      _subject: mailSubject(d),
      _template: 'table',
      _captcha: 'false',
      _honey: '',
      Type: typeName(d.type),
      Area: areaName(d.area),
      Summary: d.subject,
      Details: d.details
    };
    if (d.steps) payload['Steps to reproduce'] = d.steps;
    if (d.name) payload.Name = d.name;
    payload.email = d.email;
    payload._replyto = d.email;
    if (d.setup) {
      payload.Services = d.setup.services.length ? d.setup.services.join(', ') : 'none selected';
      payload.Versions = `Terraform ${d.setup.terraform}, provider ${d.setup.provider}`;
      payload.Region = d.setup.region;
      payload.Layout = d.setup.layout + (d.setup.mode ? `, ${d.setup.mode}` : '');
    }
    payload.Page = d.page;
    payload.Browser = d.browser;
    if (recipients.length > 1) payload._cc = recipients.slice(1).join(',');

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(target)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      const body = await res.json().catch(() => ({}));
      const ok = res.ok && String(body.success) === 'true';
      return { ok, message: body.message || '' };
    } finally { clearTimeout(timer); }
  }

  function recentlySent() {
    try { const t = Number(localStorage.getItem(RATE_KEY) || 0); return Date.now() - t < RATE_MS; } catch (e) { return false; }
  }
  function markSent() { try { localStorage.setItem(RATE_KEY, String(Date.now())); } catch (e) { /* ignore */ } }

  function done(title, text) {
    $('[data-fb-done-title]').textContent = title;
    $('[data-fb-done-text]').textContent = text;
    view('done');
    dlg.querySelector('[data-fb-view="done"] .fb-btn.primary').focus();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert('');
    if (F('_honey').value) { done('Thank you, your feedback was sent', 'The team reads every report.'); return; }
    const d = collect();
    if (!validate(d)) return;
    if (recentlySent()) { showAlert('You sent feedback a moment ago. Wait a minute before sending another report.'); return; }

    submitBtn.disabled = true;
    submitBtn.classList.add('busy');
    submitBtn.textContent = 'Sending…';
    try {
      const r = await sendFormSubmit(d);
      if (r.ok) {
        markSent();
        done('Thank you, your feedback was sent', `The team reads every report and will reply to ${d.email}.`);
      } else {
        throw new Error(r.message || 'The feedback service did not accept the report.');
      }
    } catch (err) {
      const why = err && err.name === 'AbortError' ? 'The feedback service took too long to answer.' : 'The feedback service could not deliver the report right now.';
      showAlert(`${esc(why)} Your report is still here: check your connection and press <b>Send feedback</b> again.`);
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('busy');
      submitBtn.textContent = 'Send feedback';
    }
  });

})();
