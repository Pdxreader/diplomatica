// Streaming CSV reader for files too large to hold in memory (ForeignAssistance.gov's
// complete dataset is about 3.7 GB). Handles quoted fields with commas, quotes and newlines.
// Yields one object per row, keyed by the header.
export async function* csvRows(stream) {
  let head = null, row = [], cell = '', q = false, pendingQuote = false;
  const decoder = new TextDecoder();
  for await (const chunk of stream) {
    const text = typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (pendingQuote) { // a quote inside a quoted field: "" is a literal quote, anything else ends the field
        pendingQuote = false;
        if (c === '"') { cell += '"'; continue; }
        q = false;
      }
      if (q) { if (c === '"') pendingQuote = true; else cell += c; continue; }
      if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') {
        row.push(cell.endsWith('\r') ? cell.slice(0, -1) : cell); cell = '';
        if (!head) head = row.map((h) => h.replace(/^\uFEFF/, '').trim());
        else if (row.length === head.length) yield Object.fromEntries(head.map((h, j) => [h, row[j]]));
        row = [];
      } else cell += c;
    }
  }
  if (pendingQuote) q = false;
  if (cell || row.length) { row.push(cell); if (head && row.length === head.length) yield Object.fromEntries(head.map((h, j) => [h, row[j]])); }
}
