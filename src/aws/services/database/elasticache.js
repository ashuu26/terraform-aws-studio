'use strict';

S({
  id: 'elasticache', name: 'ElastiCache', cat: 'database', diff: 'Intermediate', file: 'elasticache',
  res: ['aws_elasticache_replication_group', 'aws_elasticache_subnet_group'], deps: ['subnet', 'sg', 'kms'], kw: 'elasticache redis valkey cache',
  desc: 'A Valkey or Redis OSS replication group with encryption in transit and at rest.',
  use: 'Sessions, caching and rate limiting in front of a database.',
  fields: [
    { k: 'engine', l: 'Engine', t: 'select', d: 'valkey', o: ['valkey', 'redis'] },
    { k: 'node', l: 'Node type', t: 'select', d: 'cache.t4g.micro', o: ['cache.t4g.micro', 'cache.t4g.small', 'cache.r7g.large'] },
    { k: 'nodes', l: 'Nodes (primary + replicas)', t: 'number', d: 2 },
  ],
  gen(c, x) {
    x.v('elasticache_engine', 'string', 'Cache engine: valkey or redis', c.engine);
    x.v('elasticache_node_type', 'string', 'Cache node type', c.node);
    x.v('elasticache_num_cache_clusters', 'number', 'Number of nodes; more than one enables automatic failover', Number(c.nodes));
    const kms = x.kmsArn();
    x.o('elasticache_primary_endpoint', 'aws_elasticache_replication_group.main.primary_endpoint_address', 'Primary endpoint for writes');
    return R('resource "aws_elasticache_subnet_group" "main"', ['name = "${local.name_prefix}-cache"', 'subnet_ids = ' + x.privateIds()])
      + '\n\n' + R('resource "aws_elasticache_replication_group" "main"', [
        'replication_group_id = "${local.name_prefix}-cache"', 'description = "Application cache managed by Terraform"',
        'engine = var.elasticache_engine', 'node_type = var.elasticache_node_type', 'num_cache_clusters = var.elasticache_num_cache_clusters', 'port = 6379', '',
        'automatic_failover_enabled = var.elasticache_num_cache_clusters > 1', 'multi_az_enabled = var.elasticache_num_cache_clusters > 1', '',
        'subnet_group_name = aws_elasticache_subnet_group.main.name', x.has('sg') ? 'security_group_ids = [aws_security_group.main.id]' : null, '',
        'at_rest_encryption_enabled = true', 'transit_encryption_enabled = true', kms ? 'kms_key_id = ' + kms : null, 'snapshot_retention_limit = 1', '',
        tags(N('cache')),
      ]);
  },
});
