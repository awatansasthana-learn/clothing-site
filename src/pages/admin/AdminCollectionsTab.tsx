import { useCallback, useEffect, useState } from 'react';
import { Edit3, Layers, Plus, Save, Sparkles, Trash2, Upload, X } from 'lucide-react';
import {
  createAdminCollectionApi,
  fetchAdminCollectionsApi,
  updateAdminCollectionApi,
  updateMatchingSetApi,
  uploadAdminMediaFile,
} from '../../lib/adminApi';
import type {
  AdminCategoryRow,
  AdminProductRow,
  ProductComponentItem,
} from '../../types/admin';
import { formatPaiseAsInr } from '../../utils/commerce';
import { useStore } from '../../context/StoreContext';

export function AdminCollectionsTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const { reloadCatalog } = useStore();
  const [subTab, setSubTab] = useState<'collections' | 'sets'>('collections');
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Collection modal state
  const [editingCat, setEditingCat] = useState<{
    id?: number;
    name: string;
    slug: string;
    kind: 'set' | 'collection';
    shortDescription: string;
    imageUrl: string;
    bannerUrl: string;
    displayOrder: number;
    productIds: number[];
  } | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  // Matching Sets Builder state
  const [selectedSetId, setSelectedSetId] = useState<number | null>(null);
  const [setComponents, setSetComponents] = useState<ProductComponentItem[]>([]);
  const [setPriceInr, setSetPriceInr] = useState('0');
  const [setOrigInr, setSetOrigInr] = useState('');
  const [savingSet, setSavingSet] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminCollectionsApi();
      setCategories(data.categories);
      setProducts(data.products);
      if (data.products.length > 0 && selectedSetId === null) {
        const first = data.products[0];
        setSelectedSetId(first.id);
        setSetComponents(first.components || []);
        setSetPriceInr(String(Math.round(first.pricePaise / 100)));
        setSetOrigInr(
          first.originalPricePaise
            ? String(Math.round(first.originalPricePaise / 100))
            : '',
        );
      }
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load collections.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, selectedSetId]);

  useEffect(() => {
    load();
  }, [load]);

  const selectMatchingSet = (p: AdminProductRow) => {
    setSelectedSetId(p.id);
    setSetComponents(p.components ? [...p.components] : []);
    setSetPriceInr(String(Math.round(p.pricePaise / 100)));
    setSetOrigInr(
      p.originalPricePaise ? String(Math.round(p.originalPricePaise / 100)) : '',
    );
  };

  const handleUploadCategoryImage = async (
    file: File | undefined,
    field: 'imageUrl' | 'bannerUrl',
  ) => {
    if (!file || !editingCat) return;
    try {
      const res = await uploadAdminMediaFile(file, 'collection');
      setEditingCat({ ...editingCat, [field]: res.url });
      onNotify('Uploaded collection imagery.');
    } catch (err: any) {
      onNotify(err?.message || 'Upload failed.');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    setSavingCat(true);
    try {
      if (editingCat.id) {
        await updateAdminCollectionApi(editingCat.id, {
          name: editingCat.name,
          shortDescription: editingCat.shortDescription,
          imageUrl: editingCat.imageUrl,
          bannerUrl: editingCat.bannerUrl,
          displayOrder: editingCat.displayOrder,
          productIds:
            editingCat.kind === 'collection' ? editingCat.productIds : undefined,
        });
        onNotify(`Updated "${editingCat.name}".`);
      } else {
        await createAdminCollectionApi({
          name: editingCat.name,
          slug: editingCat.slug || undefined,
          kind: editingCat.kind,
          shortDescription: editingCat.shortDescription,
          imageUrl: editingCat.imageUrl,
          bannerUrl: editingCat.bannerUrl,
          displayOrder: editingCat.displayOrder,
        });
        onNotify(`Created "${editingCat.name}".`);
      }
      setEditingCat(null);
      await load();
      reloadCatalog().catch(() => undefined);
    } catch (err: any) {
      onNotify(err?.message || 'Could not save collection.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleSaveMatchingSet = async () => {
    if (!selectedSetId) return;
    setSavingSet(true);
    try {
      const pricePaise = Math.max(100, Math.round(Number(setPriceInr) * 100));
      const origNum = Number(setOrigInr);
      const originalPricePaise =
        origNum > 0 && origNum * 100 > pricePaise
          ? Math.round(origNum * 100)
          : null;

      await updateMatchingSetApi(selectedSetId, {
        components: setComponents,
        pricePaise,
        originalPricePaise,
      });
      onNotify('Saved matching set pairing & bundle pricing.');
      await load();
      reloadCatalog().catch(() => undefined);
    } catch (err: any) {
      onNotify(err?.message || 'Could not save matching set.');
    } finally {
      setSavingSet(false);
    }
  };

  const individualSumPaise = setComponents.reduce(
    (sum, c) => sum + (c.individualPricePaise || 0),
    0,
  );
  const currentSetPricePaise = Math.round(Number(setPriceInr || 0) * 100);
  const bundleSavingsPaise = Math.max(0, individualSumPaise - currentSetPricePaise);

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('collections')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border ${
              subTab === 'collections'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Collections &amp; Categories ({categories.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sets')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border ${
              subTab === 'sets'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Matching Sets Builder</span>
          </button>
        </div>

        {subTab === 'collections' && (
          <button
            type="button"
            onClick={() =>
              setEditingCat({
                name: '',
                slug: '',
                kind: 'collection',
                shortDescription: '',
                imageUrl: '/src/assets/images/cat_festive_wear_1796393409826.jpg',
                bannerUrl: '',
                displayOrder: categories.length + 1,
                productIds: [],
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.12em]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Collection</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-10 text-center text-xs text-[#30251F]/55">
          Loading collections &amp; paired sets...
        </div>
      ) : subTab === 'collections' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="bg-[#FFFCF8] border border-[#E8D9C5] overflow-hidden flex flex-col"
            >
              <div className="h-40 bg-[#FAF7F2] relative overflow-hidden border-b border-[#E8D9C5]">
                <img
                  src={cat.bannerUrl || cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] bg-[#30251F]/90 text-[#FFFCF8]">
                  {cat.kind === 'set' ? 'Set Category' : 'Collection'}
                </span>
                <span className="absolute top-2.5 right-2.5 px-2 py-0.5 text-[10px] font-mono bg-[#FFFCF8]/95 text-[#30251F] border border-[#E8D9C5]">
                  #{cat.displayOrder}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg text-[#30251F]">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[#30251F]/50">
                    /{cat.slug} · {cat.productCount} products
                  </p>
                  <p className="mt-1.5 text-xs text-[#30251F]/75 line-clamp-2">
                    {cat.shortDescription}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingCat({
                      id: cat.id,
                      name: cat.name,
                      slug: cat.slug,
                      kind: cat.kind,
                      shortDescription: cat.shortDescription,
                      imageUrl: cat.imageUrl,
                      bannerUrl: cat.bannerUrl || '',
                      displayOrder: cat.displayOrder,
                      productIds: cat.productIds,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2 border border-[#E8D9C5] bg-[#FAF7F2] text-xs font-medium hover:border-[#B69A68]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Details &amp; Products</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Matching Sets Builder */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 bg-[#FFFCF8] border border-[#E8D9C5] max-h-[640px] overflow-y-auto divide-y divide-[#E8D9C5]/60">
            <div className="p-3.5 bg-[#FAF7F2] border-b border-[#E8D9C5]">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#B69A68] font-medium">
                Select Matching Set
              </p>
            </div>
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectMatchingSet(p)}
                className={`w-full text-left p-3 flex items-center gap-3 transition-colors ${
                  selectedSetId === p.id
                    ? 'bg-[#F3E5DF]/70'
                    : 'hover:bg-[#FAF7F2]'
                }`}
              >
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="w-10 h-12 object-cover border border-[#E8D9C5]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#30251F] truncate">
                    {p.name}
                  </p>
                  <p className="text-[11px] text-[#30251F]/60 font-mono">
                    {formatPaiseAsInr(p.pricePaise)} · {(p.components || []).length} pieces
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="xl:col-span-8 bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-5">
            {selectedSetId ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8D9C5] pb-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                      Paired Components &amp; Bundle Pricing
                    </p>
                    <h3 className="font-serif text-2xl text-[#30251F]">
                      {products.find((p) => p.id === selectedSetId)?.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveMatchingSet}
                    disabled={savingSet}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#30251F] text-[#FFFCF8] text-xs uppercase tracking-[0.12em] disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingSet ? 'Saving...' : 'Save Matching Set'}</span>
                  </button>
                </div>

                {/* Bundle Pricing Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#FAF7F2] border border-[#E8D9C5] text-xs">
                  <div>
                    <label className="block font-medium mb-1">
                      Complete Set Bundle Price (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={setPriceInr}
                      onChange={(e) => setSetPriceInr(e.target.value)}
                      className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FFFCF8]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">
                      Compare-At MRP (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={setOrigInr}
                      onChange={(e) => setSetOrigInr(e.target.value)}
                      className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FFFCF8]"
                    />
                  </div>
                  <div className="flex flex-col justify-center">
                    <p className="text-[#30251F]/60">Individual Pieces Sum</p>
                    <p className="font-mono font-semibold text-sm text-[#30251F]">
                      {formatPaiseAsInr(individualSumPaise)}
                    </p>
                    {bundleSavingsPaise > 0 && (
                      <p className="text-[11px] text-[#16A34A] font-medium">
                        Bundle saves customer {formatPaiseAsInr(bundleSavingsPaise)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Paired Components List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#30251F]">
                      Paired Pieces ({setComponents.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setSetComponents((prev) => [
                          ...prev,
                          {
                            name: 'Handcrafted Jhumka Earrings',
                            type: 'earrings',
                            material: '22k Gold-Plated Brass & Pearl',
                            individualPricePaise: 69900,
                            detail: 'Color-matched to the primary garment embroidery',
                            imageUrl:
                              products.find((p) => p.id === selectedSetId)
                                ?.imageUrl || '',
                            canBuyIndividually: true,
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] text-xs hover:border-[#B69A68]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Paired Piece</span>
                    </button>
                  </div>

                  {setComponents.map((comp, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 border border-[#E8D9C5] bg-[#FAF7F2] grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end"
                    >
                      <div className="md:col-span-4">
                        <label className="block text-[11px] text-[#30251F]/65 mb-1">
                          Piece Name
                        </label>
                        <input
                          value={comp.name}
                          onChange={(e) => {
                            const copy = [...setComponents];
                            copy[idx] = { ...copy[idx], name: e.target.value };
                            setSetComponents(copy);
                          }}
                          className="w-full px-2.5 py-1.5 border border-[#E8D9C5] bg-[#FFFCF8]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-[#30251F]/65 mb-1">
                          Type
                        </label>
                        <select
                          value={comp.type}
                          onChange={(e) => {
                            const copy = [...setComponents];
                            copy[idx] = {
                              ...copy[idx],
                              type: e.target.value as ProductComponentItem['type'],
                            };
                            setSetComponents(copy);
                          }}
                          className="w-full px-2 py-1.5 border border-[#E8D9C5] bg-[#FFFCF8]"
                        >
                          <option value="kurti">Kurti</option>
                          <option value="palazzo">Palazzo</option>
                          <option value="dupatta">Dupatta</option>
                          <option value="top">Top</option>
                          <option value="earrings">Earrings</option>
                          <option value="bangles">Bangles</option>
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-[#30251F]/65 mb-1">
                          Individual ₹
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={Math.round((comp.individualPricePaise || 0) / 100)}
                          onChange={(e) => {
                            const copy = [...setComponents];
                            copy[idx] = {
                              ...copy[idx],
                              individualPricePaise: Math.max(
                                0,
                                Math.round(Number(e.target.value) * 100),
                              ),
                            };
                            setSetComponents(copy);
                          }}
                          className="w-full px-2.5 py-1.5 font-mono border border-[#E8D9C5] bg-[#FFFCF8]"
                        />
                      </div>
                      <div className="md:col-span-3">
                        <label className="block text-[11px] text-[#30251F]/65 mb-1">
                          Material / Detail
                        </label>
                        <input
                          value={comp.material}
                          onChange={(e) => {
                            const copy = [...setComponents];
                            copy[idx] = {
                              ...copy[idx],
                              material: e.target.value,
                            };
                            setSetComponents(copy);
                          }}
                          className="w-full px-2.5 py-1.5 border border-[#E8D9C5] bg-[#FFFCF8]"
                        />
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setSetComponents((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="p-2 border border-[#E8D9C5] bg-[#FFFCF8] text-[#DC2626] hover:border-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Create / Edit Collection Modal */}
      {editingCat && (
        <div className="fixed inset-0 z-50 bg-[#241A14]/65 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveCategory}
            className="w-full max-w-2xl bg-[#FFFCF8] border border-[#E8D9C5] max-h-[90vh] flex flex-col shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
              <h3 className="font-serif text-2xl text-[#30251F]">
                {editingCat.id ? `Edit ${editingCat.name}` : 'Create Collection'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="p-1 text-[#30251F]/55 hover:text-[#30251F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium mb-1">Name *</label>
                  <input
                    required
                    value={editingCat.name}
                    onChange={(e) =>
                      setEditingCat({ ...editingCat, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Display Order</label>
                  <input
                    type="number"
                    min={0}
                    value={editingCat.displayOrder}
                    onChange={(e) =>
                      setEditingCat({
                        ...editingCat,
                        displayOrder: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">
                  Short Description *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingCat.shortDescription}
                  onChange={(e) =>
                    setEditingCat({
                      ...editingCat,
                      shortDescription: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-medium">Card Image URL *</label>
                    <label className="inline-flex items-center gap-1 text-[11px] text-[#8C6D3B] cursor-pointer underline">
                      <Upload className="w-3 h-3" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadCategoryImage(e.target.files?.[0], 'imageUrl')
                        }
                      />
                    </label>
                  </div>
                  <input
                    required
                    value={editingCat.imageUrl}
                    onChange={(e) =>
                      setEditingCat({ ...editingCat, imageUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-medium">Banner Image URL</label>
                    <label className="inline-flex items-center gap-1 text-[11px] text-[#8C6D3B] cursor-pointer underline">
                      <Upload className="w-3 h-3" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadCategoryImage(e.target.files?.[0], 'bannerUrl')
                        }
                      />
                    </label>
                  </div>
                  <input
                    value={editingCat.bannerUrl}
                    onChange={(e) =>
                      setEditingCat({ ...editingCat, bannerUrl: e.target.value })
                    }
                    placeholder="Optional wide banner image"
                    className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                </div>
              </div>

              {editingCat.id && editingCat.kind === 'collection' && (
                <div>
                  <label className="block font-medium mb-2">
                    Products in this Collection ({editingCat.productIds.length}{' '}
                    selected)
                  </label>
                  <div className="max-h-48 overflow-y-auto border border-[#E8D9C5] bg-[#FAF7F2] p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {products
                      .filter((p) => !p.isArchived)
                      .map((p) => {
                        const checked = editingCat.productIds.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className="flex items-center gap-2 p-1.5 bg-[#FFFCF8] border border-[#E8D9C5]/60 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...editingCat.productIds, p.id]
                                  : editingCat.productIds.filter(
                                      (id) => id !== p.id,
                                    );
                                setEditingCat({
                                  ...editingCat,
                                  productIds: next,
                                });
                              }}
                            />
                            <span className="truncate">{p.name}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#E8D9C5] flex justify-end gap-2 bg-[#FAF7F2]">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="px-4 py-2 text-xs border border-[#E8D9C5] bg-[#FFFCF8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCat}
                className="px-5 py-2 text-xs bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-50"
              >
                {savingCat ? 'Saving...' : 'Save Collection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
