'use strict';

S({
  id: 'vpc_endpoint', name: 'VPC Endpoint', cat: 'networking', diff: 'Intermediate', file: 'vpc_endpoint',
  res: ['aws_vpc_endpoint'], deps: ['vpc', 'route_table'], kw: 'vpc endpoint privatelink gateway s3 dynamodb',
  desc: 'A gateway endpoint so private subnets reach S3 or DynamoDB without the internet.',
  use: 'Cutting NAT data charges and keeping S3 traffic on the AWS network.',
  fields: [{ k: 'service', l: 'Gateway service', t: 'select', d: 's3', o: ['s3', 'dynamodb'] }],
  gen(c, x) {
    x.v('vpc_endpoint_service', 'string', 'Gateway endpoint service: s3 or dynamodb', c.service, { condition: 'contains(["s3", "dynamodb"], var.vpc_endpoint_service)', error: 'Gateway endpoints exist only for s3 and dynamodb.' });
    x.o('vpc_endpoint_id', 'aws_vpc_endpoint.gateway.id', 'ID of the gateway VPC endpoint');
    return R('resource "aws_vpc_endpoint" "gateway"', [
      'vpc_id = ' + x.vpcId(),
      'service_name = "com.amazonaws.${var.aws_region}.${var.vpc_endpoint_service}"',
      'vpc_endpoint_type = "Gateway"',
      x.has('route_table') ? 'route_table_ids = [aws_route_table.private.id]' : null,
      '',
      tags(N('endpoint-${var.vpc_endpoint_service}')),
    ]);
  },
});
