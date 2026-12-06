'use strict';

S({
  id: 'kms', name: 'Cloud KMS', cat: 'storage', diff: 'Intermediate', file: 'kms',
  res: ['google_kms_key_ring', 'google_kms_crypto_key', 'google_kms_crypto_key_iam_member', 'data.google_project', 'data.google_storage_project_service_account', 'data.google_bigquery_default_service_account'], apis: ['cloudkms.googleapis.com'],
  gcpdoc: GCP + 'kms/docs/cmek',
  kw: 'kms cmek encryption key ring rotation hsm customer managed',
  desc: 'A key ring and rotating symmetric key (CMEK), with encrypt/decrypt granted to the service agents of the selected services.',
  use: 'Compliance that requires customer-managed keys for disks, buckets, GKE secrets, Pub/Sub, Artifact Registry and BigQuery.',
  assume: ['Cloud SQL, Spanner and Filestore CMEK need their service identities created first (gcloud beta services identity create); they keep Google-managed encryption here.'],
  guide: ['Key rings and keys cannot be deleted; destroy only removes key versions. prevent_destroy guards the key.', 'Losing access to the key makes the data unreadable.'],
  fields: [
    { k: 'rotation', l: 'Rotation period (days)', t: 'number', d: 90 },
    { k: 'protection', l: 'Protection level', t: 'select', o: ['SOFTWARE', 'HSM'], d: 'SOFTWARE' },
  ],
  gen(c, x) {
    const agents = kmsAgents(x);
    x.local('kms_agents', Object.keys(agents).length ? '{\n' + Object.entries(agents).map(([k, v]) => `  ${k} = "${v}"`).join('\n') + '\n}' : '{}');
    x.o('kms_key_id', 'google_kms_crypto_key.main.id', 'Customer-managed encryption key');
    return [
      R('resource "google_kms_key_ring" "main"', ['# Key rings are permanent: a destroyed configuration cannot reuse this name.', 'name = ' + x.n('keyring'), x.p, 'location = var.region']),
      R('resource "google_kms_crypto_key" "main"', ['name = ' + x.n('cmek'), 'key_ring = google_kms_key_ring.main.id', 'purpose = "ENCRYPT_DECRYPT"', `rotation_period = "${+c.rotation * 86400}s"`, '',
        B('version_template', ['algorithm = "GOOGLE_SYMMETRIC_ENCRYPTION"', `protection_level = "${c.protection}"`]), '', B('lifecycle', ['prevent_destroy = true'])]),
      R('resource "google_kms_crypto_key_iam_member" "agents"', ['for_each = local.kms_agents', '', 'crypto_key_id = google_kms_crypto_key.main.id', 'role = "roles/cloudkms.cryptoKeyEncrypterDecrypter"', 'member = "serviceAccount:${each.value}"']),
    ].join('\n\n');
  },
});
