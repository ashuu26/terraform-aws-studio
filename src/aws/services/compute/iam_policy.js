'use strict';

S({
  id: 'iam_policy', name: 'IAM Policy', cat: 'compute', diff: 'Intermediate', file: 'iam_policy',
  res: ['aws_iam_policy', 'data.aws_iam_policy_document', 'data.aws_caller_identity'], deps: ['iam_role'], kw: 'iam policy permissions least privilege',
  desc: 'A least-privilege customer managed policy that adapts to the services you selected.',
  use: 'Granting an application exactly the S3, SSM or logs access it needs.',
  gen(c, x) {
    x.caller();
    const st = [];
    if (x.has('s3')) {
      st.push(B('statement', ['sid = "ListAppBucket"', 'actions = ["s3:ListBucket"]', 'resources = [aws_s3_bucket.main.arn]']));
      st.push(B('statement', ['sid = "ReadWriteAppObjects"', 'actions = ["s3:GetObject", "s3:PutObject"]', 'resources = ["${aws_s3_bucket.main.arn}/*"]']));
    }
    if (x.has('ssm')) st.push(B('statement', ['sid = "ReadAppParameter"', 'actions = ["ssm:GetParameter"]', 'resources = [aws_ssm_parameter.app_config.arn]']));
    if (x.has('dynamodb')) st.push(B('statement', ['sid = "UseAppTable"', 'actions = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query", "dynamodb:UpdateItem"]', 'resources = [aws_dynamodb_table.main.arn]']));
    st.push(B('statement', ['sid = "WriteAppLogs"', 'actions = ["logs:CreateLogGroup", "logs:CreateLogStream", "logs:PutLogEvents"]', 'resources = ["arn:aws:logs:${var.aws_region}:${data.aws_caller_identity.current.account_id}:log-group:/${var.project_name}/*"]']));
    const items = []; st.forEach((s, i) => { if (i) items.push(''); items.push(s); });
    x.o('iam_policy_arn', 'aws_iam_policy.app.arn', 'ARN of the application IAM policy');
    return R('data "aws_iam_policy_document" "app"', items)
      + '\n\n' + R('resource "aws_iam_policy" "app"', ['name_prefix = "${local.name_prefix}-app-"', 'description = "Least-privilege application policy"', 'policy = data.aws_iam_policy_document.app.json']);
  },
});
