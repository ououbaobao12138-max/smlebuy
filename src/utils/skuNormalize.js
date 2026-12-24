export function normalizeSkuSpecs(value) {
  const entries = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.entries(value).map(([name, specValue]) => ({ name, value: specValue }))
      : [];
  const seen = new Set();
  return entries.reduce((result, spec) => {
    if (!spec || typeof spec !== 'object') return result;
    const name = String(spec.name || spec.attrName || spec.attr_name || spec.attr_title || spec.attrTitle || spec.propertyName || spec.property_name || '').trim();
    const rawValue = spec.value ?? spec.attrValue ?? spec.attr_value ?? spec.label ?? spec.title ?? spec.text;
    const specValue = String(rawValue ?? '').trim();
    if (!name || !specValue) return result;
    const key = `${name.toLowerCase()}::${specValue}`;
    if (seen.has(key)) return result;
    seen.add(key);
    const imageValue = spec.image || spec.img || spec.pic || spec.imageUrl || '';
    const image = String(typeof imageValue === 'object' ? imageValue.url || imageValue.src || '' : imageValue).trim();
    const id = spec.id ?? spec.attr_id ?? spec.attrId;
    result.push({ ...(id != null && String(id).trim() ? { id: String(id).trim() } : {}), name, value: specValue, ...(image ? { image } : {}) });
    return result;
  }, []);
}

