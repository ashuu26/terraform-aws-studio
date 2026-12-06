'use strict';

S({
  id: 'audit_logs', name: 'Data Access Audit Logs', cat: 'monitoring', diff: 'Intermediate', file: 'audit_logs',
  res: ['google_project_iam_audit_config'], apis: ['logging.googleapis.com'],
  gcpdoc: GCP + 'logging/docs/audit/configure-data-access',
  kw: 'audit logs data access admin read compliance',
  desc: 'Turns on Data Access audit logs for all services (Admin Activity logs are always on).',
  use: 'Compliance that requires a record of who read or changed data.',
  guide: ['DATA_READ logs can be very large and are billed as log ingestion. Start with ADMIN_READ and DATA_WRITE.'],
  fields: [{ k: 'types', l: 'Log types', t: 'multi', o: ['ADMIN_READ', 'DATA_READ', 'DATA_WRITE'], d: 'ADMIN_READ, DATA_WRITE' }],
  gen(c, x) {
    x.o('audit_log_types', hv(csv(c.types)), 'Data Access audit log types enabled for all services');
    return R('resource "google_project_iam_audit_config" "all"', [x.p, 'service = "allServices"', '', ...csv(c.types).map(t => B('audit_log_config', [`log_type = "${t}"`]))]);
  },
});
