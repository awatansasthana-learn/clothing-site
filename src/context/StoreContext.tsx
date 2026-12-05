import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  addCartItemApi,
  applyCouponApi,
  claimOrderAccountApi,
  clearLocalGuestCart,
  fetchCart,
  fetchCategories,
  fetchCouponsApi,
  fetchProducts,
  fetchWishlist,
  loadLocalGuestCart,
  loadStoredCouponCode,
  loginEmailAccountApi,
  mergeGuestCartApi,
  registerAuthTokenProvider,
  registerEmailAccountApi,
  removeCartItemApi,
  saveLocalGuestCart,
  saveStoredCouponCode,
  setEmailAuthToken,
  syncGoogleAccountApi,
  toggleWishlistApi,
  updateCartItemApi,
} from '../lib/api';
import type {
  CartResponse,
  CategoryRecord,
  CouponRecord,
  CustomerUser,
  ProductRecord,
  WishlistItemRecord,
} from '../types/shop';
import {
  calculateCartTotalsPaise,
  type ShippingMethodKey,
} from '../utils/commerce';
import type { StorefrontCmsData, StoreSettingsData } from '../types/admin';
import { emitFirstPartyAnalyticsEvent } from '../components/AnalyticsTracker';

const FALLBACK_CMS: StorefrontCmsData = {
  heroEyebrow: 'THE ART OF PERFECT PAIRING',
  heroHeadingLine1: 'Matching Sets,',
  heroHeadingLine2: 'Made for Her.',
  heroSupportingTagline:
    'Thoughtfully paired ethnic essentials, crafted for every occasion. Every piece thoughtfully paired. Every look effortlessly complete.',
  heroVideoUrl: '/videos/atelier-stitching-hero.mp4',
  heroPosterUrl: '/src/assets/images/hero_artisan_stitching_1796393414027.jpg',
  announcementText: 'Complimentary shipping on orders above ₹2,999',
  announcementLinkText: 'Discover the new collection',
  announcementLinkUrl: '/collections',
  homepageBanners: [
    {
      id: 'banner-showroom',
      eyebrow: 'Immersive Virtual Boutique',
      title: 'Step Into Our World.',
      subtitle:
        'Explore every detail, every texture, every perfectly paired creation.',
      ctaLabel: 'EXPLORE SHOWROOM',
      ctaLink: '/showroom',
      imageUrl: '/src/assets/images/set_kurti_palazzo_1796393406617.jpg',
    },
  ],
  featuredProductIds: [],
  footerDescription:
    'Matching Sets, Made for Her. Every piece thoughtfully paired. Every look effortlessly complete — crafted with Jaipur and Banaras textile artisans.',
  footerPhone: '+91 80 4129 8840 (Mon–Sat, 10 AM – 7 PM IST)',
  footerEmail: 'care@zariandloom.in',
  footerLocations: 'Indiranagar Atelier, Bengaluru · Craft Studio, Jaipur',
  socialInstagramHandle: '@zariandloom',
  socialInstagramUrl: 'https://instagram.com',
  socialWhatsappUrl: '/contact',
  socialPinterestUrl: 'https://pinterest.com',
};

const FALLBACK_STORE_SETTINGS: StoreSettingsData = {
  storeName: 'Zari & Loom',
  storeLogoUrl: '',
  contactEmail: 'care@zariandloom.in',
  contactPhone: '+91 80 4129 8840',
  storeAddress: 'Indiranagar Atelier, 100 Feet Road, Bengaluru 560038, India',
  gstin: '29AABCM1234F1Z5',
  freeShippingThresholdPaise: 299900,
  standardShippingFeePaise: 14900,
  expressShippingFeePaise: 29900,
  taxRatePercent: 5,
  taxInclusive: true,
  analyticsEnabled: true,
  emailOrderNotifications: true,
  lowStockAlertEmail: 'inventory@zariandloom.in',
};

