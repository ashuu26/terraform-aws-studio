'use strict';

S({
  id: 'gke', name: 'Google Kubernetes Engine', cat: 'compute', diff: 'Advanced', file: 'gke',
  res: ['google_container_cluster', 'google_container_node_pool', 'data.google_compute_zones'], apis: ['container.googleapis.com'],
  gcpdoc: GCP + 'kubernetes-engine/docs/concepts/kubernetes-engine-overview',
  deps: ['subnet', 'service_account'], suggest: (c) => (c.public_nodes ? [] : ['cloud_nat']).concat(['artifact_registry']),
  kw: 'gke kubernetes autopilot standard cluster node pool workload identity private',
  desc: 'A VPC-native GKE cluster (Autopilot or Standard) with private nodes, Workload Identity, Dataplane V2 and the regular release channel.',
  use: 'Containerised microservices that need Kubernetes APIs. Autopilot manages nodes for you and bills per pod.',
  guide: ['Private nodes have no external IPs; the control plane is reached through authorized networks or a private endpoint.', 'Workload Identity replaces node service account keys for pods.', 'deletion_protection blocks terraform destroy until var.deletion_protection is false.'],
  fields: [
    { k: 'mode', l: 'Mode', t: 'select', o: ['Autopilot', 'Standard'], d: 'Autopilot' },
    { k: 'regional', l: 'Regional control plane (three zones)', t: 'bool', d: true, when: c => c.mode === 'Standard' },
    { k: 'machine', l: 'Node machine type', t: 'select', o: MACHINES, d: 'e2-standard-4', when: c => c.mode === 'Standard' },
    { k: 'min', l: 'Minimum nodes (total)', t: 'number', d: 1, when: c => c.mode === 'Standard' },
    { k: 'max', l: 'Maximum nodes (total)', t: 'number', d: 5, when: c => c.mode === 'Standard' },
    { k: 'channel', l: 'Release channel', t: 'select', o: ['RAPID', 'REGULAR', 'STABLE'], d: 'REGULAR' },
    { k: 'private_endpoint', l: 'Private control plane endpoint only', t: 'bool', d: false },
    { k: 'public_nodes', l: 'Public node IPs', t: 'bool', d: false },
    { k: 'admin_cidr', l: 'Authorized network for kubectl', t: 'text', d: '203.0.113.0/24' },
    { k: 'master_cidr', l: 'Control plane range (/28)', t: 'text', d: '172.16.0.0/28' },
  ],
  gen(c, x) {
    const auto = c.mode === 'Autopilot';
    const location = auto || c.regional ? 'var.region' : `${x.zones()}[0]`;
    x.v('gke_authorized_cidr', 'string', 'CIDR allowed to reach the GKE control plane (your office or VPN)', c.admin_cidr, { condition: 'can(cidrnetmask(var.gke_authorized_cidr))', error: 'Use a valid IPv4 CIDR.' });
    const sa = x.saOrVar('the GKE nodes');
    const items = [
      'name = ' + x.n('gke'), x.p, 'location = ' + location, '',
      'network = ' + x.network(), 'subnetwork = ' + x.subnet('gke'), '',
      auto ? 'enable_autopilot = true' : '# The default pool is replaced by google_container_node_pool.primary.',
      auto ? null : 'remove_default_node_pool = true', auto ? null : 'initial_node_count = 1',
      x.protect(), '',
      B('release_channel', [`channel = "${c.channel}"`]), '',
      '# VPC-native: pods and services use the secondary ranges of the gke subnet.',
      B('ip_allocation_policy', ['cluster_secondary_range_name = "pods"', 'services_secondary_range_name = "services"']), '',
      B('private_cluster_config', ['enable_private_nodes = ' + !c.public_nodes, 'enable_private_endpoint = ' + !!c.private_endpoint, `master_ipv4_cidr_block = "${c.master_cidr}"`]), '',
      B('master_authorized_networks_config', [B('cidr_blocks', ['cidr_block = var.gke_authorized_cidr', 'display_name = "admin"'])]),
    ];
    if (!auto) items.push('', B('workload_identity_config', ['workload_pool = "${local.project_id}.svc.id.goog"']), '', '# Dataplane V2 (eBPF): network policy and visibility built in.', 'datapath_provider = "ADVANCED_DATAPATH"');
    else items.push('', B('cluster_autoscaling', [B('auto_provisioning_defaults', ['service_account = ' + sa, 'oauth_scopes = ["https://www.googleapis.com/auth/cloud-platform"]'])]));
    items.push('', B('logging_config', ['enable_components = ["SYSTEM_COMPONENTS", "WORKLOADS"]']), '',
      B('monitoring_config', ['enable_components = ["SYSTEM_COMPONENTS"]', B('managed_prometheus', ['enabled = true'])]));
    if (x.has('gke_backup')) items.push('', B('addons_config', [B('gke_backup_agent_config', ['enabled = true'])]));
    if (x.kms()) items.push('', B('database_encryption', ['# Kubernetes secrets are encrypted with your key (application-layer encryption).', 'state = "ENCRYPTED"', 'key_name = ' + x.kms()]), '', kmsWait(x));
    const out = [R('resource "google_container_cluster" "main"', items)];
    if (!auto) {
      x.v('gke_min_nodes', 'number', 'Minimum nodes in the primary pool (all zones)', +c.min);
      x.v('gke_max_nodes', 'number', 'Maximum nodes in the primary pool (all zones)', +c.max);
      x.v('gke_machine_type', 'string', 'Machine type of the primary node pool', c.machine);
      out.push(R('resource "google_container_node_pool" "primary"', [
        'name = "primary"', x.p, 'location = ' + location, 'cluster = google_container_cluster.main.name', '',
        B('autoscaling', ['total_min_node_count = var.gke_min_nodes', 'total_max_node_count = var.gke_max_nodes']), '',
        B('management', ['auto_repair = true', 'auto_upgrade = true']), '',
        B('node_config', ['machine_type = var.gke_machine_type', 'disk_type = "pd-balanced"', 'disk_size_gb = 100', 'service_account = ' + sa, 'oauth_scopes = ["https://www.googleapis.com/auth/cloud-platform"]', '',
          B('workload_metadata_config', ['mode = "GKE_METADATA"']), B('shielded_instance_config', ['enable_secure_boot = true', 'enable_integrity_monitoring = true'])]),
      ]));
    }
    x.o('gke_cluster_name', 'google_container_cluster.main.name', 'GKE cluster name');
    x.o('gke_get_credentials', `"gcloud container clusters get-credentials \${google_container_cluster.main.name} --location \${google_container_cluster.main.location} --project \${local.project_id}"`, 'Command that configures kubectl');
    return out.join('\n\n');
  },
});
