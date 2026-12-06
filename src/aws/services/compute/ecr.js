'use strict';

S({
  id: 'ecr', name: 'Elastic Container Registry', cat: 'compute', diff: 'Beginner', file: 'ecr',
  res: ['aws_ecr_repository', 'aws_ecr_lifecycle_policy'], deps: ['kms'], kw: 'ecr registry docker images containers',
  desc: 'A private image repository with scan-on-push and a lifecycle rule that expires untagged images.',
  use: 'Storing container images for ECS, EKS and Lambda.',
  fields: [
    { k: 'name', l: 'Repository name', t: 'text', d: 'learning-app' },
    { k: 'mutability', l: 'Tag mutability', t: 'select', d: 'IMMUTABLE', o: ['IMMUTABLE', 'MUTABLE'] },
  ],
  gen(c, x) {
    x.v('ecr_repository_name', 'string', 'Name of the ECR repository', c.name);
    x.v('ecr_image_tag_mutability', 'string', 'IMMUTABLE prevents overwriting an existing tag', c.mutability);
    x.o('ecr_repository_url', 'aws_ecr_repository.main.repository_url', 'URL to push and pull images');
    return R('resource "aws_ecr_repository" "main"', [
      'name = var.ecr_repository_name', 'image_tag_mutability = var.ecr_image_tag_mutability', 'force_delete = false', '',
      B('image_scanning_configuration', ['scan_on_push = true']), '',
      B('encryption_configuration', x.kmsArn() ? ['encryption_type = "KMS"', 'kms_key = aws_kms_key.main.arn'] : ['encryption_type = "AES256"']),
    ]) + '\n\n' + R('resource "aws_ecr_lifecycle_policy" "main"', [
      'repository = aws_ecr_repository.main.name', '',
      'policy = jsonencode({\n  rules = [{\n    rulePriority = 1\n    description  = "Expire untagged images after 14 days"\n    selection = {\n      tagStatus   = "untagged"\n      countType   = "sinceImagePushed"\n      countUnit   = "days"\n      countNumber = 14\n    }\n    action = { type = "expire" }\n  }]\n})',
    ]);
  },
});
