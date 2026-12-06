'use strict';

S({
  id: 'app_service_plan', name: 'App Service Plan', cat: 'compute', diff: 'Intermediate', file: 'app_service_plan',
  res: ['azurerm_service_plan'], deps: ['resource_group'], kw: 'app service plan server farm sku linux hosting',
  azdoc: MS + 'app-service/overview-hosting-plans',
  desc: 'The Linux compute that web apps run on. Its SKU sets size, instance count and features.',
  use: 'Host one or more web apps on shared, scalable compute.',
  fields: [
    { k: 'sku', l: 'SKU', t: 'select', o: ['B1', 'S1', 'P0v3', 'P1v3', 'P1mv3'], d: 'P0v3', h: 'Premium v3 supports zone redundancy and better price/performance.' },
    { k: 'workers', l: 'Instances', t: 'number', d: 1 },
  ],
  gen(c, x) {
    x.v('app_service_plan_workers', 'number', 'Number of plan instances', +c.workers);
    x.v('app_service_plan_sku', 'string', 'App Service plan SKU', c.sku);
    x.o('app_service_plan_id', 'azurerm_service_plan.main.id', 'ID of the App Service plan');
    return R('resource "azurerm_service_plan" "main"', ['name = ' + x.n('asp'), ...x.rgArgs('compute'), 'os_type = "Linux"', 'sku_name = var.app_service_plan_sku', 'worker_count = var.app_service_plan_workers', '', x.tags]);
  },
});
