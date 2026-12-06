'use strict';

S({
  id: 'firestore', name: 'Firestore', cat: 'database', diff: 'Beginner', file: 'firestore',
  res: ['google_firestore_database', 'google_firestore_backup_schedule', 'google_project_iam_member'], apis: ['firestore.googleapis.com'],
  gcpdoc: GCP + 'firestore/docs/overview',
  kw: 'firestore document nosql serverless mobile',
  desc: 'A Firestore database in Native mode with point-in-time recovery, delete protection and daily backups.',
  use: 'Serverless document data for web and mobile apps, with real-time listeners.',
  fields: [
    { k: 'name', l: 'Database ID', t: 'text', d: '(default)', h: '(default) gets the free tier; named databases are billed from the first read.' },
    { k: 'pitr', l: 'Point-in-time recovery (7 days)', t: 'bool', d: true },
    { k: 'backup_days', l: 'Keep daily backups (days)', t: 'number', d: 7 },
  ],
  gen(c, x) {
    x.protect();
    x.o('firestore_database', 'google_firestore_database.main.name', 'Firestore database ID');
    const out = [
      R('resource "google_firestore_database" "main"', [
        'name = ' + hq(c.name), x.p, 'location_id = var.region', 'type = "FIRESTORE_NATIVE"', '',
        `point_in_time_recovery_enablement = "${c.pitr ? 'POINT_IN_TIME_RECOVERY_ENABLED' : 'POINT_IN_TIME_RECOVERY_DISABLED'}"`,
        'delete_protection_state = var.deletion_protection ? "DELETE_PROTECTION_ENABLED" : "DELETE_PROTECTION_DISABLED"',
        '# Removing this resource from Terraform leaves the database in place.', 'deletion_policy = "ABANDON"',
      ]),
      R('resource "google_firestore_backup_schedule" "daily"', [x.p, 'database = google_firestore_database.main.name', `retention = "${+c.backup_days * 86400}s"`, '', B('daily_recurrence', [])]),
    ];
    if (x.sa()) out.push(R('resource "google_project_iam_member" "firestore_user"', [x.p, 'role = "roles/datastore.user"', 'member = "serviceAccount:${' + x.sa() + '}"']));
    return out.join('\n\n');
  },
});
