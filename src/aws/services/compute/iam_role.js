'use strict';

S({
  id: 'iam_role', name: 'IAM Role', cat: 'compute', diff: 'Intermediate', file: 'iam_role',
  res: ['aws_iam_role', 'aws_iam_instance_profile', 'aws_iam_role_policy_attachment', 'data.aws_iam_policy_document'], kw: 'iam role identity trust instance profile',
  desc: 'A role for your application with a trust policy built from a data source, plus an instance profile for EC2.',
  use: 'Giving workloads temporary credentials instead of access keys.',
  fields: [
    { k: 'service', l: 'Trusted service', t: 'select', d: 'ec2.amazonaws.com', o: ['ec2.amazonaws.com', 'ecs-tasks.amazonaws.com', 'lambda.amazonaws.com'] },
    { k: 'ssm_core', l: 'Allow Session Manager (EC2)', t: 'bool', d: true },
  ],
  gen(c, x) {
    x.v('iam_role_trusted_service', 'string', 'AWS service principal allowed to assume the role', c.service);
    const ec2 = x.has('ec2') || x.has('lt');
    x.o('iam_role_arn', 'aws_iam_role.app.arn', 'ARN of the application IAM role');
    let h = R('data "aws_iam_policy_document" "app_assume"', [B('statement', ['effect = "Allow"', 'actions = ["sts:AssumeRole"]', '', B('principals', ['type = "Service"', 'identifiers = [var.iam_role_trusted_service]'])])])
      + '\n\n' + R('resource "aws_iam_role" "app"', ['name_prefix = "${local.name_prefix}-app-"', 'description = "Application role managed by Terraform"', 'assume_role_policy = data.aws_iam_policy_document.app_assume.json', 'max_session_duration = 3600']);
    if (ec2) h += '\n\n' + R('resource "aws_iam_instance_profile" "app"', ['name_prefix = "${local.name_prefix}-app-"', 'role = aws_iam_role.app.name']);
    if (c.ssm_core && ec2) h += '\n\n' + R('resource "aws_iam_role_policy_attachment" "ssm_core"', ['role = aws_iam_role.app.name', 'policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"']);
    if (x.has('iam_policy')) h += '\n\n' + R('resource "aws_iam_role_policy_attachment" "app_custom"', ['role = aws_iam_role.app.name', 'policy_arn = aws_iam_policy.app.arn']);
    return h;
  },
});
