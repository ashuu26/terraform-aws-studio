'use strict';

S({
  id: 'gcs_bucket', name: 'Cloud Storage Bucket', cat: 'storage', diff: 'Beginner', file: 'gcs_bucket',
  res: ['google_storage_bucket', 'google_storage_bucket_iam_member'], apis: ['storage.googleapis.com'],
  gcpdoc: GCP + 'storage/docs/buckets',
  kw: 'gcs bucket object storage lifecycle versioning retention soft delete',
  desc: 'A private bucket with uniform access, public access prevention, versioning, soft delete and lifecycle rules to cheaper storage classes.',
  use: 'Application files, uploads, backups and data lake landing zones.',
  guide: ['public_access_prevention = "enforced" blocks allUsers grants even by mistake.', 'Bucket names are global, so the name ends with a stable hash of the project.'],
  fields: [
    { k: 'location', l: 'Location', t: 'select', o: ['Region', 'Multi-region'], d: 'Region' },
    { k: 'class', l: 'Default storage class', t: 'select', o: ['STANDARD', 'NEARLINE', 'COLDLINE', 'ARCHIVE'], d: 'STANDARD' },
    { k: 'versioning', l: 'Object versioning', t: 'bool', d: true },
    { k: 'soft_delete', l: 'Soft delete (days, 0 = off)', t: 'number', d: 7 },
    { k: 'nearline', l: 'Move to Nearline after (days, 0 = never)', t: 'number', d: 30 },
    { k: 'coldline', l: 'Move to Coldline after (days, 0 = never)', t: 'number', d: 90 },
    { k: 'noncurrent', l: 'Delete old versions after (days)', t: 'number', d: 30, when: c => c.versioning },
    { k: 'retention', l: 'Retention policy (days, 0 = none)', t: 'number', d: 0 },
    { k: 'retention_lock', l: 'Lock the retention policy (irreversible)', t: 'bool', d: false, when: c => +c.retention > 0 },
  ],
  gen(c, x) {
    const loc = c.location === 'Multi-region' ? `"${multiRegion(x.g.region)}"` : 'var.region';
    // A CMEK key must be in the bucket's location; the KMS service creates a regional key ring.
    const kms = c.location === 'Multi-region' ? null : x.kms();
    if (x.kms() && !kms) x.note('The multi-region bucket uses Google-managed encryption: the Cloud KMS key ring is regional and cannot encrypt it. Choose a regional bucket to use the key.');
    const rule = (cond, action) => B('lifecycle_rule', [B('condition', cond), B('action', action)]);
    const rules = [];
    if (+c.nearline > 0) rules.push(rule(['age = ' + (+c.nearline), 'matches_storage_class = ["STANDARD"]'], ['type = "SetStorageClass"', 'storage_class = "NEARLINE"']));
    if (+c.coldline > 0) rules.push(rule(['age = ' + (+c.coldline), 'matches_storage_class = ["STANDARD", "NEARLINE"]'], ['type = "SetStorageClass"', 'storage_class = "COLDLINE"']));
    if (c.versioning) rules.push(rule(['days_since_noncurrent_time = ' + (+c.noncurrent), 'with_state = "ARCHIVED"'], ['type = "Delete"']));
    const out = [R('resource "google_storage_bucket" "data"', [
      'name = ' + x.uname('data'), x.p, 'location = ' + loc, `storage_class = "${c.class}"`, '',
      'uniform_bucket_level_access = true', 'public_access_prevention = "enforced"', '# Refuse to delete a bucket that still holds objects.', 'force_destroy = false', '',
      B('versioning', ['enabled = ' + !!c.versioning]), '',
      B('soft_delete_policy', ['retention_duration_seconds = ' + (+c.soft_delete * 86400)]),
      ...rules.flatMap(r => ['', r]),
      +c.retention > 0 ? '' : null,
      +c.retention > 0 ? B('retention_policy', ['# Objects cannot be deleted or replaced before this age (seconds, as a string).', `retention_period = "${+c.retention * 86400}"`, 'is_locked = ' + !!c.retention_lock]) : null,
      kms ? '' : null, kms ? B('encryption', ['default_kms_key_name = ' + kms]) : null,
      kms ? '' : null, kms ? 'depends_on = [google_kms_crypto_key_iam_member.agents]' : null,
    ])];
    if (x.sa()) out.push(R('resource "google_storage_bucket_iam_member" "workload"', ['bucket = google_storage_bucket.data.name', 'role = "roles/storage.objectUser"', 'member = "serviceAccount:${' + x.sa() + '}"']));
    x.o('bucket_name', 'google_storage_bucket.data.name', 'Name of the data bucket');
    return out.join('\n\n');
  },
});
