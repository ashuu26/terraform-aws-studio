'use strict';

S({
  id: 'log_sink', name: 'Log Sink', cat: 'monitoring', diff: 'Intermediate', file: 'log_sink',
  res: ['google_logging_project_sink', 'google_storage_bucket', 'google_storage_bucket_iam_member', 'google_bigquery_dataset', 'google_bigquery_dataset_iam_member'], apis: ['logging.googleapis.com'],
  gcpdoc: GCP + 'logging/docs/export/configure_export_v2',
  suggest: c => (c.destination === 'Log bucket' ? ['log_bucket'] : []), kw: 'log sink export router archive bigquery storage',
  desc: 'Routes matching log entries to a log bucket, a Cloud Storage archive or BigQuery, with a dedicated writer identity.',
  use: 'Archive audit logs for years, or analyse logs in BigQuery.',
  fields: [
    { k: 'destination', l: 'Destination', t: 'select', o: ['Log bucket', 'Cloud Storage', 'BigQuery'], d: 'Cloud Storage' },
    { k: 'filter', l: 'Filter', t: 'text', d: 'logName:"cloudaudit.googleapis.com" OR severity >= WARNING' },
  ],
  gen(c, x) {
    const out = [];
    let dest, grant = null;
    if (c.destination === 'Log bucket' && x.has('log_bucket')) dest = '"logging.googleapis.com/${google_logging_project_bucket_config.app.id}"';
    else if (c.destination === 'BigQuery') {
      out.push(R('resource "google_bigquery_dataset" "logs"', ['dataset_id = replace("${local.name_prefix}_logs", "-", "_")', x.p, 'location = var.region', 'delete_contents_on_destroy = false']));
      dest = '"bigquery.googleapis.com/projects/${local.project_id}/datasets/${google_bigquery_dataset.logs.dataset_id}"';
      grant = R('resource "google_bigquery_dataset_iam_member" "log_writer"', [x.p, 'dataset_id = google_bigquery_dataset.logs.dataset_id', 'role = "roles/bigquery.dataEditor"', 'member = google_logging_project_sink.main.writer_identity']);
    } else {
      out.push(R('resource "google_storage_bucket" "log_archive"', ['name = ' + x.uname('logs'), x.p, 'location = var.region', 'storage_class = "NEARLINE"', 'uniform_bucket_level_access = true', 'public_access_prevention = "enforced"', '',
        B('lifecycle_rule', [B('condition', ['age = 365']), B('action', ['type = "SetStorageClass"', 'storage_class = "ARCHIVE"'])])]));
      dest = '"storage.googleapis.com/${google_storage_bucket.log_archive.name}"';
      grant = R('resource "google_storage_bucket_iam_member" "log_writer"', ['bucket = google_storage_bucket.log_archive.name', 'role = "roles/storage.objectCreator"', 'member = google_logging_project_sink.main.writer_identity']);
    }
    x.v('log_sink_filter', 'string', 'Logging query that selects the entries to export', c.filter);
    out.push(R('resource "google_logging_project_sink" "main"', ['name = ' + x.n('sink'), x.p, 'destination = ' + dest, 'filter = var.log_sink_filter', '# A dedicated service account writes to the destination.', 'unique_writer_identity = true',
      c.destination === 'BigQuery' ? '' : null, c.destination === 'BigQuery' ? B('bigquery_options', ['use_partitioned_tables = true']) : null]));
    if (grant) out.push(grant);
    x.o('log_sink_writer_identity', 'google_logging_project_sink.main.writer_identity', 'Identity the sink writes with');
    return out.join('\n\n');
  },
});
