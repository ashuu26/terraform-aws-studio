'use strict';

S({
  id: 'project', name: 'Project', cat: 'landingzone', diff: 'Beginner', file: 'project',
  res: ['google_project'], apis: [],
  gcpdoc: GCP + 'resource-manager/docs/creating-managing-projects',
  kw: 'project billing organization folder resource hierarchy',
  desc: 'Creates the Google Cloud project (and the Shared VPC host project) and links it to a billing account.',
  use: 'Start from nothing: one project per application and environment, inside your organization or a folder.',
  assume: ['Your identity can create projects (roles/resourcemanager.projectCreator) and use the billing account (roles/billing.user).', 'Project IDs are global and can never be reused, even after deletion.'],
  guide: ['The default network is not created (auto_create_network = false): every network is declared in code.', 'deletion_policy follows var.deletion_protection, so terraform destroy cannot delete the project by accident.'],
  fields: [
    { k: 'parent', l: 'Create the project under', t: 'select', o: ['Organization', 'Folder', 'No organization'], d: 'Organization', h: 'With the Folders service selected the project always goes in the matching folder. "No organization" is for personal accounts without Cloud Identity.' },
  ],
  gen(c, x) {
    const parent = (kind) => {
      const f = folderFor(kind, x);
      if (f) return ['folder_id = ' + f];
      if (c.parent === 'Folder') return ['folder_id = ' + x.v('folder_id', 'string', 'Numeric ID of the folder the projects are created in')];
      if (c.parent === 'Organization') return ['org_id = ' + x.orgId()];
      return [];
    };
    const prot = x.protect().replace('deletion_protection = ', '');
    const bill = x.billing();
    const out = [R('resource "google_project" "main"', [
      'name = "${var.project_name}-${var.environment}"', 'project_id = var.project_id', ...parent('workload'),
      'billing_account = ' + bill, '',
      '# No default network with its permissive firewall rules: networks are declared in code.',
      'auto_create_network = false',
      `deletion_policy = ${prot} ? "PREVENT" : "DELETE"`,
    ])];
    x.o('project_id', 'google_project.main.project_id', 'ID of the workload project');
    x.o('project_number', 'google_project.main.number', 'Number of the workload project');
    if (x.shared()) {
      out.push(R('resource "google_project" "host"', [
        '# Shared VPC host: owns the network that service projects attach to.',
        'name = "${var.project_name}-net-${var.environment}"', 'project_id = var.host_project_id', ...parent('network'),
        'billing_account = ' + bill, '', 'auto_create_network = false',
        `deletion_policy = ${prot} ? "PREVENT" : "DELETE"`,
      ]));
      x.o('host_project_id', 'google_project.host.project_id', 'ID of the Shared VPC host project');
    }
    return out.join('\n\n');
  },
});
