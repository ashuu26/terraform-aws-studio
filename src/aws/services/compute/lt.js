'use strict';

S({
  id: 'lt', name: 'Launch Template', cat: 'compute', diff: 'Intermediate', file: 'launch_template',
  res: ['aws_launch_template'], deps: ['sg', 'iam_role'], kw: 'launch template ec2 asg',
  desc: 'A versioned blueprint for instances, used by Auto Scaling groups.',
  use: 'Defining AMI, type, disks and IMDS settings once for a whole fleet.',
  fields: [
    { k: 'type', l: 'Instance type', t: 'select', d: 't3.micro', o: ['t3.micro', 't3.small', 't3.medium', 't4g.micro', 't4g.small'] },
    { k: 'root', l: 'Root volume (GB)', t: 'number', d: 20 },
  ],
  gen(c, x) {
    const ami = amiData(x, c.type);
    x.v('lt_instance_type', 'string', 'Instance type for the launch template', c.type);
    x.v('lt_root_volume_size', 'number', 'Root volume size in GiB', Number(c.root));
    x.o('launch_template_id', 'aws_launch_template.main.id', 'ID of the launch template');
    x.o('launch_template_latest_version', 'aws_launch_template.main.latest_version', 'Latest version number of the launch template');
    return R('resource "aws_launch_template" "main"', [
      'name_prefix = "${local.name_prefix}-"',
      'image_id = ' + ami,
      'instance_type = var.lt_instance_type',
      x.sgOpt('vpc_security_group_ids'),
      'update_default_version = true',
      x.has('iam_role') ? '' : null,
      x.has('iam_role') ? B('iam_instance_profile', ['name = aws_iam_instance_profile.app.name']) : null,
      '',
      B('metadata_options', ['http_endpoint = "enabled"', 'http_tokens = "required"']),
      '',
      B('block_device_mappings', ['device_name = "/dev/xvda"', '', B('ebs', ['volume_size = var.lt_root_volume_size', 'volume_type = "gp3"', 'encrypted = true', 'delete_on_termination = true'])]),
      '',
      B('tag_specifications', ['resource_type = "instance"', '', tags(N('asg-instance'))]),
      '',
      tags(N('lt')),
    ]);
  },
});
