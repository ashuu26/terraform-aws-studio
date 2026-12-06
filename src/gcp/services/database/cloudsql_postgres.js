'use strict';

S({
  id: 'cloudsql_postgres', name: 'Cloud SQL for PostgreSQL', cat: 'database', diff: 'Intermediate', file: 'cloudsql_postgres',
  res: ['google_sql_database_instance', 'google_sql_database', 'google_sql_user', 'google_project_iam_member'], apis: ['sqladmin.googleapis.com'],
  gcpdoc: GCP + 'sql/docs/postgres',
  deps: ['vpc'], suggest: sqlSuggest, kw: 'cloud sql postgres postgresql relational database managed',
  desc: 'Managed PostgreSQL on a private IP with IAM database authentication, automated backups, point-in-time recovery and Query Insights.',
  use: 'Relational data for web apps and APIs.',
  guide: ['No password is created: the workload service account logs in through IAM (cloudsql.iam_authentication = on).', 'ssl_mode = ENCRYPTED_ONLY rejects unencrypted connections.'],
  fields: sqlFields(['POSTGRES_17', 'POSTGRES_16', 'POSTGRES_15']),
  gen(c, x) { return sqlInstance('pg', c, x); },
});
