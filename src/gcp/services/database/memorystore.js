'use strict';

S({
  id: 'memorystore', name: 'Memorystore for Redis', cat: 'database', diff: 'Intermediate', file: 'memorystore',
  res: ['google_redis_instance'], apis: ['redis.googleapis.com'],
  gcpdoc: GCP + 'memorystore/docs/redis/memorystore-for-redis-overview',
  deps: ['vpc'], suggest: () => ['private_service_access'], kw: 'redis memorystore cache session in-memory',
  desc: 'A private Redis instance with AUTH, in-transit encryption, RDB persistence and a weekly maintenance window.',
  use: 'Caching, sessions and rate limiting for web apps.',
  guide: ['The AUTH string is an attribute of the instance; read it at runtime with gcloud redis instances get-auth-string instead of outputting it.'],
  fields: [
    { k: 'tier', l: 'Tier', t: 'select', o: ['BASIC', 'STANDARD_HA'], d: 'BASIC' },
    { k: 'size', l: 'Memory (GB)', t: 'number', d: 1 },
    { k: 'version', l: 'Version', t: 'select', o: ['REDIS_7_2', 'REDIS_7_0'], d: 'REDIS_7_2' },
  ],
  gen(c, x) {
    const psa = x.psa();
    x.o('redis_host', 'google_redis_instance.main.host', 'Private IP of the Redis instance');
    return R('resource "google_redis_instance" "main"', [
      'name = ' + x.n('redis'), x.p, 'region = var.region', `tier = "${c.tier}"`, 'memory_size_gb = ' + (+c.size), `redis_version = "${c.version}"`, x.protect(), '',
      'authorized_network = ' + x.network(), `connect_mode = "${psa ? 'PRIVATE_SERVICE_ACCESS' : 'DIRECT_PEERING'}"`, '',
      'auth_enabled = true', 'transit_encryption_mode = "SERVER_AUTHENTICATION"', '',
      B('persistence_config', ['persistence_mode = "RDB"', 'rdb_snapshot_period = "TWELVE_HOURS"']), '',
      B('maintenance_policy', [B('weekly_maintenance_window', ['day = "SUNDAY"', B('start_time', ['hours = 3', 'minutes = 0'])])]),
      psa ? '' : null, psa ? `depends_on = [${psa}]` : null,
    ]);
  },
});
