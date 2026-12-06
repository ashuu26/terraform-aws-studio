'use strict';

S({
  id: 'appgw_waf', name: 'Application Gateway WAF Policy', cat: 'networking', diff: 'Intermediate', file: 'appgw_waf',
  res: ['azurerm_web_application_firewall_policy'], deps: ['appgw'], kw: 'waf web application firewall owasp policy managed rules bot',
  azdoc: MS + 'web-application-firewall/ag/ag-overview',
  desc: 'A WAF policy with managed OWASP or Microsoft default rule sets and bot protection, attached to the Application Gateway.',
  use: 'Block SQL injection, XSS and known bad bots before they reach the app.',
  fields: [
    { k: 'mode', l: 'Mode', t: 'select', o: ['Detection', 'Prevention'], d: 'Prevention', h: 'Start in Detection to tune false positives, then switch to Prevention.' },
    { k: 'ruleset', l: 'Managed rule set', t: 'select', o: ['Microsoft_DefaultRuleSet 2.1', 'OWASP 3.2'], d: 'Microsoft_DefaultRuleSet 2.1' },
  ],
  gen(c, x) {
    const [type, ver] = c.ruleset.split(' ');
    x.o('waf_policy_id', 'azurerm_web_application_firewall_policy.main.id', 'ID of the WAF policy');
    x.v('waf_mode', 'string', 'Detection or Prevention', c.mode, { condition: 'contains(["Detection", "Prevention"], var.waf_mode)', error: 'waf_mode must be Detection or Prevention.' });
    return R('resource "azurerm_web_application_firewall_policy" "main"', ['name = ' + x.n('waf'), ...x.rgArgs('networking'), '',
      B('policy_settings', ['enabled = true', 'mode = var.waf_mode', 'request_body_check = true', 'max_request_body_size_in_kb = 128', 'file_upload_limit_in_mb = 100']), '',
      B('managed_rules', [B('managed_rule_set', [`type = "${type}"`, `version = "${ver}"`]), '', B('managed_rule_set', ['type = "Microsoft_BotManagerRuleSet"', 'version = "1.1"'])]), '', x.tags]);
  },
});
