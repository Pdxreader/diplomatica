import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePairPath, compareRedirect } from '../src/api/compare-redirect.js';

const pages = new Set(['/compare/japan-vs-south-korea/', '/es/compare/japan-vs-south-korea/']);
const fetchAsset = async (p) => new Response(pages.has(p) ? 'page' : 'not found', { status: pages.has(p) ? 200 : 404 });
const go = (p) => compareRedirect(new Request(`https://diplomatica.io${p}`), fetchAsset);

test('compare pair paths parse, with or without a language', () => {
  assert.deepEqual(parsePairPath('/compare/libya-vs-niger/'), { lang: '', a: 'libya', b: 'niger' });
  assert.deepEqual(parsePairPath('/ja/compare/sri-lanka-vs-maldives/'), { lang: '/ja', a: 'sri-lanka', b: 'maldives' });
  assert.deepEqual(parsePairPath('/compare/puerto-rico-vs-saint-barthelemy'), { lang: '', a: 'puerto-rico', b: 'saint-barthelemy' });
  assert.equal(parsePairPath('/xx/compare/a-vs-b/'), null);
  assert.equal(parsePairPath('/compare/japan-vs-japan/'), null);
  assert.equal(parsePairPath('/compare/'), null);
});

test('curated pages are served, others answer 301 instead of 404', async () => {
  assert.equal((await go('/compare/japan-vs-south-korea/')).status, 200);
  let r = await go('/compare/south-korea-vs-japan/');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('Location'), 'https://diplomatica.io/compare/japan-vs-south-korea/');
  r = await go('/es/compare/south-korea-vs-japan/');
  assert.equal(r.headers.get('Location'), 'https://diplomatica.io/es/compare/japan-vs-south-korea/');
  r = await go('/compare/libya-vs-niger/');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('Location'), 'https://diplomatica.io/compare/?a=libya&b=niger');
  r = await go('/de/compare/libya-vs-niger/');
  assert.equal(r.headers.get('Location'), 'https://diplomatica.io/compare/?a=libya&b=niger');
  assert.equal((await go('/compare/not-a-pair/')).status, 404);
});
