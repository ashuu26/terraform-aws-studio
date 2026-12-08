'use strict';

S({
  id: 'lambda', name: 'Lambda Function', cat: 'compute', diff: 'Intermediate', file: 'lambda',
  res: ['aws_lambda_function', 'aws_iam_role', 'aws_cloudwatch_log_group', 'data.archive_file'], kw: 'lambda serverless function',
  desc: 'A function packaged from local source with the archive provider, with its own least-privilege role.',
  use: 'Event handlers, small APIs and scheduled jobs without servers.',
  fields: [
    { k: 'name', l: 'Function name', t: 'text', d: 'learning-fn' },
    { k: 'runtime', l: 'Runtime', t: 'select', d: 'python3.13', o: ['python3.13', 'python3.12', 'nodejs22.x'] },
    { k: 'memory', l: 'Memory (MB)', t: 'number', d: 256 },
    { k: 'timeout', l: 'Timeout (seconds)', t: 'number', d: 10 },
  ],
  assume: ['A starter handler is written to lambda_src/ in the ZIP and packaged by the hashicorp/archive provider at plan time.', 'The function runs outside the VPC unless both Subnet and Security Group are selected.'],
  gen(c, x) {
    x.flags.archive = true;
    const node = c.runtime.startsWith('nodejs');
    x.extraFiles[node ? 'lambda_src/index.mjs' : 'lambda_src/index.py'] = node
      ? 'export const handler = async (event) => {\n  return { statusCode: 200, body: JSON.stringify({ message: "Hello from Terraform" }) };\n};\n'
      : 'import json\n\n\ndef handler(event, context):\n    return {"statusCode": 200, "body": json.dumps({"message": "Hello from Terraform"})}\n';
    x.v('lambda_function_name', 'string', 'Name of the Lambda function', c.name);
    x.v('lambda_runtime', 'string', 'Lambda runtime identifier', c.runtime);
    x.v('lambda_memory_size', 'number', 'Memory in MB (also scales CPU)', Number(c.memory));
    x.v('lambda_timeout', 'number', 'Timeout in seconds', Number(c.timeout), { condition: 'var.lambda_timeout >= 1 && var.lambda_timeout <= 900', error: 'Lambda timeout must be between 1 and 900 seconds.' });
    const inVpc = x.has('subnet') && x.has('sg');
    x.o('lambda_function_arn', 'aws_lambda_function.main.arn', 'ARN of the Lambda function');
    x.o('lambda_function_name', 'aws_lambda_function.main.function_name', 'Name of the Lambda function');
    return R('data "archive_file" "lambda"', ['type = "zip"', 'source_dir = "${path.module}/lambda_src"', 'output_path = "${path.module}/build/lambda.zip"'])
      + '\n\n' + assumeDoc('lambda', 'lambda.amazonaws.com')
      + '\n\n' + R('resource "aws_iam_role" "lambda"', ['name_prefix = "${local.name_prefix}-lambda-"', 'assume_role_policy = data.aws_iam_policy_document.lambda_assume.json'])
      + '\n\n' + R('resource "aws_iam_role_policy_attachment" "lambda_basic"', ['role = aws_iam_role.lambda.name', `policy_arn = "arn:aws:iam::aws:policy/service-role/${inVpc ? 'AWSLambdaVPCAccessExecutionRole' : 'AWSLambdaBasicExecutionRole'}"`])
      + '\n\n' + R('resource "aws_cloudwatch_log_group" "lambda"', ['name = "/aws/lambda/${var.lambda_function_name}"', 'retention_in_days = 14'])
      + '\n\n' + R('resource "aws_lambda_function" "main"', [
        'function_name = var.lambda_function_name',
        'description = "Managed by Terraform"',
        'role = aws_iam_role.lambda.arn',
        'runtime = var.lambda_runtime',
        'handler = "index.handler"',
        'architectures = ["arm64"]',
        'memory_size = var.lambda_memory_size',
        'timeout = var.lambda_timeout',
        '',
        'filename = data.archive_file.lambda.output_path',
        'source_code_hash = data.archive_file.lambda.output_base64sha256',
        '',
        B('environment', ['variables = {\n  ENVIRONMENT = var.environment\n}']),
        '',
        B('logging_config', ['log_format = "JSON"', 'log_group = aws_cloudwatch_log_group.lambda.name']),
        inVpc ? '' : null,
        inVpc ? B('vpc_config', ['subnet_ids = ' + x.privateIds(), 'security_group_ids = [aws_security_group.main.id]']) : null,
        '',
        '# The role needs its log permissions before the first invocation.',
        'depends_on = [aws_iam_role_policy_attachment.lambda_basic]',
      ]);
  },
});
