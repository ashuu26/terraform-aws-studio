'use strict';

S({
  id: 'waf', name: 'AWS WAF', cat: 'networking', diff: 'Advanced', file: 'waf',
  res: ['aws_wafv2_web_acl', 'aws_wafv2_web_acl_association'], deps: ['alb'], kw: 'waf firewall wafv2 security',
  desc: 'A WAFv2 web ACL with AWS managed rule groups. Scope follows what it protects.',
  use: 'Blocking common exploits (OWASP-style) in front of an ALB or CloudFront.',
  assume: ['With CloudFront selected the web ACL uses CLOUDFRONT scope, which must be created in us-east-1, so an aliased provider is added.'],
  gen(c, x) {
    const cf = x.has('cloudfront');
    if (cf) x.flags.useast1 = true;
    const rule = (name, pri, group) => B('rule', [
      `name = "${name}"`, `priority = ${pri}`, '',
      B('override_action', ['none {}']), '',
      B('statement', [B('managed_rule_group_statement', [`name = "${group}"`, 'vendor_name = "AWS"'])]), '',
      B('visibility_config', ['cloudwatch_metrics_enabled = true', `metric_name = "${name}"`, 'sampled_requests_enabled = true']),
    ]);
    let h = R('resource "aws_wafv2_web_acl" "main"', [
      cf ? '# CloudFront-scoped web ACLs must live in us-east-1.\nprovider = aws.us_east_1\n' : null,
      'name = "${local.name_prefix}-web-acl"',
      'description = "Baseline AWS managed rules"',
      `scope = "${cf ? 'CLOUDFRONT' : 'REGIONAL'}"`,
      '',
      B('default_action', ['allow {}']),
      '',
      rule('aws-common-rule-set', 1, 'AWSManagedRulesCommonRuleSet'),
      '',
      rule('aws-known-bad-inputs', 2, 'AWSManagedRulesKnownBadInputsRuleSet'),
      '',
      B('visibility_config', ['cloudwatch_metrics_enabled = true', 'metric_name = "${local.name_prefix}-web-acl"', 'sampled_requests_enabled = true']),
      '',
      tags(N('web-acl')),
    ]);
    if (!cf && x.has('alb')) h += '\n\n' + R('resource "aws_wafv2_web_acl_association" "alb"', ['resource_arn = aws_lb.app.arn', 'web_acl_arn = aws_wafv2_web_acl.main.arn']);
    x.o('web_acl_arn', 'aws_wafv2_web_acl.main.arn', 'ARN of the WAF web ACL');
    return h;
  },
});
