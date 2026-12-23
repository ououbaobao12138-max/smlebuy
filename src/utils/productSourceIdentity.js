export function extractWeidianItemId(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw, 'https://xsomsiadd.net');
    const itemId = parsed.searchParams.get('itemID') || parsed.searchParams.get('itemId') || parsed.searchParams.get('id');
    return /^\d+$/.test(String(itemId || '').trim()) ? String(itemId).trim() : '';
  } catch {
    const match = raw.match(/(?:itemID|itemId|id)[=%](\d+)/i);
    return match?.[1] || '';
  }
}

export function getProductSourceIdentity(product) {
  const explicitPlatform = String(product?.sourcePlatform || '').trim().toLowerCase();
  const explicitId = String(product?.sourceProductId || '').trim();
  if (explicitPlatform && explicitId) {
    return { sourcePlatform: explicitPlatform, sourceProductId: explicitId };
  }
  const weidianId = extractWeidianItemId(product?.weidian_url);
  if (weidianId) return { sourcePlatform: 'weidian', sourceProductId: weidianId };
  return { sourcePlatform: '', sourceProductId: '' };
}

export function normalizeProductSourceFields(product) {
  const identity = getProductSourceIdentity(product);
  return {
    ...product,
    sourcePlatform: identity.sourcePlatform,
    sourceProductId: identity.sourceProductId,
  };
}

export function buildProductDetailPath(product) {
  const identity = getProductSourceIdentity(product);
  if (identity.sourcePlatform === 'weidian' && identity.sourceProductId) {
    return `/product/weidian-${encodeURIComponent(identity.sourceProductId)}`;
  }
  const databaseId = String(product?.id ?? '').trim();
  return databaseId ? `/product/${encodeURIComponent(databaseId)}` : '';
}

export function resolveProductRouteMatch({ inventory = [], shopId = '', routeKey = '' }) {
  const key = String(routeKey || '').trim();
  const liveProducts = inventory.filter((product) =>
    product?.status !== 'Draft' &&
    String(product?.shopId || 'main') === String(shopId)
  );
  let matches = [];
  const sourceMatch = key.match(/^weidian-(.+)$/i);
  if (sourceMatch) {
    const sourceProductId = decodeURIComponent(sourceMatch[1]);
    matches = liveProducts.filter((product) => {
      const identity = getProductSourceIdentity(product);
      return identity.sourcePlatform === 'weidian' && identity.sourceProductId === sourceProductId;
    });
  } else {
    matches = liveProducts.filter((product) => String(product?.id ?? '') === key);
  }
  if (matches.length === 1) return { status: 'found', product: matches[0] };
  if (matches.length > 1) return { status: 'ambiguous', product: null };
  return { status: 'not-found', product: null };
}
