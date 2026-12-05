import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Play,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchProducts } from '../lib/api';
import type { ProductRecord } from '../types/shop';
import type { OccasionKey, PriceRangeKey } from '../utils/commerce';
import { BoutiqueSidebar } from '../components/BoutiqueSidebar';
import { ProductCard } from '../components/ProductCard';
import { KurtiBanglesSection } from '../components/KurtiBanglesSection';
import { LuxuryImage } from '../components/LuxuryImage';

const HERO_POSTER =
  '/src/assets/images/hero_artisan_stitching_1796393414027.jpg';
// Drop-in replaceable hero video asset path (replace /public/videos/atelier-stitching-hero.mp4 with your own footage)
const HERO_VIDEO_SRC = '/videos/atelier-stitching-hero.mp4';

const OCCASION_FILTERS: { label: string; value: OccasionKey }[] = [
  { label: 'All Occasions', value: 'all' },
  { label: 'Official', value: 'Official' },
  { label: 'Casual', value: 'Casual' },
  { label: 'Ethnic', value: 'Ethnic' },
  { label: 'Festive', value: 'Festive' },
];

const PRICE_FILTERS: { label: string; value: PriceRangeKey }[] = [
  { label: 'All Ranges', value: 'all' },
  { label: 'Under ₹999', value: 'under-999' },
  { label: '₹999–₹1,999', value: '999-1999' },
  { label: '₹1,999–₹2,999', value: '1999-2999' },
  { label: 'Above ₹2,999', value: 'above-2999' },
];

