import test from "node:test";
import assert from "node:assert/strict";
import { canonicalizeBrand, getBrandOverrideKey, getStorefrontBrands, identifyProductBrand } from "./storefrontTaxonomy.js";

test("Air Jordan aliases normalize case and spacing", () => {
  for (const name of ["AIR JORDAN 1", "Air   Jordan tee"]) {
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
    { id: 1, shopId: "alpha", name: "Air Jordan hoodie", status: "Live" },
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
  assert.equal(identifyProductBrand({ name: "Ordinary jacket", brand: "A New Boutique" }), "");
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
    { name: "Saint Laurent", count: 2 },
  ]);
  assert.deepEqual(getStorefrontBrands(products, "beta"), [{ name: "Saint Laurent", count: 1 }]);
});


test("new high-confidence brands match full names", () => {
  assert.equal(identifyProductBrand({ name: "Moncler Down Jacket" }), "Moncler");
  assert.equal(identifyProductBrand({ name: "Stone Island sweatshirt" }), "Stone Island");
  assert.equal(identifyProductBrand({ name: "Stussy Jacket" }), "Stussy");
  assert.equal(identifyProductBrand({ name: "Corteiz Track Set" }), "Corteiz");
  assert.equal(identifyProductBrand({ name: "Maison Margiela Tee" }), "Maison Margiela");
  assert.equal(identifyProductBrand({ name: "Off-White T-shirt" }), "Off-White");
  assert.equal(identifyProductBrand({ name: "Canada Goose Down Jacket" }), "Canada Goose");
  assert.equal(identifyProductBrand({ name: "Alexander McQueen shoes" }), "Alexander McQueen");
  assert.equal(identifyProductBrand({ name: "PUMA shoes" }), "Puma");
  assert.equal(identifyProductBrand({ name: "UGG Snow Boots" }), "UGG");
});

test("ambiguous short aliases do not match alone", () => {
  assert.equal(identifyProductBrand({ name: "LV shaped bag" }), "");
  assert.equal(identifyProductBrand({ name: "NB sports bag" }), "");
  assert.equal(identifyProductBrand({ name: "TNF jacket" }), "");
  assert.equal(identifyProductBrand({ name: "AJ shoes" }), "");
  assert.equal(identifyProductBrand({ name: "UA training set" }), "");
  assert.equal(identifyProductBrand({ name: "MCQ shirt" }), "");
  assert.equal(identifyProductBrand({ name: "Champion target" }), "");
});

test("IP automotive and ordinary words stay unrecognized", () => {
  assert.equal(identifyProductBrand({ name: "Spider-Man Helmet" }), "");
  assert.equal(identifyProductBrand({ name: "Lamborghini Countach model" }), "");
  assert.equal(identifyProductBrand({ name: "Porsche 911 GT3 RS supercar" }), "");
  assert.equal(identifyProductBrand({ name: "Eiffel Tower model" }), "");
  assert.equal(identifyProductBrand({ name: "Tuxedo cat" }), "");
  assert.equal(identifyProductBrand({ name: "Winning Boxing Champion Target" }), "");
});

test("unknown brand fields are not promoted to formal brands", () => {
  assert.equal(identifyProductBrand({ name: "ordinary product", brand: "A New Boutique" }), "");
  assert.equal(identifyProductBrand({ name: "ordinary product", brand: "LV" }), "");
});

test("Louis Vuitton, North Face and YSL full-name aliases remain canonical", () => {
  assert.equal(identifyProductBrand({ name: "Louis Vuitton bag" }), "Louis Vuitton");
  assert.equal(identifyProductBrand({ name: "The North Face jacket" }), "The North Face");
  assert.equal(identifyProductBrand({ name: "YSL leather bag" }), "Saint Laurent");
});

test("duplicate inventory rows do not inflate storefront brand counts", () => {
  const products = [
    { id: 101, shopId: "alpha", name: "Nike shoes", status: "Live" },
    { id: 101, shopId: "alpha", name: "Nike shoes", status: "Live" },
    { id: 101, shopId: "beta", name: "Nike shoes", status: "Live" },
  ];
  assert.deepEqual(getStorefrontBrands(products, "alpha"), [{ name: "Nike", count: 1 }]);
  assert.deepEqual(getStorefrontBrands(products, "beta"), [{ name: "Nike", count: 1 }]);
});
