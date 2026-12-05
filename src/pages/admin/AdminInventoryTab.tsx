import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Edit3,
  History,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  adjustAdminStockApi,
  archiveOrDeleteProductApi,
  createAdminProductApi,
  fetchAdminInventory,
  fetchInventoryLogsApi,
  updateAdminProductApi,
  uploadAdminMediaFile,
} from '../../lib/adminApi';
import type { AdminProductRow, InventoryLogRow } from '../../types/admin';
import { formatPaiseAsInr } from '../../utils/commerce';
import { useStore } from '../../context/StoreContext';

const SET_CATEGORY_OPTIONS = [
  { slug: 'kurti-earrings', label: 'Kurti + Earrings' },
  { slug: 'kurti-palazzo', label: 'Kurti + Palazzo' },
  { slug: 'kurti-palazzo-dupatta', label: 'Kurti + Palazzo + Dupatta' },
  { slug: 'top-earrings', label: 'Top + Earrings' },
  { slug: 'kurti-bangles', label: 'Kurti + Bangles' },
  { slug: 'earrings-bangles', label: 'Earrings + Bangles' },
];

const COLLECTION_OPTIONS = [
  { slug: 'official-wear', label: 'Official Wear' },
  { slug: 'casual-wear', label: 'Casual Wear' },
  { slug: 'ethnic-wear', label: 'Ethnic Wear' },
  { slug: 'festive-wear', label: 'Festive Wear' },
];

const OCCASION_OPTIONS = ['Official', 'Casual', 'Ethnic', 'Festive'];

interface ProductFormState {
  id?: number;
  name: string;
  subtitle: string;
  description: string;
  sku: string;
  barcode: string;
  setCategorySlug: string;
  collectionSlug: string;
  collectionSlugs: string[];
  occasion: string;
  priceInr: string;
  originalPriceInr: string;
  badge: string;
  fabric: string;
  craftsmanship: string;
  careInstructions: string;
  colorName: string;
  colorHex: string;
  imageUrl: string;
  galleryUrls: string[];
  sizesText: string;
  bangleSizesText: string;
  stockCount: string;
  lowStockThreshold: string;
  deliveryDaysMin: string;
  deliveryDaysMax: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  isPublished: boolean;
  isKurtiBanglePair: boolean;
  stockAdjustmentReason: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  subtitle: '',
  description: '',
  sku: '',
  barcode: '',
  setCategorySlug: 'kurti-earrings',
  collectionSlug: 'ethnic-wear',
  collectionSlugs: ['ethnic-wear'],
  occasion: 'Ethnic',
  priceInr: '2499',
  originalPriceInr: '3199',
  badge: 'New Arrival',
  fabric: 'Handloom Chanderi Silk Cotton',
  craftsmanship: 'Handcrafted Zari Embroidery & Artisan Pairing',
  careInstructions: 'Dry clean recommended. Store folded in muslin cloth.',
  colorName: 'Ivory Gold',
  colorHex: '#E8D9C5',
  imageUrl: '',
  galleryUrls: [],
  sizesText: 'XS, S, M, L, XL',
  bangleSizesText: '',
  stockCount: '15',
  lowStockThreshold: '5',
  deliveryDaysMin: '3',
  deliveryDaysMax: '5',
  isFeatured: false,
  isNewArrival: true,
  isBestseller: false,
  isPublished: true,
  isKurtiBanglePair: false,
  stockAdjustmentReason: '',
};

