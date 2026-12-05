import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export interface ProductComponentItem {
  name: string;
  type: 'kurti' | 'earrings' | 'palazzo' | 'dupatta' | 'top' | 'bangles';
  material: string;
  /** Integer paise price when purchased individually */
  individualPricePaise: number;
  detail: string;
  imageUrl: string;
  canBuyIndividually?: boolean;
  sizes?: string[];
}

export interface ProductColorVariant {
  name: string;
  hex: string;
  productSlug?: string;
}

export type AdminRole =
  | 'super_admin'
  | 'inventory_manager'
  | 'order_manager'
  | 'content_manager';

export type UserRole = 'customer' | AdminRole;

export interface HomepageBannerItem {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  imageUrl: string;
}

export interface StorefrontCmsData {
  heroEyebrow: string;
  heroHeadingLine1: string;
  heroHeadingLine2: string;
  heroSupportingTagline: string;
  heroVideoUrl: string;
  heroPosterUrl: string;
  announcementText: string;
  announcementLinkText: string;
  announcementLinkUrl: string;
  homepageBanners: HomepageBannerItem[];
  featuredProductIds: number[];
  footerDescription: string;
  footerPhone: string;
  footerEmail: string;
  footerLocations: string;
  socialInstagramHandle: string;
  socialInstagramUrl: string;
  socialWhatsappUrl: string;
  socialPinterestUrl: string;
}

export interface StoreSettingsData {
  storeName: string;
  storeLogoUrl: string;
  contactEmail: string;
  contactPhone: string;
  storeAddress: string;
  gstin: string;
  freeShippingThresholdPaise: number;
  standardShippingFeePaise: number;
  expressShippingFeePaise: number;
  taxRatePercent: number;
  taxInclusive: boolean;
  analyticsEnabled: boolean;
  emailOrderNotifications: boolean;
  lowStockAlertEmail: string;
}

// ==========================================
// 1. users
// ==========================================
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    displayName: text('name'),
    email: text('email').notNull().unique(),
    phone: text('mobile'),
    passwordHash: text('password_hash'),
    role: text('role').$type<UserRole>().notNull().default('customer'),
    authProvider: text('auth_provider').notNull().default('google'), // 'google' | 'email'
    accountStatus: text('account_status').notNull().default('active'), // 'active' | 'suspended'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('users_role_idx').on(table.role),
    index('users_created_at_idx').on(table.createdAt),
  ],
);

// ==========================================
// 2. addresses
// ==========================================
export const addresses = pgTable(
  'addresses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    mobile: text('mobile').notNull(),
    addressLine: text('address_line').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pincode: text('pincode').notNull(),
    landmark: text('landmark').notNull().default(''),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('addresses_user_id_idx').on(table.userId)],
);

// ==========================================
// 3. categories
// ==========================================
export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    shortDescription: text('description').notNull(),
    kind: text('kind').notNull().default('set'), // 'set' | 'collection'
    imageUrl: text('image').notNull(),
    bannerUrl: text('banner_url').notNull().default(''),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('categories_kind_order_idx').on(table.kind, table.displayOrder),
    index('categories_active_idx').on(table.isActive),
  ],
);

