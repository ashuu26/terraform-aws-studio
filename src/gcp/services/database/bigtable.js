'use strict';

S({
  id: 'bigtable', name: 'Bigtable', cat: 'database', diff: 'Advanced', file: 'bigtable',
  res: ['google_bigtable_instance', 'google_bigtable_table', 'data.google_compute_zones'], apis: ['bigtableadmin.googleapis.com', 'bigtable.googleapis.com'],
  gcpdoc: GCP + 'bigtable/docs/overview',
  kw: 'bigtable wide column nosql time series iot hbase',
  desc: 'A Bigtable instance with an autoscaling SSD cluster and a table with one column family.',
  use: 'Very large, low-latency key/value and time-series data (IoT, metrics, personalisation).',
  fields: [
    { k: 'min', l: 'Minimum nodes', t: 'number', d: 1 },
    { k: 'max', l: 'Maximum nodes', t: 'number', d: 3 },
    { k: 'cpu', l: 'CPU target (%)', t: 'number', d: 60 },
  ],
  gen(c, x) {
    x.o('bigtable_instance', 'google_bigtable_instance.main.name', 'Bigtable instance name');
    return [
      R('resource "google_bigtable_instance" "main"', ['name = ' + x.n('bt'), x.p, x.protect(), '',
        B('cluster', ['cluster_id = ' + x.n('bt-c1'), `zone = ${x.zones()}[0]`, 'storage_type = "SSD"', '', B('autoscaling_config', ['min_nodes = ' + (+c.min), 'max_nodes = ' + (+c.max), 'cpu_target = ' + (+c.cpu)])])]),
      R('resource "google_bigtable_table" "events"', ['name = "events"', x.p, 'instance_name = google_bigtable_instance.main.name', 'deletion_protection = var.deletion_protection ? "PROTECTED" : "UNPROTECTED"', '', B('column_family', ['family = "cf"'])]),
    ].join('\n\n');
  },
});
