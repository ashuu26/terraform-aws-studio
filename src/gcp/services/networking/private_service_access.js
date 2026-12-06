'use strict';

S({
  id: 'private_service_access', name: 'Private Services Access', cat: 'networking', diff: 'Intermediate', file: 'private_service_access',
  res: ['google_compute_global_address', 'google_service_networking_connection'], apis: ['servicenetworking.googleapis.com', 'compute.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/private-services-access',
  deps: ['vpc'], kw: 'private service access peering servicenetworking cloud sql private ip',
  desc: 'Reserves an internal range and peers the VPC with Google\'s service producer network, so Cloud SQL, AlloyDB, Memorystore and Filestore get private IPs.',
  use: 'Required before creating any of those services with a private IP.',
  guide: ['The reserved range must not overlap any subnet or peered network; /16 leaves room for many instances.', 'deletion_policy = "ABANDON" keeps terraform destroy from failing while Google still releases producer resources.'],
  fields: [
    { k: 'address', l: 'Range start address', t: 'text', d: '10.100.0.0' },
    { k: 'prefix', l: 'Prefix length', t: 'number', d: 16 },
  ],
  gen(c, x) {
    x.o('psa_range', '"${google_compute_global_address.psa.address}/${google_compute_global_address.psa.prefix_length}"', 'Range reserved for Google-managed services');
    return [
      R('resource "google_compute_global_address" "psa"', ['name = ' + x.n('psa-range'), x.np(), 'purpose = "VPC_PEERING"', 'address_type = "INTERNAL"', `address = "${c.address}"`, 'prefix_length = ' + (+c.prefix), 'network = ' + x.network()]),
      R('resource "google_service_networking_connection" "psa"', ['network = ' + x.network(), 'service = "servicenetworking.googleapis.com"', 'reserved_peering_ranges = [google_compute_global_address.psa.name]', 'deletion_policy = "ABANDON"']),
    ].join('\n\n');
  },
});
