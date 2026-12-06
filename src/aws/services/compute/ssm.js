'use strict';

S({
  id: 'ssm', name: 'Systems Manager', cat: 'compute', diff: 'Beginner', file: 'ssm',
  res: ['aws_ssm_parameter'], kw: 'ssm systems manager parameter store session manager',
  desc: 'A Parameter Store value for app config. With an IAM role selected, instances also get Session Manager access.',
  use: 'Central configuration, and shell access to instances without SSH keys or open port 22.',
  fields: [
    { k: 'key', l: 'Parameter key', t: 'text', d: 'app/log_level' },
    { k: 'value', l: 'Parameter value', t: 'text', d: 'info', h: 'Plain configuration only. Never put secrets in Terraform values; they are stored in state.' },
  ],
  gen(c, x) {
    x.v('ssm_parameter_key', 'string', 'Key under /<project>/<environment>/', c.key);
    x.v('ssm_parameter_value', 'string', 'Non-secret configuration value', c.value);
    x.o('ssm_parameter_name', 'aws_ssm_parameter.app_config.name', 'Full name of the SSM parameter');
    return R('resource "aws_ssm_parameter" "app_config"', [
      'name = "/${var.project_name}/${var.environment}/${var.ssm_parameter_key}"', 'description = "Application configuration managed by Terraform"',
      'type = "String"', 'tier = "Standard"', 'value = var.ssm_parameter_value',
    ]);
  },
});
