'use strict';

S({
  id: 'project_services', name: 'Project APIs', cat: 'landingzone', diff: 'Beginner', file: 'project_services',
  res: ['google_project_service'],
  gcpdoc: GCP + 'service-usage/docs/enable-disable',
  kw: 'api enable service usage googleapis',
  desc: 'Enables the service APIs every selected service needs, before anything uses them.',
  use: 'Always: a new project has almost every API disabled, and the first apply fails without them.',
  guide: ['disable_on_destroy = false: removing a service from code does not switch its API off under other workloads.', 'local.project_id is read through these resources, so every resource waits for its APIs without depends_on.'],
  gen(c, x) {
    const sel = new Set(SERVICES.filter(s => x.has(s.id)).map(s => s.id));
    x.local('project_apis', hv(apisFor(sel)));
    const out = [R('resource "google_project_service" "enabled"', [
      'for_each = toset(local.project_apis)', '', 'project = local.base_project_id', 'service = each.value', '',
      '# Keep the API on when this configuration is destroyed or the service is removed from code.',
      'disable_on_destroy = false',
    ])];
    if (x.shared()) {
      const host = ['compute.googleapis.com', 'dns.googleapis.com', 'servicenetworking.googleapis.com', 'cloudresourcemanager.googleapis.com', 'serviceusage.googleapis.com'];
      if (x.has('gke')) host.push('container.googleapis.com');
      x.local('host_apis', hv(host.sort()));
      out.push(R('resource "google_project_service" "host"', ['for_each = toset(local.host_apis)', '', 'project = local.base_host_project_id', 'service = each.value', '', 'disable_on_destroy = false']));
    }
    x.o('enabled_apis', 'sort([for s in google_project_service.enabled : s.service])', 'Service APIs enabled in the workload project');
    return out.join('\n\n');
  },
});
