'use strict';

S({
  id: 'cloud_armor', name: 'Cloud Armor', cat: 'networking', diff: 'Intermediate', file: 'cloud_armor',
  res: ['google_compute_security_policy'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'armor/docs/cloud-armor-overview',
  deps: ['lb_https'], kw: 'waf ddos security policy rate limit owasp',
  desc: 'A web application firewall policy on the load balancer backends: OWASP SQLi and XSS rules, per-IP rate limiting and adaptive DDoS protection.',
  use: 'Every internet-facing HTTPS load balancer.',
  guide: ['Start new WAF rules in preview mode and read the logs before enforcing them.'],
  fields: [
    { k: 'preview', l: 'WAF rules in preview (log only)', t: 'bool', d: true },
    { k: 'rate', l: 'Requests per minute per IP before throttling', t: 'number', d: 600 },
    { k: 'adaptive', l: 'Adaptive Protection (layer 7 DDoS)', t: 'bool', d: true },
  ],
  gen(c, x) {
    const waf = (prio, set, desc) => B('rule', [`action = "deny(403)"`, 'priority = ' + prio, 'description = ' + hq(desc), 'preview = ' + !!c.preview, B('match', [B('expr', [`expression = "evaluatePreconfiguredWaf('${set}', {'sensitivity': 1})"`])])]);
    x.o('cloud_armor_policy', 'google_compute_security_policy.edge.self_link', 'Cloud Armor policy attached to the load balancer backends');
    x.v('armor_rate_limit_per_minute', 'number', 'Requests per minute from one client IP before Cloud Armor answers 429', +c.rate);
    return R('resource "google_compute_security_policy" "edge"', [
      'name = ' + x.n('edge-policy'), x.p, 'description = "WAF and rate limiting for the external load balancer"', 'type = "CLOUD_ARMOR"', '',
      waf(1000, 'sqli-v33-stable', 'OWASP SQL injection'), '',
      waf(1001, 'xss-v33-stable', 'OWASP cross-site scripting'), '',
      B('rule', ['action = "throttle"', 'priority = 2000', 'description = "Per-IP rate limit"', B('match', ['versioned_expr = "SRC_IPS_V1"', B('config', ['src_ip_ranges = ["*"]'])]),
        B('rate_limit_options', ['conform_action = "allow"', 'exceed_action = "deny(429)"', 'enforce_on_key = "IP"', B('rate_limit_threshold', ['count = var.armor_rate_limit_per_minute', 'interval_sec = 60'])])]), '',
      B('rule', ['action = "allow"', 'priority = 2147483647', 'description = "Default rule"', B('match', ['versioned_expr = "SRC_IPS_V1"', B('config', ['src_ip_ranges = ["*"]'])])]),
      c.adaptive ? '' : null,
      c.adaptive ? B('adaptive_protection_config', [B('layer_7_ddos_defense_config', ['enable = true'])]) : null,
    ]);
  },
});