// ==========================================
// 4. products
// ==========================================
export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    subtitle: text('subtitle').notNull().default(''),
    description: text('description').notNull(),
    categoryId: integer('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    setCategorySlug: text('set_category_slug')
      .notNull()
      .references(() => categories.slug, { onUpdate: 'cascade' }),
    collectionSlug: text('collection_slug').notNull(),
    collectionSlugs: jsonb('collection_slugs').$type<string[]>().notNull().default([]),
    occasion: text('occasion').notNull(), // 'Official' | 'Casual' | 'Ethnic' | 'Festive'
    /** Canonical integer paise prices (1 INR = 100 paise) */
    pricePaise: integer('selling_price').notNull().default(0),
    originalPricePaise: integer('original_price'),
    /** Derived INR mirrors for display convenience */
    priceInr: integer('price_inr').notNull().default(0),
    originalPriceInr: integer('original_price_inr'),
    sku: text('sku').notNull().unique(),
    barcode: text('barcode').notNull().default(''),
    status: text('status').notNull().default('active'), // 'active' | 'draft' | 'archived'
    badge: text('badge'), // 'New Arrival' | 'Bestseller' | 'Atelier Edit' | null
    fabric: text('fabric').notNull(),
    craftsmanship: text('craftsmanship').notNull(),
    careInstructions: text('care_instructions').notNull(),
    colorName: text('color_name').notNull(),
    colorHex: text('color_hex').notNull(),
    colorVariants: jsonb('color_variants').$type<ProductColorVariant[]>().notNull().default([]),
    imageUrl: text('image_url').notNull(),
    galleryUrls: jsonb('gallery_urls').$type<string[]>().notNull().default([]),
    sizes: jsonb('sizes').$type<string[]>().notNull().default([]),
    bangleSizes: jsonb('bangle_sizes').$type<string[]>().notNull().default([]),
    components: jsonb('components').$type<ProductComponentItem[]>().notNull().default([]),
    stockCount: integer('stock_count').notNull().default(18),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
    variantStock: jsonb('variant_stock').$type<Record<string, number>>().notNull().default({}),
    deliveryDaysMin: integer('delivery_days_min').notNull().default(3),
    deliveryDaysMax: integer('delivery_days_max').notNull().default(5),
    isFeatured: boolean('is_featured').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    isBestseller: boolean('is_bestseller').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    isArchived: boolean('is_archived').notNull().default(false),
    isKurtiBanglePair: boolean('is_kurti_bangle_pair').notNull().default(false),
    showroomChamber: text('showroom_chamber'), // 'atelier' | 'festive' | 'everyday' | 'jewels' | null
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('products_category_id_idx').on(table.categoryId),
    index('products_set_category_slug_idx').on(table.setCategorySlug),
    index('products_status_idx').on(table.status),
    index('products_published_archived_idx').on(table.isPublished, table.isArchived),
    index('products_created_at_idx').on(table.createdAt),
  ],
);

// ==========================================
// 5. product_variants
// ==========================================
export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    size: text('size').notNull(),
    colour: text('colour').notNull(),
    sku: text('sku').notNull().unique(),
    stockQuantity: integer('stock_quantity').notNull().default(0),
    reservedQuantity: integer('reserved_quantity').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('product_variants_product_id_idx').on(table.productId),
    uniqueIndex('product_variants_product_size_colour_idx').on(
      table.productId,
      table.size,
      table.colour,
    ),
  ],
);

// ==========================================
// 6. product_images
// ==========================================
export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    imageUrl: text('image_url').notNull(),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('product_images_product_order_idx').on(table.productId, table.displayOrder),
  ],
);

// ==========================================
// 7. collections
// ==========================================
export const collections = pgTable(
  'collections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    bannerImage: text('banner_image').notNull().default(''),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('collections_display_order_idx').on(table.displayOrder)],
);

// ==========================================
// 8. collection_products
// ==========================================
export const collectionProducts = pgTable(
  'collection_products',
  {
    collectionId: uuid('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.collectionId, table.productId] }),
    index('collection_products_product_id_idx').on(table.productId),
  ],
);

// ==========================================
// 9. matching_sets
// ==========================================
export const matchingSets = pgTable(
  'matching_sets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: integer('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    /** Bundle price and discount in integer paise */
    bundlePrice: integer('bundle_price').notNull().default(0),
    discount: integer('discount').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('matching_sets_product_id_idx').on(table.productId)],
);

// ==========================================
// 10. matching_set_items
// ==========================================
export const matchingSetItems = pgTable(
  'matching_set_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchingSetId: uuid('matching_set_id')
      .notNull()
      .references(() => matchingSets.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    componentName: text('component_name').notNull().default(''),
    componentType: text('component_type').notNull().default('kurti'),
    individualPrice: integer('individual_price').notNull().default(0),
    quantity: integer('quantity').notNull().default(1),
  },
  (table) => [
    index('matching_set_items_set_id_idx').on(table.matchingSetId),
    index('matching_set_items_product_id_idx').on(table.productId),
  ],
);

