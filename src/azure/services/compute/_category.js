/* ==========================================================================
   services/compute — Compute generator: virtual machines, scale sets,
   managed disks, managed identity, AKS, container registry, container
   instances, container apps, App Service and Azure Functions.
   ========================================================================== */

'use strict';

const VM_IMAGES = {
  'Ubuntu 24.04 LTS': ['Canonical', 'ubuntu-24_04-lts', 'server'],
  'Ubuntu 22.04 LTS': ['Canonical', '0001-com-ubuntu-server-jammy', '22_04-lts-gen2'],
  'Windows Server 2022 Azure Edition': ['MicrosoftWindowsServer', 'WindowsServer', '2022-datacenter-azure-edition'],
  'Windows Server 2025 Azure Edition': ['MicrosoftWindowsServer', 'WindowsServer', '2025-datacenter-azure-edition'],
};

const imageBlock = name => { const [p, o, s] = VM_IMAGES[name]; return B('source_image_reference', [`publisher = "${p}"`, `offer = "${o}"`, `sku = "${s}"`, 'version = "latest"']); };

const sshVars = x => {
  x.v('admin_username', 'string', 'Administrator user name for VMs and scale sets', 'azureuser', { condition: '!contains(["admin", "administrator", "root", "azureadmin"], lower(var.admin_username))', error: 'That user name is reserved by Azure.' });
  x.v('admin_ssh_public_key', 'string', 'SSH public key (contents of ~/.ssh/id_ed25519.pub or id_rsa.pub). Public keys are not secrets; no private key is ever generated.', undefined, { condition: 'can(regex("^(ssh-rsa|ssh-ed25519|ecdsa-sha2-nistp256) ", var.admin_ssh_public_key))', error: 'Provide an OpenSSH public key.' });
};

const winVars = x => {
  x.v('admin_username', 'string', 'Administrator user name for VMs and scale sets', 'azureuser', { condition: '!contains(["admin", "administrator", "root", "azureadmin"], lower(var.admin_username))', error: 'That user name is reserved by Azure.' });
  x.v('admin_password', 'string', 'Windows administrator password. Supply via TF_VAR_admin_password from a secret store; it is never written in code.', undefined, { condition: 'length(var.admin_password) >= 12', error: 'Use at least 12 characters.' }, { sensitive: true });
};
