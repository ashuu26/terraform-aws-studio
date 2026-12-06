'use strict';

S({
  id: 'ecs_service', name: 'ECS Service', cat: 'compute', diff: 'Intermediate', file: 'ecs_service',
  res: ['aws_ecs_service'], deps: ['ecs_cluster', 'ecs_task', 'subnet', 'sg', 'tg'], kw: 'ecs service fargate containers',
  desc: 'Keeps the desired number of tasks running on Fargate, optionally behind a load balancer.',
  use: 'Long-running containerised web apps and workers.',
  fields: [{ k: 'count', l: 'Desired task count', t: 'number', d: 2 }],
  gen(c, x) {
    x.v('ecs_desired_count', 'number', 'Number of tasks to keep running', Number(c.count));
    const cluster = x.has('ecs_cluster') ? 'aws_ecs_cluster.main.id' : x.v('ecs_cluster_arn', 'string', 'ARN of an existing ECS cluster');
    const task = x.has('ecs_task') ? 'aws_ecs_task_definition.app.arn' : x.v('ecs_task_definition_arn', 'string', 'ARN of an existing task definition');
    const tg = x.has('tg');
    if (tg) { x.v('ecs_container_name', 'string', 'Name of the container in the task definition', 'app'); x.v('ecs_container_port', 'number', 'Port the container listens on', 80); }
    x.o('ecs_service_name', 'aws_ecs_service.app.name', 'Name of the ECS service');
    return R('resource "aws_ecs_service" "app"', [
      'name = "${local.name_prefix}-app"',
      'cluster = ' + cluster,
      'task_definition = ' + task,
      'desired_count = var.ecs_desired_count',
      'launch_type = "FARGATE"',
      '',
      B('network_configuration', ['subnets = ' + x.privateIds(), x.has('sg') ? 'security_groups = [aws_security_group.main.id]' : null, 'assign_public_ip = false']),
      '',
      B('deployment_circuit_breaker', ['enable = true', 'rollback = true']),
      tg ? '' : null,
      tg ? B('load_balancer', ['target_group_arn = aws_lb_target_group.app.arn', 'container_name = var.ecs_container_name', 'container_port = var.ecs_container_port']) : null,
      tg && x.has('listener') ? '\n# The target group must be attached to a listener before ECS registers tasks.\ndepends_on = [aws_lb_listener.main]' : null,
    ]);
  },
});
