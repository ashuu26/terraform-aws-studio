'use strict';

S({
  id: 'ddos', name: 'DDoS Protection Plan', cat: 'networking', diff: 'Advanced', file: 'ddos',
  res: ['azurerm_network_ddos_protection_plan'], deps: ['vnet'], kw: 'ddos protection network attack mitigation',
  azdoc: MS + 'ddos-protection/ddos-protection-overview',
  desc: 'Azure DDoS Network Protection plan, enabled on the VNet (and hub).',
  use: 'Adaptive tuning, attack telemetry and cost protection for public IPs in the protected VNets.',
  assume: ['One plan can protect VNets across subscriptions in the tenant; share it rather than creating one per project.'],
  gen(c, x) {
    x.o('ddos_plan_id', 'azurerm_network_ddos_protection_plan.main.id', 'ID of the DDoS protection plan');
    return R('resource "azurerm_network_ddos_protection_plan" "main"', ['name = ' + x.n('ddos'), ...x.hubArgs(), '', x.tags]);
  },
});
