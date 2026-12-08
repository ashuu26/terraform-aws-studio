/* Shared helpers for the AWS database services. Loaded before the service files
   of this category (see manifest.json). */

'use strict';

function rdsService(id, name, engineLocked, resName, extraDesc) {
  const pfx = id;
  const fields = [];
  if (!engineLocked) fields.push({ k: 'engine', l: 'Engine', t: 'select', d: 'postgres', o: ['postgres', 'mysql', 'mariadb', 'sqlserver-ex'] });
  const sql = engineLocked === 'sqlserver-ex';
  fields.push(
    { k: 'class', l: 'Instance class', t: 'select', d: sql ? 'db.t3.small' : 'db.t4g.micro', o: sql ? ['db.t3.small', 'db.t3.medium', 'db.m6i.large'] : ['db.t4g.micro', 'db.t4g.small', 'db.t4g.medium', 'db.m7g.large'] },
    { k: 'storage', l: 'Allocated storage (GB)', t: 'number', d: 20 },
    { k: 'version', l: 'Engine version (optional)', t: 'text', d: '', h: 'Empty uses the RDS default for the engine. Pin a version for production.' },
  );
  if (!sql) fields.push({ k: 'dbname', l: 'Initial database name', t: 'text', d: 'appdb' });
  fields.push(
    { k: 'username', l: 'Master username', t: 'text', d: 'dbadmin' },
    { k: 'multi_az', l: 'Multi-AZ', t: 'bool', d: false, h: sql ? 'SQL Server Express does not support Multi-AZ.' : '' },
    { k: 'backup', l: 'Backup retention (days)', t: 'number', d: 7 },
    { k: 'deletion_protection', l: 'Deletion protection', t: 'bool', d: true, h: 'Turn off before running terraform destroy.' },
  );
  S({
    id, name, cat: 'database', diff: 'Intermediate', file: id,
    res: ['aws_db_instance'], deps: ['vpc', 'subnet', 'dbsg', 'sg', 'kms'], kw: 'rds database sql ' + (engineLocked || 'postgres mysql mariadb sqlserver'),
    desc: extraDesc,
    use: 'Managed relational databases with automated backups and patching.',
    fields,
    assume: ['The master password is never generated: manage_master_user_password stores it in AWS Secrets Manager.', 'skip_final_snapshot is false, so destroy takes a final snapshot.'],
    gen(c, x) {
      const engine = engineLocked || c.engine;
      const isSql = engine.startsWith('sqlserver');
      x.v(`${pfx}_instance_class`, 'string', `Instance class for ${name}`, c.class);
      x.v(`${pfx}_allocated_storage`, 'number', 'Initial storage in GiB', Number(c.storage), { condition: `var.${pfx}_allocated_storage >= 20`, error: 'RDS needs at least 20 GiB of gp3 storage.' });
      x.v(`${pfx}_engine_version`, 'string', 'Engine version. Null uses the RDS default', c.version || null);
      if (!isSql) x.v(`${pfx}_db_name`, 'string', 'Name of the initial database', c.dbname);
      x.v(`${pfx}_username`, 'string', 'Master username (the password is managed in Secrets Manager)', c.username);
      x.v(`${pfx}_multi_az`, 'bool', 'Deploy a synchronous standby in another AZ', isSql && engine === 'sqlserver-ex' ? false : c.multi_az);
      x.v(`${pfx}_backup_retention_days`, 'number', 'Days to keep automated backups', Number(c.backup));
      x.v(`${pfx}_deletion_protection`, 'bool', 'Block deletion of the database', c.deletion_protection);
      const sg = x.has('dbsg') ? 'aws_db_subnet_group.main.name' : x.v('db_subnet_group_name', 'string', 'Name of an existing DB subnet group');
      const kms = x.kmsArn();
      x.o(`${pfx}_address`, `aws_db_instance.${resName}.address`, `Hostname of ${name}`);
      x.o(`${pfx}_port`, `aws_db_instance.${resName}.port`, `Port of ${name}`);
      x.o(`${pfx}_master_secret_arn`, `aws_db_instance.${resName}.master_user_secret[0].secret_arn`, 'Secrets Manager ARN holding the master password');
      return R(`resource "aws_db_instance" "${resName}"`, [
        `identifier = ${N(id.replace(/_/g, '-'))}`,
        `engine = "${engine}"`,
        `engine_version = var.${pfx}_engine_version`,
        `instance_class = var.${pfx}_instance_class`,
        isSql ? 'license_model = "license-included"' : null,
        '',
        `allocated_storage = var.${pfx}_allocated_storage`,
        `max_allocated_storage = var.${pfx}_allocated_storage * 5`,
        'storage_type = "gp3"',
        'storage_encrypted = true',
        kms ? 'kms_key_id = ' + kms : null,
        '',
        isSql ? null : `db_name = var.${pfx}_db_name`,
        `username = var.${pfx}_username`,
        '# No password in code or state: RDS generates it and stores it in Secrets Manager.',
        'manage_master_user_password = true',
        '',
        'db_subnet_group_name = ' + sg,
        x.sgOpt('vpc_security_group_ids'),
        'publicly_accessible = false',
        `multi_az = var.${pfx}_multi_az`,
        '',
        `backup_retention_period = var.${pfx}_backup_retention_days`,
        'copy_tags_to_snapshot = true',
        'auto_minor_version_upgrade = true',
        `deletion_protection = var.${pfx}_deletion_protection`,
        'skip_final_snapshot = false',
        `final_snapshot_identifier = ${N(id.replace(/_/g, '-') + '-final')}`,
        '',
        tags(N(id.replace(/_/g, '-'))),
      ]);
    },
  });
}
