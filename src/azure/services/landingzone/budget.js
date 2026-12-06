'use strict';

S({
  id: 'budget', name: 'Cost Governance (Budget)', cat: 'landingzone', diff: 'Intermediate', file: 'budget',
  res: ['azurerm_consumption_budget_subscription', 'azurerm_consumption_budget_resource_group'],
  kw: 'budget cost management finops spend alert governance',
  azdoc: MS + 'cost-management-billing/costs/tutorial-acm-create-budgets',
  desc: 'A monthly budget with actual and forecast alerts to email and, when selected, the action group.',
  use: 'Find out at 80% of the monthly budget, not when the invoice arrives.',
  suggest: () => ['action_group'],
  fields: [
    { k: 'scope', l: 'Budget scope', t: 'select', o: ['Subscription', 'Resource group'], d: 'Subscription' },
    { k: 'amount', l: 'Monthly amount (billing currency)', t: 'number', d: 500 },
    { k: 'emails', l: 'Contact emails', t: 'list', d: 'finops@example.com' },
  ],
  assume: ['The budget starts on the first day of the current month; Azure requires the first of a month.', 'Budgets alert. They never stop or delete resources.'],
  gen(c, x) {
    const d = new Date();
    const start = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01T00:00:00Z`;
    x.v('budget_amount', 'number', 'Monthly budget in the billing currency', +c.amount, { condition: 'var.budget_amount > 0', error: 'budget_amount must be positive.' });
    x.v('budget_start_date', 'string', 'Budget start, the first day of a month in RFC3339', start);
    x.v('budget_contact_emails', 'list(string)', 'Emails that receive budget alerts', csv(c.emails));
    const groups = x.has('action_group') ? 'contact_groups = [azurerm_monitor_action_group.main.id]' : null;
    const sub = c.scope === 'Subscription';
    const body = [
      'name = "budget-${local.name_prefix}"', sub ? `subscription_id = ${x.sub()}.id` : `resource_group_id = ${x.rg('landingzone').id}`, 'amount = var.budget_amount', 'time_grain = "Monthly"', '',
      B('time_period', ['start_date = var.budget_start_date']), '',
      B('notification', ['enabled = true', 'threshold = 80', 'threshold_type = "Actual"', 'operator = "GreaterThan"', 'contact_emails = var.budget_contact_emails', groups]), '',
      B('notification', ['enabled = true', 'threshold = 100', 'threshold_type = "Forecasted"', 'operator = "GreaterThan"', 'contact_emails = var.budget_contact_emails', groups]), '',
      '# Azure normalises the start date; ignoring it avoids a perpetual diff.',
      B('lifecycle', ['ignore_changes = [time_period]']),
    ];
    x.o('budget_id', `${sub ? 'azurerm_consumption_budget_subscription' : 'azurerm_consumption_budget_resource_group'}.main.id`, 'ID of the budget');
    return R(`resource "${sub ? 'azurerm_consumption_budget_subscription' : 'azurerm_consumption_budget_resource_group'}" "main"`, body);
  },
});
