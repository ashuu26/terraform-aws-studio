/* ==========================================================================
   services/backup — Backup generator: Recovery Services vault, VM and file
   share backup, Backup vault (blob operational backup) and Azure Site
   Recovery for disaster recovery.
   ========================================================================== */

'use strict';

const VM_POLICIES = {
  'Daily-30Days': { freq: 'Daily', daily: 30, weekly: 12, monthly: 12, yearly: 0 },
  'Daily-7Days': { freq: 'Daily', daily: 7, weekly: 0, monthly: 0, yearly: 0 },
  'Weekly-12Weeks': { freq: 'Weekly', daily: 0, weekly: 12, monthly: 12, yearly: 1 },
};

const rsvName = x => x.has('recovery_vault') ? 'azurerm_recovery_services_vault.main.name' : x.v('recovery_vault_name', 'string', 'Name of an existing Recovery Services vault (the vault service is not selected)');

const rsvRg = x => x.has('recovery_vault') ? 'azurerm_recovery_services_vault.main.resource_group_name' : x.rg('backup').name;
