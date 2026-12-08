'use strict';

S({
  id: 'kms', name: 'KMS Key', cat: 'storage', diff: 'Intermediate', file: 'kms',
  res: ['aws_kms_key', 'aws_kms_alias'], kw: 'kms encryption key cmk',
  desc: 'A customer managed key with rotation on. Other services pick it up automatically when selected.',
  use: 'Encrypting S3, EBS, RDS, EFS and more with a key you control and can audit.',
  fields: [{ k: 'window', l: 'Deletion window (days)', t: 'number', d: 30 }],
  gen(c, x) {
    x.v('kms_deletion_window_days', 'number', 'Waiting period before a scheduled key deletion completes', Number(c.window), { condition: 'var.kms_deletion_window_days >= 7 && var.kms_deletion_window_days <= 30', error: 'The KMS deletion window must be 7 to 30 days.' });
    x.o('kms_key_arn', 'aws_kms_key.main.arn', 'ARN of the KMS key');
    // CloudWatch Logs can only use a customer managed key whose key policy allows the Logs service.
    const cw = x.has('cloudwatch') ? x.cfgOf('cloudwatch') : null;
    const logs = cw && cw.log_group && cw.log_kms;
    let h = '';
    if (logs) {
      x.caller();
      h = R('data "aws_iam_policy_document" "kms"', [
        '# Keeps the default behaviour: the account administers the key through IAM.',
        B('statement', ['sid = "AccountAdministration"', 'actions = ["kms:*"]', 'resources = ["*"]', '', B('principals', ['type = "AWS"', 'identifiers = ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]'])]),
        '',
        '# Lets CloudWatch Logs in this Region encrypt log groups in this account.',
        B('statement', ['sid = "AllowCloudWatchLogs"', 'actions = [\n  "kms:Encrypt*",\n  "kms:Decrypt*",\n  "kms:ReEncrypt*",\n  "kms:GenerateDataKey*",\n  "kms:Describe*",\n]', 'resources = ["*"]', '',
          B('principals', ['type = "Service"', 'identifiers = ["logs.${var.aws_region}.amazonaws.com"]']), '',
          B('condition', ['test = "ArnLike"', 'variable = "kms:EncryptionContext:aws:logs:arn"', 'values = ["arn:aws:logs:${var.aws_region}:${data.aws_caller_identity.current.account_id}:log-group:*"]'])]),
      ]) + '\n\n';
    }
    return h + R('resource "aws_kms_key" "main"', ['description = "${local.name_prefix} customer managed key"', 'enable_key_rotation = true', 'deletion_window_in_days = var.kms_deletion_window_days', logs ? 'policy = data.aws_iam_policy_document.kms.json' : null, '', tags(N('cmk'))])
      + '\n\n' + R('resource "aws_kms_alias" "main"', ['name = "alias/${local.name_prefix}"', 'target_key_id = aws_kms_key.main.key_id']);
  },
});