// ==========================================
// 11. carts
// ==========================================
export const carts = pgTable(
  'carts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    guestSessionId: text('guest_session_id').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('carts_user_id_idx').on(table.userId)],
);

// ==========================================
// 12. cart_items
// ==========================================
export const cartItems = pgTable(
  'cart_items',
  {
    id: serial('id').primaryKey(),
    cartId: uuid('cart_id').references(() => carts.id, { onDelete: 'cascade' }),
    sessionToken: text('session_token').notNull(),
    userUid: text('user_uid'),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    productVariantId: uuid('product_variant_id').references(
      () => productVariants.id,
      { onDelete: 'set null' },
    ),
    purchaseMode: text('purchase_mode').notNull().default('set'), // 'set' | 'individual'
    componentName: text('component_name').notNull().default(''),
    selectedSize: text('selected_size').notNull().default('M'),
    selectedBangleSize: text('selected_bangle_size').notNull().default(''),
    quantity: integer('quantity').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('cart_items_cart_id_idx').on(table.cartId),
    index('cart_items_variant_id_idx').on(table.productVariantId),
    uniqueIndex('cart_session_product_variant_idx').on(
      table.sessionToken,
      table.productId,
      table.purchaseMode,
      table.componentName,
      table.selectedSize,
      table.selectedBangleSize,
    ),
  ],
);

// ==========================================
// 13. orders (Never cascade delete order history)
// ==========================================
export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderUuid: uuid('order_uuid').defaultRandom().notNull().unique(),
    orderNumber: text('order_number').notNull().unique(),
    invoiceNumber: text('invoice_number').notNull().default(''),
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    sessionToken: text('session_token').notNull(),
    userUid: text('user_uid'),
    guestEmail: text('guest_email'),
    guestMobile: text('guest_mobile'),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull(),
    houseStreet: text('house_street').notNull().default(''),
    landmark: text('landmark').notNull().default(''),
    shippingAddress: text('shipping_address').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pincode: text('pincode').notNull(),
    shippingMethod: text('shipping_method').notNull().default('standard'), // 'standard' | 'express'
    couponCode: text('coupon_code'),
    paymentMethod: text('payment_method').notNull().default('Razorpay'),
    paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded' | 'cod_pending'
    status: text('order_status').notNull().default('Pending Payment'),
    razorpayOrderId: text('razorpay_order_id'),
    razorpayPaymentId: text('razorpay_payment_id'),
    razorpaySignature: text('razorpay_signature'),
    paymentMethodDetail: text('payment_method_detail'),
    /** Canonical integer paise totals */
    subtotalPaise: integer('subtotal').notNull().default(0),
    savingsPaise: integer('savings_paise').notNull().default(0),
    couponDiscountPaise: integer('discount').notNull().default(0),
    shippingPaise: integer('shipping_charge').notNull().default(0),
    totalPaise: integer('total').notNull().default(0),
    refundedAmountPaise: integer('refunded_amount_paise').notNull().default(0),
    /** Display INR mirrors */
    subtotalInr: integer('subtotal_inr').notNull().default(0),
    shippingInr: integer('shipping_inr').notNull().default(0),
    savingsInr: integer('savings_inr').notNull().default(0),
    totalInr: integer('total_inr').notNull().default(0),
    trackingNumber: text('tracking_number').notNull().default(''),
    courierPartner: text('courier_partner').notNull().default(''),
    internalNotes: text('internal_notes').notNull().default(''),
    emailConfirmationSentAt: timestamp('email_confirmation_sent_at'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('orders_user_id_idx').on(table.userId),
    index('orders_customer_email_idx').on(table.customerEmail),
    index('orders_status_idx').on(table.status),
    index('orders_payment_status_idx').on(table.paymentStatus),
    index('orders_created_at_idx').on(table.createdAt),
  ],
);

