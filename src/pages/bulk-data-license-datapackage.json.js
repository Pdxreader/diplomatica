// Free schema of the planned Country Data Pack: the Frictionless datapackage.json that
// ships with the files (tables, columns, types, keys, row counts), without the data.
import { bulkDatapackage } from '../lib/bulk-license.js';

export const GET = () => new Response(JSON.stringify(bulkDatapackage(), null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
