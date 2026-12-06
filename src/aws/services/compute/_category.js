/* Shared helpers for the AWS compute services. Loaded before the service files
   of this category (see manifest.json). */

'use strict';

function amiData(x, instanceType) {
  const arm = /^[a-z]+\d+[a-z]*g[a-z]*\./.test(instanceType || '');
  const arch = arm ? 'arm64' : 'x86_64';
  const name = 'al2023_' + arch;
  x.data(name, R(`data "aws_ami" "${name}"`, [
    'most_recent = true', 'owners = ["amazon"]', '',
    B('filter', ['name = "name"', `values = ["al2023-ami-2023.*-${arch}"]`]), '',
    B('filter', ['name = "virtualization-type"', 'values = ["hvm"]']),
  ]));
  return `data.aws_ami.${name}.id`;
}

function assumeDoc(name, service) {
  return R(`data "aws_iam_policy_document" "${name}_assume"`, [B('statement', [
    'effect = "Allow"', 'actions = ["sts:AssumeRole"]', '',
    B('principals', ['type = "Service"', `identifiers = ["${service}"]`]),
  ])]);
}
