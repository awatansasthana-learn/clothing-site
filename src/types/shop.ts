import type { CartTotals, ShippingMethodKey } from '../utils/commerce';

export interface ProductComponentItem {
  name: string;
  type: 'kurti' | 'earrings' | 'palazzo' | 'dupatta' | 'top' | 'bangles';
  material: string;
  individualPricePaise: number;
  individualPriceInr?: number;
  detail: string;
  imageUrl: string;
  sizes?: string[];
  canBuyIndividually?: boolean;
}

export interface ProductColorVariant {
  name: string;
  hex: string;
  productSlug: string;
}

export interface CategoryRecord {
  id: number;
  slug: string;
  name: string;
  kind: 'set' | 'collection';
  shortDescription: string;
  imageUrl: string;
  displayOrder: number;
}

export interface ProductRecord {
  id: number;
  slug: string;
  sku: string;
  name: string;
  subtitle: string;
  description: string;
  setCategorySlug: string;
  collectionSlug: string;
  collectionSlugs: string[];
  occasion: 'Official' | 'Casual' | 'Ethnic' | 'Festive';
  pricePaise: number;
  originalPricePaise: number | null;
  priceInr: number;
  originalPriceInr: number | null;
  badge: string | null;
  fabric: string;
  craftsmanship: string;
  careInstructions: string;
  colorName: string;
  colorHex: string;
  colorVariants: ProductColorVariant[];
  deliveryDaysMin: number;
  deliveryDaysMax: number;
  imageUrl: string;
  galleryUrls: string[];
  sizes: string[];
  bangleSizes: string[];
  components: ProductComponentItem[];
  stockCount: number;
  isNewArrival: boolean;
  isBestseller: boolean;
  isKurtiBanglePair: boolean;
  showroomChamber: string | null;
}

export interface ProductReviewRecord {
  id: number;
  productId: number;
  authorName: string;
  authorEmail?: string | null;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductDetailResponse {
  product: ProductRecord;
  related: ProductRecord[];
  matchingProducts: ProductRecord[];
  reviews: ProductReviewRecord[];
  averageRating: number;
  reviewCount: number;
}

export interface CouponRecord {
  id?: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat_paise';
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  active?: boolean;
}

export interface CartItemRecord {
  id: number;
  productId: number;
  purchaseMode: 'set' | 'individual';
  componentName: string;
  displayName: string;
  displayImage: string;
  selectedSize: string;
  selectedBangleSize: string;
  quantity: number;
  unitPricePaise: number;
  originalUnitPricePaise: number | null;
  inStock: boolean;
  availableStock: number;
  product: ProductRecord;
}

export interface CartResponse {
  items: CartItemRecord[];
  totals: CartTotals;
  appliedCoupon: CouponRecord | null;
  inventoryIssues: string[];
}

export interface WishlistItemRecord {
  id: number;
  productId: number;
  createdAt: string;
  product: ProductRecord;
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productImage: string;
  purchaseMode: 'set' | 'individual' | string;
  componentName: string;
  selectedSize: string;
  selectedBangleSize: string;
  unitPricePaise: number;
  originalUnitPricePaise: number | null;
  unitPriceInr: number;
  originalPriceInr: number | null;
  quantity: number;
}

export interface OrderRequestRecord {
  id: number;
  orderId: number;
  orderNumber: string;
  requestType: 'cancellation' | 'return_refund' | string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
}

export interface OrderRecord {
  id?: number;
  orderNumber: string;
  invoiceNumber: string;
  status: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  houseStreet?: string;
  landmark?: string;
  shippingAddress?: string;
  city: string;
  state: string;
  pincode?: string;
  shippingMethod?: ShippingMethodKey | string;
  couponCode?: string | null;
  paymentMethod: string;
  paymentStatus:
    | 'pending'
    | 'authorized'
    | 'paid'
    | 'failed'
    | 'cod_pending'
    | 'refunded'
    | string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  paymentMethodDetail?: string | null;
  subtotalPaise: number;
  savingsPaise: number;
  couponDiscountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  subtotalInr: number;
  shippingInr: number;
  savingsInr: number;
  totalInr: number;
  emailConfirmationSentAt?: string | null;
  notes?: string | null;
  createdAt: string;
  items: OrderItemRecord[];
  requests?: OrderRequestRecord[];
}

export interface CustomerUser {
  uid: string;
  email: string;
  displayName: string | null;
  phone?: string | null;
  authProvider: 'email' | 'google';
}

export interface RazorpayConfigResponse {
  razorpayConfigured: boolean;
  isTestMode: boolean;
  keyId: string | null;
  currency: 'INR';
  supportedMethods: string[];
}

export interface RazorpayCreateOrderResponse {
  orderNumber: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  isTestMode: boolean;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
}
