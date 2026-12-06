/* ==========================================================================
   views.js — Terraform files editor, static checks, architecture diagram,
   modules, learning topics, CLI and authentication, and start-up.
   ========================================================================== */

'use strict';

/* ---------------- Terraform files view ---------------- */
function renderFiles(m) {
  if (!state.gen) {
    m.innerHTML = `<div class="panel gen-empty"><h2>No Terraform generated yet</h2>
      <p>Select services, adjust their settings, then generate. You get providers.tf, locals.tf, variables.tf, one file per service, outputs.tf and a terraform.tfvars.example, all referencing each other.</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn primary" id="eGen" ${state.sel.length ? '' : 'disabled'}>Generate Terraform${state.sel.length ? ` for ${state.sel.length} service${state.sel.length > 1 ? 's' : ''}` : ''}</button>
        <button class="btn" id="eGuided">Load the guided example</button></div></div>`;
    $('#eGen', m).onclick = generate;
    $('#eGuided', m).onclick = () => applyPreset(PRESETS[0]);
    return;
  }
  const files = currentFiles();
  let f = files.find(x => x.name === state.curFile);
  if (!f) { f = files[0]; state.curFile = f.name; }
  const root = files.filter(x => x.cat === 'root' && x.name !== 'outputs.tf' && x.name !== 'terraform.tfvars.example');
  const svcFiles = files.filter(x => x.svc);
  const tail = files.filter(x => x.name === 'outputs.tf' || x.name === 'terraform.tfvars.example');
  const extras = files.filter(x => x.cat === 'extra');
  const fbtn = x => `<button class="file-btn" data-file="${esc(x.name)}" aria-current="${x.name === f.name}">${x.svc ? `<span class="dot" style="background:${CAT_VAR[x.cat]}"></span>` : ''}${esc(x.name)}${x.edited ? '<span class="edited">edited</span>' : ''}</button>`;
  // Category layout groups service files under their category heading.
  const svcNav = state.g.layout === 'category'
    ? Object.keys(CATS).map(k => { const fs = svcFiles.filter(x => x.cat === k); return fs.length ? `<h3>${CATS[k].label}</h3>${fs.map(fbtn).join('')}` : ''; }).join('')
    : (svcFiles.length ? `<h3>Services</h3>${svcFiles.map(fbtn).join('')}` : '');
  const edCount = files.filter(x => x.edited).length;
  m.innerHTML = `
    ${isStale() ? `<div class="banner" role="status"><span>Your selection or settings changed after this code was generated.</span><button class="btn sm primary" id="regen">Regenerate</button></div>` : ''}
    <div class="toolbar-row">
      <span class="hint">File organization</span>
      <div class="seg" role="group" aria-label="File organization">
        <button data-layout="flat" aria-pressed="${state.g.layout === 'flat'}">Flat</button>
        <button data-layout="category" aria-pressed="${state.g.layout === 'category'}" title="Prefixes each service file with its category, e.g. networking_vpc.tf, and groups them by category">Category based</button>
        <button data-layout="module" aria-pressed="false" title="See the Modules tab">Module based</button>
      </div>
      <span class="grow"></span>
      ${edCount ? `<button class="btn sm ghost" id="resetAll">${IC.undo} Reset all edits (${edCount})</button>` : ''}
      <button class="btn sm" id="copyAll">${IC.copy} Copy all</button>
      <button class="btn sm primary" id="zipAll">${IC.dl} Download ZIP</button>
    </div>
    <div class="files-layout ${state.expanded ? 'expanded' : ''}">
      <nav class="panel file-nav" aria-label="Generated files">
        <h3>Root configuration</h3>${root.map(fbtn).join('')}
        ${svcNav}
        <h3>Outputs and values</h3>${tail.map(fbtn).join('')}
        ${extras.length ? `<h3>Supporting files</h3>${extras.map(fbtn).join('')}` : ''}
      </nav>
      <div style="min-width:0">
        <div class="panel editor-card">
          <div class="ed-toolbar">
            <span class="fname">${f.svc ? glyph(f.svc, 22) : ''}${esc(f.name)}<span class="pill" id="edPill" style="color:var(--warn)" ${f.edited ? '' : 'hidden'}>edited</span></span>
            <div class="code-search" role="search">
              <label class="sr" for="codeQ">Search in this file</label>
              <input class="inp mono" id="codeQ" placeholder="Find in file" value="${esc(state.codeQ)}" spellcheck="false">
              <span class="cnt" id="codeCnt" aria-live="polite"></span>
              <button class="icon-btn" id="prevHit" aria-label="Previous match">${IC.up}</button>
              <button class="icon-btn" id="nextHit" aria-label="Next match">${IC.down}</button>
            </div>
            <button class="btn sm" id="copyFile">${IC.copy} Copy</button>
            <button class="btn sm" id="dlFile" title="Single files download inside a .zip, because .tf is not an allowed download type everywhere">${IC.dl} Download</button>
            <button class="btn sm ghost" id="resetFile" title="Discard edits to this file" ${f.edited ? '' : 'hidden'}>${IC.undo} Reset</button>
            <button class="icon-btn" id="expand" aria-label="${state.expanded ? 'Collapse editor' : 'Expand editor'}" title="${state.expanded ? 'Collapse' : 'Expand'}">${state.expanded ? IC.collapse : IC.expand}</button>
          </div>
          <div class="ed">
            <div class="gutter code" aria-hidden="true" id="gutter"></div>
            <div class="ed-main">
              <pre class="code" id="hl" aria-hidden="true"></pre>
              <textarea id="ta" class="code" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="Editable contents of ${esc(f.name)}"></textarea>
            </div>
          </div>
        </div>
        <div class="below">
          <div class="panel" id="fileInfo"></div>
          <div class="panel" id="valPanel" tabindex="-1"></div>
        </div>
      </div>
    </div>`;
  const rg = $('#regen', m); if (rg) rg.onclick = generate;
  $$('[data-layout]', m).forEach(b => b.onclick = () => {
    if (b.dataset.layout === 'module') { state.modMode = 'modules'; toast('Module-based layouts are shown in the Modules tab'); setTab('modules'); return; }
    if (state.g.layout === b.dataset.layout) return;
    if (Object.keys(state.edits).length && !confirm('Changing the layout regenerates the files and discards your edits. Continue?')) return;
    const svc = f.svc, cur = state.curFile;
    state.g.layout = b.dataset.layout; state.edits = {}; persist();
    generate();
    if (svc) { const nf = state.gen.files.find(x => x.svc === svc); if (nf) state.curFile = nf.name; } else state.curFile = cur;
    renderMain();
  });
  $$('[data-file]', m).forEach(b => b.onclick = () => { state.curFile = b.dataset.file; state.codeHit = 0; renderMain(); const nb = $(`[data-file="${CSS.escape(state.curFile)}"]`); if (nb) nb.focus(); });
  const ra = $('#resetAll', m); if (ra) ra.onclick = () => { if (confirm('Discard edits in every file?')) { state.edits = {}; renderMain(); renderSummary(); } };
  $('#copyAll', m).onclick = () => copyText(files.filter(x => x.name.endsWith('.tf')).map(x => `# ===== ${x.name} =====\n${x.content}`).join('\n'), 'all .tf files');
  $('#zipAll', m).onclick = downloadZip;
  $('#copyFile', m).onclick = () => copyText(currentFiles().find(x => x.name === state.curFile).content, state.curFile);
  $('#dlFile', m).onclick = () => downloadOne(currentFiles().find(x => x.name === state.curFile));
  $('#resetFile', m).onclick = () => { delete state.edits[f.name]; renderMain(); renderSummary(); $('#copyFile').focus(); };
  $('#expand', m).onclick = () => { state.expanded = !state.expanded; renderMain(); $('#expand').focus(); };
  setupEditor(f);
  renderFileInfo(f);
  renderValidation();
}

