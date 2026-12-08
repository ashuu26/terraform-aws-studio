'use strict';

S({
  id: 'ecs_cluster', name: 'ECS Cluster', cat: 'compute', diff: 'Intermediate', file: 'ecs_cluster',
  res: ['aws_ecs_cluster'], kw: 'ecs cluster containers docker fargate',
  desc: 'A logical grouping for ECS services and tasks. Part of the ECS trio with task definition and service.',
  use: 'Running containers on Fargate without managing servers.',
  fields: [{ k: 'insights', l: 'Container Insights', t: 'bool', d: true }],
  gen(c, x) {
    x.v('ecs_container_insights', 'bool', 'Enable CloudWatch Container Insights', c.insights);
    x.o('ecs_cluster_name', 'aws_ecs_cluster.main.name', 'Name of the ECS cluster');
    return R('resource "aws_ecs_cluster" "main"', [
      'name = "${local.name_prefix}-cluster"', '',
      B('setting', ['name = "containerInsights"', 'value = var.ecs_container_insights ? "enabled" : "disabled"']),
    ]);
  },
});