export function AdminInventoryTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const { reloadCatalog } = useStore();
  const [subTab, setSubTab] = useState<'catalog' | 'logs'>('catalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [logs, setLogs] = useState<InventoryLogRow[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsLoading, setLogsLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [stockModalProduct, setStockModalProduct] =
    useState<AdminProductRow | null>(null);
  const [stockNewQty, setStockNewQty] = useState('0');
  const [stockReason, setStockReason] = useState('');
  const [stockSaving, setStockSaving] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminInventory({
        search: search.trim() || undefined,
        category: categoryFilter,
        status: statusFilter,
        page,
        pageSize: 15,
      });
      setProducts(res.products);
      setTotal(res.total);
    } catch (err: any) {
      setError(err?.message || 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, page]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetchInventoryLogsApi({
        search: search.trim() || undefined,
        page: 1,
        pageSize: 40,
      });
      setLogs(res.logs);
      setLogsTotal(res.total);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock history.');
    } finally {
      setLogsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (subTab === 'catalog') {
      loadCatalog();
    } else {
      loadLogs();
    }
  }, [subTab, loadCatalog, loadLogs]);

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      sku: `ZL-${Date.now().toString().slice(-5)}`,
    });
    setFormOpen(true);
  };

  const openEditModal = (p: AdminProductRow) => {
    setForm({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      sku: p.sku,
      barcode: p.barcode || '',
      setCategorySlug: p.setCategorySlug,
      collectionSlug: p.collectionSlug,
      collectionSlugs:
        Array.isArray(p.collectionSlugs) && p.collectionSlugs.length > 0
          ? p.collectionSlugs
          : [p.collectionSlug],
      occasion: p.occasion,
      priceInr: String(Math.round(p.pricePaise / 100)),
      originalPriceInr: p.originalPricePaise
        ? String(Math.round(p.originalPricePaise / 100))
        : '',
      badge: p.badge || '',
      fabric: p.fabric,
      craftsmanship: p.craftsmanship,
      careInstructions: p.careInstructions,
      colorName: p.colorName,
      colorHex: p.colorHex || '#B69A68',
      imageUrl: p.imageUrl,
      galleryUrls: Array.isArray(p.galleryUrls) ? p.galleryUrls : [],
      sizesText: (p.sizes || []).join(', '),
      bangleSizesText: (p.bangleSizes || []).join(', '),
      stockCount: String(p.stockCount),
      lowStockThreshold: String(p.lowStockThreshold),
      deliveryDaysMin: String(p.deliveryDaysMin),
      deliveryDaysMax: String(p.deliveryDaysMax),
      isFeatured: p.isFeatured,
      isNewArrival: p.isNewArrival,
      isBestseller: p.isBestseller,
      isPublished: p.isPublished,
      isKurtiBanglePair: p.isKurtiBanglePair,
      stockAdjustmentReason: '',
    });
    setFormOpen(true);
  };

  const handleImageUpload = async (
    files: FileList | null,
    asPrimary: boolean,
  ) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadAdminMediaFile(file, 'product');
        uploadedUrls.push(res.url);
      }
      setForm((prev) => {
        const nextPrimary = asPrimary
          ? uploadedUrls[0]
          : prev.imageUrl || uploadedUrls[0];
        const nextGallery = Array.from(
          new Set([
            ...(nextPrimary ? [nextPrimary] : []),
            ...prev.galleryUrls,
            ...uploadedUrls,
          ]),
        );
        return {
          ...prev,
          imageUrl: nextPrimary,
          galleryUrls: nextGallery,
        };
      });
      onNotify(`Uploaded ${uploadedUrls.length} product image(s).`);
    } catch (err: any) {
      onNotify(err?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const pricePaise = Math.max(100, Math.round(Number(form.priceInr) * 100));
      const origNum = Number(form.originalPriceInr);
      const originalPricePaise =
        origNum > 0 && origNum * 100 > pricePaise
          ? Math.round(origNum * 100)
          : null;

      const sizes = form.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const bangleSizes = form.bangleSizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: form.name,
        subtitle: form.subtitle,
        description: form.description,
        sku: form.sku,
        barcode: form.barcode,
        setCategorySlug: form.setCategorySlug,
        collectionSlug: form.collectionSlugs[0] || form.collectionSlug,
        collectionSlugs:
          form.collectionSlugs.length > 0
            ? form.collectionSlugs
            : [form.collectionSlug],
        occasion: form.occasion,
        pricePaise,
        originalPricePaise,
        badge: form.badge.trim() || null,
        fabric: form.fabric,
        craftsmanship: form.craftsmanship,
        careInstructions: form.careInstructions,
        colorName: form.colorName,
        colorHex: form.colorHex,
        imageUrl: form.imageUrl,
        galleryUrls:
          form.galleryUrls.length > 0 ? form.galleryUrls : [form.imageUrl],
        sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
        bangleSizes,
        stockCount: Math.max(0, parseInt(form.stockCount, 10) || 0),
        lowStockThreshold: Math.max(0, parseInt(form.lowStockThreshold, 10) || 5),
        deliveryDaysMin: Math.max(1, parseInt(form.deliveryDaysMin, 10) || 3),
        deliveryDaysMax: Math.max(1, parseInt(form.deliveryDaysMax, 10) || 5),
        isFeatured: form.isFeatured,
        isNewArrival: form.isNewArrival,
        isBestseller: form.isBestseller,
        isPublished: form.isPublished,
        isKurtiBanglePair: form.isKurtiBanglePair,
        stockAdjustmentReason: form.stockAdjustmentReason || undefined,
      };

      if (form.id) {
        await updateAdminProductApi(form.id, payload);
        onNotify(`Updated ${form.name} in PostgreSQL.`);
      } else {
        await createAdminProductApi(payload);
        onNotify(`Created ${form.name} in catalog.`);
      }

      setFormOpen(false);
      await loadCatalog();
      reloadCatalog().catch(() => undefined);
    } catch (err: any) {
      onNotify(err?.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    setStockSaving(true);
    try {
      await adjustAdminStockApi(stockModalProduct.id, {
        newStock: Math.max(0, parseInt(stockNewQty, 10) || 0),
        reason: stockReason.trim() || 'Manual Stock Count Update',
      });
      onNotify(`Stock updated & logged for ${stockModalProduct.sku}.`);
      setStockModalProduct(null);
      await loadCatalog();
      reloadCatalog().catch(() => undefined);
    } catch (err: any) {
      onNotify(err?.message || 'Could not update stock.');
    } finally {
      setStockSaving(false);
    }
  };

  const handleArchiveOrDelete = async (
    p: AdminProductRow,
    mode: 'archive' | 'restore' | 'delete',
  ) => {
    try {
      const res = await archiveOrDeleteProductApi(p.id, mode);
      onNotify(
        res.message ||
          (mode === 'delete'
            ? `Deleted ${p.name}.`
            : mode === 'archive'
              ? `Archived ${p.name}.`
              : `Restored ${p.name}.`),
      );
      await loadCatalog();
      reloadCatalog().catch(() => undefined);
    } catch (err: any) {
      onNotify(err?.message || 'Action failed.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border transition-colors ${
              subTab === 'catalog'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5] hover:border-[#B69A68]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Products ({total})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border transition-colors ${
              subTab === 'logs'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5] hover:border-[#B69A68]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Stock History Logs</span>
          </button>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#46362E] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#30251F]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder={
              subTab === 'catalog'
                ? 'Search by name, SKU, or barcode...'
                : 'Search logs by SKU, product, admin, or reason...'
            }
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E8D9C5] bg-[#FAF7F2] focus:outline-none focus:border-[#B69A68]"
          />
        </div>

        {subTab === 'catalog' && (
          <>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setPage(1);
                setCategoryFilter(e.target.value);
              }}
              className="border border-[#E8D9C5] bg-[#FAF7F2] px-3 py-2 text-xs focus:outline-none focus:border-[#B69A68]"
            >
              <option value="all">All Categories</option>
              {SET_CATEGORY_OPTIONS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="border border-[#E8D9C5] bg-[#FAF7F2] px-3 py-2 text-xs focus:outline-none focus:border-[#B69A68]"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft / Hidden</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="archived">Archived</option>
            </select>
          </>
        )}

        <button
          type="button"
          onClick={() => (subTab === 'catalog' ? loadCatalog() : loadLogs())}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2] text-xs hover:border-[#B69A68]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]">
          {error}
        </div>
      )}

      {subTab === 'catalog' ? (
        <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">SKU / Category</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4 font-medium text-right">Stock</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D9C5]/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#30251F]/55">
                      Loading catalog inventory...
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#30251F]/55">
                      No products match the selected filter.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const isLow =
                      !p.isArchived &&
                      p.stockCount > 0 &&
                      p.stockCount <= p.lowStockThreshold;
                    const isOut = !p.isArchived && p.stockCount <= 0;
                    const discountPct =
                      p.originalPricePaise && p.originalPricePaise > p.pricePaise
                        ? Math.round(
                            ((p.originalPricePaise - p.pricePaise) /
                              p.originalPricePaise) *
                              100,
                          )
                        : 0;

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#FAF7F2]/75 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-11 h-14 object-cover border border-[#E8D9C5] shrink-0 bg-[#FAF7F2]"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-[#30251F] truncate">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-[#30251F]/55 truncate">
                                {p.colorName} · {p.occasion}
                                {p.isFeatured ? ' · Featured' : ''}
                                {p.isBestseller ? ' · Bestseller' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-mono text-[#30251F]">{p.sku}</p>
                          <p className="text-[11px] text-[#30251F]/55">
                            {p.setCategorySlug}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <p className="font-semibold text-[#30251F]">
                            {formatPaiseAsInr(p.pricePaise)}
                          </p>
                          {p.originalPricePaise && (
                            <p className="text-[11px] text-[#30251F]/50">
                              <span className="line-through">
                                {formatPaiseAsInr(p.originalPricePaise)}
                              </span>{' '}
                              <span className="text-[#16A34A]">
                                -{discountPct}%
                              </span>
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setStockModalProduct(p);
                              setStockNewQty(String(p.stockCount));
                              setStockReason('Inventory Restock / Audit');
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono tabular-nums transition-colors ${
                              isOut
                                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                                : isLow
                                  ? 'border-[#D97706] bg-[#FFFBEB] text-[#D97706]'
                                  : 'border-[#E8D9C5] bg-[#FAF7F2] text-[#30251F] hover:border-[#B69A68]'
                            }`}
                          >
                            <span>{p.stockCount}</span>
                            <span className="text-[10px] opacity-70">edit</span>
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10.5px] uppercase tracking-[0.08em] font-medium border ${
                              p.isArchived
                                ? 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]'
                                : p.isPublished
                                  ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                                  : 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                            }`}
                          >
                            {p.isArchived
                              ? 'Archived'
                              : p.isPublished
                                ? 'Published'
                                : 'Draft'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              title="Edit Product"
                              className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68] text-[#30251F]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {p.isArchived ? (
                              <button
                                type="button"
                                onClick={() => handleArchiveOrDelete(p, 'restore')}
                                title="Restore Product"
                                className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#16A34A] text-[#16A34A]"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleArchiveOrDelete(p, 'archive')}
                                title="Archive Product"
                                className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#D97706] text-[#D97706]"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleArchiveOrDelete(p, 'delete')}
                              title="Delete Product"
                              className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#DC2626] text-[#DC2626]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#E8D9C5] flex items-center justify-between text-xs text-[#30251F]/70">
              <span>
                Page {page} of {totalPages} ({total} items)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 border border-[#E8D9C5] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 border border-[#E8D9C5] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Inventory History Logs */
        <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
          <div className="px-5 py-3.5 border-b border-[#E8D9C5] flex items-center justify-between text-xs">
            <span className="font-medium text-[#30251F]">
              Persistent Stock Movement Ledger ({logsTotal} entries)
            </span>
            <span className="text-[#30251F]/55">
              Captures manual adjustments, checkouts, and restocks
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">SKU / Product</th>
                  <th className="py-2.5 px-4 font-medium text-right">Prev</th>
                  <th className="py-2.5 px-4 font-medium text-right">New</th>
                  <th className="py-2.5 px-4 font-medium text-right">Delta</th>
                  <th className="py-2.5 px-4 font-medium">Reason</th>
                  <th className="py-2.5 px-4 font-medium">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D9C5]/60">
                {logsLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#30251F]/55">
                      Loading stock history...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#30251F]/55">
                      No stock movement logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#30251F]/65 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-mono text-[#30251F]">{log.sku}</span>
                        <span className="text-[#30251F]/65 ml-2">
                          {log.productName}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {log.previousStock}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {log.newStock}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${
                          log.delta > 0
                            ? 'text-[#16A34A]'
                            : log.delta < 0
                              ? 'text-[#DC2626]'
                              : 'text-[#30251F]/55'
                        }`}
                      >
                        {log.delta > 0 ? `+${log.delta}` : log.delta}
                      </td>
                      <td className="py-2.5 px-4 text-[#30251F]/80">{log.reason}</td>
                      <td className="py-2.5 px-4 text-[#30251F]/65">
                        {log.adminName} ({log.adminEmail})
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 bg-[#241A14]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdjustStock}
            className="w-full max-w-md bg-[#FFFCF8] border border-[#E8D9C5] p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Adjust Stock Quantity
                </p>
                <h3 className="font-serif text-xl text-[#30251F]">
                  {stockModalProduct.name}
                </h3>
                <p className="text-xs font-mono text-[#30251F]/60">
                  SKU: {stockModalProduct.sku} · Current: {stockModalProduct.stockCount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="p-1 text-[#30251F]/50 hover:text-[#30251F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30251F] mb-1">
                New Available Quantity
              </label>
              <input
                type="number"
                min={0}
                required
                value={stockNewQty}
                onChange={(e) => setStockNewQty(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E8D9C5] bg-[#FAF7F2] focus:outline-none focus:border-[#B69A68]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#30251F] mb-1">
                Adjustment Reason (Recorded in Stock Audit Log)
              </label>
              <input
                type="text"
                required
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                placeholder="e.g. Jaipur artisan shipment received"
                className="w-full px-3 py-2 text-xs border border-[#E8D9C5] bg-[#FAF7F2] focus:outline-none focus:border-[#B69A68]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="px-4 py-2 text-xs border border-[#E8D9C5] text-[#30251F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={stockSaving}
                className="px-4 py-2 text-xs bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-50"
              >
                {stockSaving ? 'Saving...' : 'Update Stock'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-[#241A14]/65 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-3xl bg-[#FFFCF8] border border-[#E8D9C5] my-6 max-h-[90vh] flex flex-col shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Catalog &amp; Inventory Studio
                </p>
                <h3 className="font-serif text-2xl text-[#30251F]">
                  {form.id ? `Edit ${form.name}` : 'Create New Product'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 text-[#30251F]/60 hover:text-[#30251F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium mb-1">Product Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Subtitle *</label>
                  <input
                    required
                    value={form.subtitle}
                    onChange={(e) =>
                      setForm({ ...form, subtitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Barcode (EAN / UPC)
                  </label>
                  <input
                    value={form.barcode}
                    onChange={(e) =>
                      setForm({ ...form, barcode: e.target.value })
                    }
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Description *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium mb-1">
                    Set Category *
                  </label>
                  <select
                    value={form.setCategorySlug}
                    onChange={(e) =>
                      setForm({ ...form, setCategorySlug: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  >
                    {SET_CATEGORY_OPTIONS.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Occasion *</label>
                  <select
                    value={form.occasion}
                    onChange={(e) =>
                      setForm({ ...form, occasion: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  >
                    {OCCASION_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Badge</label>
                  <input
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    placeholder="New Arrival / Bestseller / Atelier Edit"
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              {/* Multi-Collection Checkboxes */}
              <div>
                <label className="block font-medium mb-1.5">Collections</label>
                <div className="flex flex-wrap gap-3">
                  {COLLECTION_OPTIONS.map((col) => {
                    const checked = form.collectionSlugs.includes(col.slug);
                    return (
                      <label
                        key={col.slug}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? Array.from(
                                  new Set([...form.collectionSlugs, col.slug]),
                                )
                              : form.collectionSlugs.filter(
                                  (s) => s !== col.slug,
                                );
                            setForm({
                              ...form,
                              collectionSlugs:
                                next.length > 0 ? next : [col.slug],
                              collectionSlug: next[0] || col.slug,
                            });
                          }}
                        />
                        <span>{col.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Pricing & Inventory */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block font-medium mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.priceInr}
                    onChange={(e) =>
                      setForm({ ...form, priceInr: e.target.value })
                    }
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Compare-At MRP (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.originalPriceInr}
                    onChange={(e) =>
                      setForm({ ...form, originalPriceInr: e.target.value })
                    }
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Stock Qty *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.stockCount}
                    onChange={(e) =>
                      setForm({ ...form, stockCount: e.target.value })
                    }
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Low-Stock Alert Threshold
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      setForm({ ...form, lowStockThreshold: e.target.value })
                    }
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              {/* Media Upload */}
              <div className="p-4 border border-[#E8D9C5] bg-[#FAF7F2] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-[#30251F]">
                    Product Photography (JPG, PNG, WebP up to 8 MB)
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#30251F] text-[#FFFCF8] cursor-pointer text-[11px] uppercase tracking-[0.1em]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload Images'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files, !form.imageUrl)}
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] text-[#30251F]/65 mb-1">
                    Primary Image URL *
                  </label>
                  <input
                    required
                    value={form.imageUrl}
                    onChange={(e) =>
                      setForm({ ...form, imageUrl: e.target.value })
                    }
                    placeholder="/uploads/... or /src/assets/images/..."
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FFFCF8]"
                  />
                </div>

                {form.galleryUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {form.galleryUrls.map((url) => (
                      <div
                        key={url}
                        className="relative w-16 h-20 border border-[#E8D9C5] bg-[#FFFCF8] overflow-hidden group"
                      >
                        <img
                          src={url}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              galleryUrls: prev.galleryUrls.filter(
                                (u) => u !== url,
                              ),
                            }))
                          }
                          className="absolute top-0.5 right-0.5 bg-[#30251F]/80 text-white p-0.5 opacity-0 group-hover:opacity-100"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Variants, Color & Craftsmanship */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium mb-1">
                    Apparel Sizes (comma-separated)
                  </label>
                  <input
                    value={form.sizesText}
                    onChange={(e) =>
                      setForm({ ...form, sizesText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Bangle Sizes (optional)
                  </label>
                  <input
                    value={form.bangleSizesText}
                    onChange={(e) =>
                      setForm({ ...form, bangleSizesText: e.target.value })
                    }
                    placeholder="2.4, 2.6, 2.8"
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block font-medium mb-1">Color Name</label>
                    <input
                      required
                      value={form.colorName}
                      onChange={(e) =>
                        setForm({ ...form, colorName: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                    />
                  </div>
                  <input
                    type="color"
                    aria-label="Color swatch"
                    value={form.colorHex}
                    onChange={(e) =>
                      setForm({ ...form, colorHex: e.target.value })
                    }
                    className="w-10 h-9 border border-[#E8D9C5] bg-[#FAF7F2] cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium mb-1">Fabric *</label>
                  <input
                    required
                    value={form.fabric}
                    onChange={(e) => setForm({ ...form, fabric: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Craftsmanship *
                  </label>
                  <input
                    required
                    value={form.craftsmanship}
                    onChange={(e) =>
                      setForm({ ...form, craftsmanship: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Care Instructions *
                  </label>
                  <input
                    required
                    value={form.careInstructions}
                    onChange={(e) =>
                      setForm({ ...form, careInstructions: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              {/* Merchandising Flags */}
              <div className="flex flex-wrap gap-4 pt-1">
                {[
                  { key: 'isPublished', label: 'Published on Storefront' },
                  { key: 'isFeatured', label: 'Featured' },
                  { key: 'isNewArrival', label: 'New Arrival' },
                  { key: 'isBestseller', label: 'Bestseller' },
                  { key: 'isKurtiBanglePair', label: 'Kurti + Bangles Edit' },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((form as any)[toggle.key])}
                      onChange={(e) =>
                        setForm({ ...form, [toggle.key]: e.target.checked })
                      }
                    />
                    <span>{toggle.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E8D9C5] flex items-center justify-end gap-3 bg-[#FAF7F2]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs border border-[#E8D9C5] bg-[#FFFCF8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.14em] disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : form.id
                    ? 'Save Changes'
                    : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
