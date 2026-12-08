'use strict';

S({
  id: 'vpc_connector', name: 'Serverless VPC Access', cat: 'networking', diff: 'Intermediate', file: 'vpc_connector',
  res: ['google_vpc_access_connector'], apis: ['vpcaccess.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/serverless-vpc-access',
  deps: ['subnet'], kw: 'serverless vpc access connector cloud functions egress',
  desc: 'A connector that lets Cloud Functions (and Cloud Run) reach private IPs in the VPC, using a dedicated /28 subnet.',
  use: 'Functions that call Cloud SQL, Memorystore or internal services on private IPs. Cloud Run can use Direct VPC egress instead.',
  fields: [
    { k: 'machine', l: 'Machine type', t: 'select', o: ['e2-micro', 'f1-micro', 'e2-standard-4'], d: 'e2-micro' },
    { k: 'min', l: 'Minimum instances', t: 'number', d: 2 },
    { k: 'max', l: 'Maximum instances', t: 'number', d: 3 },
  ],
  gen(c, x) {
    x.o('vpc_connector_id', 'google_vpc_access_connector.main.id', 'Serverless VPC Access connector ID');
    return R('resource "google_vpc_access_connector" "main"', [
      '# Connector names are at most 25 characters.',
      'name = "${substr(local.name_prefix, 0, 19)}-conn"', x.p, 'region = var.region', `machine_type = "${c.machine}"`, 'min_instances = ' + (+c.min), 'max_instances = ' + (+c.max), '',
      B('subnet', ['name = ' + x.subnetName('connector'), 'project_id = ' + x.netProject()]),
    ]);
  },
});
