'use strict';

S({
  id: 'cloud_run', name: 'Cloud Run', cat: 'compute', diff: 'Beginner', file: 'cloud_run',
  res: ['google_cloud_run_v2_service', 'google_cloud_run_v2_service_iam_member'], apis: ['run.googleapis.com'],
  gcpdoc: GCP + 'run/docs/overview/what-is-cloud-run',
  deps: ['service_account'], suggest: () => ['artifact_registry'],
  kw: 'cloud run serverless container http scale to zero',
  desc: 'A serverless container service that scales to zero, with its own service account, Direct VPC egress and optional public access.',
  use: 'HTTP APIs and web apps packaged as containers, without managing servers or clusters.',
  guide: ['With the external load balancer selected, ingress is limited to the load balancer so the run.app URL is not reachable directly.', 'Direct VPC egress sends private-range traffic into the VPC without a connector.'],
  fields: [
    { k: 'image', l: 'Container image', t: 'text', d: 'us-docker.pkg.dev/cloudrun/container/hello' },
    { k: 'public', l: 'Allow unauthenticated requests', t: 'bool', d: true },
    { k: 'min', l: 'Minimum instances', t: 'number', d: 0 },
    { k: 'max', l: 'Maximum instances', t: 'number', d: 10 },
    { k: 'cpu', l: 'CPU', t: 'select', o: ['1', '2', '4'], d: '1' },
    { k: 'memory', l: 'Memory', t: 'select', o: ['512Mi', '1Gi', '2Gi', '4Gi'], d: '512Mi' },
    { k: 'vpc', l: 'Direct VPC egress', t: 'bool', d: true, when: (c, has) => has('subnet') },
  ],
  gen(c, x) {
    const lb = x.has('lb_https');
    const sql = ['cloudsql_postgres', 'cloudsql_mysql'].find(x.has);
    x.v('cloud_run_image', 'string', 'Container image to deploy', c.image);
    x.v('cloud_run_max_instances', 'number', 'Upper bound on Cloud Run instances (cost guard)', +c.max);
    const tpl = [
      'service_account = ' + x.saOrVar('Cloud Run'), '',
      B('scaling', ['min_instance_count = ' + (+c.min), 'max_instance_count = var.cloud_run_max_instances']), '',
      B('containers', ['image = var.cloud_run_image', '', B('ports', ['container_port = 8080']), '', B('resources', [`limits = {\n  cpu    = "${c.cpu}"\n  memory = "${c.memory}"\n}`]),
        sql ? '' : null, sql ? B('volume_mounts', ['name = "cloudsql"', 'mount_path = "/cloudsql"']) : null]),
    ];
    if (sql) tpl.push('', B('volumes', ['name = "cloudsql"', '', '# Unix socket for the Cloud SQL connector at /cloudsql/<connection name>.', B('cloud_sql_instance', [`instances = [google_sql_database_instance.${sql === 'cloudsql_postgres' ? 'pg' : 'mysql'}.connection_name]`])]));
    if (c.vpc && x.has('subnet')) tpl.push('', B('vpc_access', ['egress = "PRIVATE_RANGES_ONLY"', B('network_interfaces', ['network = ' + x.network(), 'subnetwork = ' + x.subnet('app')])]));
    const out = [R('resource "google_cloud_run_v2_service" "app"', [
      'name = ' + x.n('app'), x.p, 'location = var.region', x.protect(), '',
      lb ? '# Only the external load balancer can reach the service.' : null,
      `ingress = "${lb ? 'INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER' : 'INGRESS_TRAFFIC_ALL'}"`, '',
      B('template', tpl),
    ])];
    if (c.public || lb) out.push(R('resource "google_cloud_run_v2_service_iam_member" "public"', ['# Anyone may invoke the service (a public website or API).', x.p, 'location = google_cloud_run_v2_service.app.location', 'name = google_cloud_run_v2_service.app.name', 'role = "roles/run.invoker"', 'member = "allUsers"']));
    x.o('cloud_run_url', 'google_cloud_run_v2_service.app.uri', 'URL of the Cloud Run service');
    return out.join('\n\n');
  },
});
