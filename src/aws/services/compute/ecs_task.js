'use strict';

S({
  id: 'ecs_task', name: 'ECS Task Definition', cat: 'compute', diff: 'Intermediate', file: 'ecs_task_definition',
  res: ['aws_ecs_task_definition', 'aws_iam_role', 'aws_cloudwatch_log_group'], deps: ['ecs_cluster', 'ecr'], kw: 'ecs task definition container fargate',
  desc: 'The container spec (image, CPU, memory, ports, logs) that ECS runs, sized for Fargate.',
  use: 'Describing what to run, independently of where and how many.',
  fields: [
    { k: 'container', l: 'Container name', t: 'text', d: 'app' },
    { k: 'image', l: 'Container image', t: 'text', d: 'public.ecr.aws/nginx/nginx:stable', h: 'Ignored when ECR is selected; the repository URL is used instead.' },
    { k: 'port', l: 'Container port', t: 'number', d: 80 },
    { k: 'cpu', l: 'CPU units', t: 'select', d: '256', o: ['256', '512', '1024', '2048'] },
    { k: 'memory', l: 'Memory (MiB)', t: 'select', d: '512', o: ['512', '1024', '2048', '4096'] },
  ],
  gen(c, x) {
    x.v('ecs_container_name', 'string', 'Name of the container in the task definition', c.container);
    x.v('ecs_container_port', 'number', 'Port the container listens on', Number(c.port));
    x.v('ecs_task_cpu', 'string', 'Fargate task CPU units', c.cpu);
    x.v('ecs_task_memory', 'string', 'Fargate task memory in MiB', c.memory);
    let image;
    if (x.has('ecr')) { x.v('ecs_image_tag', 'string', 'Image tag to deploy from the ECR repository', 'latest'); image = '"${aws_ecr_repository.main.repository_url}:${var.ecs_image_tag}"'; }
    else image = x.v('ecs_container_image', 'string', 'Container image to run', c.image);
    x.o('ecs_task_definition_arn', 'aws_ecs_task_definition.app.arn', 'ARN of the task definition');
    return assumeDoc('ecs_tasks', 'ecs-tasks.amazonaws.com')
      + '\n\n' + R('resource "aws_iam_role" "ecs_task_execution"', ['name_prefix = "${local.name_prefix}-ecs-exec-"', 'assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json'])
      + '\n\n' + R('resource "aws_iam_role_policy_attachment" "ecs_task_execution"', ['role = aws_iam_role.ecs_task_execution.name', 'policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"'])
      + '\n\n' + R('resource "aws_cloudwatch_log_group" "ecs"', ['name = "/ecs/${local.name_prefix}-app"', 'retention_in_days = 14'])
      + '\n\n' + R('resource "aws_ecs_task_definition" "app"', [
        'family = "${local.name_prefix}-app"',
        'requires_compatibilities = ["FARGATE"]',
        'network_mode = "awsvpc"',
        'cpu = var.ecs_task_cpu',
        'memory = var.ecs_task_memory',
        'execution_role_arn = aws_iam_role.ecs_task_execution.arn',
        '',
        B('runtime_platform', ['operating_system_family = "LINUX"', 'cpu_architecture = "X86_64"']),
        '',
        'container_definitions = jsonencode([\n  {\n    name      = var.ecs_container_name\n    image     = ' + image + '\n    essential = true\n    portMappings = [\n      { containerPort = var.ecs_container_port, protocol = "tcp" }\n    ]\n    logConfiguration = {\n      logDriver = "awslogs"\n      options = {\n        "awslogs-group"         = aws_cloudwatch_log_group.ecs.name\n        "awslogs-region"        = var.aws_region\n        "awslogs-stream-prefix" = "app"\n      }\n    }\n  }\n])',
      ]);
  },
});
