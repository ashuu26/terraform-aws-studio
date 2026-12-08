/* Example architectures shown under "Start from an example". The landing zone
   presets are appended by services/landingzone/landing_zone.js. */

'use strict';

const PRESETS = [
  { name: 'Guided example: web server in a VPC', ids: ['vpc', 'subnet', 'route_table', 'igw', 'nat', 'sg', 'ec2'] },
  { name: 'Three-tier web app', ids: ['vpc', 'subnet', 'route_table', 'igw', 'nat', 'sg', 'alb', 'tg', 'listener', 'lt', 'asg', 'iam_role', 'dbsg', 'rds_postgres', 'kms'], cfg: { sg: { ports: '443, 80, 5432' } } },
  { name: 'Containers on ECS Fargate', ids: ['vpc', 'subnet', 'route_table', 'igw', 'nat', 'sg', 'alb', 'tg', 'listener', 'ecr', 'ecs_cluster', 'ecs_task', 'ecs_service'], cfg: { tg: { target_type: 'ip' } } },
  { name: 'Kubernetes on EKS', ids: ['vpc', 'subnet', 'route_table', 'igw', 'nat', 'sg', 'kms', 'eks_cluster', 'eks_node_group', 'ecr'] },
  { name: 'Serverless API backend', ids: ['lambda', 'dynamodb', 'kms'] },
  { name: 'Static website on the edge', ids: ['s3', 's3_versioning', 's3_encryption', 'cloudfront', 'waf', 'route53_zone', 'route53_record'] },
  { name: 'Backup and monitoring for a web server', ids: ['vpc', 'subnet', 'route_table', 'igw', 'nat', 'sg', 'ec2', 'ebs', 'kms', 'backup', 'cloudwatch'] },
];
