'use strict';

S({
  id: 'ebs', name: 'EBS Volume', cat: 'storage', diff: 'Beginner', file: 'ebs',
  res: ['aws_ebs_volume', 'aws_volume_attachment'], deps: ['ec2', 'kms'], kw: 'ebs volume disk block storage',
  desc: 'An encrypted gp3 block volume, attached to the EC2 instance when one is selected.',
  use: 'Extra data disks that outlive instance replacement.',
  fields: [
    { k: 'size', l: 'Size (GB)', t: 'number', d: 50 },
    { k: 'iops', l: 'IOPS', t: 'number', d: 3000 },
    { k: 'throughput', l: 'Throughput (MB/s)', t: 'number', d: 125 },
  ],
  gen(c, x) {
    x.v('ebs_size', 'number', 'Volume size in GiB', Number(c.size));
    x.v('ebs_iops', 'number', 'Provisioned IOPS (gp3 baseline is 3000)', Number(c.iops));
    x.v('ebs_throughput', 'number', 'Throughput in MB/s (gp3 baseline is 125)', Number(c.throughput));
    const ec2 = x.has('ec2');
    if (!ec2) x.azData();
    const kms = x.kmsArn();
    x.o('ebs_volume_id', 'aws_ebs_volume.data.id', 'ID of the EBS volume');
    let h = R('resource "aws_ebs_volume" "data"', [
      'availability_zone = ' + (ec2 ? 'aws_instance.main.availability_zone' : 'data.aws_availability_zones.available.names[0]'),
      'size = var.ebs_size', 'type = "gp3"', 'iops = var.ebs_iops', 'throughput = var.ebs_throughput', 'encrypted = true', kms ? 'kms_key_id = ' + kms : null, '', tags(N('data-volume')),
    ]);
    if (ec2) h += '\n\n' + R('resource "aws_volume_attachment" "data"', ['device_name = "/dev/sdf"', 'volume_id = aws_ebs_volume.data.id', 'instance_id = aws_instance.main.id']);
    return h;
  },
});
