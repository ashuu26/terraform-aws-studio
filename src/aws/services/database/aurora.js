'use strict';

S({
  id: 'aurora', name: 'Aurora', cat: 'database', diff: 'Advanced', file: 'aurora',
  res: ['aws_rds_cluster', 'aws_rds_cluster_instance'], deps: ['vpc', 'subnet', 'dbsg', 'sg', 'kms'], kw: 'aurora rds cluster postgres mysql database',
  desc: 'An Aurora cluster (shared storage) plus writer and reader instances created with count.',
  use: 'High-throughput relational workloads with fast failover and read scaling.',
  fields: [
    { k: 'engine', l: 'Engine', t: 'select', d: 'aurora-postgresql', o: ['aurora-postgresql', 'aurora-mysql'] },
    { k: 'class', l: 'Instance class', t: 'select', d: 'db.t4g.medium', o: ['db.t4g.medium', 'db.r7g.large'] },
    { k: 'count', l: 'Instances (writer + readers)', t: 'number', d: 2 },
    { k: 'dbname', l: 'Initial database name', t: 'text', d: 'appdb' },
    { k: 'username', l: 'Master username', t: 'text', d: 'dbadmin' },
    { k: 'deletion_protection', l: 'Deletion protection', t: 'bool', d: true },
  ],
  assume: ['The password is managed by RDS in Secrets Manager via manage_master_user_password.'],
  gen(c, x) {
    x.v('aurora_instance_class', 'string', 'Instance class for Aurora instances', c.class);
    x.v('aurora_instance_count', 'number', 'Number of instances; the first becomes the writer', Number(c.count), { condition: 'var.aurora_instance_count >= 1', error: 'Aurora needs at least one instance.' });
    x.v('aurora_database_name', 'string', 'Name of the initial database', c.dbname);
    x.v('aurora_master_username', 'string', 'Master username (password managed in Secrets Manager)', c.username);
    x.v('aurora_deletion_protection', 'bool', 'Block deletion of the cluster', c.deletion_protection);
    const sg = x.has('dbsg') ? 'aws_db_subnet_group.main.name' : x.v('db_subnet_group_name', 'string', 'Name of an existing DB subnet group');
    const kms = x.kmsArn();
    x.o('aurora_endpoint', 'aws_rds_cluster.main.endpoint', 'Writer endpoint of the Aurora cluster');
    x.o('aurora_reader_endpoint', 'aws_rds_cluster.main.reader_endpoint', 'Load-balanced reader endpoint');
    return R('resource "aws_rds_cluster" "main"', [
      'cluster_identifier = "${local.name_prefix}-aurora"', `engine = "${c.engine}"`, '',
      'database_name = var.aurora_database_name', 'master_username = var.aurora_master_username', 'manage_master_user_password = true', '',
      'db_subnet_group_name = ' + sg, x.sgOpt('vpc_security_group_ids'), '',
      'storage_encrypted = true', kms ? 'kms_key_id = ' + kms : null, 'backup_retention_period = 7', 'copy_tags_to_snapshot = true',
      'deletion_protection = var.aurora_deletion_protection', 'skip_final_snapshot = false', 'final_snapshot_identifier = "${local.name_prefix}-aurora-final"',
    ]) + '\n\n' + R('resource "aws_rds_cluster_instance" "main"', [
      'count = var.aurora_instance_count', '',
      'identifier = "${local.name_prefix}-aurora-${count.index}"', 'cluster_identifier = aws_rds_cluster.main.id',
      'instance_class = var.aurora_instance_class', 'engine = aws_rds_cluster.main.engine', 'engine_version = aws_rds_cluster.main.engine_version',
      'db_subnet_group_name = aws_rds_cluster.main.db_subnet_group_name', 'publicly_accessible = false',
    ]);
  },
});
