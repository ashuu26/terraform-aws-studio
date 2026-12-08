'use strict';

S({
  id: 'filestore', name: 'Filestore', cat: 'storage', diff: 'Intermediate', file: 'filestore',
  res: ['google_filestore_instance', 'data.google_compute_zones'], apis: ['file.googleapis.com'],
  gcpdoc: GCP + 'filestore/docs/overview',
  deps: ['vpc'], kw: 'filestore nfs file share shared storage',
  desc: 'A managed NFS file share reachable from VMs and GKE in the VPC.',
  use: 'Shared files for several VMs or ReadWriteMany volumes in GKE.',
  fields: [
    { k: 'tier', l: 'Tier', t: 'select', o: ['BASIC_HDD', 'BASIC_SSD', 'ZONAL', 'REGIONAL'], d: 'BASIC_HDD' },
    { k: 'capacity', l: 'Capacity (GB)', t: 'number', d: 1024, h: 'BASIC_HDD needs at least 1024 GB, BASIC_SSD 2560 GB.' },
  ],
  gen(c, x) {
    const regional = c.tier === 'REGIONAL';
    x.protect(); // declares var.deletion_protection
    const psa = x.psa();
    const net = x.shared() ? '"projects/${local.host_project_id}/global/networks/${' + x.networkName() + '}"' : x.networkName();
    x.o('filestore_ip', 'google_filestore_instance.main.networks[0].ip_addresses[0]', 'NFS server IP (mount <ip>:/share1)');
    return R('resource "google_filestore_instance" "main"', [
      'name = ' + x.n('nfs'), x.p, 'location = ' + (regional ? 'var.region' : `${x.zones()}[0]`), `tier = "${c.tier}"`, 'deletion_protection_enabled = var.deletion_protection', '',
      B('file_shares', ['name = "share1"', 'capacity_gb = ' + (+c.capacity)]), '',
      B('networks', ['network = ' + net, 'modes = ["MODE_IPV4"]', `connect_mode = "${psa ? 'PRIVATE_SERVICE_ACCESS' : 'DIRECT_PEERING'}"`]),
      psa ? '' : null, psa ? `depends_on = [${psa}]` : null,
    ]);
  },
});