function setupEditor(f) {
  const ta = $('#ta'), hl = $('#hl'), gut = $('#gutter'), qi = $('#codeQ');
  const isHcl = /\.tf$|\.tfvars/.test(f.name);
  ta.value = f.content;
  let ranges = [];
  const paint = () => {
    const src = ta.value;
    let html, count = 0;
    if (isHcl) { const r = highlightHCL(src, state.codeQ); html = r.html; count = r.count; ranges = r.ranges; }
    else {
      ranges = [];
      const q = state.codeQ.toLowerCase();
      if (q) { const low = src.toLowerCase(); let k = low.indexOf(q); while (k >= 0) { ranges.push([k, k + q.length]); k = low.indexOf(q, k + q.length); } }
      let p = 0; html = '';
      ranges.forEach(([a, b], j) => { html += esc(src.slice(p, a)) + `<mark data-i="${j}">` + esc(src.slice(a, b)) + '</mark>'; p = b; });
      html += esc(src.slice(p)); count = ranges.length;
    }
    hl.innerHTML = html + '<span class="endpad"> </span>';
    gut.innerHTML = Array.from({ length: src.split('\n').length }, (_, i) => i + 1).join('<br>') + '<div style="height:40px"></div>';
    if (state.codeHit >= count) state.codeHit = 0;
    $('#codeCnt').textContent = state.codeQ ? (count ? `${state.codeHit + 1}/${count}` : '0') : '';
    $$('mark', hl).forEach(mk => mk.classList.toggle('cur', +mk.dataset.i === state.codeHit));
    sync();
  };
  const sync = () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop; };
  const goHit = d => {
    if (!ranges.length) return;
    state.codeHit = (state.codeHit + d + ranges.length) % ranges.length;
    $$('mark', hl).forEach(mk => mk.classList.toggle('cur', +mk.dataset.i === state.codeHit));
    $('#codeCnt').textContent = `${state.codeHit + 1}/${ranges.length}`;
    const line = ta.value.slice(0, ranges[state.codeHit][0]).split('\n').length - 1;
    ta.scrollTop = Math.max(0, line * 20 - ta.clientHeight / 2 + 20);
    sync();
  };
  paint();
  const onEdit = debounce(() => {
    const orig = [...state.gen.files, ...state.gen.extras].find(x => x.name === f.name).content;
    if (ta.value === orig) delete state.edits[f.name]; else state.edits[f.name] = ta.value;
    const nb = $(`[data-file="${CSS.escape(f.name)}"]`);
    if (nb) { const e = $('.edited', nb); if (state.edits[f.name] != null && !e) nb.insertAdjacentHTML('beforeend', '<span class="edited">edited</span>'); if (state.edits[f.name] == null && e) e.remove(); }
    $('#resetFile').hidden = $('#edPill').hidden = state.edits[f.name] == null;
    renderFileInfo(Object.assign({}, f, { content: ta.value }));
    renderValidation(); renderSummary();
  }, 400);
  ta.addEventListener('input', () => { paint(); onEdit(); });
  ta.addEventListener('scroll', sync);
  ta.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Tab inserts two spaces; press Escape first to move focus out with Tab.
      if (ta.dataset.escaped === '1') { ta.dataset.escaped = ''; return; }
      e.preventDefault();
      ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
      paint(); onEdit();
    } else if (e.key === 'Escape') { ta.dataset.escaped = '1'; e.stopPropagation(); }
    else ta.dataset.escaped = '';
  });
  qi.addEventListener('input', () => { state.codeQ = qi.value; state.codeHit = 0; paint(); if (ranges.length) goHit(0); });
  qi.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); goHit(e.shiftKey ? -1 : 1); } });
  $('#nextHit').onclick = () => goHit(1);
  $('#prevHit').onclick = () => goHit(-1);
}

