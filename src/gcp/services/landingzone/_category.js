/* ==========================================================================
   services/landingzone — Resource hierarchy and governance: projects, API
   enablement, folders, organization policies, IAM, budgets, contacts, tags.
   ========================================================================== */

'use strict';

// Folder models for the Landing Zone designer. "workload" maps an environment to the folder its project goes in.
const FOLDER_MODELS = {
  Enterprise: {
    folders: ['Bootstrap', 'Common', 'Network', 'Production', 'Non-production', 'Development'],
    workload: { dev: 'Development', test: 'Non-production', prod: 'Production' }, network: 'Network',
    about: 'Google Cloud enterprise foundations blueprint: a bootstrap folder for the seed and CI/CD projects, a common folder for shared logging and security, a network folder for Shared VPC hosts, and one folder per environment.',
  },
  Standard: {
    folders: ['Platform', 'Workloads', 'Sandbox'],
    workload: { dev: 'Workloads', test: 'Workloads', prod: 'Workloads' }, network: 'Platform',
    about: 'A lighter hierarchy for small teams: platform projects (network, logging, CI), workload projects, and a sandbox folder with relaxed policies for experiments.',
  },
};
const folderList = c => (c.model === 'Custom' ? csv(c.custom) : FOLDER_MODELS[c.model].folders);
// The folder a project of this kind ('workload' or 'network') is placed in, or null.
function folderFor(kind, x) {
  if (!x.has('folders')) return null;
  const c = x.cfgOf('folders'), list = folderList(c), m = FOLDER_MODELS[c.model];
  let name = m ? (kind === 'network' ? m.network : m.workload[x.g.env]) : list[0];
  if (!list.includes(name)) name = list[0];
  return name ? `google_folder.top["${name}"].folder_id` : null;
}

// Organization policy constraints offered by the Org Policy service: label => [constraint, kind].
const ORG_CONSTRAINTS = {
  'Restrict resource locations': ['gcp.resourceLocations', 'locations'],
  'Disable service account key creation': ['iam.disableServiceAccountKeyCreation', 'bool'],
  'Enforce uniform bucket-level access': ['storage.uniformBucketLevelAccess', 'bool'],
  'Enforce public access prevention': ['storage.publicAccessPrevention', 'bool'],
  'Require OS Login': ['compute.requireOsLogin', 'bool'],
  'Require Shielded VM': ['compute.requireShieldedVm', 'bool'],
  'Disable serial port access': ['compute.disableSerialPortAccess', 'bool'],
  'Restrict Cloud SQL public IP': ['sql.restrictPublicIp', 'bool'],
  'Skip default network creation': ['compute.skipDefaultNetworkCreation', 'bool'],
  'Deny VM external IPs': ['compute.vmExternalIpAccess', 'deny'],
};