// ==========================================
// 14. order_items (Immutable product snapshots + RESTRICT deletion)
// ==========================================
export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productVariantId: uuid('product_variant_id').references(
      () => productVariants.id,
      { onDelete: 'set null' },
    ),
    productName: text('product_name_snapshot').notNull(),
    productImage: text('product_image').notNull(),
    purchaseMode: text('purchase_mode').notNull().default('set'),
    componentName: text('component_name').notNull().default(''),
    selectedSize: text('size').notNull(),
    colour: text('colour').notNull().default(''),
    selectedBangleSize: text('selected_bangle_size').notNull().default(''),
    /** Canonical integer paise unit price snapshot */
    unitPricePaise: integer('unit_price').notNull().default(0),
    originalUnitPricePaise: integer('original_unit_price_paise'),
    unitPriceInr: integer('unit_price_inr').notNull().default(0),
    originalPriceInr: integer('original_price_inr'),
    quantity: integer('quantity').notNull(),
  },
  (table) => [
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_product_id_idx').on(table.productId),
    index('order_items_variant_id_idx').on(table.productVariantId),
  ],
);

// ==========================================
// 15. payments
// ==========================================
export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    provider: text('provider').notNull(), // 'razorpay' | 'cod'
    providerOrderId: text('provider_order_id'),
    providerPaymentId: text('provider_payment_id'),
    /** Integer paise amount */
    amount: integer('amount').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded' | 'cod_pending'
    methodDetail: text('method_detail'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('payments_order_id_idx').on(table.orderId),
    index('payments_provider_order_id_idx').on(table.providerOrderId),
    index('payments_provider_payment_id_idx').on(table.providerPaymentId),
    index('payments_status_idx').on(table.status),
  ],
);

// ==========================================
// Admin Staff Accounts (RBAC)
// ==========================================
export const adminUsers = pgTable(
  'admin_users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    role: text('role').$type<AdminRole>().notNull().default('content_manager'),
    passwordHash: text('password_hash'),
    isActive: boolean('is_active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at'),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('admin_users_role_idx').on(table.role)],
);

// ==========================================
// 16. inventory_logs
// ==========================================
export const inventoryLogs = pgTable(
  'inventory_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    productVariantId: uuid('product_variant_id').references(
      () => productVariants.id,
      { onDelete: 'set null' },
    ),
    sku: text('sku').notNull(),
    productName: text('product_name').notNull(),
    previousStock: integer('previous_quantity').notNull(),
    newStock: integer('new_quantity').notNull(),
    delta: integer('change_quantity').notNull(),
    reason: text('reason').notNull(),
    adminId: integer('admin_id').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    adminEmail: text('admin_email').notNull(),
    adminName: text('admin_name').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('inventory_logs_product_id_idx').on(table.productId),
    index('inventory_logs_variant_id_idx').on(table.productVariantId),
    index('inventory_logs_created_at_idx').on(table.createdAt),
  ],
);

// ==========================================
// 17. coupons
// ==========================================
export const coupons = pgTable(
  'coupons',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    description: text('description').notNull(),
    discountType: text('discount_type').notNull(), // 'percent' | 'flat_paise'
    discountValue: integer('discount_value').notNull(),
    offerScope: text('offer_scope').notNull().default('all'), // 'all' | 'first_order' | 'category' | 'product' | 'bundle'
    applicableCategories: jsonb('applicable_categories').$type<string[]>().notNull().default([]),
    applicableProductIds: jsonb('applicable_product_ids').$type<number[]>().notNull().default([]),
    minOrderPaise: integer('minimum_order').notNull().default(0),
    maxDiscountPaise: integer('max_discount_paise'),
    expiresAt: timestamp('expiry_date'),
    maxUses: integer('usage_limit'),
    perUserLimit: integer('per_user_limit'),
    usedCount: integer('used_count').notNull().default(0),
    active: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('coupons_active_idx').on(table.active)],
);

