/* ==========================================================================
   core.js — Google Cloud service metadata model, HCL builders and
   documentation links. Every resource type used by the generators is a
   real hashicorp/google resource; argument names were checked against the
   hashicorp/google 8.12.0 Registry documentation.
   ========================================================================== */

'use strict';

const PROVIDER_NAME = 'hashicorp/google';
const REGISTRY_BASE = 'https://registry.terraform.io/providers/hashicorp/google/latest/docs/';
// Registry URLs are derived from the resource type, never typed by hand.
function docUrl(t) {
  if (t.startsWith('data.google_')) return REGISTRY_BASE + 'data-sources/' + t.slice(12);
  if (t.startsWith('google_')) return REGISTRY_BASE + 'resources/' + t.slice(7);
  return 'https://registry.terraform.io/providers/hashicorp/google/latest/docs';
}
const GCP = 'https://cloud.google.com/';

/* ---------- HCL value + block builders ---------- */
function hq(s) { return JSON.stringify(String(s)).replace(/\$\{/g, '$${').replace(/%\{/g, '%%{'); }
function hv(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (typeof v === 'string') return hq(v);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    if (v.every(x => x === null || typeof x !== 'object')) return '[' + v.map(hv).join(', ') + ']';
    return '[\n' + v.map(x => indentLines(hv(x), '  ')).join(',\n') + ',\n]';
  }
  const ks = Object.keys(v);
  if (!ks.length) return '{}';
  return '{\n' + ks.map(k => indentLines((/^[A-Za-z_][\w-]*$/.test(k) ? k : hq(k)) + ' = ' + hv(v[k]), '  ')).join('\n') + '\n}';
}
function indentLines(s, ind) { return s.split('\n').map(l => (l ? ind + l : l)).join('\n'); }
const B = (h, b) => ({ h, b });
function renderBlock(h, items, ind = '') {
  const inner = ind + '  ';
  const out = [ind + h + ' {'];
  for (const it of items) {
    if (it === null || it === undefined || it === false) continue;
    if (Array.isArray(it)) { for (const sub of it) out.push(renderBlock(sub.h, sub.b, inner)); continue; }
    if (typeof it === 'string') {
      if (it === '') { out.push(''); continue; }
      out.push(it.split('\n').map(l => (l ? inner + l : '')).join('\n'));
    } else out.push(renderBlock(it.h, it.b, inner));
  }
  out.push(ind + '}');
  return out.join('\n');
}
const R = (h, items) => renderBlock(h, items);
const csv = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
// "key=value, key2=value2" -> { key: value }
const kvList = s => Object.fromEntries(csv(s).map(p => p.split('=').map(x => x.trim())).filter(p => p[0] && p[1] !== undefined));

/* ---------- categories ---------- */
// Display order on the Services page, filters and summary bars.
const CATS = {
  landingzone: { label: 'Landing Zone', color: 'lz' },
  compute: { label: 'Compute', color: 'cmp' },
  storage: { label: 'Storage', color: 'sto' },
  networking: { label: 'Networking', color: 'net' },
  database: { label: 'Database', color: 'db' },
  backup: { label: 'Backup', color: 'bkp' },
  monitoring: { label: 'Monitoring', color: 'mon' },
};

/* ---------- service metadata model ----------
   S({
     id, name, cat, diff ('Beginner'|'Intermediate'|'Advanced'), file (output stem),
     res:      every google type the service can generate (drives Registry links),
     gcpdoc:   official Google Cloud documentation page,
     apis:     service APIs the resources need (enabled by the Project APIs service),
     deps:     IDs of services it usually needs (shown before anything is added),
     suggest(config, has): extra dependency IDs that depend on the configuration,
     kw, desc, use, assume (assumptions), guide (security notes),
     fields:   [{ k, l, t: text|number|bool|select|list|multi, d, o, h, when(config, has), presets }]
               plus layout-only { t: 'section', l } and { t: 'note', l, level },
     gen(c, x): HCL for <file>.tf, or [{ stem, title, desc, body }] for several files.
   })
*/
const SERVICES = [];
const SVC = {};
function S(def) {
  def.fields = def.fields || []; def.deps = def.deps || []; def.kw = def.kw || ''; def.assume = def.assume || []; def.guide = def.guide || []; def.apis = def.apis || [];
  SERVICES.push(def); SVC[def.id] = def;
}
function depsOf(id, cfg, has) {
  const s = SVC[id];
  return [...new Set([...s.deps, ...(s.suggest ? s.suggest(cfg, has) : [])])].filter(d => d !== id && SVC[d]);
}

/* ---------- regions ---------- */
const REGIONS = [
  ['asia-southeast1', 'Singapore'], ['asia-southeast2', 'Jakarta'], ['asia-south1', 'Mumbai'], ['asia-east1', 'Taiwan'],
  ['asia-northeast1', 'Tokyo'], ['australia-southeast1', 'Sydney'], ['us-central1', 'Iowa'], ['us-east1', 'South Carolina'],
  ['us-east4', 'Northern Virginia'], ['us-west1', 'Oregon'], ['northamerica-northeast1', 'Montréal'], ['southamerica-east1', 'São Paulo'],
  ['europe-west1', 'Belgium'], ['europe-west2', 'London'], ['europe-west3', 'Frankfurt'], ['europe-west4', 'Netherlands'], ['europe-north1', 'Finland'],
];
const REGION_LABEL = Object.fromEntries(REGIONS);
// Value groups for the gcp.resourceLocations organization policy, by region prefix.
function locationGroup(region) {
  const p = String(region).split('-')[0];
  return { asia: 'in:asia-locations', australia: 'in:australia-locations', us: 'in:us-locations', northamerica: 'in:northamerica-locations', southamerica: 'in:southamerica-locations', europe: 'in:eu-locations' }[p] || 'in:' + region + '-locations';
}

/* ---------- CIDR helpers (used by the generators and the static checks) ---------- */
function cidrParse(c) {
  const m = String(c).trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!m) return null;
  const o = m.slice(1, 5).map(Number), p = +m[5];
  if (o.some(n => n > 255) || p > 32) return null;
  const ip = ((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3];
  const size = 2 ** (32 - p);
  const start = Math.floor(ip / size) * size;
  return { start, end: start + size - 1, prefix: p, aligned: start === ip };
}
const cidrWithin = (inner, outer) => { const a = cidrParse(inner), b = cidrParse(outer); return !!(a && b && a.start >= b.start && a.end <= b.end); };
const cidrOverlap = (x, y) => { const a = cidrParse(x), b = cidrParse(y); return !!(a && b && a.start <= b.end && b.start <= a.end); };

if (typeof module !== 'undefined') module.exports = { docUrl, hq, hv, R, B, csv, SERVICES, SVC, CATS, REGIONS };
