// Generator tests for the Google Cloud studio. Run: node src/gcp/test.js   (add --print to dump a sample project)
// Generates every service alone, all services together (single project and Shared VPC) and every preset, runs
// the static checks, and asserts behaviour of the landing zone, networking, compute, database, backup and
// monitoring generators. Exits non-zero on any failure. terraform validate is run separately (see README).
const fs = require('fs'), path = require('path'), vm = require('vm');
// Generator sources in load order, shared with build.py.
const FILES = require('./manifest.json').generator;
const src = FILES.map(f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/^if \(typeof module[^\n]*\n?/m, '')).join('\n');
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(src + '\nthis.API={SERVICES,SVC,PRESETS,LZ_TEMPLATES,generateProject,validateProject,DEFAULT_GLOBAL,highlightHCL,depsOf,RES_INFO,RES_GUIDE,MODULES,LZ_TOPICS,docUrl,subnetPlan,cidrOverlap,apisFor,FOLDER_MODELS};', ctx);
const A = ctx.API;
const G = (o = {}) => Object.assign({}, A.DEFAULT_GLOBAL, o);
const gen = (ids, cfg = {}, g = {}) => A.generateProject(ids, cfg, G(g));
const all = p => p.files.map(f => f.content).join('\n');
const file = (p, n) => (p.files.find(f => f.name === n) || {}).content || '';
const ALL = A.SERVICES.map(s => s.id);

let pass = 0; const fails = [];
function t(name, fn) { try { fn(); pass++; } catch (e) { fails.push(name + ': ' + e.message); } }
function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
// Errors anywhere, or warnings outside the advisory categories, fail a run.
function problems(ids, cfg = {}, g = {}) {
  const p = gen(ids, cfg, g);
  const v = A.validateProject(p.files, ids, cfg, G(g));
  const out = [];
  for (const k in v) for (const i of v[k].items) if (i.level === 'error' || (i.level === 'warn' && !['design', 'security', 'naming'].includes(k))) out.push(k + ': ' + i.msg);
  return { p, v, out };
}
function run(ids, label, cfg, g) {
  const { out } = problems(ids, cfg, g);
  t(label, () => ok(!out.length, out.join(' | ')));
}
const check = (ids, cfg = {}, g = {}) => A.validateProject(gen(ids, cfg, g).files, ids, cfg, G(g));

for (const s of A.SERVICES) run([s.id], 'solo ' + s.id);
for (const s of A.SERVICES) run([s.id], 'solo shared ' + s.id, {}, { projMode: 'shared' });
run(ALL, 'ALL');
run(ALL, 'ALL Shared VPC', {}, { projMode: 'shared' });
run(ALL, 'ALL category layout', {}, { layout: 'category' });
for (const pr of A.PRESETS) run(pr.ids, 'preset ' + pr.name, pr.cfg || {}, pr.projMode ? { projMode: pr.projMode } : {});
for (const [k, tp] of Object.entries(A.LZ_TEMPLATES)) run(tp.ids, 'landing zone template ' + k, tp.cfg, { projMode: tp.projMode });
for (const region of ['us-central1', 'europe-west1', 'asia-south1']) run(ALL, 'ALL in ' + region, {}, { region });

