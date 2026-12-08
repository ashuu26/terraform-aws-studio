'use strict';

S({
  id: 'spanner', name: 'Spanner', cat: 'database', diff: 'Advanced', file: 'spanner',
  res: ['google_spanner_instance', 'google_spanner_database', 'google_spanner_database_iam_member'], apis: ['spanner.googleapis.com'],
  gcpdoc: GCP + 'spanner/docs/overview',
  kw: 'spanner global relational horizontal scale strong consistency',
  desc: 'A regional Spanner instance (from 100 processing units) and a database with drop protection.',
  use: 'Relational data that must scale horizontally with strong consistency and 99.99% availability.',
  fields: [
    { k: 'pu', l: 'Processing units', t: 'select', o: ['100', '200', '500', '1000', '2000'], d: '100' },
    { k: 'edition', l: 'Edition', t: 'select', o: ['STANDARD', 'ENTERPRISE', 'ENTERPRISE_PLUS'], d: 'STANDARD' },
    { k: 'dialect', l: 'Dialect', t: 'select', o: ['GOOGLE_STANDARD_SQL', 'POSTGRESQL'], d: 'GOOGLE_STANDARD_SQL' },
  ],
  gen(c, x) {
    const out = [
      R('resource "google_spanner_instance" "main"', ['name = ' + x.n('spanner'), x.p, 'config = "regional-${var.region}"', 'display_name = "${local.name_prefix} spanner"', 'processing_units = ' + (+c.pu), `edition = "${c.edition}"`]),
      R('resource "google_spanner_database" "app"', ['name = "app"', x.p, 'instance = google_spanner_instance.main.name', `database_dialect = "${c.dialect}"`, 'version_retention_period = "3d"', x.protect(), '# Also blocks deletion through the API and console.', 'enable_drop_protection = var.deletion_protection']),
    ];
    if (x.sa()) out.push(R('resource "google_spanner_database_iam_member" "workload"', [x.p, 'instance = google_spanner_instance.main.name', 'database = google_spanner_database.app.name', 'role = "roles/spanner.databaseUser"', 'member = "serviceAccount:${' + x.sa() + '}"']));
    x.o('spanner_database', 'google_spanner_database.app.id', 'Spanner database');
    return out.join('\n\n');
  },
});
