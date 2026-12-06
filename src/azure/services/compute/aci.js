'use strict';

S({
  id: 'aci', name: 'Container Instances', cat: 'compute', diff: 'Intermediate', file: 'container_instance',
  res: ['azurerm_container_group'], deps: ['resource_group'], kw: 'aci container instance serverless container group',
  azdoc: MS + 'container-instances/container-instances-overview',
  suggest: c => c.ip === 'Private' ? ['subnet'] : [],
  desc: 'A container group running one container, on a public DNS name or privately in a delegated subnet.',
  use: 'Short-lived jobs, build agents or a quick demo container without a cluster.',
  fields: [
    { k: 'image', l: 'Image', t: 'text', d: 'mcr.microsoft.com/azuredocs/aci-helloworld:latest' },
    { k: 'ip', l: 'IP address', t: 'select', o: ['Public', 'Private'], d: 'Public' },
    { k: 'cpu', l: 'CPU cores', t: 'number', d: 1 },
    { k: 'memory', l: 'Memory (GB)', t: 'number', d: 1.5 },
  ],
  gen(c, x) {
    const pub = c.ip === 'Public';
    x.v('aci_image', 'string', 'Container image', c.image);
    if (pub) x.o('aci_fqdn', 'azurerm_container_group.main.fqdn', 'Public FQDN of the container group');
    x.o('aci_ip_address', 'azurerm_container_group.main.ip_address', 'IP address of the container group');
    return R('resource "azurerm_container_group" "main"', ['name = ' + x.n('ci'), ...x.rgArgs('compute'), 'os_type = "Linux"', 'restart_policy = "Always"', `ip_address_type = "${c.ip}"`,
      pub ? 'dns_name_label = ' + x.uname('ci', 63) : 'subnet_ids = [' + x.subnetId('aci') + ']', '',
      B('container', ['name = "app"', 'image = var.aci_image', `cpu = ${+c.cpu}`, `memory = ${+c.memory}`, '', B('ports', ['port = 80', 'protocol = "TCP"'])]), '',
      x.uai() ? x.identityBlock() : null, x.uai() ? '' : null, x.tags]);
  },
});
