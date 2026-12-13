// Prints the current_value view of the datasets in the working directory as JSON:
// { entityId: { fieldKey: row } }. Run with cwd set to a checkout (or an extracted
// `git archive`) of datasets/ and data/; the view logic is always the current
// src/lib/data.js, so two snapshots differ only because the data differs.
//
//   node scripts/lib/current-snapshot.mjs > snapshot.json
import { getEntities, currentValues } from '../../src/lib/data.js';

const KEEP = ['period', 'as_of', 'retrieved_at', 'source_id', 'license_id', 'method', 'value', 'value_num', 'unit', 'release', 'url'];
const out = {};
for (const e of getEntities()) {
  const m = {};
  for (const [k, r] of currentValues(e.id)) m[k] = Object.fromEntries(KEEP.filter((x) => r[x] !== undefined).map((x) => [x, r[x]]));
  out[e.id] = m;
}
process.stdout.write(JSON.stringify(out));
