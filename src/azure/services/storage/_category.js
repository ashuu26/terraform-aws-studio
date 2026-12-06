/* ==========================================================================
   services/storage — Storage generator: storage account with secure
   defaults and data protection, blob containers, file shares, queues,
   tables, lifecycle management and network rules.
   ========================================================================== */

'use strict';

const stAccount = x => x.has('storage_account') ? 'azurerm_storage_account.main.id' : x.v('storage_account_id', 'string', 'Resource ID of an existing storage account (the Storage Account service is not selected)');
