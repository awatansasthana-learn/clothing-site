import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  addresses,
  analyticsEvents,
  cartItems,
  carts,
  categories,
  contactInquiries,
  coupons,
  inventoryLogs,
  newsletterSubscribers,
  orderEmailLogs,
  orderItems,
  orderRequests,
  orders,
  orderTimeline,
  payments,
  productReviews,
  products,
  productVariants,
  users,
  wishlistItems,
  type ProductComponentItem,
} from './schema.ts';
import { seedNormalizedDatabase } from './seed.ts';
import {
  calculateCartTotalsPaise,
  generateInvoiceNumber,
  generateOrderNumber,
  matchesPriceRangePaise,
  type AppliedCouponRule,
  type PriceRangeKey,
  type ShippingMethodKey,
} from '../utils/commerce.ts';
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayConfig,
  verifyRazorpayPaymentSignature,
} from '../lib/razorpay.ts';
import { hashPassword, verifyPassword } from '../lib/sessionAuth.ts';

let catalogSeedPromise: Promise<void> | null = null;

function resolveComponentPricePaise(
  product: typeof products.$inferSelect,
  purchaseMode: string,
  componentName: string,
): {
  unitPricePaise: number;
  originalUnitPricePaise: number | null;
  displayImage: string;
  displayLabel: string;
} {
  const canonicalSetPricePaise =
    product.pricePaise > 0 ? product.pricePaise : product.priceInr * 100;
  const canonicalSetOrigPaise =
    product.originalPricePaise && product.originalPricePaise > 0
      ? product.originalPricePaise
      : product.originalPriceInr
        ? product.originalPriceInr * 100
        : null;

  if (purchaseMode === 'individual' && componentName) {
    const components = (product.components || []) as ProductComponentItem[];
    const match = components.find((c) => c.name === componentName);
    if (match) {
      const compPaise =
        typeof match.individualPricePaise === 'number' &&
        match.individualPricePaise > 0
          ? match.individualPricePaise
          : canonicalSetPricePaise;
      return {
        unitPricePaise: compPaise,
        originalUnitPricePaise: null,
        displayImage: match.imageUrl || product.imageUrl,
        displayLabel: `${match.name} (Individual Piece)`,
      };
    }
  }

  return {
    unitPricePaise: canonicalSetPricePaise,
    originalUnitPricePaise: canonicalSetOrigPaise,
    displayImage: product.imageUrl,
    displayLabel: product.name,
  };
}

function normalizeProductRow(row: typeof products.$inferSelect) {
  const pricePaise = row.pricePaise > 0 ? row.pricePaise : row.priceInr * 100;
  const originalPricePaise =
    row.originalPricePaise && row.originalPricePaise > 0
      ? row.originalPricePaise
      : row.originalPriceInr
        ? row.originalPriceInr * 100
        : null;
  const components = ((row.components || []) as any[]).map((c) => ({
    ...c,
    individualPricePaise:
      typeof c.individualPricePaise === 'number' && c.individualPricePaise > 0
        ? c.individualPricePaise
        : typeof c.individualPriceInr === 'number'
          ? Math.round(c.individualPriceInr * 100)
          : 0,
    canBuyIndividually: c.canBuyIndividually !== false,
  }));

  return {
    ...row,
    pricePaise,
    originalPricePaise,
    priceInr: Math.round(pricePaise / 100),
    originalPriceInr:
      originalPricePaise != null ? Math.round(originalPricePaise / 100) : null,
    collectionSlugs:
      Array.isArray(row.collectionSlugs) && row.collectionSlugs.length > 0
        ? row.collectionSlugs
        : [row.collectionSlug],
    components,
  };
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (!catalogSeedPromise) {
    catalogSeedPromise = (async () => {
      try {
        await seedNormalizedDatabase();
      } catch (error) {
        catalogSeedPromise = null;
        console.error('Database seed failed:', error);
        throw error;
      }
    })();
  }
  return catalogSeedPromise;
}

async function resolveUserIdByUid(userUid?: string | null): Promise<number | null> {
  if (!userUid) return null;
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.uid, userUid))
    .limit(1);
  return rows[0]?.id ?? null;
}

async function ensureCartRecord(
  sessionToken: string,
  userUid?: string | null,
): Promise<{ id: string; userId: number | null }> {
  const userId = await resolveUserIdByUid(userUid);
  const existing = await db
    .select({ id: carts.id, userId: carts.userId })
    .from(carts)
    .where(eq(carts.guestSessionId, sessionToken))
    .limit(1);

  if (existing[0]) {
    if (userId && existing[0].userId !== userId) {
      await db
        .update(carts)
        .set({ userId, updatedAt: new Date() })
        .where(eq(carts.id, existing[0].id));
      return { id: existing[0].id, userId };
    }
    return existing[0];
  }

  const [created] = await db
    .insert(carts)
    .values({
      guestSessionId: sessionToken,
      userId,
    })
    .onConflictDoUpdate({
      target: carts.guestSessionId,
      set: {
        userId: userId ?? sql`${carts.userId}`,
        updatedAt: new Date(),
      },
    })
    .returning({ id: carts.id, userId: carts.userId });

  return created;
}

// ==========================================
// Customer Saved Addresses (`addresses` table)
// ==========================================
export async function listUserAddresses(userUid: string) {
  const userId = await resolveUserIdByUid(userUid);
  if (!userId) return [];
  return db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
}

export async function createUserAddress(
  userUid: string,
  payload: {
    name: string;
    mobile: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
    landmark?: string;
    isDefault?: boolean;
  },
) {
  const userId = await resolveUserIdByUid(userUid);
  if (!userId) {
    throw new Error('Customer account not found.');
  }

  return db.transaction(async (tx) => {
    if (payload.isDefault) {
      await tx
        .update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, userId));
    }
    const [created] = await tx
      .insert(addresses)
      .values({
        userId,
        name: payload.name.trim(),
        mobile: payload.mobile.trim(),
        addressLine: payload.addressLine.trim(),
        city: payload.city.trim(),
        state: payload.state.trim(),
        pincode: payload.pincode.trim(),
        landmark: payload.landmark?.trim() || '',
        isDefault: Boolean(payload.isDefault),
      })
      .returning();
    return created;
  });
}

export async function deleteUserAddress(userUid: string, addressId: string) {
  const userId = await resolveUserIdByUid(userUid);
  if (!userId) {
    throw new Error('Customer account not found.');
  }
  const deleted = await db
    .delete(addresses)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)))
    .returning({ id: addresses.id });
  return { deleted: deleted.length > 0 };
}


async function resolveProductVariantId(
  productId: number,
  selectedSize: string,
): Promise<string | null> {
  const exact = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(
      and(
        eq(productVariants.productId, productId),
        eq(productVariants.size, selectedSize),
      ),
    )
    .limit(1);
  if (exact[0]) return exact[0].id;

  const fallback = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.productId, productId))
    .limit(1);
  return fallback[0]?.id ?? null;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  authProvider: 'google' | 'email' = 'google',
  phone?: string | null,
) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const result = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        displayName: displayName ?? null,
        phone: phone ?? null,
        authProvider,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          displayName: displayName ?? undefined,
          phone: phone ?? undefined,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Could not synchronize user profile.', { cause: error });
  }
}

