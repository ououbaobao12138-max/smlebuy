import test from 'node:test';
import assert from 'node:assert/strict';
import { getSkuAvailability, getSkuSpecGroups, mergeSkuVariants, normalizeSkuVariants } from './skuNormalize.js';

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
  assert.deepEqual(mergeSkuVariants(existing, []), normalizeSkuVariants(existing));
});

test('complete incoming SKU set replaces old variants and updates fields', () => {
  const existing = [
    { id: '1', name: 'Old A', specs: [{ name: '颜色', value: 'Old A' }] },
    { id: '2', name: 'Old B', specs: [{ name: '颜色', value: 'Old B' }] },
  ];
  const incoming = [
    { id: '1', name: 'New A', price: 12, specs: [{ name: '颜色', value: 'New A' }] },
    { id: '3', name: 'New C', specs: [{ name: '颜色', value: 'New C' }] },
  ];
  const merged = mergeSkuVariants(existing, incoming);
  assert.deepEqual(merged.map((sku) => sku.id), ['1', '3']);
  assert.equal(merged[0].name, 'New A');
  assert.equal(merged[0].price, 12);
});

test('partial incoming SKU set does not replace the complete old set', () => {
  const existing = [
    { id: '1', name: 'Black', stock: 5, specs: [{ name: '颜色', value: 'Black' }] },
    { id: '2', name: 'White', stock: 4, specs: [{ name: '颜色', value: 'White' }] },
  ];
  const merged = mergeSkuVariants(existing, [{ id: '1', stock: 0 }]);
  assert.deepEqual(merged.map((sku) => sku.id), ['1', '2']);
  assert.equal(merged[0].name, 'Black');
  assert.equal(merged[0].stock, 0);
});

test('same-count incoming set with fewer specification fields preserves old set', () => {
  const existing = [
    { id: '1', name: 'Red / M', image: 'https://img/red.jpg', stock: 5, specs: [{ name: '颜色', value: 'Red' }, { name: '尺码', value: 'M' }] },
    { id: '2', name: 'Blue / L', stock: 4, specs: [{ name: '颜色', value: 'Blue' }, { name: '尺码', value: 'L' }] },
  ];
  const merged = mergeSkuVariants(existing, [
    { id: 'new-1', name: 'Red', specs: [{ name: '颜色', value: 'Red' }] },
    { id: 'new-2', name: 'Blue', specs: [{ name: '颜色', value: 'Blue' }] },
  ]);
  assert.deepEqual(merged.map((sku) => sku.id), ['1', '2']);
  assert.equal(merged[0].specs.length, 2);
  assert.equal(merged[0].image, 'https://img/red.jpg');
});

test('same-ID incomplete incoming fields preserve old price stock image and specs', () => {
  const existing = [{
    id: 'sku-1',
    name: 'Red / M',
    price: 15,
    priceCny: 108,
    stock: 8,
    image: 'https://img/sku.jpg',
    specs: [{ name: '颜色', value: 'Red', image: 'https://img/color.jpg' }, { name: '尺码', value: 'M' }],
  }];
  const merged = mergeSkuVariants(existing, [{ id: 'sku-1', stock: 0, specs: [{ name: '颜色', value: 'Crimson' }] }]);
  assert.equal(merged[0].price, 15);
  assert.equal(merged[0].priceCny, 108);
  assert.equal(merged[0].stock, 0);
  assert.equal(merged[0].image, 'https://img/sku.jpg');
  assert.equal(merged[0].specs.length, 2);
  assert.equal(merged[0].specs[0].value, 'Crimson');
  assert.equal(merged[0].specs[0].image, 'https://img/color.jpg');
});

test('deduplicates normalized SKU variants', () => {
  const skus = normalizeSkuVariants([
    { id: '1', name: 'Red', specs: [{ name: '颜色', value: 'Red' }] },
    { id: '1', name: 'Red', specs: [{ name: '颜色', value: 'Red' }] },
  ]);
  assert.equal(skus.length, 1);
});

test('supports wrapped Weidian SKU maps and keeps source IDs', () => {
  const skus = normalizeSkuVariants({
    skuInfo: {
      sku: {
        'source-17': { title: 'Blue', attr_list: [{ attr_title: '颜色', attr_value: 'Blue' }], stock_num: 2 },
      },
    },
  });
  assert.equal(skus.length, 1);
  assert.equal(skus[0].id, 'source-17');
  assert.equal(skus[0].specs[0].name, '颜色');
  assert.equal(skus[0].stock, 2);
});

test('preserves string SKU option values and their map IDs', () => {
  const skus = normalizeSkuVariants({ sku: { 'raw-size-id': '42' } });
  assert.equal(skus.length, 1);
  assert.equal(skus[0].id, 'raw-size-id');
  assert.equal(skus[0].name, '42');
  assert.equal(skus[0].price, undefined);
  assert.equal(skus[0].stock, undefined);
});

test('resolves Weidian attr_ids using source attribute values without inventing fields', () => {
  const skus = normalizeSkuVariants({
    skuInfo: {
      attr_list: [
        { attr_title: '颜色', attr_values: [{ attr_id: 'c1', attr_value: '蓝色', img: 'https://img/blue.jpg' }] },
        { attr_title: '尺码', attr_values: [{ attr_id: 's1', attr_value: '42' }] },
      ],
      sku: { 'raw-1': { attr_ids: 'c1-s1', stock: 3 } },
    },
  });
  assert.equal(skus.length, 1);
  assert.equal(skus[0].id, 'raw-1');
  assert.deepEqual(skus[0].specs.map(({ name, value }) => [name, value]), [['颜色', '蓝色'], ['尺码', '42']]);
  assert.equal(skus[0].specs[0].image, 'https://img/blue.jpg');
  assert.equal(skus[0].price, undefined);
  assert.equal(skus[0].stock, 3);
});

test('duplicate same-ID records merge missing image and stock fields', () => {
  const skus = normalizeSkuVariants([
    { id: 'same', name: 'Blue', specs: [{ name: '颜色', value: 'Blue' }] },
    { id: 'same', name: 'Blue', image: 'https://img/blue.jpg', stock: 0, specs: [{ name: '颜色', value: 'Blue' }] },
  ]);
  assert.equal(skus.length, 1);
  assert.equal(skus[0].image, 'https://img/blue.jpg');
  assert.equal(skus[0].stock, 0);
});

test('image-less SKU remains valid', () => {
  const skus = normalizeSkuVariants([{ id: '2', name: 'L', specs: [{ name: '尺码', value: 'L' }] }]);
  assert.equal(skus.length, 1);
  assert.equal(skus[0].image, undefined);
});

test('image-less SKU specifications still produce selectable options', () => {
  const groups = getSkuSpecGroups([{ id: '2', specs: [{ name: '尺码', value: 'L' }] }]);
  assert.deepEqual(groups, [{ name: '尺码', options: [{ value: 'L', image: '' }] }]);
});

test('only explicit no-SKU status confirms a product has no options', () => {
  assert.equal(getSkuAvailability({}, [], false), 'unknown');
  assert.equal(getSkuAvailability({}, [], true), 'error');
  assert.equal(getSkuAvailability({ skuStatus: 'none' }, [], false), 'none');
  assert.equal(getSkuAvailability({}, [{ id: '1', name: 'A' }], true), 'available');
});
