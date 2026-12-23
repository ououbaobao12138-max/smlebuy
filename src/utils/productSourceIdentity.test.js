import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductDetailPath,
  extractWeidianItemId,
  getProductSourceIdentity,
  resolveProductRouteMatch,
} from './productSourceIdentity.js';

test('extracts Weidian itemID and preserves it as a string', () => {
  assert.equal(extractWeidianItemId('https://weidian.com/item.html?itemID=7875547197'), '7875547197');
  assert.equal(extractWeidianItemId('https://weidian.com/item.html?itemId=7875547197'), '7875547197');
});

test('builds source route and keeps database ID fallback', () => {
  assert.equal(buildProductDetailPath({ id: 'db-1', weidian_url: 'https://weidian.com/item.html?itemID=7875547197' }), '/product/weidian-7875547197');
  assert.equal(buildProductDetailPath({ id: 'db-2' }), '/product/db-2');
});

test('route source identity is scoped by shop and rejects duplicates', () => {
  const inventory = [
    { id: 'a', shopId: 'ta', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7875547197' },
  ];
  assert.equal(resolveProductRouteMatch({ inventory, shopId: 'ta', routeKey: 'weidian-7875547197' }).status, 'found');
  assert.equal(resolveProductRouteMatch({ inventory, shopId: 'main', routeKey: 'weidian-7875547197' }).status, 'not-found');

  const duplicates = [
    { id: 'a', shopId: 'ta', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7875547197' },
    { id: 'b', shopId: 'ta', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7875547197' },
  ];
  assert.equal(resolveProductRouteMatch({ inventory: duplicates, shopId: 'ta', routeKey: 'weidian-7875547197' }).status, 'ambiguous');
});

test('explicit source fields are reused before URL derivation', () => {
  assert.deepEqual(getProductSourceIdentity({ sourcePlatform: 'weidian', sourceProductId: '123', weidian_url: '' }), {
    sourcePlatform: 'weidian', sourceProductId: '123',
  });
});


test('keeps duplicate source records ambiguous', () => {
  const inventory = [
    { id: '179240381135100', shopId: 'lixx', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7748606280' },
    { id: 'd587223e-fa19-47ba-96ef-f486c30f4d40', shopId: 'lixx', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7748606280' },
  ];
  const result = resolveProductRouteMatch({ inventory, shopId: 'lixx', routeKey: 'weidian-7748606280' });
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.matches.length, 2);
});

test('extracts alternate and encoded Weidian link formats', () => {
  assert.equal(extractWeidianItemId('https://weidian.com/item.html?itemID%3D7748606280'), '7748606280');
  assert.equal(extractWeidianItemId('https://weidian.com/item/7748606280'), '7748606280');
});

test('duplicate source cards fall back to database ID route', () => {
  const inventory = [
    { id: '179240381135100', shopId: 'lixx', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7748606280' },
    { id: 'd587223e-fa19-47ba-96ef-f486c30f4d40', shopId: 'lixx', status: 'Live', weidian_url: 'https://weidian.com/item.html?itemID=7748606280' },
  ];
  assert.equal(buildProductDetailPath(inventory[0], { inventory, shopId: 'lixx' }), '/product/179240381135100');
});
