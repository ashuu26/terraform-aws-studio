'use strict';

S({
  id: 'shared_vpc', name: 'Shared VPC', cat: 'networking', diff: 'Advanced', file: 'shared_vpc',
  res: ['google_compute_shared_vpc_host_project', 'google_compute_shared_vpc_service_project', 'google_project_iam_member', 'data.google_project'],
  apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/shared-vpc',
  deps: ['vpc'], kw: 'shared vpc host service project xpn network user',
  desc: 'Makes the network project a Shared VPC host and attaches service projects, granting their service agents roles/compute.networkUser.',
  use: 'A central network team owns the VPC and firewall; application teams deploy into it from their own projects.',
  assume: ['Enabling a host project needs roles/compute.xpnAdmin on the organization or folder.'],
  guide: ['Choose "Shared VPC" as the project architecture to put networking resources in a separate host project automatically.'],
  fields: [{ k: 'extra', l: 'Other service project IDs', t: 'text', d: '' }],
  gen(c, x) {
    const shared = x.shared();
    const host = shared ? 'local.host_project_id' : 'local.project_id';
    x.v('shared_vpc_service_projects', 'list(string)', 'Other existing projects to attach as Shared VPC service projects', csv(c.extra));
    const out = [R('resource "google_compute_shared_vpc_host_project" "host"', ['project = ' + host])];
    if (shared) {
      out.push(R('resource "google_compute_shared_vpc_service_project" "workload"', ['host_project = google_compute_shared_vpc_host_project.host.project', 'service_project = local.project_id']));
      const num = x.number();
      const grants = { 'cloudservices-network-user': ['roles/compute.networkUser', `serviceAccount:\${${num}}@cloudservices.gserviceaccount.com`] };
      if (x.has('gke')) {
        grants['gke-network-user'] = ['roles/compute.networkUser', `serviceAccount:service-\${${num}}@container-engine-robot.iam.gserviceaccount.com`];
        grants['gke-host-agent'] = ['roles/container.hostServiceAgentUser', `serviceAccount:service-\${${num}}@container-engine-robot.iam.gserviceaccount.com`];
      }
      if (x.sa()) grants['workload-network-user'] = ['roles/compute.networkUser', 'serviceAccount:${' + x.sa() + '}'];
      x.local('shared_vpc_grants', '{\n' + Object.entries(grants).map(([k, [r, m]]) => `  ${k} = { role = "${r}", member = "${m}" }`).join('\n') + '\n}');
      out.push(R('resource "google_project_iam_member" "shared_vpc"', ['# Service agents of the workload project use the host network.', 'for_each = local.shared_vpc_grants', '', 'project = local.host_project_id', 'role = each.value.role', 'member = each.value.member']));
    }
    x.o('shared_vpc_host_project', 'google_compute_shared_vpc_host_project.host.project', 'Shared VPC host project');
    out.push(R('resource "google_compute_shared_vpc_service_project" "extra"', ['for_each = toset(var.shared_vpc_service_projects)', '', 'host_project = google_compute_shared_vpc_host_project.host.project', 'service_project = each.value']));
    return out.join('\n\n');
  },
});
