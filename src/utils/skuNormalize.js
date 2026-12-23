export function normalizeSkuSpecs(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.reduce((result, spec) => {
    if (!spec || typeof spec !== 'object') return result;
    const name = String(spec.name || spec.attrName || spec.attr_title || '').trim();
    const rawValue = spec.value ?? spec.attrValue ?? spec.attr_value ?? spec.name ?? spec.title;
    const specValue = String(rawValue ?? '').trim();
    if (!name || !specValue) return result;
    const key = `${name.toLowerCase()}::${specValue}`;
    if (seen.has(key)) return result;
    seen.add(key);
    const image = String(spec.image || spec.img || '').trim();
    result.push({ name, value: specValue, ...(image ? { image } : {}) });
    return result;
  }, []);
}

export function normalizeSkuVariants(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.reduce((result, sku, index) => {
    if (!sku || typeof sku !== 'object') return result;
    const specs = normalizeSkuSpecs(sku.specs || sku.attributes || sku.attrs);
    const name = String(sku.name || sku.title || sku.value || '').trim();
    const id = String(sku.id ?? sku.sku_id ?? sku.skuId ?? '').trim();
    const image = String(sku.image || sku.img || sku.pic || '').trim();
    if (!name && !specs.length && !image) return result;
    const key = id || `${name || 'sku'}::${specs.map((spec) => `${spec.name}:${spec.value}`).join('|')}::${image}`;
    if (seen.has(key)) return result;
    seen.add(key);

    const priceCny = Number(sku.priceCny ?? sku.priceCnyValue);
    const price = Number(sku.price ?? sku.priceUsd);
    const stockValue = sku.stock ?? sku.quantity ?? sku.inventory;
    const stock = Number.isFinite(Number(stockValue)) ? Number(stockValue) : undefined;

    result.push({
      ...(id ? { id } : { id: `sku-${index + 1}` }),
      name: name || specs.map((spec) => spec.value).join(' / '),
      value: name || specs.map((spec) => spec.value).join(' / '),
      specs,
      ...(image ? { image } : {}),
      ...(Number.isFinite(priceCny) ? { priceCny } : {}),
      ...(Number.isFinite(price) ? { price } : {}),
      ...(stock !== undefined ? { stock } : {}),
    });
    return result;
  }, []);
}

export function mergeSkuVariants(existingValue, incomingValue) {
  const existing = normalizeSkuVariants(existingValue);
  const incoming = normalizeSkuVariants(incomingValue);
  if (!incoming.length) return existing;
  if (!existing.length) return incoming;

  const byKey = new Map();
  for (const sku of existing) {
    const key = String(sku.id || '').trim() || `${sku.name || ''}::${sku.specs.map((spec) => `${spec.name}:${spec.value}`).join('|')}`;
    byKey.set(key, sku);
  }
  for (const sku of incoming) {
    const key = String(sku.id || '').trim() || `${sku.name || ''}::${sku.specs.map((spec) => `${spec.name}:${spec.value}`).join('|')}`;
    byKey.set(key, { ...byKey.get(key), ...sku, specs: sku.specs.length ? sku.specs : byKey.get(key)?.specs || [] });
  }
  return [...byKey.values()];
}
