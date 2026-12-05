import { useCallback, useEffect, useState } from 'react';
import { Plus, Power, Tag, Trash2, X } from 'lucide-react';
import {
  createAdminCouponApi,
  deleteAdminCouponApi,
  fetchAdminCouponsApi,
  updateAdminCouponApi,
} from '../../lib/adminApi';
import type { AdminCouponRow } from '../../types/admin';
import { formatPaiseAsInr } from '../../utils/commerce';

export function AdminCouponsTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [coupons, setCoupons] = useState<AdminCouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'flat_paise'>(
    'percent',
  );
  const [discountValue, setDiscountValue] = useState('15');
  const [offerScope, setOfferScope] = useState<
    'all' | 'first_order' | 'category' | 'product' | 'bundle'
  >('all');
  const [categoriesCsv, setCategoriesCsv] = useState('');
  const [minOrderInr, setMinOrderInr] = useState('1999');
  const [maxDiscountInr, setMaxDiscountInr] = useState('1000');
  const [expiresAt, setExpiresAt] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [perUserLimit, setPerUserLimit] = useState('1');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCouponsApi();
      setCoupons(res.coupons);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load coupons.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const numericVal = Number(discountValue) || 1;
      const computedValue =
        discountType === 'flat_paise'
          ? Math.round(numericVal * 100)
          : Math.min(90, Math.round(numericVal));

      await createAdminCouponApi({
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discountType,
        discountValue: computedValue,
        offerScope,
        applicableCategories:
          offerScope === 'category'
            ? categoriesCsv
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
        minOrderPaise: Math.max(0, Math.round(Number(minOrderInr || 0) * 100)),
        maxDiscountPaise: maxDiscountInr
          ? Math.round(Number(maxDiscountInr) * 100)
          : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        maxUses: maxUses ? Number(maxUses) : null,
        perUserLimit: perUserLimit ? Number(perUserLimit) : null,
        active: true,
      });
      onNotify(`Created coupon ${code.trim().toUpperCase()}.`);
      setModalOpen(false);
      setCode('');
      setDescription('');
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Could not create coupon.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: AdminCouponRow) => {
    try {
      await updateAdminCouponApi(c.id, { active: !c.active });
      onNotify(
        `Coupon ${c.code} ${!c.active ? 'activated' : 'deactivated'}.`,
      );
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Failed to update coupon.');
    }
  };

  const handleDelete = async (c: AdminCouponRow) => {
    try {
      await deleteAdminCouponApi(c.id);
      onNotify(`Deleted coupon ${c.code}.`);
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Failed to delete coupon.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
            Promotions &amp; Incentives
          </p>
          <h2 className="font-serif text-xl text-[#30251F]">
            Active Coupons &amp; Bundle Offers ({coupons.length})
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#30251F] text-[#FFFCF8] text-xs uppercase tracking-[0.12em]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Coupon</span>
        </button>
      </div>

      <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                <th className="py-3 px-4 font-medium">Code &amp; Offer</th>
                <th className="py-3 px-4 font-medium">Discount</th>
                <th className="py-3 px-4 font-medium">Scope</th>
                <th className="py-3 px-4 font-medium">Min Order</th>
                <th className="py-3 px-4 font-medium">Expiry</th>
                <th className="py-3 px-4 font-medium text-right">Usage</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D9C5]/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#30251F]/55">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#30251F]/55">
                    No promotional coupons configured.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF7F2]/75">
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-[#30251F] inline-flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-[#B69A68]" />
                        <span>{c.code}</span>
                      </p>
                      <p className="text-[11px] text-[#30251F]/60">
                        {c.description}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#30251F]">
                      {c.discountType === 'percent'
                        ? `${c.discountValue}% OFF`
                        : `${formatPaiseAsInr(c.discountValue)} FLAT`}
                      {c.maxDiscountPaise && (
                        <p className="text-[10.5px] font-normal text-[#30251F]/55">
                          Cap {formatPaiseAsInr(c.maxDiscountPaise)}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 uppercase text-[11px] tracking-wider text-[#30251F]/75">
                      {c.offerScope.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {formatPaiseAsInr(c.minOrderPaise)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#30251F]/65">
                      {c.expiresAt
                        ? new Date(c.expiresAt).toLocaleDateString('en-IN')
                        : 'No expiry'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {c.usedCount}
                      {c.maxUses ? ` / ${c.maxUses}` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10.5px] uppercase tracking-[0.08em] border ${
                          c.active
                            ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                            : 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]'
                        }`}
                      >
                        {c.active ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleActive(c)}
                          title={c.active ? 'Pause Coupon' : 'Activate Coupon'}
                          className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="Delete Coupon"
                          className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#DC2626] text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Coupon Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#241A14]/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-xl bg-[#FFFCF8] border border-[#E8D9C5] shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
              <h3 className="font-serif text-2xl text-[#30251F]">
                Create Promotional Coupon
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#30251F]/55 hover:text-[#30251F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium mb-1">Coupon Code *</label>
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="FESTIVE15"
                    className="w-full px-3 py-2 font-mono uppercase border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Offer Scope *</label>
                  <select
                    value={offerScope}
                    onChange={(e) => setOfferScope(e.target.value as any)}
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  >
                    <option value="all">All Orders</option>
                    <option value="first_order">First-Order Offer</option>
                    <option value="bundle">Complete Matching Sets Only</option>
                    <option value="category">Specific Categories</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Description *</label>
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="15% off Festive Matching Sets above ₹1,999"
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>

              {offerScope === 'category' && (
                <div>
                  <label className="block font-medium mb-1">
                    Eligible Category / Collection Slugs (comma-separated)
                  </label>
                  <input
                    value={categoriesCsv}
                    onChange={(e) => setCategoriesCsv(e.target.value)}
                    placeholder="festive-wear, kurti-earrings, kurti-palazzo-dupatta"
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium mb-1">Type</label>
                  <select
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as 'percent' | 'flat_paise')
                    }
                    className="w-full px-2.5 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat_paise">Flat (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Value ({discountType === 'percent' ? '%' : '₹'}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full px-2.5 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Min Order (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={minOrderInr}
                    onChange={(e) => setMinOrderInr(e.target.value)}
                    className="w-full px-2.5 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Max Cap (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscountInr}
                    onChange={(e) => setMaxDiscountInr(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-2.5 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Max Total Uses
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    placeholder="Unlimited"
                    className="w-full px-2.5 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Per-Customer Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={perUserLimit}
                    onChange={(e) => setPerUserLimit(e.target.value)}
                    className="w-full px-2.5 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E8D9C5] flex justify-end gap-2 bg-[#FAF7F2]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs border border-[#E8D9C5] bg-[#FFFCF8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Publish Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
