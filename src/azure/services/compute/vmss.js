'use strict';

S({
  id: 'vmss', name: 'Virtual Machine Scale Set', cat: 'compute', diff: 'Intermediate', file: 'vmss',
  res: ['azurerm_linux_virtual_machine_scale_set', 'azurerm_windows_virtual_machine_scale_set', 'azurerm_monitor_autoscale_setting'],
  deps: ['subnet'], kw: 'vmss scale set autoscale uniform instances horizontal',
  azdoc: MS + 'virtual-machine-scale-sets/overview',
  suggest: (c, has) => has('appgw') ? [] : ['lb'],
  desc: 'A zone-spread scale set behind the load balancer or Application Gateway, with CPU-based autoscale.',
  use: 'Stateless web or worker tiers that scale out and in with demand.',
  fields: [
    { k: 'os', l: 'Operating system', t: 'select', o: ['Linux', 'Windows'], d: 'Linux', presets: { Linux: { image: 'Ubuntu 24.04 LTS' }, Windows: { image: 'Windows Server 2022 Azure Edition' } } },
    { k: 'image', l: 'Image', t: 'select', o: Object.keys(VM_IMAGES), d: 'Ubuntu 24.04 LTS' },
    { k: 'sku', l: 'Instance size', t: 'select', o: ['Standard_B2s', 'Standard_D2s_v5', 'Standard_D4s_v5'], d: 'Standard_D2s_v5' },
    { k: 'instances', l: 'Initial instances', t: 'number', d: 2 },
    { k: 'autoscale', l: 'CPU autoscale', t: 'bool', d: true },
    { k: 'min', l: 'Minimum instances', t: 'number', d: 2, when: c => c.autoscale },
    { k: 'max', l: 'Maximum instances', t: 'number', d: 6, when: c => c.autoscale },
  ],
  gen(c, x) {
    const win = c.os === 'Windows';
    win ? winVars(x) : sshVars(x);
    x.v('vmss_sku', 'string', 'Scale set instance size', c.sku);
    x.v('vmss_instances', 'number', 'Initial number of instances', +c.instances);
    const res = win ? 'azurerm_windows_virtual_machine_scale_set' : 'azurerm_linux_virtual_machine_scale_set';
    const ipcfg = ['name = "internal"', 'primary = true', 'subnet_id = ' + x.subnetId('app'),
      x.has('lb') ? 'load_balancer_backend_address_pool_ids = [azurerm_lb_backend_address_pool.main.id]' : null,
      x.has('appgw') ? 'application_gateway_backend_address_pool_ids = [one(azurerm_application_gateway.main.backend_address_pool[*].id)]' : null];
    const parts = [R(`resource "${res}" "main"`, [
      'name = ' + x.n('vmss'), ...x.rgArgs('compute'), 'sku = var.vmss_sku', 'instances = var.vmss_instances', 'zones = ["1", "2", "3"]', 'upgrade_mode = "Manual"', win ? 'computer_name_prefix = "vmss"' : null, '',
      'admin_username = var.admin_username', win ? 'admin_password = var.admin_password' : 'disable_password_authentication = true',
      win ? null : '', win ? null : B('admin_ssh_key', ['username = var.admin_username', 'public_key = var.admin_ssh_public_key']), '',
      'secure_boot_enabled = true', 'vtpm_enabled = true', '',
      imageBlock(c.image), '',
      B('os_disk', ['caching = "ReadWrite"', 'storage_account_type = "Premium_LRS"']), '',
      B('network_interface', ['name = "nic"', 'primary = true', '', B('ip_configuration', ipcfg)]), '',
      B('boot_diagnostics', []), '', x.identityBlock(), '', x.tags,
      c.autoscale ? '' : null, c.autoscale ? '# Autoscale owns the instance count after the first apply.' : null, c.autoscale ? B('lifecycle', ['ignore_changes = [instances]']) : null,
    ])];
    if (c.autoscale) {
      x.v('vmss_min_instances', 'number', 'Autoscale minimum', +c.min);
      x.v('vmss_max_instances', 'number', 'Autoscale maximum', +c.max);
      const rule = (dir, op, thr) => B('rule', [B('metric_trigger', ['metric_name = "Percentage CPU"', `metric_resource_id = ${res}.main.id`, 'time_grain = "PT1M"', 'statistic = "Average"', 'time_window = "PT5M"', 'time_aggregation = "Average"', `operator = "${op}"`, `threshold = ${thr}`]), '', B('scale_action', [`direction = "${dir}"`, 'type = "ChangeCount"', 'value = "1"', 'cooldown = "PT5M"'])]);
      parts.push(R('resource "azurerm_monitor_autoscale_setting" "vmss"', ['name = ' + x.n('autoscale', 'vmss'), ...x.rgArgs('compute'), `target_resource_id = ${res}.main.id`, '',
        B('profile', ['name = "cpu"', '', B('capacity', ['default = var.vmss_instances', 'minimum = var.vmss_min_instances', 'maximum = var.vmss_max_instances']), '', rule('Increase', 'GreaterThan', 75), '', rule('Decrease', 'LessThan', 25)]), '', x.tags]));
    }
    x.o('vmss_id', `${res}.main.id`, 'ID of the scale set');
    return parts.join('\n\n');
  },
});
