'use strict';

S({
  id: 'app_insights', name: 'Application Insights', cat: 'monitoring', diff: 'Intermediate', file: 'application_insights',
  res: ['azurerm_application_insights'], deps: ['log_analytics'], kw: 'application insights apm telemetry tracing requests opentelemetry',
  azdoc: MS + 'azure-monitor/app/app-insights-overview',
  desc: 'Workspace-based application performance monitoring. Web and function apps get its connection string automatically.',
  use: 'Request rates, failures, dependencies and distributed traces for your code.',
  fields: [{ k: 'type', l: 'Application type', t: 'select', o: ['web', 'other', 'java', 'Node.JS'], d: 'web' }],
  gen(c, x) {
    x.o('app_insights_connection_string', 'azurerm_application_insights.main.connection_string', 'Connection string for SDKs and OpenTelemetry exporters', true);
    return R('resource "azurerm_application_insights" "main"', ['name = ' + x.n('appi'), ...x.rgArgs('monitoring'), `workspace_id = ${x.lawOrVar()}`, `application_type = "${c.type}"`, '', x.tags]);
  },
});