export async function registerEmailUser(params: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  guestToken?: string;
}) {
  const cleanEmail = params.email.trim().toLowerCase();
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, cleanEmail))
    .limit(1);

  if (existing[0]) {
    throw new Error(
      'An account with this email already exists. Please sign in instead.',
    );
  }

  const uid = `usr_${crypto.randomBytes(12).toString('hex')}`;
  const passwordHash = hashPassword(params.password);

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email: cleanEmail,
      displayName: params.name.trim(),
      phone: params.phone?.trim() || null,
      passwordHash,
      authProvider: 'email',
    })
    .returning();

  // Link guest orders placed with same email or guestToken
  await linkGuestActivityToUser({
    userUid: created.uid,
    userEmail: created.email,
    guestToken: params.guestToken,
  });

  return created;
}

export async function loginEmailUser(params: {
  email: string;
  password: string;
  guestToken?: string;
}) {
  const cleanEmail = params.email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, cleanEmail))
    .limit(1);

  const account = rows[0];
  if (!account || !account.passwordHash) {
    throw new Error('Invalid email address or password.');
  }

  const valid = verifyPassword(params.password, account.passwordHash);
  if (!valid) {
    throw new Error('Invalid email address or password.');
  }

  await linkGuestActivityToUser({
    userUid: account.uid,
    userEmail: account.email,
    guestToken: params.guestToken,
  });

  return account;
}

export async function linkGuestActivityToUser(params: {
  userUid: string;
  userEmail?: string;
  guestToken?: string;
}) {
  const userSessionKey = `uid_${params.userUid}`;

  if (params.guestToken && params.guestToken !== userSessionKey) {
    // Merge guest cart rows into user's cart session cleanly
    const guestCartRows = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.sessionToken, params.guestToken));

    for (const row of guestCartRows) {
      const existing = await db
        .select()
        .from(cartItems)
        .where(
          and(
            eq(cartItems.sessionToken, userSessionKey),
            eq(cartItems.productId, row.productId),
            eq(cartItems.purchaseMode, row.purchaseMode),
            eq(cartItems.componentName, row.componentName),
            eq(cartItems.selectedSize, row.selectedSize),
            eq(cartItems.selectedBangleSize, row.selectedBangleSize),
          ),
        )
        .limit(1);

      if (existing[0]) {
        await db
          .update(cartItems)
          .set({
            quantity: Math.min(20, existing[0].quantity + row.quantity),
            userUid: params.userUid,
            updatedAt: new Date(),
          })
          .where(eq(cartItems.id, existing[0].id));
        await db.delete(cartItems).where(eq(cartItems.id, row.id));
      } else {
        await db
          .update(cartItems)
          .set({
            sessionToken: userSessionKey,
            userUid: params.userUid,
            updatedAt: new Date(),
          })
          .where(eq(cartItems.id, row.id));
      }
    }

    // Merge guest wishlist
    const guestWishRows = await db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.sessionToken, params.guestToken));

    for (const w of guestWishRows) {
      await db
        .insert(wishlistItems)
        .values({
          sessionToken: userSessionKey,
          userUid: params.userUid,
          productId: w.productId,
        })
        .onConflictDoNothing();
    }

    // Link guest orders placed under this guestToken
    await db
      .update(orders)
      .set({ userUid: params.userUid })
      .where(
        and(
          eq(orders.sessionToken, params.guestToken),
          sql`${orders.userUid} IS NULL`,
        ),
      );
  }

  // Also link any guest orders matching the customer's verified email
  if (params.userEmail) {
    await db
      .update(orders)
      .set({ userUid: params.userUid })
      .where(
        and(
          eq(orders.customerEmail, params.userEmail.trim().toLowerCase()),
          sql`${orders.userUid} IS NULL`,
        ),
      );
  }
}

export async function mergeLocalGuestItemsIntoSession(params: {
  sessionToken: string;
  userUid?: string;
  items: Array<{
    productId: number;
    purchaseMode?: 'set' | 'individual';
    componentName?: string;
    selectedSize: string;
    selectedBangleSize?: string;
    quantity: number;
  }>;
}) {
  await ensureCatalogSeeded();
  for (const item of params.items) {
    try {
      await addToCart({
        sessionToken: params.sessionToken,
        userUid: params.userUid,
        productId: item.productId,
        purchaseMode: item.purchaseMode ?? 'set',
        componentName: item.componentName ?? '',
        selectedSize: item.selectedSize,
        selectedBangleSize: item.selectedBangleSize ?? '',
        quantity: Math.max(1, Math.min(10, item.quantity)),
      });
    } catch {
      // Skip unavailable or invalid local snapshot entries gracefully
    }
  }
  return getCart(params.sessionToken);
}

export async function claimGuestOrderAccount(params: {
  orderNumber: string;
  password: string;
  guestToken?: string;
}) {
  const cleanOrder = params.orderNumber.trim().toUpperCase();
  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, cleanOrder))
    .limit(1);

  const order = orderRows[0];
  if (!order) {
    throw new Error('Order not found.');
  }

  if (params.guestToken && order.sessionToken !== params.guestToken) {
    throw new Error('This order cannot be claimed from a different session.');
  }

  const createdUser = await registerEmailUser({
    name: order.customerName,
    email: order.customerEmail,
    phone: order.customerPhone,
    password: params.password,
    guestToken: params.guestToken ?? order.sessionToken,
  });

  await db
    .update(orders)
    .set({ userUid: createdUser.uid })
    .where(eq(orders.id, order.id));

  return createdUser;
}

export async function listCategories(kind?: 'set' | 'collection') {
  await ensureCatalogSeeded();
  if (kind) {
    return db
      .select()
      .from(categories)
      .where(eq(categories.kind, kind))
      .orderBy(asc(categories.displayOrder));
  }
  return db.select().from(categories).orderBy(asc(categories.displayOrder));
}

