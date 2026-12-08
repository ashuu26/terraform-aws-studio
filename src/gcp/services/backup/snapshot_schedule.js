'use strict';

S({
  id: 'snapshot_schedule', name: 'Snapshot Schedule', cat: 'backup', diff: 'Beginner', file: 'snapshot_schedule',
  res: ['google_compute_resource_policy', 'google_compute_disk_resource_policy_attachment'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'compute/docs/disks/scheduled-snapshots',
  suggest: () => ['instance'], kw: 'snapshot schedule disk backup daily retention',
  desc: 'A daily disk snapshot schedule, attached to the VM boot disks and the data disk.',
  use: 'Cheap, incremental disk-level backups with automatic expiry.',
  fields: [
    { k: 'time', l: 'Start time (UTC, HH:00)', t: 'text', d: '04:00' },
    { k: 'days', l: 'Keep snapshots (days)', t: 'number', d: 14 },
  ],
  gen(c, x) {
    x.o('snapshot_policy', 'google_compute_resource_policy.snapshots.self_link', 'Snapshot schedule resource policy');
    const out = [R('resource "google_compute_resource_policy" "snapshots"', [
      'name = ' + x.n('daily-snapshots'), x.p, 'region = var.region', '',
      B('snapshot_schedule_policy', [
        B('schedule', [B('daily_schedule', ['days_in_cycle = 1', `start_time = "${c.time}"`])]), '',
        B('retention_policy', ['max_retention_days = ' + (+c.days), 'on_source_disk_delete = "KEEP_AUTO_SNAPSHOTS"']), '',
        B('snapshot_properties', ['storage_locations = [var.region]', 'guest_flush = false']),
      ]),
    ])];
    if (x.has('instance')) out.push(R('resource "google_compute_disk_resource_policy_attachment" "boot"', ['# Boot disks are named after their VM.', 'for_each = google_compute_instance.vm', '', 'name = google_compute_resource_policy.snapshots.name', x.p, 'disk = each.value.name', 'zone = each.value.zone']));
    if (x.has('disk')) out.push(R('resource "google_compute_disk_resource_policy_attachment" "data"', ['name = google_compute_resource_policy.snapshots.name', x.p, 'disk = google_compute_disk.data.name', 'zone = google_compute_disk.data.zone']));
    return out.join('\n\n');
  },
});
