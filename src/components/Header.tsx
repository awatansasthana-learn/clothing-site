import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LuxuryImage } from './LuxuryImage';

const SET_NAV_LINKS = [
  { label: 'Kurti + Earrings', to: '/collections/kurti-earrings', slug: 'kurti-earrings' },
  { label: 'Kurti + Palazzo', to: '/collections/kurti-palazzo', slug: 'kurti-palazzo' },
  {
    label: 'Kurti + Palazzo + Dupatta',
    to: '/collections/kurti-palazzo-dupatta',
    slug: 'kurti-palazzo-dupatta',
  },
  {
    label: 'Top + Official Earrings',
    to: '/collections/top-official-earrings',
    slug: 'top-official-earrings',
  },
  { label: 'Earrings + Bangles', to: '/collections/earrings-bangles', slug: 'earrings-bangles' },
  { label: 'Kurti + Bangles', to: '/collections/kurti-bangles', slug: 'kurti-bangles' },
];

export function Header() {
  const location = useLocation();
  const {
    cart,
    setCartOpen,
    wishlist,
    setWishlistOpen,
    setSearchOpen,
    customer,
    setCategories,
    collectionCategories,
    cms,
    storeSettings,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMegaMenuOpen(false);
  }, [location.pathname, location.search]);

  return (
    <div className="sticky top-0 z-40">
      {/* Slim Promotional Announcement Bar */}
      {announcementVisible && (
        <div className="bg-[#30251F] text-[#FAF7F2] text-xs tracking-wide px-4 py-2 relative">
          <div className="max-w-[1440px] mx-auto flex items-center justify-center gap-3 text-center pr-6">
            <span className="truncate">
              {cms.announcementText}{' '}
              <span aria-hidden="true" className="mx-1.5 text-[#B69A68]">
                |
              </span>{' '}
              <Link
                to={cms.announcementLinkUrl || '/collections'}
                className="underline decoration-[#B69A68]/70 underline-offset-4 hover:text-[#E8D9C5] transition-colors"
              >
                {cms.announcementLinkText || 'Discover the new collection'}
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setAnnouncementVisible(false)}
              aria-label="Dismiss announcement"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#E8D9C5]/80 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Primary Boutique Header */}
      <header
        className="bg-[#FFFCF8]/95 backdrop-blur-md border-b border-[#E8D9C5]"
        onMouseLeave={() => setMegaMenuOpen(false)}
      >
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile Menu Toggle + Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="xl:hidden p-1.5 -ml-1 text-[#30251F] hover:text-[#B69A68] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-serif text-[21px] sm:text-2xl lg:text-[26px] font-semibold tracking-[0.05em] text-[#30251F] whitespace-nowrap shrink-0"
            >
              {storeSettings.storeLogoUrl && (
                <img
                  src={storeSettings.storeLogoUrl}
                  alt={storeSettings.storeName}
                  className="h-7 w-auto object-contain"
                />
              )}
              <span>{storeSettings.storeName || 'Zari & Loom'}</span>
            </Link>
          </div>

          {/* Center: Single-line Desktop Navigation with Mega-Menu Trigger */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-5 text-[12.5px] font-medium tracking-[0.02em] text-[#30251F]/85"
          >
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                location.pathname === '/'
                  ? 'border-[#B69A68] text-[#30251F]'
                  : 'border-transparent hover:border-[#B69A68]/60 hover:text-[#30251F]'
              }`}
            >
              Home
            </Link>
            <button
              type="button"
              onMouseEnter={() => setMegaMenuOpen(true)}
              onClick={() => setMegaMenuOpen((prev) => !prev)}
              aria-expanded={megaMenuOpen}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#B69A68]/60 hover:text-[#30251F] transition-colors"
            >
              <span>Shop All</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#B69A68] transition-transform duration-200 ${
                  megaMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {SET_NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.slug}
                  to={item.to}
                  onMouseEnter={() => setMegaMenuOpen(true)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                    active
                      ? 'border-[#B69A68] text-[#30251F]'
                      : 'border-transparent hover:border-[#B69A68]/60 hover:text-[#30251F]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Utility Affordances (Search, Wishlist, Optional Account, Live Bag) */}
          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search matching sets"
              className="p-2 text-[#30251F] hover:text-[#B69A68] transition-colors rounded-md"
            >
              <Search className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" strokeWidth={1.65} />
            </button>

            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              aria-label={`Open wishlist (${wishlist.length} saved)`}
              className="relative p-2 text-[#30251F] hover:text-[#B77C83] transition-colors rounded-md"
            >
              <Heart className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" strokeWidth={1.65} />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B77C83] text-[#FFFCF8] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </button>

            <Link
              to="/account"
              aria-label={
                customer
                  ? `Customer account (${customer.displayName || customer.email})`
                  : 'Account & order history'
              }
              className="p-2 text-[#30251F] hover:text-[#B69A68] transition-colors rounded-md"
            >
              <User className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" strokeWidth={1.65} />
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${cart.totals.itemCount} items)`}
              className="relative inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-md bg-[#30251F] text-[#FFFCF8] hover:bg-[#46362E] transition-colors text-xs font-medium whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-[#E8D9C5]" strokeWidth={1.7} />
              <span className="hidden sm:inline">Bag</span>
              <span
                data-testid="header-cart-count"
                className="tabular-nums font-semibold text-[#E8D9C5]"
              >
                ({cart.totals.itemCount})
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Editorial Mega-Menu */}
        {megaMenuOpen && (
          <div className="hidden xl:block border-t border-[#E8D9C5] bg-[#FFFCF8] shadow-[0_18px_40px_rgba(48,37,31,0.08)]">
            <div className="max-w-[1440px] mx-auto px-8 py-8 grid grid-cols-12 gap-8">
              <div className="col-span-4 border-r border-[#E8D9C5]/70 pr-8">
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] font-medium mb-4">
                  Shop by Set
                </p>
                <ul className="space-y-2.5">
                  <li>
                    <Link
                      to="/collections"
                      className="text-sm font-semibold text-[#30251F] hover:text-[#B69A68] transition-colors"
                    >
                      View All Matching Sets
                    </Link>
                  </li>
                  {setCategories.map((cat) => (
                    <li key={cat.slug}>
                      <Link
                        to={`/collections/${cat.slug}`}
                        className="group flex flex-col py-0.5"
                      >
                        <span className="text-sm text-[#30251F] group-hover:text-[#B69A68] transition-colors">
                          {cat.name}
                        </span>
                        <span className="text-xs text-[#30251F]/60 line-clamp-1">
                          {cat.shortDescription}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="col-span-3 border-r border-[#E8D9C5]/70 pr-8">
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] font-medium mb-4">
                  Curated Collections
                </p>
                <ul className="space-y-2.5 mb-6">
                  {collectionCategories.map((col) => (
                    <li key={col.slug}>
                      <Link
                        to={`/collections?collection=${col.slug}`}
                        className="text-sm text-[#30251F]/85 hover:text-[#B69A68] transition-colors"
                      >
                        {col.name}
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] font-medium mb-3">
                  By Price Range
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#30251F]/75">
                  <Link
                    to="/collections?priceRange=under-999"
                    className="hover:text-[#B69A68]"
                  >
                    Under ₹999
                  </Link>
                  <Link
                    to="/collections?priceRange=999-1999"
                    className="hover:text-[#B69A68]"
                  >
                    ₹999–₹1,999
                  </Link>
                  <Link
                    to="/collections?priceRange=1999-2999"
                    className="hover:text-[#B69A68]"
                  >
                    ₹1,999–₹2,999
                  </Link>
                  <Link
                    to="/collections?priceRange=above-2999"
                    className="hover:text-[#B69A68]"
                  >
                    Above ₹2,999
                  </Link>
                </div>
              </div>

              <div className="col-span-5 grid grid-cols-2 gap-5">
                <Link
                  to="/collections/kurti-bangles"
                  className="group block overflow-hidden border border-[#E8D9C5] bg-[#FAF7F2]"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <LuxuryImage
                      src="/src/assets/images/set_kurti_bangles_duo_1796393408561.jpg"
                      alt="Kurti and Bangles pairing"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] tracking-[0.14em] uppercase text-[#B77C83]">
                      Signature Pairing
                    </p>
                    <p className="font-serif text-lg text-[#30251F] mt-0.5">
                      Two Details. One Perfect Look.
                    </p>
                  </div>
                </Link>

                <Link
                  to="/showroom"
                  className="group block overflow-hidden border border-[#E8D9C5] bg-[#30251F] text-[#FAF7F2]"
                >
                  <div className="aspect-[4/3] overflow-hidden relative">
                    <LuxuryImage
                      src="/src/assets/images/hero_artisan_stitching_1796393414027.jpg"
                      alt="Interactive Luxury Showroom"
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#30251F]/80 via-transparent to-transparent" />
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] tracking-[0.14em] uppercase text-[#E8D9C5] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-[#B69A68]" />
                      Virtual Boutique
                    </p>
                    <p className="font-serif text-lg text-[#FFFCF8] mt-0.5">
                      Step Into Our Showroom
                    </p>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile & Tablet Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#30251F]/45 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-[86%] max-w-sm bg-[#FFFCF8] border-r border-[#E8D9C5] shadow-2xl flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#E8D9C5]">
              <Link
                to="/"
                className="font-serif text-2xl font-semibold tracking-[0.06em] text-[#30251F]"
              >
                Zari &amp; Loom
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-[#30251F] hover:text-[#B69A68]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-7 flex-1">
              <div className="space-y-3">
                <Link
                  to="/"
                  className="block font-serif text-xl text-[#30251F] hover:text-[#B69A68]"
                >
                  Home
                </Link>
                <Link
                  to="/collections"
                  className="block font-serif text-xl text-[#30251F] hover:text-[#B69A68]"
                >
                  Shop All Sets
                </Link>
                <Link
                  to="/showroom"
                  className="block font-serif text-xl text-[#B69A68] font-medium"
                >
                  Explore Showroom
                </Link>
              </div>

              <div className="border-t border-[#E8D9C5] pt-6">
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] mb-3.5">
                  Shop by Set
                </p>
                <ul className="space-y-3">
                  {SET_NAV_LINKS.map((item) => (
                    <li key={item.slug}>
                      <Link
                        to={item.to}
                        className="block text-sm text-[#30251F]/90 hover:text-[#B69A68]"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[#E8D9C5] pt-6">
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] mb-3.5">
                  Shop by Collection
                </p>
                <ul className="space-y-2.5 text-sm text-[#30251F]/80">
                  {collectionCategories.map((col) => (
                    <li key={col.slug}>
                      <Link
                        to={`/collections?collection=${col.slug}`}
                        className="block hover:text-[#B69A68]"
                      >
                        {col.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[#E8D9C5] pt-6 space-y-2.5 text-sm text-[#30251F]/75">
                <Link to="/track-order" className="block hover:text-[#30251F]">
                  Track Your Order
                </Link>
                <Link to="/about" className="block hover:text-[#30251F]">
                  Our Craft &amp; Story
                </Link>
                <Link to="/contact" className="block hover:text-[#30251F]">
                  Concierge &amp; Contact
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
