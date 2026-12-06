'use strict';

S({
  id: 'artifact_registry', name: 'Artifact Registry', cat: 'compute', diff: 'Beginner', file: 'artifact_registry',
  res: ['google_artifact_registry_repository', 'google_artifact_registry_repository_iam_member'], apis: ['artifactregistry.googleapis.com'],
  gcpdoc: GCP + 'artifact-registry/docs/overview',
  kw: 'artifact registry docker container images packages npm maven python',
  desc: 'A regional repository for container images or packages, with cleanup policies and read access for the workload service account.',
  use: 'Store images for GKE and Cloud Run close to where they run.',
  fields: [
    { k: 'format', l: 'Format', t: 'select', o: ['DOCKER', 'NPM', 'PYTHON', 'MAVEN', 'GO'], d: 'DOCKER' },
    { k: 'immutable', l: 'Immutable tags', t: 'bool', d: true, when: c => c.format === 'DOCKER' },
    { k: 'keep', l: 'Keep the most recent versions', t: 'number', d: 10 },
  ],
  gen(c, x) {
    x.o('artifact_registry_url', `"\${google_artifact_registry_repository.main.location}-docker.pkg.dev/\${local.project_id}/\${google_artifact_registry_repository.main.repository_id}"`, 'Docker repository path for docker push');
    const out = [R('resource "google_artifact_registry_repository" "main"', [
      'repository_id = ' + x.n('repo'), x.p, 'location = var.region', `format = "${c.format}"`, 'description = "Images and packages for ${local.name_prefix}"',
      x.kms() ? 'kms_key_name = ' + x.kms() : null,
      c.format === 'DOCKER' ? '' : null, c.format === 'DOCKER' ? B('docker_config', ['immutable_tags = ' + !!c.immutable]) : null, '',
      B('cleanup_policies', ['id = "keep-recent"', 'action = "KEEP"', B('most_recent_versions', ['keep_count = ' + (+c.keep)])]),
      B('cleanup_policies', ['id = "delete-old-untagged"', 'action = "DELETE"', B('condition', ['tag_state = "UNTAGGED"', 'older_than = "604800s"'])]),
      kmsWait(x) ? '' : null, kmsWait(x),
    ])];
    if (x.sa()) out.push(R('resource "google_artifact_registry_repository_iam_member" "workload_reader"', [x.p, 'location = google_artifact_registry_repository.main.location', 'repository = google_artifact_registry_repository.main.name', 'role = "roles/artifactregistry.reader"', 'member = "serviceAccount:${' + x.sa() + '}"']));
    return out.join('\n\n');
  },
});
