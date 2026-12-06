/* Shared helpers for the AWS monitoring services. Loaded before the service files
   of this category (see manifest.json). */

'use strict';

const LOG_RETENTION = [1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1096, 1827, 2192, 2557, 2922, 3288, 3653, 0];

const CW_WIDGETS = ['EC2 CPU', 'EC2 Network', 'ALB Requests', 'ALB 5XX', 'RDS CPU', 'RDS Connections', 'Lambda Invocations', 'Lambda Errors', 'Lambda Duration', 'EKS CPU', 'EKS Memory', 'Backup Jobs', 'Application Errors', 'Log Events'];

// Dimensions of a selected resource as [name, Terraform reference], or null when nothing suitable is selected.
function cwDims(kind, x) {
  if (kind === 'ec2') return x.has('ec2') ? ['InstanceId', 'aws_instance.main.id'] : x.has('asg') ? ['AutoScalingGroupName', 'aws_autoscaling_group.main.name'] : null;
  if (kind === 'alb') return x.has('alb') ? ['LoadBalancer', 'aws_lb.app.arn_suffix'] : null;
  if (kind === 'rds') { const r = RDS_RES.find(([id]) => x.has(id)); return r ? ['DBInstanceIdentifier', `aws_db_instance.${r[1]}.identifier`] : x.has('aurora') ? ['DBClusterIdentifier', 'aws_rds_cluster.main.cluster_identifier'] : null; }
  if (kind === 'lambda') return x.has('lambda') ? ['FunctionName', 'aws_lambda_function.main.function_name'] : null;
  if (kind === 'eks') return x.has('eks_cluster') ? ['ClusterName', 'aws_eks_cluster.main.name'] : null;
  return null;
}

const CW_TARGET = {
  'EC2 CPU': { kind: 'ec2', ns: 'AWS/EC2', metric: 'CPUUtilization', res: 'ec2_cpu_high', dim: 'InstanceId', v: 'cloudwatch_alarm_instance_id', vd: 'ID of the EC2 instance to watch (EC2 Instance is not selected)', svc: ['ec2', 'asg'] },
  'ALB 5XX errors': { kind: 'alb', ns: 'AWS/ApplicationELB', metric: 'HTTPCode_ELB_5XX_Count', res: 'alb_5xx', dim: 'LoadBalancer', v: 'cloudwatch_alarm_load_balancer', vd: 'ARN suffix of the load balancer to watch, for example app/my-alb/0123456789abcdef', svc: ['alb'] },
  'RDS CPU': { kind: 'rds', ns: 'AWS/RDS', metric: 'CPUUtilization', res: 'rds_cpu_high', dim: 'DBInstanceIdentifier', v: 'cloudwatch_alarm_db_instance_id', vd: 'Identifier of the RDS DB instance to watch', svc: ['rds', 'rds_postgres', 'rds_mysql', 'rds_sqlserver', 'aurora'] },
  'Lambda errors': { kind: 'lambda', ns: 'AWS/Lambda', metric: 'Errors', res: 'lambda_errors', dim: 'FunctionName', v: 'cloudwatch_alarm_function_name', vd: 'Name of the Lambda function to watch', svc: ['lambda'] },
  'Custom metric': { kind: null, res: 'custom_metric' },
};

const cwOn = k => c => c[k];

const onLogGroup = cwOn('log_group');

const onFilter = cwOn('metric_filter');

const onAlarm = cwOn('alarm');

const onCustom = c => c.alarm && c.alarm_target === 'Custom metric';

const onBackup = (c, has) => has('backup');
