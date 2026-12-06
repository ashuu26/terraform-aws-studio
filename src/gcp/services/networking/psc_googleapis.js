'use strict';

S({
  id: 'psc_googleapis', name: 'Private Service Connect for Google APIs', cat: 'networking', diff: 'Advanced', file: 'psc_googleapis',
  res: ['google_compute_global_address', 'google_compute_global_forwarding_rule', 'google_dns_managed_zone', 'google_dns_record_set'], apis: ['compute.googleapis.com', 'dns.googleapis.com', 'servicedirectory.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/private-service-connect',
  deps: ['vpc'], kw: 'psc private service connect googleapis endpoint dns',
  desc: 'An internal endpoint for all Google APIs inside the VPC, with a private googleapis.com zone that resolves every API to it.',
  use: 'Reach Google APIs from on-premises over VPN or Interconnect, or with VPC Service Controls.',
  fields: [{ k: 'ip', l: 'Endpoint IP (outside every subnet)', t: 'text', d: '10.255.255.254' }],
  gen(c, x) {
    x.o('psc_endpoint_ip', 'google_compute_global_address.psc.address', 'Private IP that serves *.googleapis.com');
    return [
      R('resource "google_compute_global_address" "psc"', ['name = ' + x.n('psc-apis'), x.np(), 'purpose = "PRIVATE_SERVICE_CONNECT"', 'address_type = "INTERNAL"', `address = "${c.ip}"`, 'network = ' + x.network()]),
      R('resource "google_compute_global_forwarding_rule" "psc"', [
        '# Endpoint names are 1-20 lowercase letters and digits. An empty scheme marks a PSC endpoint (8.x otherwise defaults to EXTERNAL_MANAGED).',
        'name = "pscgoogleapis"', x.np(), 'target = "all-apis"', 'network = ' + x.network(), 'ip_address = google_compute_global_address.psc.id', 'load_balancing_scheme = ""',
      ]),
      R('resource "google_dns_managed_zone" "googleapis"', ['name = ' + x.n('googleapis'), x.np(), 'dns_name = "googleapis.com."', 'visibility = "private"', '', B('private_visibility_config', [B('networks', ['network_url = ' + x.network()])])]),
      R('resource "google_dns_record_set" "googleapis_a"', ['name = "googleapis.com."', x.np(), 'managed_zone = google_dns_managed_zone.googleapis.name', 'type = "A"', 'ttl = 300', 'rrdatas = [google_compute_global_address.psc.address]']),
      R('resource "google_dns_record_set" "googleapis_wildcard"', ['name = "*.googleapis.com."', x.np(), 'managed_zone = google_dns_managed_zone.googleapis.name', 'type = "CNAME"', 'ttl = 300', 'rrdatas = ["googleapis.com."]']),
    ].join('\n\n');
  },
});
