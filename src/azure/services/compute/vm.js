'use strict';

S({
  id: 'vm', name: 'Virtual Machines', cat: 'compute', diff: 'Beginner', file: 'vm',
  res: ['azurerm_linux_virtual_machine', 'azurerm_windows_virtual_machine', 'azurerm_network_interface', 'azurerm_availability_set'],
  deps: ['subnet', 'nsg'], kw: 'vm virtual machine linux windows ubuntu server nic network interface compute iaas trusted launch',
  azdoc: MS + 'virtual-machines/overview',
  suggest: () => ['identity', 'managed_disk', 'vm_backup', 'dcr'],
  desc: 'Linux or Windows VMs with Trusted Launch, a NIC each in the app subnet, managed boot diagnostics and a managed identity.',
  use: 'Lift-and-shift servers, or anything that needs full OS control.',
  fields: [
    { k: 'os', l: 'Operating system', t: 'select', o: ['Linux', 'Windows'], d: 'Linux', presets: { Linux: { image: 'Ubuntu 24.04 LTS' }, Windows: { image: 'Windows Server 2022 Azure Edition' } } },
    { k: 'image', l: 'Image', t: 'select', o: Object.keys(VM_IMAGES), d: 'Ubuntu 24.04 LTS' },
    { k: 'count', l: 'Number of VMs', t: 'number', d: 2 },
    { k: 'name', l: 'VM name prefix', t: 'text', d: 'web', h: 'VMs are named <prefix>-01, <prefix>-02 ... Windows computer names are limited to 15 characters.' },
    { k: 'size', l: 'VM size', t: 'select', o: ['Standard_B2s', 'Standard_B2ms', 'Standard_D2s_v5', 'Standard_D4s_v5', 'Standard_E2s_v5'], d: 'Standard_B2s' },
    { k: 'availability', l: 'Availability', t: 'select', o: ['Availability zones', 'Availability set', 'None'], d: 'Availability zones', h: 'Zones spread VMs across data centres in the region.' },
    { k: 'disk_type', l: 'OS disk type', t: 'select', o: ['Premium_LRS', 'StandardSSD_LRS', 'Premium_ZRS', 'Standard_LRS'], d: 'Premium_LRS' },
    { k: 'disk_size', l: 'OS disk size (GB)', t: 'number', d: 64 },
    { k: 'host_encryption', l: 'Encryption at host', t: 'bool', d: false, h: 'Needs the EncryptionAtHost feature registered on the subscription.' },
  ],
  assume: ['Linux VMs use SSH keys only (password authentication disabled). Windows passwords come from a sensitive variable.', 'Trusted Launch (Secure Boot and vTPM) needs a Generation 2 image; all listed images are Gen2.', 'Patching is AutomaticByPlatform.'],
  guide: ['Reach VMs through Azure Bastion rather than public IPs.', 'Use a managed identity to call Azure APIs from the VM instead of stored credentials.'],
  gen(c, x) {
    const win = c.os === 'Windows';
    win ? winVars(x) : sshVars(x);
    const n = Math.max(1, Math.min(10, +c.count || 1));
    const vms = {};
    for (let i = 1; i <= n; i++) vms[`${c.name}-${String(i).padStart(2, '0')}`] = { zone: c.availability === 'Availability zones' ? String(((i - 1) % 3) + 1) : null };
    x.v('vms', 'map(object({\n  zone = optional(string)\n}))', 'Virtual machines keyed by short name; zone spreads them across availability zones', vms, win ? { condition: 'alltrue([for k in keys(var.vms) : length(k) <= 15])', error: 'Windows computer names are limited to 15 characters.' } : undefined);
    x.v('vm_size', 'string', 'VM size', c.size);
    x.v('vm_os_disk_type', 'string', 'Storage type of the OS disk', c.disk_type);
    x.v('vm_os_disk_size_gb', 'number', 'OS disk size in GB', +c.disk_size);
    const as = c.availability === 'Availability set';
    const res = win ? 'azurerm_windows_virtual_machine' : 'azurerm_linux_virtual_machine';
    const parts = [];
    if (as) parts.push(R('resource "azurerm_availability_set" "main"', ['name = ' + x.n('avail'), ...x.rgArgs('compute'), 'platform_fault_domain_count = 2', 'platform_update_domain_count = 5', 'managed = true', '', x.tags]));
    parts.push(R('resource "azurerm_network_interface" "vm"', ['for_each = var.vms', '', 'name = "nic-${local.name_prefix}-${each.key}"', ...x.rgArgs('compute'), '',
      B('ip_configuration', ['name = "internal"', 'subnet_id = ' + x.subnetId('app'), 'private_ip_address_allocation = "Dynamic"', x.has('public_ip') ? 'public_ip_address_id = azurerm_public_ip.vm[each.key].id' : null]), '', x.tags]));
    const ident = x.identityBlock();
    parts.push(R(`resource "${res}" "main"`, [
      'for_each = var.vms', '', 'name = "vm-${local.name_prefix}-${each.key}"', win ? 'computer_name = each.key' : null, ...x.rgArgs('compute'), 'size = var.vm_size',
      as ? 'availability_set_id = azurerm_availability_set.main.id' : 'zone = each.value.zone', 'network_interface_ids = [azurerm_network_interface.vm[each.key].id]', '',
      'admin_username = var.admin_username', win ? 'admin_password = var.admin_password' : 'disable_password_authentication = true',
      win ? null : '', win ? null : B('admin_ssh_key', ['username = var.admin_username', 'public_key = var.admin_ssh_public_key']), '',
      '# Trusted Launch: Secure Boot and a virtual TPM.', 'secure_boot_enabled = true', 'vtpm_enabled = true', c.host_encryption ? 'encryption_at_host_enabled = true' : null,
      'patch_mode = "AutomaticByPlatform"', 'patch_assessment_mode = "AutomaticByPlatform"', win ? 'hotpatching_enabled = false' : null, '',
      B('os_disk', ['caching = "ReadWrite"', 'storage_account_type = var.vm_os_disk_type', 'disk_size_gb = var.vm_os_disk_size_gb']), '',
      imageBlock(c.image), '',
      '# Managed boot diagnostics: no storage account needed.', B('boot_diagnostics', []), '',
      ident, '', x.tags,
    ]));
    x.o('vm_ids', `{ for k, vm in ${res}.main : k => vm.id }`, 'IDs of the virtual machines');
    x.o('vm_private_ips', '{ for k, nic in azurerm_network_interface.vm : k => nic.private_ip_address }', 'Private IP of each VM');
    if (!x.uai()) x.o('vm_principal_ids', `{ for k, vm in ${res}.main : k => vm.identity[0].principal_id }`, 'System-assigned identity principal ID of each VM');
    return parts.join('\n\n');
  },
});
