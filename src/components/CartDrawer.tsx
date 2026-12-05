import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  FREE_SHIPPING_THRESHOLD_PAISE,
  formatPaise,
} from '../utils/commerce';
import { LuxuryImage } from './LuxuryImage';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    updateCartVariant,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    availableCoupons,
    cartBusy,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;

  const { items, totals, appliedCoupon, inventoryIssues } = cart;
  const hasStockIssues = inventoryIssues && inventoryIssues.length > 0;

  const handleApplyCoupon = async (e: FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    const res = await applyCoupon(couponInput);
    if (!res.ok) {
      setCouponError(res.error || 'Coupon could not be applied');
    } else {
      setCouponInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div
        className="fixed inset-0 bg-[#30251F]/45 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FFFCF8] border-l border-[#E8D9C5] shadow-2xl flex flex-col h-full">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8D9C5] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl text-[#30251F]">Shopping Bag</h2>
            <p className="text-xs text-[#30251F]/65 tabular-nums">
              {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close shopping bag"
            className="p-2 text-[#30251F] hover:text-[#B69A68] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {items.length > 0 && (
          <div className="px-6 py-3.5 bg-[#FAF7F2] border-b border-[#E8D9C5]">
            <div className="flex items-center gap-2 text-xs text-[#30251F]/80">
              <Truck className="w-4 h-4 text-[#B69A68] shrink-0" />
              {totals.amountToFreeShippingPaise > 0 ? (
                <span>
                  Add{' '}
                  <strong className="font-semibold text-[#30251F] tabular-nums">
                    {formatPaise(totals.amountToFreeShippingPaise)}
                  </strong>{' '}
                  more for complimentary shipping (above{' '}
                  {formatPaise(FREE_SHIPPING_THRESHOLD_PAISE)})
                </span>
              ) : (
                <span className="font-medium text-[#30251F]">
                  Complimentary insured shipping unlocked
                </span>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full bg-[#E8D9C5]/70 overflow-hidden">
              <div
                className="h-full bg-[#B69A68] transition-all duration-300"
                style={{ width: `${totals.freeShippingProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Inventory Warning */}
        {hasStockIssues && (
          <div className="mx-6 mt-4 p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#B77C83] shrink-0 mt-0.5" />
            <div className="space-y-1">
              {inventoryIssues.map((msg) => (
                <p key={msg}>{msg}</p>
              ))}
            </div>
          </div>
        )}

        {/* Line Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag
                className="w-10 h-10 text-[#B69A68]/70 mb-4"
                strokeWidth={1.3}
              />
              <h3 className="font-serif text-2xl text-[#30251F]">
                Your shopping bag is empty
              </h3>
              <p className="mt-2 text-sm text-[#30251F]/65 max-w-xs">
                Explore complete matching kurti sets, embroidered dupattas, and
                curated jewellery pairings.
              </p>
              <Link
                to="/collections"
                onClick={() => setCartOpen(false)}
                className="mt-6 px-6 py-3 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase hover:bg-[#49382F] transition-colors"
              >
                Explore Collections
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8D9C5]/80">
              {items.map((item) => {
                const showGarmentSizeSelect =
                  item.product.sizes.length > 1 &&
                  item.selectedSize !== 'One Size';
                const showBangleSizeSelect =
                  item.product.bangleSizes.length > 0 &&
                  Boolean(item.selectedBangleSize);

                return (
                  <li key={item.id} className="py-4 first:pt-0 flex gap-4">
                    <Link
                      to={`/products/${item.product.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="w-20 h-24 shrink-0 overflow-hidden border border-[#E8D9C5] bg-[#FAF7F2]"
                    >
                      <LuxuryImage
                        src={item.displayImage || item.product.imageUrl}
                        alt={item.displayName}
                        className="w-full h-full object-cover"
                      />
                    </Link>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/products/${item.product.slug}`}
                            onClick={() => setCartOpen(false)}
                            className="font-serif text-[16px] leading-snug text-[#30251F] hover:text-[#B69A68] line-clamp-2"
                          >
                            {item.displayName}
                          </Link>
                          <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#B69A68] mt-0.5">
                            {item.purchaseMode === 'individual'
                              ? 'Individual Piece'
                              : 'Complete Matching Set'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={cartBusy}
                          onClick={() => removeFromCart(item.id)}
                          aria-label={`Remove ${item.displayName}`}
                          className="p-1 text-[#30251F]/45 hover:text-[#B77C83] transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Inline Size / Bangle Size Controls */}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#30251F]/70">
                        {showGarmentSizeSelect ? (
                          <label className="inline-flex items-center gap-1">
                            <span>Size:</span>
                            <select
                              aria-label={`Change size for ${item.displayName}`}
                              value={item.selectedSize}
                              disabled={cartBusy}
                              onChange={(e) =>
                                updateCartVariant(item.id, {
                                  selectedSize: e.target.value,
                                })
                              }
                              className="bg-[#FAF7F2] border border-[#E8D9C5] px-1.5 py-0.5 text-xs text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                            >
                              {item.product.sizes.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span>Size: {item.selectedSize}</span>
                        )}

                        {showBangleSizeSelect && (
                          <label className="inline-flex items-center gap-1">
                            <span>Bangle:</span>
                            <select
                              aria-label={`Change bangle size for ${item.displayName}`}
                              value={item.selectedBangleSize}
                              disabled={cartBusy}
                              onChange={(e) =>
                                updateCartVariant(item.id, {
                                  selectedBangleSize: e.target.value,
                                })
                              }
                              className="bg-[#FAF7F2] border border-[#E8D9C5] px-1.5 py-0.5 text-xs text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                            >
                              {item.product.bangleSizes.map((bs) => (
                                <option key={bs} value={bs}>
                                  {bs}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>

                      {!item.inStock && (
                        <p className="mt-1 text-[11px] text-[#B77C83]">
                          Only {item.availableStock} left in stock
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between">
                        {/* Quantity Stepper */}
                        <div className="inline-flex items-center border border-[#E8D9C5] bg-[#FAF7F2]">
                          <button
                            type="button"
                            disabled={cartBusy}
                            onClick={() =>
                              updateCartQty(item.id, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#30251F] hover:bg-[#E8D9C5]/50 disabled:opacity-40"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={
                              cartBusy || item.quantity >= item.availableStock
                            }
                            onClick={() =>
                              updateCartQty(item.id, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#30251F] hover:bg-[#E8D9C5]/50 disabled:opacity-40"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Line Price */}
                        <div className="text-right tabular-nums">
                          <span className="text-sm font-semibold text-[#30251F]">
                            {formatPaise(item.unitPricePaise * item.quantity)}
                          </span>
                          {item.originalUnitPricePaise &&
                            item.originalUnitPricePaise >
                              item.unitPricePaise && (
                              <span className="block text-[11px] text-[#30251F]/45 line-through">
                                {formatPaise(
                                  item.originalUnitPricePaise * item.quantity,
                                )}
                              </span>
                            )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Coupon & Totals */}
        {items.length > 0 && (
          <div className="border-t border-[#E8D9C5] bg-[#FAF7F2] px-6 py-5 space-y-4">
            {/* Coupon Input */}
            <div>
              {appliedCoupon ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FFFCF8] border border-[#B69A68] text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Tag className="w-3.5 h-3.5 text-[#B69A68] shrink-0" />
                    <span className="font-semibold text-[#30251F]">
                      {appliedCoupon.code}
                    </span>
                    <span className="text-[#30251F]/65 truncate">
                      {appliedCoupon.description}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={cartBusy}
                    onClick={() => removeCoupon()}
                    className="text-[11px] uppercase tracking-[0.1em] text-[#B77C83] hover:text-[#30251F] shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError(null);
                      }}
                      placeholder="Enter coupon code (e.g. ZARI10)"
                      aria-label="Coupon code"
                      className="flex-1 bg-[#FFFCF8] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F] uppercase tracking-[0.06em] focus:outline-none focus:border-[#B69A68]"
                    />
                    <button
                      type="submit"
                      disabled={cartBusy || !couponInput.trim()}
                      className="px-4 py-2 border border-[#30251F] text-xs font-medium uppercase tracking-[0.12em] text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] disabled:opacity-40 transition-colors"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && (
                    <p className="text-[11px] text-[#B77C83]">{couponError}</p>
                  )}
                  {availableCoupons.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#30251F]/65">
                      <span>Offers:</span>
                      {availableCoupons.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => {
                            setCouponInput(c.code);
                            setCouponError(null);
                          }}
                          className="underline underline-offset-2 text-[#8A6E43] hover:text-[#30251F]"
                        >
                          {c.code}
                        </button>
                      ))}
                    </div>
                  )}
                </form>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-[#30251F]/75">
                <span>Subtotal</span>
                <span>{formatPaise(totals.subtotalPaise)}</span>
              </div>
              {totals.savingsPaise > 0 && (
                <div className="flex justify-between text-[#B77C83]">
                  <span>Matching Set Savings</span>
                  <span>−{formatPaise(totals.savingsPaise)}</span>
                </div>
              )}
              {totals.couponDiscountPaise > 0 && (
                <div className="flex justify-between text-[#8A6E43]">
                  <span>Coupon ({totals.appliedCouponCode})</span>
                  <span>−{formatPaise(totals.couponDiscountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#30251F]/75">
                <span>Standard Shipping</span>
                <span>
                  {totals.shippingPaise === 0
                    ? 'Complimentary'
                    : formatPaise(totals.shippingPaise)}
                </span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-[#E8D9C5] text-base font-semibold text-[#30251F]">
                <span>Estimated Total</span>
                <span>{formatPaise(totals.totalPaise)}</span>
              </div>
            </div>

            <Link
              to="/checkout"
              onClick={(e) => {
                if (hasStockIssues) {
                  e.preventDefault();
                  return;
                }
                setCartOpen(false);
              }}
              aria-disabled={hasStockIssues}
              className={`block w-full text-center py-3.5 text-xs font-medium tracking-[0.14em] uppercase transition-colors ${
                hasStockIssues
                  ? 'bg-[#30251F]/40 text-[#FFFCF8] cursor-not-allowed'
                  : 'bg-[#30251F] text-[#FFFCF8] hover:bg-[#49382F]'
              }`}
            >
              {hasStockIssues
                ? 'Resolve Stock Notice Above'
                : 'Proceed to Checkout'}
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
