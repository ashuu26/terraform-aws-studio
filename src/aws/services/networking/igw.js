'use strict';

S({
  id: 'igw', name: 'Internet Gateway', cat: 'networking', diff: 'Beginner', file: 'internet_gateway',
  res: ['aws_internet_gateway'], deps: ['vpc'], kw: 'vpc igw internet',
  desc: 'Connects the VPC to the internet for resources in public subnets.',
  use: 'Giving public load balancers and bastion-free public endpoints a path to the internet.',
  gen(c, x) {
    x.o('internet_gateway_id', 'aws_internet_gateway.main.id', 'ID of the internet gateway');
    return R('resource "aws_internet_gateway" "main"', ['vpc_id = ' + x.vpcId(), '', tags(N('igw'))]);
  },
});
