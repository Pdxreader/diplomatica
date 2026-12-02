import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuantity, cleanHtml, decodeEntities, slugify } from '../scripts/lib/text.mjs';

test('parseQuantity reads Factbook values', () => {
  assert.deepEqual(parseQuantity('$3.732 trillion (2024 est.)'), { value: 3.732e12, unit: 'USD', year: 2024 });
  assert.deepEqual(parseQuantity('68,512,806 (2025 est.)'), { value: 68512806, unit: null, year: 2025 });
  assert.deepEqual(parseQuantity('-0.45% (2025 est.)'), { value: -0.45, unit: '%', year: 2025 });
  assert.equal(parseQuantity('643,801 sq km').value, 643801);
  assert.equal(parseQuantity('none').value, null);
});

test('cleanHtml keeps only safe tags', () => {
  assert.equal(cleanHtml('<b>note:</b> a<br><br>b <script>x</script>'), '<strong>note:</strong> a<br><br>b x');
  assert.equal(cleanHtml('<a href="javascript:x" onclick="y">link</a>'), 'link');
  assert.equal(cleanHtml('1 < 2 & 3'), '1 &lt; 2 &amp; 3');
});

test('entities and slugs', () => {
  assert.equal(decodeEntities('C&ocirc;te d&#39;Ivoire'), "Côte d'Ivoire");
  assert.equal(slugify("Cote d'Ivoire"), 'cote-divoire');
  assert.equal(slugify('Bosnia & Herzegovina'), 'bosnia-and-herzegovina');
});
