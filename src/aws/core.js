/* ==========================================================================
   core.js — AWS registry links, HCL value and block builders, categories and
   the service registry (S, SERVICES, SVC, depsOf). Every service registers
   itself from its own file under services/<category>/ (see manifest.json).
   ========================================================================== */

'use strict';

const REGISTRY_BASE = 'https://registry.terraform.io/providers/hashicorp/aws/latest/docs/';
function docUrl(t) {
  if (t === 'data.archive_file') return 'https://registry.terraform.io/providers/hashicorp/archive/latest/docs/data-sources/file';
  if (t.startsWith('data.aws_')) return REGISTRY_BASE + 'data-sources/' + t.slice(9);
  return REGISTRY_BASE + 'resources/' + t.replace(/^aws_/, '');
}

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
  const allScalar = ks.every(k => v[k] === null || typeof v[k] !== 'object');
  return '{\n' + ks.map(k => indentLines((/^[A-Za-z_][\w-]*$/.test(k) ? k : hq(k)) + ' = ' + hv(v[k]), '  ')).join('\n') + '\n}';
}
function indentLines(s, ind) { return s.split('\n').map(l => (l ? ind + l : l)).join('\n'); }
const B = (h, b) => ({ h, b });
function renderBlock(h, items, ind = '') {
  const inner = ind + '  ';
  const out = [ind + h + ' {'];
  for (const it of items) {
    if (it === null || it === undefined || it === false) continue;
    if (typeof it === 'string') {
      if (it === '') { out.push(''); continue; }
      const lines = it.split('\n');
      out.push(lines.map(l => (l ? inner + l : '')).join('\n'));
    } else out.push(renderBlock(it.h, it.b, inner));
  }
  out.push(ind + '}');
  return out.join('\n');
}
const R = (h, items) => renderBlock(h, items);
const N = s => `"\${local.name_prefix}-${s}"`;
const tags = (nameExpr, extra) => {
  const lines = ['Name = ' + nameExpr];
  if (extra) for (const k of Object.keys(extra)) lines.push(k + ' = ' + extra[k]);
  return 'tags = {\n' + lines.map(l => '  ' + l).join('\n') + '\n}';
};
const csv = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

/* ---------- Service definitions ----------
   field: { k, l, t: text|number|bool|select|list|multi, d, o, h, when, presets }
     multi    checkboxes; the value is a comma-separated string of the ticked options.
     when     (config, has) => bool; hides the field in the drawer when false.
     presets  select only: { option: { otherKey: value } } applied when that option is picked.
   layout-only entries (no k): { t: 'section', l } and { t: 'note', l, level: 'info'|'warn' }.
   service extras:
     suggest(config, has)  extra dependency IDs that depend on the configuration.
     guide                 educational security and compliance notes shown in the drawer.
     gen(c, x)             returns HCL for <file>.tf, or [{ stem, title, body }] for several files.
*/
// Display order on the Services page, filters and summary bars. Landing Zone comes first.
const CATS = {
  landingzone: { label: 'Landing Zone', color: 'lz' },
  networking: { label: 'Networking', color: 'net' },
  compute: { label: 'Compute', color: 'cmp' },
  database: { label: 'Database', color: 'db' },
  storage: { label: 'Storage', color: 'sto' },
  backup: { label: 'Backup', color: 'bkp' },
  monitoring: { label: 'Monitoring', color: 'mon' },
};

const SERVICES = [];
// Filled as services register, so every file under services/ can add one.
const SVC = {};
function S(def) { def.fields = def.fields || []; def.deps = def.deps || []; def.kw = def.kw || ''; def.assume = def.assume || []; def.guide = def.guide || []; SERVICES.push(def); SVC[def.id] = def; }
// Static deps plus the ones a service suggests for its current configuration.
function depsOf(id, cfg, has) {
  const s = SVC[id];
  return [...new Set([...s.deps, ...(s.suggest ? s.suggest(cfg, has) : [])])].filter(d => d !== id && SVC[d]);
}
