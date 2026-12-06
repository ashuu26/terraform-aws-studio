/* ==========================================================================
   services/database — Cloud SQL (PostgreSQL, MySQL), AlloyDB, Spanner,
   Firestore, Bigtable, Memorystore and BigQuery. Relational databases use
   private IP and IAM database authentication: no passwords in code or state.
   ========================================================================== */

'use strict';

const SQL_TIERS = ['db-f1-micro', 'db-g1-small', 'db-custom-1-3840', 'db-custom-2-7680', 'db-custom-4-15360', 'db-perf-optimized-N-2', 'db-perf-optimized-N-4', 'db-perf-optimized-N-8'];
const sqlFields = versions => [
  { k: 'version', l: 'Version', t: 'select', o: versions, d: versions[0] },
  { k: 'edition', l: 'Edition', t: 'select', o: ['ENTERPRISE', 'ENTERPRISE_PLUS'], d: 'ENTERPRISE', h: 'Enterprise Plus adds a 99.99% SLA, data cache and near-zero downtime maintenance; it needs a db-perf-optimized tier.' },
  { k: 'tier', l: 'Machine tier', t: 'select', o: SQL_TIERS, d: 'db-custom-2-7680' },
  { k: 'ha', l: 'High availability (regional)', t: 'bool', d: false },
  { k: 'disk', l: 'Storage (GB, grows automatically)', t: 'number', d: 20 },
  { k: 'pitr', l: 'Point-in-time recovery', t: 'bool', d: true },
  { k: 'backups', l: 'Automated backups to keep', t: 'number', d: 7 },
  { k: 'public_ip', l: 'Public IP (connect through the Auth Proxy)', t: 'bool', d: false },
  { k: 'db', l: 'Database name', t: 'text', d: 'app' },
];
// The machine tier that matches the edition: db-perf-optimized-N-* tiers exist only in Enterprise Plus.
const sqlTier = c => (c.edition === 'ENTERPRISE_PLUS') === /^db-perf-optimized/.test(c.tier) ? c.tier : c.edition === 'ENTERPRISE_PLUS' ? 'db-perf-optimized-N-2' : 'db-custom-2-7680';
// Cloud SQL instance, database and IAM user. kind: 'pg' | 'mysql'.
function sqlInstance(kind, c, x) {
  const pg = kind === 'pg', label = pg ? 'PostgreSQL' : 'MySQL';
  const psa = x.psa();
  const tier = sqlTier(c);
  if (tier !== c.tier) x.note(`Cloud SQL ${label}: ${c.tier} is not available in the ${c.edition} edition, so the tier is ${tier}.`);
  x.v(`${kind}_tier`, 'string', `Cloud SQL ${label} machine tier`, tier);
  x.v(`${kind}_database_name`, 'string', `Name of the ${label} application database`, c.db);
  const backup = ['enabled = true', 'start_time = "02:00"', pg ? 'point_in_time_recovery_enabled = ' + !!c.pitr : 'binary_log_enabled = ' + !!c.pitr, c.pitr ? 'transaction_log_retention_days = 7' : null, '', B('backup_retention_settings', ['retained_backups = ' + (+c.backups)])];
  const out = [R(`resource "google_sql_database_instance" "${kind}"`, [
    'name = ' + x.n(pg ? 'pg' : 'mysql'), x.p, 'region = var.region', `database_version = "${c.version}"`, '',
    '# Terraform refuses to destroy the instance, and so does the Cloud SQL API.',
    x.protect(), '',
    B('settings', [
      `tier = var.${kind}_tier`, `edition = "${c.edition}"`, `availability_type = "${c.ha ? 'REGIONAL' : 'ZONAL'}"`, 'disk_type = "PD_SSD"', 'disk_size = ' + (+c.disk), 'disk_autoresize = true', 'deletion_protection_enabled = var.deletion_protection', '',
      B('ip_configuration', ['ipv4_enabled = ' + !!c.public_ip, c.public_ip ? null : 'private_network = ' + x.networkSelfLink(), 'ssl_mode = "ENCRYPTED_ONLY"', 'enable_private_path_for_google_cloud_services = true']), '',
      B('backup_configuration', backup), '',
      B('database_flags', [`name = "${pg ? 'cloudsql.iam_authentication' : 'cloudsql_iam_authentication'}"`, 'value = "on"']), '',
      B('insights_config', ['query_insights_enabled = true']), '',
      B('maintenance_window', ['day = 7', 'hour = 3']),
    ]),
    psa && !c.public_ip ? '' : null, psa && !c.public_ip ? `depends_on = [${psa}]` : null,
  ]),
  R(`resource "google_sql_database" "${kind}"`, [`name = var.${kind}_database_name`, x.p, `instance = google_sql_database_instance.${kind}.name`])];
  if (x.sa()) {
    out.push(R(`resource "google_sql_user" "${kind}_workload"`, [
      '# IAM database authentication: the service account logs in with an OAuth token, no password.',
      `name = ${pg ? 'trimsuffix(' + x.sa() + ', ".gserviceaccount.com")' : x.sa()}`, x.p, `instance = google_sql_database_instance.${kind}.name`, 'type = "CLOUD_IAM_SERVICE_ACCOUNT"',
    ]));
    x.local(`${kind}_client_roles`, hv(['roles/cloudsql.client', 'roles/cloudsql.instanceUser']));
    out.push(R(`resource "google_project_iam_member" "${kind}_client"`, [`for_each = toset(local.${kind}_client_roles)`, '', x.p, 'role = each.value', 'member = "serviceAccount:${' + x.sa() + '}"']));
  }
  x.o(`${kind}_connection_name`, `google_sql_database_instance.${kind}.connection_name`, `Cloud SQL ${label} connection name (project:region:instance)`);
  if (!c.public_ip) x.o(`${kind}_private_ip`, `google_sql_database_instance.${kind}.private_ip_address`, `Private IP of the ${label} instance`);
  return out.join('\n\n');
}
const sqlSuggest = c => (c.public_ip ? ['service_account'] : ['private_service_access', 'service_account']);
