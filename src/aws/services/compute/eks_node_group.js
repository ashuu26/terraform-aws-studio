'use strict';

S({
  id: 'eks_node_group', name: 'EKS Node Group', cat: 'compute', diff: 'Advanced', file: 'eks_node_group',
  res: ['aws_eks_node_group', 'aws_iam_role', 'aws_iam_role_policy_attachment'], deps: ['eks_cluster', 'subnet'], kw: 'eks kubernetes nodes worker node group',
  desc: 'Managed EC2 worker nodes for EKS, with the three AWS-managed node policies attached using for_each.',
  use: 'Adding compute capacity that Kubernetes schedules pods onto.',
  fields: [
    { k: 'type', l: 'Instance type', t: 'select', d: 't3.medium', o: ['t3.medium', 't3.large', 'm7i.large', 'm7i.xlarge'] },
    { k: 'capacity', l: 'Capacity type', t: 'select', d: 'ON_DEMAND', o: ['ON_DEMAND', 'SPOT'] },
    { k: 'min', l: 'Min nodes', t: 'number', d: 1 },
    { k: 'desired', l: 'Desired nodes', t: 'number', d: 2 },
    { k: 'max', l: 'Max nodes', t: 'number', d: 3 },
  ],
  gen(c, x) {
    x.v('eks_node_instance_type', 'string', 'EC2 instance type for worker nodes', c.type);
    x.v('eks_capacity_type', 'string', 'ON_DEMAND or SPOT', c.capacity, { condition: 'contains(["ON_DEMAND", "SPOT"], var.eks_capacity_type)', error: 'eks_capacity_type must be ON_DEMAND or SPOT.' });
    x.v('eks_node_min_size', 'number', 'Minimum node count', Number(c.min));
    x.v('eks_node_desired_size', 'number', 'Desired node count', Number(c.desired));
    x.v('eks_node_max_size', 'number', 'Maximum node count', Number(c.max));
    const cluster = x.has('eks_cluster') ? 'aws_eks_cluster.main.name' : x.v('eks_cluster_name', 'string', 'Name of the EKS cluster', 'learning-eks');
    x.o('eks_node_group_status', 'aws_eks_node_group.main.status', 'Status of the managed node group');
    return assumeDoc('eks_node', 'ec2.amazonaws.com')
      + '\n\n' + R('resource "aws_iam_role" "eks_node"', ['name_prefix = "${local.name_prefix}-node-"', 'assume_role_policy = data.aws_iam_policy_document.eks_node_assume.json'])
      + '\n\n' + R('resource "aws_iam_role_policy_attachment" "eks_node"', [
        'for_each = toset([\n  "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy",\n  "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy",\n  "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly",\n])',
        '', 'role = aws_iam_role.eks_node.name', 'policy_arn = each.value',
      ])
      + '\n\n' + R('resource "aws_eks_node_group" "main"', [
        'cluster_name = ' + cluster,
        'node_group_name = "${local.name_prefix}-nodes"',
        'node_role_arn = aws_iam_role.eks_node.arn',
        'subnet_ids = ' + x.privateIds(),
        'ami_type = "AL2023_x86_64_STANDARD"',
        'instance_types = [var.eks_node_instance_type]',
        'capacity_type = var.eks_capacity_type',
        '',
        B('scaling_config', ['min_size = var.eks_node_min_size', 'desired_size = var.eks_node_desired_size', 'max_size = var.eks_node_max_size']),
        '',
        B('update_config', ['max_unavailable = 1']),
        '',
        'depends_on = [aws_iam_role_policy_attachment.eks_node]',
        '',
        '# Cluster Autoscaler or Karpenter adjusts this at runtime.',
        B('lifecycle', ['ignore_changes = [scaling_config[0].desired_size]']),
      ]);
  },
});
