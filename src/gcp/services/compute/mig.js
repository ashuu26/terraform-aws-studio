'use strict';

S({
  id: 'mig', name: 'Managed Instance Group', cat: 'compute', diff: 'Intermediate', file: 'mig',
  res: ['google_compute_instance_template', 'google_compute_health_check', 'google_compute_region_instance_group_manager', 'google_compute_region_autoscaler'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'compute/docs/instance-groups',
  deps: ['subnet', 'service_account'], suggest: () => ['lb_https', 'cloud_nat', 'firewall'],
  kw: 'mig instance group autoscaling autohealing template rolling update',
  desc: 'A regional managed instance group from an instance template, with autohealing, CPU autoscaling and rolling updates.',
  use: 'Stateless web tiers behind a load balancer that heal and scale themselves.',
  guide: ['A regional group spreads VMs across three zones.', 'Templates are immutable: create_before_destroy rolls out a new template without downtime.'],
  fields: [
    { k: 'machine', l: 'Machine type', t: 'select', o: MACHINES, d: 'e2-small' },
    { k: 'image', l: 'Image', t: 'select', o: Object.keys(IMAGES), d: 'Debian 12' },
    { k: 'min', l: 'Minimum VMs', t: 'number', d: 2 },
    { k: 'max', l: 'Maximum VMs', t: 'number', d: 6 },
    { k: 'cpu', l: 'Target CPU utilisation (0-1)', t: 'number', d: 0.6 },
  ],
  gen(c, x) {
    const img = IMAGES[c.image] || IMAGES['Debian 12'];
    x.v('mig_machine_type', 'string', 'Machine type in the instance template', c.machine);
    x.v('mig_min_replicas', 'number', 'Minimum VMs in the group', +c.min, { condition: 'var.mig_min_replicas >= 1', error: 'At least one VM.' });
    x.v('mig_max_replicas', 'number', 'Maximum VMs in the group', +c.max);
    x.o('mig_instance_group', 'google_compute_region_instance_group_manager.app.instance_group', 'Instance group URL (load balancer backend)');
    return [
      R('resource "google_compute_instance_template" "app"', [
        'name_prefix = "${local.name_prefix}-app-"', x.p, 'machine_type = var.mig_machine_type', 'tags = ["app"]', '',
        B('disk', [`source_image = "${img}"`, 'boot = true', 'auto_delete = true', 'type = "PERSISTENT"', 'mode = "READ_WRITE"', 'disk_type = "pd-balanced"', 'disk_size_gb = 20', x.kms() ? B('disk_encryption_key', ['kms_key_self_link = ' + x.kms()]) : null]), '',
        B('network_interface', ['subnetwork = ' + x.subnet('app')]), '',
        B('service_account', ['email = ' + x.saOrVar('the instance group'), 'scopes = ["cloud-platform"]']), '',
        B('shielded_instance_config', ['enable_secure_boot = true', 'enable_vtpm = true', 'enable_integrity_monitoring = true']), '',
        'metadata = {\n  enable-oslogin = "TRUE"\n}', startupScript(img), '',
        B('lifecycle', ['create_before_destroy = true']),
      ]),
      R('resource "google_compute_health_check" "app"', ['name = ' + x.n('app-hc'), x.p, 'check_interval_sec = 10', 'timeout_sec = 5', 'healthy_threshold = 2', 'unhealthy_threshold = 3', '', B('http_health_check', ['port = 80', 'request_path = "/"'])]),
      R('resource "google_compute_region_instance_group_manager" "app"', [
        'name = ' + x.n('app-mig'), x.p, 'region = var.region', 'base_instance_name = "${local.name_prefix}-app"', '',
        B('version', ['instance_template = google_compute_instance_template.app.self_link_unique']), '',
        B('named_port', ['name = "http"', 'port = 80']), '',
        B('auto_healing_policies', ['health_check = google_compute_health_check.app.id', '# Give the startup script time before autohealing starts.', 'initial_delay_sec = 300']), '',
        B('update_policy', ['type = "PROACTIVE"', 'minimal_action = "REPLACE"', 'max_surge_fixed = 3', 'max_unavailable_fixed = 0']),
      ]),
      R('resource "google_compute_region_autoscaler" "app"', [
        'name = ' + x.n('app-autoscaler'), x.p, 'region = var.region', 'target = google_compute_region_instance_group_manager.app.id', '',
        B('autoscaling_policy', ['min_replicas = var.mig_min_replicas', 'max_replicas = var.mig_max_replicas', 'cooldown_period = 90', '', B('cpu_utilization', ['target = ' + (+c.cpu)])]),
      ]),
    ].join('\n\n');
  },
});
