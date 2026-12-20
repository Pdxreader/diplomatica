#!/usr/bin/env node
// Guards the published heads of state and government (datasets/wikidata-leaders).
// Runs in CI on every pull request and push to main, so a refresh that drops or
// swaps a leader cannot reach the live site without a person checking it first.
//
//   1. Every published name must be justified: listed in approved.json or
//      corrections.json for that country and role, or named in the CIA World
//      Factbook's final edition (February 2026) for that role.
//   2. Compared with the base branch (default origin/main), no country may lose a
//      published role or its whole leaders row. If a role really ended (an office
//      abolished, a territory dropped), list it in allowed-removals.json with an
//      evidence URL.
//
//   node scripts/check-leaders.mjs [--base <git ref>]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { factbookLeaders, rolesOf } from './refresh/wikidata-leaders.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = 'datasets/wikidata-leaders';
const readIf = (rel, d) => (fs.existsSync(path.join(ROOT, rel)) ? JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) : d);
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const leadersRow = (rows) => rows.find((r) => r.field_key === 'government.leaders');

// "Péter Magyar, since 9 May 2026" -> role -> "Péter Magyar"
export function namesByRole(row) {
  const out = new Map();
  for (const i of row?.value?.items ?? []) {
    const name = String(i.text).replace(/,\s*since\b.*$/i, '').trim();
    for (const role of rolesOf({ value: { items: [i] } })) out.set(role, name);
  }
  return out;
}

const namedIn = (name, text) => norm(name).split(/[\s\-.]+/).filter((p) => p.length > 3).some((p) => text.includes(p));

export function checkPublished(published, { approved = [], corrections = [], factbookText = factbookLeaders } = {}) {
  const errors = [];
  const listed = new Set([...approved, ...corrections].map((a) => `${a.entity_id}|${a.role}|${norm(a.name)}`));
  for (const [entityId, row] of published) {
    const fb = factbookText(entityId);
    for (const [role, name] of namesByRole(row)) {
      if (listed.has(`${entityId}|${role}|${norm(name)}`)) continue;
      if (fb[role] && namedIn(name, fb[role])) continue;
      errors.push(`${entityId} ${role}: "${name}" is not in approved.json or corrections.json and is not the Factbook's leader. Check it against an official or news source and add it to ${DIR}/approved.json.`);
    }
  }
  return errors;
}

export function checkRemovals(base, head, allowed = []) {
  const errors = [];
  const ok = new Set(allowed.map((a) => `${a.entity_id}|${a.role}`));
  for (const [entityId, row] of base) {
    const before = namesByRole(row);
    const after = namesByRole(head.get(entityId));
    for (const [role, name] of before) {
      if (after.has(role) || ok.has(`${entityId}|${role}`)) continue;
      errors.push(`${entityId} ${role}: "${name}" was published on the base branch and is gone now. A refresh must not drop a checked leader; if the role really ended, list it in ${DIR}/allowed-removals.json with an evidence URL.`);
    }
  }
  return errors;
}

function headRows() {
  const dir = path.join(ROOT, DIR, 'observations');
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const row = leadersRow(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    if (row) out.set(f.replace(/\.json$/, ''), row);
  }
  return out;
}

function baseRows(ref) {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  try { git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`); } catch { return null; }
  const out = new Map();
  for (const file of git('ls-tree', '--name-only', `${ref}:${DIR}/observations`).split('\n').filter((f) => f.endsWith('.json'))) {
    const row = leadersRow(JSON.parse(git('show', `${ref}:${DIR}/observations/${file}`)));
    if (row) out.set(file.replace(/\.json$/, ''), row);
  }
  return out;
}

function main() {
  const i = process.argv.indexOf('--base');
  const ref = i > 0 ? process.argv[i + 1] : process.env.LEADERS_BASE || 'origin/main';
  const head = headRows();
  const errors = checkPublished(head, { approved: readIf(`${DIR}/approved.json`, []), corrections: readIf(`${DIR}/corrections.json`, []) });
  const base = baseRows(ref);
  if (base) errors.push(...checkRemovals(base, head, readIf(`${DIR}/allowed-removals.json`, [])));
  else console.log(`check-leaders: base ${ref} not found, skipped the removal check.`);
  if (errors.length) {
    console.error(`check-leaders: ${errors.length} problem(s) with the published leaders:\n- ${errors.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`check-leaders: ${head.size} countries' leaders checked${base ? ` against ${ref}` : ''}, all justified, none dropped.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
