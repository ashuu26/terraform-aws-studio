'use strict';

S({
  id: 'vpn_gw', name: 'VPN Gateway', cat: 'networking', diff: 'Advanced', file: 'vpn_gateway',
  res: ['azurerm_virtual_network_gateway', 'azurerm_public_ip', 'azurerm_local_network_gateway', 'azurerm_virtual_network_gateway_connection'],
  deps: ['subnet'], kw: 'vpn gateway site-to-site ipsec ike local network gateway hybrid on-premises',
  azdoc: MS + 'vpn-gateway/vpn-gateway-about-vpngateways',
  desc: 'A route-based, zone-redundant VPN gateway with a local network gateway and a site-to-site IPsec connection.',
  use: 'Connect an on-premises network or branch office over an encrypted tunnel.',
  fields: [
    { k: 'sku', l: 'Gateway SKU', t: 'select', o: ['VpnGw1AZ', 'VpnGw2AZ', 'VpnGw3AZ'], d: 'VpnGw1AZ' },
    { k: 'onprem_ip', l: 'On-premises VPN device public IP', t: 'text', d: '203.0.113.10' },
    { k: 'onprem_space', l: 'On-premises address space', t: 'list', d: '192.168.0.0/16' },
  ],
  assume: ['The IPsec shared key is a sensitive input variable with no default. Set TF_VAR_vpn_shared_key from a secret store.', 'Gateway creation takes 30-45 minutes.'],
  guide: ['Shared keys end up in Terraform state: keep state in an encrypted backend with restricted access.'],
  gen(c, x) {
    const h = x.hub();
    const gen = c.sku === 'VpnGw1AZ' ? 'Generation1' : 'Generation2';
    x.v('vpn_onprem_gateway_ip', 'string', 'Public IP of the on-premises VPN device', c.onprem_ip);
    x.v('vpn_onprem_address_space', 'list(string)', 'On-premises address prefixes reachable through the tunnel', csv(c.onprem_space));
    x.v('vpn_shared_key', 'string', 'IPsec pre-shared key. Supply via TF_VAR_vpn_shared_key; never commit it.', undefined, { condition: 'length(var.vpn_shared_key) >= 16', error: 'Use a pre-shared key of at least 16 characters.' }, { sensitive: true });
    const a = x.hubArgs();
    x.o('vpn_gateway_public_ip', 'azurerm_public_ip.vpngw.ip_address', 'Public IP of the VPN gateway (configure it on the on-premises device)');
    return [
      R('resource "azurerm_public_ip" "vpngw"', ['name = ' + x.n('pip', 'vpng'), ...a, 'allocation_method = "Static"', 'sku = "Standard"', 'zones = ["1", "2", "3"]', '', x.tags]),
      R('resource "azurerm_virtual_network_gateway" "main"', ['name = ' + x.n('vpng'), ...a, 'type = "Vpn"', 'vpn_type = "RouteBased"', `sku = "${c.sku}"`, `generation = "${gen}"`, 'active_active = false', 'bgp_enabled = false', '',
        B('ip_configuration', ['name = "vnetGatewayConfig"', 'public_ip_address_id = azurerm_public_ip.vpngw.id', 'private_ip_address_allocation = "Dynamic"', 'subnet_id = ' + x.specialSubnetId('GatewaySubnet')]), '', x.tags]),
      R('resource "azurerm_local_network_gateway" "onprem"', ['name = ' + x.n('lgw', 'onprem'), ...a, 'gateway_address = var.vpn_onprem_gateway_ip', 'address_space = var.vpn_onprem_address_space', '', x.tags]),
      R('resource "azurerm_virtual_network_gateway_connection" "onprem"', ['name = ' + x.n('vcn', 'onprem'), ...a, 'type = "IPsec"', 'virtual_network_gateway_id = azurerm_virtual_network_gateway.main.id', 'local_network_gateway_id = azurerm_local_network_gateway.onprem.id', 'shared_key = var.vpn_shared_key', 'connection_protocol = "IKEv2"', '', x.tags]),
    ].join('\n\n');
  },
});