export interface ProductQueryFilters {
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

export async function listProducts(filters: ProductQueryFilters = {}) {
  await ensureCatalogSeeded();
  const conditions = [
    eq(products.isPublished, true),
    eq(products.isArchived, false),
  ];

  if (filters.setCategory && filters.setCategory !== 'all') {
    conditions.push(eq(products.setCategorySlug, filters.setCategory));
  }
  if (filters.collection && filters.collection !== 'all') {
    // Support products belonging to multiple collections (collection_slug OR collection_slugs jsonb array)
    const collectionCondition = or(
      eq(products.collectionSlug, filters.collection),
      sql`${products.collectionSlugs} @> ${JSON.stringify([filters.collection])}::jsonb`,
    );
    if (collectionCondition) {
      conditions.push(collectionCondition);
    }
  }
  if (filters.occasion && filters.occasion !== 'all') {
    conditions.push(eq(products.occasion, filters.occasion));
  }
  if (filters.newArrivals) {
    conditions.push(eq(products.isNewArrival, true));
  }
  if (filters.bestsellers) {
    conditions.push(eq(products.isBestseller, true));
  }
  if (filters.kurtiBanglePairs) {
    conditions.push(eq(products.isKurtiBanglePair, true));
  }
  if (filters.showroomChamber) {
    conditions.push(eq(products.showroomChamber, filters.showroomChamber));
  }
  if (filters.search && filters.search.trim().length > 0) {
    const term = `%${filters.search.trim()}%`;
    const searchCondition = or(
      ilike(products.name, term),
      ilike(products.subtitle, term),
      ilike(products.description, term),
      ilike(products.fabric, term),
      ilike(products.occasion, term),
      ilike(products.setCategorySlug, term),
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  let orderByClause = desc(products.isNewArrival);
  if (filters.sort === 'price-asc') {
    orderByClause = asc(products.pricePaise);
  } else if (filters.sort === 'price-desc') {
    orderByClause = desc(products.pricePaise);
  } else if (filters.sort === 'newest') {
    orderByClause = desc(products.id);
  }

  const rows =
    conditions.length > 0
      ? await db
          .select()
          .from(products)
          .where(and(...conditions))
          .orderBy(orderByClause, asc(products.id))
      : await db
          .select()
          .from(products)
          .orderBy(orderByClause, asc(products.id));

  const normalized = rows.map(normalizeProductRow);

  if (filters.priceRange && filters.priceRange !== 'all') {
    return normalized.filter((p) =>
      matchesPriceRangePaise(p.pricePaise, filters.priceRange!),
    );
  }

  return normalized;
}

export async function getProductWithDetailsBySlug(slug: string) {
  await ensureCatalogSeeded();
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);
  const raw = rows[0];
  if (!raw || !raw.isPublished || raw.isArchived) return null;

  const product = normalizeProductRow(raw);

  // Approved reviews from DB only
  const reviews = await db
    .select()
    .from(productReviews)
    .where(
      and(
        eq(productReviews.productId, product.id),
        eq(productReviews.moderationStatus, 'approved'),
      ),
    )
    .orderBy(desc(productReviews.createdAt));

  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
          ).toFixed(1),
        )
      : 5.0;

  // Similar products in same set category
  const sameCategory = await listProducts({
    setCategory: product.setCategorySlug,
  });
  const related = sameCategory.filter((p) => p.id !== product.id).slice(0, 4);

  // Complementary matching sets (e.g. pair a Kurti + Palazzo with Earrings + Bangles or Kurti + Bangles)
  const complementCategory =
    product.setCategorySlug === 'earrings-bangles'
      ? 'kurti-palazzo'
      : product.setCategorySlug === 'kurti-palazzo' ||
          product.setCategorySlug === 'kurti-palazzo-dupatta'
        ? 'earrings-bangles'
        : 'kurti-bangles';

  const complementRows = await listProducts({
    setCategory: complementCategory,
  });
  const matchingProducts = complementRows
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  return {
    product,
    related,
    matchingProducts,
    reviews,
    averageRating,
    reviewCount,
  };
}

export async function createProductReview(params: {
  productId: number;
  authorName: string;
  authorEmail?: string;
  rating: number;
  title: string;
  comment: string;
}) {
  await ensureCatalogSeeded();

  // Check if author has a prior order containing this product for verified badge
  let verifiedPurchase = false;
  if (params.authorEmail) {
    const cleanEmail = params.authorEmail.trim().toLowerCase();
    const prior = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(
        and(
          eq(orderItems.productId, params.productId),
          eq(orders.customerEmail, cleanEmail),
        ),
      )
      .limit(1);
    verifiedPurchase = Boolean(prior[0]);
  }

  const [created] = await db
    .insert(productReviews)
    .values({
      productId: params.productId,
      authorName: params.authorName.trim(),
      authorEmail: params.authorEmail?.trim().toLowerCase() || null,
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      title: params.title.trim(),
      comment: params.comment.trim(),
      verifiedPurchase,
    })
    .returning();

  return created;
}

export async function listActiveCoupons() {
  await ensureCatalogSeeded();
  const now = new Date();
  const rows = await db
    .select()
    .from(coupons)
    .where(eq(coupons.active, true))
    .orderBy(asc(coupons.minOrderPaise));
  return rows.filter(
    (c) =>
      (!c.expiresAt || c.expiresAt > now) &&
      (c.maxUses == null || c.usedCount < c.maxUses),
  );
}

export async function lookupCoupon(
  code?: string | null,
): Promise<AppliedCouponRule | null> {
  if (!code || !code.trim()) return null;
  await ensureCatalogSeeded();
  const cleanCode = code.trim().toUpperCase();
  const rows = await db
    .select()
    .from(coupons)
    .where(and(eq(coupons.code, cleanCode), eq(coupons.active, true)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.expiresAt && row.expiresAt < new Date()) return null;
  if (row.maxUses != null && row.usedCount >= row.maxUses) return null;
  return {
    code: row.code,
    description: row.description,
    discountType: row.discountType as 'percent' | 'flat_paise',
    discountValue: row.discountValue,
    minOrderPaise: row.minOrderPaise,
    maxDiscountPaise: row.maxDiscountPaise,
  };
}

export async function validateCouponForSession(
  sessionToken: string,
  code: string,
  shippingMethod: ShippingMethodKey = 'standard',
) {
  await ensureCatalogSeeded();
  const cleanCode = code.trim().toUpperCase();
  const rawRows = await db
    .select()
    .from(coupons)
    .where(and(eq(coupons.code, cleanCode), eq(coupons.active, true)))
    .limit(1);
  const rawCoupon = rawRows[0];
  if (!rawCoupon) {
    throw new Error('Coupon code not found or is inactive.');
  }
  if (rawCoupon.expiresAt && rawCoupon.expiresAt < new Date()) {
    throw new Error(`Coupon ${rawCoupon.code} has expired.`);
  }
  if (rawCoupon.maxUses != null && rawCoupon.usedCount >= rawCoupon.maxUses) {
    throw new Error(`Coupon ${rawCoupon.code} has reached its maximum redemptions.`);
  }

  const coupon: AppliedCouponRule = {
    code: rawCoupon.code,
    description: rawCoupon.description,
    discountType: rawCoupon.discountType as 'percent' | 'flat_paise',
    discountValue: rawCoupon.discountValue,
    minOrderPaise: rawCoupon.minOrderPaise,
    maxDiscountPaise: rawCoupon.maxDiscountPaise,
  };

  const cart = await getCart(sessionToken, {
    couponCode: coupon.code,
    shippingMethod,
  });

  if (rawCoupon.offerScope === 'category' && rawCoupon.applicableCategories.length > 0) {
    const eligible = cart.items.some((item) =>
      rawCoupon.applicableCategories.includes(item.product.setCategorySlug) ||
      item.product.collectionSlugs.some((c) => rawCoupon.applicableCategories.includes(c)),
    );
    if (!eligible) {
      throw new Error(
        `Coupon ${coupon.code} applies only to selected categories.`,
      );
    }
  }

  if (rawCoupon.offerScope === 'product' && rawCoupon.applicableProductIds.length > 0) {
    const eligible = cart.items.some((item) =>
      rawCoupon.applicableProductIds.includes(item.productId),
    );
    if (!eligible) {
      throw new Error(
        `Coupon ${coupon.code} applies only to selected matching sets.`,
      );
    }
  }

  if (rawCoupon.offerScope === 'bundle') {
    const hasSet = cart.items.some((item) => item.purchaseMode === 'set');
    if (!hasSet) {
      throw new Error(
        `Coupon ${coupon.code} applies to complete matching set bundles.`,
      );
    }
  }

  if (rawCoupon.offerScope === 'first_order') {
    const prior = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.sessionToken, sessionToken))
      .limit(1);
    if (prior[0]) {
      throw new Error(`Coupon ${coupon.code} is valid on first orders only.`);
    }
  }

  if (cart.totals.subtotalPaise < coupon.minOrderPaise) {
    const minInr = Math.round(coupon.minOrderPaise / 100);
    throw new Error(
      `Coupon ${coupon.code} requires a minimum subtotal of ₹${minInr.toLocaleString('en-IN')}.`,
    );
  }

  return { coupon, cart };
}

