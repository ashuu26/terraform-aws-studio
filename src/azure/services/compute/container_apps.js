'use strict';

S({
  id: 'container_apps', name: 'Container Apps', cat: 'compute', diff: 'Intermediate', file: 'container_apps',
  res: ['azurerm_container_app_environment', 'azurerm_container_app'], deps: ['resource_group'], kw: 'container apps aca serverless containers dapr keda revisions',
  azdoc: MS + 'container-apps/overview',
  suggest: () => ['log_analytics'],
  desc: 'A Container Apps environment with a consumption workload profile and one app with HTTP ingress and scale rules.',
  use: 'Serverless microservices and APIs that scale to zero, without running Kubernetes yourself.',
  fields: [
    { k: 'image', l: 'Image', t: 'text', d: 'mcr.microsoft.com/k8se/quickstart:latest' },
    { k: 'port', l: 'Target port', t: 'number', d: 80 },
    { k: 'min', l: 'Minimum replicas', t: 'number', d: 0 },
    { k: 'max', l: 'Maximum replicas', t: 'number', d: 5 },
    { k: 'vnet', l: 'Integrate with the VNet', t: 'bool', d: false },
  ],
  gen(c, x) {
    const law = x.law();
    x.v('containerapp_image', 'string', 'Container image for the app', c.image);
    const u = x.uai();
    const acr = x.has('acr') && u;
    x.o('containerapp_fqdn', 'azurerm_container_app.main.ingress[0].fqdn', 'Public FQDN of the container app');
    return [
      R('resource "azurerm_container_app_environment" "main"', ['name = ' + x.n('cae'), ...x.rgArgs('compute'), law ? `log_analytics_workspace_id = ${law}` : null, law ? 'logs_destination = "log-analytics"' : null,
        c.vnet ? 'infrastructure_subnet_id = ' + x.subnetId('aca') : null, c.vnet ? 'internal_load_balancer_enabled = false' : null, '',
        B('workload_profile', ['name = "Consumption"', 'workload_profile_type = "Consumption"']), '', x.tags]),
      R('resource "azurerm_container_app" "main"', ['name = ' + x.n('ca'), 'container_app_environment_id = azurerm_container_app_environment.main.id', 'resource_group_name = ' + x.rg('compute').name, 'revision_mode = "Single"', 'workload_profile_name = "Consumption"', '',
        B('template', [`min_replicas = ${+c.min}`, `max_replicas = ${+c.max}`, '', B('container', ['name = "app"', 'image = var.containerapp_image', 'cpu = 0.5', 'memory = "1Gi"']), '', B('http_scale_rule', ['name = "http"', 'concurrent_requests = "50"'])]), '',
        B('ingress', ['external_enabled = true', `target_port = ${+c.port}`, '', B('traffic_weight', ['percentage = 100', 'latest_revision = true'])]), '',
        u ? B('identity', ['type = "UserAssigned"', `identity_ids = [${u}.id]`]) : null, u ? '' : null,
        acr ? B('registry', ['server = azurerm_container_registry.main.login_server', `identity = ${u}.id`]) : null, acr ? '' : null, x.tags]),
    ].join('\n\n');
  },
});
