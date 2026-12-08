'use strict';

S({
  id: 'fsx', name: 'FSx for Lustre', cat: 'storage', diff: 'Advanced', file: 'fsx',
  res: ['aws_fsx_lustre_file_system'], deps: ['subnet', 'sg'], kw: 'fsx lustre hpc file system',
  desc: 'A high-performance Lustre file system. FSx also offers Windows, ONTAP and OpenZFS as separate resources.',
  use: 'HPC, ML training and media rendering that need very fast parallel reads.',
  fields: [
    { k: 'deployment', l: 'Deployment type', t: 'select', d: 'SCRATCH_2', o: ['SCRATCH_2', 'PERSISTENT_2'], h: 'SCRATCH_2 is cheapest for short-lived learning.' },
    { k: 'capacity', l: 'Storage capacity (GiB)', t: 'number', d: 1200 },
  ],
  assume: ['Lustre clients need TCP 988 and 1018-1023 open in the security group.'],
  gen(c, x) {
    x.v('fsx_deployment_type', 'string', 'SCRATCH_2 or PERSISTENT_2', c.deployment, { condition: 'contains(["SCRATCH_2", "PERSISTENT_2"], var.fsx_deployment_type)', error: 'fsx_deployment_type must be SCRATCH_2 or PERSISTENT_2.' });
    x.v('fsx_storage_capacity', 'number', 'Storage in GiB (1200, 2400, or multiples of 2400)', Number(c.capacity));
    x.o('fsx_dns_name', 'aws_fsx_lustre_file_system.main.dns_name', 'DNS name of the Lustre file system');
    x.o('fsx_mount_name', 'aws_fsx_lustre_file_system.main.mount_name', 'Mount name to use with the Lustre client');
    return R('resource "aws_fsx_lustre_file_system" "main"', [
      'storage_capacity = var.fsx_storage_capacity', 'subnet_ids = [' + x.firstPrivate() + ']', 'deployment_type = var.fsx_deployment_type',
      'file_system_type_version = "2.15"', 'per_unit_storage_throughput = var.fsx_deployment_type == "PERSISTENT_2" ? 125 : null',
      x.has('sg') ? 'security_group_ids = [aws_security_group.main.id]' : null, '', tags(N('lustre')),
    ]);
  },
});