export function HomePage() {
  const {
    setCategories,
    collectionCategories,
    allProducts,
    cms,
    loadingCatalog,
    catalogError,
  } = useStore();

  const carouselRef = useRef<HTMLDivElement>(null);

  const [occasionFilter, setOccasionFilter] = useState<OccasionKey>('all');
  const [priceFilter, setPriceFilter] = useState<PriceRangeKey>('all');
  const [filteredProducts, setFilteredProducts] = useState<ProductRecord[]>([]);
  const [loadingFiltered, setLoadingFiltered] = useState(false);

  const newArrivals = allProducts.filter((p) => p.isNewArrival);
  const kurtiBanglePairs = allProducts.filter((p) => p.isKurtiBanglePair);

  useEffect(() => {
    let active = true;
    const loadFiltered = async () => {
      setLoadingFiltered(true);
      try {
        const rows = await fetchProducts({
          occasion: occasionFilter === 'all' ? undefined : occasionFilter,
          priceRange: priceFilter,
        });
        if (active) setFilteredProducts(rows);
      } catch {
        if (active) setFilteredProducts(allProducts);
      } finally {
        if (active) setLoadingFiltered(false);
      }
    };
    loadFiltered();
    return () => {
      active = false;
    };
  }, [occasionFilter, priceFilter, allProducts]);

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const delta = dir === 'left' ? -340 : 340;
    carouselRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="bg-[#FAF7F2] overflow-x-clip">
      {/* 1. CINEMATIC FACTORY STITCHING VIDEO HERO (Strictly Artisan Craftsmanship — No Models) */}
      <section
        aria-label="Atelier craftsmanship hero"
        className="relative w-full min-h-[540px] lg:min-h-[640px] flex items-center overflow-hidden bg-[#241A14]"
      >
        <video
          key={cms.heroVideoUrl || HERO_VIDEO_SRC}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={cms.heroPosterUrl || HERO_POSTER}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02]"
        >
          <source src={cms.heroVideoUrl || HERO_VIDEO_SRC} type="video/mp4" />
        </video>

        {/* Measured luxury contrast scrim for crisp typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#1E1510]/88 via-[#261B15]/60 to-[#261B15]/28"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#1E1510]/65 via-transparent to-[#1E1510]/20"
        />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 py-20 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-[11px] sm:text-xs tracking-[0.26em] uppercase text-[#E8D9C5] font-medium">
              {cms.heroEyebrow || 'THE ART OF PERFECT PAIRING'}
            </p>

            <h1 className="mt-4 font-serif text-5xl sm:text-6xl lg:text-[74px] font-medium text-[#FFFCF8] leading-[1.03] tracking-[0.01em]">
              {cms.heroHeadingLine1 || 'Matching Sets,'}
              <br />
              <span className="italic font-normal text-[#E8D9C5]">
                {cms.heroHeadingLine2 || 'Made for Her.'}
              </span>
            </h1>

            <p className="mt-6 text-base sm:text-lg text-[#FAF7F2]/90 max-w-lg leading-relaxed font-normal">
              {cms.heroSupportingTagline ||
                'Thoughtfully paired ethnic essentials, crafted for every occasion. Every piece thoughtfully paired. Every look effortlessly complete.'}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/collections"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#E8D9C5] text-[#30251F] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#FFFCF8] transition-colors whitespace-nowrap"
              >
                <span>EXPLORE COLLECTION</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <a
                href="#brand-story"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 border border-[#E8D9C5]/65 text-[#FFFCF8] text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#FFFCF8]/10 hover:border-[#FFFCF8] transition-colors whitespace-nowrap"
              >
                <span>DISCOVER OUR CRAFT</span>
              </a>
            </div>

            <div className="mt-10 pt-6 border-t border-[#E8D9C5]/25 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#E8D9C5]/85">
              <span>Hand-Guided Zari Atelier</span>
              <span aria-hidden="true" className="text-[#B69A68]">
                ·
              </span>
              <span>Daylight-Matched Accessories</span>
              <span aria-hidden="true" className="text-[#B69A68]">
                ·
              </span>
              <span>Complimentary Shipping Above ₹2,999</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Storefront Layout with Refined Boutique Sidebar (Reference 3 IA + Reference 2 Luxury Aesthetic) */}
      <div className="max-w-[1440px] mx-auto flex items-stretch">
        <BoutiqueSidebar />

        <div className="flex-1 min-w-0">
          {catalogError && (
            <div className="m-6 p-4 bg-[#F3E5DF] border border-[#B77C83]/40 text-sm text-[#30251F]">
              {catalogError}
            </div>
          )}

          {/* 2. SHOP BY SET */}
          <section
            aria-labelledby="shop-by-set-heading"
            className="py-14 lg:py-20 px-5 sm:px-8 lg:px-12"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68] font-medium">
                  Curated Pairings
                </p>
                <h2
                  id="shop-by-set-heading"
                  className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#30251F]"
                >
                  Shop by Set
                </h2>
              </div>
              <Link
                to="/collections"
                className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] uppercase text-[#30251F] hover:text-[#B69A68] transition-colors whitespace-nowrap"
              >
                <span>View All Sets</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {loadingCatalog ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[420px] bg-[#E8D9C5]/35 animate-pulse border border-[#E8D9C5]"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
                {setCategories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/collections/${cat.slug}`}
                    className="group flex flex-col bg-[#FFFCF8] border border-[#E8D9C5] hover:border-[#B69A68] transition-all duration-300 hover:-translate-y-0.5 overflow-hidden"
                  >
                    <div className="aspect-[4/5] overflow-hidden bg-[#F3E5DF]/40 relative">
                      <LuxuryImage
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                      />
                    </div>
                    <div className="p-5 flex flex-col flex-1 justify-between">
                      <div>
                        <h3 className="font-serif text-2xl text-[#30251F] group-hover:text-[#B69A68] transition-colors">
                          {cat.name}
                        </h3>
                        <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#30251F]/70 line-clamp-2">
                          {cat.shortDescription}
                        </p>
                      </div>
                      <span className="mt-4 pt-3 border-t border-[#E8D9C5]/70 inline-flex items-center justify-between text-[11.5px] font-medium tracking-[0.14em] uppercase text-[#30251F] group-hover:text-[#B69A68] transition-colors">
                        <span>Explore Collection</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* 3. NEW ARRIVALS — DYNAMIC DATABASE CAROUSEL */}
          <section
            aria-labelledby="new-arrivals-heading"
            className="py-14 lg:py-20 px-5 sm:px-8 lg:px-12 bg-[#FFFCF8] border-y border-[#E8D9C5]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68] font-medium">
                  Fresh From the Loom
                </p>
                <h2
                  id="new-arrivals-heading"
                  className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#30251F]"
                >
                  New Arrivals
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollCarousel('left')}
                  aria-label="Scroll new arrivals left"
                  className="w-10 h-10 flex items-center justify-center border border-[#E8D9C5] bg-[#FAF7F2] text-[#30251F] hover:border-[#B69A68] hover:text-[#B69A68] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel('right')}
                  aria-label="Scroll new arrivals right"
                  className="w-10 h-10 flex items-center justify-center border border-[#E8D9C5] bg-[#FAF7F2] text-[#30251F] hover:border-[#B69A68] hover:text-[#B69A68] transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={carouselRef}
              className="flex gap-6 overflow-x-auto pb-4 scrollbar-subtle snap-x snap-mandatory"
            >
              {(newArrivals.length > 0 ? newArrivals : allProducts.slice(0, 6)).map(
                (product) => (
                  <div
                    key={product.id}
                    className="w-[285px] sm:w-[310px] shrink-0 snap-start"
                  >
                    <ProductCard product={product} compact />
                  </div>
                ),
              )}
            </div>
          </section>

          {/* 4. SHOP BY COLLECTION */}
          <section
            aria-labelledby="shop-by-collection-heading"
            className="py-14 lg:py-20 px-5 sm:px-8 lg:px-12"
          >
            <div className="mb-10">
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68] font-medium">
                Curated Wardrobes
              </p>
              <h2
                id="shop-by-collection-heading"
                className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#30251F]"
              >
                Shop by Collection
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {collectionCategories.map((col, idx) => (
                <Link
                  key={col.slug}
                  to={`/collections?collection=${col.slug}`}
                  className="group relative aspect-[4/3] overflow-hidden border border-[#E8D9C5] bg-[#30251F]"
                >
                  <LuxuryImage
                    src={col.imageUrl}
                    alt={col.name}
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#241A14]/88 via-[#241A14]/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <p className="text-[10.5px] tracking-[0.18em] uppercase text-[#E8D9C5]/85">
                      0{idx + 1} · Edit
                    </p>
                    <h3 className="mt-1 font-serif text-2xl sm:text-[27px] text-[#FFFCF8] group-hover:text-[#E8D9C5] transition-colors">
                      {col.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#FAF7F2]/80 line-clamp-2 max-w-xs">
                      {col.shortDescription}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* 5. SPECIAL KURTI + BANGLES SECTION ("Two Details. One Perfect Look.") */}
          <KurtiBanglesSection pairings={kurtiBanglePairs} />

          {/* 6. EVERY SET, EVERY RANGE — LIVE FILTERABLE CATALOG */}
          <section
            id="every-set-every-range"
            aria-labelledby="every-range-heading"
            className="scroll-mt-28 py-14 lg:py-20 px-5 sm:px-8 lg:px-12"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68] font-medium">
                  Tailored Discovery
                </p>
                <h2
                  id="every-range-heading"
                  className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#30251F]"
                >
                  Every Set, Every Range
                </h2>
                <p className="mt-1.5 text-sm text-[#30251F]/70">
                  Filter by occasion and price tier — every set ships paired and
                  ready to wear.
                </p>
              </div>
              <p className="text-xs text-[#30251F]/65 tabular-nums">
                Showing {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'set' : 'sets'}
              </p>
            </div>

            {/* Interactive Filter Controls (Occasion + Price Range) */}
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 sm:p-5 mb-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#B69A68] mr-2 w-20 shrink-0">
                  Occasion
                </span>
                {OCCASION_FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setOccasionFilter(f.value)}
                    aria-pressed={occasionFilter === f.value}
                    className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                      occasionFilter === f.value
                        ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                        : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F]/80 hover:border-[#B69A68]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="border-t border-[#E8D9C5]/70 pt-4 flex flex-wrap items-center gap-2">
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#B69A68] mr-2 w-20 shrink-0">
                  Price Tier
                </span>
                {PRICE_FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setPriceFilter(f.value)}
                    aria-pressed={priceFilter === f.value}
                    className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap tabular-nums ${
                      priceFilter === f.value
                        ? 'bg-[#B69A68] border-[#B69A68] text-[#FFFCF8]'
                        : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F]/80 hover:border-[#B69A68]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                {(occasionFilter !== 'all' || priceFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setOccasionFilter('all');
                      setPriceFilter('all');
                    }}
                    className="ml-auto text-xs underline underline-offset-4 text-[#B77C83] hover:text-[#30251F]"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>

            {loadingFiltered ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[460px] bg-[#E8D9C5]/35 animate-pulse border border-[#E8D9C5]"
                  />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-12 text-center">
                <p className="font-serif text-2xl text-[#30251F]">
                  No sets match this exact combination
                </p>
                <p className="mt-2 text-sm text-[#30251F]/65">
                  Try widening the price bracket or exploring all occasions.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOccasionFilter('all');
                    setPriceFilter('all');
                  }}
                  className="mt-5 px-5 py-2.5 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase"
                >
                  Show All Matching Sets
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 lg:gap-7">
                {filteredProducts.slice(0, 9).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}

            <div className="mt-10 text-center">
              <Link
                to="/collections"
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-[#30251F] text-xs font-medium tracking-[0.16em] uppercase text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors"
              >
                <span>Browse Complete Archive</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>

          {/* 7. BRAND STORY — EDITORIAL CRAFTSMANSHIP */}
          <section
            id="brand-story"
            aria-labelledby="brand-story-heading"
            className="scroll-mt-28 py-16 lg:py-24 px-5 sm:px-8 lg:px-12 bg-[#FFFCF8] border-t border-[#E8D9C5]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 overflow-hidden border border-[#E8D9C5]">
                <LuxuryImage
                  src={HERO_POSTER}
                  alt="Master karigar hand-stitching antique gold zari embroidery onto ivory silk"
                  className="w-full h-full min-h-[340px] object-cover"
                />
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-[11px] tracking-[0.22em] uppercase text-[#B69A68] font-medium">
                  The Zari &amp; Loom Philosophy
                </p>
                <h2
                  id="brand-story-heading"
                  className="mt-3 font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#30251F] leading-[1.12]"
                >
                  Because True Elegance Lives in Harmony, Not Guesswork.
                </h2>
                <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#30251F]/80">
                  Every Indian wardrobe holds a familiar story: a treasured silk
                  kurti waiting in the cupboard for the right shade of bangles,
                  or heirloom chandbalis whose gold tone never quite matches the
                  zari border.
                </p>
                <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#30251F]/80">
                  At Zari &amp; Loom, our textile designers and Jaipur jewelry
                  artisans work at the same table. Each weave, dye bath, kundan
                  setting, and antique gold patina is calibrated under natural
                  morning light so your outfit arrives effortlessly complete.
                </p>

                <div className="mt-8 pt-6 border-t border-[#E8D9C5] grid grid-cols-3 gap-4 tabular-nums">
                  <div>
                    <p className="font-serif text-2xl sm:text-3xl text-[#30251F]">
                      100%
                    </p>
                    <p className="mt-1 text-xs text-[#30251F]/65">
                      Daylight Color-Matched Sets
                    </p>
                  </div>
                  <div>
                    <p className="font-serif text-2xl sm:text-3xl text-[#30251F]">
                      48 hrs
                    </p>
                    <p className="mt-1 text-xs text-[#30251F]/65">
                      Hand Zari Craftsmanship
                    </p>
                  </div>
                  <div>
                    <p className="font-serif text-2xl sm:text-3xl text-[#30251F]">
                      6+
                    </p>
                    <p className="mt-1 text-xs text-[#30251F]/65">
                      Signature Set Formats
                    </p>
                  </div>
                </div>

                <div className="mt-8">
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] uppercase text-[#30251F] border-b border-[#B69A68] pb-1.5 hover:text-[#B69A68] transition-colors"
                  >
                    <span>Read Our Full Craft Story</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* 8. EXPLORE SHOWROOM — DISTINCTIVE FULL-WIDTH SECTION (CMS-Editable) */}
      <section
        aria-labelledby="explore-showroom-heading"
        className="relative w-full overflow-hidden bg-[#241A14] text-[#FFFCF8] border-t border-[#B69A68]/40"
      >
        <div className="absolute inset-0">
          <LuxuryImage
            src={
              cms.homepageBanners?.[0]?.imageUrl ||
              '/src/assets/images/set_kurti_palazzo_1796393406617.jpg'
            }
            alt="Arched sunlit Zari & Loom luxury boutique showroom"
            className="w-full h-full object-cover object-center opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1E1510]/92 via-[#2A1F18]/78 to-[#1E1510]/85" />
        </div>

        <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 py-20 lg:py-28 text-center">
          <p className="inline-flex items-center gap-2 text-[11px] tracking-[0.24em] uppercase text-[#E8D9C5]">
            <Sparkles className="w-3.5 h-3.5 text-[#B69A68]" />
            <span>
              {cms.homepageBanners?.[0]?.eyebrow || 'Immersive Virtual Boutique'}
            </span>
          </p>

          <h2
            id="explore-showroom-heading"
            className="mt-4 font-serif text-4xl sm:text-5xl lg:text-[60px] font-medium text-[#FFFCF8] leading-[1.08]"
          >
            {cms.homepageBanners?.[0]?.title || 'Step Into Our World.'}
          </h2>

          <p className="mt-4 text-base sm:text-lg text-[#E8D9C5]/90 max-w-xl mx-auto leading-relaxed">
            {cms.homepageBanners?.[0]?.subtitle ||
              'Explore every detail, every texture, every perfectly paired creation.'}
          </p>

          <div className="mt-9">
            <Link
              to={cms.homepageBanners?.[0]?.ctaLink || '/showroom'}
              className="inline-flex items-center gap-3 px-9 py-4 bg-[#B69A68] text-[#241A14] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#E8D9C5] transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {cms.homepageBanners?.[0]?.ctaLabel || 'EXPLORE SHOWROOM'}
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
