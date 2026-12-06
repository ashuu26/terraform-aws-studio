'use strict';

S({
  id: 'folders', name: 'Folders', cat: 'landingzone', diff: 'Intermediate', file: 'folders',
  res: ['google_folder'], apis: ['cloudresourcemanager.googleapis.com'],
  gcpdoc: GCP + 'resource-manager/docs/creating-managing-folders',
  kw: 'folder hierarchy organization enterprise blueprint',
  desc: 'Folders under the organization that group projects by environment or team, so policies and IAM are set once.',
  use: 'Any organization with more than a handful of projects. Policies and roles granted on a folder are inherited by everything inside.',
  assume: ['An organization exists (Cloud Identity or Google Workspace) and you hold roles/resourcemanager.folderAdmin on it.'],
  guide: ['Folders have deletion_protection: destroy fails until var.deletion_protection is false.', 'Grant roles to groups on folders rather than to users on projects.'],
  fields: [
    { k: 'model', l: 'Folder model', t: 'select', o: ['Enterprise', 'Standard', 'Custom'], d: 'Standard', h: 'Enterprise follows the Google Cloud enterprise foundations blueprint. Standard suits small teams.' },
    { k: 'custom', l: 'Custom folder names', t: 'text', d: 'Shared, Apps, Sandbox', when: c => c.model === 'Custom' },
    { k: 'parent', l: 'Parent', t: 'select', o: ['Organization', 'Existing folder'], d: 'Organization' },
  ],
  gen(c, x) {
    x.local('folders', hv(folderList(c)));
    const parent = c.parent === 'Existing folder'
      ? '"folders/${' + x.v('parent_folder_id', 'string', 'Numeric ID of the folder the new folders are created under')+ '}"'
      : '"organizations/${' + x.orgId() + '}"';
    x.o('folder_ids', '{ for k, f in google_folder.top : k => f.folder_id }', 'Folder IDs by display name');
    return R('resource "google_folder" "top"', ['for_each = toset(local.folders)', '', 'display_name = each.value', 'parent = ' + parent, x.protect()]);
  },
});
