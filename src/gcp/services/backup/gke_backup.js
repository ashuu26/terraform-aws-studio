'use strict';

S({
  id: 'gke_backup', name: 'Backup for GKE', cat: 'backup', diff: 'Advanced', file: 'gke_backup',
  res: ['google_gke_backup_backup_plan'], apis: ['gkebackup.googleapis.com'],
  gcpdoc: GCP + 'kubernetes-engine/docs/add-on/backup-for-gke/concepts/backup-for-gke',
  deps: ['gke'], kw: 'gke backup kubernetes persistent volume restore',
  desc: 'A nightly backup plan for every namespace of the GKE cluster, including persistent volume data and secrets.',
  use: 'Restore workloads and volumes after a bad deploy, accidental deletion or cluster loss.',
  fields: [
    { k: 'days', l: 'Keep backups (days)', t: 'number', d: 14 },
    { k: 'cron', l: 'Schedule (cron, UTC)', t: 'text', d: '0 3 * * *' },
  ],
  gen(c, x) {
    const cluster = x.has('gke') ? 'google_container_cluster.main.id' : x.v('gke_cluster_id', 'string', 'ID of an existing GKE cluster (projects/<p>/locations/<l>/clusters/<name>)');
    x.o('gke_backup_plan', 'google_gke_backup_backup_plan.nightly.id', 'Backup for GKE plan');
    return R('resource "google_gke_backup_backup_plan" "nightly"', [
      'name = ' + x.n('gke-nightly'), x.p, 'location = var.region', 'cluster = ' + cluster, '',
      B('retention_policy', ['backup_retain_days = ' + (+c.days)]), '',
      B('backup_schedule', ['cron_schedule = ' + hq(c.cron)]), '',
      B('backup_config', ['all_namespaces = true', 'include_volume_data = true', 'include_secrets = true']),
    ]);
  },
});
