'use strict';

S({
  id: 'frontdoor', name: 'Azure Front Door', cat: 'networking', diff: 'Advanced', file: 'front_door',
  res: ['azurerm_cdn_frontdoor_profile', 'azurerm_cdn_frontdoor_endpoint', 'azurerm_cdn_frontdoor_origin_group', 'azurerm_cdn_frontdoor_origin', 'azurerm_cdn_frontdoor_route', 'azurerm_cdn_frontdoor_firewall_policy', 'azurerm_cdn_frontdoor_security_policy'],
  deps: ['resource_group'], kw: 'front door cdn global edge waf anycast routing',
  azdoc: MS + 'frontdoor/front-door-overview',
  desc: 'A global edge entry point: profile, endpoint, origin group, origin and route, with an optional edge WAF.',
  use: 'Serve a web app worldwide with TLS at the edge, caching and DDoS absorption.',
  fields: [
    { k: 'sku', l: 'Tier', t: 'select', o: ['Standard_AzureFrontDoor', 'Premium_AzureFrontDoor'], d: 'Premium_AzureFrontDoor', h: 'Premium adds managed WAF rules and Private Link origins.' },
    { k: 'waf', l: 'Edge WAF policy', t: 'bool', d: true },
    { k: 'origin', l: 'Origin host when no web app or App Gateway is selected', t: 'text', d: 'www.example.com' },
  ],
  assume: ['The origin is the selected Web App, else the Application Gateway public IP, else the host you enter.'],
  gen(c, x) {
    let host, https = true;
    if (x.has('web_app')) host = 'azurerm_linux_web_app.main.default_hostname';
    else if (x.has('function_app')) host = 'azurerm_function_app_flex_consumption.main.default_hostname';
    else if (x.has('appgw')) { host = 'azurerm_public_ip.appgw.ip_address'; https = false; }
    else host = x.v('frontdoor_origin_host', 'string', 'Host name of the origin Front Door forwards to', c.origin);
    const waf = c.waf;
    const parts = [
      R('resource "azurerm_cdn_frontdoor_profile" "main"', ['name = ' + x.n('afd'), 'resource_group_name = ' + x.rg('networking').name, `sku_name = "${c.sku}"`, 'response_timeout_seconds = 60', '', x.tags]),
      R('resource "azurerm_cdn_frontdoor_endpoint" "main"', ['name = ' + x.n('fde'), 'cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.main.id', '', x.tags]),
      R('resource "azurerm_cdn_frontdoor_origin_group" "main"', ['name = "origins"', 'cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.main.id', 'session_affinity_enabled = false', '',
        B('load_balancing', ['sample_size = 4', 'successful_samples_required = 3']), '',
        B('health_probe', [`protocol = "${https ? 'Https' : 'Http'}"`, 'path = "/"', 'request_type = "HEAD"', 'interval_in_seconds = 100'])]),
      R('resource "azurerm_cdn_frontdoor_origin" "main"', ['name = "primary"', 'cdn_frontdoor_origin_group_id = azurerm_cdn_frontdoor_origin_group.main.id', 'enabled = true', '', `host_name = ${host}`, `origin_host_header = ${host}`, 'http_port = 80', 'https_port = 443', 'priority = 1', 'weight = 1000', `certificate_name_check_enabled = ${https}`]),
      R('resource "azurerm_cdn_frontdoor_route" "main"', ['name = "default"', 'cdn_frontdoor_endpoint_id = azurerm_cdn_frontdoor_endpoint.main.id', 'cdn_frontdoor_origin_group_id = azurerm_cdn_frontdoor_origin_group.main.id', 'cdn_frontdoor_origin_ids = [azurerm_cdn_frontdoor_origin.main.id]', '', 'supported_protocols = ["Http", "Https"]', 'patterns_to_match = ["/*"]', `forwarding_protocol = "${https ? 'HttpsOnly' : 'HttpOnly'}"`, 'https_redirect_enabled = true', 'link_to_default_domain = true']),
    ];
    if (waf) {
      x.v('frontdoor_waf_mode', 'string', 'Detection or Prevention', 'Prevention', { condition: 'contains(["Detection", "Prevention"], var.frontdoor_waf_mode)', error: 'Use Detection or Prevention.' });
      const managed = c.sku === 'Premium_AzureFrontDoor';
      parts.push('# Front Door WAF policy names allow letters and digits only.',
        R('resource "azurerm_cdn_frontdoor_firewall_policy" "main"', ['name = "waf${replace(local.name_prefix, "-", "")}"', 'resource_group_name = ' + x.rg('networking').name, `sku_name = "${c.sku}"`, 'enabled = true', 'mode = var.frontdoor_waf_mode', '',
          managed ? B('managed_rule', ['type = "Microsoft_DefaultRuleSet"', 'version = "2.1"', 'action = "Block"']) : null, managed ? '' : null,
          managed ? B('managed_rule', ['type = "Microsoft_BotManagerRuleSet"', 'version = "1.1"', 'action = "Block"']) : '# Managed rule sets need the Premium tier; add custom_rule blocks for Standard.', '', x.tags]),
        R('resource "azurerm_cdn_frontdoor_security_policy" "main"', ['name = "waf"', 'cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.main.id', '',
          B('security_policies', [B('firewall', ['cdn_frontdoor_firewall_policy_id = azurerm_cdn_frontdoor_firewall_policy.main.id', '', B('association', ['patterns_to_match = ["/*"]', '', B('domain', ['cdn_frontdoor_domain_id = azurerm_cdn_frontdoor_endpoint.main.id'])])])])]));
    }
    x.o('frontdoor_endpoint_hostname', 'azurerm_cdn_frontdoor_endpoint.main.host_name', 'Front Door endpoint host name (*.azurefd.net)');
    return parts.join('\n\n');
  },
});
