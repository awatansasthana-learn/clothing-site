import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPaise } from '../utils/commerce';
import { LuxuryImage } from './LuxuryImage';

export function WishlistDrawer() {
  const {
    wishlist,
    wishlistOpen,
    setWishlistOpen,
    toggleWishlist,
    addToCart,
    cartBusy,
  } = useStore();

  if (!wishlistOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved wishlist"
    >
      <div
        className="fixed inset-0 bg-[#30251F]/45 backdrop-blur-[2px]"
        onClick={() => setWishlistOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FFFCF8] border-l border-[#E8D9C5] shadow-2xl flex flex-col h-full">
        <div className="px-6 py-5 border-b border-[#E8D9C5] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl text-[#30251F]">Saved Wishlist</h2>
            <p className="text-xs text-[#30251F]/65 tabular-nums">
              {wishlist.length} curated {wishlist.length === 1 ? 'set' : 'sets'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWishlistOpen(false)}
            aria-label="Close wishlist"
            className="p-2 text-[#30251F] hover:text-[#B69A68]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {wishlist.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <Heart
                className="w-10 h-10 text-[#B77C83]/70 mb-4"
                strokeWidth={1.3}
              />
              <h3 className="font-serif text-2xl text-[#30251F]">
                No saved sets yet
              </h3>
              <p className="mt-2 text-sm text-[#30251F]/65 max-w-xs">
                Tap the heart icon on any kurti or jewelry pairing to curate
                your personal wardrobe edit.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8D9C5]/80">
              {wishlist.map((entry) => {
                const p = entry.product;
                const defaultSize = p.sizes.includes('M')
                  ? 'M'
                  : p.sizes[0] || 'One Size';
                const defaultBangle = p.bangleSizes.includes('2-6')
                  ? '2-6'
                  : p.bangleSizes[0] || '';
                return (
                  <li key={entry.id} className="py-4 first:pt-0 flex gap-4">
                    <Link
                      to={`/products/${p.slug}`}
                      onClick={() => setWishlistOpen(false)}
                      className="w-20 h-24 shrink-0 overflow-hidden border border-[#E8D9C5]"
                    >
                      <LuxuryImage
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/products/${p.slug}`}
                          onClick={() => setWishlistOpen(false)}
                          className="font-serif text-[17px] leading-snug text-[#30251F] hover:text-[#B69A68] line-clamp-2"
                        >
                          {p.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(p.id)}
                          aria-label={`Remove ${p.name} from wishlist`}
                          className="p-1 text-[#30251F]/45 hover:text-[#B77C83]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#30251F] tabular-nums">
                        {formatPaise(p.pricePaise)}
                      </p>
                      <button
                        type="button"
                        disabled={cartBusy}
                        onClick={async () => {
                          await addToCart({
                            productId: p.id,
                            selectedSize: defaultSize,
                            selectedBangleSize: defaultBangle,
                            quantity: 1,
                            openDrawer: true,
                          });
                          setWishlistOpen(false);
                        }}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#30251F] text-[#FFFCF8] text-[11px] tracking-[0.1em] uppercase hover:bg-[#49382F] transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#E8D9C5]" />
                        <span>Move to Bag</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
