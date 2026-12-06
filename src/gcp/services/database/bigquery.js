'use strict';

S({
  id: 'bigquery', name: 'BigQuery', cat: 'database', diff: 'Beginner', file: 'bigquery',
  res: ['google_bigquery_dataset', 'google_bigquery_table', 'google_bigquery_dataset_iam_member'], apis: ['bigquery.googleapis.com'],
  gcpdoc: GCP + 'bigquery/docs/introduction',
  kw: 'bigquery data warehouse analytics sql dataset table',
  desc: 'A dataset and a day-partitioned events table, with write access for the workload service account.',
  use: 'Analytics and reporting with SQL over large data, without managing a warehouse.',
  fields: [
    { k: 'location', l: 'Location', t: 'select', o: ['Region', 'Multi-region'], d: 'Region' },
    { k: 'expire', l: 'Partition expiration (days, 0 = never)', t: 'number', d: 0 },
  ],
  gen(c, x) {
    const loc = c.location === 'Multi-region' ? `"${multiRegion(x.g.region)}"` : 'var.region';
    // A CMEK key must be in the dataset's location; the KMS service creates a regional key ring.
    const kms = c.location === 'Multi-region' ? null : x.kms();
    if (x.kms() && !kms) x.note('The multi-region BigQuery dataset uses Google-managed encryption: the Cloud KMS key ring is regional and cannot encrypt it. Choose a regional dataset to use the key.');
    x.protect();
    const schema = [
      { name: 'event_time', type: 'TIMESTAMP', mode: 'REQUIRED' },
      { name: 'event_name', type: 'STRING', mode: 'REQUIRED' },
      { name: 'user_id', type: 'STRING', mode: 'NULLABLE' },
      { name: 'payload', type: 'JSON', mode: 'NULLABLE' },
    ];
    const out = [
      R('resource "google_bigquery_dataset" "analytics"', ['# Dataset IDs allow letters, digits and underscores only.', 'dataset_id = replace("${local.name_prefix}_analytics", "-", "_")', x.p, 'location = ' + loc, 'description = "Analytics data for ${local.name_prefix}"', 'delete_contents_on_destroy = false',
        kms ? '' : null, kms ? B('default_encryption_configuration', ['kms_key_name = ' + kms]) : null, kms ? '' : null, kms ? 'depends_on = [google_kms_crypto_key_iam_member.agents]' : null]),
      R('resource "google_bigquery_table" "events"', ['dataset_id = google_bigquery_dataset.analytics.dataset_id', 'table_id = "events"', x.p, 'deletion_protection = var.deletion_protection', '',
        B('time_partitioning', ['type = "DAY"', 'field = "event_time"', +c.expire > 0 ? 'expiration_ms = ' + (+c.expire * 86400000) : null]), '',
        'schema = jsonencode(' + hv(schema) + ')']),
    ];
    if (x.sa()) out.push(R('resource "google_bigquery_dataset_iam_member" "workload"', [x.p, 'dataset_id = google_bigquery_dataset.analytics.dataset_id', 'role = "roles/bigquery.dataEditor"', 'member = "serviceAccount:${' + x.sa() + '}"']));
    x.o('bigquery_dataset', 'google_bigquery_dataset.analytics.dataset_id', 'BigQuery dataset ID');
    return out.join('\n\n');
  },
});
