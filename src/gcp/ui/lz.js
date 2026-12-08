/* ==========================================================================
   lz.js — Google Cloud landing zone designer: Enterprise or Standard
   template, project architecture (single project or Shared VPC), a live
   organization > folders > projects diagram and a governance checklist.
   Templates never add services without showing them first.
   ========================================================================== */

'use strict';

// Governance areas and the services that implement them.
const GOV_AREAS = [
  ['Folders', 'folders', 'Resource hierarchy under the organization; policies and IAM are inherited downwards.'],
  ['Projects and billing', 'project', 'Projects created in code, linked to billing, without the default network.'],
  ['Project APIs', 'project_services', 'Only the APIs the selected services need are enabled.'],
  ['Organization policies', 'org_policy', 'Resource locations, no service account keys, uniform bucket access, OS Login.'],
  ['IAM', 'iam', 'Roles granted to Google groups, never to individual users.'],
  ['Tags', 'tags', 'Resource Manager tags for environment, usable in IAM conditions and firewall policies.'],
  ['Essential contacts', 'essential_contacts', 'Security, billing and technical notifications go to a team address.'],
  ['Shared VPC', 'shared_vpc', 'A host project owns the network; workload projects attach as service projects.'],
  ['Networking', 'vpc', 'A custom-mode VPC with subnets, firewall rules and Cloud NAT for egress.'],
  ['Private access', 'private_service_access', 'Managed databases get private IPs inside your VPC.'],
  ['Centralized logging', 'log_sink', 'Logs routed to a central bucket, BigQuery dataset or Pub/Sub topic.'],
  ['Audit logs', 'audit_logs', 'Data Access audit logs for the services that hold sensitive data.'],
  ['Cost governance', 'budget', 'A monthly budget with actual and forecast threshold alerts.'],
];

function lzTreeSvg() {
  const fSel = isSel('folders');
  const fc = fSel ? cfgOf('folders') : { model: state.lzType, custom: '' };
  const model = FOLDER_MODELS[fc.model] || null;
  const folders = fc.model === 'Custom' ? csv(fc.custom || '') : (model || FOLDER_MODELS.Standard).folders;
  const shared = state.g.projMode === 'shared';
  const m = model || { workload: {}, network: folders[0] };
  let wf = m.workload[state.g.env]; if (!folders.includes(wf)) wf = folders[0];
  let nf = m.network; if (!folders.includes(nf)) nf = folders[0];
  const colW = 136, gap = 10, top = 16, rowH = 64;
  const W = Math.max(720, folders.length * (colW + gap) + 60);
  const cx = W / 2;
  const node = (x, y, w, label, sub, kind) => `<g><rect x="${x - w / 2}" y="${y}" width="${w}" height="40" rx="8" fill="var(--panel)" stroke="${kind === 'fld' ? 'var(--lz)' : kind === 'prj' ? 'var(--net)' : kind === 'svc' ? 'var(--cmp)' : 'var(--line)'}" stroke-width="1.5"/><text x="${x}" y="${y + 17}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">${esc(label)}</text>${sub ? `<text x="${x}" y="${y + 31}" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--muted)">${esc(sub)}</text>` : ''}</g>`;
  const line = (x1, y1, x2, y2) => `<path d="M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}" fill="none" stroke="var(--muted)" stroke-opacity=".7" stroke-width="1.3"/>`;
  let s = '', y = top;
  s += node(cx, y, 220, 'Cloud Identity / Workspace', 'users and groups', 'x'); s += line(cx, y + 40, cx, y + rowH);
  y += rowH; s += node(cx, y, 220, 'Organization', 'organizations/var.org_id', 'x');
  const y1 = y + rowH;
  const x0 = cx - (folders.length * (colW + gap) - gap) / 2 + colW / 2;
  const pos = {};
  folders.forEach((f, i) => { const x = x0 + i * (colW + gap); pos[f] = x; s += line(cx, y + 40, x, y1); s += node(x, y1, colW, f, 'google_folder', 'fld'); });
  // Projects this configuration creates or uses, placed in their folders.
  const prjs = [];
  const name = `${state.g.project}-${state.g.env}`;
  if (shared && pos[nf]) prjs.push([nf, 'Host project', `${name}-host`]);
  if (pos[wf]) prjs.push([wf, shared ? 'Service project' : 'Workload project', name]);
  const ys = y1 + rowH + 6;
  const used = {};
  prjs.forEach(([f, n, sub]) => {
    const k = used[f] || 0; used[f] = k + 1;
    const x = pos[f], yy = ys + k * 52;
    s += `<path d="M${x},${y1 + 40} V${yy}" fill="none" stroke="var(--net)" stroke-dasharray="4 3" stroke-width="1.3"/>`;
    s += node(x, yy, colW, n, sub, 'prj');
  });
  let H = ys + 52 * Math.max(1, ...Object.values(used)) + 10;
  if (shared && pos[nf] && pos[wf]) {
    const yh = ys, yw = ys + (nf === wf ? 52 : 0);
    if (nf !== wf) s += `<path d="M${pos[nf] + (pos[nf] < pos[wf] ? colW / 2 : -colW / 2)},${yh + 20} L${pos[wf] + (pos[nf] < pos[wf] ? -colW / 2 : colW / 2)},${yw + 20}" fill="none" stroke="var(--net)" stroke-width="1.3" stroke-dasharray="2 3"><title>Shared VPC attachment</title></path>`;
  }
  if (pos[wf]) {
    const n = state.sel.filter(id => !['folders', 'org_policy', 'iam', 'budget', 'project', 'project_services', 'tags', 'essential_contacts'].includes(id)).length;
    const yr = ys + 52 * (used[wf] || 1) + 22;
    s += `<text x="${pos[wf]}" y="${yr}" text-anchor="middle" font-size="12" fill="var(--muted)">${n} workload service${n === 1 ? '' : 's'} from your selection</text>`;
    H = Math.max(H, yr + 16);
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Organization, folder and project hierarchy for the ${esc(fc.model)} landing zone" style="width:100%;min-width:${Math.min(W, 680)}px;height:auto;font-family:var(--sans)">${s}</svg>`;
}