export async function getCart(
  sessionToken: string,
  options: {
    couponCode?: string | null;
    shippingMethod?: ShippingMethodKey;
  } = {},
) {
  await ensureCatalogSeeded();
  const rows = await db
    .select({
      id: cartItems.id,
      productId: cartItems.productId,
      purchaseMode: cartItems.purchaseMode,
      componentName: cartItems.componentName,
      selectedSize: cartItems.selectedSize,
      selectedBangleSize: cartItems.selectedBangleSize,
      quantity: cartItems.quantity,
      product: products,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.sessionToken, sessionToken))
    .orderBy(desc(cartItems.createdAt));

  const coupon = options.couponCode
    ? await lookupCoupon(options.couponCode)
    : null;

  const enrichedItems = rows.map((row) => {
    const normalizedProd = normalizeProductRow(row.product);
    const pricing = resolveComponentPricePaise(
      row.product,
      row.purchaseMode,
      row.componentName,
    );
    return {
      id: row.id,
      productId: row.productId,
      purchaseMode: (row.purchaseMode === 'individual'
        ? 'individual'
        : 'set') as 'set' | 'individual',
      componentName: row.componentName,
      displayName: pricing.displayLabel,
      displayImage: pricing.displayImage,
      selectedSize: row.selectedSize,
      selectedBangleSize: row.selectedBangleSize,
      quantity: row.quantity,
      unitPricePaise: pricing.unitPricePaise,
      originalUnitPricePaise: pricing.originalUnitPricePaise,
      inStock: row.product.stockCount >= row.quantity,
      availableStock: row.product.stockCount,
      product: normalizedProd,
    };
  });

  const inventoryIssues = enrichedItems
    .filter((i) => !i.inStock)
    .map((i) =>
      i.availableStock <= 0
        ? `${i.displayName} is currently out of stock.`
        : `Only ${i.availableStock} left for ${i.displayName} (you have ${i.quantity} in bag).`,
    );

  const totals = calculateCartTotalsPaise(
    enrichedItems.map((r) => ({
      unitPricePaise: r.unitPricePaise,
      originalUnitPricePaise: r.originalUnitPricePaise,
      quantity: r.quantity,
    })),
    {
      coupon,
      shippingMethod: options.shippingMethod ?? 'standard',
    },
  );

  return {
    items: enrichedItems,
    totals,
    appliedCoupon: totals.appliedCouponCode ? coupon : null,
    inventoryIssues,
  };
}

export async function addToCart(params: {
  sessionToken: string;
  userUid?: string;
  productId: number;
  purchaseMode?: 'set' | 'individual';
  componentName?: string;
  selectedSize: string;
  selectedBangleSize?: string;
  quantity: number;
  couponCode?: string | null;
}) {
  await ensureCatalogSeeded();
  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.id, params.productId))
    .limit(1);
  const product = productRows[0];
  if (!product) {
    throw new Error('Product not found.');
  }
  if (product.stockCount <= 0) {
    throw new Error('This creation is currently out of stock.');
  }

  const purchaseMode =
    params.purchaseMode === 'individual' && params.componentName
      ? 'individual'
      : 'set';
  const componentName =
    purchaseMode === 'individual' ? (params.componentName ?? '').trim() : '';
  const bangleSize = params.selectedBangleSize ?? '';

  const existing = await db
    .select()
    .from(cartItems)
    .where(
      and(
        eq(cartItems.sessionToken, params.sessionToken),
        eq(cartItems.productId, params.productId),
        eq(cartItems.purchaseMode, purchaseMode),
        eq(cartItems.componentName, componentName),
        eq(cartItems.selectedSize, params.selectedSize),
        eq(cartItems.selectedBangleSize, bangleSize),
      ),
    )
    .limit(1);

  const cartRecord = await ensureCartRecord(params.sessionToken, params.userUid);
  const productVariantId = await resolveProductVariantId(
    params.productId,
    params.selectedSize,
  );

  if (existing[0]) {
    const nextQty = Math.min(
      product.stockCount,
      existing[0].quantity + params.quantity,
    );
    await db
      .update(cartItems)
      .set({
        cartId: cartRecord.id,
        productVariantId: productVariantId ?? existing[0].productVariantId,
        quantity: nextQty,
        userUid: params.userUid ?? existing[0].userUid,
        updatedAt: new Date(),
      })
      .where(eq(cartItems.id, existing[0].id));
  } else {
    await db.insert(cartItems).values({
      cartId: cartRecord.id,
      sessionToken: params.sessionToken,
      userUid: params.userUid ?? null,
      productId: params.productId,
      productVariantId,
      purchaseMode,
      componentName,
      selectedSize: params.selectedSize,
      selectedBangleSize: bangleSize,
      quantity: Math.min(product.stockCount, params.quantity),
    });
  }

  return getCart(params.sessionToken, { couponCode: params.couponCode });
}

