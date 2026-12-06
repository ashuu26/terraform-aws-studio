'use strict';

S({
  id: 'eks_cluster', name: 'EKS Cluster', cat: 'compute', diff: 'Advanced', file: 'eks_cluster',
  res: ['aws_eks_cluster', 'aws_iam_role', 'aws_iam_role_policy_attachment'], deps: ['vpc', 'subnet', 'sg', 'eks_node_group', 'kms'], kw: 'eks kubernetes k8s cluster',
  desc: 'A managed Kubernetes control plane with API-mode access entries and its IAM role.',
  use: 'Running Kubernetes workloads without operating the control plane.',
  fields: [
    { k: 'name', l: 'Cluster name', t: 'text', d: 'learning-eks' },
    { k: 'version', l: 'Kubernetes version (optional)', t: 'text', d: '', h: 'Leave empty to let EKS pick its current default. Pin it for production.' },
    { k: 'public', l: 'Public API endpoint', t: 'bool', d: true },
    { k: 'cidrs', l: 'Allowed public API CIDRs', t: 'list', d: '0.0.0.0/0', h: 'Narrow this to your office or VPN range.' },
  ],
  gen(c, x) {
    x.v('eks_cluster_name', 'string', 'Name of the EKS cluster', c.name);
    x.v('eks_kubernetes_version', 'string', 'Kubernetes version. Null lets EKS choose its default', c.version || null);
    x.v('eks_endpoint_public_access', 'bool', 'Expose the Kubernetes API endpoint publicly', c.public);
    x.v('eks_public_access_cidrs', 'list(string)', 'CIDRs allowed to reach the public API endpoint', csv(c.cidrs));
    x.o('eks_cluster_name', 'aws_eks_cluster.main.name', 'Name of the EKS cluster');
    x.o('eks_cluster_endpoint', 'aws_eks_cluster.main.endpoint', 'Kubernetes API server endpoint');
    return assumeDoc('eks_cluster', 'eks.amazonaws.com')
      + '\n\n' + R('resource "aws_iam_role" "eks_cluster"', ['name_prefix = "${local.name_prefix}-eks-"', 'assume_role_policy = data.aws_iam_policy_document.eks_cluster_assume.json'])
      + '\n\n' + R('resource "aws_iam_role_policy_attachment" "eks_cluster"', ['role = aws_iam_role.eks_cluster.name', 'policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"'])
      + '\n\n' + R('resource "aws_eks_cluster" "main"', [
        'name = var.eks_cluster_name',
        'role_arn = aws_iam_role.eks_cluster.arn',
        'version = var.eks_kubernetes_version',
        'enabled_cluster_log_types = ["api", "audit", "authenticator"]',
        '',
        B('access_config', ['authentication_mode = "API"', 'bootstrap_cluster_creator_admin_permissions = true']),
        '',
        B('vpc_config', ['subnet_ids = ' + x.privateIds(), x.has('sg') ? 'security_group_ids = [aws_security_group.main.id]' : null, 'endpoint_private_access = true', 'endpoint_public_access = var.eks_endpoint_public_access', 'public_access_cidrs = var.eks_public_access_cidrs']),
        x.has('kms') ? '' : null,
        x.has('kms') ? B('encryption_config', ['resources = ["secrets"]', '', B('provider', ['key_arn = aws_kms_key.main.arn'])]) : null,
        '',
        '# The role policy must be attached before EKS creates the control plane,\n# and must outlive it on destroy.',
        'depends_on = [aws_iam_role_policy_attachment.eks_cluster]',
      ]);
  },
});
