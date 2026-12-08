'use strict';

S({
  id: 'budget', name: 'Budget Alerts', cat: 'landingzone', diff: 'Beginner', file: 'budget',
  res: ['google_billing_budget', 'data.google_project'], apis: ['billingbudgets.googleapis.com'],
  gcpdoc: GCP + 'billing/docs/how-to/budgets',
  kw: 'budget cost billing alert spend forecast',
  desc: 'A monthly budget on the project that alerts at spend thresholds, including forecasted overspend.',
  use: 'Every project, especially learning ones: an alert at 50% and a forecast alert at 100% catch runaway costs early.',
  assume: ['You hold roles/billing.costsManager or roles/billing.admin on the billing account.', 'The currency must match the billing account currency.'],
  guide: ['A budget only alerts; it never stops spending.'],
  deps: [], suggest: () => ['notification_channel'],
  fields: [
    { k: 'amount', l: 'Monthly amount', t: 'number', d: 100 },
    { k: 'currency', l: 'Currency', t: 'select', o: ['USD', 'EUR', 'GBP', 'INR', 'SGD', 'AUD', 'JPY'], d: 'USD' },
    { k: 'thresholds', l: 'Alert at (fractions of the budget)', t: 'text', d: '0.5, 0.9, 1.0' },
    { k: 'forecast', l: 'Also alert on forecasted spend at 100%', t: 'bool', d: true },
  ],
  gen(c, x) {
    x.v('budget_amount', 'number', 'Monthly budget in the billing account currency', +c.amount, { condition: 'var.budget_amount > 0', error: 'The budget must be positive.' });
    const th = csv(c.thresholds).map(Number).filter(n => n > 0);
    const rules = th.map(t => B('threshold_rules', ['threshold_percent = ' + t]));
    if (c.forecast) rules.push(B('threshold_rules', ['threshold_percent = 1.0', 'spend_basis = "FORECASTED_SPEND"']));
    const ch = x.has('notification_channel');
    x.o('budget_name', 'google_billing_budget.monthly.name', 'Resource name of the budget');
    return R('resource "google_billing_budget" "monthly"', [
      'billing_account = ' + x.billing(), 'display_name = "${local.name_prefix}-monthly"', '',
      B('budget_filter', ['projects = ["projects/${' + x.number() + '}"]']), '',
      B('amount', [B('specified_amount', [`currency_code = "${c.currency}"`, 'units = tostring(var.budget_amount)'])]), '',
      rules, '',
      B('all_updates_rule', [
        ch ? 'monitoring_notification_channels = ' + x.channels() : null,
        '# Billing account administrators and users are emailed too.',
        'disable_default_iam_recipients = false',
      ]),
    ]);
  },
});
