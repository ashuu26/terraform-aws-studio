'use strict';

S({
  id: 'iam', name: 'IAM Bindings', cat: 'landingzone', diff: 'Beginner', file: 'iam',
  res: ['google_project_iam_member'],
  gcpdoc: GCP + 'iam/docs/overview',
  kw: 'iam role binding group access permission',
  desc: 'Grants predefined roles on the project to Google groups, without touching bindings made elsewhere.',
  use: 'Give teams access by group: developers get editor-like roles in dev and viewer in prod.',
  guide: ['google_project_iam_member is additive and safe; google_project_iam_policy replaces every binding in the project and can lock you out.', 'Grant to groups (group:) rather than users, and avoid the basic roles (owner, editor) outside sandboxes.'],
  fields: [
    { k: 'bindings', l: 'Bindings (role=member, comma separated)', t: 'text', d: 'roles/viewer=group:platform-team@example.com, roles/logging.viewer=group:sre@example.com', h: 'Members look like group:team@example.com, user:alice@example.com or serviceAccount:name@project.iam.gserviceaccount.com.' },
  ],
  gen(c, x) {
    const list = csv(c.bindings).map(p => { const i = p.indexOf('='); return i > 0 ? { role: p.slice(0, i).trim(), member: p.slice(i + 1).trim() } : null; }).filter(Boolean);
    x.v('iam_bindings', 'list(object({\n  role   = string\n  member = string\n}))', 'Project-level role grants. Each member is group:, user: or serviceAccount:', list,
      { condition: 'alltrue([for b in var.iam_bindings : can(regex("^(group|user|serviceAccount|domain|principalSet|principal):", b.member)) && startswith(b.role, "roles/")])', error: 'Each binding needs a roles/... role and a member such as group:team@example.com.' });
    x.o('iam_bindings', 'keys(google_project_iam_member.bindings)', 'Role grants managed by this configuration');
    return R('resource "google_project_iam_member" "bindings"', ['for_each = { for b in var.iam_bindings : "${b.role} ${b.member}" => b }', '', x.p, 'role = each.value.role', 'member = each.value.member']);
  },
});
