'use strict';

S({
  id: 'managed_disk', name: 'Managed Disks', cat: 'compute', diff: 'Beginner', file: 'managed_disk',
  res: ['azurerm_managed_disk', 'azurerm_virtual_machine_data_disk_attachment'], deps: ['vm'], kw: 'disk managed disk data disk premium ssd attach lun',
  azdoc: MS + 'virtual-machines/managed-disks-overview',
  desc: 'An empty data disk per VM, created in the VM\'s zone and attached at LUN 10.',
  use: 'Keep application data off the OS disk so it survives VM rebuilds.',
  fields: [
    { k: 'size', l: 'Size (GB)', t: 'number', d: 128 },
    { k: 'type', l: 'Storage type', t: 'select', o: ['Premium_LRS', 'PremiumV2_LRS', 'StandardSSD_LRS', 'Premium_ZRS', 'Standard_LRS'], d: 'Premium_LRS' },
  ],
  assume: ['The disk is attached but not formatted or mounted. Do that with cloud-init or a configuration tool.'],
  gen(c, x) {
    x.v('data_disk_size_gb', 'number', 'Size of each data disk in GB', +c.size);
    x.v('data_disk_type', 'string', 'Storage type of the data disks', c.type);
    const vm = x.vm();
    if (!vm) {
      x.o('data_disk_id', 'azurerm_managed_disk.data.id', 'ID of the data disk');
      return R('resource "azurerm_managed_disk" "data"', ['name = ' + x.n('disk', 'data'), ...x.rgArgs('compute'), 'storage_account_type = var.data_disk_type', 'create_option = "Empty"', 'disk_size_gb = var.data_disk_size_gb', '', x.tags]);
    }
    x.o('data_disk_ids', '{ for k, d in azurerm_managed_disk.data : k => d.id }', 'ID of each data disk');
    return [
      R('resource "azurerm_managed_disk" "data"', ['for_each = var.vms', '', 'name = "disk-${local.name_prefix}-${each.key}-data"', ...x.rgArgs('compute'), 'storage_account_type = var.data_disk_type', 'create_option = "Empty"', 'disk_size_gb = var.data_disk_size_gb', '# A disk must be in the same zone as the VM it attaches to.', 'zone = each.value.zone', '', x.tags]),
      R('resource "azurerm_virtual_machine_data_disk_attachment" "data"', ['for_each = azurerm_managed_disk.data', '', 'managed_disk_id = each.value.id', `virtual_machine_id = ${vm.res}[each.key].id`, 'lun = 10', 'caching = "ReadOnly"']),
    ].join('\n\n');
  },
});
