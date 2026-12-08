'use strict';

S({
  id: 'org_policy', name: 'Organization Policies', cat: 'landingzone', diff: 'Intermediate', file: 'org_policy',
  res: ['google_org_policy_policy'], apis: ['orgpolicy.googleapis.com'],
  gcpdoc: GCP + 'resource-manager/docs/organization-policy/overview',
  kw: 'org policy constraint guardrail governance location restriction',
  desc: 'Guardrails enforced by Google Cloud itself: allowed regions, no service account keys, no public buckets, OS Login.',
  use: 'Preventive controls that hold no matter who deploys or how: the console, gcloud or Terraform.',
  assume: ['Setting a policy needs roles/orgpolicy.policyAdmin on the organization, even for a project-level policy.'],
  guide: ['Policies set on the organization or a folder are inherited; a project policy can only tighten an inherited boolean constraint when it is not overridden higher up.', 'Test new constraints with dry_run_spec before enforcing them on production.'],
  fields: [
    { k: 'scope', l: 'Apply to', t: 'select', o: ['Project', 'Organization'], d: 'Project' },
    { k: 'constraints', l: 'Constraints', t: 'multi', o: Object.keys(ORG_CONSTRAINTS), d: 'Restrict resource locations, Disable service account key creation, Enforce uniform bucket-level access, Enforce public access prevention, Require OS Login' },
  ],
  gen(c, x) {
    const parent = c.scope === 'Organization' ? '"organizations/${' + x.orgId() + '}"' : '"projects/${local.project_id}"';
    const picked = csv(c.constraints).filter(k => ORG_CONSTRAINTS[k]).map(k => ORG_CONSTRAINTS[k]);
    const bools = picked.filter(p => p[1] === 'bool').map(p => p[0]);
    const out = [];
    const policyName = expr => (c.scope === 'Organization' ? '"organizations/${' + x.orgId() + '}/policies/' + expr + '"' : '"projects/${local.project_id}/policies/' + expr + '"');
    if (bools.length) {
      x.local('org_policy_booleans', hv(bools));
      out.push(R('resource "google_org_policy_policy" "boolean"', [
        'for_each = toset(local.org_policy_booleans)', '',
        'name = ' + policyName('${each.value}'), 'parent = ' + parent, '',
        B('spec', [B('rules', ['enforce = "TRUE"'])]),
      ]));
    }
    if (picked.some(p => p[1] === 'locations')) {
      x.v('allowed_locations', 'list(string)', 'Value groups or locations allowed by gcp.resourceLocations', [locationGroup(x.g.region)]);
      out.push(R('resource "google_org_policy_policy" "locations"', [
        '# Resources can only be created in these locations (global resources are not affected).',
        'name = ' + policyName('gcp.resourceLocations'), 'parent = ' + parent, '',
        B('spec', [B('rules', [B('values', ['allowed_values = var.allowed_locations'])])]),
      ]));
    }
    if (picked.some(p => p[1] === 'deny')) {
      out.push(R('resource "google_org_policy_policy" "vm_external_ip"', [
        '# No VM may have an external IP: egress goes through Cloud NAT and admin access through IAP.',
        'name = ' + policyName('compute.vmExternalIpAccess'), 'parent = ' + parent, '',
        B('spec', [B('rules', ['deny_all = "TRUE"'])]),
      ]));
    }
    if (!out.length) out.push('# No constraints selected.');
    x.o('org_policy_constraints', hv(picked.map(p => p[0])), 'Organization policy constraints enforced by this configuration');
    return out.join('\n\n');
  },
});
