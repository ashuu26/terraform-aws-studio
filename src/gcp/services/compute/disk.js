'use strict';

S({
  id: 'disk', name: 'Persistent Disk', cat: 'compute', diff: 'Beginner', file: 'disk',
  res: ['google_compute_disk', 'google_compute_attached_disk', 'data.google_compute_zones'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'compute/docs/disks',
  suggest: () => ['instance', 'snapshot_schedule'], kw: 'disk persistent hyperdisk data volume ssd',
  desc: 'A zonal data disk attached to the first VM, kept separate from the boot disk so it survives VM replacement.',
  use: 'Databases or files on a VM that must outlive the instance.',
  fields: [
    { k: 'type', l: 'Disk type', t: 'select', o: ['pd-balanced', 'pd-ssd', 'pd-standard', 'hyperdisk-balanced'], d: 'pd-balanced' },
    { k: 'size', l: 'Size (GB)', t: 'number', d: 100 },
  ],
  gen(c, x) {
    x.v('data_disk_gb', 'number', 'Size of the data disk in GB', +c.size);
    const vm = x.has('instance');
    x.o('data_disk_id', 'google_compute_disk.data.id', 'ID of the data disk');
    const out = [R('resource "google_compute_disk" "data"', [
      'name = ' + x.n('data'), x.p, 'zone = ' + (vm ? 'google_compute_instance.vm["vm-1"].zone' : `${x.zones()}[0]`), `type = "${c.type}"`, 'size = var.data_disk_gb',
      x.kms() ? '' : null, x.kms() ? B('disk_encryption_key', ['kms_key_self_link = ' + x.kms()]) : null,
      kmsWait(x) ? '' : null, kmsWait(x),
    ])];
    if (vm) out.push(R('resource "google_compute_attached_disk" "data"', ['disk = google_compute_disk.data.id', 'instance = google_compute_instance.vm["vm-1"].id', 'device_name = "data"']));
    return out.join('\n\n');
  },
});
