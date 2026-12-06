/* ==========================================================================
   services/compute — Service accounts, VMs, disks, managed instance groups,
   GKE, Artifact Registry, Cloud Run and Cloud Functions. Workloads run as a
   dedicated service account, never the Compute Engine default account.
   ========================================================================== */

'use strict';

// Public image families (project/family).
const IMAGES = {
  'Debian 12': 'debian-cloud/debian-12',
  'Ubuntu 24.04 LTS': 'ubuntu-os-cloud/ubuntu-2404-lts-amd64',
  'Rocky Linux 9': 'rocky-linux-cloud/rocky-linux-9',
  'Container-Optimized OS': 'cos-cloud/cos-stable',
  'Windows Server 2022': 'windows-cloud/windows-2022',
};
const MACHINES = ['e2-micro', 'e2-small', 'e2-medium', 'e2-standard-2', 'e2-standard-4', 'n2-standard-2', 'n2-standard-4', 'n4-standard-2', 'c3-standard-4', 't2d-standard-2'];
// A tiny web server so health checks and load balancers have something to probe (Debian and Ubuntu).
const WEB_STARTUP = '#!/bin/bash\napt-get update\napt-get install -y nginx\necho "Hello from $(hostname)" > /var/www/html/index.html\nsystemctl enable --now nginx';
const startupScript = image => (/debian|ubuntu/.test(image) ? 'metadata_startup_script = <<-EOT\n' + WEB_STARTUP.split('\n').map(l => '  ' + l).join('\n') + '\nEOT' : null);
// KMS-encrypted resources wait for the encrypter grants to the service agents.
const kmsWait = x => (x.kms() ? 'depends_on = [google_kms_crypto_key_iam_member.agents]' : null);
