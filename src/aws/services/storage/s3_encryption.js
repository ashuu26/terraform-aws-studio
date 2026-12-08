'use strict';

S({
  id: 's3_encryption', name: 'S3 Encryption', cat: 'storage', diff: 'Beginner', file: 's3_encryption',
  res: ['aws_s3_bucket_server_side_encryption_configuration'], deps: ['s3', 'kms'], kw: 's3 encryption sse kms bucket',
  desc: 'Default encryption for new objects: SSE-KMS with a bucket key when KMS is selected, otherwise SSE-S3.',
  use: 'Meeting encryption-at-rest requirements with your own key.',
  gen(c, x) {
    const kms = x.has('kms');
    return R('resource "aws_s3_bucket_server_side_encryption_configuration" "main"', ['bucket = ' + s3Ref(x), '',
      B('rule', [B('apply_server_side_encryption_by_default', kms ? ['sse_algorithm = "aws:kms"', 'kms_master_key_id = aws_kms_key.main.arn'] : ['sse_algorithm = "AES256"']), kms ? '# Bucket keys cut KMS request costs.\nbucket_key_enabled = true' : null])]);
  },
});
