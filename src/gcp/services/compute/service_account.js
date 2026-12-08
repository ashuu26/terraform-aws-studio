'use strict';

S({
  id: 'service_account', name: 'Service Account', cat: 'compute', diff: 'Beginner', file: 'service_account',
  res: ['google_service_account', 'google_project_iam_member', 'google_iam_workload_identity_pool', 'google_iam_workload_identity_pool_provider', 'google_service_account_iam_member'],
  apis: ['iam.googleapis.com', 'iamcredentials.googleapis.com', 'sts.googleapis.com'],
  gcpdoc: GCP + 'iam/docs/service-account-overview',
  kw: 'service account identity workload identity federation github oidc keyless',
  desc: 'A dedicated, least-privilege identity for workloads, with optional keyless GitHub Actions deployment (Workload Identity Federation).',
  use: 'VMs, GKE pods, Cloud Run and functions run as this account instead of the Compute Engine default account (which has Editor).',
  guide: ['No service account keys: GitHub Actions exchanges its OIDC token for short-lived credentials, and GKE pods use Workload Identity.'],
  fields: [
    { k: 'roles', l: 'Project roles', t: 'multi', o: ['roles/logging.logWriter', 'roles/monitoring.metricWriter', 'roles/cloudtrace.agent', 'roles/artifactregistry.reader', 'roles/secretmanager.secretAccessor', 'roles/storage.objectViewer', 'roles/pubsub.publisher'], d: 'roles/logging.logWriter, roles/monitoring.metricWriter, roles/cloudtrace.agent' },
    { k: 'github', l: 'Keyless deploys from GitHub Actions', t: 'bool', d: false },
    { k: 'repo', l: 'GitHub repository (owner/name)', t: 'text', d: 'my-org/my-app', when: c => c.github },
    { k: 'k8s_sa', l: 'Kubernetes service account (namespace/name) for GKE Workload Identity', t: 'text', d: 'default/app', when: (c, has) => has('gke') },
  ],
  gen(c, x) {
    x.v('workload_roles', 'list(string)', 'Project roles granted to the workload service account', csv(c.roles));
    x.o('workload_service_account', 'google_service_account.workload.email', 'Email of the workload service account');
    const out = [
      R('resource "google_service_account" "workload"', ['account_id = "${substr(local.name_prefix, 0, 20)}-workload"', x.p, 'display_name = "Workload identity for ${local.name_prefix}"', 'description = "Runs VMs, pods and serverless workloads. Never create keys for it."']),
      R('resource "google_project_iam_member" "workload"', ['for_each = toset(var.workload_roles)', '', x.p, 'role = each.value', 'member = "serviceAccount:${google_service_account.workload.email}"']),
    ];
    if (x.has('gke')) {
      const [ns, name] = (c.k8s_sa || 'default/app').split('/');
      out.push(R('resource "google_service_account_iam_member" "gke_workload_identity"', [
        `# Pods running as Kubernetes service account ${ns}/${name} act as this account (annotate it with iam.gke.io/gcp-service-account).`,
        'service_account_id = google_service_account.workload.name', 'role = "roles/iam.workloadIdentityUser"',
        `member = "serviceAccount:\${local.project_id}.svc.id.goog[${ns}/${name}]"`,
        '', 'depends_on = [google_container_cluster.main]',
      ]));
    }
    if (c.github) {
      x.v('github_repository', 'string', 'GitHub repository (owner/name) allowed to deploy as the workload service account', c.repo, { condition: 'can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))', error: 'Use owner/name.' });
      out.push(
        R('resource "google_iam_workload_identity_pool" "github"', ['workload_identity_pool_id = "${substr(local.name_prefix, 0, 24)}-github"', x.p, 'display_name = "GitHub Actions"']),
        R('resource "google_iam_workload_identity_pool_provider" "github"', [
          'workload_identity_pool_id = google_iam_workload_identity_pool.github.workload_identity_pool_id', 'workload_identity_pool_provider_id = "github"', x.p, 'display_name = "GitHub OIDC"', '',
          'attribute_mapping = {\n  "google.subject"       = "assertion.sub"\n  "attribute.repository" = "assertion.repository"\n  "attribute.ref"        = "assertion.ref"\n}',
          '# Only tokens from this repository are accepted.',
          'attribute_condition = "assertion.repository == \'${var.github_repository}\'"', '',
          B('oidc', ['issuer_uri = "https://token.actions.githubusercontent.com"']),
        ]),
        R('resource "google_service_account_iam_member" "github"', ['service_account_id = google_service_account.workload.name', 'role = "roles/iam.workloadIdentityUser"', 'member = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${var.github_repository}"']),
      );
      x.o('github_workload_identity_provider', 'google_iam_workload_identity_pool_provider.github.name', 'Value for workload_identity_provider in google-github-actions/auth');
    }
    return out.join('\n\n');
  },
});
