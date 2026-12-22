import test from "node:test";
import assert from "node:assert/strict";
import { getStoreSubdomain, resolveStorefrontShop } from "./storefrontResolver.js";

const shops = [
  { id: "alpha-id", slug: "alpha", username: "alpha-shop" },
  { id: "beta-id", slug: "beta", username: "beta-shop" },
];

test("host mapping treats apex and www as the main storefront", () => {
  assert.equal(getStoreSubdomain("xsomsiadd.net"), "");
  assert.equal(getStoreSubdomain("www.xsomsiadd.net"), "");
  assert.deepEqual(resolveStorefrontShop("xsomsiadd.net", [{ id: "main" }]), { status: "resolved", shopId: "main" });
});

test("subdomains resolve through the shared shop registry", () => {
  assert.deepEqual(resolveStorefrontShop("alpha.xsomsiadd.net", shops), { status: "resolved", shopId: "alpha-id" });
  assert.deepEqual(resolveStorefrontShop("BETA.XSOMSIADD.NET", shops), { status: "resolved", shopId: "beta-id" });
  assert.equal(getStoreSubdomain("alpha-shop.xsomsiadd.net"), "alpha-shop");
});

test("two existing storefront subdomains map to their own shop IDs", () => {
  const existingShops = [
    { id: "alibicappe", slug: "alibicappe", username: "alibicappe" },
    { id: "ta", slug: "ta", username: "ta" },
  ];
  assert.equal(resolveStorefrontShop("alibicappe.xsomsiadd.net", existingShops).shopId, "alibicappe");
  assert.equal(resolveStorefrontShop("ta.xsomsiadd.net", existingShops).shopId, "ta");
});

test("unknown subdomains never fall back to main", () => {
  assert.deepEqual(resolveStorefrontShop("new-shop.xsomsiadd.net", shops, { isLoading: true }), { status: "pending", shopId: "" });
  assert.deepEqual(resolveStorefrontShop("new-shop.xsomsiadd.net", shops), { status: "not-found", shopId: "" });
});

test("query-selected shops are validated", () => {
  assert.deepEqual(resolveStorefrontShop("localhost", shops, { requestedShopId: "beta-id" }), { status: "resolved", shopId: "beta-id" });
  assert.deepEqual(resolveStorefrontShop("localhost", shops, { requestedShopId: "missing" }), { status: "not-found", shopId: "" });
});
