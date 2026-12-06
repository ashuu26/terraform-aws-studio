'use strict';

S({
  id: 'firewall', name: 'Azure Firewall', cat: 'networking', diff: 'Advanced', file: 'firewall',
  res: ['azurerm_firewall', 'azurerm_firewall_policy', 'azurerm_firewall_policy_rule_collection_group', 'azurerm_public_ip'],
  deps: ['subnet'], kw: 'firewall policy egress inspection fqdn threat intelligence hub nva',
  azdoc: MS + 'firewall/overview',
  suggest: () => ['route_table'],
  desc: 'A zone-redundant Azure Firewall with a firewall policy: DNS proxy, a DNS network rule and an FQDN allow-list.',
  use: 'Inspect and allow-list all outbound traffic from spokes in one place.',
  fields: [
    { k: 'tier', l: 'SKU tier', t: 'select', o: ['Standard', 'Premium'], d: 'Standard', h: 'Premium adds TLS inspection and IDPS.' },
    { k: 'fqdns', l: 'Allowed outbound FQDNs', t: 'list', d: '*.ubuntu.com, packages.microsoft.com, *.azure.com, mcr.microsoft.com' },
    { k: 'threat', l: 'Threat intelligence mode', t: 'select', o: ['Alert', 'Deny', 'Off'], d: 'Alert' },
  ],
  gen(c, x) {
    x.v('firewall_allowed_fqdns', 'list(string)', 'FQDNs workloads may reach over HTTP/HTTPS', csv(c.fqdns));
    const src = x.has('hub_spoke') ? 'concat(var.vnet_address_space, values(var.additional_spokes))' : x.vnetSpace();
    if (x.has('hub_spoke') && !x.has('vnet')) x.vnetSpace();
    const a = x.hubArgs();
    x.o('firewall_private_ip', 'azurerm_firewall.main.ip_configuration[0].private_ip_address', 'Private IP of Azure Firewall (next hop for route tables)');
    return [
      R('resource "azurerm_public_ip" "firewall"', ['name = ' + x.n('pip', 'afw'), ...a, 'allocation_method = "Static"', 'sku = "Standard"', 'zones = ["1", "2", "3"]', '', x.tags]),
      R('resource "azurerm_firewall_policy" "main"', ['name = ' + x.n('afwp'), ...a, `sku = "${c.tier}"`, `threat_intelligence_mode = "${c.threat}"`, '', B('dns', ['proxy_enabled = true']), '', x.tags]),
      R('resource "azurerm_firewall_policy_rule_collection_group" "main"', [x.hub().prov, 'name = "rcg-default"', 'firewall_policy_id = azurerm_firewall_policy.main.id', 'priority = 200', '',
        B('network_rule_collection', ['name = "allow-dns"', 'priority = 100', 'action = "Allow"', '', B('rule', ['name = "dns"', 'protocols = ["UDP", "TCP"]', `source_addresses = ${src}`, 'destination_addresses = ["*"]', 'destination_ports = ["53"]'])]), '',
        B('application_rule_collection', ['name = "allow-web"', 'priority = 200', 'action = "Allow"', '', B('rule', ['name = "allowed-fqdns"', `source_addresses = ${src}`, 'destination_fqdns = var.firewall_allowed_fqdns', '', B('protocols', ['type = "Https"', 'port = 443']), '', B('protocols', ['type = "Http"', 'port = 80'])])])]),
      R('resource "azurerm_firewall" "main"', ['name = ' + x.n('afw'), ...a, 'sku_name = "AZFW_VNet"', `sku_tier = "${c.tier}"`, 'firewall_policy_id = azurerm_firewall_policy.main.id', 'zones = ["1", "2", "3"]', '',
        B('ip_configuration', ['name = "ipconfig"', 'subnet_id = ' + x.specialSubnetId('AzureFirewallSubnet'), 'public_ip_address_id = azurerm_public_ip.firewall.id']), '', x.tags]),
    ].join('\n\n');
  },
});
