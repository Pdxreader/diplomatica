// Country images: every image row names its creator, source and a known license,
// and every file it points to exists. Photo licenses map from Commons codes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { licenseId } from '../scripts/media/commons-photos.mjs';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const licenses = new Set(read('data/licenses.json').map((l) => l.id));
const entities = new Set(read('data/entities.json').map((e) => e.id));

test('media rows carry creator, source, license and alt text, and their files exist', () => {
  for (const m of read('data/media.json')) {
    assert.ok(entities.has(m.entity_id), `unknown entity ${m.entity_id}`);
    for (const k of ['kind', 'path', 'alt', 'creator', 'source_url', 'license_id']) assert.ok(m[k], `${m.entity_id} ${m.kind} missing ${k}`);
    assert.ok(licenses.has(m.license_id), `${m.entity_id} ${m.kind}: unknown license ${m.license_id}`);
    assert.ok(fs.existsSync(`public${m.path}`), `missing file public${m.path}`);
    if (m.license_id.startsWith('cc-by')) assert.ok(!/^unknown/i.test(m.creator), `${m.entity_id} ${m.kind}: CC BY needs a named author`);
    if (m.path_small) assert.ok(fs.existsSync(`public${m.path_small}`), `missing file public${m.path_small}`);
  }
});

test('Commons license codes: only licenses that allow commercial reuse pass', () => {
  assert.equal(licenseId('cc-by-sa-4.0'), 'cc-by-sa-4.0');
  assert.equal(licenseId('cc-by-sa-3.0-de'), 'cc-by-sa-3.0');
  assert.equal(licenseId('cc-by-2.0'), 'cc-by-2.0');
  assert.equal(licenseId('cc0'), 'cc0-1.0');
  assert.equal(licenseId('pd'), 'public-domain');
  for (const bad of ['cc-by-nc-sa-4.0', 'cc-by-nd-4.0', 'gfdl', 'fair use', '', null]) assert.equal(licenseId(bad), null, String(bad));
  for (const id of ['cc-by-sa-4.0', 'cc-by-sa-3.0', 'cc-by-2.0', 'cc0-1.0', 'public-domain']) assert.ok(licenses.has(id), id);
});
