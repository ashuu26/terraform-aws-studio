/* ==========================================================================
   presets.js — example architectures and the Enterprise / Standard
   landing zone templates. Every preset is generated and validated by
   test.js.
   ========================================================================== */

'use strict';

const LZ_TEMPLATES = {
  Enterprise: {
    title: 'Enterprise landing zone',
    summary: 'Enterprise foundations folders (Bootstrap, Common, Network, Production, Non-production, Development), a Shared VPC host and workload project, organization policies, tags, IAM, budget, essential contacts, Cloud NAT, private services access, central log sink and Data Access audit logs.',
    projMode: 'shared',
    ids: ['project', 'project_services', 'folders', 'org_policy', 'iam', 'budget', 'essential_contacts', 'tags', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'shared_vpc', 'private_service_access', 'service_account', 'log_bucket', 'log_sink', 'audit_logs', 'notification_channel', 'alert_policy'],
    cfg: { folders: { model: 'Enterprise' }, org_policy: { scope: 'Organization' }, log_sink: { destination: 'Log bucket' } },
  },
  Standard: {
    title: 'Standard landing zone',
    summary: 'One project in a Platform / Workloads / Sandbox folder layout, with API enablement, organization policies on the project, IAM groups, a budget, a VPC with firewall and Cloud NAT, a workload service account and a central log bucket.',
    projMode: 'single',
    ids: ['project', 'project_services', 'folders', 'org_policy', 'iam', 'budget', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'service_account', 'log_bucket', 'notification_channel'],
    cfg: { folders: { model: 'Standard' } },
  },
};

const PRESETS = [
  { name: 'Guided example: VM in a private VPC', ids: ['project_services', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'service_account', 'instance'], cfg: { instance: { count: 1 } } },
  { name: 'Web app on a managed instance group behind HTTPS', ids: ['project_services', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'service_account', 'mig', 'lb_https', 'cloud_armor', 'cloud_dns', 'notification_channel', 'alert_policy', 'uptime_check'] },
  { name: 'Serverless: Cloud Run, Cloud SQL and Pub/Sub', ids: ['project_services', 'vpc', 'subnet', 'private_service_access', 'service_account', 'artifact_registry', 'cloud_run', 'cloudsql_postgres', 'pubsub', 'secret_manager', 'notification_channel', 'alert_policy'] },
  { name: 'GKE Autopilot platform with Artifact Registry', ids: ['project_services', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'service_account', 'gke', 'artifact_registry', 'kms', 'gke_backup', 'log_bucket', 'notification_channel', 'alert_policy', 'dashboard'] },
  { name: 'Event-driven functions with Pub/Sub and Firestore', ids: ['project_services', 'service_account', 'pubsub', 'cloud_functions', 'firestore', 'gcs_bucket', 'log_metric', 'alert_policy', 'notification_channel'], cfg: { cloud_functions: { trigger: 'Pub/Sub' } } },
  { name: 'Data platform: BigQuery, Bigtable and Cloud Storage', ids: ['project_services', 'service_account', 'gcs_bucket', 'bigquery', 'bigtable', 'kms', 'pubsub', 'log_sink', 'audit_logs'], cfg: { log_sink: { destination: 'BigQuery' } } },
  { name: 'Hybrid network: HA VPN, hub-and-spoke and private DNS', ids: ['project_services', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'hub_spoke', 'ha_vpn', 'psc_googleapis', 'cloud_dns'], cfg: { cloud_dns: { visibility: 'private', domain: 'corp.internal.' } } },
  { name: 'Spec journey: governed app with VM, SQL and backups', ids: ['project', 'project_services', 'org_policy', 'iam', 'budget', 'vpc', 'subnet', 'firewall', 'cloud_nat', 'private_service_access', 'service_account', 'instance', 'disk', 'cloudsql_postgres', 'gcs_bucket', 'backup_vault', 'vm_backup', 'snapshot_schedule', 'log_bucket', 'notification_channel', 'alert_policy'] },
  { name: 'Enterprise landing zone', ids: LZ_TEMPLATES.Enterprise.ids, cfg: LZ_TEMPLATES.Enterprise.cfg, projMode: 'shared' },
  { name: 'Standard landing zone', ids: LZ_TEMPLATES.Standard.ids, cfg: LZ_TEMPLATES.Standard.cfg, projMode: 'single' },
];
