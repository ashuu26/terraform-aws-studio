'use strict';

S({
  id: 'alloydb', name: 'AlloyDB for PostgreSQL', cat: 'database', diff: 'Advanced', file: 'alloydb',
  res: ['google_alloydb_cluster', 'google_alloydb_instance', 'google_alloydb_user', 'google_project_iam_member'], apis: ['alloydb.googleapis.com'],
  gcpdoc: GCP + 'alloydb/docs/overview',
  deps: ['vpc', 'private_service_access'], suggest: () => ['service_account'],
  kw: 'alloydb postgres high performance analytics hybrid',
  desc: 'A PostgreSQL-compatible AlloyDB cluster with a primary instance, continuous backup and IAM authentication.',
  use: 'Demanding PostgreSQL workloads that need more throughput and fast analytics on operational data.',
  fields: [
    { k: 'cpu', l: 'Primary vCPUs', t: 'select', o: ['2', '4', '8', '16'], d: '2' },
    { k: 'ha', l: 'Regional (HA) primary', t: 'bool', d: true },
    { k: 'window', l: 'Continuous backup window (days)', t: 'number', d: 14 },
  ],
  gen(c, x) {
    const psa = x.psa();
    const out = [
      R('resource "google_alloydb_cluster" "main"', [
        'cluster_id = ' + x.n('alloydb'), x.p, 'location = var.region', x.protect(), '',
        B('network_config', ['network = ' + x.network()]), '',
        B('continuous_backup_config', ['enabled = true', 'recovery_window_days = ' + (+c.window)]), '',
        B('automated_backup_policy', ['enabled = true', 'location = var.region', '', B('weekly_schedule', ['days_of_week = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]', B('start_times', ['hours = 2'])]), '', B('quantity_based_retention', ['count = 7'])]),
        psa ? '' : null, psa ? `depends_on = [${psa}]` : null,
      ]),
      R('resource "google_alloydb_instance" "primary"', [
        'cluster = google_alloydb_cluster.main.name', 'instance_id = ' + x.n('alloydb-primary'), 'instance_type = "PRIMARY"', `availability_type = "${c.ha ? 'REGIONAL' : 'ZONAL'}"`, '',
        'database_flags = {\n  "alloydb.iam_authentication" = "on"\n}', '',
        B('machine_config', ['cpu_count = ' + (+c.cpu)]), '',
        B('client_connection_config', [B('ssl_config', ['ssl_mode = "ENCRYPTED_ONLY"'])]),
      ]),
    ];
    if (x.sa()) {
      out.push(R('resource "google_alloydb_user" "workload"', ['cluster = google_alloydb_cluster.main.name', 'user_id = trimsuffix(' + x.sa() + ', ".gserviceaccount.com")', 'user_type = "ALLOYDB_IAM_USER"', '', 'depends_on = [google_alloydb_instance.primary]']));
      x.local('alloydb_client_roles', hv(['roles/alloydb.client', 'roles/alloydb.databaseUser', 'roles/serviceusage.serviceUsageConsumer']));
      out.push(R('resource "google_project_iam_member" "alloydb_client"', ['for_each = toset(local.alloydb_client_roles)', '', x.p, 'role = each.value', 'member = "serviceAccount:${' + x.sa() + '}"']));
    }
    x.o('alloydb_ip', 'google_alloydb_instance.primary.ip_address', 'Private IP of the AlloyDB primary');
    return out.join('\n\n');
  },
});
