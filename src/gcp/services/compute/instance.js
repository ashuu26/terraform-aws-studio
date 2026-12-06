'use strict';

S({
  id: 'instance', name: 'Compute Engine VM', cat: 'compute', diff: 'Beginner', file: 'instance',
  res: ['google_compute_instance', 'data.google_compute_zones'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'compute/docs/instances',
  deps: ['subnet', 'service_account'], suggest: (c) => (c.external_ip ? [] : ['cloud_nat']).concat(['firewall']),
  kw: 'vm virtual machine instance compute engine linux windows shielded os login',
  desc: 'Shielded VMs spread across zones, with OS Login, no external IP by default and a dedicated service account.',
  use: 'Lift-and-shift apps, bastion-free admin hosts (reach them through IAP) and anything needing a full OS.',
  guide: ['OS Login ties SSH access to IAM roles (roles/compute.osLogin) instead of keys in metadata.', 'Shielded VM: secure boot, vTPM and integrity monitoring.'],
  fields: [
    { k: 'count', l: 'Number of VMs', t: 'number', d: 1 },
    { k: 'machine', l: 'Machine type', t: 'select', o: MACHINES, d: 'e2-small' },
    { k: 'image', l: 'Image', t: 'select', o: Object.keys(IMAGES), d: 'Debian 12' },
    { k: 'disk', l: 'Boot disk (GB)', t: 'number', d: 20 },
    { k: 'external_ip', l: 'External IP', t: 'bool', d: false },
    { k: 'web', l: 'Install nginx on boot', t: 'bool', d: true },
  ],
  gen(c, x) {
    const img = IMAGES[c.image] || IMAGES['Debian 12'];
    x.v('vm_count', 'number', 'Number of VMs, spread across zones', +c.count, { condition: 'var.vm_count >= 1 && var.vm_count <= 20', error: 'Use 1 to 20 VMs.' });
    x.v('vm_machine_type', 'string', 'Machine type for the VMs', c.machine);
    x.v('vm_image', 'string', 'Boot image (project/family)', img);
    x.v('vm_disk_gb', 'number', 'Boot disk size in GB', +c.disk, { condition: 'var.vm_disk_gb >= 10', error: 'Use at least 10 GB.' });
    x.local('vms', '{ for i in range(var.vm_count) : "vm-${i + 1}" => i }');
    const zones = x.zones();
    x.o('vm_internal_ips', '{ for k, vm in google_compute_instance.vm : k => vm.network_interface[0].network_ip }', 'Internal IPs of the VMs');
    x.o('vm_ssh_commands', `{ for k, vm in google_compute_instance.vm : k => "gcloud compute ssh \${vm.name} --zone \${vm.zone} --tunnel-through-iap --project \${local.project_id}" }`, 'SSH through Identity-Aware Proxy');
    return R('resource "google_compute_instance" "vm"', [
      'for_each = local.vms', '',
      'name = "${local.name_prefix}-${each.key}"', x.p, `zone = element(${zones}, each.value)`, 'machine_type = var.vm_machine_type',
      'tags = ["app"]', 'allow_stopping_for_update = true', '',
      B('boot_disk', [B('initialize_params', ['image = var.vm_image', 'size = var.vm_disk_gb', 'type = "pd-balanced"']), x.kms() ? 'kms_key_self_link = ' + x.kms() : null]), '',
      B('network_interface', ['subnetwork = ' + x.subnet('app'), c.external_ip ? '' : null, c.external_ip ? '# Ephemeral external IP. Prefer Cloud NAT and IAP.' : null, c.external_ip ? B('access_config', ['network_tier = "PREMIUM"']) : null]), '',
      B('service_account', ['email = ' + x.saOrVar('the VM'), '# Access is governed by IAM roles on the service account.', 'scopes = ["cloud-platform"]']), '',
      B('shielded_instance_config', ['enable_secure_boot = true', 'enable_vtpm = true', 'enable_integrity_monitoring = true']), '',
      'metadata = {\n  enable-oslogin = "TRUE"\n}',
      c.web ? startupScript(img) : null,
      x.has('disk') ? '' : null,
      x.has('disk') ? B('lifecycle', ['# The data disk is attached by google_compute_attached_disk.', 'ignore_changes = [attached_disk]']) : null,
      kmsWait(x) ? '' : null, kmsWait(x),
    ]);
  },
});
