import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const OCCASIONS = ['Official', 'Casual', 'Ethnic', 'Festive'] as const;
const PRICE_TIERS = [
  { label: 'Under ₹999', key: 'under-999' },
  { label: '₹999 – ₹1,999', key: '999-1999' },
  { label: '₹1,999 – ₹2,999', key: '1999-2999' },
  { label: 'Above ₹2,999', key: 'above-2999' },
] as const;

export function BoutiqueSidebar() {
  const location = useLocation();
  const { setCategories, collectionCategories, allProducts } = useStore();

  const countBySet = (slug: string) =>
    allProducts.filter((p) => p.setCategorySlug === slug).length;

  return (
    <aside
      aria-label="Boutique directory"
      className="hidden lg:block w-[240px] shrink-0 border-r border-[#E8D9C5]/90 bg-[#FFFCF8]"
    >
      <div className="sticky top-[112px] max-h-[calc(100vh-112px)] overflow-y-auto scrollbar-subtle px-5 py-7 space-y-7">
        {/* Women Sets Directory (Inspired by Reference 3 structure, elevated to luxury boutique calm) */}
        <div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-3.5">
            Women · Matching Sets
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                to="/collections"
                className={`flex items-center justify-between py-1.5 text-[13.5px] transition-colors ${
                  location.pathname === '/collections' && !location.search
                    ? 'text-[#30251F] font-semibold'
                    : 'text-[#30251F]/80 hover:text-[#B69A68]'
                }`}
              >
                <span>All Matching Sets</span>
                <span className="text-xs text-[#30251F]/45 tabular-nums">
                  {allProducts.length}
                </span>
              </Link>
            </li>
            {setCategories.map((cat) => {
              const target = `/collections/${cat.slug}`;
              const active = location.pathname === target;
              return (
                <li key={cat.slug}>
                  <Link
                    to={target}
                    className={`flex items-center justify-between py-1.5 text-[13.5px] transition-colors ${
                      active
                        ? 'text-[#30251F] font-semibold'
                        : 'text-[#30251F]/80 hover:text-[#B69A68]'
                    }`}
                  >
                    <span className="truncate pr-2">{cat.name}</span>
                    <span className="text-xs text-[#30251F]/45 tabular-nums shrink-0">
                      {countBySet(cat.slug)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-[#E8D9C5]/75 pt-6">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-3">
            Shop by Occasion
          </p>
          <ul className="space-y-1.5">
            {OCCASIONS.map((occ) => (
              <li key={occ}>
                <Link
                  to={`/collections?occasion=${encodeURIComponent(occ)}`}
                  className="block py-1 text-[13px] text-[#30251F]/80 hover:text-[#B69A68] transition-colors"
                >
                  {occ} Wear
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-[#E8D9C5]/75 pt-6">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-3">
            Shop by Price
          </p>
          <ul className="space-y-1.5">
            {PRICE_TIERS.map((tier) => (
              <li key={tier.key}>
                <Link
                  to={`/collections?priceRange=${tier.key}`}
                  className="block py-1 text-[13px] text-[#30251F]/80 hover:text-[#B69A68] transition-colors tabular-nums"
                >
                  {tier.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-[#E8D9C5]/75 pt-6">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-3">
            Curated Edits
          </p>
          <ul className="space-y-1.5">
            {collectionCategories.map((col) => (
              <li key={col.slug}>
                <Link
                  to={`/collections?collection=${col.slug}`}
                  className="block py-1 text-[13px] text-[#30251F]/80 hover:text-[#B69A68] transition-colors"
                >
                  {col.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-[#E8D9C5]/75 pt-6">
          <Link
            to="/showroom"
            className="group block bg-[#FAF7F2] border border-[#E8D9C5] p-4 hover:border-[#B69A68] transition-colors"
          >
            <p className="text-[10.5px] tracking-[0.16em] uppercase text-[#B77C83]">
              Atelier Experience
            </p>
            <p className="font-serif text-lg text-[#30251F] mt-1 leading-snug">
              Step Into Our Virtual Showroom
            </p>
            <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#30251F] group-hover:text-[#B69A68] transition-colors">
              Enter Showroom
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
