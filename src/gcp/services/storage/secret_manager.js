'use strict';

S({
  id: 'secret_manager', name: 'Secret Manager', cat: 'storage', diff: 'Beginner', file: 'secret_manager',
  res: ['google_secret_manager_secret', 'google_secret_manager_secret_iam_member'], apis: ['secretmanager.googleapis.com'],
  gcpdoc: GCP + 'secret-manager/docs/overview',
  kw: 'secret manager password api key credentials',
  desc: 'Secret containers with access for the workload service account. Values are added outside Terraform so they never reach state.',
  use: 'API keys and passwords that applications read at runtime.',
  guide: ['Add values with: gcloud secrets versions add <id> --data-file=-', 'Grant access per secret, not secretAccessor on the whole project.'],
  fields: [
    { k: 'names', l: 'Secrets', t: 'text', d: 'api-key, webhook-token' },
    { k: 'replication', l: 'Replication', t: 'select', o: ['Automatic', 'This region only'], d: 'Automatic' },
  ],
  gen(c, x) {
    x.v('secret_names', 'list(string)', 'Secrets to create (values are added outside Terraform)', csv(c.names));
    const repl = c.replication === 'Automatic' ? B('replication', [B('auto', [])]) : B('replication', [B('user_managed', [B('replicas', ['location = var.region'])])]);
    const out = [R('resource "google_secret_manager_secret" "this"', ['for_each = toset(var.secret_names)', '', 'secret_id = "${local.name_prefix}-${each.key}"', x.p, '', repl])];
    if (x.sa()) out.push(R('resource "google_secret_manager_secret_iam_member" "workload"', ['for_each = google_secret_manager_secret.this', '', x.p, 'secret_id = each.value.secret_id', 'role = "roles/secretmanager.secretAccessor"', 'member = "serviceAccount:${' + x.sa() + '}"']));
    x.o('secret_ids', '{ for k, s in google_secret_manager_secret.this : k => s.id }', 'Secret resource names');
    return out.join('\n\n');
  },
});