export function normalizeSkuVariants(value, inheritedAttributes = []) {
  const isSkuRecord = value && typeof value === 'object' && !Array.isArray(value) &&
    ['id', 'sku_id', 'skuId', 'name', 'title', 'specs'].some((key) => value[key] != null);
  const attributes = Array.isArray(inheritedAttributes) ? inheritedAttributes : [];
  const nested = value && typeof value === 'object' && !Array.isArray(value)
    ? value.skus || value.variants || value.skuList || value.sku_list || value.skuInfo || value.sku_info || value.skuProperties || value.sku_properties || (!isSkuRecord ? value.sku : null)
    : null;
  if (nested && nested !== value) {
    const wrapperAttributes = value.attr_list || value.attrList || value.attributes ||
      nested.attr_list || nested.attrList || nested.attributes || attributes;
    const nestedValue = nested.sku || nested.skus || nested.skuList || nested.sku_list || nested;
    return normalizeSkuVariants(nestedValue, wrapperAttributes);
  }
  let entries;
  if (Array.isArray(value)) {
    entries = value.map((sku) => [String(sku?.id ?? sku?.sku_id ?? sku?.skuId ?? ''), sku]);
  } else if (value && typeof value === 'object') {
    entries = Object.entries(value);
  } else {
    return [];
  }
  const seen = new Map();
  return entries.reduce((result, [sourceId, sku]) => {
    if (typeof sku === 'string') {
      const name = sku.trim();
      if (!name) return result;
      const id = String(sourceId || '').trim();
      const key = id || name;
      if (seen.has(key)) return result;
      seen.set(key, result.length);
      result.push({ ...(id ? { id } : {}), name, value: name, specs: [] });
      return result;
    }
    if (!sku || typeof sku !== 'object') return result;
    const rawSpecs = sku.specs || sku.attributes || sku.attrs || sku.properties || sku.props;
    let specs = normalizeSkuSpecs(rawSpecs);
    const rawTitle = String(sku.name || sku.title || sku.value || sku.label || sku.attr_value || sku.attrValue || '').trim();
    if (!specs.length && attributes.length) {
      const attrIds = Array.isArray(sku.attr_ids || sku.attrIds)
        ? (sku.attr_ids || sku.attrIds).map(String)
        : String(sku.attr_ids || sku.attrIds || '').split(/[-_,]/).filter(Boolean);
      const byId = new Map();
      for (const attr of attributes) {
        const attrName = String(attr.attr_title || attr.attrTitle || attr.attr_name || attr.attrName || attr.name || '').trim();
        const values = attr.attr_values || attr.attrValues || attr.values || [];
        for (const option of Array.isArray(values) ? values : []) {
          const optionId = String(option.attr_id ?? option.attrId ?? option.id ?? '').trim();
          const optionValue = String(option.attr_value ?? option.attrValue ?? option.value ?? option.name ?? '').trim();
          if (optionId && attrName && optionValue) {
            byId.set(optionId, {
              id: optionId,
              name: attrName,
              value: optionValue,
              ...(option.img || option.image ? { image: option.img || option.image } : {}),
            });
          }
        }
      }
      specs = attrIds.map((attrId) => byId.get(attrId)).filter(Boolean);
      if (!specs.length && rawTitle) {
        const parts = rawTitle.split(/[;；]/).map((part) => part.trim()).filter(Boolean);
        specs = parts.map((part, index) => {
          const attr = attributes[index];
          const attrName = String(attr?.attr_title || attr?.attrTitle || attr?.attr_name || attr?.attrName || attr?.name || '').trim();
          const options = attr?.attr_values || attr?.attrValues || attr?.values || [];
          const option = (Array.isArray(options) ? options : []).find((item) =>
            String(item.attr_value ?? item.attrValue ?? item.value ?? item.name ?? '').trim() === part);
          return attrName ? {
            name: attrName,
            value: part,
            ...(option?.img || option?.image ? { image: option.img || option.image } : {}),
          } : null;
        }).filter(Boolean);
      }
    }
    const name = rawTitle || specs.map((spec) => spec.value).join(' / ');
    const rawId = sku.id ?? sku.sku_id ?? sku.skuId ?? sourceId;
    const id = String(rawId ?? '').trim();
    const imageValue = sku.image || sku.img || sku.pic || sku.imageUrl || '';
    const image = String(typeof imageValue === 'object' ? imageValue.url || imageValue.src || '' : imageValue).trim();
    if (!id && !name && !specs.length && !image) return result;
    const key = id || `${name || 'sku'}::${specs.map((spec) => `${spec.name}:${spec.value}`).join('|')}::${image}`;
    const parseNumber = (raw) => {
      if (raw == null || (typeof raw === 'string' && !raw.trim())) return undefined;
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : undefined;
    };
    const priceCny = parseNumber(sku.priceCny ?? sku.price_cny ?? sku.priceCnyValue ?? sku.origin_price ?? sku.originPrice);
    const price = parseNumber(sku.price ?? sku.priceUsd ?? sku.price_usd);
    const stock = parseNumber(sku.stock ?? sku.quantity ?? sku.inventory ?? sku.stock_num ?? sku.stockNum);

    const normalizedSku = {
      ...(id ? { id } : {}),
      ...(name ? { name, value: name } : {}),
      specs,
      ...(image ? { image } : {}),
      ...(Number.isFinite(priceCny) ? { priceCny } : {}),
      ...(Number.isFinite(price) ? { price } : {}),
      ...(stock !== undefined ? { stock } : {}),
    };
    if (seen.has(key)) {
      const existingIndex = seen.get(key);
      result[existingIndex] = mergeSku(result[existingIndex], normalizedSku, true);
      return result;
    }
    seen.set(key, result.length);
    result.push(normalizedSku);
    return result;
  }, []);
}

function skuKey(sku) {
  return String(sku.id || '').trim() || `${sku.name || ''}::${sku.specs.map((spec) => `${spec.name}:${spec.value}`).join('|')}`;
}

function skuSetCompleteness(skus) {
  return skus.reduce((score, sku) => score +
    sku.specs.length +
    ['id', 'name', 'image', 'price', 'priceCny', 'stock'].filter((field) => sku[field] != null).length,
  0);
}

function mergeSku(existing, incoming) {
  const mergedSpecs = [...existing.specs];
  for (const spec of incoming.specs) {
    const index = mergedSpecs.findIndex((candidate) => candidate.name.toLowerCase() === spec.name.toLowerCase());
    if (index < 0) {
      mergedSpecs.push(spec);
      continue;
    }
    const oldSpec = mergedSpecs[index];
    mergedSpecs[index] = { ...oldSpec, ...spec, ...(spec.image || !oldSpec.image ? {} : { image: oldSpec.image }) };
  }
  const fields = ['name', 'value', 'image', 'price', 'priceCny', 'stock'];
  const result = { ...existing, specs: mergedSpecs };
  for (const field of fields) {
    const incomingHasValue = incoming[field] != null && !(typeof incoming[field] === 'string' && !incoming[field].trim());
    if (incomingHasValue) result[field] = incoming[field];
  }
  return result;
}

