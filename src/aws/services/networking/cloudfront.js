'use strict';

S({
  id: 'cloudfront', name: 'CloudFront', cat: 'networking', diff: 'Advanced', file: 'cloudfront',
  res: ['aws_cloudfront_distribution', 'aws_cloudfront_origin_access_control', 'data.aws_cloudfront_cache_policy'], deps: ['s3', 'waf'], kw: 'cloudfront cdn distribution edge',
  desc: 'A global CDN distribution. Uses S3 with origin access control, or the ALB, as its origin.',
  use: 'Serving static sites or caching an application at the edge with HTTPS.',
  fields: [{ k: 'price_class', l: 'Price class', t: 'select', d: 'PriceClass_200', o: ['PriceClass_100', 'PriceClass_200', 'PriceClass_All'] }],
  assume: ['Uses the default *.cloudfront.net certificate. A custom domain needs an ACM certificate in us-east-1.', 'The ALB origin uses HTTP between CloudFront and the ALB for simplicity; use HTTPS end-to-end in production.'],
  gen(c, x) {
    const s3 = x.has('s3'), alb = !s3 && x.has('alb');
    x.v('cloudfront_price_class', 'string', 'CloudFront price class', c.price_class);
    const cache = s3 ? 'Managed-CachingOptimized' : 'Managed-CachingDisabled';
    let h = R('data "aws_cloudfront_cache_policy" "selected"', [`name = "${cache}"`]) + '\n\n';
    if (alb) h += R('data "aws_cloudfront_origin_request_policy" "all_viewer"', ['name = "Managed-AllViewer"']) + '\n\n';
    let origin;
    if (s3) {
      h += R('resource "aws_cloudfront_origin_access_control" "s3"', [
        'name = "${local.name_prefix}-s3-oac"', 'description = "CloudFront access to the S3 origin"',
        'origin_access_control_origin_type = "s3"', 'signing_behavior = "always"', 'signing_protocol = "sigv4"',
      ]) + '\n\n';
      origin = B('origin', ['origin_id = "primary"', 'domain_name = aws_s3_bucket.main.bucket_regional_domain_name', 'origin_access_control_id = aws_cloudfront_origin_access_control.s3.id']);
    } else {
      const dom = alb ? 'aws_lb.app.dns_name' : x.v('cloudfront_origin_domain', 'string', 'Domain name of a custom origin', 'origin.example.com');
      origin = B('origin', ['origin_id = "primary"', 'domain_name = ' + dom, '',
        B('custom_origin_config', ['http_port = 80', 'https_port = 443', `origin_protocol_policy = "${alb ? 'http-only' : 'https-only'}"`, 'origin_ssl_protocols = ["TLSv1.2"]'])]);
    }
    h += R('resource "aws_cloudfront_distribution" "main"', [
      'enabled = true', 'is_ipv6_enabled = true', 'comment = "${local.name_prefix} distribution"', 'price_class = var.cloudfront_price_class',
      s3 ? 'default_root_object = "index.html"' : null,
      x.has('waf') ? 'web_acl_id = aws_wafv2_web_acl.main.arn' : null,
      '', origin, '',
      B('default_cache_behavior', [
        'target_origin_id = "primary"', 'viewer_protocol_policy = "redirect-to-https"',
        s3 ? 'allowed_methods = ["GET", "HEAD", "OPTIONS"]' : 'allowed_methods = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]',
        'cached_methods = ["GET", "HEAD"]', 'compress = true', 'cache_policy_id = data.aws_cloudfront_cache_policy.selected.id',
        alb ? 'origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer.id' : null,
      ]), '',
      B('restrictions', [B('geo_restriction', ['restriction_type = "none"'])]), '',
      B('viewer_certificate', ['cloudfront_default_certificate = true']), '',
      tags(N('cdn')),
    ]);
    if (s3) {
      h += '\n\n' + R('data "aws_iam_policy_document" "cloudfront_s3"', [B('statement', [
        'sid = "AllowCloudFrontRead"', 'actions = ["s3:GetObject"]', 'resources = ["${aws_s3_bucket.main.arn}/*"]', '',
        B('principals', ['type = "Service"', 'identifiers = ["cloudfront.amazonaws.com"]']), '',
        B('condition', ['test = "StringEquals"', 'variable = "AWS:SourceArn"', 'values = [aws_cloudfront_distribution.main.arn]']),
      ])]) + '\n\n' + R('resource "aws_s3_bucket_policy" "cloudfront"', ['bucket = aws_s3_bucket.main.id', 'policy = data.aws_iam_policy_document.cloudfront_s3.json']);
    }
    x.o('cloudfront_domain_name', 'aws_cloudfront_distribution.main.domain_name', 'CloudFront distribution domain name');
    x.o('cloudfront_distribution_id', 'aws_cloudfront_distribution.main.id', 'CloudFront distribution ID');
    return h;
  },
});
