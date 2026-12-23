import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeSkuVariants, normalizeSkuVariants } from './skuNormalize.js';

test('normalizes multi-spec SKU without fabricating missing values', () => {
  const skus = normalizeSkuVariants([
    { id: '1', title: 'Red;M', specs: [{ name: '颜色', value: 'Red' }, { name: '尺码', value: 'M' }], image: 'https://img/1.jpg', stock: 3 },
  ]);
  assert.equal(skus.length, 1);
  assert.equal(skus[0].stock, 3);
  assert.equal(skus[0].specs.length, 2);
});

test('empty incoming SKU preserves existing SKU', () => {
  const existing = [{ id: '1', name: 'Black', specs: [{ name: '颜色', value: 'Black' }] }];
  assert.deepEqual(mergeSkuVariants(existing, []), existing);
});

test('deduplicates normalized SKU variants', () => {
  const skus = normalizeSkuVariants([
    { id: '1', name: 'Red', specs: [{ name: '颜色', value: 'Red' }] },
    { id: '1', name: 'Red', specs: [{ name: '颜色', value: 'Red' }] },
  ]);
  assert.equal(skus.length, 1);
});

test('image-less SKU remains valid', () => {
  const skus = normalizeSkuVariants([{ id: '2', name: 'L', specs: [{ name: '尺码', value: 'L' }] }]);
  assert.equal(skus.length, 1);
  assert.equal(skus[0].image, undefined);
});
