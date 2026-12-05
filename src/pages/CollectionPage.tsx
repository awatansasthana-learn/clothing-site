import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { fetchProducts } from '../lib/api';
import { useStore } from '../context/StoreContext';
import type { ProductRecord } from '../types/shop';
import type { OccasionKey, PriceRangeKey } from '../utils/commerce';
import { BoutiqueSidebar } from '../components/BoutiqueSidebar';
import { ProductCard } from '../components/ProductCard';

const OCCASIONS: OccasionKey[] = ['all', 'Official', 'Casual', 'Ethnic', 'Festive'];
const PRICE_RANGES: { label: string; value: PriceRangeKey }[] = [
  { label: 'All Prices', value: 'all' },
  { label: 'Under ₹999', value: 'under-999' },
  { label: '₹999–₹1,999', value: '999-1999' },
  { label: '₹1,999–₹2,999', value: '1999-2999' },
  { label: 'Above ₹2,999', value: 'above-2999' },
];

export function CollectionPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setCategories, collectionCategories } = useStore();

  const occasionParam = (searchParams.get('occasion') || 'all') as OccasionKey;
  const priceParam = (searchParams.get('priceRange') || 'all') as PriceRangeKey;
  const collectionParam = searchParams.get('collection') || 'all';
  const sortParam = (searchParams.get('sort') || 'featured') as
    | 'featured'
    | 'price-asc'
    | 'price-desc'
    | 'newest';

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeSetCategory = setCategories.find((c) => c.slug === slug);
  const activeCollection = collectionCategories.find(
    (c) => c.slug === collectionParam,
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const rows = await fetchProducts({
          setCategory: slug || undefined,
          collection: collectionParam !== 'all' ? collectionParam : undefined,
          occasion: occasionParam !== 'all' ? occasionParam : undefined,
          priceRange: priceParam,
          sort: sortParam,
        });
        if (active) setProducts(rows);
      } catch (err: any) {
        if (active) setError(err?.message || 'Unable to load collection.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug, collectionParam, occasionParam, priceParam, sortParam]);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  const title = activeSetCategory
    ? activeSetCategory.name
    : activeCollection
      ? activeCollection.name
      : 'All Matching Sets';

  const subtitle = activeSetCategory
    ? activeSetCategory.shortDescription
    : activeCollection
      ? activeCollection.shortDescription
      : 'Every garment and accessory paired in our atelier so your ensemble arrives complete.';

  return (
    <div className="bg-[#FAF7F2] min-h-screen">
      <div className="max-w-[1440px] mx-auto flex items-stretch">
        <BoutiqueSidebar />

        <div className="flex-1 min-w-0 px-5 sm:px-8 lg:px-12 py-10 lg:py-14">
          {/* Collection Header */}
          <div className="pb-8 border-b border-[#E8D9C5]">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68] font-medium">
              Zari &amp; Loom Boutique Archive
            </p>
            <h1 className="mt-2 font-serif text-4xl sm:text-5xl text-[#30251F]">
              {title}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#30251F]/75 max-w-2xl">
              {subtitle}
            </p>
          </div>

          {/* Filter & Sort Toolbar */}
          <div className="my-7 bg-[#FFFCF8] border border-[#E8D9C5] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.14em] uppercase text-[#B69A68] mr-1">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Occasion</span>
                </span>
                {OCCASIONS.map((occ) => (
                  <button
                    key={occ}
                    type="button"
                    onClick={() => updateFilter('occasion', occ)}
                    className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                      occasionParam === occ
                        ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                        : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F]/80 hover:border-[#B69A68]'
                    }`}
                  >
                    {occ === 'all' ? 'All' : occ}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="collection-sort"
                  className="text-xs text-[#30251F]/70"
                >
                  Sort:
                </label>
                <select
                  id="collection-sort"
                  value={sortParam}
                  onChange={(e) => updateFilter('sort', e.target.value)}
                  className="bg-[#FAF7F2] border border-[#E8D9C5] px-3 py-1.5 text-xs text-[#30251F] focus:border-[#B69A68]"
                >
                  <option value="featured">Featured Pairings</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E8D9C5]/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#B69A68] mr-1">
                  Range
                </span>
                {PRICE_RANGES.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => updateFilter('priceRange', r.value)}
                    className={`px-3 py-1.5 text-xs font-medium border transition-colors tabular-nums ${
                      priceParam === r.value
                        ? 'bg-[#B69A68] border-[#B69A68] text-[#FFFCF8]'
                        : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F]/80 hover:border-[#B69A68]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-[#30251F]/65 tabular-nums">
                {products.length} {products.length === 1 ? 'set' : 'sets'}
              </span>
            </div>
          </div>

          {error && (
            <div className="p-5 bg-[#F3E5DF] border border-[#B77C83]/40 text-sm text-[#30251F] mb-6">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[460px] bg-[#E8D9C5]/35 animate-pulse border border-[#E8D9C5]"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-14 text-center">
              <h2 className="font-serif text-2xl text-[#30251F]">
                No sets match your current filters
              </h2>
              <p className="mt-2 text-sm text-[#30251F]/65">
                Clear your active filters to explore our full range of paired
                sets.
              </p>
              <button
                type="button"
                onClick={() => setSearchParams(new URLSearchParams())}
                className="mt-5 px-6 py-3 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 lg:gap-7">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
