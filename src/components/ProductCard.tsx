import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProductRecord } from '../types/shop';
import { calculateDiscountPct, formatPaise } from '../utils/commerce';
import { useStore } from '../context/StoreContext';
import { LuxuryImage } from './LuxuryImage';

interface ProductCardProps {
  product: ProductRecord;
  compact?: boolean;
}

export function ProductCard({ product, compact = false }: ProductCardProps) {
  const {
    addToCart,
    isWishlisted,
    toggleWishlist,
    setQuickViewProduct,
    cartBusy,
  } = useStore();

  const saved = isWishlisted(product.id);
  const discountPct = calculateDiscountPct(
    product.pricePaise,
    product.originalPricePaise,
  );
  const defaultSize = product.sizes.includes('M')
    ? 'M'
    : product.sizes[0] || 'One Size';
  const defaultBangleSize = product.bangleSizes.includes('2-6')
    ? '2-6'
    : product.bangleSizes[0] || '';

  return (
    <article className="group flex flex-col bg-[#FFFCF8] border border-[#E8D9C5]/85 hover:border-[#B69A68] transition-all duration-300 hover:-translate-y-0.5">
      {/* Image Canvas */}
      <div className="relative aspect-[3/4] overflow-hidden bg-[#F3E5DF]/40">
        <Link
          to={`/products/${product.slug}`}
          className="block w-full h-full"
          aria-label={`View ${product.name}`}
        >
          <LuxuryImage
            src={product.imageUrl}
            alt={product.name}
            fallbackTitle={product.name}
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
          />
        </Link>

        {/* Quiet Top-Left Editorial Tag (No loud pill cluster) */}
        {product.badge && (
          <span className="absolute top-3 left-3 bg-[#FFFCF8]/92 backdrop-blur-xs px-2.5 py-1 text-[10.5px] tracking-[0.14em] uppercase font-medium text-[#30251F] border border-[#E8D9C5]/80">
            {product.badge}
          </span>
        )}

        {/* Top-Right Wishlist & Quick View Controls */}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={
              saved
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className={`w-9 h-9 flex items-center justify-center border transition-colors ${
              saved
                ? 'bg-[#B77C83] border-[#B77C83] text-[#FFFCF8]'
                : 'bg-[#FFFCF8]/92 border-[#E8D9C5] text-[#30251F] hover:border-[#B77C83] hover:text-[#B77C83]'
            }`}
          >
            <Heart
              className="w-4 h-4"
              fill={saved ? 'currentColor' : 'none'}
              strokeWidth={1.7}
            />
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 flex items-center justify-center bg-[#FFFCF8]/92 border border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68] hover:text-[#B69A68] transition-colors"
          >
            <Eye className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {/* Product Metadata & Actions */}
      <div className={`flex flex-col flex-1 ${compact ? 'p-4' : 'p-4 sm:p-5'}`}>
        <div className="flex items-center gap-1.5 text-[11px] tracking-[0.12em] uppercase text-[#B69A68]">
          <span>{product.occasion}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.colorName}</span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="mt-1.5 font-serif text-[19px] leading-snug font-medium text-[#30251F] group-hover:text-[#B69A68] transition-colors line-clamp-2"
        >
          {product.name}
        </Link>

        <p className="mt-1 text-xs text-[#30251F]/65 line-clamp-1">
          {product.components.length} paired pieces · {product.fabric}
        </p>

        {/* Price Row */}
        <div className="mt-3 pt-3 border-t border-[#E8D9C5]/70 flex items-baseline gap-2.5 tabular-nums">
          <span className="text-[15px] font-semibold text-[#30251F]">
            {formatPaise(product.pricePaise)}
          </span>
          {product.originalPricePaise &&
            product.originalPricePaise > product.pricePaise && (
              <>
                <span className="text-xs text-[#30251F]/45 line-through">
                  {formatPaise(product.originalPricePaise)}
                </span>
                <span className="text-xs font-medium text-[#B77C83]">
                  {discountPct}% off
                </span>
              </>
            )}
        </div>

        {/* Bottom Actions */}
        <div className="mt-3.5 flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={cartBusy || product.stockCount <= 0}
            onClick={() =>
              addToCart({
                productId: product.id,
                selectedSize: defaultSize,
                selectedBangleSize: defaultBangleSize,
                quantity: 1,
                openDrawer: true,
              })
            }
            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.08em] uppercase hover:bg-[#49382F] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#E8D9C5]" />
            <span>
              {product.stockCount <= 0 ? 'Sold Out' : 'Add to Bag'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            className="px-3 py-2.5 border border-[#E8D9C5] text-xs font-medium text-[#30251F] hover:border-[#B69A68] hover:text-[#B69A68] transition-colors whitespace-nowrap"
          >
            Quick View
          </button>
        </div>
      </div>
    </article>
  );
}
