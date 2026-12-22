import test from "node:test";
import assert from "node:assert/strict";
import { canonicalizeBrand, getBrandOverrideKey, getStorefrontBrands, identifyProductBrand } from "./storefrontTaxonomy.js";

test("Air Jordan aliases normalize case and spacing", () => {
  for (const name of ["AJ hoodie", "aj hoodie", "Aj hoodie", "AIR JORDAN 1", "Air   Jordan tee"]) {
    assert.equal(identifyProductBrand({ name }), "Air Jordan");
  }
});

test("brand matching uses token boundaries", () => {
  assert.equal(identifyProductBrand({ name: "Cajun jacket" }), "");
});

test("explicit brand and manual override take precedence", () => {
  assert.equal(identifyProductBrand({ name: "ordinary product", brand: "Nike" }), "Nike");
  assert.equal(identifyProductBrand({ name: "Nike shoes", brand: "Adidas" }), "Adidas");
  assert.equal(identifyProductBrand({ name: "Nike shoes", brand: "Adidas" }, "Air Jordan"), "Air Jordan");
});

test("Brands A-Z counts only live products belonging to the requested shop", () => {
  const products = [
    { id: 1, shopId: "alpha", name: "AJ hoodie", status: "Live" },
    { id: 2, shopId: "alpha", name: "Air Jordan 1", status: "Live" },
    { id: 1, shopId: "beta", name: "Dior bag", status: "Live" },
    { id: 3, shopId: "alpha", name: "Nike shoes", status: "Draft" },
  ];
  assert.deepEqual(getStorefrontBrands(products, "alpha"), [{ name: "Air Jordan", count: 2 }]);
  assert.deepEqual(getStorefrontBrands(products, "beta"), [{ name: "Dior", count: 1 }]);
  assert.deepEqual(getStorefrontBrands(products, "missing"), []);
  assert.deepEqual(getStorefrontBrands(products, ""), []);
});

test("manual brand overrides remain scoped by shop even when IDs match", () => {
  const alphaProduct = { id: 7, shopId: "alpha", name: "Unknown item", status: "Live" };
  const betaProduct = { id: 7, shopId: "beta", name: "Unknown item", status: "Live" };
  const overrides = { [getBrandOverrideKey(alphaProduct)]: "Nike" };
  assert.deepEqual(getStorefrontBrands([alphaProduct, betaProduct], "alpha", overrides), [{ name: "Nike", count: 1 }]);
  assert.deepEqual(getStorefrontBrands([alphaProduct, betaProduct], "beta", overrides), []);
  assert.notEqual(getBrandOverrideKey(alphaProduct), getBrandOverrideKey(betaProduct));
});

test("YSL variants canonicalize to one brand and remain in Y", () => {
  for (const name of ["YSL", "Yves Saint Laurent", "Saint Laurent", "Saint-Laurent", "saint laurent"] ) {
    assert.equal(identifyProductBrand({ name: "", brand: name }), "Saint Laurent");
  }
  assert.equal(identifyProductBrand({ name: "YSL leather bag" }), "Saint Laurent");
});

test("unknown explicit brands remain visible instead of being discarded", () => {
  assert.equal(identifyProductBrand({ name: "Ordinary jacket", brand: "A New Boutique" }), "A New Boutique");
  assert.equal(canonicalizeBrand("  Local-Brand   01 "), "Local Brand 01");
});

test("YSL and unknown brand counts stay shop-scoped and update from inventory", () => {
  const products = [
    { id: 1, shopId: "alpha", name: "YSL wallet", brand: "YSL", status: "Live" },
    { id: 2, shopId: "alpha", name: "Leather bag", brand: "Yves-Saint-Laurent", status: "Live" },
    { id: 3, shopId: "alpha", name: "Custom jacket", brand: "Local Brand", status: "Live" },
    { id: 4, shopId: "beta", name: "Saint Laurent shoes", status: "Live" },
  ];
  assert.deepEqual(getStorefrontBrands(products, "alpha"), [
    { name: "Local Brand", count: 1 },
    { name: "Saint Laurent", count: 2 },
  ]);
  assert.deepEqual(getStorefrontBrands(products, "beta"), [{ name: "Saint Laurent", count: 1 }]);
});