export async function updateCartItem(params: {
  sessionToken: string;
  cartItemId: number;
  quantity?: number;
  selectedSize?: string;
  selectedBangleSize?: string;
  couponCode?: string | null;
}) {
  const existingRows = await db
    .select()
    .from(cartItems)
    .where(
      and(
        eq(cartItems.id, params.cartItemId),
        eq(cartItems.sessionToken, params.sessionToken),
      ),
    )
    .limit(1);

  const row = existingRows[0];
  if (!row) {
    return getCart(params.sessionToken, { couponCode: params.couponCode });
  }

  if (params.quantity !== undefined && params.quantity <= 0) {
    await db.delete(cartItems).where(eq(cartItems.id, row.id));
    return getCart(params.sessionToken, { couponCode: params.couponCode });
  }

  const prodRows = await db
    .select({ stockCount: products.stockCount })
    .from(products)
    .where(eq(products.id, row.productId))
    .limit(1);
  const stock = prodRows[0]?.stockCount ?? 20;

  const nextQty =
    params.quantity !== undefined
      ? Math.min(stock, Math.max(1, params.quantity))
      : row.quantity;
  const nextSize = params.selectedSize ?? row.selectedSize;
  const nextBangle =
    params.selectedBangleSize !== undefined
      ? params.selectedBangleSize
      : row.selectedBangleSize;

  // Check if another cart row already has the target variant; if so, merge quantities
  if (nextSize !== row.selectedSize || nextBangle !== row.selectedBangleSize) {
    const conflict = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.sessionToken, params.sessionToken),
          eq(cartItems.productId, row.productId),
          eq(cartItems.purchaseMode, row.purchaseMode),
          eq(cartItems.componentName, row.componentName),
          eq(cartItems.selectedSize, nextSize),
          eq(cartItems.selectedBangleSize, nextBangle),
        ),
      )
      .limit(1);

    if (conflict[0] && conflict[0].id !== row.id) {
      await db
        .update(cartItems)
        .set({
          quantity: Math.min(stock, conflict[0].quantity + nextQty),
          updatedAt: new Date(),
        })
        .where(eq(cartItems.id, conflict[0].id));
      await db.delete(cartItems).where(eq(cartItems.id, row.id));
      return getCart(params.sessionToken, { couponCode: params.couponCode });
    }
  }

  await db
    .update(cartItems)
    .set({
      quantity: nextQty,
      selectedSize: nextSize,
      selectedBangleSize: nextBangle,
      updatedAt: new Date(),
    })
    .where(eq(cartItems.id, row.id));

  return getCart(params.sessionToken, { couponCode: params.couponCode });
}

export async function removeCartItem(
  sessionToken: string,
  cartItemId: number,
  couponCode?: string | null,
) {
  await db
    .delete(cartItems)
    .where(
      and(
        eq(cartItems.id, cartItemId),
        eq(cartItems.sessionToken, sessionToken),
      ),
    );
  return getCart(sessionToken, { couponCode });
}

export async function getWishlist(sessionToken: string) {
  await ensureCatalogSeeded();
  const rows = await db
    .select({
      id: wishlistItems.id,
      productId: wishlistItems.productId,
      createdAt: wishlistItems.createdAt,
      product: products,
    })
    .from(wishlistItems)
    .innerJoin(products, eq(wishlistItems.productId, products.id))
    .where(eq(wishlistItems.sessionToken, sessionToken))
    .orderBy(desc(wishlistItems.createdAt));

  return rows.map((r) => ({
    ...r,
    product: normalizeProductRow(r.product),
  }));
}

export async function toggleWishlistItem(
  sessionToken: string,
  productId: number,
  userUid?: string,
) {
  const existing = await db
    .select()
    .from(wishlistItems)
    .where(
      and(
        eq(wishlistItems.sessionToken, sessionToken),
        eq(wishlistItems.productId, productId),
      ),
    )
    .limit(1);

  let added = false;
  if (existing[0]) {
    await db.delete(wishlistItems).where(eq(wishlistItems.id, existing[0].id));
  } else {
    const userId = await resolveUserIdByUid(userUid);
    await db.insert(wishlistItems).values({
      userId,
      sessionToken,
      userUid: userUid ?? null,
      productId,
    });
    added = true;
  }

  const items = await getWishlist(sessionToken);
  return { added, items };
}

async function recordOrderConfirmationEmail(
  orderNumber: string,
  recipientEmail: string,
) {
  const subject = `Order Confirmation ${orderNumber} — Zari & Loom Atelier`;
  const hasSmtp = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS,
  );
  await db.insert(orderEmailLogs).values({
    orderNumber,
    recipientEmail,
    subject,
    deliveryChannel: hasSmtp ? 'smtp' : 'logged',
  });
  await db
    .update(orders)
    .set({ emailConfirmationSentAt: new Date() })
    .where(eq(orders.orderNumber, orderNumber));
}

export interface CheckoutOrderInput {
  sessionToken: string;
  userUid?: string;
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

/**
 * Step 5 (Razorpay): Validates live inventory, computes paise totals on the server,
 * calls Razorpay Orders API, and stores a Pending Payment order (NEVER marked paid yet).
 */
export async function initiateRazorpayOrderFromCart(
  params: CheckoutOrderInput,
) {
  const cfg = getRazorpayConfig();
  if (!cfg.configured) {
    throw new Error(
      'Razorpay test keys are not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets, or select Cash on Delivery.',
    );
  }

  const cart = await getCart(params.sessionToken, {
    couponCode: params.couponCode,
    shippingMethod: params.shippingMethod,
  });

  if (cart.items.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }
  if (cart.inventoryIssues.length > 0) {
    throw new Error(cart.inventoryIssues[0]);
  }

  const orderNumber = generateOrderNumber();
  const invoiceNumber = generateInvoiceNumber(orderNumber);
  const fullAddress = params.landmark?.trim()
    ? `${params.houseStreet.trim()}, Near ${params.landmark.trim()}`
    : params.houseStreet.trim();

  // Create Razorpay order on server with authoritative integer paise amount
  const rzpOrder = await createRazorpayOrder({
    amountPaise: cart.totals.totalPaise,
    receipt: orderNumber,
    notes: {
      orderNumber,
      customerEmail: params.customerEmail.trim().toLowerCase(),
      customerPhone: params.customerPhone.trim(),
    },
  });

  const resolvedUserId = await resolveUserIdByUid(params.userUid);

  const created = await db.transaction(async (tx) => {
    const cleanEmail = params.customerEmail.trim().toLowerCase();
    const cleanPhone = params.customerPhone.trim();

    const [orderRow] = await tx
      .insert(orders)
      .values({
        orderNumber,
        invoiceNumber,
        userId: resolvedUserId,
        sessionToken: params.sessionToken,
        userUid: params.userUid ?? null,
        guestEmail: resolvedUserId ? null : cleanEmail,
        guestMobile: resolvedUserId ? null : cleanPhone,
        customerName: params.customerName.trim(),
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        houseStreet: params.houseStreet.trim(),
        landmark: params.landmark?.trim() || '',
        shippingAddress: fullAddress,
        city: params.city.trim(),
        state: params.state.trim(),
        pincode: params.pincode.trim(),
        shippingMethod: params.shippingMethod,
        couponCode: cart.totals.appliedCouponCode,
        paymentMethod: 'Razorpay',
        paymentStatus: 'pending',
        razorpayOrderId: rzpOrder.id,
        subtotalPaise: cart.totals.subtotalPaise,
        savingsPaise: cart.totals.savingsPaise,
        couponDiscountPaise: cart.totals.couponDiscountPaise,
        shippingPaise: cart.totals.shippingPaise,
        totalPaise: cart.totals.totalPaise,
        subtotalInr: cart.totals.subtotalInr,
        savingsInr: cart.totals.savingsInr,
        shippingInr: cart.totals.shippingInr,
        totalInr: cart.totals.totalInr,
        status: 'Pending Payment',
        notes: params.notes?.trim() || null,
      })
      .returning();

    for (const item of cart.items) {
      const variantRow = await tx
        .select({ id: productVariants.id, colour: productVariants.colour })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, item.productId),
            eq(productVariants.size, item.selectedSize),
          ),
        )
        .limit(1);

      await tx.insert(orderItems).values({
        orderId: orderRow.id,
        productId: item.productId,
        productVariantId: variantRow[0]?.id ?? null,
        productName: item.displayName,
        productImage: item.displayImage,
        purchaseMode: item.purchaseMode,
        componentName: item.componentName,
        selectedSize: item.selectedSize,
        colour: variantRow[0]?.colour ?? item.product.colorName ?? '',
        selectedBangleSize: item.selectedBangleSize,
        unitPricePaise: item.unitPricePaise,
        originalUnitPricePaise: item.originalUnitPricePaise,
        unitPriceInr: Math.round(item.unitPricePaise / 100),
        originalPriceInr:
          item.originalUnitPricePaise != null
            ? Math.round(item.originalUnitPricePaise / 100)
            : null,
        quantity: item.quantity,
      });
    }

