import type {
  CartResponse,
  CategoryRecord,
  CouponRecord,
  CustomerUser,
  OrderRecord,
  OrderRequestRecord,
  ProductDetailResponse,
  ProductRecord,
  ProductReviewRecord,
  RazorpayConfigResponse,
  RazorpayCreateOrderResponse,
  WishlistItemRecord,
} from '../types/shop';
import type { PriceRangeKey, ShippingMethodKey } from '../utils/commerce';

const GUEST_STORAGE_KEY = 'zari_loom_guest_session_v1';
const LOCAL_GUEST_CART_KEY = 'zari_loom_guest_cart_v1';
const APPLIED_COUPON_KEY = 'zari_loom_coupon_v1';

// In-memory auth tokens ONLY (never persisted in localStorage/sessionStorage)
let inMemoryFirebaseTokenProvider: (() => Promise<string | null>) | null = null;
let inMemoryEmailAuthToken: string | null = null;

export function registerAuthTokenProvider(
  provider: () => Promise<string | null>,
) {
  inMemoryFirebaseTokenProvider = provider;
}

export function setEmailAuthToken(token: string | null) {
  inMemoryEmailAuthToken = token;
}

export function getOrCreateGuestToken(): string {
  if (typeof window === 'undefined') return 'guest_ssr_fallback_0001';
  let token = window.localStorage.getItem(GUEST_STORAGE_KEY);
  if (!token || token.length < 12) {
    const bytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    token =
      'gst_' +
      Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(GUEST_STORAGE_KEY, token);
  }
  return token;
}

export interface LocalGuestCartSnapshotItem {
  productId: number;
  purchaseMode: 'set' | 'individual';
  componentName: string;
  selectedSize: string;
  selectedBangleSize: string;
  quantity: number;
}

export function saveLocalGuestCart(items: LocalGuestCartSnapshotItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalGuestCart(): LocalGuestCartSnapshotItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i) => i && typeof i.productId === 'number' && typeof i.quantity === 'number',
    );
  } catch {
    return [];
  }
}

export function clearLocalGuestCart() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_GUEST_CART_KEY);
  } catch {
    // Ignore
  }
}

