'use strict';

S({
  id: 's3', name: 'S3 Bucket', cat: 'storage', diff: 'Beginner', file: 's3',
  res: ['aws_s3_bucket', 'aws_s3_bucket_public_access_block', 'aws_s3_bucket_ownership_controls'], deps: ['s3_versioning', 's3_encryption'], kw: 's3 bucket object storage',
  desc: 'A bucket with public access fully blocked and ACLs disabled. Versioning, encryption and lifecycle are separate resources.',
  use: 'Static assets, data lakes, backups and logs.',
  fields: [
    { k: 'name', l: 'Bucket name (optional)', t: 'text', d: '', h: 'Globally unique. Leave empty to use bucket_prefix and let AWS add a unique suffix.' },
    { k: 'force_destroy', l: 'Allow destroy when not empty', t: 'bool', d: false },
  ],
  gen(c, x) {
    x.v('s3_bucket_name', 'string', 'Explicit globally unique bucket name. Null uses a generated name', c.name || null);
    x.v('s3_force_destroy', 'bool', 'Delete all objects when the bucket is destroyed', c.force_destroy);
    x.o('s3_bucket_name', 'aws_s3_bucket.main.bucket', 'Name of the S3 bucket');
    x.o('s3_bucket_arn', 'aws_s3_bucket.main.arn', 'ARN of the S3 bucket');
    return R('resource "aws_s3_bucket" "main"', [
      'bucket = var.s3_bucket_name', 'bucket_prefix = var.s3_bucket_name == null ? "${local.name_prefix}-" : null', 'force_destroy = var.s3_force_destroy', '', tags(N('bucket')),
    ]) + '\n\n' + R('resource "aws_s3_bucket_public_access_block" "main"', [
      'bucket = aws_s3_bucket.main.id', '', 'block_public_acls = true', 'block_public_policy = true', 'ignore_public_acls = true', 'restrict_public_buckets = true',
    ]) + '\n\n' + R('resource "aws_s3_bucket_ownership_controls" "main"', ['bucket = aws_s3_bucket.main.id', '', B('rule', ['object_ownership = "BucketOwnerEnforced"'])]);
  },
});