    await tx.insert(payments).values({
      orderId: orderRow.id,
      provider: 'razorpay',
      providerOrderId: rzpOrder.id,
      amount: cart.totals.totalPaise,
      status: 'pending',
    });

    return orderRow;
  });

  return {
    orderNumber: created.orderNumber,
    razorpayOrderId: rzpOrder.id,
    amountPaise: created.totalPaise,
    currency: 'INR' as const,
    keyId: cfg.keyId,
    isTestMode: cfg.isTestMode,
    prefill: {
      name: created.customerName,
      email: created.customerEmail,
      contact: created.customerPhone,
    },
  };
}

/**
 * Cryptographically verifies Razorpay signature AND confirms authoritative payment status
 * with Razorpay REST API before marking an order as paid and decrementing inventory.
 */
export async function verifyAndConfirmRazorpayPayment(params: {
  orderNumber: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  sessionToken: string;
}) {
  const sigOk = verifyRazorpayPaymentSignature({
    razorpayOrderId: params.razorpayOrderId,
    razorpayPaymentId: params.razorpayPaymentId,
    razorpaySignature: params.razorpaySignature,
  });

  if (!sigOk) {
    throw new Error('Payment signature verification failed.');
  }

  const orderRows = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderNumber, params.orderNumber.trim().toUpperCase()),
        eq(orders.razorpayOrderId, params.razorpayOrderId),
      ),
    )
    .limit(1);

  const order = orderRows[0];
  if (!order) {
    throw new Error('Matching order could not be found.');
  }

  // Idempotent return if webhook already marked this order paid
  if (order.paymentStatus === 'paid') {
    return getFullOrderById(order.id);
  }

  // Server-to-server confirmation from Razorpay Payments API (never trust client callback alone)
  const rzpPayment = await fetchRazorpayPayment(params.razorpayPaymentId);
  if (rzpPayment.order_id !== order.razorpayOrderId) {
    throw new Error('Payment does not match the order reference.');
  }
  if (rzpPayment.amount !== order.totalPaise) {
    throw new Error('Verified payment amount does not match the order total.');
  }
  if (rzpPayment.status !== 'captured' && rzpPayment.status !== 'authorized') {
    await db
      .update(orders)
      .set({
        paymentStatus: rzpPayment.status === 'failed' ? 'failed' : 'pending',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));
    throw new Error(
      `Payment is currently ${rzpPayment.status}. Order has not been marked paid.`,
    );
  }

  const finalPaymentStatus =
    rzpPayment.status === 'captured' ? 'paid' : 'authorized';

  await finalizePaidOrderTransaction({
    orderId: order.id,
    paymentId: params.razorpayPaymentId,
    signature: params.razorpaySignature,
    paymentStatus: finalPaymentStatus,
    methodDetail: rzpPayment.method || 'razorpay',
    sessionToken: order.sessionToken,
  });

  await recordOrderConfirmationEmail(order.orderNumber, order.customerEmail);
  return getFullOrderById(order.id);
}

async function finalizePaidOrderTransaction(params: {
  orderId: number;
  paymentId: string;
  signature?: string;
  paymentStatus: 'paid' | 'authorized';
  methodDetail?: string;
  sessionToken: string;
}) {
  await db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, params.orderId))
      .limit(1);
    const ord = existingRows[0];
    if (!ord) return;
    if (ord.paymentStatus === 'paid') return;

    const shouldDecrementStock =
      ord.paymentStatus === 'pending' || ord.paymentStatus === 'failed';

    await tx
      .update(orders)
      .set({
        paymentStatus: params.paymentStatus,
        razorpayPaymentId: params.paymentId,
        razorpaySignature: params.signature ?? ord.razorpaySignature,
        paymentMethodDetail: params.methodDetail ?? ord.paymentMethodDetail,
        status: 'Confirmed',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, ord.id));

    await tx
      .update(payments)
      .set({
        providerPaymentId: params.paymentId,
        status: params.paymentStatus,
        methodDetail: params.methodDetail ?? ord.paymentMethodDetail,
        updatedAt: new Date(),
      })
      .where(eq(payments.orderId, ord.id));

    if (shouldDecrementStock) {
      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, ord.id));

      for (const item of items) {
        const prodRows = await tx
          .select()
          .from(products)
          .where(eq(products.id, item.productId))
          .limit(1);
        const prod = prodRows[0];
        if (prod) {
          const prevStock = prod.stockCount;
          const nextStock = Math.max(0, prevStock - item.quantity);
          await tx
            .update(products)
            .set({ stockCount: nextStock })
            .where(eq(products.id, item.productId));

          if (item.productVariantId) {
            await tx
              .update(productVariants)
              .set({
                stockQuantity: sql`GREATEST(0, ${productVariants.stockQuantity} - ${item.quantity})`,
                updatedAt: new Date(),
              })
              .where(eq(productVariants.id, item.productVariantId));
          }

          await tx.insert(inventoryLogs).values({
            productId: prod.id,
            productVariantId: item.productVariantId ?? null,
            sku: prod.sku,
            productName: prod.name,
            previousStock: prevStock,
            newStock: nextStock,
            delta: nextStock - prevStock,
            reason: `Order Confirmed (${ord.orderNumber})`,
            adminEmail: 'system@zariandloom.in',
            adminName: 'Automated Checkout',
          });
        }
      }

      if (ord.couponCode) {
        await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.code, ord.couponCode));
      }

      await tx.insert(orderTimeline).values({
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        eventType: 'payment',
        title: 'Payment Verified & Order Confirmed',
        description: `Razorpay payment ${params.paymentId} verified (${params.methodDetail || 'online'}). Inventory reserved automatically.`,
        actor: 'System',
      });

      await tx.insert(analyticsEvents).values({
        sessionId: ord.sessionToken,
        visitorHash: ord.sessionToken.slice(0, 24),
        eventType: 'purchase',
        path: `/checkout`,
        revenuePaise: ord.totalPaise,
        trafficSource: 'Storefront',
        deviceCategory: 'desktop',
        region: ord.state || 'India',
      });

      await tx
        .delete(cartItems)
        .where(eq(cartItems.sessionToken, params.sessionToken));
    }
  });
}

