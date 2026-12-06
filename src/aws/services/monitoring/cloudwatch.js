'use strict';

S({
  id: 'cloudwatch', name: 'Amazon CloudWatch', cat: 'monitoring', diff: 'Intermediate', file: 'cloudwatch_log_group',
  res: ['aws_cloudwatch_log_group', 'aws_cloudwatch_log_stream', 'aws_cloudwatch_log_metric_filter', 'aws_cloudwatch_metric_alarm', 'aws_cloudwatch_composite_alarm', 'aws_cloudwatch_dashboard', 'aws_cloudwatch_event_rule', 'aws_cloudwatch_event_target', 'aws_cloudwatch_log_resource_policy', 'aws_sns_topic', 'aws_sns_topic_policy', 'aws_sns_topic_subscription', 'aws_backup_vault_notifications', 'data.aws_iam_policy_document'],
  kw: 'cloudwatch monitoring logs log group metrics alarm dashboard metric filter eventbridge events sns notification observability',
  desc: 'Monitoring, logging, alarms and operational visibility: log groups, metric filters, alarms, a dashboard, EventBridge rules and SNS notifications.',
  use: 'Seeing how your workload behaves, and being told when something breaks, including failed backup jobs.',
  suggest(c, has) {
    const out = [];
    const t = CW_TARGET[c.alarm_target];
    if (c.alarm && t && t.svc && !t.svc.some(has)) out.push(t.svc[0]);
    if (c.log_group && c.log_kms) out.push('kms');
    return out;
  },
  fields: [
    { t: 'section', l: 'Log group' },
    { k: 'log_group', l: 'Create a log group', t: 'bool', d: true },
    { k: 'log_group_name', l: 'Log group name', t: 'text', d: '/aws/terraform/application', when: onLogGroup },
    { k: 'retention', l: 'Retention (days)', t: 'select', d: '30', o: LOG_RETENTION.map(String), when: onLogGroup, h: '0 keeps logs forever. Long retention costs more; keep only what you need.' },
    { k: 'log_class', l: 'Log class', t: 'select', d: 'STANDARD', o: ['STANDARD', 'INFREQUENT_ACCESS'], when: onLogGroup, h: 'Infrequent Access costs less to ingest but does not support metric filters.' },
    { k: 'log_kms', l: 'Encrypt with the KMS Key service', t: 'bool', d: false, when: onLogGroup, h: 'Also adds a key policy statement so CloudWatch Logs in this Region can use the key.' },
    { k: 'log_stream', l: 'Create a log stream', t: 'bool', d: false, when: onLogGroup, h: 'AWS services and the CloudWatch agent create their own streams. Create one only for a writer that expects it to exist.' },
    { k: 'stream_name', l: 'Log stream name', t: 'text', d: 'app', when: c => c.log_group && c.log_stream },
    { t: 'section', l: 'Log metric filter' },
    { k: 'metric_filter', l: 'Turn matching log lines into a metric', t: 'bool', d: true },
    { k: 'filter_pattern', l: 'Filter pattern', t: 'text', d: 'ERROR', when: onFilter },
    { k: 'filter_namespace', l: 'Metric namespace', t: 'text', d: 'Application', when: onFilter },
    { k: 'filter_metric', l: 'Metric name', t: 'text', d: 'ApplicationErrors', when: onFilter },
    { k: 'filter_value', l: 'Metric value per match', t: 'text', d: '1', when: onFilter },
    { k: 'filter_alarm', l: 'Alarm when the pattern matches', t: 'bool', d: true, when: onFilter },
    { t: 'section', l: 'Metric alarm' },
    { k: 'alarm', l: 'Create a metric alarm', t: 'bool', d: true },
    { k: 'alarm_target', l: 'What to watch', t: 'select', d: 'EC2 CPU', o: Object.keys(CW_TARGET), when: onAlarm, h: 'Dimensions reference the selected service directly. When it is not selected they become input variables.',
      presets: {
        'EC2 CPU': { alarm_name: 'high-cpu', statistic: 'Average', threshold: 80, comparison: 'GreaterThanThreshold', alarm_desc: 'EC2 CPU utilization is high' },
        'ALB 5XX errors': { alarm_name: 'alb-5xx', statistic: 'Sum', threshold: 10, comparison: 'GreaterThanThreshold', alarm_desc: 'The load balancer is returning 5XX errors' },
        'RDS CPU': { alarm_name: 'rds-high-cpu', statistic: 'Average', threshold: 80, comparison: 'GreaterThanThreshold', alarm_desc: 'RDS CPU utilization is high' },
        'Lambda errors': { alarm_name: 'lambda-errors', statistic: 'Sum', threshold: 0, comparison: 'GreaterThanThreshold', alarm_desc: 'The Lambda function reported errors' },
        'Custom metric': { alarm_name: 'custom-metric', statistic: 'Average', alarm_desc: 'A custom metric crossed its threshold' },
      } },
    { k: 'alarm_namespace', l: 'Namespace', t: 'text', d: 'Custom/Application', when: onCustom },
    { k: 'alarm_metric', l: 'Metric name', t: 'text', d: 'RequestLatency', when: onCustom },
    { k: 'alarm_dim', l: 'Dimension name (optional)', t: 'text', d: '', when: onCustom, h: 'Its value becomes an input variable, never a hard-coded ID.' },
    { k: 'alarm_name', l: 'Alarm name (after the name prefix)', t: 'text', d: 'high-cpu', when: onAlarm },
    { k: 'statistic', l: 'Statistic', t: 'select', d: 'Average', o: ['Average', 'Sum', 'Minimum', 'Maximum', 'SampleCount'], when: onAlarm, h: 'Use Sum for counts such as 5XX responses and Lambda errors.' },
    { k: 'period', l: 'Period (seconds)', t: 'number', d: 300, when: onAlarm },
    { k: 'eval', l: 'Evaluation periods', t: 'number', d: 2, when: onAlarm },
    { k: 'threshold', l: 'Threshold', t: 'number', d: 80, when: onAlarm },
    { k: 'comparison', l: 'Comparison', t: 'select', d: 'GreaterThanThreshold', o: ['GreaterThanThreshold', 'GreaterThanOrEqualToThreshold', 'LessThanThreshold', 'LessThanOrEqualToThreshold'], when: onAlarm },
    { k: 'missing', l: 'Treat missing data', t: 'select', d: 'notBreaching', o: ['missing', 'ignore', 'breaching', 'notBreaching'], when: onAlarm },
    { k: 'alarm_desc', l: 'Alarm description', t: 'text', d: 'EC2 CPU utilization is high', when: onAlarm },
    { k: 'composite', l: 'Composite alarm that fires when any alarm fires', t: 'bool', d: false, h: 'Generated only when there are at least two metric alarms (the metric alarm plus the metric filter alarm).' },
    { t: 'section', l: 'Dashboard' },
    { k: 'dashboard', l: 'Create a dashboard', t: 'bool', d: true },
    { k: 'dashboard_name', l: 'Dashboard name (after the name prefix)', t: 'text', d: 'monitoring', when: cwOn('dashboard') },
    { k: 'widgets', l: 'Widgets', t: 'multi', d: CW_WIDGETS.join(', '), o: CW_WIDGETS, when: cwOn('dashboard'), h: 'Widgets for services that are not selected are skipped, so the dashboard follows your selection.' },
    { t: 'section', l: 'Notifications and events' },
    { k: 'sns', l: 'SNS topic for alarm and event notifications', t: 'bool', d: true },
    { k: 'email', l: 'Email subscription (optional)', t: 'text', d: '', when: cwOn('sns'), h: 'Becomes var.cloudwatch_alerts_email. AWS emails a confirmation link and nothing is delivered until it is confirmed.' },
    { k: 'ec2_events', l: 'EventBridge rule for EC2 stop and terminate events', t: 'bool', d: false, h: 'Generated when EC2 Instance or Auto Scaling Group is selected.' },
    { t: 'section', l: 'AWS Backup monitoring', when: onBackup },
    { t: 'note', level: 'info', l: 'Select AWS Backup as well to add backup job and vault monitoring here.', when: (c, has) => !has('backup') },
    { k: 'bk_failed', l: 'Backup job failure monitoring', t: 'bool', d: true, when: onBackup, h: 'FAILED, ABORTED and EXPIRED backup jobs in this vault.' },
    { k: 'bk_completed', l: 'Backup job completion monitoring', t: 'bool', d: false, when: onBackup },
    { k: 'bk_vault', l: 'Backup vault monitoring (vault notifications to SNS)', t: 'bool', d: false, when: onBackup, h: 'Restore, copy and recovery point events sent straight from the vault. Needs the SNS topic.' },
    { k: 'bk_eventbridge', l: 'Route backup job events through EventBridge', t: 'bool', d: true, when: onBackup, h: 'Off: job events use vault notifications instead, which need the SNS topic.' },
  ],
  assume: [
    'Alarm dimensions reference the selected EC2 instance, Auto Scaling group, load balancer, database or function. When none is selected, the dimension value becomes an input variable.',
    'EventBridge targets the SNS topic when it is enabled, otherwise a /aws/events/ log group with the resource policy EventBridge needs.',
    'The SNS topic is not KMS-encrypted: publishing from EventBridge, CloudWatch alarms and AWS Backup to an encrypted topic needs extra key policy statements.',
    'EKS widgets read Container Insights metrics, which appear only after the CloudWatch Observability add-on is installed in the cluster.',
  ],
  guide: [
    'Avoid unnecessarily long log retention: it costs money and keeps data you may not need.',
    'Encrypt sensitive logs with a customer managed KMS key where required.',
    'Never log credentials, tokens or other secrets; metric filters and dashboards can expose log content.',
    'Set alarm thresholds from real baselines so alarms stay meaningful, and test that notifications arrive.',
    'Apply least-privilege permissions: the SNS topic policy here only lets the services that publish to it do so.',
  ],
  gen(c, x) {
    const files = [];
    const backup = x.has('backup');
    const sns = !!c.sns;
    const snsArn = 'aws_sns_topic.alerts.arn';
    const alarmActions = sns ? ['', `alarm_actions = [${snsArn}]`, `ok_actions = [${snsArn}]`] : [];
    const alarms = [];

    // ---- log group, stream and metric filter
    let logs = '';
    if (c.log_group) {
      const kms = c.log_kms ? x.kmsArn() : null;
      x.v('cloudwatch_log_group_name', 'string', 'Name of the application log group', c.log_group_name, { condition: 'length(var.cloudwatch_log_group_name) >= 1 && length(var.cloudwatch_log_group_name) <= 512', error: 'Log group names are 1 to 512 characters.' });
      x.v('cloudwatch_log_retention_days', 'number', 'Days to keep log events (0 keeps them forever)', Number(c.retention), { condition: `contains([${LOG_RETENTION.join(', ')}], var.cloudwatch_log_retention_days)`, error: 'Use a retention value CloudWatch Logs supports, such as 7, 14, 30, 90 or 365.' });
      x.v('cloudwatch_log_group_class', 'string', 'STANDARD or INFREQUENT_ACCESS', c.log_class, { condition: 'contains(["STANDARD", "INFREQUENT_ACCESS"], var.cloudwatch_log_group_class)', error: 'cloudwatch_log_group_class must be STANDARD or INFREQUENT_ACCESS.' });
      x.o('cloudwatch_log_group_name', 'aws_cloudwatch_log_group.app.name', 'Name of the application log group');
      x.o('cloudwatch_log_group_arn', 'aws_cloudwatch_log_group.app.arn', 'ARN of the application log group');
      if (c.log_kms && !kms) x.note('Log group encryption was requested but the KMS Key service is not selected, so the log group uses CloudWatch Logs default encryption.');
      logs = R('resource "aws_cloudwatch_log_group" "app"', [
        'name = var.cloudwatch_log_group_name',
        'retention_in_days = var.cloudwatch_log_retention_days',
        'log_group_class = var.cloudwatch_log_group_class',
        kms ? 'kms_key_id = ' + kms : null,
      ]);
      if (c.log_stream) {
        x.v('cloudwatch_log_stream_name', 'string', 'Name of the log stream', c.stream_name, { condition: '!strcontains(var.cloudwatch_log_stream_name, ":")', error: 'Log stream names cannot contain a colon.' });
        logs += '\n\n' + R('resource "aws_cloudwatch_log_stream" "app"', ['name = var.cloudwatch_log_stream_name', 'log_group_name = aws_cloudwatch_log_group.app.name']);
      }
    }
    if (c.metric_filter) {
      const lg = c.log_group ? 'aws_cloudwatch_log_group.app.name' : x.v('cloudwatch_filter_log_group_name', 'string', 'Existing log group the metric filter reads (no log group is created here)');
      x.v('cloudwatch_filter_pattern', 'string', 'CloudWatch Logs filter pattern', c.filter_pattern);
      x.v('cloudwatch_filter_metric_namespace', 'string', 'Namespace the filter publishes its metric to', c.filter_namespace);
      x.v('cloudwatch_filter_metric_name', 'string', 'Name of the metric the filter publishes', c.filter_metric);
      x.v('cloudwatch_filter_metric_value', 'string', 'Value published for each matching log event', String(c.filter_value));
      logs += (logs ? '\n\n' : '') + R('resource "aws_cloudwatch_log_metric_filter" "app_errors"', [
        'name = "${local.name_prefix}-application-errors"',
        'log_group_name = ' + lg,
        'pattern = var.cloudwatch_filter_pattern',
        '',
        '# default_value = "0" publishes 0 when nothing matches, which keeps the metric continuous for alarms.',
        B('metric_transformation', ['name = var.cloudwatch_filter_metric_name', 'namespace = var.cloudwatch_filter_metric_namespace', 'value = var.cloudwatch_filter_metric_value', 'default_value = "0"']),
      ]);
    }
    if (logs) files.push({ stem: 'cloudwatch_log_group', title: 'Logs', desc: 'Where application logs go, and the metric filter that counts matching lines.', body: logs });

    // ---- metric alarms
    let alarmTxt = '';
    if (c.alarm) {
      const t = CW_TARGET[c.alarm_target] || CW_TARGET['EC2 CPU'];
      let ns, metric, dim = null;
      if (t.kind) {
        ns = hq(t.ns); metric = hq(t.metric);
        dim = cwDims(t.kind, x) || [t.dim, x.v(t.v, 'string', t.vd)];
      } else {
        ns = x.v('cloudwatch_alarm_namespace', 'string', 'Namespace of the custom metric', c.alarm_namespace);
        metric = x.v('cloudwatch_alarm_metric_name', 'string', 'Name of the custom metric', c.alarm_metric);
        if (c.alarm_dim) dim = [c.alarm_dim, x.v('cloudwatch_alarm_dimension_value', 'string', `Value of the ${c.alarm_dim} dimension`)];
      }
      x.v('cloudwatch_alarm_name', 'string', 'Alarm name, appended to local.name_prefix', c.alarm_name);
      x.v('cloudwatch_alarm_description', 'string', 'Description shown with the alarm', c.alarm_desc);
      x.v('cloudwatch_alarm_statistic', 'string', 'Average, Sum, Minimum, Maximum or SampleCount', c.statistic, { condition: 'contains(["Average", "Sum", "Minimum", "Maximum", "SampleCount"], var.cloudwatch_alarm_statistic)', error: 'Use Average, Sum, Minimum, Maximum or SampleCount.' });
      x.v('cloudwatch_alarm_period', 'number', 'Seconds in each evaluation period', Number(c.period), { condition: 'contains([10, 20, 30], var.cloudwatch_alarm_period) || var.cloudwatch_alarm_period % 60 == 0', error: 'The period must be 10, 20, 30 or a multiple of 60 seconds.' });
      x.v('cloudwatch_alarm_evaluation_periods', 'number', 'Periods compared with the threshold before the alarm changes state', Number(c.eval), { condition: 'var.cloudwatch_alarm_evaluation_periods >= 1', error: 'Evaluate at least 1 period.' });
      x.v('cloudwatch_alarm_threshold', 'number', 'Value the statistic is compared with', Number(c.threshold));
      x.v('cloudwatch_alarm_comparison_operator', 'string', 'How the statistic is compared with the threshold', c.comparison, { condition: 'contains(["GreaterThanThreshold", "GreaterThanOrEqualToThreshold", "LessThanThreshold", "LessThanOrEqualToThreshold"], var.cloudwatch_alarm_comparison_operator)', error: 'Use one of the four static threshold comparison operators.' });
      x.v('cloudwatch_alarm_treat_missing_data', 'string', 'missing, ignore, breaching or notBreaching', c.missing, { condition: 'contains(["missing", "ignore", "breaching", "notBreaching"], var.cloudwatch_alarm_treat_missing_data)', error: 'Use missing, ignore, breaching or notBreaching.' });
      const key = dim && (/^[A-Za-z_][\w-]*$/.test(dim[0]) ? dim[0] : hq(dim[0]));
      alarms.push(`aws_cloudwatch_metric_alarm.${t.res}`);
      x.o('cloudwatch_alarm_arn', `aws_cloudwatch_metric_alarm.${t.res}.arn`, 'ARN of the metric alarm');
      alarmTxt = R(`resource "aws_cloudwatch_metric_alarm" "${t.res}"`, [
        'alarm_name = "${local.name_prefix}-${var.cloudwatch_alarm_name}"',
        'alarm_description = var.cloudwatch_alarm_description',
        'namespace = ' + ns,
        'metric_name = ' + metric,
        'statistic = var.cloudwatch_alarm_statistic',
        'period = var.cloudwatch_alarm_period',
        'evaluation_periods = var.cloudwatch_alarm_evaluation_periods',
        'threshold = var.cloudwatch_alarm_threshold',
        'comparison_operator = var.cloudwatch_alarm_comparison_operator',
        'treat_missing_data = var.cloudwatch_alarm_treat_missing_data',
        dim ? '' : null,
        dim ? `dimensions = {\n  ${key} = ${dim[1]}\n}` : null,
        ...alarmActions,
      ]);
    }
    if (c.metric_filter && c.filter_alarm) {
      alarms.push('aws_cloudwatch_metric_alarm.app_errors');
      x.o('cloudwatch_app_errors_alarm_arn', 'aws_cloudwatch_metric_alarm.app_errors.arn', 'ARN of the alarm on the metric filter');
      alarmTxt += (alarmTxt ? '\n\n' : '') + R('resource "aws_cloudwatch_metric_alarm" "app_errors"', [
        'alarm_name = "${local.name_prefix}-application-errors"',
        'alarm_description = "Log events matched the metric filter pattern"',
        'namespace = var.cloudwatch_filter_metric_namespace',
        'metric_name = var.cloudwatch_filter_metric_name',
        'statistic = "Sum"',
        'period = 300',
        'evaluation_periods = 1',
        'threshold = 1',
        'comparison_operator = "GreaterThanOrEqualToThreshold"',
        'treat_missing_data = "notBreaching"',
        '# Metric filters publish without dimensions, so this alarm has none.',
        ...alarmActions,
      ]);
    }
    if (c.composite && alarms.length >= 2) {
      x.o('cloudwatch_composite_alarm_arn', 'aws_cloudwatch_composite_alarm.any.arn', 'ARN of the composite alarm');
      alarmTxt += '\n\n' + R('resource "aws_cloudwatch_composite_alarm" "any"', [
        'alarm_name = "${local.name_prefix}-any-alarm"',
        'alarm_description = "In ALARM when any of the metric alarms is in ALARM"',
        'alarm_rule = ' + hq(alarms.map(a => 'ALARM(${' + a + '.alarm_name})').join(' OR ')).replace(/\$\$\{/g, '${'),
        ...alarmActions,
      ]);
    } else if (c.composite) x.note('The composite alarm needs at least two metric alarms, so it was not generated. Turn on both the metric alarm and the metric filter alarm.');
    if (alarmTxt) files.push({ stem: 'cloudwatch_alarm', title: 'Alarms', desc: 'Alarms that watch metrics and notify the SNS topic when they change state.', body: alarmTxt });

    // ---- dashboard
    if (c.dashboard) {
      const want = new Set(csv(c.widgets));
      const m = (ns, metric, d) => '[' + [hq(ns), hq(metric), ...(d ? [hq(d[0]), d[1]] : [])].join(', ') + ']';
      const search = (id, metric, label) => `[{ expression = ${hq(`SEARCH(' Namespace="AWS/Backup" MetricName="${metric}" ', 'Sum')`)}, id = "${id}", label = "${label}" }]`;
      const d = k => cwDims(k, x);
      const W = {
        'EC2 CPU': () => d('ec2') && ['EC2 CPU utilization (%)', 'Average', [m('AWS/EC2', 'CPUUtilization', d('ec2'))]],
        'EC2 Network': () => d('ec2') && ['EC2 network (bytes)', 'Sum', [m('AWS/EC2', 'NetworkIn', d('ec2')), m('AWS/EC2', 'NetworkOut', d('ec2'))]],
        'ALB Requests': () => d('alb') && ['ALB requests', 'Sum', [m('AWS/ApplicationELB', 'RequestCount', d('alb'))]],
        'ALB 5XX': () => d('alb') && ['ALB 5XX errors', 'Sum', [m('AWS/ApplicationELB', 'HTTPCode_ELB_5XX_Count', d('alb'))]],
        'RDS CPU': () => d('rds') && ['RDS CPU utilization (%)', 'Average', [m('AWS/RDS', 'CPUUtilization', d('rds'))]],
        'RDS Connections': () => d('rds') && ['RDS connections', 'Average', [m('AWS/RDS', 'DatabaseConnections', d('rds'))]],
        'Lambda Invocations': () => d('lambda') && ['Lambda invocations', 'Sum', [m('AWS/Lambda', 'Invocations', d('lambda'))]],
        'Lambda Errors': () => d('lambda') && ['Lambda errors', 'Sum', [m('AWS/Lambda', 'Errors', d('lambda'))]],
        'Lambda Duration': () => d('lambda') && ['Lambda duration (ms)', 'Average', [m('AWS/Lambda', 'Duration', d('lambda'))]],
        'EKS CPU': () => d('eks') && ['EKS node CPU (%)', 'Average', [m('ContainerInsights', 'node_cpu_utilization', d('eks'))]],
        'EKS Memory': () => d('eks') && ['EKS node memory (%)', 'Average', [m('ContainerInsights', 'node_memory_utilization', d('eks'))]],
        'Backup Jobs': () => backup && ['AWS Backup jobs', 'Sum', [search('failed', 'NumberOfBackupJobsFailed', 'Failed'), search('completed', 'NumberOfBackupJobsCompleted', 'Completed')]],
        'Application Errors': () => c.metric_filter && ['Application errors (metric filter)', 'Sum', ['[var.cloudwatch_filter_metric_namespace, var.cloudwatch_filter_metric_name]']],
        'Log Events': () => c.log_group && ['Log events ingested', 'Sum', [m('AWS/Logs', 'IncomingLogEvents', ['LogGroupName', 'aws_cloudwatch_log_group.app.name'])]],
      };
      const list = [], skipped = [];
      for (const k of CW_WIDGETS) if (want.has(k)) { const w = W[k](); if (w) list.push(w); else skipped.push(k); }
      if (skipped.length) x.note(`Dashboard widgets skipped because their service is not selected: ${skipped.join(', ')}.`);
      const widget = (props, i, type = 'metric', width = 12) => ['{', `  type = "${type}"`, `  x = ${(i % 2) * 12}`, `  y = ${Math.floor(i / 2) * 6}`, `  width = ${width}`, `  height = ${type === 'text' ? 3 : 6}`, '  properties = {', ...props.map(p => '    ' + p), '  }', '},'].join('\n');
      const ws = list.length
        ? list.map(([title, stat, metrics], i) => widget([`title = ${hq(title)}`, 'region = var.aws_region', `stat = "${stat}"`, 'period = 300', 'view = "timeSeries"', 'metrics = [', ...metrics.map(l => '  ' + l + ','), ']'], i))
        : [widget(['markdown = "No metric widgets match the selected services yet. Select EC2, an ALB, RDS, Lambda, EKS or AWS Backup, or turn on the log group, then regenerate."'], 0, 'text', 24)];
      x.v('cloudwatch_dashboard_name', 'string', 'Dashboard name, appended to local.name_prefix', c.dashboard_name, { condition: 'can(regex("^[A-Za-z0-9_-]{1,200}$", var.cloudwatch_dashboard_name))', error: 'Dashboard names use letters, numbers, hyphens and underscores.' });
      x.o('cloudwatch_dashboard_arn', 'aws_cloudwatch_dashboard.main.dashboard_arn', 'ARN of the CloudWatch dashboard');
      files.push({ stem: 'cloudwatch_dashboard', title: 'Dashboard', desc: 'A dashboard built from the selected services. jsonencode() turns the HCL object into the JSON CloudWatch expects, with Terraform references resolved at apply time.', body: R('resource "aws_cloudwatch_dashboard" "main"', [
        'dashboard_name = "${local.name_prefix}-${var.cloudwatch_dashboard_name}"', '',
        'dashboard_body = jsonencode({\n  widgets = [\n' + indentLines(ws.join('\n'), '    ') + '\n  ]\n})',
      ]) });
    }

    // ---- EventBridge rules
    const rules = [];
    const jobs = backup && (c.bk_failed || c.bk_completed);
    if (jobs && c.bk_eventbridge) {
      const bk = (res, states, what) => rules.push({ res, desc: `AWS Backup jobs in this vault that ${what}`, pattern: ['source = ["aws.backup"]', '"detail-type" = ["Backup Job State Change"]', `detail = {\n  state = [${states.map(s => `"${s}"`).join(', ')}]\n  backupVaultName = [aws_backup_vault.main.name]\n}`] });
      if (c.bk_failed) bk('backup_failed', ['FAILED', 'ABORTED', 'EXPIRED'], 'failed, were aborted or expired');
      if (c.bk_completed) bk('backup_completed', ['COMPLETED'], 'completed');
    }
    if (c.ec2_events && (x.has('ec2') || x.has('asg'))) rules.push({ res: 'ec2_state', desc: x.has('ec2') ? 'The EC2 instance stopped or was terminated' : 'Any EC2 instance in the Region stopped or was terminated', pattern: ['source = ["aws.ec2"]', '"detail-type" = ["EC2 Instance State-change Notification"]', `detail = {\n  state = ["stopped", "terminated"]${x.has('ec2') ? '\n  "instance-id" = [aws_instance.main.id]' : ''}\n}`] });
    else if (c.ec2_events) x.note('The EC2 state-change rule needs EC2 Instance or Auto Scaling Group selected, so it was not generated.');
    if (rules.length) {
      let ev = '# EventBridge was called CloudWatch Events, which is why its Terraform resources are named aws_cloudwatch_event_*.';
      if (!sns) {
        x.data('events_to_logs', R('data "aws_iam_policy_document" "events_to_logs"', [B('statement', ['sid = "EventBridgeToLogs"', 'actions = ["logs:CreateLogStream", "logs:PutLogEvents"]', 'resources = ["${aws_cloudwatch_log_group.events.arn}:*"]', '', B('principals', ['type = "Service"', 'identifiers = ["events.amazonaws.com", "delivery.logs.amazonaws.com"]'])])]));
        ev += '\n\n' + R('resource "aws_cloudwatch_log_group" "events"', ['name = "/aws/events/${local.name_prefix}"', 'retention_in_days = 30'])
          + '\n\n# EventBridge needs a resource policy on CloudWatch Logs before it can write events.\n' + R('resource "aws_cloudwatch_log_resource_policy" "events"', ['policy_name = "${local.name_prefix}-events-to-logs"', 'policy_document = data.aws_iam_policy_document.events_to_logs.json']);
      }
      for (const r of rules) {
        ev += '\n\n' + R(`resource "aws_cloudwatch_event_rule" "${r.res}"`, ['name = "${local.name_prefix}-' + r.res.replace(/_/g, '-') + '"', `description = ${hq(r.desc)}`, 'state = "ENABLED"', '', 'event_pattern = jsonencode({\n' + indentLines(r.pattern.join('\n'), '  ') + '\n})'])
          + '\n\n' + R(`resource "aws_cloudwatch_event_target" "${r.res}"`, [`rule = aws_cloudwatch_event_rule.${r.res}.name`, `target_id = "${sns ? 'sns' : 'logs'}"`, 'arn = ' + (sns ? snsArn : 'aws_cloudwatch_log_group.events.arn')]);
      }
      x.o('eventbridge_rule_arns', hclList(rules.map(r => `aws_cloudwatch_event_rule.${r.res}.arn`)), 'ARNs of the EventBridge rules');
      files.push({ stem: 'eventbridge', title: 'EventBridge rules', desc: 'Rules that match service events and send them to ' + (sns ? 'the SNS topic.' : 'a CloudWatch log group.'), body: ev });
    }

    // ---- AWS Backup vault notifications
    const vaultEvents = [];
    if (backup && jobs && !c.bk_eventbridge) { if (c.bk_failed) vaultEvents.push('BACKUP_JOB_FAILED', 'BACKUP_JOB_EXPIRED'); if (c.bk_completed) vaultEvents.push('BACKUP_JOB_COMPLETED'); }
    if (backup && c.bk_vault) vaultEvents.push('RESTORE_JOB_COMPLETED', 'RESTORE_JOB_FAILED', 'COPY_JOB_FAILED', 'RECOVERY_POINT_MODIFIED');
    const notify = vaultEvents.length && sns;
    if (vaultEvents.length && !sns) x.note('Backup vault notifications need the SNS topic, so they were not generated. Turn on the SNS topic or route job events through EventBridge.');

    // ---- SNS topic
    if (sns) {
      const st = [];
      const ruleArns = rules.map(r => `aws_cloudwatch_event_rule.${r.res}.arn`);
      if (alarms.length) {
        x.caller();
        st.push(B('statement', ['sid = "AllowCloudWatchAlarms"', 'actions = ["sns:Publish"]', 'resources = [aws_sns_topic.alerts.arn]', '', B('principals', ['type = "Service"', 'identifiers = ["cloudwatch.amazonaws.com"]']), '', B('condition', ['test = "StringEquals"', 'variable = "aws:SourceAccount"', 'values = [data.aws_caller_identity.current.account_id]'])]));
      }
      if (ruleArns.length) st.push(B('statement', ['sid = "AllowEventBridgeRules"', 'actions = ["sns:Publish"]', 'resources = [aws_sns_topic.alerts.arn]', '', B('principals', ['type = "Service"', 'identifiers = ["events.amazonaws.com"]']), '', B('condition', ['test = "ArnEquals"', 'variable = "aws:SourceArn"', 'values = ' + hclList(ruleArns)])]));
      if (notify) st.push(B('statement', ['sid = "AllowAWSBackup"', 'actions = ["sns:Publish"]', 'resources = [aws_sns_topic.alerts.arn]', '', B('principals', ['type = "Service"', 'identifiers = ["backup.amazonaws.com"]'])]));
      x.v('cloudwatch_alerts_email', 'string', 'Email address subscribed to the alerts topic. Null creates no subscription', c.email || null, { condition: 'var.cloudwatch_alerts_email == null || can(regex("^[^@\\\\s]+@[^@\\\\s]+$", var.cloudwatch_alerts_email))', error: 'cloudwatch_alerts_email must be an email address or null.' });
      x.o('sns_topic_arn', 'aws_sns_topic.alerts.arn', 'ARN of the alerts SNS topic');
      let t = R('resource "aws_sns_topic" "alerts"', ['name = "${local.name_prefix}-alerts"']);
      if (st.length) {
        t += '\n\n# The topic policy lets only these AWS services publish.\n' + R('data "aws_iam_policy_document" "sns_alerts"', st.flatMap((s, i) => (i ? ['', s] : [s])))
          + '\n\n' + R('resource "aws_sns_topic_policy" "alerts"', ['arn = aws_sns_topic.alerts.arn', 'policy = data.aws_iam_policy_document.sns_alerts.json']);
      } else x.note('Nothing publishes to the SNS topic yet: turn on an alarm, an EventBridge rule or backup vault notifications.');
      t += '\n\n' + R('resource "aws_sns_topic_subscription" "email"', ['count = var.cloudwatch_alerts_email == null ? 0 : 1', '', 'topic_arn = aws_sns_topic.alerts.arn', 'protocol = "email"', 'endpoint = var.cloudwatch_alerts_email']);
      files.push({ stem: 'sns', title: 'SNS notifications', desc: 'The topic alarms and events publish to, with a policy for each publishing service and an optional email subscription.', body: t });
    }
    if (notify) files.push({ stem: 'backup_notifications', title: 'Backup vault notifications', desc: 'AWS Backup vault events sent straight to the SNS topic.', body: R('resource "aws_backup_vault_notifications" "main"', [
      'backup_vault_name = aws_backup_vault.main.name',
      'sns_topic_arn = aws_sns_topic.alerts.arn',
      'backup_vault_events = ' + hclList(vaultEvents.map(e => `"${e}"`)),
      '',
      '# AWS Backup checks it can publish before saving the configuration.',
      'depends_on = [aws_sns_topic_policy.alerts]',
    ]) });

    if (!files.length) files.push({ stem: 'cloudwatch', title: 'CloudWatch', desc: 'Nothing is turned on yet.', body: '# Every CloudWatch component is turned off in the configuration panel.\n# Turn on a log group, alarm, dashboard or notification to generate resources.' });
    return files;
  },
});
