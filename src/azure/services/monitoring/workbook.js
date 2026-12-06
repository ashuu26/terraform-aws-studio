'use strict';

S({
  id: 'workbook', name: 'Azure Monitor Workbook', cat: 'monitoring', diff: 'Intermediate', file: 'workbook',
  res: ['azurerm_application_insights_workbook'], deps: ['log_analytics'], kw: 'workbook dashboard visualization report kql',
  azdoc: MS + 'azure-monitor/visualize/workbooks-overview',
  desc: 'An operations workbook on the Log Analytics workspace, built with jsonencode() so it can reference Terraform values.',
  use: 'A shared, versioned dashboard for the team.',
  gen(c, x) {
    const law = x.lawOrVar();
    x.o('workbook_id', 'azurerm_application_insights_workbook.ops.id', 'ID of the operations workbook');
    const tiles = [
      '{\n      type    = 1\n      name    = "title"\n      content = { json = "## ${local.name_prefix} operations\\nActivity and health for this project." }\n    }',
      '{\n      type = 3\n      name = "operations"\n      content = {\n        version       = "KqlItem/1.0"\n        query         = "AzureActivity | summarize count() by ActivityStatusValue"\n        size          = 0\n        queryType     = 0\n        resourceType  = "microsoft.operationalinsights/workspaces"\n        visualization = "piechart"\n      }\n    }',
    ];
    if (x.has('dcr') && x.vm()) tiles.push('{\n      type = 3\n      name = "vm-cpu"\n      content = {\n        version       = "KqlItem/1.0"\n        query         = "InsightsMetrics | where Namespace == \\"Processor\\" and Name == \\"UtilizationPercentage\\" | summarize avg(Val) by bin(TimeGenerated, 5m), Computer"\n        size          = 0\n        queryType     = 0\n        resourceType  = "microsoft.operationalinsights/workspaces"\n        visualization = "timechart"\n      }\n    }');
    return R('resource "azurerm_application_insights_workbook" "ops"', ['# Workbook names must be GUIDs; uuidv5 gives a stable one.', 'name = uuidv5("url", "https://terraform-studio/${local.name_prefix}/ops-workbook")', ...x.rgArgs('monitoring'), 'display_name = "${local.name_prefix} operations"', `source_id = lower(${law})`, 'category = "workbook"', '',
      `data_json = jsonencode({\n  version = "Notebook/1.0"\n  items = [\n    ${tiles.join(',\n    ')},\n  ]\n  isLocked            = false\n  fallbackResourceIds = [${law}]\n})`, '', x.tags]);
  },
});