/**
 * Synchronizes authoritative Razorpay webhook events (payment.captured, payment.failed, refund.processed).
 */
export async function syncRazorpayWebhookEvent(payload: any) {
  const eventType = String(payload?.event || '');
  const paymentEntity = payload?.payload?.payment?.entity;
  const refundEntity = payload?.payload?.refund?.entity;

  if (eventType === 'payment.captured' || eventType === 'payment.authorized') {
    const rzpOrderId = paymentEntity?.order_id;
    const rzpPaymentId = paymentEntity?.id;
    if (!rzpOrderId || !rzpPaymentId) return { handled: false };

    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.razorpayOrderId, rzpOrderId))
      .limit(1);
    const order = rows[0];
    if (!order) return { handled: false };

    await finalizePaidOrderTransaction({
      orderId: order.id,
      paymentId: rzpPaymentId,
      paymentStatus: eventType === 'payment.captured' ? 'paid' : 'authorized',
      methodDetail: paymentEntity?.method || 'razorpay',
      sessionToken: order.sessionToken,
    });

    if (!order.emailConfirmationSentAt) {
      await recordOrderConfirmationEmail(order.orderNumber, order.customerEmail);
    }
    return { handled: true, orderNumber: order.orderNumber };
  }

  if (eventType === 'payment.failed') {
    const rzpOrderId = paymentEntity?.order_id;
    if (!rzpOrderId) return { handled: false };
    await db
      .update(orders)
      .set({
        paymentStatus: 'failed',
        razorpayPaymentId: paymentEntity?.id ?? null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(orders.razorpayOrderId, rzpOrderId),
          sql`${orders.paymentStatus} != 'paid'`,
        ),
      );
    return { handled: true };
  }

  if (eventType === 'refund.processed' || eventType === 'payment.refunded') {
    const paymentId = refundEntity?.payment_id || paymentEntity?.id;
    if (!paymentId) return { handled: false };
    await db
      .update(orders)
      .set({
        paymentStatus: 'refunded',
        updatedAt: new Date(),
      })
      .where(eq(orders.razorpayPaymentId, paymentId));
    return { handled: true };
  }

  return { handled: false };
}

/**
 * Cash on Delivery checkout: validates inventory in an atomic transaction,
 * stores integer paise totals, sets payment_status = 'cod_pending' (never falsely 'paid').
 */
export async function createCodOrderFromCart(params: CheckoutOrderInput) {
  const coupon = params.couponCode
    ? await lookupCoupon(params.couponCode)
    : null;

  const createdOrderId = await db.transaction(async (tx) => {
    const cartRows = await tx
      .select({
        cartId: cartItems.id,
        productId: cartItems.productId,
        purchaseMode: cartItems.purchaseMode,
        componentName: cartItems.componentName,
        selectedSize: cartItems.selectedSize,
        selectedBangleSize: cartItems.selectedBangleSize,
        quantity: cartItems.quantity,
        product: products,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.sessionToken, params.sessionToken));

    if (cartRows.length === 0) {
      throw new Error('Your shopping bag is empty.');
    }

    const pricedRows = cartRows.map((row) => {
      if (row.product.stockCount < row.quantity) {
        throw new Error(
          `Only ${row.product.stockCount} remaining for ${row.product.name}.`,
        );
      }
      const pricing = resolveComponentPricePaise(
        row.product,
        row.purchaseMode,
        row.componentName,
      );
      return { row, pricing };
    });

    const totals = calculateCartTotalsPaise(
      pricedRows.map(({ row, pricing }) => ({
        unitPricePaise: pricing.unitPricePaise,
        originalUnitPricePaise: pricing.originalUnitPricePaise,
        quantity: row.quantity,
      })),
      {
        coupon,
        shippingMethod: params.shippingMethod,
      },
    );

    const orderNumber = generateOrderNumber();
    const invoiceNumber = generateInvoiceNumber(orderNumber);
    const fullAddress = params.landmark?.trim()
      ? `${params.houseStreet.trim()}, Near ${params.landmark.trim()}`
      : params.houseStreet.trim();

    const resolvedUserId = params.userUid
      ? (
          await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.uid, params.userUid))
            .limit(1)
        )[0]?.id ?? null
      : null;

    const cleanEmail = params.customerEmail.trim().toLowerCase();
    const cleanPhone = params.customerPhone.trim();

    const [createdOrder] = await tx
      .insert(orders)
      .values({
        orderNumber,
        invoiceNumber,
        userId: resolvedUserId,
        sessionToken: params.sessionToken,
        userUid: params.userUid ?? null,
        guestEmail: resolvedUserId ? null : cleanEmail,
        guestMobile: resolvedUserId ? null : cleanPhone,
        customerName: params.customerName.trim(),
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        houseStreet: params.houseStreet.trim(),
        landmark: params.landmark?.trim() || '',
        shippingAddress: fullAddress,
        city: params.city.trim(),
        state: params.state.trim(),
        pincode: params.pincode.trim(),
        shippingMethod: params.shippingMethod,
        couponCode: totals.appliedCouponCode,
        paymentMethod: 'Cash on Delivery',
        paymentStatus: 'cod_pending',
        subtotalPaise: totals.subtotalPaise,
        savingsPaise: totals.savingsPaise,
        couponDiscountPaise: totals.couponDiscountPaise,
        shippingPaise: totals.shippingPaise,
        totalPaise: totals.totalPaise,
        subtotalInr: totals.subtotalInr,
        savingsInr: totals.savingsInr,
        shippingInr: totals.shippingInr,
        totalInr: totals.totalInr,
        status: 'Confirmed',
        notes: params.notes?.trim() || null,
      })
      .returning();

    await tx.insert(payments).values({
      orderId: createdOrder.id,
      provider: 'cod',
      amount: totals.totalPaise,
      status: 'cod_pending',
      methodDetail: 'Cash on Delivery',
    });

    for (const { row, pricing } of pricedRows) {
      const variantRows = await tx
        .select({ id: productVariants.id, colour: productVariants.colour })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, row.productId),
            eq(productVariants.size, row.selectedSize),
          ),
        )
        .limit(1);
      const variantId = variantRows[0]?.id ?? null;

      await tx.insert(orderItems).values({
        orderId: createdOrder.id,
        productId: row.productId,
        productVariantId: variantId,
        productName: pricing.displayLabel,
        productImage: pricing.displayImage,
        purchaseMode: row.purchaseMode,
        componentName: row.componentName,
        selectedSize: row.selectedSize,
        colour: variantRows[0]?.colour ?? row.product.colorName ?? '',
        selectedBangleSize: row.selectedBangleSize,
        unitPricePaise: pricing.unitPricePaise,
        originalUnitPricePaise: pricing.originalUnitPricePaise,
        unitPriceInr: Math.round(pricing.unitPricePaise / 100),
        originalPriceInr:
          pricing.originalUnitPricePaise != null
            ? Math.round(pricing.originalUnitPricePaise / 100)
            : null,
        quantity: row.quantity,
      });

      const prevStock = row.product.stockCount;
      const nextStock = Math.max(0, prevStock - row.quantity);
      await tx
        .update(products)
        .set({ stockCount: nextStock })
        .where(eq(products.id, row.productId));

      if (variantId) {
        await tx
          .update(productVariants)
          .set({
            stockQuantity: sql`GREATEST(0, ${productVariants.stockQuantity} - ${row.quantity})`,
            updatedAt: new Date(),
          })
          .where(eq(productVariants.id, variantId));
      }

      await tx.insert(inventoryLogs).values({
        productId: row.productId,
        productVariantId: variantId,
        sku: row.product.sku,
        productName: row.product.name,
        previousStock: prevStock,
        newStock: nextStock,
        delta: nextStock - prevStock,
        reason: `Order Confirmed — COD (${createdOrder.orderNumber})`,
        adminEmail: 'system@zariandloom.in',
        adminName: 'Automated Checkout',
      });
    }

    if (createdOrder.couponCode) {
      await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.code, createdOrder.couponCode));
    }

    await tx.insert(orderTimeline).values({
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      eventType: 'created',
      title: 'COD Order Placed & Confirmed',
      description: `Customer ${createdOrder.customerName} placed a Cash on Delivery order. Inventory reserved automatically.`,
      actor: 'Customer',
    });

    await tx.insert(analyticsEvents).values({
      sessionId: params.sessionToken,
      visitorHash: params.sessionToken.slice(0, 24),
      eventType: 'purchase',
      path: `/checkout`,
      revenuePaise: createdOrder.totalPaise,
      trafficSource: 'Storefront',
      deviceCategory: 'desktop',
      region: createdOrder.state || 'India',
    });

    await tx
      .delete(cartItems)
      .where(eq(cartItems.sessionToken, params.sessionToken));

    return {
      id: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      email: createdOrder.customerEmail,
    };
  });

  await recordOrderConfirmationEmail(
    createdOrderId.orderNumber,
    createdOrderId.email,
  );
  return getFullOrderById(createdOrderId.id);
}

