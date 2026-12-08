'use strict';

S({
  id: 'cloudsql_mysql', name: 'Cloud SQL for MySQL', cat: 'database', diff: 'Intermediate', file: 'cloudsql_mysql',
  res: ['google_sql_database_instance', 'google_sql_database', 'google_sql_user', 'google_project_iam_member'], apis: ['sqladmin.googleapis.com'],
  gcpdoc: GCP + 'sql/docs/mysql',
  deps: ['vpc'], suggest: sqlSuggest, kw: 'cloud sql mysql relational database managed',
  desc: 'Managed MySQL on a private IP with IAM database authentication, automated backups and binary-log point-in-time recovery.',
  use: 'Applications built for MySQL.',
  guide: ['MySQL truncates IAM user names at the @: the service account email is the user name in Terraform.'],
  fields: sqlFields(['MYSQL_8_4', 'MYSQL_8_0']),
  gen(c, x) { return sqlInstance('mysql', c, x); },
});