export function loadStoredCouponCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const code = window.localStorage.getItem(APPLIED_COUPON_KEY);
    return code && code.trim().length > 0 ? code.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function saveStoredCouponCode(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (code && code.trim()) {
      window.localStorage.setItem(APPLIED_COUPON_KEY, code.trim().toUpperCase());
    } else {
      window.localStorage.removeItem(APPLIED_COUPON_KEY);
    }
  } catch {
    // Ignore
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Guest-Token', getOrCreateGuestToken());
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (inMemoryEmailAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryEmailAuthToken}`);
  } else if (inMemoryFirebaseTokenProvider) {
    try {
      const idToken = await inMemoryFirebaseTokenProvider();
      if (idToken) {
        headers.set('Authorization', `Bearer ${idToken}`);
      }
    } catch {
      // Continue gracefully as guest if token refresh fails
    }
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as T;
}

// ==========================================
// Customer Authentication APIs
// ==========================================
export async function registerEmailAccountApi(payload: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<{ token: string; user: CustomerUser }> {
  return apiRequest<{ token: string; user: CustomerUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginEmailAccountApi(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: CustomerUser }> {
  return apiRequest<{ token: string; user: CustomerUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function syncGoogleAccountApi(): Promise<{ user: CustomerUser }> {
  return apiRequest<{ user: CustomerUser }>('/api/auth/sync-google', {
    method: 'POST',
  });
}

export async function claimOrderAccountApi(
  orderNumber: string,
  password: string,
): Promise<{ token: string; user: CustomerUser }> {
  return apiRequest<{ token: string; user: CustomerUser }>(
    `/api/orders/${encodeURIComponent(orderNumber.trim())}/claim-account`,
    {
      method: 'POST',
      body: JSON.stringify({ password }),
    },
  );
}

// ==========================================
// Catalog & Reviews APIs
// ==========================================
export async function fetchCategories(
  kind?: 'set' | 'collection',
): Promise<CategoryRecord[]> {
  const query = kind ? `?kind=${encodeURIComponent(kind)}` : '';
  const data = await apiRequest<{ categories: CategoryRecord[] }>(
    `/api/categories${query}`,
  );
  return data.categories;
}

export interface ProductFilterParams {
  setCategory?: string;
  collection?: string;
  occasion?: string;
  priceRange?: PriceRangeKey;
  search?: string;
  newArrivals?: boolean;
  bestsellers?: boolean;
  kurtiBanglePairs?: boolean;
  showroomChamber?: string;
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'newest';
}

export async function fetchProducts(
  params: ProductFilterParams = {},
): Promise<ProductRecord[]> {
  const qs = new URLSearchParams();
  if (params.setCategory && params.setCategory !== 'all') {
    qs.set('setCategory', params.setCategory);
  }
  if (params.collection && params.collection !== 'all') {
    qs.set('collection', params.collection);
  }
  if (params.occasion && params.occasion !== 'all') {
    qs.set('occasion', params.occasion);
  }
  if (params.priceRange && params.priceRange !== 'all') {
    qs.set('priceRange', params.priceRange);
  }
  if (params.search?.trim()) {
    qs.set('search', params.search.trim());
  }
  if (params.newArrivals) qs.set('newArrivals', 'true');
  if (params.bestsellers) qs.set('bestsellers', 'true');
  if (params.kurtiBanglePairs) qs.set('kurtiBanglePairs', 'true');
  if (params.showroomChamber) qs.set('showroomChamber', params.showroomChamber);
  if (params.sort) qs.set('sort', params.sort);

  const query = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiRequest<{ products: ProductRecord[] }>(
    `/api/products${query}`,
  );
  return data.products;
}

export async function fetchProductBySlug(
  slug: string,
): Promise<ProductDetailResponse> {
  return apiRequest<ProductDetailResponse>(
    `/api/products/${encodeURIComponent(slug)}`,
  );
}

export async function submitProductReviewApi(
  slug: string,
  payload: {
    authorName: string;
    authorEmail?: string;
    rating: number;
    title: string;
    comment: string;
  },
): Promise<{
  review: ProductReviewRecord;
  reviews: ProductReviewRecord[];
  averageRating: number;
  reviewCount: number;
}> {
  return apiRequest(`/api/products/${encodeURIComponent(slug)}/reviews`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// Cart & Coupon APIs
// ==========================================
export async function fetchCouponsApi(): Promise<CouponRecord[]> {
  const data = await apiRequest<{ coupons: CouponRecord[] }>('/api/coupons');
  return data.coupons;
}

export async function fetchCart(options?: {
  couponCode?: string | null;
  shippingMethod?: ShippingMethodKey;
}): Promise<CartResponse> {
  const qs = new URLSearchParams();
  if (options?.couponCode) qs.set('couponCode', options.couponCode);
  if (options?.shippingMethod) qs.set('shippingMethod', options.shippingMethod);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<CartResponse>(`/api/cart${query}`);
}

export async function applyCouponApi(
  code: string,
  shippingMethod: ShippingMethodKey = 'standard',
): Promise<{ coupon: CouponRecord; cart: CartResponse }> {
  return apiRequest('/api/cart/coupon', {
    method: 'POST',
    body: JSON.stringify({ code, shippingMethod }),
  });
}

export async function addCartItemApi(payload: {
  productId: number;
  purchaseMode?: 'set' | 'individual';
  componentName?: string;
  selectedSize: string;
  selectedBangleSize?: string;
  quantity?: number;
  couponCode?: string | null;
}): Promise<CartResponse> {
  return apiRequest<CartResponse>('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify({
      productId: payload.productId,
      purchaseMode: payload.purchaseMode ?? 'set',
      componentName: payload.componentName ?? '',
      selectedSize: payload.selectedSize,
      selectedBangleSize: payload.selectedBangleSize ?? '',
      quantity: payload.quantity ?? 1,
      couponCode: payload.couponCode ?? null,
    }),
  });
}

export async function updateCartItemApi(
  cartItemId: number,
  updates: {
    quantity?: number;
    selectedSize?: string;
    selectedBangleSize?: string;
    couponCode?: string | null;
  },
): Promise<CartResponse> {
  return apiRequest<CartResponse>(`/api/cart/items/${cartItemId}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function removeCartItemApi(
  cartItemId: number,
  couponCode?: string | null,
): Promise<CartResponse> {
  const qs = couponCode ? `?couponCode=${encodeURIComponent(couponCode)}` : '';
  return apiRequest<CartResponse>(`/api/cart/items/${cartItemId}${qs}`, {
    method: 'DELETE',
  });
}

export async function mergeGuestCartApi(
  items: LocalGuestCartSnapshotItem[],
): Promise<CartResponse> {
  return apiRequest<CartResponse>('/api/cart/merge', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export async function validateCartInventoryApi(payload?: {
  couponCode?: string | null;
  shippingMethod?: ShippingMethodKey;
}): Promise<{ valid: boolean; cart: CartResponse }> {
  return apiRequest('/api/cart/validate', {
    method: 'POST',
    body: JSON.stringify(payload ?? {}),
  });
}

// ==========================================
// Wishlist APIs
// ==========================================
export async function fetchWishlist(): Promise<WishlistItemRecord[]> {
  const data = await apiRequest<{ items: WishlistItemRecord[] }>(
    '/api/wishlist',
  );
  return data.items;
}

export async function toggleWishlistApi(
  productId: number,
): Promise<{ added: boolean; items: WishlistItemRecord[] }> {
  return apiRequest<{ added: boolean; items: WishlistItemRecord[] }>(
    '/api/wishlist/toggle',
    {
      method: 'POST',
      body: JSON.stringify({ productId }),
    },
  );
}

// ==========================================
// Payments & Orders APIs
// ==========================================
export interface CheckoutSubmissionPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  houseStreet: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  shippingMethod: ShippingMethodKey;
  couponCode?: string | null;
  notes?: string;
}

export async function fetchPaymentConfigApi(): Promise<RazorpayConfigResponse> {
  return apiRequest<RazorpayConfigResponse>('/api/payments/config');
}

export async function createRazorpayOrderApi(
  payload: CheckoutSubmissionPayload,
): Promise<RazorpayCreateOrderResponse> {
  return apiRequest<RazorpayCreateOrderResponse>(
    '/api/payments/razorpay/create-order',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function verifyRazorpayPaymentApi(payload: {
  orderNumber: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<{ verified: boolean; order: OrderRecord }> {
  return apiRequest<{ verified: boolean; order: OrderRecord }>(
    '/api/payments/razorpay/verify',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function placeCodOrderApi(
  payload: CheckoutSubmissionPayload,
): Promise<OrderRecord> {
  const data = await apiRequest<{ order: OrderRecord }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.order;
}

export async function fetchOrdersApi(): Promise<OrderRecord[]> {
  const data = await apiRequest<{ orders: OrderRecord[] }>('/api/orders');
  return data.orders;
}

export async function trackOrderApi(
  orderNumber: string,
  contact?: string,
): Promise<OrderRecord> {
  const qs = contact?.trim()
    ? `?contact=${encodeURIComponent(contact.trim())}`
    : '';
  const data = await apiRequest<{ order: OrderRecord }>(
    `/api/orders/track/${encodeURIComponent(orderNumber.trim())}${qs}`,
  );
  return data.order;
}

export async function submitOrderServiceRequestApi(
  orderNumber: string,
  payload: {
    requestType: 'cancellation' | 'return_refund';
    reason: string;
    details?: string;
    contactHint?: string;
  },
): Promise<{ request: OrderRequestRecord; order: OrderRecord }> {
  return apiRequest(
    `/api/orders/${encodeURIComponent(orderNumber.trim())}/requests`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

// ==========================================
// Newsletter & Contact APIs
// ==========================================
export async function subscribeNewsletterApi(
  email: string,
): Promise<{ alreadySubscribed: boolean; email: string }> {
  return apiRequest<{ alreadySubscribed: boolean; email: string }>(
    '/api/newsletter',
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    },
  );
}

export async function submitContactApi(payload: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<{ inquiry: { id: number } }> {
  return apiRequest<{ inquiry: { id: number } }>('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
