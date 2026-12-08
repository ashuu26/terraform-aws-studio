/* Shared helpers for the AWS backup services. Loaded before the service files
   of this category (see manifest.json). */

'use strict';

// "By resource type" uses the wildcard ARN patterns from the AWS Backup developer guide.
const BACKUP_TYPE_ARNS = {
  EC2: 'arn:aws:ec2:*:*:instance/*', EBS: 'arn:aws:ec2:*:*:volume/*', RDS: 'arn:aws:rds:*:*:db:*', Aurora: 'arn:aws:rds:*:*:cluster:*',
  DynamoDB: 'arn:aws:dynamodb:*:*:table/*', EFS: 'arn:aws:elasticfilesystem:*:*:file-system/*', S3: 'arn:aws:s3:::*',
};

const RDS_RES = [['rds', 'main'], ['rds_postgres', 'postgres'], ['rds_mysql', 'mysql'], ['rds_sqlserver', 'sqlserver']];

// Selected services AWS Backup can protect, with the reference to their ARN. x only needs has().
function backupTargets(x) {
  const t = [];
  for (const [id, r] of RDS_RES) if (x.has(id)) t.push({ id, type: 'RDS', arn: `aws_db_instance.${r}.arn` });
  if (x.has('aurora')) t.push({ id: 'aurora', type: 'Aurora', arn: 'aws_rds_cluster.main.arn' });
  if (x.has('dynamodb')) t.push({ id: 'dynamodb', type: 'DynamoDB', arn: 'aws_dynamodb_table.main.arn' });
  if (x.has('efs')) t.push({ id: 'efs', type: 'EFS', arn: 'aws_efs_file_system.main.arn' });
  if (x.has('ebs')) t.push({ id: 'ebs', type: 'EBS', arn: 'aws_ebs_volume.data.arn' });
  if (x.has('ec2')) t.push({ id: 'ec2', type: 'EC2', arn: 'aws_instance.main.arn' });
  if (x.has('s3')) t.push({ id: 's3', type: 'S3', arn: 'aws_s3_bucket.main.arn' });
  return t;
}

const hclList = items => items.length ? '[\n' + items.map(a => '  ' + a + ',').join('\n') + '\n]' : '[]';

const onLock = c => c.lock;

const bySelTags = c => c.selection === 'Selected services and tags' || c.selection === 'By resource tags';