// ==========================================
// 18. reviews
// ==========================================
export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    authorName: text('author_name').notNull(),
    authorEmail: text('author_email'),
    rating: integer('rating').notNull(), // 1..5
    title: text('title').notNull(),
    comment: text('review').notNull(),
    verifiedPurchase: boolean('verified_purchase').notNull().default(false),
    moderationStatus: text('moderation_status').notNull().default('approved'), // 'approved' | 'hidden'
    adminReply: text('admin_reply'),
    repliedAt: timestamp('replied_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('reviews_product_status_idx').on(table.productId, table.moderationStatus),
    index('reviews_user_id_idx').on(table.userId),
  ],
);

export const productReviews = reviews;

// ==========================================
// 19. wishlists
// ==========================================
export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'cascade',
    }),
    sessionToken: text('session_token').notNull(),
    userUid: text('user_uid'),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('wishlists_user_id_idx').on(table.userId),
    uniqueIndex('wishlist_session_product_idx').on(
      table.sessionToken,
      table.productId,
    ),
  ],
);

export const wishlistItems = wishlists;

// ==========================================
// 20. visitor_events (+ analytics_sessions)
// ==========================================
export const analyticsSessions = pgTable(
  'analytics_sessions',
  {
    id: serial('id').primaryKey(),
    sessionId: text('session_id').notNull().unique(),
    visitorHash: text('visitor_hash').notNull(),
    landingPage: text('landing_page').notNull().default('/'),
    trafficSource: text('traffic_source').notNull().default('Direct'),
    deviceCategory: text('device_category').notNull().default('desktop'),
    region: text('region').notNull().default('Unknown'),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  },
  (table) => [
    index('analytics_sessions_last_seen_idx').on(table.lastSeenAt),
    index('analytics_sessions_started_at_idx').on(table.startedAt),
  ],
);

export const visitorEvents = pgTable(
  'visitor_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    visitorHash: text('anonymous_visitor_id').notNull(),
    sessionId: text('session_id').notNull(),
    eventType: text('event_type').notNull(), // 'page_view' | 'product_view' | 'category_view' | 'add_to_cart' | 'checkout_start' | 'purchase'
    path: text('page_path').notNull(),
    productId: integer('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    productSlug: text('product_slug'),
    categorySlug: text('category_slug'),
    revenuePaise: integer('revenue_paise').notNull().default(0),
    trafficSource: text('referrer').notNull().default('Direct'),
    deviceCategory: text('device_type').notNull().default('desktop'),
    region: text('region').notNull().default('Unknown'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('visitor_events_created_at_idx').on(table.createdAt),
    index('visitor_events_session_id_idx').on(table.sessionId),
    index('visitor_events_event_type_idx').on(table.eventType),
    index('visitor_events_product_id_idx').on(table.productId),
  ],
);

export const analyticsEvents = visitorEvents;

// ==========================================
// 21. admin_audit_logs
// ==========================================
export const adminAuditLogs = pgTable(
  'admin_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: integer('admin_id').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    adminUid: text('admin_uid').notNull(),
    adminEmail: text('admin_email').notNull(),
    adminName: text('admin_name').notNull(),
    adminRole: text('admin_role').notNull(),
    action: text('action').notNull(),
    resourceType: text('entity_type').notNull(),
    resourceId: text('entity_id').notNull().default(''),
    summary: text('summary').notNull(),
    metadata: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('admin_audit_logs_admin_id_idx').on(table.adminId),
    index('admin_audit_logs_entity_idx').on(table.resourceType, table.resourceId),
    index('admin_audit_logs_created_at_idx').on(table.createdAt),
  ],
);

export const auditLogs = adminAuditLogs;

