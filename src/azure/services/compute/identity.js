'use strict';

S({
  id: 'identity', name: 'Managed Identity', cat: 'compute', diff: 'Beginner', file: 'identity',
  res: ['azurerm_user_assigned_identity'], deps: ['resource_group'], kw: 'managed identity user assigned msi entra workload credentials',
  azdoc: 'https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/overview',
  desc: 'A user-assigned managed identity shared by VMs, AKS, apps and containers, so nothing stores credentials.',
  use: 'Let workloads call Key Vault, Storage or SQL with Entra tokens instead of keys.',
  guide: ['Grant the identity the narrowest role at the narrowest scope that works.'],
  gen(c, x) {
    x.o('identity_id', 'azurerm_user_assigned_identity.main.id', 'Resource ID of the managed identity');
    x.o('identity_principal_id', 'azurerm_user_assigned_identity.main.principal_id', 'Principal (object) ID, used in role assignments');
    x.o('identity_client_id', 'azurerm_user_assigned_identity.main.client_id', 'Client ID, used by SDKs to request tokens');
    return R('resource "azurerm_user_assigned_identity" "main"', ['name = ' + x.n('id'), ...x.rgArgs('compute'), '', x.tags]);
  },
});
