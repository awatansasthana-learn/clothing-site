import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ShoppingBag } from 'lucide-react';
import type { ProductRecord } from '../types/shop';
import { useStore } from '../context/StoreContext';
import { calculateBundleSavingsPaise, formatPaise } from '../utils/commerce';
import { LuxuryImage } from './LuxuryImage';

interface KurtiBanglesSectionProps {
  pairings: ProductRecord[];
}

export function KurtiBanglesSection({ pairings }: KurtiBanglesSectionProps) {
  const { addToCart, cartBusy } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedKurtiSize, setSelectedKurtiSize] = useState('M');
  const [selectedBangleSize, setSelectedBangleSize] = useState('2-6');

  const activeSet = pairings[activeIndex] ?? pairings[0] ?? null;

  useEffect(() => {
    if (!activeSet) return;
    setSelectedKurtiSize(
      activeSet.sizes.includes('M') ? 'M' : activeSet.sizes[0] || 'M',
    );
    setSelectedBangleSize(
      activeSet.bangleSizes.includes('2-6')
        ? '2-6'
        : activeSet.bangleSizes[0] || '2-6',
    );
  }, [activeSet?.id]);

  const bundleMath = useMemo(() => {
    if (!activeSet) return null;
    return calculateBundleSavingsPaise(
      activeSet.pricePaise,
      activeSet.components.map((c) => c.individualPricePaise),
    );
  }, [activeSet]);

  if (!activeSet || !bundleMath) return null;

  const kurtiPart = activeSet.components[0];
  const banglePart = activeSet.components[1];

  return (
    <section
      id="kurti-bangles-signature"
      className="scroll-mt-28 py-16 lg:py-24 px-5 sm:px-8 lg:px-12 bg-[#F3E5DF]/55 border-y border-[#E8D9C5]"
    >
      <div className="max-w-6xl mx-auto">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B77C83] font-medium">
              Signature Kurti + Bangles Edit
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-[44px] text-[#30251F] leading-[1.1]">
              Two Details. One Perfect Look.
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#30251F]/75 max-w-xl">
              Kurti and bangles, thoughtfully paired to complete your look.
            </p>
          </div>

          <Link
            to="/collections/kurti-bangles"
            className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#30251F] hover:text-[#B69A68] transition-colors whitespace-nowrap"
          >
            <span>Explore All Kurti + Bangles</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Curated Set Selector Tabs */}
        <div
          className="flex flex-wrap gap-2 mb-8"
          role="tablist"
          aria-label="Kurti and Bangles sets"
        >
          {pairings.map((pair, idx) => (
            <button
              key={pair.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              onClick={() => setActiveIndex(idx)}
              className={`px-4 py-2 text-xs font-medium transition-colors border whitespace-nowrap ${
                idx === activeIndex
                  ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                  : 'bg-[#FFFCF8] border-[#E8D9C5] text-[#30251F]/80 hover:border-[#B69A68]'
              }`}
            >
              {pair.name.split('&')[0].trim()}
            </button>
          ))}
        </div>

        {/* Main Pairing Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#FFFCF8] border border-[#E8D9C5] p-5 sm:p-8">
          {/* Left: Paired Visual */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="aspect-[4/3] lg:flex-1 overflow-hidden border border-[#E8D9C5]/80 bg-[#FAF7F2]">
              <LuxuryImage
                src={activeSet.imageUrl}
                alt={activeSet.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Side-by-side Component Breakdown Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {kurtiPart && (
                <div className="p-4 bg-[#FAF7F2] border border-[#E8D9C5]/80">
                  <div className="flex items-center justify-between text-[10.5px] tracking-[0.14em] uppercase text-[#B69A68]">
                    <span>Piece 01 · Kurti</span>
                    <span className="tabular-nums text-[#30251F]/65">
                      {formatPaise(kurtiPart.individualPricePaise)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-serif text-lg text-[#30251F] leading-snug">
                    {kurtiPart.name}
                  </p>
                  <p className="mt-1 text-xs text-[#30251F]/65 leading-relaxed">
                    {kurtiPart.detail}
                  </p>
                </div>
              )}

              {banglePart && (
                <div className="p-4 bg-[#FAF7F2] border border-[#E8D9C5]/80">
                  <div className="flex items-center justify-between text-[10.5px] tracking-[0.14em] uppercase text-[#B77C83]">
                    <span>Piece 02 · Bangles</span>
                    <span className="tabular-nums text-[#30251F]/65">
                      {formatPaise(banglePart.individualPricePaise)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-serif text-lg text-[#30251F] leading-snug">
                    {banglePart.name}
                  </p>
                  <p className="mt-1 text-xs text-[#30251F]/65 leading-relaxed">
                    {banglePart.detail}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Interactive Set Builder & Bundle Pricing */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#B69A68]">
                <span className="whitespace-nowrap">{activeSet.occasion} Edit</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">{activeSet.colorName}</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  {activeSet.components.length} Matched Pieces
                </span>
              </div>

              <h3 className="mt-2 font-serif text-2xl sm:text-3xl text-[#30251F] leading-tight">
                {activeSet.name}
              </h3>

              <p className="mt-3 text-sm text-[#30251F]/75 leading-relaxed">
                {activeSet.description}
              </p>

              {/* Size Selectors */}
              <div className="mt-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="uppercase tracking-[0.14em] text-[#30251F]/75">
                      Select Kurti Size
                    </span>
                    <span className="font-medium text-[#30251F]">
                      {selectedKurtiSize}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeSet.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedKurtiSize(size)}
                        className={`min-w-[46px] h-10 px-3 text-xs font-medium border transition-colors ${
                          selectedKurtiSize === size
                            ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                            : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="uppercase tracking-[0.14em] text-[#30251F]/75">
                      Select Bangle Size
                    </span>
                    <span className="font-medium text-[#30251F]">
                      Size {selectedBangleSize}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(activeSet.bangleSizes.length > 0
                      ? activeSet.bangleSizes
                      : ['2-2', '2-4', '2-6', '2-8']
                    ).map((bSize) => (
                      <button
                        key={bSize}
                        type="button"
                        onClick={() => setSelectedBangleSize(bSize)}
                        className={`min-w-[52px] h-10 px-3 text-xs font-medium border transition-colors ${
                          selectedBangleSize === bSize
                            ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                            : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                        }`}
                      >
                        {bSize}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bundle Pricing Box */}
            <div className="mt-7 pt-6 border-t border-[#E8D9C5]">
              <div className="bg-[#FAF7F2] border border-[#E8D9C5] p-4 sm:p-5">
                <div className="flex items-center justify-between text-xs text-[#30251F]/65 tabular-nums">
                  <span>Individual Pieces Total</span>
                  <span className="line-through">
                    {formatPaise(bundleMath.combinedIndividualPaise)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between tabular-nums">
                  <span className="text-sm font-medium text-[#30251F]">
                    Complete Paired Set Price
                  </span>
                  <span className="font-serif text-3xl font-semibold text-[#30251F]">
                    {formatPaise(activeSet.pricePaise)}
                  </span>
                </div>
                {bundleMath.savingsPaise > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-[#B77C83] tabular-nums">
                    You save {formatPaise(bundleMath.savingsPaise)} (
                    {bundleMath.savingsPct}% set advantage) when purchased
                    together
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={cartBusy}
                  onClick={() =>
                    addToCart({
                      productId: activeSet.id,
                      selectedSize: selectedKurtiSize,
                      selectedBangleSize: selectedBangleSize,
                      quantity: 1,
                      openDrawer: true,
                    })
                  }
                  className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#49382F] disabled:opacity-50 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4 text-[#E8D9C5]" />
                  <span>Add Complete Set to Bag</span>
                </button>

                <Link
                  to={`/products/${activeSet.slug}`}
                  className="inline-flex items-center justify-center px-5 py-3.5 border border-[#30251F]/25 text-xs font-medium tracking-[0.12em] uppercase text-[#30251F] hover:border-[#B69A68] hover:text-[#B69A68] transition-colors whitespace-nowrap"
                >
                  Inspect Details
                </Link>
              </div>

              <p className="mt-3 text-xs text-[#30251F]/65 inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#B69A68]" />
                Color-matched under natural daylight · Arrives in a keepsake
                velvet-lined box
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