/* ---------- metadata ---------- */
t('every service has metadata', () => { for (const s of A.SERVICES) ok(s.name && s.cat && s.diff && s.res.length && s.gcpdoc && s.desc && s.use, s.id); });
t('categories are the seven required', () => ok(['landingzone', 'compute', 'storage', 'networking', 'database', 'backup', 'monitoring'].every(c => A.SERVICES.some(s => s.cat === c))));
t('dependencies reference real services', () => { for (const s of A.SERVICES) for (const d of s.deps) ok(A.SVC[d], `${s.id} -> ${d}`); });
t('suggestions reference real services', () => { for (const s of A.SERVICES) for (const d of A.depsOf(s.id, {}, () => true)) ok(A.SVC[d], `${s.id} -> ${d}`); });
t('registry URLs derive from resource types', () => {
  ok(A.docUrl('google_compute_network') === 'https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_network');
  ok(A.docUrl('data.google_project') === 'https://registry.terraform.io/providers/hashicorp/google/latest/docs/data-sources/project');
});
t('every generated type has learning content', () => {
  const types = new Set();
  for (const mode of ['single', 'shared']) for (const m of all(gen(ALL, {}, { projMode: mode })).matchAll(/^(resource|data)\s+"([^"]+)"/gm)) types.add((m[1] === 'data' ? 'data.' : '') + m[2]);
  for (const s of A.SERVICES) for (const r of s.res) types.add(r);
  const missing = [...types].filter(x => !A.RES_INFO[x]);
  ok(!missing.length, 'no RES_INFO for ' + missing.join(', '));
});
t('every generated type is listed in its service', () => {
  for (const s of A.SERVICES) {
    const body = all(gen([s.id], {}, { projMode: 'shared' })).split('\n# ').filter(Boolean);
    void body;
    const p = gen(ALL, {}, { projMode: 'shared' });
    for (const f of p.files.filter(f => f.svc === s.id)) for (const m of f.content.matchAll(/^(resource|data)\s+"([^"]+)"/gm)) ok(s.res.includes((m[1] === 'data' ? 'data.' : '') + m[2]) || m[1] === 'data', `${s.id}: ${m[2]}`);
  }
});
t('module entries cover real services', () => { for (const [k, m] of Object.entries(A.MODULES)) { ok(/^(terraform-google-modules|GoogleCloudPlatform)\//.test(k), k); for (const id of m.covers) ok(A.SVC[id], `${k} -> ${id}`); } });
t('learn topics point at real resources', () => { for (const tp of A.LZ_TOPICS) for (const r of tp.tf) ok(A.RES_INFO[r], `${tp.t}: ${r}`); });

/* ---------- providers and security ---------- */
t('providers.tf pins hashicorp/google with no credentials', () => {
  const p = file(gen(['vpc']), 'providers.tf');
  ok(/source\s+= "hashicorp\/google"/.test(p)); ok(/version\s+= "~> 8.0"/.test(p)); ok(/default_labels = local.common_labels/.test(p));
  ok(!/credentials\s*=|access_token\s*=/.test(p)); ok(/required_version = ">= 1.11.0"/.test(p));
});
t('no secrets or keys are generated', () => {
  const txt = all(gen(ALL, {}, { projMode: 'shared' }));
  ok(!/password\s*=\s*"/.test(txt) && !/shared_secret\s*=/.test(txt) && !/BEGIN [A-Z ]*PRIVATE KEY/.test(txt) && !/google_service_account_key/.test(txt));
});
t('VPN secret is write-only and ephemeral', () => {
  const p = gen(['vpc', 'ha_vpn']); const v = p.vars.get('vpn_shared_secret');
  ok(v && v.sensitive && v.ephemeral && v.def === undefined); ok(/shared_secret_wo\s+= var.vpn_shared_secret/.test(file(p, 'ha_vpn.tf')));
});
t('Cloud SQL uses IAM auth, private IP and TLS', () => {
  const p = gen(['vpc', 'private_service_access', 'service_account', 'cloudsql_postgres', 'cloudsql_mysql']);
  const pg = file(p, 'cloudsql_postgres.tf'), my = file(p, 'cloudsql_mysql.tf');
  ok(/cloudsql.iam_authentication/.test(pg) && /cloudsql_iam_authentication/.test(my));
  ok(/type\s+= "CLOUD_IAM_SERVICE_ACCOUNT"/.test(pg)); ok(/ipv4_enabled\s+= false/.test(pg)); ok(/ssl_mode\s+= "ENCRYPTED_ONLY"/.test(pg));
  ok(/depends_on = \[google_service_networking_connection.psa\]/.test(pg));
});
t('static checks flag credentials, keys and public buckets', () => {
  const p = gen(['vpc']);
  p.files.push({ name: 'bad.tf', content: 'resource "google_service_account_key" "k" {\n  service_account_id = "x"\n}\n\nresource "google_storage_bucket_iam_member" "pub" {\n  bucket = "b"\n  role   = "roles/storage.objectViewer"\n  member = "allUsers"\n}\n' });
  const v = A.validateProject(p.files, ['vpc'], {}, G());
  ok(v.security.items.filter(i => i.level === 'error').length >= 2);
});
t('Cloud Run allUsers is not mistaken for a public bucket', () => { const v = check(['cloud_run', 'gcs_bucket', 'service_account']); ok(!v.security.items.some(i => i.level === 'error')); });
t('SSH from the internet is flagged', () => { const cfg = { firewall: { ssh_world: true } }; ok(check(['vpc', 'firewall'], cfg).security.items.some(i => i.level === 'warn')); });

/* ---------- projects, APIs and Shared VPC ---------- */
t('project APIs come from the selection', () => {
  const p = gen(['project_services', 'gke', 'cloudsql_postgres']); const l = file(p, 'locals.tf');
  ok(/container.googleapis.com/.test(l) && /sqladmin.googleapis.com/.test(l) && !/redis.googleapis.com/.test(l));
  ok(/project_id\s+= one\(distinct\(\[for s in google_project_service.enabled : s.project\]\)\)/.test(l));
  ok(/disable_on_destroy = false/.test(file(p, 'project_services.tf')));
});
t('without project services, project_id is the variable', () => ok(/project_id = var.project_id/.test(file(gen(['vpc']), 'locals.tf'))));
t('project goes in the right folder', () => {
  const p = gen(['project', 'folders'], { folders: { model: 'Enterprise' } }, { env: 'prod' });
  ok(/folder_id\s+= google_folder.top\["Production"\].folder_id/.test(file(p, 'project.tf')));
  ok(/auto_create_network = false/.test(file(p, 'project.tf')));
});
t('Shared VPC puts networking in the host project', () => {
  const p = gen(['project', 'project_services', 'vpc', 'subnet', 'firewall', 'shared_vpc', 'gke', 'service_account'], {}, { projMode: 'shared' });
  ok(/project\s+= local.host_project_id/.test(file(p, 'vpc.tf'))); ok(/project\s+= local.host_project_id/.test(file(p, 'subnets.tf')));
  ok(/project\s+= local.project_id/.test(file(p, 'gke.tf')));
  ok(/google_project" "host"/.test(file(p, 'project.tf'))); ok(/container-engine-robot/.test(file(p, 'locals.tf')));
  ok(/google_compute_shared_vpc_service_project" "workload"/.test(file(p, 'shared_vpc.tf')));
});
t('single-project mode has no host project', () => { const p = gen(['project', 'vpc']); ok(!/host_project_id/.test(all(p))); });
t('org policy constraints', () => {
  const p = gen(['org_policy']); const f = file(p, 'org_policy.tf');
  ok(/policies\/\$\{each.value\}/.test(f)); ok(/allowed_values = var.allowed_locations/.test(f)); ok(p.vars.get('allowed_locations').def[0] === 'in:asia-locations');
  ok(/enforce = "TRUE"/.test(f));
});
t('deny external IPs conflicts with external VM IPs', () => { const cfg = { org_policy: { constraints: 'Deny VM external IPs' }, instance: { external_ip: true } }; ok(check(['org_policy', 'instance'], cfg).design.items.some(i => i.level === 'error')); });
t('budget is scoped to the project number', () => { const p = gen(['budget', 'notification_channel']); ok(/projects\/\$\{data.google_project.main.number\}/.test(file(p, 'budget.tf'))); ok(/monitoring_notification_channels/.test(file(p, 'budget.tf'))); });
t('tag values must include the environment', () => { ok(check(['tags'], { tags: { values: 'test, prod' } }).design.items.some(i => i.level === 'error')); });

/* ---------- networking ---------- */
t('GKE and connector subnets appear only when needed', () => {
  const keys = ids => Object.keys(gen(['subnet', ...ids]).vars.get('subnets').def);
  ok(!keys([]).includes('gke')); ok(keys(['gke']).includes('gke')); ok(keys(['vpc_connector']).includes('connector'));
  ok(gen(['subnet', 'gke']).vars.get('subnets').def.gke.secondary.pods === '10.64.0.0/14');
});
t('subnet overlap is caught', () => { const cfg = { subnet: { data: '10.10.8.0/21' } }; ok(check(['vpc', 'subnet'], cfg).design.items.some(i => /overlap/.test(i.msg))); });
t('PSA range overlapping a subnet is caught', () => { const cfg = { private_service_access: { address: '10.10.0.0', prefix: 16 } }; ok(check(['vpc', 'subnet', 'private_service_access'], cfg).design.items.some(i => /private services access range/.test(i.msg))); });
t('connector subnet must be /28', () => { const cfg = { subnet: { connector: '10.10.48.0/27' } }; ok(check(['subnet', 'vpc_connector'], cfg).design.items.some(i => /\/28/.test(i.msg))); });
t('private databases need private services access', () => { ok(check(['vpc', 'cloudsql_postgres']).design.items.some(i => /private services access/.test(i.msg))); ok(!check(['vpc', 'cloudsql_postgres'], { cloudsql_postgres: { public_ip: true } }).design.items.some(i => /private services access/.test(i.msg))); });
t('load balancer schemes are explicit', () => {
  const p = gen(['mig', 'cloud_run', 'lb_https', 'cloud_armor']); const f = file(p, 'lb_https.tf');
  ok((f.match(/load_balancing_scheme = "EXTERNAL_MANAGED"/g) || []).length >= 4); ok(/security_policy\s+= google_compute_security_policy.edge.id/.test(f));
  ok(/path_rule/.test(f)); ok(/https_redirect\s+= true/.test(f));
  ok(/ingress\s+= "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"/.test(file(p, 'cloud_run.tf')));
});
t('HTTP only when no domain', () => { const p = gen(['mig', 'lb_https'], { lb_https: { domains: '' } }); ok(!/managed_ssl_certificate/.test(file(p, 'lb_https.tf'))); });
t('PSC endpoint has an empty scheme', () => ok(/load_balancing_scheme = ""/.test(file(gen(['vpc', 'psc_googleapis']), 'psc_googleapis.tf'))));
t('firewall uses IAP and health check ranges', () => { const f = file(gen(['vpc', 'subnet', 'firewall']), 'firewall.tf'); ok(/35.235.240.0\/20/.test(f) && /35.191.0.0\/16/.test(f) && /google_compute_subnetwork.this/.test(f)); });
t('a broken reference is caught', () => { const p = gen(['vpc']); p.files.push({ name: 'x.tf', content: 'resource "google_compute_subnetwork" "y" {\n  network = google_compute_network.missing.id\n}\n' }); ok(A.validateProject(p.files, ['vpc'], {}, G()).refs.items.some(i => i.level === 'error')); });

/* ---------- compute ---------- */
t('VMs use the subnet, service account, OS Login and Shielded VM', () => {
  const f = file(gen(['subnet', 'service_account', 'instance']), 'instance.tf');
  ok(/subnetwork = google_compute_subnetwork.this\["app"\].id/.test(f)); ok(/email\s+= google_service_account.workload.email/.test(f));
  ok(/enable-oslogin = "TRUE"/.test(f)); ok(/enable_secure_boot\s+= true/.test(f)); ok(!/access_config/.test(f));
});
t('VM without subnet or service account asks for them', () => { const p = gen(['instance']); ok(p.vars.has('app_subnet_id') && p.vars.has('workload_service_account_email')); });
t('GKE Autopilot and Standard', () => {
  const a = file(gen(['subnet', 'gke']), 'gke.tf'); ok(/enable_autopilot\s+= true/.test(a) && !/google_container_node_pool/.test(a));
  const s = gen(['subnet', 'gke', 'gke_backup'], { gke: { mode: 'Standard' } }); const f = file(s, 'gke.tf');
  ok(/remove_default_node_pool = true/.test(f) && /google_container_node_pool" "primary"/.test(f) && /GKE_METADATA/.test(f) && /gke_backup_agent_config/.test(f));
  ok(/deletion_protection\s+= var.deletion_protection/.test(f));
});
t('KMS grants service agents and consumers wait for them', () => {
  const p = gen(['kms', 'gcs_bucket', 'instance', 'pubsub']); const l = file(p, 'locals.tf');
  ok(/storage\s+= "\$\{data.google_storage_project_service_account.gcs.email_address\}"/.test(l) && /compute-system/.test(l) && /gcp-sa-pubsub/.test(l));
  ok(/depends_on = \[google_kms_crypto_key_iam_member.agents\]/.test(file(p, 'gcs_bucket.tf')));
});
t('GitHub federation is restricted to the repository', () => { const f = file(gen(['service_account'], { service_account: { github: true } }), 'service_account.tf'); ok(/attribute_condition = "assertion.repository == '\$\{var.github_repository\}'"/.test(f)); });
t('function with a Pub/Sub trigger', () => { const f = file(gen(['service_account', 'pubsub', 'cloud_functions'], { cloud_functions: { trigger: 'Pub/Sub' } }), 'cloud_functions.tf'); ok(/pubsub_topic\s+= google_pubsub_topic.events.id/.test(f) && /ALLOW_INTERNAL_ONLY/.test(f)); });

/* ---------- storage, backup and monitoring ---------- */
t('buckets are private', () => { const f = file(gen(['gcs_bucket']), 'gcs_bucket.tf'); ok(/public_access_prevention\s+= "enforced"/.test(f) && /uniform_bucket_level_access = true/.test(f)); });
t('retention period is a string', () => ok(/retention_period = "86400"/.test(file(gen(['gcs_bucket'], { gcs_bucket: { retention: 1 } }), 'gcs_bucket.tf'))));
t('lifecycle order is checked', () => ok(check(['gcs_bucket'], { gcs_bucket: { nearline: 90, coldline: 30 } }).design.items.some(i => i.level === 'error')));
t('VM backup protects every VM', () => ok(/for_each = google_compute_instance.vm/.test(file(gen(['instance', 'backup_vault', 'vm_backup']), 'vm_backup.tf'))));
t('backup retention below the vault minimum is caught', () => ok(check(['backup_vault', 'vm_backup'], { backup_vault: { days: 30 }, vm_backup: { days: 7 } }).design.items.some(i => i.level === 'error')));
t('alerts follow the selection', () => {
  const l = file(gen(['alert_policy', 'notification_channel', 'instance', 'cloud_run', 'uptime_check']), 'locals.tf');
  ok(/compute.googleapis.com\/instance\/cpu\/utilization/.test(l) && /run.googleapis.com\/request_count/.test(l) && /REDUCE_COUNT_FALSE/.test(l) && !/cloudsql/.test(l));
});
t('log sink grants its writer identity', () => { ok(/member = google_logging_project_sink.main.writer_identity/.test(file(gen(['log_sink']), 'log_sink.tf'))); ok(/logging.googleapis.com\/\$\{google_logging_project_bucket_config.app.id\}/.test(file(gen(['log_bucket', 'log_sink'], { log_sink: { destination: 'Log bucket' } }), 'log_sink.tf'))); });
t('dashboard JSON is built with jsonencode', () => ok(/dashboard_json = jsonencode\(\{/.test(file(gen(['dashboard', 'instance']), 'dashboard.tf'))));
t('multi-region bucket and dataset fall back to Google-managed keys', () => {
  const p = gen(['kms', 'gcs_bucket', 'bigquery'], { gcs_bucket: { location: 'Multi-region' }, bigquery: { location: 'Multi-region' } });
  ok(!/default_kms_key_name/.test(file(p, 'gcs_bucket.tf')) && !/default_encryption_configuration/.test(file(p, 'bigquery.tf')), 'CMEK dropped');
  ok(p.notes.filter(n => /Google-managed encryption/.test(n.text)).length === 2, 'notes explain why');
  ok(/default_kms_key_name/.test(file(gen(['kms', 'gcs_bucket']), 'gcs_bucket.tf')), 'regional bucket keeps CMEK');
});
t('a hand-edited multi-region bucket with the regional key is caught', () => {
  const ids = ['kms', 'gcs_bucket'], p = gen(ids);
  const files = p.files.map(f => f.name === 'gcs_bucket.tf' ? Object.assign({}, f, { content: f.content.replace(/location(\s+)= var\.region/, 'location$1= "US"') }) : f);
  ok(A.validateProject(files, ids, {}, G({})).design.items.some(i => i.level === 'error' && /multi-region/.test(i.msg)));
});
t('Cloud SQL tier follows the edition', () => {
  ok(/default\s+= "db-perf-optimized-N-2"/.test(file(gen(['cloudsql_postgres'], { cloudsql_postgres: { edition: 'ENTERPRISE_PLUS' } }), 'variables.tf')));
  ok(/default\s+= "db-custom-2-7680"/.test(file(gen(['cloudsql_mysql'], { cloudsql_mysql: { tier: 'db-perf-optimized-N-4' } }), 'variables.tf')));
  ok(!check(['cloudsql_postgres'], { cloudsql_postgres: { edition: 'ENTERPRISE_PLUS' } }).design.items.some(i => i.level === 'error'));
});
t('a hand-edited Cloud SQL tier that does not match the edition is caught', () => {
  const ids = ['cloudsql_postgres'], cfg = { cloudsql_postgres: { edition: 'ENTERPRISE_PLUS' } }, p = gen(ids, cfg);
  const files = p.files.map(f => f.name === 'variables.tf' ? Object.assign({}, f, { content: f.content.replace('"db-perf-optimized-N-2"', '"db-custom-2-7680"') }) : f);
  ok(A.validateProject(files, ids, cfg, G({})).design.items.some(i => i.level === 'error' && /Enterprise Plus/.test(i.msg)));
});
t('sample-project-gcp matches the generator', () => {
  // After a generator change, regenerate the folder from the studio preset "Spec journey: governed app with VM, SQL and backups".
  const pr = A.PRESETS.find(x => x.name === 'Spec journey: governed app with VM, SQL and backups');
  const p = gen(pr.ids, pr.cfg || {}, pr.projMode ? { projMode: pr.projMode } : {});
  const dir = path.join(__dirname, '..', '..', 'sample-project-gcp');
  const have = fs.readdirSync(dir).sort(), want = p.files.map(f => f.name).sort();
  ok(JSON.stringify(have) === JSON.stringify(want), 'file list differs');
  for (const f of p.files) ok(fs.readFileSync(path.join(dir, f.name), 'utf8') === f.content, f.name + ' is out of date');
});
t('highlighter runs', () => ok(A.highlightHCL(file(gen(['vpc']), 'vpc.tf'), 'vpc').count > 0));

for (const f of fails) console.log('FAIL', f);
console.log(`${pass} passed, ${fails.length} failed`);
if (process.argv.includes('--print')) { const p = gen(A.PRESETS[0].ids, A.PRESETS[0].cfg || {}); for (const f of p.files) if (['providers.tf', 'instance.tf', 'subnets.tf'].includes(f.name)) console.log('=== ' + f.name + '\n' + f.content); }
process.exit(fails.length ? 1 : 0);
