/* ==========================================================================
   engine.js — turns a selection + config into hashicorp/google Terraform
   files and runs client-side static checks. It never runs Terraform itself.
   ========================================================================== */

'use strict';

const DEFAULT_GLOBAL = {
  tf: '1.11', provider: '~> 8.0', region: 'asia-southeast1', project: 'tfstudio', env: 'dev', layout: 'flat', projMode: 'single',
};
// Latest hashicorp/google release seen on the Registry when this studio was built.
const PROVIDER_SNAPSHOT = { latestSeen: '8.12.0', checked: '2026-12-06' };
// Write-only arguments (shared_secret_wo) and ephemeral variables need Terraform 1.11 or newer.
const TF_VERSIONS = ['1.16', '1.15', '1.14', '1.13', '1.12', '1.11'];

function defaultConfig(svc) { if (svc.defaults) return svc.defaults(); const o = {}; for (const f of svc.fields) if (f.k) o[f.k] = f.d; return o; }
// Category layout prefixes the category (networking_vpc.tf) so files sort together.
function svcFileName(s, stem, layout) { return (layout === 'category' && !stem.startsWith(s.cat + '_') ? s.cat + '_' : '') + stem + '.tf'; }
function typesIn(body) {
  const t = [];
  for (const m of body.matchAll(/^(resource|data)\s+"([^"]+)"/gm)) { const k = (m[1] === 'data' ? 'data.' : '') + m[2]; if (!t.includes(k)) t.push(k); }
  return t;
}
// Service APIs every generated project needs, plus the ones each selected service declares.
function apisFor(sel) {
  const out = new Set(['cloudresourcemanager.googleapis.com', 'serviceusage.googleapis.com', 'iam.googleapis.com']);
  for (const s of SERVICES) if (sel.has(s.id)) for (const a of s.apis) out.add(a);
  return [...out].sort();
}

/* ---------- generation context: the helpers every generator uses ---------- */
function makeCtx(sel, cfg, g) {
  const vars = new Map(), outs = new Map(), data = new Map(), locals = new Map(), notes = [], flags = { suffix: false, number: false };
  let current = null;
  const x = {
    g, flags,
    has: id => sel.has(id),
    cfgOf: id => Object.assign(defaultConfig(SVC[id]), cfg[id] || {}),
    setCurrent(id) { current = id; },
    // v(name, type, description, default, validation, opts: { sensitive, ephemeral, nullable })
    v(name, type, desc, def, val, opts) {
      if (!vars.has(name)) vars.set(name, Object.assign({ type, desc, def, val, svc: current }, opts || {}));
      return 'var.' + name;
    },
    o(name, value, desc, sensitive) { outs.set(name, { value, desc, sensitive, svc: current }); },
    data(key, hcl) { if (!data.has(key)) data.set(key, hcl); },
    local(name, expr) { if (!locals.has(name)) locals.set(name, expr); return 'local.' + name; },
    note(s) { notes.push({ svc: current, text: s }); },
    shared: () => g.projMode === 'shared',

    /* projects: every resource sets project explicitly, so nothing depends on the provider default */
    p: 'project = local.project_id',
    // Network resources go to the host project in the Shared VPC architecture.
    np() { return x.shared() ? 'project = local.host_project_id' : 'project = local.project_id'; },
    netProject() { return x.shared() ? 'local.host_project_id' : 'local.project_id'; },
    // Project number, needed for Google-managed service agent addresses.
    number() { flags.number = true; x.data('project', R('data "google_project" "main"', ['project_id = local.project_id'])); return 'data.google_project.main.number'; },
    orgId() { return x.v('org_id', 'string', 'Numeric ID of the Google Cloud organization (gcloud organizations list)', undefined, { condition: 'can(regex("^[0-9]+$", var.org_id))', error: 'org_id is the numeric organization ID, for example 123456789012.' }); },
    billing() { return x.v('billing_account', 'string', 'Billing account ID, for example 0123AB-4567CD-89EF01 (gcloud billing accounts list)', undefined, { condition: 'can(regex("^[0-9A-F]{6}-[0-9A-F]{6}-[0-9A-F]{6}$", var.billing_account))', error: 'billing_account looks like 0123AB-4567CD-89EF01.' }); },
    protect() { x.v('deletion_protection', 'bool', 'Stops terraform destroy from deleting stateful resources (databases, clusters, folders). Set false only to tear down a learning environment.', true); return 'deletion_protection = var.deletion_protection'; },

    /* naming: "<project>-<environment>-<suffix>", or a globally unique name with a stable hash */
    n(suffix) { return `"\${local.name_prefix}-${suffix}"`; },
    uname(suffix, max = 63) { flags.suffix = true; return `substr("\${local.name_prefix}-${suffix}-\${local.unique_suffix}", 0, ${max})`; },

    /* location */
    zones() { x.data('zones', R('data "google_compute_zones" "available"', ['project = local.project_id', 'region = var.region', 'status = "UP"'])); return 'data.google_compute_zones.available.names'; },

    /* networking references */
    network() { return x.has('vpc') ? 'google_compute_network.main.id' : x.v('network_id', 'string', 'ID of an existing VPC network, projects/<project>/global/networks/<name> (the VPC service is not selected)'); },
    networkName() { return x.has('vpc') ? 'google_compute_network.main.name' : x.v('network_name', 'string', 'Name of an existing VPC network (the VPC service is not selected)'); },
    networkSelfLink() { return x.has('vpc') ? 'google_compute_network.main.self_link' : x.v('network_self_link', 'string', 'Self link of an existing VPC network (the VPC service is not selected)'); },
    subnet(key) {
      if (x.has('subnet')) return `google_compute_subnetwork.this["${key}"].id`;
      return x.v(`${key}_subnet_id`, 'string', `ID of an existing "${key}" subnet, projects/<project>/regions/<region>/subnetworks/<name> (the Subnet service is not selected)`);
    },
    subnetName(key) {
      if (x.has('subnet')) return `google_compute_subnetwork.this["${key}"].name`;
      return x.v(`${key}_subnet_name`, 'string', `Name of an existing "${key}" subnet (the Subnet service is not selected)`);
    },
    // Private services access (VPC peering to Google-managed services), needed for private Cloud SQL, AlloyDB and Memorystore.
    psa() { return x.has('private_service_access') ? 'google_service_networking_connection.psa' : null; },

    /* shared platform references */
    sa() { return x.has('service_account') ? 'google_service_account.workload.email' : null; },
    saOrVar(what) { return x.sa() || x.v('workload_service_account_email', 'string', `Email of an existing service account ${what} runs as (the Service Account service is not selected)`); },
    kms() { return x.has('kms') ? 'google_kms_crypto_key.main.id' : null; },
    channels() { return x.has('notification_channel') ? '[for c in google_monitoring_notification_channel.email : c.id]' : '[]'; },
    instances() {
      if (!x.has('instance')) return null;
      return { res: 'google_compute_instance.vm', ids: '{ for k, vm in google_compute_instance.vm : k => vm.id }' };
    },
  };
  return { x, vars, outs, data, locals, notes, flags };
}

