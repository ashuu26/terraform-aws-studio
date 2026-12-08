'use strict';

S({
  id: 'cloud_dns', name: 'Cloud DNS', cat: 'networking', diff: 'Intermediate', file: 'cloud_dns',
  res: ['google_dns_managed_zone', 'google_dns_record_set'], apis: ['dns.googleapis.com'],
  gcpdoc: GCP + 'dns/docs/overview',
  kw: 'dns zone record dnssec private public domain',
  desc: 'A public zone with DNSSEC (or a private zone visible to the VPC) and records for the load balancers.',
  use: 'Host your domain on Google Cloud and point it at the load balancer, or name private services inside the VPC.',
  fields: [
    { k: 'domain', l: 'Zone DNS name (ends with a dot)', t: 'text', d: 'example.com.' },
    { k: 'visibility', l: 'Visibility', t: 'select', o: ['public', 'private'], d: 'public' },
    { k: 'record', l: 'Record name for the load balancer', t: 'text', d: 'app' },
  ],
  gen(c, x) {
    const pub = c.visibility === 'public';
    x.v('dns_domain', 'string', 'DNS name of the zone, ending with a dot', c.domain, { condition: 'endswith(var.dns_domain, ".")', error: 'The DNS name must end with a dot, for example example.com.' });
    const out = [R('resource "google_dns_managed_zone" "main"', [
      'name = ' + x.n('zone'), pub ? x.p : x.np(), 'dns_name = var.dns_domain', `visibility = "${c.visibility}"`, '',
      pub ? B('dnssec_config', ['state = "on"']) : B('private_visibility_config', [B('networks', ['network_url = ' + x.network()])]),
    ])];
    const target = pub && x.has('lb_https') ? 'google_compute_global_address.lb.address' : !pub && x.has('lb_internal') ? 'google_compute_forwarding_rule.internal.ip_address' : null;
    if (target) out.push(R('resource "google_dns_record_set" "app"', ['name = "' + c.record + '.${google_dns_managed_zone.main.dns_name}"', pub ? x.p : x.np(), 'managed_zone = google_dns_managed_zone.main.name', 'type = "A"', 'ttl = 300', 'rrdatas = [' + target + ']']));
    if (pub) x.o('dns_name_servers', 'google_dns_managed_zone.main.name_servers', 'Delegate your domain to these name servers at the registrar');
    return out.join('\n\n');
  },
});