// ==========================================
// 22. store_settings
// ==========================================
export const storeSettings = pgTable('store_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('setting_key').notNull().unique(),
  data: jsonb('setting_value').$type<StoreSettingsData>().notNull(),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// Supporting Domain Tables (CMS, Order Timeline, Requests, Support, Newsletter)
// ==========================================
export const cmsContent = pgTable('cms_content', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('key').notNull().unique(),
  data: jsonb('data').$type<StorefrontCmsData>().notNull(),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderRequests = pgTable(
  'order_requests',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    orderNumber: text('order_number').notNull(),
    requestType: text('request_type').notNull(), // 'cancellation' | 'return_refund'
    reason: text('reason').notNull(),
    details: text('details'),
    status: text('status').notNull().default('Submitted'),
    adminNote: text('admin_note'),
    resolvedBy: text('resolved_by'),
    resolvedAt: timestamp('resolved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('order_requests_order_id_idx').on(table.orderId)],
);

export const orderTimeline = pgTable(
  'order_timeline',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    orderNumber: text('order_number').notNull(),
    eventType: text('event_type').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    actor: text('actor').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('order_timeline_order_id_idx').on(table.orderId)],
);

export const orderEmailLogs = pgTable(
  'order_email_logs',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull(),
    recipientEmail: text('recipient_email').notNull(),
    subject: text('subject').notNull(),
    deliveryChannel: text('delivery_channel').notNull().default('logged'),
    sentAt: timestamp('sent_at').defaultNow().notNull(),
  },
  (table) => [index('order_email_logs_order_number_idx').on(table.orderNumber)],
);

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactInquiries = pgTable(
  'contact_inquiries',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('open'),
    adminReply: text('admin_reply'),
    repliedBy: text('replied_by'),
    repliedAt: timestamp('replied_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('contact_inquiries_status_idx').on(table.status)],
);

// ==========================================
// Drizzle ORM Relations
// ==========================================
export const usersRelations = relations(users, ({ many }) => ({
  addresses: many(addresses),
  carts: many(carts),
  orders: many(orders),
  reviews: many(reviews),
  wishlists: many(wishlists),
}));

export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(users, {
    fields: [addresses.userId],
    references: [users.id],
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  variants: many(productVariants),
  images: many(productImages),
  collectionLinks: many(collectionProducts),
  reviews: many(reviews),
}));

export const productVariantsRelations = relations(
  productVariants,
  ({ one }) => ({
    product: one(products, {
      fields: [productVariants.productId],
      references: [products.id],
    }),
  }),
);

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const collectionsRelations = relations(collections, ({ many }) => ({
  productLinks: many(collectionProducts),
}));

export const collectionProductsRelations = relations(
  collectionProducts,
  ({ one }) => ({
    collection: one(collections, {
      fields: [collectionProducts.collectionId],
      references: [collections.id],
    }),
    product: one(products, {
      fields: [collectionProducts.productId],
      references: [products.id],
    }),
  }),
);

export const matchingSetsRelations = relations(matchingSets, ({ one, many }) => ({
  product: one(products, {
    fields: [matchingSets.productId],
    references: [products.id],
  }),
  items: many(matchingSetItems),
}));

export const matchingSetItemsRelations = relations(
  matchingSetItems,
  ({ one }) => ({
    matchingSet: one(matchingSets, {
      fields: [matchingSetItems.matchingSetId],
      references: [matchingSets.id],
    }),
    product: one(products, {
      fields: [matchingSetItems.productId],
      references: [products.id],
    }),
  }),
);

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, {
    fields: [carts.userId],
    references: [users.id],
  }),
  items: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, {
    fields: [cartItems.cartId],
    references: [carts.id],
  }),
  product: one(products, {
    fields: [cartItems.productId],
    references: [products.id],
  }),
  variant: one(productVariants, {
    fields: [cartItems.productVariantId],
    references: [productVariants.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
  payments: many(payments),
  requests: many(orderRequests),
  timeline: many(orderTimeline),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
  variant: one(productVariants, {
    fields: [orderItems.productVariantId],
    references: [productVariants.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));

export const orderTimelineRelations = relations(orderTimeline, ({ one }) => ({
  order: one(orders, {
    fields: [orderTimeline.orderId],
    references: [orders.id],
  }),
}));
