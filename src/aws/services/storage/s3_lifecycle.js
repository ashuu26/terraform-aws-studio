'use strict';

S({
  id: 's3_lifecycle', name: 'S3 Lifecycle Configuration', cat: 'storage', diff: 'Intermediate', file: 's3_lifecycle',
  res: ['aws_s3_bucket_lifecycle_configuration'], deps: ['s3', 's3_versioning'], kw: 's3 lifecycle glacier transition expiration',
  desc: 'Moves objects to cheaper storage classes over time and cleans up old versions and failed uploads.',
  use: 'Controlling storage cost for logs and archives.',
  fields: [
    { k: 'ia', l: 'Move to Standard-IA after (days)', t: 'number', d: 30 },
    { k: 'glacier', l: 'Move to Glacier Flexible Retrieval after (days)', t: 'number', d: 90 },
    { k: 'expire', l: 'Expire after (days)', t: 'number', d: 365 },
  ],
  gen(c, x) {
    x.v('s3_transition_ia_days', 'number', 'Days before moving objects to STANDARD_IA', Number(c.ia), { condition: 'var.s3_transition_ia_days >= 30', error: 'S3 requires at least 30 days before STANDARD_IA.' });
    x.v('s3_transition_glacier_days', 'number', 'Days before moving objects to GLACIER', Number(c.glacier));
    x.v('s3_expiration_days', 'number', 'Days before objects expire', Number(c.expire));
    return R('resource "aws_s3_bucket_lifecycle_configuration" "main"', ['bucket = ' + s3Ref(x), '',
      B('rule', ['id = "tiering-and-cleanup"', 'status = "Enabled"', '',
        '# An empty filter applies the rule to every object.', 'filter {}', '',
        B('transition', ['days = var.s3_transition_ia_days', 'storage_class = "STANDARD_IA"']), '',
        B('transition', ['days = var.s3_transition_glacier_days', 'storage_class = "GLACIER"']), '',
        B('expiration', ['days = var.s3_expiration_days']), '',
        B('noncurrent_version_expiration', ['noncurrent_days = 30']), '',
        B('abort_incomplete_multipart_upload', ['days_after_initiation = 7']),
      ]),
      x.has('s3_versioning') ? '\n# The provider docs recommend this so versioning is configured first.\ndepends_on = [aws_s3_bucket_versioning.main]' : null,
    ]);
  },
});