async function getFullOrderById(orderId: number) {
  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  const order = orderRows[0];
  if (!order) return null;

  const [items, requests] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db
      .select()
      .from(orderRequests)
      .where(eq(orderRequests.orderId, order.id))
      .orderBy(desc(orderRequests.createdAt)),
  ]);

  return {
    ...order,
    items,
    requests,
  };
}

export async function lookupOrder(orderNumber: string, contactHint?: string) {
  const cleanOrder = orderNumber.trim().toUpperCase();
  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, cleanOrder))
    .limit(1);

  const order = orderRows[0];
  if (!order) return null;

  if (contactHint && contactHint.trim().length > 0) {
    const hint = contactHint.trim().toLowerCase();
    const emailMatch = order.customerEmail.toLowerCase() === hint;
    const hintDigits = hint.replace(/\D/g, '');
    const phoneMatch =
      hintDigits.length >= 6 &&
      order.customerPhone.replace(/\D/g, '').endsWith(hintDigits);
    if (!emailMatch && !phoneMatch) {
      return null;
    }
  }

  return getFullOrderById(order.id);
}

export async function listOrdersForUserOrSession(params: {
  userUid?: string;
  userEmail?: string;
  sessionToken?: string;
}) {
  const conditions = [];
  if (params.userUid) {
    conditions.push(eq(orders.userUid, params.userUid));
  }
  if (params.userEmail) {
    conditions.push(eq(orders.customerEmail, params.userEmail.toLowerCase()));
  }
  if (params.sessionToken) {
    conditions.push(eq(orders.sessionToken, params.sessionToken));
  }

  if (conditions.length === 0) return [];

  const orderRows = await db
    .select()
    .from(orders)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions))
    .orderBy(desc(orders.createdAt))
    .limit(25);

  const results = [];
  for (const order of orderRows) {
    const full = await getFullOrderById(order.id);
    if (full) results.push(full);
  }
  return results;
}

export async function createOrderServiceRequest(params: {
  orderNumber: string;
  requestType: 'cancellation' | 'return_refund';
  reason: string;
  details?: string;
  userUid?: string;
  sessionToken?: string;
  contactHint?: string;
}) {
  const cleanOrder = params.orderNumber.trim().toUpperCase();
  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, cleanOrder))
    .limit(1);

  const order = orderRows[0];
  if (!order) {
    throw new Error('Order not found.');
  }

  // Verify ownership or matching contact
  const ownsByUid = Boolean(params.userUid && order.userUid === params.userUid);
  const ownsBySession = Boolean(
    params.sessionToken && order.sessionToken === params.sessionToken,
  );
  let ownsByContact = false;
  if (params.contactHint && params.contactHint.trim()) {
    const hint = params.contactHint.trim().toLowerCase();
    const digits = hint.replace(/\D/g, '');
    ownsByContact =
      order.customerEmail.toLowerCase() === hint ||
      (digits.length >= 6 &&
        order.customerPhone.replace(/\D/g, '').endsWith(digits));
  }

  if (!ownsByUid && !ownsBySession && !ownsByContact) {
    throw new Error(
      'Please sign in or enter the email/phone used on this order to submit a request.',
    );
  }

  const [created] = await db
    .insert(orderRequests)
    .values({
      orderId: order.id,
      orderNumber: order.orderNumber,
      requestType: params.requestType,
      reason: params.reason.trim(),
      details: params.details?.trim() || null,
      status: 'Submitted',
    })
    .returning();

  const nextOrderStatus =
    params.requestType === 'cancellation'
      ? 'Cancellation Requested'
      : 'Return Requested';

  await db
    .update(orders)
    .set({
      status: nextOrderStatus,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id));

  const updatedOrder = await getFullOrderById(order.id);
  return { request: created, order: updatedOrder };
}

export async function subscribeNewsletter(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  const existing = await db
    .select()
    .from(newsletterSubscribers)
    .where(eq(newsletterSubscribers.email, cleanEmail))
    .limit(1);

  if (existing[0]) {
    return { alreadySubscribed: true, email: cleanEmail };
  }

  await db.insert(newsletterSubscribers).values({ email: cleanEmail });
  return { alreadySubscribed: false, email: cleanEmail };
}

export async function submitContactInquiry(params: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}) {
  const [created] = await db
    .insert(contactInquiries)
    .values({
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      phone: params.phone?.trim() || null,
      subject: params.subject.trim(),
      message: params.message.trim(),
    })
    .returning();
  return created;
}
