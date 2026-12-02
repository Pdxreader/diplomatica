// Licensing gate for anything we sell (bulk files, premium exports):
// only rows whose license allows commercial use without conditions may go in.

export function exportable(rows, licenses) {
  const kept = [];
  const refused = {};
  for (const r of rows) {
    const lic = licenses.get(r.license_id);
    if (lic?.commercial === 'yes') kept.push(r);
    else refused[r.license_id ?? 'missing'] = (refused[r.license_id ?? 'missing'] ?? 0) + 1;
  }
  return { kept, refused };
}
