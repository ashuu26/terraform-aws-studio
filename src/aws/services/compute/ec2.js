'use strict';

S({
  id: 'ec2', name: 'EC2 Instance', cat: 'compute', diff: 'Beginner', file: 'ec2',
  res: ['aws_instance', 'data.aws_ami'], deps: ['vpc', 'subnet', 'sg', 'iam_role'], kw: 'ec2 instance vm server',
  desc: 'A virtual machine running the latest Amazon Linux 2023, with IMDSv2 and an encrypted gp3 root volume.',
  use: 'Web servers, jump hosts, and learning how compute fits into a VPC.',
  fields: [
    { k: 'name', l: 'Instance name', t: 'text', d: 'web-server' },
    { k: 'ami', l: 'AMI ID (optional)', t: 'text', d: '', h: 'Leave empty to look up the newest Amazon Linux 2023 AMI with a data source.' },
    { k: 'type', l: 'Instance type', t: 'select', d: 't3.micro', o: ['t3.micro', 't3.small', 't3.medium', 't4g.micro', 't4g.small', 'm7i.large'] },
    { k: 'placement', l: 'Subnet tier', t: 'select', d: 'private', o: ['private', 'public'] },
    { k: 'root', l: 'Root volume (GB)', t: 'number', d: 20 },
    { k: 'monitoring', l: 'Detailed monitoring', t: 'bool', d: true },
  ],
  assume: ['The AMI lookup matches the CPU architecture of the instance type chosen here (Graviton "g" types use arm64). Changing the type later to a different architecture needs a regenerate.'],
  gen(c, x) {
    const ami = amiData(x, c.type);
    x.v('ec2_instance_name', 'string', 'Name tag for the EC2 instance', c.name);
    x.v('ec2_ami_id', 'string', 'Explicit AMI ID. Leave null to use the latest Amazon Linux 2023 AMI', c.ami || null);
    x.v('ec2_instance_type', 'string', 'EC2 instance type', c.type);
    x.v('ec2_root_volume_size', 'number', 'Root volume size in GiB', Number(c.root), { condition: 'var.ec2_root_volume_size >= 8', error: 'Amazon Linux 2023 needs a root volume of at least 8 GiB.' });
    x.v('ec2_detailed_monitoring', 'bool', 'Enable 1-minute CloudWatch detailed monitoring', c.monitoring);
    const subnet = x.has('subnet') ? (c.placement === 'public' ? x.firstPublic() : x.firstPrivate()) : x.v('ec2_subnet_id', 'string', 'Subnet ID for the instance. Null uses the default VPC', null);
    x.o('ec2_instance_id', 'aws_instance.main.id', 'ID of the EC2 instance');
    x.o('ec2_private_ip', 'aws_instance.main.private_ip', 'Private IP address of the EC2 instance');
    return R('resource "aws_instance" "main"', [
      `ami = coalesce(var.ec2_ami_id, ${ami})`,
      'instance_type = var.ec2_instance_type',
      'subnet_id = ' + subnet,
      x.sgOpt('vpc_security_group_ids'),
      x.has('iam_role') ? 'iam_instance_profile = aws_iam_instance_profile.app.name' : null,
      'monitoring = var.ec2_detailed_monitoring',
      '',
      '# IMDSv2 only: blocks the SSRF credential-theft pattern that IMDSv1 allows.',
      B('metadata_options', ['http_endpoint = "enabled"', 'http_tokens = "required"']),
      '',
      B('root_block_device', ['volume_size = var.ec2_root_volume_size', 'volume_type = "gp3"', 'encrypted = true', x.kmsArn() ? 'kms_key_id = ' + x.kmsArn() : null]),
      '',
      tags('var.ec2_instance_name'),
    ]);
  },
});
