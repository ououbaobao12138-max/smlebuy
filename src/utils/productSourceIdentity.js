export function extractWeidianItemId(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw, 'https://xsomsiadd.net');
    const itemId = parsed.searchParams.get('itemID')
      || parsed.searchParams.get('itemId')
      || parsed.searchParams.get('id');
    const normalizedId = String(itemId || '').trim();
    if (/^\d+$/.test(normalizedId)) return normalizedId;
  } catch {
    // Fall through to the link-pattern fallback.
  }
  const encodedMatch = raw.match(/(?:itemID|itemId|id)(?:=|%3D)(\d+)/i);
  const plainMatch = raw.match(/(?:itemID|itemId|id)[=:%](\d+)/i);
  const pathMatch = raw.match(/\/item(?:\/|\/detail\/)?(\d+)/i);
  const match = encodedMatch || plainMatch || pathMatch;
  return match?.[1] ? String(match[1]).trim() : '';
}

export function getProductSourceIdentity(product) {
  const explicitPlatform = String(product?.sourcePlatform || '').trim().toLowerCase();
  const explicitId = String(product?.sourceProductId || '').trim();
  if (explicitPlatform && explicitId) {
    const normalizedExplicitId = String(explicitId).replace(/^weidian-?/i, '').trim();
    if (/^\d+$/.test(normalizedExplicitId)) {
      return { sourcePlatform: explicitPlatform, sourceProductId: normalizedExplicitId };
    }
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

export function buildProductDetailPath(product, options = {}) {
  const identity = getProductSourceIdentity(product);
  if (identity.sourcePlatform === 'weidian' && identity.sourceProductId) {
    const inventory = Array.isArray(options.inventory) ? options.inventory : [];
    const shopId = String(options.shopId ?? product?.shopId ?? 'main');
    if (inventory.length) {
      const matches = inventory.filter((candidate) => {
        if (candidate?.status === 'Draft') return false;
        if (String(candidate?.shopId || 'main') !== shopId) return false;
        const candidateIdentity = getProductSourceIdentity(candidate);
        return candidateIdentity.sourcePlatform === 'weidian'
          && candidateIdentity.sourceProductId === identity.sourceProductId;
      });
      if (matches.length !== 1) {
        const databaseId = String(product?.id ?? '').trim();
        return databaseId ? `/product/${encodeURIComponent(databaseId)}` : '';
      }
    }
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
    let sourceProductId = String(sourceMatch[1] || '').trim();
    try { sourceProductId = decodeURIComponent(sourceProductId); } catch { /* keep raw key */ }
    sourceProductId = String(sourceProductId).replace(/^weidian-?/i, '').trim();
    matches = liveProducts.filter((product) => {
      const identity = getProductSourceIdentity(product);
      return identity.sourcePlatform === 'weidian' && identity.sourceProductId === sourceProductId;
    });
  } else {
    matches = liveProducts.filter((product) => String(product?.id ?? '') === key);
  }
  if (matches.length === 1) return { status: 'found', product: matches[0], matches };
  if (matches.length > 1) return { status: 'ambiguous', product: null, matches };
  return { status: 'not-found', product: null, matches: [] };
}
