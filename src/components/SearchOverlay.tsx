import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchProducts } from '../lib/api';
import type { ProductRecord } from '../types/shop';
import { formatPaise } from '../utils/commerce';
import { LuxuryImage } from './LuxuryImage';

const QUICK_TERMS = [
  'Chanderi',
  'Bangles',
  'Palazzo',
  'Office',
  'Kundan',
  'Festive',
];

export function SearchOverlay() {
  const { searchOpen, setSearchOpen } = useStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProductRecord[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const rows = await fetchProducts({
          search: query.trim() || undefined,
        });
        if (active) setResults(rows.slice(0, 6));
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search boutique catalog"
    >
      <div
        className="fixed inset-0 bg-[#30251F]/50 backdrop-blur-[2px]"
        onClick={() => setSearchOpen(false)}
      />

      <div className="relative z-10 w-full max-w-3xl bg-[#FFFCF8] border border-[#E8D9C5] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-[#E8D9C5]">
          <Search className="w-5 h-5 text-[#B69A68] shrink-0" />
          <label htmlFor="boutique-search-input" className="sr-only">
            Search matching sets
          </label>
          <input
            id="boutique-search-input"
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by kurti, bangles, fabric, occasion, or colour..."
            className="flex-1 bg-transparent text-base text-[#30251F] placeholder:text-[#30251F]/45 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="p-1.5 text-[#30251F] hover:text-[#B69A68]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-[#FAF7F2] border-b border-[#E8D9C5] flex items-center gap-2 flex-wrap">
          <span className="text-[11px] tracking-[0.14em] uppercase text-[#B69A68] mr-1">
            Popular:
          </span>
          {QUICK_TERMS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className="px-2.5 py-1 text-xs text-[#30251F]/80 hover:text-[#30251F] bg-[#FFFCF8] border border-[#E8D9C5] hover:border-[#B69A68] transition-colors"
            >
              {term}
            </button>
          ))}
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-6">
          {searching ? (
            <p className="text-sm text-[#30251F]/60 py-8 text-center">
              Searching atelier archive...
            </p>
          ) : results.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-serif text-xl text-[#30251F]">
                No matching sets found for &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-[#30251F]/65">
                Try searching for Chanderi, Bangles, Palazzo, or Festive.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {results.map((item) => (
                <Link
                  key={item.id}
                  to={`/products/${item.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="group flex items-center gap-3.5 p-2.5 border border-[#E8D9C5]/70 hover:border-[#B69A68] bg-[#FAF7F2]/50 transition-colors"
                >
                  <div className="w-16 h-20 shrink-0 overflow-hidden border border-[#E8D9C5]">
                    <LuxuryImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] tracking-[0.14em] uppercase text-[#B69A68]">
                      {item.occasion}
                    </p>
                    <p className="font-serif text-base text-[#30251F] group-hover:text-[#B69A68] line-clamp-1">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#30251F] tabular-nums">
                      {formatPaise(item.pricePaise)}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#B69A68] shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
