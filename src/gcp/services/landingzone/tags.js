'use strict';

S({
  id: 'tags', name: 'Resource Manager Tags', cat: 'landingzone', diff: 'Advanced', file: 'tags',
  res: ['google_tags_tag_key', 'google_tags_tag_value', 'google_tags_tag_binding', 'data.google_project'],
  gcpdoc: GCP + 'resource-manager/docs/tags/tags-overview',
  kw: 'tags tag key value binding conditional iam policy',
  desc: 'An organization tag key (environment) with values, bound to the project. Tags drive conditional IAM and org policies.',
  use: 'Write a policy once ("deny external IPs where environment = prod") and let the tag decide where it applies.',
  assume: ['Creating tag keys needs roles/resourcemanager.tagAdmin on the organization; binding needs roles/resourcemanager.tagUser.'],
  guide: ['Tags are not labels: labels are for billing and filtering, tags are for policy.'],
  fields: [
    { k: 'key', l: 'Tag key', t: 'text', d: 'environment' },
    { k: 'values', l: 'Values', t: 'text', d: 'dev, test, prod' },
  ],
  gen(c, x) {
    x.local('tag_values', hv(csv(c.values)));
    x.o('tag_key_id', 'google_tags_tag_key.env.id', 'Tag key resource name (tagKeys/...)');
    return [
      R('resource "google_tags_tag_key" "env"', ['parent = "organizations/${' + x.orgId() + '}"', 'short_name = ' + hq(c.key), 'description = "Deployment environment, used by conditional IAM and organization policies"']),
      R('resource "google_tags_tag_value" "env"', ['for_each = toset(local.tag_values)', '', 'parent = google_tags_tag_key.env.id', 'short_name = each.value']),
      R('resource "google_tags_tag_binding" "project"', [
        '# Binds this environment\'s value to the project. var.environment must be one of local.tag_values.',
        'parent = "//cloudresourcemanager.googleapis.com/projects/${' + x.number() + '}"',
        'tag_value = google_tags_tag_value.env[var.environment].id',
      ]),
    ].join('\n\n');
  },
});
