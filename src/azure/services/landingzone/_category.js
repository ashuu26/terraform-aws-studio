/* ==========================================================================
   services/landingzone — Landing Zone generator: resource groups, management
   groups, Azure Policy (definitions, initiatives, assignments), RBAC,
   resource locks and cost governance.
   ========================================================================== */

'use strict';

// Built-in Azure Policy definitions, referenced by their fixed GUID names (verified on AzAdvertizer).
const BUILTIN_POLICY = {
  allowed_locations: ['e56962a6-4747-49cd-b67b-bf8b01975c4c', 'Allowed locations'],
  allowed_locations_rg: ['e765b5de-1225-4ba3-bd56-1ac6695af988', 'Allowed locations for resource groups'],
  require_tag_rg: ['96670d01-0a4d-4649-9c89-2d3abc0a5025', 'Require a tag on resource groups'],
  inherit_tag: ['ea3f2387-9b95-492a-a190-fcdc54f7b070', 'Inherit a tag from the resource group if missing'],
  storage_https: ['404c3081-a854-4457-ae30-26a93ef643f9', 'Secure transfer to storage accounts should be enabled'],
  storage_public: ['4fa4b6c0-31ca-4c0d-b10d-24b96f62a751', 'Storage account public access should be disallowed'],
  vm_skus: ['cccc23c7-8427-4f53-ad12-b6a63eb452b3', 'Allowed virtual machine size SKUs'],
  nic_public_ip: ['83a86a26-fd1f-447c-b59d-e51f44264114', 'Network interfaces should not have public IPs'],
};

const MCSB_INITIATIVE = ['1f3afdf9-d0c9-4c3d-847f-89da613e70a8', 'Microsoft cloud security benchmark'];

// Management group hierarchies. Enterprise follows the Azure landing zone (CAF) reference archetypes.
const MG_MODELS = {
  Enterprise: {
    level1: { platform: 'Platform', landingzones: 'Landing Zones', sandbox: 'Sandbox', decommissioned: 'Decommissioned' },
    level2: { management: ['platform', 'Management'], connectivity: ['platform', 'Connectivity'], identity: ['platform', 'Identity'], corp: ['landingzones', 'Corp'], online: ['landingzones', 'Online'] },
  },
  Standard: {
    level1: { prod: 'Production', nonprod: 'Non-Production', sandbox: 'Sandbox' },
    level2: {},
  },
};

const mgKeys = model => [...Object.keys(MG_MODELS[model].level1), ...Object.keys(MG_MODELS[model].level2)];

const mgAddr = (model, key) => MG_MODELS[model].level1[key] ? `azurerm_management_group.level1["${key}"]` : `azurerm_management_group.level2["${key}"]`;