function renderLanding(m) {
  const t = LZ_TEMPLATES[state.lzType];
  const missing = t.ids.filter(id => !isSel(id));
  const fc = cfgOf('folders');
  const gov = GOV_AREAS.map(([label, id, d]) => ({ label, id, d, on: isSel(id) }));
  const shared = state.g.projMode === 'shared';
  m.innerHTML = `<div class="stack">
    <section class="panel intro lz-hero"><p class="lz-kicker">Google Cloud landing zone designer</p><h2>Generate a landing zone</h2>
      <p>Pick a template, review exactly which services it adds, then generate. Every part stays editable as a normal service afterwards.</p>
      <div class="lz-picks" style="margin-top:14px" role="radiogroup" aria-label="Landing zone type">${Object.entries(LZ_TEMPLATES).map(([k, tp]) => `
        <div class="panel lz-pick" style="${state.lzType === k ? 'box-shadow:0 0 0 2px var(--lz)' : ''}">
          <label class="chk" style="font-weight:600"><input type="radio" name="lzType" value="${k}" ${state.lzType === k ? 'checked' : ''}> ${esc(tp.title)}</label>
          <p class="hint" style="margin:0">${esc(tp.summary)}</p>
          <p class="hint" style="margin:0">${tp.ids.length} services · ${tp.projMode === 'shared' ? 'Shared VPC host and service project' : 'single project'}</p>
        </div>`).join('')}</div>
    </section>
    <div class="lz-split" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start">
      <section class="panel intro" aria-labelledby="lzCfgH"><h2 id="lzCfgH" style="font-size:16px">Configuration</h2>
        <div class="form-grid" style="margin-top:10px">
          <div class="field wide"><span id="lzProjL">Project architecture</span><div class="seg" role="group" aria-labelledby="lzProjL"><button data-proj="single" aria-pressed="${!shared}">Single project</button><button data-proj="shared" aria-pressed="${shared}">Shared VPC</button></div>
            <p class="hint">${shared ? 'Network resources (VPC, subnets, firewall, NAT, private access) are created in the host project, local.host_project_id; workloads go in the service project, local.project_id. You need roles/compute.xpnAdmin on the organization or folder.' : 'Everything deploys to one project, local.project_id.'}</p></div>
          <label class="field"><span>Folder model</span><select class="inp" id="lzModel">${['Enterprise', 'Standard', 'Custom'].map(k => `<option ${k === fc.model ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
          <label class="field"><span>Environment</span><select class="inp" id="lzEnv">${['dev', 'test', 'prod'].map(e => `<option ${e === state.g.env ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
          <label class="field wide"><span>Region</span><select class="inp" id="lzRegion">${REGIONS.map(([r, l]) => `<option value="${r}" ${r === state.g.region ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        </div>
        <p class="hint" style="margin-top:6px">${esc((FOLDER_MODELS[fc.model] || { about: 'Custom folder names, set in the Folders service.' }).about)}</p>
        <div style="margin-top:14px"><p class="sec-title">This template adds</p>
          <ul class="foundation">${t.ids.map(id => `<li><span class="mark ${isSel(id) ? 'ok' : 'warn'}" aria-hidden="true">${isSel(id) ? '✓' : '+'}</span>${esc(SVC[id].name)}<code class="hint" style="margin-left:auto">${esc(SVC[id].res[0])}</code></li>`).join('')}</ul>
          <p class="hint" style="margin-top:6px">${missing.length ? `${missing.length} service${missing.length > 1 ? 's are' : ' is'} not selected yet. Nothing is added until you choose an option below.` : 'Everything in this template is already selected.'}</p></div>
        <div class="actions" style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn primary" id="lzApplyGen">Add to selection and generate</button>
          <button class="btn" id="lzApply" ${missing.length ? '' : 'disabled'}>Add ${missing.length} to selection</button>
          <button class="btn ghost" id="lzReplace">Replace selection with template</button>
        </div>
      </section>
      <section class="panel intro" aria-labelledby="lzGovH"><h2 id="lzGovH" style="font-size:16px">Governance checklist</h2>
        <ul class="foundation" style="margin-top:10px">${gov.map(g => `<li style="align-items:flex-start"><span class="mark ${g.on ? 'ok' : 'off'}" aria-hidden="true">${g.on ? '✓' : ''}</span><span><b>${esc(g.label)}</b><br><span class="hint">${esc(g.d)}</span></span>${g.on ? `<button class="icon-btn" style="margin-left:auto" data-gcfg="${g.id}" aria-label="Configure ${esc(SVC[g.id].name)}" title="Configure">${IC.gear}</button>` : `<button class="btn sm ghost" style="margin-left:auto" data-gadd="${g.id}">Add ${esc(SVC[g.id].name)}</button>`}</li>`).join('')}</ul>
      </section>
    </div>
    <section class="panel arch-wrap"><div class="arch-head"><h2>Hierarchy: ${esc(isSel('folders') ? fc.model : state.lzType)} landing zone</h2>${isSel('folders') ? '<button class="btn sm" id="lzFldCfg">Configure folders</button>' : '<span class="hint">Preview: select Folders to generate it</span>'}</div>
      <div class="lz-svgwrap" style="margin:0 14px 14px">${lzTreeSvg()}</div>
      <div class="legend"><span><span class="dot" style="background:var(--lz)"></span>Folder</span><span><span class="dot" style="background:var(--net)"></span>Project</span><span>Organization policies and IAM set on a folder apply to every project below it.</span></div></section>
    <section class="panel intro"><h2 style="font-size:16px">Learn the governance model</h2><p>Each area of the checklist is explained in the Learn Terraform tab, with the Terraform resources that implement it.</p>
      <div class="chips" style="margin-top:10px">${LZ_TOPICS.map(tp => `<button class="btn sm ghost" data-lzt="${esc(tp.t)}">${esc(tp.t)}</button>`).join('')}</div></section>
  </div>`;
  $$('input[name="lzType"]', m).forEach(r => r.onchange = () => { state.lzType = r.value; persist(); renderMain(); });
  $$('[data-proj]', m).forEach(b => b.onclick = () => { state.g.projMode = b.dataset.proj; changed(); });
  $('#lzModel', m).onchange = e => { state.cfg.folders = Object.assign({}, state.cfg.folders || {}, { model: e.target.value }); changed(); };
  $('#lzRegion', m).onchange = e => { state.g.region = e.target.value; changed(); };
  $('#lzEnv', m).onchange = e => { state.g.env = e.target.value; changed(); };
  const apply = (replace, gen) => {
    const tp = LZ_TEMPLATES[state.lzType];
    if (replace) { if (state.sel.length && !confirm(`Replace your ${state.sel.length} selected services with the ${tp.title}?`)) return; state.sel = []; }
    for (const id of tp.ids) if (!isSel(id)) state.sel.push(id);
    for (const [k, v] of Object.entries(tp.cfg)) state.cfg[k] = Object.assign({}, v, state.cfg[k] || {}, k === 'folders' ? { model: tp.cfg.folders.model } : {});
    state.g.projMode = tp.projMode;
    toast(`${tp.title}: ${tp.ids.length} services in the selection`);
    changed();
    if (gen) generate();
  };
  $('#lzApplyGen', m).onclick = () => apply(false, true);
  $('#lzApply', m).onclick = () => apply(false, false);
  $('#lzReplace', m).onclick = () => apply(true, false);
  const fb = $('#lzFldCfg', m); if (fb) fb.onclick = () => openConfig('folders');
  $$('[data-gadd]', m).forEach(b => b.onclick = () => { addRecommended([b.dataset.gadd]); });
  $$('[data-gcfg]', m).forEach(b => b.onclick = () => openConfig(b.dataset.gcfg));
  $$('[data-lzt]', m).forEach(b => b.onclick = () => { state.learnQ = b.dataset.lzt; setTab('learn'); });
}
