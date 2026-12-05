import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateBundleSavingsPaise,
  calculateDiscountPct,
  formatPaise,
} from '../utils/commerce';
import { LuxuryImage } from './LuxuryImage';

export function QuickViewModal() {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    isWishlisted,
    toggleWishlist,
    cartBusy,
  } = useStore();
  const prefersReducedMotion = useReducedMotion();

  const [selectedSize, setSelectedSize] = useState('M');
  const [selectedBangleSize, setSelectedBangleSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  const gallery = useMemo(() => {
    if (!quickViewProduct) return [];
    const list =
      quickViewProduct.galleryUrls.length > 0
        ? quickViewProduct.galleryUrls
        : [quickViewProduct.imageUrl];
    return Array.from(new Set(list));
  }, [quickViewProduct]);

  useEffect(() => {
    if (!quickViewProduct) return;
    setSelectedSize(
      quickViewProduct.sizes.includes('M')
        ? 'M'
        : quickViewProduct.sizes[0] || 'One Size',
    );
    setSelectedBangleSize(
      quickViewProduct.bangleSizes.includes('2-6')
        ? '2-6'
        : quickViewProduct.bangleSizes[0] || '',
    );
    setQuantity(1);
    setActiveImgIdx(0);
  }, [quickViewProduct]);

  useEffect(() => {
    if (!quickViewProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickViewProduct(null);
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        setActiveImgIdx((prev) => (prev + 1) % gallery.length);
      } else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        setActiveImgIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickViewProduct, setQuickViewProduct, gallery.length]);

  const activeImg =
    gallery[activeImgIdx] ?? quickViewProduct?.imageUrl ?? '';
  const maxQty = quickViewProduct
    ? Math.max(1, Math.min(10, quickViewProduct.stockCount))
    : 1;

  return (
    <AnimatePresence>
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view: ${quickViewProduct.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            className="fixed inset-0 bg-[#30251F]/55 backdrop-blur-[3px]"
            onClick={() => setQuickViewProduct(null)}
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 18, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.98 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.08 : 0.28,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#FFFCF8] border border-[#E8D9C5] shadow-2xl grid grid-cols-1 md:grid-cols-2"
          >
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Close quick view"
              className="absolute top-3.5 right-3.5 z-20 w-10 h-10 flex items-center justify-center bg-[#FFFCF8]/95 border border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Left: High-Resolution Product Photography & Angle Switcher */}
            <div className="bg-[#FAF7F2] p-5 sm:p-6 flex flex-col gap-3">
              <div className="relative aspect-[3/4] overflow-hidden border border-[#E8D9C5]/80 bg-[#F3E5DF]/40">
                <LuxuryImage
                  src={activeImg}
                  alt={`${quickViewProduct.name} — image ${activeImgIdx + 1}`}
                  loading="eager"
                  className="w-full h-full object-cover"
                />

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveImgIdx(
                          (prev) =>
                            (prev - 1 + gallery.length) % gallery.length,
                        )
                      }
                      aria-label="Previous product image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center bg-[#FFFCF8]/90 border border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveImgIdx((prev) => (prev + 1) % gallery.length)
                      }
                      aria-label="Next product image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center bg-[#FFFCF8]/90 border border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="absolute bottom-3 right-3 px-2.5 py-1 bg-[#FFFCF8]/92 border border-[#E8D9C5] text-[11px] tabular-nums text-[#30251F]">
                      {activeImgIdx + 1} / {gallery.length}
                    </div>
                  </>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-0.5">
                  {gallery.map((img, i) => (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setActiveImgIdx(i)}
                      aria-label={`View product image ${i + 1}`}
                      aria-pressed={activeImgIdx === i}
                      className={`w-16 h-20 shrink-0 overflow-hidden border transition-all ${
                        activeImgIdx === i
                          ? 'border-[#30251F] ring-1 ring-[#30251F]'
                          : 'border-[#E8D9C5] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <LuxuryImage
                        src={img}
                        alt={`${quickViewProduct.name} view ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Contiguous Purchase Module */}
            {(() => {
              const saved = isWishlisted(quickViewProduct.id);
              const discountPct = calculateDiscountPct(
                quickViewProduct.pricePaise,
                quickViewProduct.originalPricePaise,
              );
              const bundleInfo = calculateBundleSavingsPaise(
                quickViewProduct.pricePaise,
                quickViewProduct.components.map((c) => c.individualPricePaise),
              );
              const inStock = quickViewProduct.stockCount > 0;

              return (
                <div className="p-6 sm:p-8 flex flex-col">
                  <div className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] flex flex-wrap items-center gap-2 pr-8">
                    <span>{quickViewProduct.occasion} Edit</span>
                    <span aria-hidden="true">·</span>
                    <span>SKU {quickViewProduct.sku}</span>
                  </div>

                  <h2 className="mt-2 font-serif text-2xl sm:text-3xl text-[#30251F] leading-tight">
                    {quickViewProduct.name}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#30251F]/70">
                    {quickViewProduct.subtitle}
                  </p>

                  <div className="mt-4 flex items-baseline gap-3 tabular-nums">
                    <span className="text-2xl font-semibold text-[#30251F]">
                      {formatPaise(quickViewProduct.pricePaise)}
                    </span>
                    {quickViewProduct.originalPricePaise &&
                      quickViewProduct.originalPricePaise >
                        quickViewProduct.pricePaise && (
                        <>
                          <span className="text-sm text-[#30251F]/45 line-through">
                            {formatPaise(quickViewProduct.originalPricePaise)}
                          </span>
                          <span className="text-xs font-medium text-[#B77C83]">
                            Save {discountPct}%
                          </span>
                        </>
                      )}
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#30251F]/80">
                    {quickViewProduct.description}
                  </p>

                  {/* Paired Pieces Summary */}
                  {quickViewProduct.components.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-[#E8D9C5]">
                      <p className="text-[11px] tracking-[0.14em] uppercase text-[#B69A68] mb-2.5">
                        Included in This Matched Set
                      </p>
                      <ul className="space-y-2">
                        {quickViewProduct.components.map((comp) => (
                          <li
                            key={comp.name}
                            className="flex items-start justify-between gap-3 text-xs"
                          >
                            <div>
                              <p className="font-medium text-[#30251F]">
                                {comp.name}
                              </p>
                              <p className="text-[#30251F]/60">
                                {comp.material}
                              </p>
                            </div>
                            <span className="tabular-nums text-[#30251F]/65 shrink-0">
                              {formatPaise(comp.individualPricePaise)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {bundleInfo.savingsPaise > 0 && (
                        <p className="mt-2.5 text-xs text-[#B77C83] font-medium tabular-nums">
                          Set Pairing Advantage: Save{' '}
                          {formatPaise(bundleInfo.savingsPaise)} compared to
                          individual pieces
                        </p>
                      )}
                    </div>
                  )}

                  {/* Size Selection */}
                  {quickViewProduct.sizes.length > 0 && (
                    <div className="mt-5">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="uppercase tracking-[0.12em] text-[#30251F]/70">
                          Garment Size
                        </span>
                        <span className="font-medium text-[#30251F]">
                          {selectedSize}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {quickViewProduct.sizes.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            className={`min-w-[44px] h-10 px-3 text-xs font-medium border transition-colors ${
                              selectedSize === size
                                ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                                : 'bg-[#FFFCF8] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {quickViewProduct.bangleSizes.length > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="uppercase tracking-[0.12em] text-[#30251F]/70">
                          Bangle Size (Indian Standard)
                        </span>
                        <span className="font-medium text-[#30251F]">
                          {selectedBangleSize}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {quickViewProduct.bangleSizes.map((bSize) => (
                          <button
                            key={bSize}
                            type="button"
                            onClick={() => setSelectedBangleSize(bSize)}
                            className={`min-w-[48px] h-10 px-3 text-xs font-medium border transition-colors ${
                              selectedBangleSize === bSize
                                ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                                : 'bg-[#FFFCF8] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                            }`}
                          >
                            {bSize}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quantity Selector */}
                  <div className="mt-5 flex items-center justify-between gap-4">
                    <span className="text-xs uppercase tracking-[0.12em] text-[#30251F]/70">
                      Quantity
                    </span>
                    <div className="inline-flex items-center border border-[#E8D9C5] bg-[#FFFCF8]">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        aria-label="Decrease quantity"
                        className="w-10 h-10 flex items-center justify-center text-[#30251F] hover:bg-[#FAF7F2] disabled:opacity-40 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span
                        aria-live="polite"
                        className="w-10 text-center text-xs font-semibold tabular-nums text-[#30251F]"
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.min(maxQty, q + 1))
                        }
                        disabled={quantity >= maxQty}
                        aria-label="Increase quantity"
                        className="w-10 h-10 flex items-center justify-center text-[#30251F] hover:bg-[#FAF7F2] disabled:opacity-40 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-6 flex items-center gap-3">
                    <button
                      type="button"
                      disabled={cartBusy || !inStock}
                      onClick={async () => {
                        await addToCart({
                          productId: quickViewProduct.id,
                          selectedSize,
                          selectedBangleSize,
                          quantity,
                          openDrawer: true,
                        });
                        setQuickViewProduct(null);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#49382F] disabled:opacity-50 transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4 text-[#E8D9C5]" />
                      <span>
                        {inStock ? 'Add to Cart' : 'Currently Unavailable'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleWishlist(quickViewProduct.id)}
                      aria-label={
                        saved ? 'Remove from wishlist' : 'Add to wishlist'
                      }
                      className={`w-12 h-12 flex items-center justify-center border transition-colors ${
                        saved
                          ? 'bg-[#B77C83] border-[#B77C83] text-[#FFFCF8]'
                          : 'border-[#E8D9C5] text-[#30251F] hover:border-[#B77C83]'
                      }`}
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={saved ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#30251F]/70 pt-4 border-t border-[#E8D9C5]">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#B69A68]" />
                      {inStock
                        ? `In Stock · ${quickViewProduct.stockCount} sets ready to ship`
                        : 'Out of Stock'}
                    </span>
                    <Link
                      to={`/products/${quickViewProduct.slug}`}
                      onClick={() => setQuickViewProduct(null)}
                      className="font-medium text-[#30251F] underline underline-offset-4 hover:text-[#B69A68] transition-colors"
                    >
                      View Full Details
                    </Link>
                  </div>
                </div>
              );
            })()}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