function renderFileInfo(f) {
  const el = $('#fileInfo');
  if (!el) return;
  const s = f.svc ? SVC[f.svc] : null;
  const blocks = /\.tf$/.test(f.name) ? blocksOf(f.content) : [];
  const notes = s ? state.gen.notes.filter(n => n.svc === f.svc) : [];
  let role = FILE_ROLE[f.name] || f.partDesc || (s ? s.desc : '');
  if (f.name === '.gitignore') role = 'Keeps state files, plans, local caches and real tfvars out of Git. Commit .terraform.lock.hcl.';
  el.innerHTML = `<h3>${s ? 'Resources in this file' : 'About this file'}</h3>
    <p class="hint" style="margin-bottom:10px">${esc(role)}</p>
    ${blocks.length ? `<ul class="res-list">${blocks.map((b, i) => `<li><span class="addr" title="${esc(b.addr)}">${esc(b.addr)}</span>${extLink(docUrl(b.type), 'Docs', 'btn sm ghost')}<button class="btn sm" data-lb="${i}">${IC.book} Learn</button></li>`).join('')}</ul>` : ''}
    ${f.name === 'variables.tf' || f.name === 'outputs.tf' ? `<button class="btn sm ghost" id="lTopic" style="margin-top:6px">${IC.book} Learn about ${f.name === 'variables.tf' ? 'variables' : 'outputs'}</button>` : ''}
    ${s ? `<div style="margin-top:10px">${extLink(s.gcpdoc, 'Google Cloud documentation for ' + esc(s.name) + ' ' + extSm(), 'btn sm ghost')}</div>` : ''}
    ${notes.length ? `<div class="callout" style="margin-top:12px">${notes.map(n => esc(n.text)).join('<br>')}</div>` : ''}
    ${s && s.assume.length ? `<details style="margin-top:10px"><summary class="hint" style="cursor:pointer">Assumptions made for ${esc(s.name)}</summary><ul class="hint" style="padding-left:18px">${s.assume.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}`;
  $$('[data-lb]', el).forEach(b => b.onclick = () => openLearn(blocks[+b.dataset.lb].type, blocks[+b.dataset.lb], f.name));
  const lt = $('#lTopic', el);
  if (lt) lt.onclick = () => { state.learnQ = f.name === 'variables.tf' ? 'Variables' : 'Outputs'; setTab('learn'); };
}

function renderValidation() {
  const el = $('#valPanel');
  if (!el) return;
  const v = validation();
  const lvLabel = { ok: 'passed', warn: 'warnings', error: 'errors', info: 'info' };
  el.innerHTML = `<h3>Client-side static validation</h3>
    <p class="callout" style="margin:0 0 10px">These checks run in your browser against the generated text. They are not <code>terraform validate</code>, which needs the provider schema: run <code>terraform init</code> and <code>terraform validate</code> locally.</p>
    <div class="checks">${Object.entries(v).map(([, c]) => {
      const sym = c.status === 'ok' ? '✓' : c.status === 'warn' ? '!' : '✕';
      return `<details class="check" ${c.status !== 'ok' ? 'open' : ''}><summary><span class="mark ${c.status}" aria-hidden="true">${sym}</span>${esc(c.label)}<span class="lvl">${lvLabel[c.status]}</span></summary>
        <ul>${c.items.map(i => `<li><span class="mark ${i.level}" aria-hidden="true">${i.level === 'ok' ? '✓' : i.level === 'warn' ? '!' : i.level === 'error' ? '✕' : 'i'}</span><span><span class="sr">${i.level}: </span>${esc(i.msg)}</span></li>`).join('')}</ul></details>`;
    }).join('')}</div>`;
}

/* ---------------- architecture ---------------- */
const ARCH_ROWS = [
  { key: 'internet', label: 'Internet', ids: ['@internet'] },
  { key: 'edge', label: 'Global edge', ids: ['cloud_dns', 'lb_https', 'cloud_armor'] },
  { key: 'serverless', label: 'Serverless', ids: ['cloud_run', 'cloud_functions', 'vpc_connector'] },
  { key: 'ingress', label: 'Ingress and egress', vpc: true, ids: ['lb_internal', 'static_ip', 'cloud_nat'] },
  { key: 'compute', label: 'Compute', vpc: true, ids: ['instance', 'disk', 'mig', 'gke'] },
  { key: 'private', label: 'Private access', vpc: true, ids: ['private_service_access', 'psc_googleapis'] },
  { key: 'data', label: 'Data', ids: ['cloudsql_postgres', 'cloudsql_mysql', 'alloydb', 'spanner', 'firestore', 'bigtable', 'memorystore', 'bigquery', 'gcs_bucket', 'filestore', 'pubsub', 'artifact_registry'] },
  { key: 'fabric', label: 'Network foundation', vpc: true, ids: ['vpc', 'subnet', 'firewall'] },
  { key: 'hub', label: 'Hub and hybrid', ids: ['shared_vpc', 'hub_spoke', 'ha_vpn', 'interconnect', '@onprem'] },
  { key: 'security', label: 'Keys and secrets', ids: ['kms', 'secret_manager', 'service_account'] },
  { key: 'backup', label: 'Backup and recovery', ids: ['backup_vault', 'vm_backup', 'snapshot_schedule', 'gke_backup'] },
  { key: 'monitoring', label: 'Logging and monitoring', ids: ['log_sink', 'log_bucket', 'log_metric', 'audit_logs', 'alert_policy', 'notification_channel', 'uptime_check', 'dashboard'] },
  { key: 'gov', label: 'Resource hierarchy and governance', ids: ['folders', 'project', 'project_services', 'org_policy', 'iam', 'tags', 'budget', 'essential_contacts'] },
];
// Services drawn inside another box instead of on their own.
const ARCH_FOLD = { vpc: ['subnet'], project: ['project_services'] };
function archGraph() {
  const fold = new Set();
  for (const [p, kids] of Object.entries(ARCH_FOLD)) if (isSel(p)) kids.filter(isSel).forEach(k => fold.add(k));
  const has = id => id === '@internet' ? (!state.archDeps && ['lb_https', 'static_ip', 'cloud_nat', 'cloud_run', 'cloud_functions', 'uptime_check'].some(isSel)) : id === '@onprem' ? (!state.archDeps && ['ha_vpn', 'interconnect'].some(isSel)) : isSel(id);
  const present = id => has(id) && !fold.has(id);
  const E = [];
  const e = (a, b, kind = 'flow', label) => { if (present(a) && present(b) && a !== b) E.push({ a, b, kind, label }); };
  if (state.archDeps) {
    const top = id => { for (const [p, kids] of Object.entries(ARCH_FOLD)) if (kids.includes(id) && fold.has(id)) return p; return id; };
    for (const id of state.sel) for (const d of depsFor(id)) e(top(d), top(id), 'dep');
  } else {
    const compute = ['mig', 'instance', 'gke'];
    e('@internet', 'cloud_dns'); e('cloud_dns', 'lb_https', 'flow', 'A record');
    if (!present('cloud_dns')) e('@internet', 'lb_https');
    e('cloud_armor', 'lb_https', 'attach', 'protects');
    const lbTarget = ['mig', 'cloud_run'].filter(present);
    lbTarget.forEach(t => e('lb_https', t));
    if (!present('lb_https')) { e('@internet', 'cloud_run'); e('@internet', 'cloud_functions'); }
    e('lb_internal', 'mig'); if (!present('mig')) e('lb_internal', 'instance');
    e('static_ip', 'instance', 'attach'); e('disk', 'instance', 'attach', 'data disk');
    e('vpc', 'firewall', 'attach'); e('firewall', 'instance', 'attach', 'filters'); e('firewall', 'mig', 'attach', 'filters');
    compute.forEach(c => e(present('subnet') ? 'subnet' : 'vpc', c, 'attach', c === 'instance' ? 'NIC' : null));
    e('cloud_nat', 'vpc', 'attach', 'egress'); e('cloud_nat', '@internet', 'flow', 'egress');
    e('cloud_run', 'vpc_connector', 'attach', 'VPC egress'); e('cloud_functions', 'vpc_connector', 'attach', 'VPC egress'); e('vpc_connector', 'vpc', 'attach');
    e('vpc', 'private_service_access', 'attach'); e('vpc', 'psc_googleapis', 'attach');
    ['cloudsql_postgres', 'cloudsql_mysql', 'alloydb', 'memorystore', 'filestore'].forEach(d => e('private_service_access', d, 'flow', 'private IP'));
    const app = ['mig', 'instance', 'gke', 'cloud_run', 'cloud_functions'].find(present);
    if (app) ['cloudsql_postgres', 'cloudsql_mysql', 'alloydb', 'spanner', 'firestore', 'bigtable', 'memorystore', 'gcs_bucket', 'pubsub', 'bigquery'].filter(d => !present('private_service_access') || !['cloudsql_postgres', 'cloudsql_mysql', 'alloydb', 'memorystore'].includes(d)).forEach(d => e(app, d));
    e('pubsub', 'cloud_functions', 'flow', 'trigger');
    e('artifact_registry', 'gke', 'attach', 'images'); e('artifact_registry', 'cloud_run', 'attach', 'images');
    e('shared_vpc', 'vpc', 'attach', 'host'); e('hub_spoke', 'vpc', 'flow', 'peering');
    e('@onprem', 'ha_vpn'); e('@onprem', 'interconnect'); e('ha_vpn', 'vpc', 'flow', 'BGP'); e('interconnect', 'vpc', 'flow', 'BGP');
    ['gcs_bucket', 'cloudsql_postgres', 'bigquery', 'pubsub', 'gke'].forEach(d => e('kms', d, 'attach', 'CMEK'));
    e('secret_manager', ['cloud_run', 'cloud_functions', 'gke', 'instance'].find(present) || 'x', 'attach', 'secrets');
    ['instance', 'mig', 'gke', 'cloud_run', 'cloud_functions'].filter(present).slice(0, 3).forEach(c => e('service_account', c, 'attach', 'identity'));
    e('instance', 'vm_backup', 'attach', 'backed up'); e('vm_backup', 'backup_vault', 'attach');
    e('snapshot_schedule', 'disk', 'attach', 'snapshots'); if (!present('disk')) e('snapshot_schedule', 'instance', 'attach', 'snapshots');
    e('gke_backup', 'gke', 'attach', 'backs up');
    e('log_sink', 'log_bucket'); e('audit_logs', 'log_sink', 'attach', 'logs'); e('log_metric', 'alert_policy');
    e('alert_policy', 'notification_channel'); e('uptime_check', 'alert_policy'); e('@internet', 'uptime_check', 'flow', 'probes'); e('budget', 'notification_channel', 'attach');
    e('folders', 'project', 'attach', 'contains'); e('folders', 'org_policy', 'attach', 'scope'); e('org_policy', 'project', 'attach', 'inherits');
    e('iam', 'project', 'attach', 'roles'); e('tags', 'project', 'attach', 'tags'); e('essential_contacts', 'project', 'attach');
  }
  return { present, fold, E };
}
function renderArch(m) {
  m.innerHTML = `<div class="panel arch-wrap">
    <div class="arch-head"><h2>Architecture of your selection</h2>
      <div class="seg" role="group" aria-label="Diagram mode"><button data-am="flow" aria-pressed="${!state.archDeps}">Traffic and relationships</button><button data-am="dep" aria-pressed="${state.archDeps}">Terraform dependencies</button></div></div>
    <div class="arch-canvas" id="archCanvas"></div>
    <div class="legend">${state.archDeps ? '<span><i></i>arrow points from the dependency to the service that uses it</span>' : '<span><i></i>traffic or data flow</span><span><i class="dash"></i>attachment, protection or configuration</span>'}
      ${Object.entries(CATS).map(([k, c]) => `<span><span class="dot" style="background:${CAT_VAR[k]}"></span>${c.label}</span>`).join('')}<span>Select a box to configure it.</span></div></div>`;
  $$('[data-am]', m).forEach(b => b.onclick = () => { state.archDeps = b.dataset.am === 'dep'; renderMain(); });
  const cv = $('#archCanvas', m);
  if (!state.sel.length) { cv.innerHTML = '<div class="empty"><h3>Nothing to draw yet</h3><p>Select services and the diagram builds itself, layer by layer.</p><button class="btn" id="aG">Load the guided example</button></div>'; $('#aG', cv).onclick = () => applyPreset(PRESETS[0]); return; }
  const { present, fold, E } = archGraph();
  const NW = 154, NH = 50, GX = 18, GY = 34, LBL = 170, PAD = 24, PER = 6;
  const rows = [];
  for (const r of ARCH_ROWS) {
    const ids = r.ids.filter(present);
    for (let i = 0; i < ids.length; i += PER) rows.push({ r, ids: ids.slice(i, i + PER), first: i === 0 });
  }
  const maxN = Math.max(1, ...rows.map(r => r.ids.length));
  const W = LBL + PAD * 2 + maxN * NW + (maxN - 1) * GX + 20;
  const pos = {};
  let y = PAD;
  const vpcRows = [];
  rows.forEach((row, i) => {
    const prev = rows[i - 1];
    if (prev && !!prev.r.vpc !== !!row.r.vpc) y += 26;
    const rw = row.ids.length * NW + (row.ids.length - 1) * GX;
    const x0 = LBL + PAD + ((W - LBL - PAD * 2 - 20) - rw) / 2 + 10;
    row.y = y;
    row.ids.forEach((id, j) => { pos[id] = { x: x0 + j * (NW + GX), y, row: i }; });
    if (row.r.vpc) vpcRows.push(row);
    y += NH + GY;
  });
  const H = y - GY + PAD + 10;
  const col = id => id.startsWith('@') ? 'var(--muted)' : CAT_VAR[SVC[id].cat];
  const edgePath = ({ a, b }) => {
    const A = pos[a], Bp = pos[b];
    const ax = A.x + NW / 2, bx = Bp.x + NW / 2;
    if (A.row === Bp.row) {
      const left = A.x < Bp.x;
      const sx = left ? A.x + NW : A.x, tx = left ? Bp.x : Bp.x + NW, yy = A.y + NH / 2;
      if (Math.abs(A.x - Bp.x) <= NW + GX) return `M${sx},${yy} L${tx},${yy}`;
      return `M${ax},${A.y} C${ax},${A.y - 26} ${bx},${Bp.y - 26} ${bx},${Bp.y}`;
    }
    const down = Bp.y > A.y;
    const sy = down ? A.y + NH : A.y, ty = down ? Bp.y : Bp.y + NH, my = (sy + ty) / 2;
    return `M${ax},${sy} C${ax},${my} ${bx},${my} ${bx},${ty}`;
  };
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Architecture diagram of ${state.sel.length} selected Google Cloud services" style="width:100%;max-width:${W}px;min-width:${Math.min(W, 760)}px;height:auto;font-family:var(--sans)">
    <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>`;
  if (vpcRows.length) {
    // Draw one dashed VPC boundary around each contiguous run of VPC rows.
    const runs = [];
    for (const r of vpcRows) { const last = runs[runs.length - 1]; if (last && rows.indexOf(r) === rows.indexOf(last[last.length - 1]) + 1) last.push(r); else runs.push([r]); }
    const label = isSel('vpc') ? `VPC  google_compute_network.main${state.g.projMode === 'shared' ? '  (host project)' : ''}` : 'Existing VPC (passed in as var.network_id)';
    runs.forEach((run, ri) => {
      const top = run[0].y - 22, bot = run[run.length - 1].y + NH + 22, right = W - 14;
      svg += `<rect x="${LBL - 6}" y="${top}" width="${right - LBL + 6}" height="${bot - top}" rx="12" fill="color-mix(in srgb, var(--net) 5%, transparent)" stroke="var(--net)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
      // Managed-service rows can split the VPC into several boxes; label only the last one.
      if (ri === runs.length - 1) svg += `<text x="${right - 12}" y="${bot - 7}" text-anchor="end" font-size="12" font-weight="600" fill="var(--net)">${label}</text>`;
    });
  }
  let lastLabel = null;
  rows.forEach(row => { if (row.first && row.r.label !== lastLabel) { svg += `<text x="${PAD - 4}" y="${row.y + NH / 2 + 4}" font-size="12" fill="var(--muted)">${esc(row.r.label)}</text>`; lastLabel = row.r.label; } });
  for (const ed of E) {
    const dash = ed.kind === 'attach' ? ' stroke-dasharray="5 4"' : ed.kind === 'dep' ? ' stroke-dasharray="2 3"' : '';
    svg += `<path d="${edgePath(ed)}" fill="none" stroke="var(--muted)" stroke-opacity=".75" stroke-width="1.4"${dash} marker-end="url(#ah)"><title>${esc((ed.a.startsWith('@') ? ed.a.slice(1) : SVC[ed.a].name) + ' → ' + (ed.b.startsWith('@') ? ed.b.slice(1) : SVC[ed.b].name) + (ed.label ? ': ' + ed.label : ''))}</title></path>`;
  }
  for (const [id, p] of Object.entries(pos)) {
    if (id.startsWith('@')) {
      svg += `<g><rect x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="25" fill="var(--panel-2)" stroke="var(--line)" stroke-width="1.5"/><text x="${p.x + NW / 2}" y="${p.y + NH / 2 + 5}" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--ink)">${id === '@internet' ? 'Internet' : 'On-premises'}</text></g>`;
      continue;
    }
    const s = SVC[id];
    const kids = (ARCH_FOLD[id] || []).filter(k => fold.has(k));
        const sub = kids.length ? '+ ' + kids.map(k => SVC[k].name.replace(/^Cloud /, '').toLowerCase()).join(', ') : s.res[0];
    const nm = s.name.replace(/ \(.*\)$/, '');
    svg += `<g class="node" tabindex="0" role="button" data-node="${id}" aria-label="Configure ${esc(s.name)}">
      <title>${esc(`${s.name}: ${s.res.join(', ')}`)}</title>
      <rect class="body" x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="8" fill="var(--panel)" stroke="${col(id)}" stroke-width="1.5"/>
      <rect x="${p.x}" y="${p.y}" width="5" height="${NH}" rx="2" fill="${col(id)}"/>
      <text x="${p.x + 14}" y="${p.y + 21}" font-size="12.5" font-weight="600" fill="var(--ink)">${esc(nm.length > 19 ? nm.slice(0, 18) + '…' : nm)}</text>
      <text x="${p.x + 14}" y="${p.y + 38}" font-size="10.5" font-family="var(--mono)" fill="var(--muted)">${esc(sub.length > 22 ? sub.slice(0, 21) + '…' : sub)}</text></g>`;
  }
  svg += '</svg>';
  cv.innerHTML = svg;
  $$('[data-node]', cv).forEach(n => {
    n.onclick = () => openConfig(n.dataset.node);
    n.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openConfig(n.dataset.node); } };
  });
}