export function mergeSkuVariants(existingValue, incomingValue) {
  const existing = normalizeSkuVariants(existingValue);
  const incoming = normalizeSkuVariants(incomingValue);
  if (!incoming.length) return existing;
  if (!existing.length) return incoming;

  const existingByKey = new Map(existing.map((sku) => [skuKey(sku), sku]));
  const isStructurallyLessComplete = incoming.length < existing.length ||
    skuSetCompleteness(incoming) < skuSetCompleteness(existing);
  if (isStructurallyLessComplete) {
    return existing.map((sku) => {
      const partial = incoming.find((candidate) => skuKey(candidate) === skuKey(sku));
      return partial ? mergeSku(sku, partial) : sku;
    });
  }

  const merged = [];
  for (const sku of incoming) {
    const oldSku = existingByKey.get(skuKey(sku));
    merged.push(oldSku ? mergeSku(oldSku, sku) : sku);
  }
  return merged;
}

export function getSkuSpecGroups(value) {
  const groups = new Map();
  for (const sku of normalizeSkuVariants(value)) {
    const specs = sku.specs.length ? sku.specs : (sku.name ? [{ name: '规格', value: sku.name }] : []);
    for (const spec of specs) {
      const groupName = String(spec.name || '').trim();
      const optionValue = String(spec.value || '').trim();
      if (!groupName || !optionValue) continue;
      if (!groups.has(groupName)) groups.set(groupName, new Map());
      const options = groups.get(groupName);
      const image = spec.image || sku.image || '';
      if (!options.has(optionValue)) options.set(optionValue, { value: optionValue, image });
      else if (!options.get(optionValue).image && image) options.get(optionValue).image = image;
    }
  }
  return [...groups.entries()].map(([name, options]) => ({ name, options: [...options.values()] }));
}

export function getSkuAvailability(product, variants, requestFailed = false) {
  if (Array.isArray(variants) && variants.length) return 'available';
  const explicitStatus = String(product?.skuAvailability || product?.skuStatus || '').trim().toLowerCase();
  if (['none', 'no-sku', 'no_sku', 'confirmed-none'].includes(explicitStatus)) return 'none';
  if (requestFailed) return 'error';
  return 'unknown';
}

export function getSkuStyleImages(value) {
  const styleNames = new Set([
    '\u6b3e\u5f0f', '\u989c\u8272', 'colour', 'color', 'style', '\u6b3e\u5f0f\u989c\u8272', 'color classification',
  ]);
  const excludedNames = new Set([
    'specifications', 'size', '\u5c3a\u7801', 'suitable height', 'height', '\u8eab\u9ad8',
    'weight', '\u4f53\u91cd', '\u91cd\u91cf', 'frame type', '\u7ec4\u5408\u5f62\u5f0f', 'combination form',
  ]);
  const options = [];
  const seenValues = new Set();
  const seenImages = new Set();

  for (const sku of normalizeSkuVariants(value)) {
    let styleSpec = (sku.specs || []).find((spec) => {
      const name = String(spec.name || '').trim().toLowerCase();
      return styleNames.has(name) && !excludedNames.has(name);
    });
    if (!styleSpec) {
      styleSpec = (sku.specs || []).find((spec) => String(spec.image || '').trim()) || null;
    }

    const skuImage = String(styleSpec?.image || sku.image || '').trim();
    if (!skuImage) continue;

    const styleValue = String(styleSpec?.value || sku.name || '').trim();
    const key = styleValue || skuImage;
    if (seenValues.has(key) || seenImages.has(skuImage)) continue;
    seenValues.add(key);
    seenImages.add(skuImage);
    options.push({ value: styleValue, image: skuImage });
  }
  return options;
}