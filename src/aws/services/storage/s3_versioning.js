'use strict';

S({
  id: 's3_versioning', name: 'S3 Bucket Versioning', cat: 'storage', diff: 'Beginner', file: 's3_versioning',
  res: ['aws_s3_bucket_versioning'], deps: ['s3'], kw: 's3 versioning bucket',
  desc: 'Keeps every version of every object so overwrites and deletes can be undone.',
  use: 'Protection against accidental deletion and ransomware-style overwrites.',
  fields: [{ k: 'status', l: 'Status', t: 'select', d: 'Enabled', o: ['Enabled', 'Suspended'] }],
  gen(c, x) {
    x.v('s3_versioning_status', 'string', 'Enabled or Suspended', c.status);
    return R('resource "aws_s3_bucket_versioning" "main"', ['bucket = ' + s3Ref(x), '', B('versioning_configuration', ['status = var.s3_versioning_status'])]);
  },
});
