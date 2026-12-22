import { useMemo } from "react";

export default function BrandsPage({ brands = [], shopName = "", chinese = false, query = "", setQuery, onSelectBrand }) {
  const filteredBrands = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return normalizedQuery
      ? brands.filter((brand) => brand.name.toLocaleLowerCase().includes(normalizedQuery))
      : brands;
  }, [brands, query]);
  const brandsByLetter = useMemo(() => filteredBrands.reduce((groups, brand) => {
    const firstCharacter = brand.name.charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(firstCharacter) ? firstCharacter : "#";
    (groups[letter] ||= []).push(brand);
    return groups;
  }, {}), [filteredBrands]);
  const letters = Object.keys(brandsByLetter).sort();

  return (
    <main className="brands-page" id="shop">
      <div className="brands-heading">
        <p className="breadcrumb">{chinese ? "首页 › 品牌" : "Home › Brands"}</p>
        <h1>Brands A-Z</h1>
        <label className="brands-search">
          <span>{chinese ? "搜索品牌..." : "Search brands..."}</span>
          <input
            type="search"
            placeholder={chinese ? "搜索品牌..." : "Search brands..."}
            value={query}
            onChange={(event) => setQuery?.(event.target.value)}
            aria-label={chinese ? "搜索品牌" : "Search brands"}
          />
        </label>
        <p>
          {chinese
            ? `浏览${shopName ? `${shopName} 店铺的` : "本店的"} ${brands.length} 个品牌及其商品数量。`
            : `Browse ${brands.length} brands${shopName ? ` available at ${shopName}` : " in this shop"} and see how many products are available.`}
        </p>
      </div>
      {filteredBrands.length ? (
        <div className="brands-directory">
          {letters.map((letter) => (
            <section className="brands-letter-group" key={letter} aria-labelledby={`brands-letter-${letter}`}>
              <h2 id={`brands-letter-${letter}`}>{letter}</h2>
              <div className="brands-list">
                {brandsByLetter[letter].map((brand) => (
                  <button
                    type="button"
                    className="brand-pill"
                    key={brand.name}
                    onClick={() => onSelectBrand?.(brand.name)}
                  >
                    <span>{brand.name}</span>
                    <small>{brand.count}</small>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="brands-empty">{chinese ? "没有匹配的品牌。" : "No matching brands found."}</p>
      )}
    </main>
  );
}