interface StoreContextValue {
  categories: CategoryRecord[];
  setCategories: CategoryRecord[];
  collectionCategories: CategoryRecord[];
  allProducts: ProductRecord[];
  availableCoupons: CouponRecord[];
  cms: StorefrontCmsData;
  storeSettings: StoreSettingsData;
  refreshStorefrontConfig: () => Promise<void>;
  reloadCatalog: () => Promise<void>;
  loadingCatalog: boolean;
  catalogError: string | null;
  cart: CartResponse;
  appliedCouponCode: string | null;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  cartBusy: boolean;
  addToCart: (params: {
    productId: number;
    purchaseMode?: 'set' | 'individual';
    componentName?: string;
    selectedSize: string;
    selectedBangleSize?: string;
    quantity?: number;
    openDrawer?: boolean;
  }) => Promise<void>;
  updateCartQty: (cartItemId: number, quantity: number) => Promise<void>;
  updateCartVariant: (
    cartItemId: number,
    updates: { selectedSize?: string; selectedBangleSize?: string },
  ) => Promise<void>;
  removeFromCart: (cartItemId: number) => Promise<void>;
  applyCoupon: (
    code: string,
    shippingMethod?: ShippingMethodKey,
  ) => Promise<{ ok: boolean; error?: string }>;
  removeCoupon: (shippingMethod?: ShippingMethodKey) => Promise<void>;
  refreshCart: (shippingMethod?: ShippingMethodKey) => Promise<void>;
  wishlist: WishlistItemRecord[];
  wishlistOpen: boolean;
  setWishlistOpen: (open: boolean) => void;
  isWishlisted: (productId: number) => boolean;
  toggleWishlist: (productId: number) => Promise<void>;
  quickViewProduct: ProductRecord | null;
  setQuickViewProduct: (product: ProductRecord | null) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  user: User | null;
  customer: CustomerUser | null;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (payload: {
    email: string;
    password: string;
  }) => Promise<CustomerUser>;
  registerWithEmail: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<CustomerUser>;
  claimPostOrderAccount: (
    orderNumber: string,
    password: string,
  ) => Promise<CustomerUser>;
  logout: () => Promise<void>;
  toast: string | null;
  showToast: (message: string) => void;
}

