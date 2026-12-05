import { useEffect, useMemo, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { fetchProductBySlug, submitProductReviewApi } from '../lib/api';
import { useStore } from '../context/StoreContext';
import type { ProductRecord, ProductReviewRecord } from '../types/shop';
import {
  calculateBundleSavingsPaise,
  calculateDiscountPct,
  estimateIndianDelivery,
  formatPaise,
} from '../utils/commerce';
import { LuxuryImage } from '../components/LuxuryImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, isWishlisted, toggleWishlist, cartBusy, customer, showToast } =
    useStore();

  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [related, setRelated] = useState<ProductRecord[]>([]);
  const [matchingProducts, setMatchingProducts] = useState<ProductRecord[]>([]);
  const [reviews, setReviews] = useState<ProductReviewRecord[]>([]);
  const [averageRating, setAverageRating] = useState(5.0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Gallery & Zoom state
  const [activeImage, setActiveImage] = useState('');
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Purchase mode: Complete Set vs Individual Piece
  const [purchaseMode, setPurchaseMode] = useState<'set' | 'individual'>('set');
  const [selectedComponentName, setSelectedComponentName] = useState('');
  const [selectedSize, setSelectedSize] = useState('M');
  const [selectedBangleSize, setSelectedBangleSize] = useState('');
  const [quantity, setQuantity] = useState(1);

  // Delivery PIN code estimator
  const [pincodeInput, setPincodeInput] = useState('');
  const [checkedPincode, setCheckedPincode] = useState<string | null>(null);

  // Review submission form
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (customer?.displayName && !reviewAuthor) {
      setReviewAuthor(customer.displayName);
    }
  }, [customer, reviewAuthor]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchProductBySlug(slug);
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related);
        setMatchingProducts(res.matchingProducts);
        setReviews(res.reviews);
        setAverageRating(res.averageRating);
        setReviewCount(res.reviewCount);
        setActiveImage(res.product.imageUrl);
        setPurchaseMode('set');
        setSelectedComponentName(res.product.components[0]?.name || '');
        setSelectedSize(
          res.product.sizes.includes('M')
            ? 'M'
            : res.product.sizes[0] || 'One Size',
        );
        setSelectedBangleSize(
          res.product.bangleSizes.includes('2-6')
            ? '2-6'
            : res.product.bangleSizes[0] || '',
        );
        setQuantity(1);
        setLightboxOpen(false);
      } catch (err: any) {
        if (active) setError(err?.message || 'Product could not be found.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  const gallery = useMemo(() => {
    if (!product) return [];
    const base =
      product.galleryUrls.length > 0 ? product.galleryUrls : [product.imageUrl];
    const compImgs = product.components
      .map((c) => c.imageUrl)
      .filter((u) => Boolean(u));
    return Array.from(new Set([...base, ...compImgs]));
  }, [product]);

  const selectedComponent = useMemo(() => {
    if (!product) return null;
    return (
      product.components.find((c) => c.name === selectedComponentName) ??
      product.components[0] ??
      null
    );
  }, [product, selectedComponentName]);

  const handleImageMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    });
  };

  const handleCheckPincode = (e: FormEvent) => {
    e.preventDefault();
    setCheckedPincode(pincodeInput.trim());
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setReviewError(null);
    setSubmittingReview(true);
    try {
      const res = await submitProductReviewApi(product.slug, {
        authorName: reviewAuthor,
        authorEmail: customer?.email,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviews(res.reviews);
      setAverageRating(res.averageRating);
      setReviewCount(res.reviewCount);
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      setReviewFormOpen(false);
      showToast('Thank you for sharing your review');
    } catch (err: any) {
      setReviewError(err?.message || 'Could not publish your review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-6 aspect-[3/4] bg-[#E8D9C5]/35 animate-pulse" />
        <div className="lg:col-span-6 space-y-4">
          <div className="h-8 w-2/3 bg-[#E8D9C5]/40 animate-pulse" />
          <div className="h-24 bg-[#E8D9C5]/30 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#30251F]">
          Creation Not Found
        </h1>
        <p className="mt-3 text-sm text-[#30251F]/70">
          {error || 'This matching set is no longer available.'}
        </p>
        <Link
          to="/collections"
          className="mt-6 inline-block px-6 py-3 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase"
        >
          Return to Collections
        </Link>
      </div>
    );
  }

  const saved = isWishlisted(product.id);
  const canBuyIndividually = product.components.length > 1;
  const activeUnitPricePaise =
    purchaseMode === 'individual' && selectedComponent
      ? selectedComponent.individualPricePaise
      : product.pricePaise;
  const activeOriginalPaise =
    purchaseMode === 'set' ? product.originalPricePaise : null;
  const discountPct = calculateDiscountPct(
    activeUnitPricePaise,
    activeOriginalPaise,
  );
  const bundleInfo = calculateBundleSavingsPaise(
    product.pricePaise,
    product.components.map((c) => c.individualPricePaise),
  );

  const needsGarmentSize =
    purchaseMode === 'set'
      ? product.sizes.length > 0
      : selectedComponent?.type !== 'earrings' &&
        selectedComponent?.type !== 'bangles' &&
        product.sizes.length > 0;

  const needsBangleSize =
    purchaseMode === 'set'
      ? product.bangleSizes.length > 0
      : selectedComponent?.type === 'bangles' && product.bangleSizes.length > 0;

  const deliveryResult = checkedPincode
    ? estimateIndianDelivery(
        checkedPincode,
        product.deliveryDaysMin,
        product.deliveryDaysMax,
      )
    : null;

  return (
    <div className="bg-[#FAF7F2]">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-8 lg:py-12">
        {/* Breadcrumbs */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-[#30251F]/60 mb-8 flex-wrap"
        >
          <Link to="/" className="hover:text-[#30251F]">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link
            to={`/collections/${product.setCategorySlug}`}
            className="hover:text-[#30251F] capitalize"
          >
            {product.setCategorySlug.replace(/-/g, ' ')}
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#30251F] truncate">{product.name}</span>
        </nav>

        {/* Contiguous Luxury PDP Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Sticky Interactive Zoom Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-[120px] space-y-4">
            <div
              className="relative aspect-[3/4] overflow-hidden border border-[#E8D9C5] bg-[#FFFCF8] cursor-zoom-in group"
              onMouseEnter={() => setZoomActive(true)}
              onMouseLeave={() => setZoomActive(false)}
              onMouseMove={handleImageMouseMove}
              onClick={() => setLightboxOpen(true)}
            >
              <LuxuryImage
                src={activeImage || product.imageUrl}
                alt={product.name}
                loading="eager"
                className="w-full h-full object-cover transition-transform duration-150 ease-out"
                style={
                  zoomActive
                    ? {
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        transform: 'scale(2.05)',
                      }
                    : undefined
                }
              />

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxOpen(true);
                }}
                aria-label="Open high-resolution zoom view"
                className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFCF8]/92 border border-[#E8D9C5] text-[11px] uppercase tracking-[0.12em] text-[#30251F] hover:border-[#B69A68] transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5 text-[#B69A68]" />
                <span>Zoom</span>
              </button>
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {gallery.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    aria-label={`View gallery image ${i + 1}`}
                    className={`aspect-[3/4] overflow-hidden border transition-all ${
                      activeImage === img
                        ? 'border-[#30251F] ring-1 ring-[#30251F]'
                        : 'border-[#E8D9C5] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <LuxuryImage
                      src={img}
                      alt={`${product.name} detail ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] tracking-[0.16em] uppercase text-[#B69A68]">
                <span>{product.occasion} Edit</span>
                <span aria-hidden="true">·</span>
                <span>SKU {product.sku}</span>
                {product.badge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#B77C83]">{product.badge}</span>
                  </>
                )}
              </div>

              <a
                href="#customer-reviews"
                className="inline-flex items-center gap-1.5 text-xs text-[#30251F]/80 hover:text-[#B69A68] transition-colors"
              >
                <Star className="w-3.5 h-3.5 fill-[#B69A68] text-[#B69A68]" />
                <span className="font-semibold tabular-nums">
                  {averageRating.toFixed(1)}
                </span>
                <span className="text-[#30251F]/55">
                  ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </a>
            </div>

            <h1 className="mt-2.5 font-serif text-3xl sm:text-4xl text-[#30251F] leading-tight">
              {product.name}
            </h1>
            <p className="mt-2 text-sm text-[#30251F]/70">{product.subtitle}</p>

            {/* Collections Membership */}
            {product.collectionSlugs && product.collectionSlugs.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#30251F]/65">
                <span className="uppercase tracking-[0.14em] text-[#B69A68]">
                  Featured in:
                </span>
                {product.collectionSlugs.map((colSlug, idx) => (
                  <span key={colSlug} className="inline-flex items-center gap-2">
                    <Link
                      to={`/collections/${colSlug}`}
                      className="underline underline-offset-4 hover:text-[#30251F] capitalize"
                    >
                      {colSlug.replace(/-/g, ' ')}
                    </Link>
                    {idx < product.collectionSlugs.length - 1 && (
                      <span aria-hidden="true">·</span>
                    )}
                  </span>
                ))}
              </div>
            )}

            {/* Pricing */}
            <div className="mt-5 pb-5 border-b border-[#E8D9C5] flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-semibold text-[#30251F]">
                {formatPaise(activeUnitPricePaise)}
              </span>
              {activeOriginalPaise && activeOriginalPaise > activeUnitPricePaise && (
                <>
                  <span className="text-base text-[#30251F]/45 line-through">
                    {formatPaise(activeOriginalPaise)}
                  </span>
                  <span className="text-xs font-medium text-[#B77C83]">
                    Save {discountPct}%
                  </span>
                </>
              )}
              <span className="text-xs text-[#30251F]/55 ml-auto">
                Inclusive of all GST taxes
              </span>
            </div>

            <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#30251F]/80">
              {product.description}
            </p>

            {/* Colour Variants */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="uppercase tracking-[0.14em] text-[#30251F]/75">
                  Shade &amp; Palette
                </span>
                <span className="font-medium text-[#30251F]">
                  {product.colorName}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {product.colorVariants && product.colorVariants.length > 0 ? (
                  product.colorVariants.map((variant) => {
                    const isCurrent = variant.productSlug === product.slug;
                    return (
                      <Link
                        key={variant.productSlug}
                        to={`/products/${variant.productSlug}`}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 border text-xs transition-colors ${
                          isCurrent
                            ? 'border-[#30251F] bg-[#FAF7F2] font-medium text-[#30251F]'
                            : 'border-[#E8D9C5] hover:border-[#B69A68] bg-[#FFFCF8] text-[#30251F]/80 hover:text-[#30251F]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#30251F]/25 shrink-0"
                          style={{ backgroundColor: variant.hex }}
                        />
                        <span>{variant.name}</span>
                      </Link>
                    );
                  })
                ) : (
                  <span
                    title={product.colorName}
                    className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#30251F] bg-[#FAF7F2] text-xs font-medium text-[#30251F]"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-[#30251F]/25 shrink-0"
                      style={{ backgroundColor: product.colorHex }}
                    />
                    <span>{product.colorName}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Matching Set Purchase Mode Selector (Complete Set vs Individual Pieces) */}
            {product.components.length > 0 && (
              <div className="mt-6 bg-[#FAF7F2] border border-[#E8D9C5] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                  <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] font-medium">
                    Choose How to Shop This Pairing
                  </p>
                  {bundleInfo.savingsPaise > 0 && (
                    <span className="text-xs font-medium text-[#B77C83] tabular-nums">
                      Complete Set Saves {formatPaise(bundleInfo.savingsPaise)} (
                      {bundleInfo.savingsPct}%)
                    </span>
                  )}
                </div>

                {canBuyIndividually && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setPurchaseMode('set');
                        setActiveImage(product.imageUrl);
                      }}
                      className={`p-3.5 text-left border transition-colors ${
                        purchaseMode === 'set'
                          ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                          : 'bg-[#FFFCF8] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium uppercase tracking-[0.1em]">
                          Complete Matching Set
                        </span>
                        <Sparkles className="w-3.5 h-3.5 text-[#E8D9C5]" />
                      </div>
                      <p
                        className={`mt-1 text-sm font-semibold tabular-nums ${
                          purchaseMode === 'set'
                            ? 'text-[#E8D9C5]'
                            : 'text-[#30251F]'
                        }`}
                      >
                        {formatPaise(product.pricePaise)}{' '}
                        <span className="text-[11px] font-normal opacity-80">
                          ({product.components.length} pieces)
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPurchaseMode('individual');
                        const first = product.components[0];
                        if (first) {
                          setSelectedComponentName(first.name);
                          if (first.imageUrl) setActiveImage(first.imageUrl);
                        }
                      }}
                      className={`p-3.5 text-left border transition-colors ${
                        purchaseMode === 'individual'
                          ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                          : 'bg-[#FFFCF8] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                      }`}
                    >
                      <span className="text-xs font-medium uppercase tracking-[0.1em] block">
                        Individual Piece Only
                      </span>
                      <p
                        className={`mt-1 text-xs ${
                          purchaseMode === 'individual'
                            ? 'text-[#E8D9C5]'
                            : 'text-[#30251F]/65'
                        }`}
                      >
                        Select Kurti, Earrings, Bangles or Palazzo separately
                      </p>
                    </button>
                  </div>
                )}

                <ul className="divide-y divide-[#E8D9C5]/80">
                  {product.components.map((comp, idx) => {
                    const isPicked =
                      purchaseMode === 'individual' &&
                      selectedComponent?.name === comp.name;
                    return (
                      <li
                        key={comp.name}
                        className={`py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4 ${
                          purchaseMode === 'individual'
                            ? 'cursor-pointer hover:bg-[#FFFCF8]/70 -mx-2 px-2 transition-colors'
                            : ''
                        }`}
                        onClick={() => {
                          if (purchaseMode === 'individual') {
                            setSelectedComponentName(comp.name);
                            if (comp.imageUrl) setActiveImage(comp.imageUrl);
                          }
                        }}
                      >
                        <div className="flex items-start gap-2.5">
                          {purchaseMode === 'individual' && (
                            <input
                              type="radio"
                              name="individual-piece"
                              checked={isPicked}
                              onChange={() => {
                                setSelectedComponentName(comp.name);
                                if (comp.imageUrl) setActiveImage(comp.imageUrl);
                              }}
                              className="mt-1 accent-[#30251F]"
                              aria-label={`Select ${comp.name}`}
                            />
                          )}
                          <div>
                            <p className="text-sm font-medium text-[#30251F]">
                              0{idx + 1}. {comp.name}
                            </p>
                            <p className="text-xs text-[#30251F]/65 mt-0.5">
                              {comp.detail}
                            </p>
                            <p className="text-[11px] text-[#B69A68] mt-0.5">
                              {comp.material}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#30251F]/80 tabular-nums shrink-0">
                          {formatPaise(comp.individualPricePaise)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Garment Size */}
            {needsGarmentSize && (
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="uppercase tracking-[0.14em] text-[#30251F]/75">
                    Select Garment Size
                  </span>
                  <span className="font-medium text-[#30251F]">
                    {selectedSize}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[48px] h-11 px-3.5 text-xs font-medium border transition-colors ${
                        selectedSize === size
                          ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                          : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bangle Size */}
            {needsBangleSize && (
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="uppercase tracking-[0.14em] text-[#30251F]/75">
                    Select Bangle Size (Indian Standard)
                  </span>
                  <span className="font-medium text-[#30251F]">
                    {selectedBangleSize}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.bangleSizes.map((bSize) => (
                    <button
                      key={bSize}
                      type="button"
                      onClick={() => setSelectedBangleSize(bSize)}
                      className={`min-w-[54px] h-11 px-3.5 text-xs font-medium border transition-colors ${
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
            )}

            {/* Quantity & Primary CTA */}
            <div className="mt-7 flex flex-wrap sm:flex-nowrap items-center gap-3">
              <div className="inline-flex items-center border border-[#E8D9C5] bg-[#FAF7F2] h-12">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center text-[#30251F] hover:bg-[#E8D9C5]/50"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(Math.max(1, product.stockCount), q + 1),
                    )
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center text-[#30251F] hover:bg-[#E8D9C5]/50"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={cartBusy || product.stockCount <= 0}
                onClick={() =>
                  addToCart({
                    productId: product.id,
                    purchaseMode,
                    componentName:
                      purchaseMode === 'individual'
                        ? selectedComponent?.name || ''
                        : '',
                    selectedSize: needsGarmentSize ? selectedSize : 'One Size',
                    selectedBangleSize: needsBangleSize
                      ? selectedBangleSize
                      : '',
                    quantity,
                    openDrawer: true,
                  })
                }
                className="flex-1 h-12 inline-flex items-center justify-center gap-2.5 px-6 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#49382F] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4 text-[#E8D9C5]" />
                <span>
                  {product.stockCount <= 0
                    ? 'Currently Sold Out'
                    : purchaseMode === 'individual'
                      ? `Add Piece · ${formatPaise(activeUnitPricePaise * quantity)}`
                      : `Add Complete Set · ${formatPaise(activeUnitPricePaise * quantity)}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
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

            {/* Live Stock Availability & PIN Code Delivery Estimator */}
            <div className="mt-6 p-4 bg-[#FAF7F2] border border-[#E8D9C5]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-3">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#30251F]">
                  <MapPin className="w-3.5 h-3.5 text-[#B69A68]" />
                  <span>Check Delivery Estimate</span>
                </span>
                <span
                  className={`font-medium ${
                    product.stockCount > 5
                      ? 'text-[#30251F]/80'
                      : product.stockCount > 0
                        ? 'text-[#B77C83]'
                        : 'text-red-700'
                  }`}
                >
                  {product.stockCount > 5
                    ? `In Stock · ${product.stockCount} sets ready to dispatch`
                    : product.stockCount > 0
                      ? `Only ${product.stockCount} left in atelier`
                      : 'Currently Sold Out'}
                </span>
              </div>

              <form onSubmit={handleCheckPincode} className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincodeInput}
                  onChange={(e) =>
                    setPincodeInput(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="Enter 6-digit Indian PIN code (e.g. 560038)"
                  aria-label="Enter 6-digit Indian PIN code"
                  className="flex-1 bg-[#FFFCF8] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 border border-[#30251F] text-xs font-medium uppercase tracking-[0.12em] text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors whitespace-nowrap"
                >
                  Check
                </button>
              </form>

              {deliveryResult && (
                <div className="mt-3 text-xs">
                  {!deliveryResult.valid ? (
                    <p className="text-[#B77C83]">{deliveryResult.zoneLabel}</p>
                  ) : (
                    <div className="space-y-1 text-[#30251F]/80">
                      <p className="font-medium text-[#30251F]">
                        {deliveryResult.zoneLabel} ({checkedPincode})
                      </p>
                      <p>
                        Standard Insured: {deliveryResult.standardDays} · Express
                        Atelier Air: {deliveryResult.expressDays}
                      </p>
                      <p className="text-[#B69A68]">
                        Cash on Delivery &amp; Razorpay UPI/Card available
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Fabric, Craft & Care Specs */}
            <div className="mt-7 pt-6 border-t border-[#E8D9C5] space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-2">
                <span className="text-xs uppercase tracking-[0.12em] text-[#B69A68]">
                  Fabric
                </span>
                <span className="col-span-2 text-[#30251F]/85">
                  {product.fabric}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-xs uppercase tracking-[0.12em] text-[#B69A68]">
                  Craft
                </span>
                <span className="col-span-2 text-[#30251F]/85">
                  {product.craftsmanship}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-xs uppercase tracking-[0.12em] text-[#B69A68]">
                  Care
                </span>
                <span className="col-span-2 text-[#30251F]/85">
                  {product.careInstructions}
                </span>
              </div>
            </div>

            {/* Assurance Row */}
            <div className="mt-6 pt-6 border-t border-[#E8D9C5] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#30251F]/75">
              <p className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#B69A68] shrink-0" />
                <span>Hand-checked color harmony</span>
              </p>
              <p className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#B69A68] shrink-0" />
                <span>Free delivery above ₹2,999</span>
              </p>
              <p className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#B69A68] shrink-0" />
                <span>7-day effortless exchange</span>
              </p>
            </div>
          </div>
        </div>

        {/* Matching Complementary Products */}
        {matchingProducts.length > 0 && (
          <section className="mt-20 pt-14 border-t border-[#E8D9C5]">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
              Curated Styling Pairings
            </p>
            <h2 className="mt-1.5 font-serif text-3xl text-[#30251F] mb-8">
              Matching Pieces to Complete the Look
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {matchingProducts.map((item) => (
                <ProductCard key={item.id} product={item} compact />
              ))}
            </div>
          </section>
        )}

        {/* Customer Reviews */}
        <section
          id="customer-reviews"
          className="mt-20 pt-14 border-t border-[#E8D9C5] scroll-mt-24"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
                Verified Patron Impressions
              </p>
              <h2 className="mt-1.5 font-serif text-3xl text-[#30251F]">
                Customer Reviews
              </h2>
              <div className="mt-2 flex items-center gap-2 text-sm text-[#30251F]/75">
                <div className="flex items-center gap-0.5 text-[#B69A68]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= Math.round(averageRating)
                          ? 'fill-[#B69A68]'
                          : 'fill-transparent'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-semibold text-[#30251F] tabular-nums">
                  {averageRating.toFixed(1)} out of 5
                </span>
                <span>·</span>
                <span>
                  {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReviewFormOpen((v) => !v)}
              className="self-start sm:self-auto px-5 py-2.5 border border-[#30251F] text-xs font-medium uppercase tracking-[0.14em] text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors"
            >
              {reviewFormOpen ? 'Cancel Review' : 'Write a Review'}
            </button>
          </div>

          {reviewFormOpen && (
            <form
              onSubmit={handleSubmitReview}
              className="mb-10 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8 max-w-2xl space-y-4"
            >
              <h3 className="font-serif text-2xl text-[#30251F]">
                Share Your Experience
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-[0.14em] text-[#30251F]/70 mr-2">
                  Rating:
                </span>
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setReviewRating(starVal)}
                    aria-label={`Rate ${starVal} stars`}
                    className="p-1 text-[#B69A68]"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        starVal <= reviewRating
                          ? 'fill-[#B69A68]'
                          : 'fill-transparent'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="e.g. Meera Nair"
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                    Headline
                  </label>
                  <input
                    type="text"
                    required
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="e.g. Effortless festive drape"
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                  Your Review
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share thoughts on the fabric, shade matching, fit, or packaging..."
                  className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                />
              </div>

              {reviewError && (
                <p className="text-xs text-[#B77C83]">{reviewError}</p>
              )}

              <button
                type="submit"
                disabled={submittingReview}
                className="px-6 py-3 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] disabled:opacity-50 transition-colors"
              >
                {submittingReview ? 'Publishing...' : 'Submit Review'}
              </button>
            </form>
          )}

          {reviews.length === 0 ? (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-8 text-center">
              <p className="font-serif text-xl text-[#30251F]">
                Be the first patron to review this creation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-[#FFFCF8] border border-[#E8D9C5] p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5 text-[#B69A68]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating
                              ? 'fill-[#B69A68]'
                              : 'fill-transparent'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#30251F]/55">
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl text-[#30251F]">
                    {rev.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#30251F]/80 leading-relaxed">
                    {rev.comment}
                  </p>
                  <div className="mt-4 pt-3 border-t border-[#E8D9C5]/70 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#30251F]">
                      {rev.authorName}
                    </span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[#B69A68]">
                        <Check className="w-3.5 h-3.5" />
                        Verified Patron
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Related Sets */}
        {related.length > 0 && (
          <section className="mt-20 pt-14 border-t border-[#E8D9C5]">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
              Complete Your Wardrobe
            </p>
            <h2 className="mt-1.5 font-serif text-3xl text-[#30251F] mb-8">
              Similar Matched Creations
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} compact />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Lightbox Zoom Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#30251F]/90 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed view of ${product.name}`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close zoom modal"
            className="absolute top-5 right-5 w-11 h-11 flex items-center justify-center bg-[#FFFCF8] text-[#30251F] border border-[#E8D9C5]"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-3xl max-h-[88vh] overflow-auto bg-[#FFFCF8] border border-[#E8D9C5]"
            onClick={(e) => e.stopPropagation()}
          >
            <LuxuryImage
              src={activeImage || product.imageUrl}
              alt={product.name}
              loading="eager"
              className="w-full h-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
