import { useCallback, useEffect, useState } from 'react';
import { Save, Upload } from 'lucide-react';
import {
  fetchAdminCmsApi,
  updateAdminCmsApi,
  uploadAdminMediaFile,
} from '../../lib/adminApi';
import type { StorefrontCmsData } from '../../types/admin';
import { useStore } from '../../context/StoreContext';

export function AdminCmsTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const { refreshStorefrontConfig } = useStore();
  const [cms, setCms] = useState<StorefrontCmsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCmsApi();
      setCms(res.cms);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load CMS content.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUploadMedia = async (
    file: File | undefined,
    target: 'heroVideoUrl' | 'heroPosterUrl' | 'bannerImage',
  ) => {
    if (!file || !cms) return;
    setUploadingField(target);
    try {
      const res = await uploadAdminMediaFile(file, 'cms');
      if (target === 'bannerImage') {
        const nextBanners = [...(cms.homepageBanners || [])];
        if (nextBanners[0]) {
          nextBanners[0] = { ...nextBanners[0], imageUrl: res.url };
        }
        setCms({ ...cms, homepageBanners: nextBanners });
      } else {
        setCms({ ...cms, [target]: res.url });
      }
      onNotify(`Uploaded ${res.filename}. Click Save CMS Changes to publish.`);
    } catch (err: any) {
      onNotify(err?.message || 'Upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cms) return;
    setSaving(true);
    try {
      const { cms: updated } = await updateAdminCmsApi(cms);
      setCms(updated);
      await refreshStorefrontConfig();
      onNotify('Live storefront CMS updated and published.');
    } catch (err: any) {
      onNotify(err?.message || 'Could not save CMS content.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !cms) {
    return (
      <div className="p-10 text-center text-xs text-[#30251F]/55">
        Loading storefront content editor...
      </div>
    );
  }

  const primaryBanner = cms.homepageBanners?.[0] || {
    id: 'banner-showroom',
    eyebrow: 'Immersive Virtual Boutique',
    title: 'Step Into Our World.',
    subtitle:
      'Explore every detail, every texture, every perfectly paired creation.',
    ctaLabel: 'EXPLORE SHOWROOM',
    ctaLink: '/showroom',
    imageUrl: '/src/assets/images/set_kurti_palazzo_1796393406617.jpg',
  };

  const updatePrimaryBanner = (
    patch: Partial<typeof primaryBanner>,
  ) => {
    const next = [...(cms.homepageBanners || [])];
    next[0] = { ...primaryBanner, ...patch };
    setCms({ ...cms, homepageBanners: next });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-xs">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
            Live Storefront CMS
          </p>
          <h2 className="font-serif text-xl text-[#30251F]">
            Hero, Announcement Bar, Editorial Banner &amp; Footer
          </h2>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.14em] disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Publishing...' : 'Publish Live Changes'}</span>
        </button>
      </div>

      {/* Announcement Bar */}
      <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4">
        <h3 className="font-serif text-lg text-[#30251F] border-b border-[#E8D9C5] pb-2">
          Top Announcement Bar
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label className="block font-medium mb-1">Announcement Copy</label>
            <input
              value={cms.announcementText}
              onChange={(e) =>
                setCms({ ...cms, announcementText: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Link Label</label>
            <input
              value={cms.announcementLinkText}
              onChange={(e) =>
                setCms({ ...cms, announcementLinkText: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Link Destination</label>
            <input
              value={cms.announcementLinkUrl}
              onChange={(e) =>
                setCms({ ...cms, announcementLinkUrl: e.target.value })
              }
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
        </div>
      </section>

      {/* Homepage Hero */}
      <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4">
        <h3 className="font-serif text-lg text-[#30251F] border-b border-[#E8D9C5] pb-2">
          Homepage Hero Section
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium mb-1">Eyebrow Label</label>
            <input
              value={cms.heroEyebrow}
              onChange={(e) => setCms({ ...cms, heroEyebrow: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Headline Line 1</label>
            <input
              value={cms.heroHeadingLine1}
              onChange={(e) =>
                setCms({ ...cms, heroHeadingLine1: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">
              Headline Line 2 (Italic)
            </label>
            <input
              value={cms.heroHeadingLine2}
              onChange={(e) =>
                setCms({ ...cms, heroHeadingLine2: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium mb-1">Supporting Tagline</label>
          <textarea
            rows={2}
            value={cms.heroSupportingTagline}
            onChange={(e) =>
              setCms({ ...cms, heroSupportingTagline: e.target.value })
            }
            className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-medium">Hero Background Video (MP4)</label>
              <label className="inline-flex items-center gap-1 text-[11px] text-[#8C6D3B] cursor-pointer underline">
                <Upload className="w-3 h-3" />
                <span>
                  {uploadingField === 'heroVideoUrl'
                    ? 'Uploading...'
                    : 'Upload MP4'}
                </span>
                <input
                  type="file"
                  accept="video/mp4"
                  className="hidden"
                  onChange={(e) =>
                    handleUploadMedia(e.target.files?.[0], 'heroVideoUrl')
                  }
                />
              </label>
            </div>
            <input
              value={cms.heroVideoUrl}
              onChange={(e) => setCms({ ...cms, heroVideoUrl: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-medium">Hero Poster Image</label>
              <label className="inline-flex items-center gap-1 text-[11px] text-[#8C6D3B] cursor-pointer underline">
                <Upload className="w-3 h-3" />
                <span>
                  {uploadingField === 'heroPosterUrl'
                    ? 'Uploading...'
                    : 'Upload Image'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleUploadMedia(e.target.files?.[0], 'heroPosterUrl')
                  }
                />
              </label>
            </div>
            <input
              value={cms.heroPosterUrl}
              onChange={(e) =>
                setCms({ ...cms, heroPosterUrl: e.target.value })
              }
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
        </div>
      </section>

      {/* Showroom / Promotional Feature Banner */}
      <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4">
        <h3 className="font-serif text-lg text-[#30251F] border-b border-[#E8D9C5] pb-2">
          Homepage Feature Banner
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Eyebrow</label>
            <input
              value={primaryBanner.eyebrow}
              onChange={(e) =>
                updatePrimaryBanner({ eyebrow: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Banner Title</label>
            <input
              value={primaryBanner.title}
              onChange={(e) => updatePrimaryBanner({ title: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Banner Subtitle</label>
            <input
              value={primaryBanner.subtitle}
              onChange={(e) =>
                updatePrimaryBanner({ subtitle: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">CTA Button Label</label>
            <input
              value={primaryBanner.ctaLabel}
              onChange={(e) =>
                updatePrimaryBanner({ ctaLabel: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">CTA Link</label>
            <input
              value={primaryBanner.ctaLink}
              onChange={(e) =>
                updatePrimaryBanner({ ctaLink: e.target.value })
              }
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div className="md:col-span-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-medium">Banner Background Image</label>
              <label className="inline-flex items-center gap-1 text-[11px] text-[#8C6D3B] cursor-pointer underline">
                <Upload className="w-3 h-3" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleUploadMedia(e.target.files?.[0], 'bannerImage')
                  }
                />
              </label>
            </div>
            <input
              value={primaryBanner.imageUrl}
              onChange={(e) =>
                updatePrimaryBanner({ imageUrl: e.target.value })
              }
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
        </div>
      </section>

      {/* Footer & Social Links */}
      <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4">
        <h3 className="font-serif text-lg text-[#30251F] border-b border-[#E8D9C5] pb-2">
          Footer Details &amp; Social Presence
        </h3>
        <div>
          <label className="block font-medium mb-1">Footer Brand Story</label>
          <textarea
            rows={2}
            value={cms.footerDescription}
            onChange={(e) =>
              setCms({ ...cms, footerDescription: e.target.value })
            }
            className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium mb-1">Concierge Phone</label>
            <input
              value={cms.footerPhone}
              onChange={(e) => setCms({ ...cms, footerPhone: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Concierge Email</label>
            <input
              type="email"
              value={cms.footerEmail}
              onChange={(e) => setCms({ ...cms, footerEmail: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Atelier Locations</label>
            <input
              value={cms.footerLocations}
              onChange={(e) =>
                setCms({ ...cms, footerLocations: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Instagram Handle</label>
            <input
              value={cms.socialInstagramHandle}
              onChange={(e) =>
                setCms({ ...cms, socialInstagramHandle: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Instagram URL</label>
            <input
              value={cms.socialInstagramUrl}
              onChange={(e) =>
                setCms({ ...cms, socialInstagramUrl: e.target.value })
              }
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">WhatsApp / Contact URL</label>
            <input
              value={cms.socialWhatsappUrl}
              onChange={(e) =>
                setCms({ ...cms, socialWhatsappUrl: e.target.value })
              }
              className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
        </div>
      </section>
    </form>
  );
}