/* ---------------- modules view ---------------- */
// Starter module block: required inputs are wired to obvious values; everything else is left for you to fill.
function moduleSnippet(mod, ids) {
  const s = SVC[ids[0]];
  const net = () => isSel('vpc') ? 'google_compute_network.main.name' : 'var.network_name';
  const obvious = { name: () => `"${(ABBR[ids[0]] || 'res').toLowerCase()}-\${local.name_prefix}"`, project_id: () => 'local.project_id', project: () => 'local.project_id', region: () => 'var.region', network: net, network_name: () => `"vpc-\${local.name_prefix}"` };
  const lines = mod.req.map(i => obvious[i] ? `  ${i} = ${obvious[i]()}` : `  ${i} = null # required: see the module's Inputs tab`);
  return `# ${s.name} with ${moduleRepo(mod)}. Review every input before use.\nmodule "${ids[0]}" {\n  source  = "${moduleSource(mod)}"\n  version = "${mod.v}" # snapshot from ${MODULES_CHECKED}; pin the current release\n\n${lines.join('\n') || '  # no required inputs'}\n}`;
}
function renderModules(m) {
  const ids = state.sel.length ? SERVICES.filter(s => isSel(s.id)).map(s => s.id) : SERVICES.map(s => s.id);
  const groups = new Map(), none = [];
  for (const id of ids) { const mod = moduleFor(id); if (mod) { if (!groups.has(mod.key)) groups.set(mod.key, { mod, ids: [] }); groups.get(mod.key).ids.push(id); } else none.push(id); }
  const files = state.gen ? currentFiles() : live().files;
  const modMode = state.modMode === 'modules';
  const allSnips = [...groups.values()].map(({ mod, ids: gi }) => moduleSnippet(mod, gi)).join('\n\n');
  m.innerHTML = `<div class="stack">
    <div class="panel intro"><h2>Google provider resources, your configuration, and reusable modules</h2>
      <p>A <b>Google provider resource</b> (for example <code>google_compute_network</code>) is one Google Cloud API object defined by hashicorp/google. A <b>Terraform Registry module</b> is a packaged folder of resources with its own inputs and outputs, called with a <code>module</code> block. This studio generates plain resources so you can see every argument. The modules below are Google's <b>Cloud Foundation Toolkit</b> modules (terraform-google-modules and GoogleCloudPlatform); their inputs are often lists or maps that bundle several resources.</p>
      <div class="toolbar-row" style="margin:12px 0 0;padding:0"><span class="hint" id="genModeL">Generation mode</span>
        <div class="seg" role="group" aria-labelledby="genModeL"><button data-mm="raw" aria-pressed="${!modMode}">Raw google resources</button><button data-mm="modules" aria-pressed="${modMode}">Terraform Registry modules</button></div></div>
      <p class="hint" style="margin-top:8px">${modMode ? 'Module mode shows starter module blocks for the services below. They are not added to your ZIP: nothing silently replaces the generated resources. Copy them into a new configuration if you choose modules.' : 'Raw mode: the ZIP contains google resources only. Switch to module mode to see equivalent module blocks.'} Versions and inputs are a Registry snapshot from ${MODULES_CHECKED}.</p>
      ${state.sel.length ? '' : '<p class="hint" style="margin-top:8px">No services selected, so every module is listed.</p>'}</div>
    ${modMode && groups.size ? `<div class="panel"><div class="intro" style="padding-bottom:8px;display:flex;align-items:flex-start;gap:12px"><div style="flex:1"><h2 style="font-size:15px">Starter module blocks</h2><p>${groups.size} module${groups.size > 1 ? 's' : ''} for your selection. Required inputs come from the Registry; obvious ones are wired, the rest are left as null for you to fill.</p></div><button class="btn sm" id="copyMods">${IC.copy} Copy</button></div>
      <div style="padding:0 16px 16px"><pre class="snippet code">${highlightHCL(allSnips).html}</pre></div></div>` : ''}
    ${[...groups.values()].map(({ mod, ids: gi }) => {
      const svcFiles = gi.flatMap(id => files.filter(f => f.svc === id)).map(f => f.name);
      return `<article class="panel"><div class="mod-title">${gi.slice(0, 4).map(id => glyph(id, 26)).join('')}<h3>${gi.map(id => esc(SVC[id].name)).join(', ')}</h3></div>
        <div class="chain">
          <div class="step"><h4><span class="source-tag reg">Google provider resource</span></h4>${[...new Set(gi.flatMap(id => SVC[id].res))].map(t => extLink(docUrl(t), `<span class="mono">${esc(t)}</span>`)).join('')}</div>
          <div class="arrow" aria-hidden="true">${IC.arrow}</div>
          <div class="step"><h4><span class="source-tag gen">Terraform configuration</span></h4>${svcFiles.length ? svcFiles.map(n => `<span class="mono">${esc(n)}</span>`).join('') : '<span class="hint">Select these services to generate files</span>'}<span class="hint">Resources written directly in your root module.</span></div>
          <div class="arrow" aria-hidden="true">${IC.arrow}</div>
          <div class="step module"><h4><span class="source-tag mod">Terraform Registry module</span></h4>
            <span><b>Module</b> <span class="mono">${esc(mod.key)}</span></span>
            <span><b>Source</b> <span class="mono">${esc(moduleSource(mod))}</span></span>
            <span><b>Version</b> <span class="mono">${esc(mod.v)}</span> <span class="hint">(snapshot; pin the current release)</span></span>
            <span><b>Required inputs</b></span><div class="chips">${mod.req.length ? mod.req.map(i => `<span class="chip">${esc(i)}</span>`).join('') : '<span class="hint">none</span>'}</div>
            <span><b>Key outputs</b></span><div class="chips">${mod.outputs.map(i => `<span class="chip">${esc(i)}</span>`).join('')}</div>
            ${mod.note ? `<span class="hint">${esc(mod.note)}</span>` : ''}
            ${extLink(moduleUrl(mod), 'Open module documentation ' + extSm())}
          </div>
        </div>
        <details style="padding:0 14px 14px" ${modMode ? 'open' : ''}><summary class="hint" style="cursor:pointer">Show a module block</summary><pre class="snippet code" style="margin-top:8px">${highlightHCL(moduleSnippet(mod, gi)).html}</pre></details>
      </article>`;
    }).join('')}
    ${none.length ? `<div class="panel intro"><h2 style="font-size:15px">No module suggested</h2><p>${none.map(id => esc(SVC[id].name)).join(', ')}: no Cloud Foundation Toolkit module was found for ${none.length > 1 ? 'these' : 'this'} on the Registry when this studio was built, or the resource is simple enough that a module adds little. Use the provider resource directly, or wrap it in your own small module.</p></div>` : ''}
  </div>`;
  $$('[data-mm]', m).forEach(b => b.onclick = () => { state.modMode = b.dataset.mm; renderMain(); });
  const cm = $('#copyMods', m); if (cm) cm.onclick = () => copyText(allSnips, 'module blocks');
}

