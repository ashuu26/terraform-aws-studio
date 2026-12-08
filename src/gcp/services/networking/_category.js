/* ==========================================================================
   services/networking — VPC, subnets, firewall, Cloud NAT, load balancing,
   Cloud Armor, DNS, private access to Google services, hybrid connectivity
   and Shared VPC. Subnets are one for_each map; GKE and connector subnets are
   added automatically when those services are selected.
   ========================================================================== */

'use strict';

// The subnets the Subnet service creates for the current selection: [{ key, cidr, secondary, min, max }].
function subnetPlan(c, has) {
  const out = [{ key: 'app', cidr: c.app }, { key: 'data', cidr: c.data }];
  if (has('gke')) out.push({ key: 'gke', cidr: c.gke, secondary: [{ name: 'pods', cidr: c.pods }, { name: 'services', cidr: c.services }] });
  if (has('vpc_connector')) out.push({ key: 'connector', cidr: c.connector, max: 28 });
  return out;
}

// Google front ends that send load balancer health checks and proxied traffic.
const HEALTH_CHECK_RANGES = ['35.191.0.0/16', '130.211.0.0/22'];
// Identity-Aware Proxy TCP forwarding source range.
const IAP_RANGE = '35.235.240.0/20';
