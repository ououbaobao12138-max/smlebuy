export const STOREFRONT_DOMAIN = "xsomsiadd.net";

export function getStoreSubdomain(hostname, domain = STOREFRONT_DOMAIN) {
  const normalizedHost = String(hostname || "").toLowerCase().replace(/\.$/, "");
  const normalizedDomain = String(domain || "").toLowerCase();
  const suffix = `.${normalizedDomain}`;
  if (!normalizedDomain || !normalizedHost.endsWith(suffix)) return "";
  const subdomain = normalizedHost.slice(0, -suffix.length);
  return !subdomain || subdomain === "www" ? "" : subdomain;
}

const matchesStoreName = (store, name) =>
  [store?.id, store?.slug, store?.username]
    .some((value) => String(value || "").toLowerCase() === name);

export function resolveStorefrontShop(hostname, shops = [], {
  isLoading = false,
  requestedShopId = "",
} = {}) {
  const subdomain = getStoreSubdomain(hostname);
  if (subdomain) {
    const matchedShop = shops.find((shop) => matchesStoreName(shop, subdomain));
    if (matchedShop) return { status: "resolved", shopId: String(matchedShop.id) };
    return { status: isLoading ? "pending" : "not-found", shopId: "" };
  }

  if (requestedShopId) {
    const matchedShop = shops.find((shop) => String(shop?.id || "") === String(requestedShopId));
    if (matchedShop) return { status: "resolved", shopId: String(matchedShop.id) };
    return { status: isLoading ? "pending" : "not-found", shopId: "" };
  }

  return { status: "resolved", shopId: "main" };
}
