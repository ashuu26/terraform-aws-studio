'use strict';

S({
  id: 'aks', name: 'Azure Kubernetes Service', cat: 'compute', diff: 'Advanced', file: 'aks',
  res: ['azurerm_kubernetes_cluster', 'azurerm_kubernetes_cluster_node_pool', 'azurerm_role_assignment'],
  deps: ['subnet', 'identity'], kw: 'aks kubernetes k8s cluster containers node pool cni overlay cilium workload identity',
  azdoc: MS + 'aks/what-is-aks',
  suggest: () => ['acr', 'log_analytics', 'nsg'],
  desc: 'An AKS cluster with Azure CNI Overlay and Cilium, Entra ID RBAC, workload identity, autoscaling node pools and Container Insights.',
  use: 'Run containerised microservices with Kubernetes, without managing the control plane.',
  fields: [
    { k: 'tier', l: 'Pricing tier', t: 'select', o: ['Free', 'Standard'], d: 'Standard', h: 'Standard adds the uptime SLA. Use it for production.' },
    { k: 'version', l: 'Kubernetes version (blank = AKS default)', t: 'text', d: '' },
    { k: 'vm_size', l: 'System pool VM size', t: 'select', o: ['Standard_D2s_v5', 'Standard_D4s_v5', 'Standard_D2as_v5'], d: 'Standard_D4s_v5' },
    { k: 'min', l: 'System pool minimum nodes', t: 'number', d: 2 },
    { k: 'max', l: 'System pool maximum nodes', t: 'number', d: 4 },
    { k: 'user_pool', l: 'Add a user node pool', t: 'bool', d: true },
    { k: 'private', l: 'Private API server', t: 'bool', d: false },
    { k: 'policy', l: 'Azure Policy add-on', t: 'bool', d: true },
  ],
  assume: ['Local accounts are disabled: cluster access uses Microsoft Entra ID and Azure RBAC.', 'Outbound type follows the network: NAT gateway, firewall route table, or the load balancer.'],
  guide: ['Grant cluster access with Azure Kubernetes Service RBAC roles to Entra groups.', 'Use workload identity for pods instead of secrets.'],
  gen(c, x) {
    const u = x.uai();
    const law = x.law();
    const outbound = x.has('nat_gateway') ? 'userAssignedNATGateway' : (x.has('firewall') && x.has('route_table')) ? 'userDefinedRouting' : 'loadBalancer';
    x.v('aks_kubernetes_version', 'string', 'Kubernetes version; null lets AKS pick its current default', c.version || null);
    x.v('aks_system_vm_size', 'string', 'VM size for the system node pool', c.vm_size);
    x.v('aks_system_min_count', 'number', 'Minimum system nodes', +c.min);
    x.v('aks_system_max_count', 'number', 'Maximum system nodes', +c.max);
    const client = x.client();
    const parts = [];
    if (u) parts.push('# With a user-assigned identity, AKS needs Network Contributor on its subnet before the cluster is created.',
      R('resource "azurerm_role_assignment" "aks_network"', [`scope = ${x.subnetId('aks')}`, 'role_definition_name = "Network Contributor"', `principal_id = ${u}.principal_id`, 'principal_type = "ServicePrincipal"']));
    parts.push(R('resource "azurerm_kubernetes_cluster" "main"', [
      'name = ' + x.n('aks'), ...x.rgArgs('compute'), 'dns_prefix = "aks-${local.name_prefix}"', 'kubernetes_version = var.aks_kubernetes_version', `sku_tier = "${c.tier}"`, '',
      'automatic_upgrade_channel = "patch"', 'node_os_upgrade_channel = "NodeImage"', 'oidc_issuer_enabled = true', 'workload_identity_enabled = true', 'local_account_disabled = true', 'role_based_access_control_enabled = true', `azure_policy_enabled = ${c.policy}`, `private_cluster_enabled = ${c.private}`, '',
      B('default_node_pool', ['name = "system"', 'vm_size = var.aks_system_vm_size', 'vnet_subnet_id = ' + x.subnetId('aks'), 'zones = ["1", "2", "3"]', 'auto_scaling_enabled = true', 'min_count = var.aks_system_min_count', 'max_count = var.aks_system_max_count', `only_critical_addons_enabled = ${c.user_pool}`, 'os_sku = "AzureLinux"', 'temporary_name_for_rotation = "systemtmp"', '', B('upgrade_settings', ['max_surge = "10%"'])]), '',
      '# Required in azurerm 5.x. Manual: node pools are the ones declared here, not auto-provisioned (Karpenter).',
      B('node_provisioning_profile', ['mode = "Manual"']), '',
      u ? B('identity', ['type = "UserAssigned"', `identity_ids = [${u}.id]`]) : B('identity', ['type = "SystemAssigned"']), '',
      B('azure_active_directory_role_based_access_control', ['azure_rbac_enabled = true', `tenant_id = ${client}.tenant_id`]), '',
      B('network_profile', ['network_plugin = "azure"', 'network_plugin_mode = "overlay"', 'network_data_plane = "cilium"', 'network_policy = "cilium"', 'pod_cidr = "192.168.0.0/16"', 'service_cidr = "172.16.0.0/16"', 'dns_service_ip = "172.16.0.10"', `outbound_type = "${outbound}"`, 'load_balancer_sku = "standard"']), '',
      law ? B('oms_agent', [`log_analytics_workspace_id = ${law}`, 'msi_auth_for_monitoring_enabled = true']) : null, law ? '' : null,
      x.tags, '', '# The cluster autoscaler changes node_count; Terraform should not fight it.', B('lifecycle', ['ignore_changes = [default_node_pool[0].node_count]']),
      u ? '' : null, u ? 'depends_on = [azurerm_role_assignment.aks_network]' : null,
    ]));
    if (c.user_pool) parts.push(R('resource "azurerm_kubernetes_cluster_node_pool" "user"', ['name = "user"', 'kubernetes_cluster_id = azurerm_kubernetes_cluster.main.id', 'mode = "User"', 'vm_size = var.aks_system_vm_size', 'vnet_subnet_id = ' + x.subnetId('aks'), 'zones = ["1", "2", "3"]', 'auto_scaling_enabled = true', 'min_count = 1', 'max_count = 5', 'os_sku = "AzureLinux"', '', x.tags, '', B('lifecycle', ['ignore_changes = [node_count]'])]));
    if (x.has('acr')) parts.push('# Nodes pull images from ACR with the kubelet identity: no image pull secrets.', R('resource "azurerm_role_assignment" "aks_acr_pull"', ['scope = azurerm_container_registry.main.id', 'role_definition_name = "AcrPull"', 'principal_id = azurerm_kubernetes_cluster.main.kubelet_identity[0].object_id', 'principal_type = "ServicePrincipal"', 'skip_service_principal_aad_check = true']));
    x.o('aks_cluster_id', 'azurerm_kubernetes_cluster.main.id', 'ID of the AKS cluster');
    x.o('aks_cluster_name', 'azurerm_kubernetes_cluster.main.name', 'Name of the AKS cluster');
    x.o('aks_cluster_fqdn', 'azurerm_kubernetes_cluster.main.fqdn', 'FQDN of the AKS API server');
    x.o('aks_oidc_issuer_url', 'azurerm_kubernetes_cluster.main.oidc_issuer_url', 'OIDC issuer URL for workload identity federation');
    return parts.join('\n\n');
  },
});