/* ---------- formatting: tidy blank lines + align "=" like terraform fmt ---------- */
function tidy(text) {
  const lines = text.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() === '') {
      const prev = out.length ? out[out.length - 1].trim() : '';
      const next = (lines.slice(i + 1).find(s => s.trim() !== '') || '').trim();
      if (!out.length || prev === '' || /[{[(]$/.test(prev) || /^[}\])]/.test(next)) continue;
    }
    out.push(l.replace(/\s+$/, ''));
  }
  return alignEquals(out).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
function alignEquals(lines) {
  const res = lines.slice();
  let group = [];
  const flush = () => {
    if (group.length > 1) {
      const w = Math.max(...group.map(g => g.key.length));
      for (const g of group) res[g.i] = g.ind + g.key.padEnd(w) + ' = ' + g.val;
    }
    group = [];
  };
  let heredoc = null;
  for (let i = 0; i < lines.length; i++) {
    // Like terraform fmt, a heredoc body belongs to its attribute and does not break the alignment group.
    if (heredoc) { if (lines[i].trim() === heredoc) heredoc = null; continue; }
    const m = lines[i].match(/^(\s*)([A-Za-z_][\w-]*|"[^"]+")\s*=\s(?!=)(.*)$/);
    const opensMulti = m && /[{[(]\s*$/.test(m[3]) && !/^\s*[{[(].*[}\])]\s*$/.test(m[3]);
    const hd = m && m[3].match(/^<<-?([A-Za-z_]\w*)\s*$/);
    if (hd) heredoc = hd[1];
    if (m && !opensMulti) {
      if (group.length && group[0].ind !== m[1]) flush();
      group.push({ i, ind: m[1], key: m[2], val: m[3] });
    } else flush(); // like terraform fmt, an attribute whose value spans lines is not padded and ends the group
  }
  flush();
  return res;
}

/* ---------- main generator ---------- */
function generateProject(selIds, cfgAll, g) {
  const sel = new Set(selIds);
  const { x, vars, outs, data, locals, notes, flags } = makeCtx(sel, cfgAll, g);
  const ordered = SERVICES.filter(s => sel.has(s.id));
  const svcFiles = [];
  const shared = g.projMode === 'shared';

  x.setCurrent('_global');
  x.v('project_id', 'string', sel.has('project') ? 'ID of the project this configuration creates for workloads (globally unique, 6-30 characters)' : 'ID of the existing Google Cloud project to deploy into', `${g.project}-${g.env}`, { condition: 'can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", var.project_id))', error: 'project_id must be 6-30 lowercase letters, digits or hyphens, starting with a letter.' });
  if (shared) x.v('host_project_id', 'string', sel.has('project') ? 'ID of the Shared VPC host (network) project this configuration creates' : 'ID of the existing Shared VPC host project that owns the network', `${g.project}-net-${g.env}`, { condition: 'can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", var.host_project_id))', error: 'host_project_id must be 6-30 lowercase letters, digits or hyphens, starting with a letter.' });
  x.v('region', 'string', 'Default region for regional resources, for example asia-southeast1', g.region, { condition: 'can(regex("^[a-z]+-[a-z]+[0-9]+$", var.region))', error: 'region must look like asia-southeast1.' });
  x.v('project_name', 'string', 'Short name used in resource names (lowercase, hyphens)', g.project, { condition: 'can(regex("^[a-z][a-z0-9-]{1,14}$", var.project_name))', error: 'project_name must be 2-15 lowercase letters, numbers or hyphens, starting with a letter.' });
  x.v('environment', 'string', 'Deployment environment', g.env, { condition: 'contains(["dev", "test", "prod"], var.environment)', error: 'environment must be dev, test or prod.' });
  x.v('additional_labels', 'map(string)', 'Extra labels merged into the provider default_labels (lowercase keys and values)', {});

  for (const s of ordered) {
    x.setCurrent(s.id);
    const c = Object.assign(defaultConfig(s), cfgAll[s.id] || {});
    const out = s.gen(c, x);
    if (Array.isArray(out)) for (const p of out) svcFiles.push({ svc: s, body: p.body, stem: p.stem, part: p });
    else svcFiles.push({ svc: s, body: out, stem: s.file });
  }

  const files = [];
  const header = (title, lines) => `# ${title}\n` + lines.map(l => '# ' + l).join('\n') + '\n\n';

  // providers.tf
  const providers = header('providers.tf', [
    'Terraform and provider requirements.',
    'Authentication is NOT configured here. The google provider uses Application Default Credentials:',
    'gcloud auth application-default login, an attached service account, or Workload Identity Federation in CI.',
  ]) + R('terraform', [
    `required_version = ">= ${g.tf}.0"`, '',
    B('required_providers', ['google = {\n  source  = "hashicorp/google"\n  version = ' + hq(g.provider) + '\n}']), '',
    '# Remote state in a Cloud Storage bucket. GCS locks state natively. Uncomment after creating the bucket.',
    '# backend "gcs" {\n#   bucket = "my-terraform-state-bucket"\n#   prefix = "terraform-studio"\n# }',
  ]) + '\n\n' + R('provider "google"', [
    '# Resources set project explicitly; this default applies to anything that does not.',
    'project = var.project_id', 'region = var.region', '',
    '# Labels applied to every resource that supports them (google 5.0+).',
    'default_labels = local.common_labels',
  ]);
  files.push({ name: 'providers.tf', cat: 'root', content: tidy(providers) });

  // locals.tf
  const loc = [
    'name_prefix = "${var.project_name}-${var.environment}"', '',
    'common_labels = merge(\n  {\n    project    = var.project_name\n    environment = var.environment\n    managed-by = "terraform"\n  },\n  var.additional_labels,\n)', '',
  ];
  const base = sel.has('project') ? 'google_project.main.project_id' : 'var.project_id';
  const hostBase = sel.has('project') ? 'google_project.host.project_id' : 'var.host_project_id';
  if (sel.has('project_services')) {
    loc.push('# Read through the API enablements, so every resource that uses local.project_id waits for its APIs.');
    loc.push('project_id = one(distinct([for s in google_project_service.enabled : s.project]))');
    if (shared) loc.push('host_project_id = one(distinct([for s in google_project_service.host : s.project]))');
    loc.push('base_project_id = ' + base);
    if (shared) loc.push('base_host_project_id = ' + hostBase);
  } else {
    loc.push('project_id = ' + base);
    if (shared) loc.push('host_project_id = ' + hostBase);
  }
  if (flags.suffix) loc.push('', '# Globally unique names (buckets) get a stable suffix per project.', 'unique_suffix = substr(sha1("${var.project_id}-${local.name_prefix}"), 0, 6)');
  for (const [k, v] of locals) loc.push('', k + ' = ' + v);
  files.push({ name: 'locals.tf', cat: 'root', content: tidy(header('locals.tf', ['Values computed once and reused everywhere. Labels are applied through the provider default_labels.']) + R('locals', loc)) });

  // variables.tf
  let varsTxt = header('variables.tf', ['Every tunable value lives here. Override them in terraform.tfvars or TF_VAR_* environment variables.']);
  let lastSvc = null;
  for (const [name, v] of vars) {
    if (v.svc !== lastSvc) { varsTxt += (lastSvc ? '\n' : '') + '# ' + (v.svc === '_global' ? 'Global' : SVC[v.svc].name) + '\n\n'; lastSvc = v.svc; }
    const items = ['description = ' + hq(v.desc), 'type = ' + v.type];
    if (v.def !== undefined) items.push('default = ' + hv(v.def));
    if (v.sensitive) items.push('sensitive = true');
    if (v.ephemeral) items.push('ephemeral = true');
    if (v.nullable === false) items.push('nullable = false');
    if (v.val) items.push('', B('validation', ['condition = ' + v.val.condition, 'error_message = ' + hq(v.val.error)]));
    varsTxt += R(`variable "${name}"`, items) + '\n\n';
  }
  files.push({ name: 'variables.tf', cat: 'root', content: tidy(varsTxt) });

  // data.tf
  if (data.size) files.push({ name: 'data.tf', cat: 'root', content: tidy(header('data.tf', ['Shared data sources: read-only lookups used by several services.']) + [...data.values()].join('\n\n')) });

  // service files
  for (const f of svcFiles) {
    const s = f.svc;
    const name = svcFileName(s, f.stem, g.layout);
    const types = typesIn(f.body);
    const links = (types.length ? types : s.res).map(t => '  ' + t + ': ' + docUrl(t));
    const title = f.part ? `${s.name}: ${f.part.title}` : s.name;
    const desc = f.part ? f.part.desc : s.desc;
    files.push({ name, cat: s.cat, svc: s.id, part: f.part && f.part.title, partDesc: f.part && f.part.desc, content: tidy(header(title, [desc, 'Registry docs:', ...links, 'Google Cloud docs: ' + s.gcpdoc]) + f.body) });
  }

  // outputs.tf
  let outTxt = header('outputs.tf', ['Values printed after apply and readable by other configurations.']);
  lastSvc = null;
  for (const [name, o] of outs) {
    if (o.svc !== lastSvc) { outTxt += (lastSvc ? '\n' : '') + '# ' + SVC[o.svc].name + '\n\n'; lastSvc = o.svc; }
    outTxt += R(`output "${name}"`, ['description = ' + hq(o.desc), 'value = ' + o.value, o.sensitive ? 'sensitive = true' : null]) + '\n\n';
  }
  if (!outs.size) outTxt += '# Select services to generate outputs.\n';
  files.push({ name: 'outputs.tf', cat: 'root', content: tidy(outTxt) });

  // terraform.tfvars.example
  let tfv = '# Copy to terraform.tfvars and adjust. Never put service account keys, passwords or shared secrets here:\n# pass sensitive inputs as TF_VAR_<name> environment variables from Secret Manager or your CI secret store.\n\n';
  for (const [name, v] of vars) {
    if (v.sensitive) tfv += `# ${name}: sensitive, set TF_VAR_${name} from your secret store\n`;
    else if (v.def === undefined) tfv += `${name} = "REPLACE_ME" # required\n`;
    else tfv += `# ${name} = ${hv(v.def).split('\n').join('\n# ')}\n`;
  }
  files.push({ name: 'terraform.tfvars.example', cat: 'root', content: tfv });

  return { files, extras: [], notes, vars, outs, flags };
}

/* ---------- static validation ---------- */
function stripComments(t) {
  let out = '', i = 0, inStr = false;
  while (i < t.length) {
    const ch = t[i];
    if (inStr) { out += ch; if (ch === '\\') { out += t[i + 1] || ''; i += 2; continue; } if (ch === '"') inStr = false; i++; continue; }
    if (ch === '"') { inStr = true; out += ch; i++; continue; }
    if (ch === '#' || (ch === '/' && t[i + 1] === '/')) { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (ch === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; continue; }
    out += ch; i++;
  }
  return out;
}
function balance(t) {
  const pairs = { '{': '}', '[': ']', '(': ')' }, stack = [];
  let line = 1, inStr = false, interp = 0, heredoc = null;
  const lines = t.split('\n');
  // Heredoc bodies are free text: skip them before counting brackets.
  const kept = [];
  for (const l of lines) {
    if (heredoc) { kept.push(''); if (l.trim() === heredoc) heredoc = null; continue; }
    const m = l.match(/<<-?([A-Za-z_]\w*)\s*$/);
    if (m) heredoc = m[1];
    kept.push(m ? l.slice(0, l.lastIndexOf('<<')) + '""' : l);
  }
  t = kept.join('\n');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '\n') { line++; if (inStr && !interp) return `Unterminated string on line ${line - 1}`; }
    if (inStr && !interp) {
      if (ch === '\\') { i++; continue; }
      if ((ch === '$' || ch === '%') && t[i + 1] === '{') { interp++; stack.push({ ch: '{', line, interp: true }); i++; continue; }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (pairs[ch]) stack.push({ ch, line });
    else if ('}])'.includes(ch)) {
      const top = stack.pop();
      if (!top || pairs[top.ch] !== ch) return `Unexpected "${ch}" on line ${line}`;
      if (top.interp) { interp--; inStr = true; }
    }
  }
  if (inStr) return 'Unterminated string at end of file';
  if (stack.length) return `Unclosed "${stack[stack.length - 1].ch}" opened on line ${stack[stack.length - 1].line}`;
  return null;
}

// Top-level resource and data blocks with their full text (strings and nested braces respected).
function hclBlocks(content) {
  const out = [];
  const re = /^(resource|data)\s+"([^"]+)"\s+"([^"]+)"\s*\{/gm;
  let m;
  while ((m = re.exec(content))) {
    let depth = 0, i = m.index + m[0].length - 1, inStr = false;
    for (; i < content.length; i++) {
      const c = content[i];
      if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) break; }
    }
    out.push({ kind: m[1], type: m[2], name: m[3], text: content.slice(m.index, i + 1) });
  }
  return out;
}

function validateProject(files, selIds, cfgAll, g) {
  const sel = new Set(selIds);
  const checks = {
    syntax: { label: 'Terraform syntax (brackets and strings)', items: [] },
    variables: { label: 'Variables', items: [] },
    refs: { label: 'Resource, data and local references', items: [] },
    outputs: { label: 'Outputs', items: [] },
    provider: { label: 'Provider configuration', items: [] },
    naming: { label: 'Naming consistency', items: [] },
    security: { label: 'Security', items: [] },
    design: { label: 'Dependencies and design', items: [] },
  };
  const add = (k, level, msg) => checks[k].items.push({ level, msg });
  const tf = files.filter(f => f.name.endsWith('.tf'));
  const declared = { vars: new Map(), res: new Map(), data: new Map(), outs: new Map(), locals: new Set() };
  const all = [];
  for (const f of tf) {
    const b = balance(f.content);
    if (b) add('syntax', 'error', `${f.name}: ${b}`);
    const code = stripComments(f.content);
    all.push({ f, code });
    for (const m of code.matchAll(/^\s*variable\s+"([^"]+)"/gm)) { if (declared.vars.has(m[1])) add('variables', 'error', `Variable "${m[1]}" is declared twice (${declared.vars.get(m[1])} and ${f.name}).`); declared.vars.set(m[1], f.name); }
    for (const m of code.matchAll(/^\s*resource\s+"([^"]+)"\s+"([^"]+)"/gm)) { const a = m[1] + '.' + m[2]; if (declared.res.has(a)) add('refs', 'error', `Duplicate resource address ${a} (${declared.res.get(a)} and ${f.name}).`); declared.res.set(a, f.name); }
    for (const m of code.matchAll(/^\s*data\s+"([^"]+)"\s+"([^"]+)"/gm)) { const a = m[1] + '.' + m[2]; if (declared.data.has(a)) add('refs', 'error', `Duplicate data source data.${a} (${declared.data.get(a)} and ${f.name}).`); declared.data.set(a, f.name); }
    for (const m of code.matchAll(/^\s*output\s+"([^"]+)"/gm)) { if (declared.outs.has(m[1])) add('outputs', 'error', `Output "${m[1]}" is declared twice.`); declared.outs.set(m[1], f.name); }
    for (const lb of code.matchAll(/^locals\s*\{([\s\S]*?)^\}/gm)) for (const m of lb[1].matchAll(/^ {2}([A-Za-z_][\w-]*)\s*=/gm)) { if (declared.locals.has(m[1])) add('refs', 'error', `local.${m[1]} is defined twice.`); declared.locals.add(m[1]); }
  }
  const usedVars = new Set();
  for (const { f, code } of all) {
    const scan = code.replace(/^\s*(variable|output|resource|data)\s+"[^"]+"(\s+"[^"]+")?/gm, '');
    for (const m of scan.matchAll(/\bvar\.([A-Za-z_][\w-]*)/g)) { usedVars.add(m[1]); if (!declared.vars.has(m[1])) add('variables', 'error', `${f.name}: var.${m[1]} is used but never declared.`); }
    for (const m of scan.matchAll(/\blocal\.([A-Za-z_][\w-]*)/g)) if (!declared.locals.has(m[1])) add('refs', 'error', `${f.name}: local.${m[1]} is not defined in a locals block.`);
    for (const m of scan.matchAll(/\bdata\.([a-z0-9_]+)\.([A-Za-z_][\w-]*)/g)) if (!declared.data.has(m[1] + '.' + m[2])) add('refs', 'error', `${f.name}: data.${m[1]}.${m[2]} is referenced but not declared.`);
    for (const m of scan.matchAll(/(?<![\w.:"/-])(google_[a-z0-9_]+)\.([A-Za-z_][\w-]*)/g)) {
      const a = m[1] + '.' + m[2];
      if (!declared.res.has(a)) add(f.name === 'outputs.tf' ? 'outputs' : 'refs', 'error', `${f.name}: ${a} is referenced but no such resource exists.`);
    }
    for (const m of scan.matchAll(/^resource\s+"[^"]+"\s+"([^"]+)"/gm)) if (!/^[a-z][a-z0-9_]*$/.test(m[1])) add('naming', 'warn', `${f.name}: the local name "${m[1]}" should be lowercase snake_case.`);
  }
  for (const [n, file] of declared.vars) if (!usedVars.has(n)) add('variables', 'warn', `var.${n} is declared in ${file} but never used.`);
  const joined = all.map(a => a.code).join('\n');
  if (!/required_providers\s*\{[\s\S]*?google\s*=\s*\{[\s\S]*?source\s*=\s*"hashicorp\/google"/.test(joined)) add('provider', 'error', 'required_providers does not declare hashicorp/google.');
  if (!/provider\s+"google"\s*\{/.test(joined)) add('provider', 'error', 'There is no provider "google" block.');
  if (!/required_version\s*=/.test(joined)) add('provider', 'warn', 'No required_version constraint for Terraform itself.');
  if (/_wo\s*=/.test(joined) && +String(g.tf).split('.')[1] < 11) add('provider', 'error', 'Write-only arguments (*_wo) need Terraform 1.11 or newer. Raise the Terraform version.');
  if (!declared.outs.size) add('outputs', 'warn', 'No outputs are defined.');

  // Naming: top-level resources should build their name from local.name_prefix or a variable, so environments never collide.
  const TOP = /^google_(compute_network|compute_instance|container_cluster|sql_database_instance|storage_bucket|redis_instance|alloydb_cluster|spanner_instance|bigtable_instance|filestore_instance|artifact_registry_repository|cloud_run_v2_service)$/;
  for (const { f, code } of all) for (const b of hclBlocks(code)) {
    if (b.kind !== 'resource' || !TOP.test(b.type)) continue;
    const m = b.text.match(/^ {2}(name|instance_id|cluster_id|repository_id)\s*=\s*"([^"$]*)"\s*$/m);
    if (m) add('naming', 'warn', `${f.name}: ${b.type}.${b.name} uses the literal name "${m[2]}". Build it from local.name_prefix so environments do not collide.`);
  }

  // Security
  const raw = files.map(f => f.content).join('\n');
  if (/provider\s+"google"\s*\{[^}]*\b(credentials|access_token)\s*=/.test(joined)) add('security', 'error', 'Credentials are set in the provider block. Use Application Default Credentials, service account impersonation or Workload Identity Federation instead.');
  if (/"type"\s*:\s*"service_account"/.test(raw) || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(raw)) add('security', 'error', 'A service account key or private key is embedded. Remove it, delete the key in IAM and use keyless authentication.');
  if (/resource\s+"google_service_account_key"/.test(joined)) add('security', 'error', 'google_service_account_key creates a long-lived key that lands in state. Use Workload Identity Federation or impersonation instead.');
  if (/\b(password|root_password|shared_secret|auth_string)\s*=\s*"[^"$]/.test(joined)) add('security', 'error', 'A literal password or shared secret is set. Pass it as a sensitive variable, or use IAM database authentication.');
  if (all.some(({ code }) => hclBlocks(code).some(b => /^google_storage_bucket_(iam_member|iam_binding|access_control|acl)$/.test(b.type) && /"all(Authenticated)?Users"/.test(b.text)))) add('security', 'error', 'A bucket is shared with allUsers or allAuthenticatedUsers. Keep public access prevention enforced and serve content through a load balancer instead.');
  if (/source_ranges\s*=\s*\[[^\]]*"0\.0\.0\.0\/0"[^\]]*\]/.test(joined) && /ports\s*=\s*\[[^\]]*"(22|3389)"/.test(joined)) add('security', 'warn', 'A firewall rule may open SSH or RDP to the internet. Use IAP TCP forwarding (35.235.240.0/20) instead.');
  if (/authorized_networks\s*\{[^}]*0\.0\.0\.0\/0/.test(joined)) add('security', 'error', 'A Cloud SQL instance allows 0.0.0.0/0. Use private IP or the Cloud SQL Auth Proxy.');
  const cfgOf = id => Object.assign(defaultConfig(SVC[id]), cfgAll[id] || {});
  if (sel.has('instance') && cfgOf('instance').external_ip) add('security', 'warn', 'VM instances have external IPs. Prefer Cloud NAT for egress and IAP for administration.');
  if (sel.has('cloud_run') && cfgOf('cloud_run').public) add('security', 'info', 'The Cloud Run service allows unauthenticated invocations (allUsers has roles/run.invoker). That is intended only for public endpoints.');
  if (sel.has('gke') && !cfgOf('gke').private_endpoint) add('security', 'info', 'The GKE control plane has a public endpoint limited by master authorized networks. Use a private endpoint for production.');
  if (!checks.security.items.some(i => i.level === 'error')) add('security', 'ok', 'No service account keys, credentials, passwords, shared secrets or private keys found in the generated code.');

  // Design and dependency checks
  for (const id of sel) for (const d of depsOf(id, cfgOf(id), i => sel.has(i))) if (!sel.has(d)) add('design', 'info', `${SVC[id].name} usually pairs with ${SVC[d].name}. It uses an input variable or skips that part instead.`);
  if (sel.has('subnet')) {
    const subs = subnetPlan(cfgOf('subnet'), i => sel.has(i));
    const ranges = subs.flatMap(s => [{ k: s.key, cidr: s.cidr, min: s.min, max: s.max }, ...(s.secondary || []).map(r => ({ k: `${s.key}/${r.name}`, cidr: r.cidr }))]);
    if (sel.has('hub_spoke')) ranges.push({ k: 'hub', cidr: cfgOf('hub_spoke').hub_cidr });
    for (const r of ranges) {
      const p = cidrParse(r.cidr);
      if (!p) { add('design', 'error', `Range ${r.k}: "${r.cidr}" is not a valid IPv4 CIDR.`); continue; }
      if (!p.aligned) add('design', 'error', `Range ${r.k}: ${r.cidr} is not aligned to its prefix length.`);
      if (r.max && p.prefix !== r.max) add('design', 'error', `${r.k} must be exactly /${r.max}; ${r.cidr} is not.`);
      if (r.min && p.prefix > r.min) add('design', 'error', `${r.k} must be /${r.min} or larger; ${r.cidr} is too small.`);
    }
    for (let i = 0; i < ranges.length; i++) for (let j = i + 1; j < ranges.length; j++) if (cidrOverlap(ranges[i].cidr, ranges[j].cidr)) add('design', 'error', `Ranges ${ranges[i].k} (${ranges[i].cidr}) and ${ranges[j].k} (${ranges[j].cidr}) overlap. Every primary and secondary range in a VPC must be distinct.`);
    if (sel.has('private_service_access')) { const psa = cfgOf('private_service_access'); const block = `${psa.address}/${psa.prefix}`; for (const r of ranges) if (cidrOverlap(r.cidr, block)) add('design', 'error', `The private services access range ${block} overlaps ${r.k} (${r.cidr}).`); }
  }
  const needsPsa = ['cloudsql_postgres', 'cloudsql_mysql', 'alloydb', 'memorystore'].filter(id => sel.has(id) && !(cfgOf(id).public_ip));
  if (needsPsa.length && !sel.has('private_service_access')) add('design', 'warn', `${needsPsa.map(id => SVC[id].name).join(', ')} use private IP, which needs private services access (a reserved range peered with Google services). Select Private Services Access or create the peering beforehand.`);
  if (sel.has('lb_https') && !csv(cfgOf('lb_https').domains).length) add('design', 'info', 'The external load balancer has no domain, so it serves HTTP only. Add domains to get a Google-managed certificate and HTTPS.');
  if (sel.has('lb_https') && !['mig', 'cloud_run'].some(i => sel.has(i))) add('design', 'warn', 'The external load balancer has no backend: select a Managed Instance Group or Cloud Run.');
  if (sel.has('lb_internal') && !sel.has('mig')) add('design', 'warn', 'The internal load balancer needs a Managed Instance Group as its backend.');
  if (sel.has('cloud_armor') && !sel.has('lb_https')) add('design', 'warn', 'Cloud Armor policies attach to the backend services of an external Application Load Balancer. Select the HTTPS load balancer.');
  if (sel.has('gke')) { const c = cfgOf('gke'); if (c.mode === 'Standard' && +c.min > +c.max) add('design', 'error', 'GKE node pool minimum is greater than the maximum.'); if (!sel.has('cloud_nat') && !c.public_nodes) add('design', 'warn', 'GKE nodes are private, so they need Cloud NAT to pull images from outside Google (Docker Hub, GitHub).'); }
  if (sel.has('mig')) { const c = cfgOf('mig'); if (+c.min > +c.max) add('design', 'error', 'Managed instance group minimum is greater than the maximum.'); }
  if (sel.has('instance') && !sel.has('cloud_nat') && !cfgOf('instance').external_ip) add('design', 'info', 'VMs have no external IP and no Cloud NAT is selected, so they cannot reach the internet for OS updates. Private Google Access still reaches Google APIs.');
  // Read edition and tier from the code, so hand edits in the file editor are checked too.
  for (const b of all.flatMap(({ code }) => hclBlocks(code)).filter(b => b.type === 'google_sql_database_instance')) {
    const ed = (/edition\s*=\s*"(\w+)"/.exec(b.text) || [])[1], tv = (/tier\s*=\s*var\.(\w+)/.exec(b.text) || [])[1];
    const tier = tv ? (new RegExp('variable\\s+"' + tv + '"\\s*\\{[^}]*default\\s*=\\s*"([^"]+)"').exec(joined) || [])[1] : (/tier\s*=\s*"([^"]+)"/.exec(b.text) || [])[1];
    if (ed && tier && (ed === 'ENTERPRISE_PLUS') !== /^db-perf-optimized/.test(tier)) add('design', 'error', ed === 'ENTERPRISE_PLUS' ? `Cloud SQL Enterprise Plus needs a db-perf-optimized-N-* machine tier (${b.type}.${b.name} uses ${tier}).` : `${tier} is an Enterprise Plus tier; ${b.type}.${b.name} uses the ENTERPRISE edition.`);
  }
  if (sel.has('gcs_bucket')) { const c = cfgOf('gcs_bucket'); if (+c.coldline > 0 && +c.nearline > 0 && +c.coldline <= +c.nearline) add('design', 'error', 'Objects must move to Coldline after they move to Nearline: Coldline days must be greater than Nearline days.'); if (c.retention_lock) add('design', 'warn', 'A locked retention policy cannot be removed or shortened. Objects cannot be deleted until they reach the retention period.'); }
  if (sel.has('budget') && !sel.has('notification_channel')) add('design', 'info', 'The budget emails billing account administrators and users only. Select Notification Channels to alert your team too.');
  if (sel.has('org_policy') && csv(cfgOf('org_policy').constraints).includes('Deny VM external IPs') && ((sel.has('instance') && cfgOf('instance').external_ip) || (sel.has('gke') && cfgOf('gke').public_nodes))) add('design', 'error', 'The "Deny VM external IPs" policy blocks VMs or GKE nodes with external IPs. Turn off external IPs or drop the constraint.');
  if (sel.has('vm_backup') && sel.has('backup_vault') && +cfgOf('vm_backup').days < +cfgOf('backup_vault').days) add('design', 'error', 'The VM backup retention is shorter than the vault minimum enforced retention.');
  if (sel.has('tags') && !csv(cfgOf('tags').values).includes(g.env)) add('design', 'error', `The tag values do not include the environment "${g.env}", so the project tag binding fails.`);
  for (const b of all.flatMap(({ code }) => hclBlocks(code)).filter(b => /^google_(storage_bucket|bigquery_dataset)$/.test(b.type))) {
    if (/location\s*=\s*"(US|EU|ASIA)"/i.test(b.text) && /(default_kms_key_name|kms_key_name)\s*=\s*google_kms_crypto_key\./.test(b.text)) add('design', 'error', `${b.type}.${b.name} is multi-region but uses the regional Cloud KMS key. Use a regional location or a key ring in the matching multi-region.`);
  }
  if (sel.has('alert_policy') && !sel.has('notification_channel')) add('design', 'info', 'Alert policies open incidents in the console but notify nobody until a notification channel is selected.');
  if (sel.has('vm_backup') && !sel.has('instance')) add('design', 'info', 'The VM backup plan has no VM selected to protect. The plan is ready for google_backup_dr_backup_plan_association.');
  if (sel.has('gke_backup') && !sel.has('gke')) add('design', 'warn', 'Backup for GKE needs a GKE cluster. Select Google Kubernetes Engine or pass an existing cluster ID.');
  if (sel.has('shared_vpc') && g.projMode !== 'shared') add('design', 'info', 'Shared VPC is selected in the single-project architecture: this project becomes the host, and service projects come from var.shared_vpc_service_projects. Switch the project architecture to Shared VPC to create a workload service project too.');
  if (sel.has('ha_vpn') && sel.has('interconnect')) add('design', 'info', 'HA VPN and Cloud Interconnect both connect on-premises. Many designs use VPN as the backup path for Interconnect.');
  if (sel.has('interconnect')) add('design', 'info', 'The Partner Interconnect attachment returns a pairing key after apply. Give it to your connectivity partner to finish provisioning; billing starts then.');
  if (sel.has('spanner')) add('design', 'warn', 'Spanner bills for provisioned compute even when idle (100 processing units is the smallest instance). Delete it when you finish learning.');
  if (!checks.design.items.length) add('design', 'ok', 'Selected services have the pieces they depend on.');

  for (const k of Object.keys(checks)) {
    const c = checks[k];
    c.items = c.items.filter(i => i.msg);
    if (!c.items.length) c.items.push({ level: 'ok', msg: { syntax: 'All brackets, braces and strings are balanced.', variables: 'Every var.* reference is declared and every variable is used.', refs: 'Every resource, data and local reference resolves.', outputs: 'All outputs reference resources that exist.', provider: 'hashicorp/google is required and configured, with no credentials in code.', naming: 'Names follow the <project>-<environment>-<resource> convention.' }[k] || 'OK' });
    const lv = c.items.map(i => i.level);
    c.status = lv.includes('error') ? 'error' : lv.includes('warn') ? 'warn' : 'ok';
  }
  return checks;
}

/* ---------- syntax highlighting ---------- */
const HCL_BLOCKS = new Set(['resource', 'data', 'variable', 'output', 'locals', 'module', 'provider', 'terraform', 'dynamic', 'content', 'backend', 'required_providers', 'lifecycle', 'validation', 'import', 'moved', 'removed', 'ephemeral']);
const HCL_META = new Set(['for_each', 'count', 'depends_on', 'provider', 'lifecycle', 'for', 'in', 'if', 'each', 'self', 'path']);
function tokenizeHCL(src) {
  const toks = []; let i = 0;
  const push = (c, t) => toks.push([c, t]);
  const re = { comment: /#[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\//y, num: /\b\d+(?:\.\d+)?\b/y, word: /[A-Za-z_][\w-]*/y };
  while (i < src.length) {
    const ch = src[i];
    let m;
    re.comment.lastIndex = i;
    if ((ch === '#' || ch === '/') && (m = re.comment.exec(src))) { push('c', m[0]); i += m[0].length; continue; }
    if (ch === '"') {
      let j = i + 1, buf = '"';
      while (j < src.length && src[j] !== '"' && src[j] !== '\n') {
        if (src[j] === '\\') { buf += src[j] + (src[j + 1] || ''); j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '{') {
          push('s', buf); buf = '';
          let d = 0, k = j;
          for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) break; } }
          push('i', src.slice(j, k + 1)); j = k + 1; continue;
        }
        buf += src[j]; j++;
      }
      if (src[j] === '"') { buf += '"'; j++; }
      push('s', buf); i = j; continue;
    }
    re.num.lastIndex = i;
    if (/\d/.test(ch) && (m = re.num.exec(src))) { push('n', m[0]); i += m[0].length; continue; }
    re.word.lastIndex = i;
    if (/[A-Za-z_]/.test(ch) && (m = re.word.exec(src))) {
      const w = m[0]; const rest = src.slice(i + w.length, i + w.length + 40);
      const lineStart = src.lastIndexOf('\n', i - 1) + 1;
      const atStart = /^\s*$/.test(src.slice(lineStart, i));
      let cls = 'p';
      if (w === 'true' || w === 'false' || w === 'null') cls = 'b';
      else if (atStart && HCL_BLOCKS.has(w) && /^\s*("|\{)/.test(rest)) cls = 'k';
      else if (/^\s*=(?!=)/.test(rest)) cls = HCL_META.has(w) ? 'm' : 'a';
      else if (/^\(/.test(rest)) cls = 'f';
      else if (['var', 'local', 'data', 'each', 'count', 'path', 'module'].includes(w) && rest[0] === '.') cls = 'r';
      else if (/^google_/.test(w) && rest[0] === '.') cls = 'r';
      else if (atStart && /^\s*\{/.test(rest)) cls = 'k';
      push(cls, w); i += w.length; continue;
    }
    push('p', ch); i++;
  }
  return toks;
}
function escHtml(s) { return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function highlightHCL(src, query) {
  const toks = tokenizeHCL(src);
  const q = (query || '').toLowerCase();
  let html = '', pos = 0;
  const markRanges = [];
  if (q) { const low = src.toLowerCase(); let k = low.indexOf(q); while (k >= 0) { markRanges.push([k, k + q.length]); k = low.indexOf(q, k + q.length); } }
  let mi = 0;
  for (const [cls, text] of toks) {
    const start = pos, end = pos + text.length;
    let piece = '';
    if (!markRanges.length) piece = escHtml(text);
    else {
      let p = start;
      while (mi < markRanges.length && markRanges[mi][1] <= start) mi++;
      let j = mi;
      while (j < markRanges.length && markRanges[j][0] < end) {
        const [a, b] = markRanges[j];
        const s = Math.max(a, start), e = Math.min(b, end);
        if (s > p) piece += escHtml(src.slice(p, s));
        piece += '<mark data-i="' + j + '">' + escHtml(src.slice(s, e)) + '</mark>';
        p = e;
        if (b > end) break;
        j++;
      }
      if (p < end) piece += escHtml(src.slice(p, end));
    }
    html += cls === 'p' ? piece : `<span class="t-${cls}">${piece}</span>`;
    pos = end;
  }
  return { html, count: markRanges.length, ranges: markRanges };
}

if (typeof module !== 'undefined') module.exports = { generateProject, validateProject, highlightHCL, tidy, DEFAULT_GLOBAL, TF_VERSIONS, PROVIDER_SNAPSHOT, defaultConfig, svcFileName };