const EMPTY_CART: CartResponse = {
  items: [],
  totals: calculateCartTotalsPaise([]),
  appliedCoupon: null,
  inventoryIssues: [],
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [allProducts, setAllProducts] = useState<ProductRecord[]>([]);
  const [availableCoupons, setAvailableCoupons] = useState<CouponRecord[]>([]);
  const [cms, setCms] = useState<StorefrontCmsData>(FALLBACK_CMS);
  const [storeSettings, setStoreSettings] = useState<StoreSettingsData>(
    FALLBACK_STORE_SETTINGS,
  );
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartResponse>(EMPTY_CART);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(() =>
    loadStoredCouponCode(),
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

  const [wishlist, setWishlist] = useState<WishlistItemRecord[]>([]);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  const [quickViewProduct, setQuickViewProduct] =
    useState<ProductRecord | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailCustomer, setEmailCustomer] = useState<CustomerUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [toast, setToast] = useState<string | null>(null);

  const customer = useMemo<CustomerUser | null>(() => {
    if (emailCustomer) return emailCustomer;
    if (firebaseUser && firebaseUser.email) {
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        authProvider: 'google',
      };
    }
    return null;
  }, [emailCustomer, firebaseUser]);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const persistGuestBackupIfNeeded = useCallback(
    (nextCart: CartResponse, isSignedIn: boolean) => {
      if (isSignedIn) {
        clearLocalGuestCart();
        return;
      }
      saveLocalGuestCart(
        nextCart.items.map((item) => ({
          productId: item.productId,
          purchaseMode: item.purchaseMode,
          componentName: item.componentName,
          selectedSize: item.selectedSize,
          selectedBangleSize: item.selectedBangleSize,
          quantity: item.quantity,
        })),
      );
    },
    [],
  );

  const refreshCart = useCallback(
    async (shippingMethod: ShippingMethodKey = 'standard') => {
      try {
        const next = await fetchCart({
          couponCode: appliedCouponCode,
          shippingMethod,
        });
        setCart(next);
        persistGuestBackupIfNeeded(next, Boolean(customer));
      } catch {
        // Keep current cart state gracefully
      }
    },
    [appliedCouponCode, customer, persistGuestBackupIfNeeded],
  );

  const syncCartAndWishlistAfterAuth = useCallback(async () => {
    try {
      const localItems = loadLocalGuestCart();
      let nextCart: CartResponse;
      if (localItems.length > 0) {
        nextCart = await mergeGuestCartApi(localItems);
        clearLocalGuestCart();
      } else {
        nextCart = await fetchCart({ couponCode: appliedCouponCode });
      }
      const nextWish = await fetchWishlist().catch(
        () => [] as WishlistItemRecord[],
      );
      setCart(nextCart);
      setWishlist(nextWish);
    } catch {
      // Non-fatal
    }
  }, [appliedCouponCode]);

  // Register in-memory Firebase ID token provider & synchronize guest activity on sign-in
  useEffect(() => {
    registerAuthTokenProvider(async () => {
      if (!auth.currentUser) return null;
      return auth.currentUser.getIdToken();
    });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        try {
          await syncGoogleAccountApi();
          await syncCartAndWishlistAfterAuth();
        } catch {
          // Non-fatal
        }
      }
    });
    return () => unsub();
  }, [syncCartAndWishlistAfterAuth]);

  const refreshStorefrontConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront/config');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.cms) {
        setCms((prev) => ({ ...prev, ...data.cms }));
      }
      if (data?.settings) {
        setStoreSettings((prev) => ({ ...prev, ...data.settings }));
      }
    } catch {
      // Fall back gracefully to defaults
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const storedCoupon = loadStoredCouponCode();
      const [cats, prods, couponsList, serverCart, wishData] = await Promise.all([
        fetchCategories(),
        fetchProducts(),
        fetchCouponsApi().catch(() => [] as CouponRecord[]),
        fetchCart({ couponCode: storedCoupon }).catch(() => EMPTY_CART),
        fetchWishlist().catch(() => [] as WishlistItemRecord[]),
      ]);

      await refreshStorefrontConfig();

      setCategories(cats);
      setAllProducts(prods);
      setAvailableCoupons(couponsList);
      setWishlist(wishData);

      // If server cart is empty but a local guest cart exists, restore it seamlessly
      if (serverCart.items.length === 0) {
        const localBackup = loadLocalGuestCart();
        if (localBackup.length > 0) {
          const restored = await mergeGuestCartApi(localBackup).catch(
            () => serverCart,
          );
          setCart(restored);
        } else {
          setCart(serverCart);
        }
      } else {
        setCart(serverCart);
      }
    } catch (err: any) {
      setCatalogError(
        err?.message || 'Unable to load boutique collections right now.',
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, [refreshStorefrontConfig]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const addToCart = useCallback(
    async ({
      productId,
      purchaseMode = 'set',
      componentName = '',
      selectedSize,
      selectedBangleSize = '',
      quantity = 1,
      openDrawer = true,
    }: {
      productId: number;
      purchaseMode?: 'set' | 'individual';
      componentName?: string;
      selectedSize: string;
      selectedBangleSize?: string;
      quantity?: number;
      openDrawer?: boolean;
    }) => {
      setCartBusy(true);
      try {
        const nextCart = await addCartItemApi({
          productId,
          purchaseMode,
          componentName,
          selectedSize,
          selectedBangleSize,
          quantity,
          couponCode: appliedCouponCode,
        });
        setCart(nextCart);
        persistGuestBackupIfNeeded(nextCart, Boolean(customer));
        emitFirstPartyAnalyticsEvent({
          eventType: 'add_to_cart',
          path: window.location.pathname,
          productId,
        });
        if (openDrawer) {
          setCartOpen(true);
        } else {
          showToast('Added to your shopping bag');
        }
      } catch (err: any) {
        showToast(err?.message || 'Could not add item to bag');
      } finally {
        setCartBusy(false);
      }
    },
    [appliedCouponCode, customer, persistGuestBackupIfNeeded, showToast],
  );

  const updateCartQty = useCallback(
    async (cartItemId: number, quantity: number) => {
      setCartBusy(true);
      try {
        const nextCart = await updateCartItemApi(cartItemId, {
          quantity,
          couponCode: appliedCouponCode,
        });
        setCart(nextCart);
        persistGuestBackupIfNeeded(nextCart, Boolean(customer));
      } catch (err: any) {
        showToast(err?.message || 'Could not update quantity');
      } finally {
        setCartBusy(false);
      }
    },
    [appliedCouponCode, customer, persistGuestBackupIfNeeded, showToast],
  );

  const updateCartVariant = useCallback(
    async (
      cartItemId: number,
      updates: { selectedSize?: string; selectedBangleSize?: string },
    ) => {
      setCartBusy(true);
      try {
        const nextCart = await updateCartItemApi(cartItemId, {
          ...updates,
          couponCode: appliedCouponCode,
        });
        setCart(nextCart);
        persistGuestBackupIfNeeded(nextCart, Boolean(customer));
        showToast('Updated size selection');
      } catch (err: any) {
        showToast(err?.message || 'Could not update size');
      } finally {
        setCartBusy(false);
      }
    },
    [appliedCouponCode, customer, persistGuestBackupIfNeeded, showToast],
  );

  const removeFromCart = useCallback(
    async (cartItemId: number) => {
      setCartBusy(true);
      try {
        const nextCart = await removeCartItemApi(cartItemId, appliedCouponCode);
        setCart(nextCart);
        persistGuestBackupIfNeeded(nextCart, Boolean(customer));
        showToast('Removed from bag');
      } catch (err: any) {
        showToast(err?.message || 'Could not remove item');
      } finally {
        setCartBusy(false);
      }
    },
    [appliedCouponCode, customer, persistGuestBackupIfNeeded, showToast],
  );

  const applyCoupon = useCallback(
    async (
      code: string,
      shippingMethod: ShippingMethodKey = 'standard',
    ): Promise<{ ok: boolean; error?: string }> => {
      const clean = code.trim().toUpperCase();
      if (!clean) return { ok: false, error: 'Please enter a coupon code' };
      setCartBusy(true);
      try {
        const res = await applyCouponApi(clean, shippingMethod);
        setAppliedCouponCode(res.coupon.code);
        saveStoredCouponCode(res.coupon.code);
        setCart(res.cart);
        showToast(`Coupon ${res.coupon.code} applied`);
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || 'Coupon code could not be applied',
        };
      } finally {
        setCartBusy(false);
      }
    },
    [showToast],
  );

  const removeCoupon = useCallback(
    async (shippingMethod: ShippingMethodKey = 'standard') => {
      setCartBusy(true);
      try {
        setAppliedCouponCode(null);
        saveStoredCouponCode(null);
        const next = await fetchCart({ couponCode: null, shippingMethod });
        setCart(next);
        showToast('Coupon removed');
      } catch {
        // Ignore
      } finally {
        setCartBusy(false);
      }
    },
    [showToast],
  );

  const wishlistIdSet = useMemo(
    () => new Set(wishlist.map((w) => w.productId)),
    [wishlist],
  );

  const isWishlisted = useCallback(
    (productId: number) => wishlistIdSet.has(productId),
    [wishlistIdSet],
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      try {
        const result = await toggleWishlistApi(productId);
        setWishlist(result.items);
        showToast(
          result.added ? 'Saved to your wishlist' : 'Removed from wishlist',
        );
      } catch (err: any) {
        showToast(err?.message || 'Could not update wishlist');
      }
    },
    [showToast],
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      setEmailAuthToken(null);
      setEmailCustomer(null);
      await signInWithPopup(auth, googleAuthProvider);
      showToast('Signed in with Google');
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        showToast('Google sign-in could not be completed');
      }
    }
  }, [showToast]);

  const loginWithEmail = useCallback(
    async (payload: { email: string; password: string }) => {
      const res = await loginEmailAccountApi(payload);
      setEmailAuthToken(res.token);
      setEmailCustomer(res.user);
      await syncCartAndWishlistAfterAuth();
      showToast(`Welcome back, ${res.user.displayName || 'Guest'}`);
      return res.user;
    },
    [showToast, syncCartAndWishlistAfterAuth],
  );

  const registerWithEmail = useCallback(
    async (payload: {
      name: string;
      email: string;
      phone?: string;
      password: string;
    }) => {
      const res = await registerEmailAccountApi(payload);
      setEmailAuthToken(res.token);
      setEmailCustomer(res.user);
      await syncCartAndWishlistAfterAuth();
      showToast('Your Zari & Loom account is ready');
      return res.user;
    },
    [showToast, syncCartAndWishlistAfterAuth],
  );

  const claimPostOrderAccount = useCallback(
    async (orderNumber: string, password: string) => {
      const res = await claimOrderAccountApi(orderNumber, password);
      setEmailAuthToken(res.token);
      setEmailCustomer(res.user);
      await syncCartAndWishlistAfterAuth();
      showToast('Account created & order linked');
      return res.user;
    },
    [showToast, syncCartAndWishlistAfterAuth],
  );

  const logout = useCallback(async () => {
    try {
      setEmailAuthToken(null);
      setEmailCustomer(null);
      if (auth.currentUser) {
        await signOut(auth);
      }
      const guestCart = await fetchCart({
        couponCode: appliedCouponCode,
      }).catch(() => EMPTY_CART);
      const guestWish = await fetchWishlist().catch(
        () => [] as WishlistItemRecord[],
      );
      setCart(guestCart);
      setWishlist(guestWish);
      showToast('Signed out');
    } catch {
      showToast('Could not sign out');
    }
  }, [appliedCouponCode, showToast]);

  const setCategoriesList = useMemo(
    () => categories.filter((c) => c.kind === 'set'),
    [categories],
  );
  const collectionCategoriesList = useMemo(
    () => categories.filter((c) => c.kind === 'collection'),
    [categories],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      categories,
      setCategories: setCategoriesList,
      collectionCategories: collectionCategoriesList,
      allProducts,
      availableCoupons,
      cms,
      storeSettings,
      refreshStorefrontConfig,
      reloadCatalog: loadInitialData,
      loadingCatalog,
      catalogError,
      cart,
      appliedCouponCode,
      cartOpen,
      setCartOpen,
      cartBusy,
      addToCart,
      updateCartQty,
      updateCartVariant,
      removeFromCart,
      applyCoupon,
      removeCoupon,
      refreshCart,
      wishlist,
      wishlistOpen,
      setWishlistOpen,
      isWishlisted,
      toggleWishlist,
      quickViewProduct,
      setQuickViewProduct,
      searchOpen,
      setSearchOpen,
      user: firebaseUser,
      customer,
      authLoading,
      signInWithGoogle,
      loginWithEmail,
      registerWithEmail,
      claimPostOrderAccount,
      logout,
      toast,
      showToast,
    }),
    [
      categories,
      setCategoriesList,
      collectionCategoriesList,
      allProducts,
      availableCoupons,
      cms,
      storeSettings,
      refreshStorefrontConfig,
      loadInitialData,
      loadingCatalog,
      catalogError,
      cart,
      appliedCouponCode,
      cartOpen,
      cartBusy,
      addToCart,
      updateCartQty,
      updateCartVariant,
      removeFromCart,
      applyCoupon,
      removeCoupon,
      refreshCart,
      wishlist,
      wishlistOpen,
      isWishlisted,
      toggleWishlist,
      quickViewProduct,
      searchOpen,
      firebaseUser,
      customer,
      authLoading,
      signInWithGoogle,
      loginWithEmail,
      registerWithEmail,
      claimPostOrderAccount,
      logout,
      toast,
      showToast,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