/* ---------------- learn view ---------------- */
function renderLearn(m) {
  const lq = state.learnQ;
  const glossary = [
    ['Resource', 'Something Terraform creates and manages, such as google_compute_network.main.'],
    ['Argument', 'A setting you write inside a block, such as routing_mode = var.vpc_routing_mode.'],
    ['Attribute', 'A value available after creation, such as google_compute_network.main.self_link.'],
    ['Variable', 'An input declared in variables.tf and used as var.name.'],
    ['Reference', 'An expression that reads another block, such as google_compute_subnetwork.this["app"].id.'],
    ['Dependency', 'The order Terraform works out from references. Explicit depends_on is the exception.'],
    ['State', 'Terraform\'s record of which Google Cloud resource ID belongs to which address.'],
    ['Provider', 'The plugin (hashicorp/google) that turns blocks into Google Cloud API calls.'],
  ];
  const types = Object.keys(RES_INFO).sort();
  m.innerHTML = `<div class="stack">
    <div class="panel intro"><h2>Learn Terraform</h2><p>Core vocabulary first, then topics grouped by level. Every generated file also has Learn buttons that explain these ideas against your own code.</p>
      <dl class="concepts" style="margin-top:12px">${glossary.map(([t, d]) => `<div class="concept"><dt>${t}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></div>
    <div class="topic-cols">${DIFFS.map(level => `<section class="topic-col"><h2><span class="pill ${level}">${level}</span></h2>
      ${TOPICS.filter(t => t[0] === level).map(t => `<details class="topic" ${lq && t[1] === lq ? 'open' : ''} data-topic="${esc(t[1])}"><summary>${esc(t[1])}</summary><div class="tb"><p style="margin:0">${esc(t[2])}</p>${t[3] ? `<pre class="snippet code">${/^(terraform |gcloud |GOOGLE_)/.test(t[3]) ? esc(t[3]) : highlightHCL(t[3]).html}</pre>` : ''}</div></details>`).join('')}
    </section>`).join('')}</div>
    <section class="panel intro lz-learn" aria-labelledby="lzLearnH"><h2 id="lzLearnH">${glyph('folders', 24)} Learn Google Cloud landing zone governance</h2>
      <p>Organization, folders, projects, organization policies, IAM, tags, Shared VPC, security, logging and cost, each mapped to the Terraform resources that implement it.</p>
      <pre class="snippet code" style="margin-top:10px">Organization\n        │\n        ▼\nFolders\n        │\n        ▼\nProjects\n        │\n        ▼\nResources</pre>
      <div class="lz-learn-grid">${LZ_TOPICS.map(tp => `<details class="topic" ${lq && tp.t === lq ? 'open' : ''} data-topic="${esc(tp.t)}"><summary>${esc(tp.t)}</summary><div class="tb">
        <dl class="concepts lz-concepts">
          <div class="concept"><dt>Concept</dt><dd>${esc(tp.concept)}</dd></div>
          <div class="concept"><dt>Purpose</dt><dd>${esc(tp.purpose)}</dd></div>
          <div class="concept"><dt>Google Cloud architecture</dt><dd>${esc(tp.arch)}</dd></div>
          <div class="concept"><dt>Terraform mapping</dt><dd>${(Array.isArray(tp.tf) ? tp.tf : [tp.tf]).map(t => `<code>${esc(t)}</code>`).join(', ')}</dd></div>
        </dl>
        <div><p class="sec-title">Example</p><pre class="snippet code">${/[{=]/.test(tp.example) ? highlightHCL(tp.example).html : esc(tp.example)}</pre></div>
        <div><p class="sec-title">Common mistakes</p><ul style="margin:0;padding-left:18px">${tp.mistakes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="lz-doclinks">${extLink(GCP + tp.ms, 'Google Cloud docs ' + extSm(), 'btn sm')}${[].concat(tp.reg).map(t => extLink(docUrl(t), esc(t) + ' ' + extSm(), 'btn sm ghost')).join('')}</div>
      </div></details>`).join('')}</div></section>
    <div class="topic-cols guides">${SERVICE_GUIDES.map(gd => `<section class="topic-col"><h2>${glyph(gd.svc, 24)}${esc(gd.title)}</h2>
      ${gd.items.map(([t, d]) => `<details class="topic" ${lq && t === lq ? 'open' : ''} data-topic="${esc(t)}"><summary>${esc(t)}</summary><div class="tb"><p style="margin:0">${esc(d)}</p></div></details>`).join('')}
    </section>`).join('')}</div>
    <div class="panel intro"><h2 style="font-size:15px">Resource reference</h2><p>Every resource and data source this studio can generate, with a plain-language summary and its Registry page.</p>
      <div style="margin-top:12px;max-width:340px"><label class="sr" for="resQ">Filter resources</label><input class="inp mono" id="resQ" placeholder="Filter, e.g. google_compute_subnetwork" spellcheck="false"></div>
      <ul class="res-list" id="resRef" style="margin-top:10px">${types.map(t => `<li data-t="${esc(t)}"><span class="addr">${esc(t)}</span><span class="hint" style="flex:2;font-family:var(--sans);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(RES_INFO[t][0])}</span><button class="btn sm" data-lt="${esc(t)}">${IC.book} Learn</button></li>`).join('')}</ul></div>
  </div>`;
  if (lq) { const d = $(`[data-topic="${CSS.escape(lq)}"]`, m); if (d) setTimeout(() => d.scrollIntoView({ block: 'center' }), 50); state.learnQ = ''; }
  $('#resQ', m).oninput = e => { const q = e.target.value.toLowerCase(); $$('#resRef li', m).forEach(li => { li.hidden = !li.dataset.t.includes(q); }); };
  $$('[data-lt]', m).forEach(b => b.onclick = () => {
    const t = b.dataset.lt;
    let block = null, fname = null;
    if (state.gen) for (const f of currentFiles()) { const hit = blocksOf(f.content).find(x => x.type === t); if (hit) { block = hit; fname = f.name; break; } }
    openLearn(t, block, fname);
  });
}

/* ---------------- CLI & auth view ---------------- */
function renderCli(m) {
  const flow = ['Write .tf files', 'terraform fmt', 'terraform validate', 'terraform plan', 'terraform apply'];
  const deploy = `# 1. Authenticate (no secrets in code)\ngcloud auth application-default login\ngcloud config set project <project-id>\n\n# 2. Set your values\ncp terraform.tfvars.example terraform.tfvars\n\n# 3. Initialise, check, plan, apply\nterraform init\nterraform fmt -recursive\nterraform validate\nterraform plan -out=tfplan\nterraform apply tfplan\n\n# 4. Clean up when finished learning\nterraform destroy`;
  m.innerHTML = `<div class="stack">
    <div class="panel"><div class="intro" style="padding-bottom:4px"><h2>Recommended workflow</h2><p>Each step catches a different class of problem before anything changes in Google Cloud.</p></div>
      <div class="flow">${flow.map((s, i) => `<span class="st ${i === 0 ? 'first' : ''}">${esc(s)}</span>${i < flow.length - 1 ? `<span class="ar" aria-hidden="true">${IC.arrow}</span>` : ''}`).join('')}</div></div>
    <div class="panel"><div class="intro" style="padding-bottom:10px"><h2>Commands</h2><p>Run these in the folder you unzip. Plan output is safe to read; apply and destroy change real resources and cost money.</p></div>
      ${CLI.map(([c, d]) => `<div class="cmd"><code>${esc(c)}</code><p>${esc(d)}</p><button class="icon-btn" data-copy="${esc(c)}" aria-label="Copy ${esc(c)}">${IC.copy}</button></div>`).join('')}</div>
    <div class="panel"><div class="intro" style="padding-bottom:10px;display:flex;align-items:flex-start;gap:12px"><div style="flex:1"><h2>Deploy the generated project</h2><p>From an unzipped download, end to end.</p></div><button class="btn sm" id="copyDeploy">${IC.copy} Copy</button></div>
      <div style="padding:0 16px 16px"><pre class="snippet code">${esc(deploy)}</pre></div></div>
    <div class="panel"><div class="intro" style="padding-bottom:12px"><h2>How Terraform authenticates to Google Cloud</h2>
      <p>This studio never generates service account keys, passwords, access tokens or API keys, and providers.tf contains no credentials. The google provider reads Application Default Credentials from the environment. For production, prefer Workload Identity Federation (pipelines) or an attached service account (runners on Google Cloud): neither has a key that can leak.</p></div>
      <div class="auth-grid">${AUTH.map(([t, d, c, sec]) => `<div class="box"><h3>${esc(t)}</h3><p>${esc(d)}</p>${c ? `<pre class="snippet code">${esc(c)}</pre>` : ''}<p class="hint" style="margin-top:8px"><b>Security:</b> ${esc(sec)}</p></div>`).join('')}</div>
      <div style="padding:0 16px 16px;display:flex;gap:8px;flex-wrap:wrap">${AUTH_GUIDES.map(g => extLink(`https://registry.terraform.io/providers/hashicorp/google/latest/docs/guides/${g}`, 'Registry guide: ' + esc(g.replace(/_/g, ' ')) + ' ' + extSm(), 'btn sm ghost')).join('')}</div></div>
  </div>`;
  $$('[data-copy]', m).forEach(b => b.onclick = () => copyText(b.dataset.copy, b.dataset.copy));
  $('#copyDeploy', m).onclick = () => copyText(deploy, 'deployment commands');
}

/* ---------------- start-up ---------------- */
function start() {
  load();
  const yr = document.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();
  applyTheme();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!state.theme) { applyTheme(); if (state.tab === 'arch' || state.tab === 'landing') renderMain(); } }); } catch (e) { /* old browsers */ }
  initHeader();
  renderSummary();
  renderMain();
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#drawer').hidden) { closeDrawer(); return; }
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); $('#q').focus(); $('#q').select(); }
  });
  $('#drawer').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', $('#drawer')).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
}
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start(); }
