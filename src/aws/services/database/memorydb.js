'use strict';

S({
  id: 'memorydb', name: 'MemoryDB', cat: 'database', diff: 'Advanced', file: 'memorydb',
  res: ['aws_memorydb_cluster', 'aws_memorydb_subnet_group'], deps: ['subnet', 'sg', 'kms'], kw: 'memorydb redis valkey durable in-memory',
  desc: 'A durable in-memory database cluster with TLS, sharding and replicas.',
  use: 'In-memory primary databases where data must survive node failures.',
  fields: [
    { k: 'node', l: 'Node type', t: 'select', d: 'db.t4g.small', o: ['db.t4g.small', 'db.t4g.medium', 'db.r7g.large'] },
    { k: 'shards', l: 'Shards', t: 'number', d: 1 },
    { k: 'replicas', l: 'Replicas per shard', t: 'number', d: 1 },
  ],
  assume: ['Uses the built-in open-access ACL so you can connect while learning. Create users and an ACL before production.'],
  gen(c, x) {
    x.v('memorydb_node_type', 'string', 'MemoryDB node type', c.node);
    x.v('memorydb_num_shards', 'number', 'Number of shards', Number(c.shards));
    x.v('memorydb_replicas_per_shard', 'number', 'Replicas per shard', Number(c.replicas));
    const kms = x.kmsArn();
    x.o('memorydb_endpoint', 'aws_memorydb_cluster.main.cluster_endpoint[0].address', 'Cluster configuration endpoint');
    return R('resource "aws_memorydb_subnet_group" "main"', ['name = "${local.name_prefix}-memorydb"', 'subnet_ids = ' + x.privateIds()])
      + '\n\n' + R('resource "aws_memorydb_cluster" "main"', [
        'name = "${local.name_prefix}-memorydb"', '# Replace with a real ACL before production.', 'acl_name = "open-access"',
        'node_type = var.memorydb_node_type', 'num_shards = var.memorydb_num_shards', 'num_replicas_per_shard = var.memorydb_replicas_per_shard', '',
        'subnet_group_name = aws_memorydb_subnet_group.main.id', x.has('sg') ? 'security_group_ids = [aws_security_group.main.id]' : null,
        'tls_enabled = true', kms ? 'kms_key_arn = ' + kms : null, 'snapshot_retention_limit = 7', '',
        tags(N('memorydb')),
      ]);
  },
});
