// Shared brand recognition only: this registry is not a static product catalog.
export const BRAND_ALIASES = [
  { name: "Adidas", aliases: ["adidas", "adi"] },
  { name: "Air Jordan", aliases: ["air jordan", "jordan", "aj"] },
  { name: "Amiri", aliases: ["amiri"] },
  { name: "Arc'teryx", aliases: ["arc'teryx", "arcteryx", "arc teryx"] },
  { name: "Balenciaga", aliases: ["balenciaga"] },
  { name: "Bape", aliases: ["bape", "a bathing ape"] },
  { name: "Burberry", aliases: ["burberry"] },
  { name: "Carhartt", aliases: ["carhartt"] },
  { name: "Celine", aliases: ["celine"] },
  { name: "Chanel", aliases: ["chanel"] },
  { name: "Chrome Hearts", aliases: ["chrome hearts"] },
  { name: "Converse", aliases: ["converse"] },
  { name: "Dior", aliases: ["dior"] },
  { name: "Dr. Martens", aliases: ["dr martens", "dr. martens"] },
  { name: "Fear of God", aliases: ["fear of god", "essentials", "fog"] },
  { name: "Gucci", aliases: ["gucci"] },
  { name: "Louis Vuitton", aliases: ["louis vuitton", "lv"] },
  { name: "New Balance", aliases: ["new balance", "nb"] },
  { name: "Nike", aliases: ["nike"] },
  { name: "Polo Ralph Lauren", aliases: ["polo ralph lauren", "ralph lauren"] },
  { name: "Prada", aliases: ["prada"] },
  { name: "Saint Laurent", aliases: ["ysl", "yves saint laurent", "saint laurent", "saint-laurent"] },
  { name: "Supreme", aliases: ["supreme"] },
  { name: "The North Face", aliases: ["the north face", "north face", "tnf"] },
  { name: "Vans", aliases: ["vans"] },
  { name: "Yeezy", aliases: ["yeezy"] },
];

const normalizeBrandText = (value) =>
  String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

const normalizedAliases = BRAND_ALIASES.flatMap((brand) =>
  [brand.name, ...brand.aliases].map((alias) => ({
    brand: brand.name,
    alias: normalizeBrandText(alias),
  })),
).sort((a, b) => b.alias.length - a.alias.length);

function findBrandAlias(value) {
  const normalized = normalizeBrandText(value);
  if (!normalized) return "";
  const match = normalizedAliases.find(({ alias }) =>
    new RegExp(`(^| )${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`, "u").test(normalized),
  );
  return match?.brand || "";
}

export function canonicalizeBrand(value) {
  const match = findBrandAlias(value);
  if (match) return match;
  return String(value || "")
    .normalize("NFKC")
    .replace(/[’']/g, "")
    .replace(/[‐‑‒–—]/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function identifyProductBrand(product, manualOverride = "") {
  const explicitBrand = String(manualOverride || product?.brand || "").trim();
  if (explicitBrand) return canonicalizeBrand(explicitBrand);
  return findBrandAlias(product?.name || "");
}

export function getBrandOverrideKey(product) {
  return `${String(product?.shopId || "main")}::${String(product?.id ?? "")}`;
}

export function getStorefrontBrands(products, shopId, brandOverrides = {}) {
  if (!shopId) return [];
  const storefrontShopId = String(shopId);
  const counts = new Map();
  for (const product of products || []) {
    if (product?.status === "Draft") continue;
    if (String(product?.shopId || "main") !== storefrontShopId) continue;
    const brand = identifyProductBrand(product, brandOverrides[getBrandOverrideKey(product)]);
    if (brand) counts.set(brand, (counts.get(brand) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}
