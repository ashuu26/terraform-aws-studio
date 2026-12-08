'use strict';

S({
  id: 'dynamodb', name: 'DynamoDB', cat: 'database', diff: 'Beginner', file: 'dynamodb',
  res: ['aws_dynamodb_table'], deps: ['kms'], kw: 'dynamodb nosql table key-value',
  desc: 'An on-demand table with point-in-time recovery. The sort key uses a dynamic block.',
  use: 'Serverless key-value and document workloads.',
  fields: [
    { k: 'name', l: 'Table name', t: 'text', d: 'learning-items' },
    { k: 'hash', l: 'Partition key', t: 'text', d: 'pk' },
    { k: 'range', l: 'Sort key (optional)', t: 'text', d: 'sk' },
    { k: 'deletion_protection', l: 'Deletion protection', t: 'bool', d: true },
  ],
  gen(c, x) {
    x.v('dynamodb_table_name', 'string', 'Name of the DynamoDB table', c.name);
    x.v('dynamodb_hash_key', 'string', 'Partition key attribute name (string type)', c.hash);
    x.v('dynamodb_range_key', 'string', 'Sort key attribute name. Null for a partition-key-only table', c.range || null);
    x.v('dynamodb_deletion_protection', 'bool', 'Block deletion of the table', c.deletion_protection);
    const kms = x.kmsArn();
    x.o('dynamodb_table_name', 'aws_dynamodb_table.main.name', 'Name of the DynamoDB table');
    x.o('dynamodb_table_arn', 'aws_dynamodb_table.main.arn', 'ARN of the DynamoDB table');
    return R('resource "aws_dynamodb_table" "main"', [
      'name = var.dynamodb_table_name', 'billing_mode = "PAY_PER_REQUEST"', 'hash_key = var.dynamodb_hash_key', 'range_key = var.dynamodb_range_key',
      'deletion_protection_enabled = var.dynamodb_deletion_protection', '',
      B('attribute', ['name = var.dynamodb_hash_key', 'type = "S"']), '',
      '# Declare the sort key attribute only when a sort key is set.',
      B('dynamic "attribute"', ['for_each = var.dynamodb_range_key == null ? [] : [var.dynamodb_range_key]', '', B('content', ['name = attribute.value', 'type = "S"'])]), '',
      B('point_in_time_recovery', ['enabled = true']), '',
      B('server_side_encryption', ['enabled = true', kms ? 'kms_key_arn = ' + kms : null]), '',
      tags('var.dynamodb_table_name'),
    ]);
  },
});
