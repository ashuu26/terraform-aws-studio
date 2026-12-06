'use strict';

S({
  id: 'backup', name: 'AWS Backup', cat: 'backup', diff: 'Intermediate', file: 'backup_vault',
  res: ['aws_backup_vault', 'aws_backup_plan', 'aws_backup_selection', 'aws_backup_vault_lock_configuration', 'aws_backup_vault_policy', 'aws_iam_role', 'aws_iam_role_policy_attachment', 'data.aws_iam_policy_document'],
  kw: 'backup vault plan rule selection retention recovery point restore vault lock disaster recovery',
  desc: 'Centralized backups for supported AWS resources: a vault, a plan with a scheduled rule, a resource selection and the IAM role AWS Backup uses.',
  use: 'Central, policy-driven backups with retention you can audit, for databases, volumes, file systems and buckets.',
  suggest: c => (c.encryption === 'AWS managed key' ? [] : ['kms']),
  fields: [
    { t: 'section', l: 'Backup vault' },
    { k: 'vault_name', l: 'Vault name (after the name prefix)', t: 'text', d: 'vault', h: 'The vault is named local.name_prefix plus this, for example tf-learning-dev-vault.' },
    { k: 'encryption', l: 'Encryption', t: 'select', d: 'Auto', o: ['Auto', 'AWS managed key', 'Customer managed KMS key'], h: 'Auto uses the KMS Key service when it is selected, otherwise the AWS managed key for AWS Backup. A customer managed key without the KMS Key service becomes an input variable.' },
    { k: 'force_destroy', l: 'Let terraform destroy delete recovery points', t: 'bool', d: false, h: 'Handy while learning. Leave it off for real data: without it, a vault that still holds recovery points cannot be deleted.' },
    { k: 'vault_policy', l: 'Deny deleting recovery points (vault access policy)', t: 'bool', d: false, h: 'Adds aws_backup_vault_policy that denies DeleteRecoveryPoint and UpdateRecoveryPointLifecycle to every principal. Lifecycle expiry by AWS Backup still works.' },
    { t: 'section', l: 'Backup plan and rule' },
    { k: 'plan_name', l: 'Plan name (after the name prefix)', t: 'text', d: 'backup-plan' },
    { k: 'rule_name', l: 'Rule name', t: 'text', d: 'daily-backup' },
    { k: 'schedule', l: 'Schedule (cron)', t: 'text', d: 'cron(0 18 * * ? *)', h: 'Evaluated in the time zone below. 18:00 UTC is 02:00 in Kuala Lumpur and Singapore.' },
    { k: 'timezone', l: 'Schedule time zone', t: 'text', d: 'Etc/UTC', h: 'An IANA name such as Asia/Kuala_Lumpur. Sets schedule_expression_timezone.' },
    { k: 'start_window', l: 'Start window (minutes)', t: 'number', d: 60, h: 'At least 60. A job that cannot start in this window is marked EXPIRED.' },
    { k: 'completion_window', l: 'Completion window (minutes)', t: 'number', d: 180, h: 'At least 60 minutes longer than the start window.' },
    { k: 'retention', l: 'Retention (days)', t: 'number', d: 35 },
    { k: 'cold', l: 'Move recovery points to cold storage', t: 'bool', d: false, h: 'Only some resource types support cold storage. Retention must then be at least 90 days longer than the cold storage delay.' },
    { k: 'cold_after', l: 'Cold storage after (days)', t: 'number', d: 30, when: c => c.cold },
    { k: 'continuous', l: 'Enable continuous backup (point-in-time restore)', t: 'bool', d: false, h: 'Supported for RDS, Aurora, S3 and SAP HANA on EC2. Continuous recovery points are kept for 1 to 35 days and cannot move to cold storage.' },
    { k: 'copy_vault_arn', l: 'Copy to another vault (ARN, optional)', t: 'text', d: '', h: 'Cross-Region or cross-account copies need a vault that already exists at the destination. Leave empty for no copy.' },
    { t: 'note', level: 'info', l: 'Restores are not a Terraform resource: you start them on demand from the AWS Backup console, CLI or API. The role created here can be used for restores when "Allow restores" is on.' },
    { t: 'section', l: 'Resource selection' },
    { k: 'selection', l: 'Choose resources', t: 'select', d: 'Selected services and tags', o: ['Selected services and tags', 'By resource tags', 'By resource ARN', 'By resource type'], h: 'Selected services uses the ARNs of the databases, volumes, file systems, instances and buckets selected in this project.' },
    { k: 'tag_key', l: 'Tag key', t: 'text', d: 'Backup', when: bySelTags },
    { k: 'tag_value', l: 'Tag value', t: 'text', d: 'true', when: bySelTags },
    { k: 'types', l: 'Resource types', t: 'multi', d: 'EBS, RDS, DynamoDB', o: Object.keys(BACKUP_TYPE_ARNS), when: c => c.selection === 'By resource type', h: 'Every resource of a ticked type in the Region is backed up, whatever its opt-in setting.' },
    { k: 'role', l: 'IAM backup role', t: 'select', d: 'Create new', o: ['Create new', 'Use existing'] },
    { k: 'restores', l: 'Allow restores with this role', t: 'bool', d: true, when: c => c.role !== 'Use existing', h: 'Attaches AWSBackupServiceRolePolicyForRestores next to the backup policy.' },
    { t: 'section', l: 'Vault Lock' },
    { k: 'lock', l: 'Enable Vault Lock', t: 'bool', d: false },
    { t: 'note', level: 'warn', l: 'Vault Lock can have operational and compliance implications. Review retention requirements before applying. In compliance mode the lock becomes immutable after the grace period: nobody, including the root user, can remove it or shorten retention.', when: onLock },
    { k: 'lock_mode', l: 'Lock mode', t: 'select', d: 'Governance', o: ['Governance', 'Compliance'], when: onLock, h: 'Governance mode omits changeable_for_days, so users with the right permissions can remove the lock.' },
    { k: 'lock_min', l: 'Minimum retention (days)', t: 'number', d: 7, when: onLock },
    { k: 'lock_max', l: 'Maximum retention (days)', t: 'number', d: 365, when: onLock },
    { k: 'lock_changeable', l: 'Changeable for (days)', t: 'number', d: 3, when: c => c.lock && c.lock_mode === 'Compliance', h: 'Grace period before the compliance lock becomes immutable. At least 3 days.' },
  ],
  assume: [
    'Vault and plan names are local.name_prefix plus the names you choose.',
    '"By resource type" uses wildcard ARNs such as arn:aws:rds:*:*:db:*. They include every matching resource in the Region, whatever its opt-in setting.',
    'Tag and service selections only pick up resource types that are opted in under AWS Backup settings for the Region. Those settings are account-wide (aws_backup_region_settings), so this generator does not change them.',
    'S3 backups need versioning on the bucket; the role gets the S3 backup and restore policies when an S3 bucket can be selected.',
  ],
  guide: [
    'Consider encryption with a customer managed AWS KMS key when you need to control and audit key use.',
    'Review backup retention against your legal and business requirements before you pick numbers.',
    'Consider cross-account backup (copy_action to a vault in another account) for resilience against account compromise.',
    'Consider cross-Region backup (copy_action to a vault in another Region) for disaster recovery.',
    'Review Vault Lock before enabling it: compliance mode cannot be undone after the grace period.',
    'Follow least-privilege IAM practices: the AWS managed backup policies are broad, so scope a custom policy for production.',
  ],
  gen(c, x) {
    const createRole = c.role !== 'Use existing';
    const mode = c.selection;
    const byTags = bySelTags(c);
    const targets = backupTargets(x);
    const types = csv(c.types).filter(t => BACKUP_TYPE_ARNS[t]);
    const s3 = mode === 'By resource type' ? types.includes('S3') : x.has('s3');
    const compliance = c.lock && c.lock_mode === 'Compliance';

    x.v('backup_vault_name', 'string', 'Backup vault name, appended to local.name_prefix', c.vault_name, { condition: 'can(regex("^[A-Za-z0-9_-]{1,20}$", var.backup_vault_name))', error: 'backup_vault_name must be 1-20 letters, numbers, hyphens or underscores.' });
    x.v('backup_vault_force_destroy', 'bool', 'Delete all recovery points when the vault is destroyed', c.force_destroy);
    let kms = null;
    if (c.encryption === 'Customer managed KMS key') kms = x.kmsArn() || x.v('backup_kms_key_arn', 'string', 'ARN of an existing customer managed KMS key for the vault (the KMS Key service is not selected)');
    else if (c.encryption === 'Auto') kms = x.kmsArn();
    x.v('backup_plan_name', 'string', 'Backup plan name, appended to local.name_prefix', c.plan_name);
    x.v('backup_rule_name', 'string', 'Name of the scheduled backup rule', c.rule_name);
    x.v('backup_schedule', 'string', 'Backup schedule as an AWS cron expression', c.schedule, { condition: 'can(regex("^cron\\\\(.+\\\\)$", var.backup_schedule))', error: 'backup_schedule must be a cron() expression, for example cron(0 18 * * ? *).' });
    x.v('backup_schedule_timezone', 'string', 'IANA time zone the schedule is written in', c.timezone);
    x.v('backup_start_window_minutes', 'number', 'Minutes a job may wait to start before it is marked EXPIRED', Number(c.start_window), { condition: 'var.backup_start_window_minutes >= 60', error: 'The start window must be at least 60 minutes.' });
    x.v('backup_completion_window_minutes', 'number', 'Minutes a job may run before AWS Backup cancels it', Number(c.completion_window), { condition: 'var.backup_completion_window_minutes >= 120', error: 'The completion window must be at least 120 minutes (60 more than the minimum start window).' });
    x.v('backup_retention_days', 'number', 'Days to keep recovery points', Number(c.retention), { condition: 'var.backup_retention_days >= 1', error: 'Retention must be at least 1 day.' });
    if (c.cold) x.v('backup_cold_storage_after_days', 'number', 'Days before recovery points move to cold storage', Number(c.cold_after), { condition: 'var.backup_cold_storage_after_days >= 1', error: 'Cold storage must start after at least 1 day.' });
    x.v('backup_enable_continuous', 'bool', 'Continuous backup for point-in-time restore (RDS, Aurora, S3, SAP HANA on EC2)', c.continuous);
    if (c.copy_vault_arn) x.v('backup_copy_destination_vault_arn', 'string', 'ARN of the destination vault for copies in another Region or account', c.copy_vault_arn, { condition: 'can(regex("^arn:aws[a-z-]*:backup:", var.backup_copy_destination_vault_arn))', error: 'Use the ARN of an existing backup vault.' });
    if (byTags) {
      x.v('backup_selection_tag_key', 'string', 'Tag key that marks resources for backup', c.tag_key);
      x.v('backup_selection_tag_value', 'string', 'Tag value that marks resources for backup', c.tag_value);
    }
    let resources = null;
    if (mode === 'By resource type') resources = x.v('backup_resource_type_patterns', 'list(string)', 'Wildcard ARN patterns; every matching resource in the Region is backed up', types.map(t => BACKUP_TYPE_ARNS[t]));
    else if (mode === 'By resource ARN') resources = targets.length ? hclList(targets.map(t => t.arn)) : x.v('backup_resource_arns', 'list(string)', 'ARNs of existing resources to back up', []);
    else if (mode === 'Selected services and tags' && targets.length) resources = hclList(targets.map(t => t.arn));
    const roleArn = createRole ? 'aws_iam_role.backup.arn' : x.v('backup_iam_role_arn', 'string', 'ARN of an existing IAM role that AWS Backup can assume');
    if (c.lock) {
      x.v('backup_lock_min_retention_days', 'number', 'Shortest retention a backup rule may set while the vault is locked', Number(c.lock_min), { condition: 'var.backup_lock_min_retention_days >= 1', error: 'Minimum retention must be at least 1 day.' });
      x.v('backup_lock_max_retention_days', 'number', 'Longest retention a backup rule may set while the vault is locked', Number(c.lock_max), { condition: 'var.backup_lock_max_retention_days >= 1 && var.backup_lock_max_retention_days <= 36500', error: 'Maximum retention must be 1 to 36500 days.' });
      if (compliance) x.v('backup_lock_changeable_for_days', 'number', 'Grace period before the compliance-mode lock becomes immutable', Number(c.lock_changeable), { condition: 'var.backup_lock_changeable_for_days >= 3', error: 'changeable_for_days must be at least 3.' });
    }

    x.o('backup_vault_name', 'aws_backup_vault.main.name', 'Name of the backup vault');
    x.o('backup_vault_arn', 'aws_backup_vault.main.arn', 'ARN of the backup vault');
    x.o('backup_plan_id', 'aws_backup_plan.main.id', 'ID of the backup plan');
    x.o('backup_plan_arn', 'aws_backup_plan.main.arn', 'ARN of the backup plan');
    x.o('backup_selection_id', 'aws_backup_selection.main.id', 'ID of the backup selection');
    if (createRole) x.o('backup_iam_role_arn', 'aws_iam_role.backup.arn', 'ARN of the role AWS Backup assumes');

    x.note('Terraform manages the backup configuration, not individual recovery points or restore jobs. Start restores from the AWS Backup console, CLI or API.');
    if (byTags) x.note(`Resources are protected only when they carry the tag ${c.tag_key}=${c.tag_value}${mode === 'Selected services and tags' && targets.length ? ', in addition to the selected services listed in resources' : ''}.`);

    const files = [];
    let vault = R('resource "aws_backup_vault" "main"', [
      'name = "${local.name_prefix}-${var.backup_vault_name}"',
      kms ? 'kms_key_arn = ' + kms : '# No kms_key_arn: AWS Backup encrypts recovery points with its AWS managed key.',
      'force_destroy = var.backup_vault_force_destroy',
    ]);
    if (c.vault_policy) {
      vault += '\n\n' + R('data "aws_iam_policy_document" "backup_vault"', [B('statement', [
        'sid = "DenyRecoveryPointDeletion"', 'effect = "Deny"', 'actions = [\n  "backup:DeleteRecoveryPoint",\n  "backup:UpdateRecoveryPointLifecycle",\n]', 'resources = ["*"]', '',
        B('principals', ['type = "AWS"', 'identifiers = ["*"]']),
      ])]) + '\n\n' + R('resource "aws_backup_vault_policy" "main"', ['backup_vault_name = aws_backup_vault.main.name', 'policy = data.aws_iam_policy_document.backup_vault.json']);
    }
    files.push({ stem: 'backup_vault', title: 'Backup vault', desc: 'The encrypted container that stores recovery points' + (c.vault_policy ? ', and its access policy.' : '.'), body: vault });

    files.push({ stem: 'backup_plan', title: 'Backup plan and rule', desc: 'When backups run, how long recovery points are kept and where copies go.', body: R('resource "aws_backup_plan" "main"', [
      'name = "${local.name_prefix}-${var.backup_plan_name}"', '',
      B('rule', [
        'rule_name = var.backup_rule_name',
        'target_vault_name = aws_backup_vault.main.name',
        'schedule = var.backup_schedule',
        'schedule_expression_timezone = var.backup_schedule_timezone',
        'start_window = var.backup_start_window_minutes',
        'completion_window = var.backup_completion_window_minutes',
        'enable_continuous_backup = var.backup_enable_continuous',
        '',
        B('lifecycle', [c.cold ? 'cold_storage_after = var.backup_cold_storage_after_days' : null, 'delete_after = var.backup_retention_days']),
        c.copy_vault_arn ? '' : null,
        c.copy_vault_arn ? B('copy_action', ['destination_vault_arn = var.backup_copy_destination_vault_arn', '', B('lifecycle', ['delete_after = var.backup_retention_days'])]) : null,
      ]),
    ]) });

    let sel = '';
    if (createRole) {
      const pols = [['backup', 'arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup']];
      if (c.restores) pols.push(['backup_restores', 'arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForRestores']);
      if (s3) pols.push(['backup_s3', 'arn:aws:iam::aws:policy/AWSBackupServiceRolePolicyForS3Backup']);
      if (s3 && c.restores) pols.push(['backup_s3_restore', 'arn:aws:iam::aws:policy/AWSBackupServiceRolePolicyForS3Restore']);
      sel = assumeDoc('backup', 'backup.amazonaws.com')
        + '\n\n' + R('resource "aws_iam_role" "backup"', ['name_prefix = "${local.name_prefix}-backup-"', 'description = "Role AWS Backup assumes to back up' + (c.restores ? ' and restore' : '') + ' resources"', 'assume_role_policy = data.aws_iam_policy_document.backup_assume.json'])
        + pols.map(([n, arn]) => '\n\n' + R(`resource "aws_iam_role_policy_attachment" "${n}"`, ['role = aws_iam_role.backup.name', `policy_arn = "${arn}"`])).join('')
        + '\n\n';
    }
    sel += R('resource "aws_backup_selection" "main"', [
      'name = "${local.name_prefix}-selection"',
      'plan_id = aws_backup_plan.main.id',
      'iam_role_arn = ' + roleArn,
      resources ? 'resources = ' + resources : null,
      byTags ? '' : null,
      byTags ? B('selection_tag', ['type = "STRINGEQUALS"', 'key = var.backup_selection_tag_key', 'value = var.backup_selection_tag_value']) : null,
    ]);
    files.push({ stem: 'backup_selection', title: 'Backup selection and IAM role', desc: 'Which resources the plan protects, and the role AWS Backup assumes to read them.', body: sel });

    if (c.lock) files.push({ stem: 'backup_vault_lock', title: 'Vault Lock', desc: 'Retention limits enforced on the vault (' + (compliance ? 'compliance' : 'governance') + ' mode).', body: R('resource "aws_backup_vault_lock_configuration" "main"', [
      'backup_vault_name = aws_backup_vault.main.name',
      'min_retention_days = var.backup_lock_min_retention_days',
      'max_retention_days = var.backup_lock_max_retention_days',
      compliance ? 'changeable_for_days = var.backup_lock_changeable_for_days' : '# No changeable_for_days, so the lock is in governance mode and can be removed.',
    ]) });
    return files;
  },
});
