import type {
  AdminRole,
  HomepageBannerItem,
  ProductColorVariant,
  ProductComponentItem,
  StorefrontCmsData,
  StoreSettingsData,
} from '../db/schema';
import type { AdminPermission } from '../lib/adminAuth';

export type {
  AdminPermission,
  AdminRole,
  HomepageBannerItem,
  ProductColorVariant,
  ProductComponentItem,
  StorefrontCmsData,
  StoreSettingsData,
};

export interface AdminProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions: AdminPermission[];
}

export interface AdminBootstrapStatus {
  needsBootstrap: boolean;
  requiresPasscode: boolean;
  suggestedOwnerEmail: string;
}

export interface AdminAccountRow {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface DashboardOverviewData {
  dateRange: {
    from: string;
    to: string;
    granularity: 'day' | 'week' | 'month';
  };
  analyticsEnabled: boolean;
  kpis: {
    totalVisitors: number;
    uniqueVisitors: number;
    visitorsOnlineNow: number;
    totalOrders: number;
    todayOrders: number;
    totalRevenuePaise: number;
    todayRevenuePaise: number;
    pendingPayments: number;
    completedOrders: number;
    cancelledOrders: number;
    totalProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    conversionRatePercent: number;
  };
  charts: {
    timeSeries: Array<{
      bucket: string;
      visitors: number;
      uniqueVisitors: number;
      orders: number;
      revenueInr: number;
      revenuePaise: number;
    }>;
    bestsellingCategories: Array<{
      categorySlug: string;
      categoryName: string;
      unitsSold: number;
      revenuePaise: number;
      revenueInr: number;
    }>;
    conversionFunnel: Array<{
      stage: string;
      count: number;
    }>;
  };
  topProducts: Array<{
    productId: number;
    name: string;
    sku: string;
    categorySlug: string;
    unitsSold: number;
    revenuePaise: number;
    stockCount: number;
    imageUrl: string;
  }>;
  lowStockList: Array<{
    id: number;
    sku: string;
    name: string;
    stockCount: number;
    lowStockThreshold: number;
  }>;
  outOfStockList: Array<{
    id: number;
    sku: string;
    name: string;
    stockCount: number;
  }>;
}

export interface AdminProductRow {
  id: number;
  slug: string;
  sku: string;
  barcode: string;
  name: string;
  subtitle: string;
  description: string;
  setCategorySlug: string;
  collectionSlug: string;
  collectionSlugs: string[];
  occasion: string;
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
  imageUrl: string;
  galleryUrls: string[];
  sizes: string[];
  bangleSizes: string[];
  components: ProductComponentItem[];
  stockCount: number;
  lowStockThreshold: number;
  variantStock: Record<string, number>;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  isPublished: boolean;
  isArchived: boolean;
  isKurtiBanglePair: boolean;
  showroomChamber: string | null;
  createdAt: string;
}

export interface InventoryLogRow {
  id: string;
  productId: number;
  productVariantId?: string | null;
  sku: string;
  productName: string;
  previousStock: number;
  newStock: number;
  delta: number;
  reason: string;
  adminEmail: string;
  adminName: string;
  createdAt: string;
}

export interface AdminCategoryRow {
  id: number;
  slug: string;
  name: string;
  kind: 'set' | 'collection';
  shortDescription: string;
  imageUrl: string;
  bannerUrl: string;
  displayOrder: number;
  productCount: number;
  productIds: number[];
}

export interface AdminOrderItemRow {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productImage: string;
  purchaseMode: string;
  componentName: string;
  selectedSize: string;
  selectedBangleSize: string;
  unitPricePaise: number;
  originalUnitPricePaise: number | null;
  unitPriceInr: number;
  originalPriceInr: number | null;
  quantity: number;
}

export interface OrderTimelineRow {
  id: number;
  orderId: number;
  orderNumber: string;
  eventType: string;
  title: string;
  description: string;
  actor: string;
  createdAt: string;
}

export interface AdminOrderRow {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  houseStreet: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  shippingMethod: string;
  couponCode: string | null;
  paymentMethod: string;
  paymentStatus: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paymentMethodDetail: string | null;
  subtotalPaise: number;
  savingsPaise: number;
  couponDiscountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  refundedAmountPaise: number;
  subtotalInr: number;
  shippingInr: number;
  savingsInr: number;
  totalInr: number;
  status: string;
  trackingNumber: string;
  courierPartner: string;
  internalNotes: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount?: number;
  items: AdminOrderItemRow[];
  requests?: Array<{
    id: number;
    requestType: string;
    reason: string;
    details: string | null;
    status: string;
    adminNote: string | null;
    createdAt: string;
  }>;
  timeline?: OrderTimelineRow[];
}

export interface AdminCustomerRow {
  email: string;
  userId: number | null;
  uid: string | null;
  name: string;
  phone: string;
  accountStatus: 'active' | 'suspended' | 'guest';
  authProvider: string;
  totalOrders: number;
  totalSpentPaise: number;
  lastOrderAt: string | null;
  supportMessagesCount: number;
  createdAt: string;
}

export interface AnalyticsReportData {
  analyticsEnabled: boolean;
  dateRange: { from: string; to: string };
  summary: {
    onlineNow: number;
    totalSessions: number;
    uniqueVisitors: number;
    totalPageViews: number;
    productViews: number;
    categoryViews: number;
    addToCartCount: number;
    checkoutStarts: number;
    purchases: number;
    avgSessionDurationSec: number;
  };
  trafficSources: Array<{ label: string; count: number }>;
  deviceBreakdown: Array<{ label: string; count: number }>;
  regionBreakdown: Array<{ label: string; count: number }>;
  topLandingPages: Array<{ label: string; count: number }>;
  recentEvents: Array<{
    id: string;
    sessionId: string;
    eventType: string;
    path: string;
    productSlug: string | null;
    categorySlug: string | null;
    revenuePaise: number;
    trafficSource: string;
    deviceCategory: string;
    region: string;
    createdAt: string;
  }>;
}

export interface AdminCouponRow {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat_paise';
  discountValue: number;
  offerScope: 'all' | 'first_order' | 'category' | 'product' | 'bundle';
  applicableCategories: string[];
  applicableProductIds: number[];
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  expiresAt: string | null;
  maxUses: number | null;
  perUserLimit: number | null;
  usedCount: number;
  active: boolean;
  createdAt: string;
}

export interface AdminReviewRow {
  id: number;
  productId: number;
  productName: string;
  productSlug: string;
  authorName: string;
  authorEmail: string | null;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  moderationStatus: 'approved' | 'hidden';
  adminReply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface AdminInquiryRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: 'open' | 'replied' | 'resolved';
  adminReply: string | null;
  repliedBy: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface AdminOrderRequestRow {
  id: number;
  orderId: number;
  orderNumber: string;
  requestType: string;
  reason: string;
  details: string | null;
  status: 'Submitted' | 'Under Review' | 'Approved' | 'Refunded' | 'Rejected';
  adminNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  totalPaise: number;
  orderStatus: string;
}

export interface AdminReportResponse {
  reportType: string;
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  summary: Record<string, string | number>;
}

export interface AuditLogRow {
  id: string;
  adminUid: string;
  adminEmail: string;
  adminName: string;
  adminRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  metadata: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}
