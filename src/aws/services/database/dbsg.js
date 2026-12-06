'use strict';

S({
  id: 'dbsg', name: 'DB Subnet Group', cat: 'database', diff: 'Beginner', file: 'db_subnet_group',
  res: ['aws_db_subnet_group'], deps: ['subnet'], kw: 'rds aurora subnet group database',
  desc: 'Tells RDS and Aurora which private subnets (at least two AZs) they may use.',
  use: 'Required placement for any RDS instance or Aurora cluster in a VPC.',
  gen(c, x) {
    x.o('db_subnet_group_name', 'aws_db_subnet_group.main.name', 'Name of the DB subnet group');
    return R('resource "aws_db_subnet_group" "main"', ['name_prefix = "${local.name_prefix}-"', 'description = "Private subnets for databases"', 'subnet_ids = ' + x.privateIds(), '', tags(N('db-subnets'))]);
  },
});
