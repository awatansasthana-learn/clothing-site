import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminUsers,
  analyticsEvents,
  analyticsSessions,
  auditLogs,
  categories,
  cmsContent,
  contactInquiries,
  coupons,
  inventoryLogs,
  orderItems,
  orderRequests,
  orders,
  orderTimeline,
  payments,
  productImages,
  productReviews,
  products,
  productVariants,
  storeSettings,
  users,
  type AdminRole,
  type ProductColorVariant,
  type ProductComponentItem,
  type StorefrontCmsData,
  type StoreSettingsData,
} from './schema.ts';
import { ensureCatalogSeeded } from './repository.ts';
import { hashPassword, verifyPassword } from '../lib/sessionAuth.ts';
import {
  ADMIN_ROLE_PERMISSIONS,
  getConfiguredOwnerEmail,
  signAdminToken,
} from '../lib/adminAuth.ts';

// ==========================================
// Defaults for CMS & Store Settings
// ==========================================
export const DEFAULT_STOREFRONT_CMS: StorefrontCmsData = {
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

export const DEFAULT_STORE_SETTINGS: StoreSettingsData = {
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

export interface AdminActor {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
}

// ==========================================
// Audit Logging
// ==========================================
export async function recordAuditLog(params: {
  actor: AdminActor;
  action: string;
  resourceType: string;
  resourceId?: string | number;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  await db.insert(auditLogs).values({
    adminId: params.actor.id > 0 ? params.actor.id : null,
    adminUid: params.actor.uid,
    adminEmail: params.actor.email,
    adminName: params.actor.name,
    adminRole: params.actor.role,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId != null ? String(params.resourceId) : '',
    summary: params.summary,
    metadata: params.metadata ?? {},
    ipAddress: params.ipAddress ?? '',
  });
}

export async function listAuditLogs(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, params.pageSize ?? 25));
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.search && params.search.trim()) {
    const term = `%${params.search.trim()}%`;
    conditions.push(
      or(
        ilike(auditLogs.adminEmail, term),
        ilike(auditLogs.action, term),
        ilike(auditLogs.resourceType, term),
        ilike(auditLogs.summary, term),
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(whereClause),
  ]);

  return {
    logs: rows,
    total: totalRows[0]?.count ?? 0,
    page,
    pageSize,
  };
}

// ==========================================
// Admin Authentication, One-Time Bootstrap & RBAC Accounts
// ==========================================
export async function getAdminBootstrapStatus() {
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(adminUsers);
  const adminCount = countRows[0]?.count ?? 0;
  return {
    needsBootstrap: adminCount === 0,
    requiresPasscode: Boolean((process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim()),
    suggestedOwnerEmail: getConfiguredOwnerEmail(),
  };
}

export async function bootstrapFirstSuperAdmin(params: {
  name: string;
  email: string;
  password: string;
  passcode?: string;
}) {
  const configuredPasscode = (process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim();
  if (configuredPasscode) {
    const provided = (params.passcode || '').trim();
    const expectedBuf = Buffer.from(configuredPasscode, 'utf8');
    const providedBuf = Buffer.from(provided, 'utf8');
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      throw new Error('Invalid bootstrap passcode.');
    }
  }

  const created = await db.transaction(async (tx) => {
    const countRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(adminUsers);
    if ((countRows[0]?.count ?? 0) > 0) {
      throw new Error(
        'Super Admin setup is already complete. Please sign in with an authorized admin account.',
      );
    }

    const uid = `adm_${crypto.randomBytes(12).toString('hex')}`;
    const cleanEmail = params.email.trim().toLowerCase();
    const passwordHash = hashPassword(params.password);

    const [row] = await tx
      .insert(adminUsers)
      .values({
        uid,
        email: cleanEmail,
        name: params.name.trim(),
        role: 'super_admin',
        passwordHash,
        isActive: true,
        lastLoginAt: new Date(),
        createdBy: 'initial_bootstrap',
      })
      .returning();

    return row;
  });

  const token = signAdminToken({
    uid: created.uid,
    email: created.email,
    name: created.name,
    role: created.role,
  });

  await recordAuditLog({
    actor: {
      id: created.id,
      uid: created.uid,
      email: created.email,
      name: created.name,
      role: created.role,
    },
    action: 'admin.bootstrap',
    resourceType: 'admin_user',
    resourceId: created.id,
    summary: `Initial Super Admin account claimed by ${created.email}`,
  });

  return {
    token,
    admin: {
      id: created.id,
      uid: created.uid,
      email: created.email,
      name: created.name,
      role: created.role,
      permissions: ADMIN_ROLE_PERMISSIONS[created.role],
    },
  };
}

export async function loginAdminWithPassword(params: {
  email: string;
  password: string;
}) {
  const cleanEmail = params.email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, cleanEmail))
    .limit(1);

  const account = rows[0];
  if (!account || !account.passwordHash) {
    throw new Error('Invalid administrator email or password.');
  }
  if (!account.isActive) {
    throw new Error('This administrator account has been deactivated.');
  }

  const valid = verifyPassword(params.password, account.passwordHash);
  if (!valid) {
    throw new Error('Invalid administrator email or password.');
  }

  await db
    .update(adminUsers)
    .set({ lastLoginAt: new Date() })
    .where(eq(adminUsers.id, account.id));

  const token = signAdminToken({
    uid: account.uid,
    email: account.email,
    name: account.name,
    role: account.role,
  });

  await recordAuditLog({
    actor: {
      id: account.id,
      uid: account.uid,
      email: account.email,
      name: account.name,
      role: account.role,
    },
    action: 'admin.login',
    resourceType: 'session',
    summary: `Admin signed in (${account.email})`,
  });

  return {
    token,
    admin: {
      id: account.id,
      uid: account.uid,
      email: account.email,
      name: account.name,
      role: account.role,
      permissions: ADMIN_ROLE_PERMISSIONS[account.role],
    },
  };
}

export async function listAdminAccounts() {
  const rows = await db
    .select({
      id: adminUsers.id,
      uid: adminUsers.uid,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdBy: adminUsers.createdBy,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.id));
  return rows;
}

export async function createAdminAccount(
  actor: AdminActor,
  params: {
    name: string;
    email: string;
    role: AdminRole;
    password: string;
  },
) {
  const cleanEmail = params.email.trim().toLowerCase();
  const existing = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, cleanEmail))
    .limit(1);
  if (existing[0]) {
    throw new Error('An admin account with this email already exists.');
  }

  const uid = `adm_${crypto.randomBytes(12).toString('hex')}`;
  const passwordHash = hashPassword(params.password);
  const [created] = await db
    .insert(adminUsers)
    .values({
      uid,
      email: cleanEmail,
      name: params.name.trim(),
      role: params.role,
      passwordHash,
      isActive: true,
      createdBy: actor.email,
    })
    .returning({
      id: adminUsers.id,
      uid: adminUsers.uid,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdBy: adminUsers.createdBy,
      createdAt: adminUsers.createdAt,
    });

  await recordAuditLog({
    actor,
    action: 'admin_user.create',
    resourceType: 'admin_user',
    resourceId: created.id,
    summary: `Created ${created.role} account for ${created.email}`,
  });

  return created;
}

export async function updateAdminAccount(
  actor: AdminActor,
  targetId: number,
  updates: {
    name?: string;
    role?: AdminRole;
    isActive?: boolean;
    password?: string;
  },
) {
  const existingRows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.id, targetId))
    .limit(1);
  const target = existingRows[0];
  if (!target) {
    throw new Error('Admin account not found.');
  }
  if (target.id === actor.id && updates.isActive === false) {
    throw new Error('You cannot deactivate your own active Super Admin account.');
  }
  if (target.id === actor.id && updates.role && updates.role !== 'super_admin') {
    throw new Error('You cannot downgrade your own Super Admin role.');
  }

  const patch: Record<string, unknown> = {};
  if (updates.name?.trim()) patch.name = updates.name.trim();
  if (updates.role) patch.role = updates.role;
  if (typeof updates.isActive === 'boolean') patch.isActive = updates.isActive;
  if (updates.password && updates.password.length >= 8) {
    patch.passwordHash = hashPassword(updates.password);
  }

  const [updated] = await db
    .update(adminUsers)
    .set(patch)
    .where(eq(adminUsers.id, targetId))
    .returning({
      id: adminUsers.id,
      uid: adminUsers.uid,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdBy: adminUsers.createdBy,
      createdAt: adminUsers.createdAt,
    });

  await recordAuditLog({
    actor,
    action: 'admin_user.update',
    resourceType: 'admin_user',
    resourceId: updated.id,
    summary: `Updated admin ${updated.email} (role=${updated.role}, active=${updated.isActive})`,
  });

  return updated;
}

// ==========================================
// First-Party Analytics Ingestion & Real DB Computation
// ==========================================
export async function recordAnalyticsEvent(params: {
  sessionId: string;
  visitorHash: string;
  eventType:
    | 'page_view'
    | 'product_view'
    | 'category_view'
    | 'add_to_cart'
    | 'checkout_start'
    | 'purchase'
    | 'heartbeat';
  path: string;
  productId?: number;
  productSlug?: string;
  categorySlug?: string;
  revenuePaise?: number;
  trafficSource?: string;
  deviceCategory?: 'desktop' | 'mobile' | 'tablet';
  region?: string;
  durationSeconds?: number;
}) {
  const settings = await getStoreSettings();
  if (!settings.analyticsEnabled) {
    return { recorded: false, reason: 'disabled' };
  }

  const now = new Date();
  const cleanSource = (params.trafficSource || 'Direct').slice(0, 80);
  const cleanDevice = params.deviceCategory || 'desktop';
  const cleanRegion = (params.region || 'Unknown').slice(0, 80);
  const cleanPath = (params.path || '/').slice(0, 240);

  // Upsert session (updating lastSeenAt & durationSeconds)
  const existingSess = await db
    .select()
    .from(analyticsSessions)
    .where(eq(analyticsSessions.sessionId, params.sessionId))
    .limit(1);

  if (existingSess[0]) {
    const computedDuration = Math.max(
      existingSess[0].durationSeconds,
      params.durationSeconds ??
        Math.round((now.getTime() - existingSess[0].startedAt.getTime()) / 1000),
    );
    await db
      .update(analyticsSessions)
      .set({
        lastSeenAt: now,
        durationSeconds: Math.min(86400, computedDuration),
      })
      .where(eq(analyticsSessions.id, existingSess[0].id));
  } else {
    await db
      .insert(analyticsSessions)
      .values({
        sessionId: params.sessionId,
        visitorHash: params.visitorHash,
        landingPage: cleanPath,
        trafficSource: cleanSource,
        deviceCategory: cleanDevice,
        region: cleanRegion,
        durationSeconds: Math.max(0, params.durationSeconds ?? 0),
        startedAt: now,
        lastSeenAt: now,
      })
      .onConflictDoNothing({ target: analyticsSessions.sessionId });
  }

  if (params.eventType !== 'heartbeat') {
    await db.insert(analyticsEvents).values({
      sessionId: params.sessionId,
      visitorHash: params.visitorHash,
      eventType: params.eventType,
      path: cleanPath,
      productId: params.productId ?? null,
      productSlug: params.productSlug ?? null,
      categorySlug: params.categorySlug ?? null,
      revenuePaise: Math.max(0, Math.round(params.revenuePaise ?? 0)),
      trafficSource: cleanSource,
      deviceCategory: cleanDevice,
      region: cleanRegion,
    });
  }

  return { recorded: true };
}

function parseDateWindow(fromStr?: string, toStr?: string): {
  from: Date;
  to: Date;
} {
  const now = new Date();
  const to = toStr ? new Date(toStr) : now;
  const safeTo = Number.isNaN(to.getTime()) ? now : to;
  // Set end of day if date-only string provided
  if (toStr && /^\d{4}-\d{2}-\d{2}$/.test(toStr.trim())) {
    safeTo.setHours(23, 59, 59, 999);
  }
  const defaultFrom = new Date(safeTo.getTime() - 29 * 24 * 60 * 60 * 1000);
  defaultFrom.setHours(0, 0, 0, 0);
  const from = fromStr ? new Date(fromStr) : defaultFrom;
  const safeFrom = Number.isNaN(from.getTime()) ? defaultFrom : from;
  if (fromStr && /^\d{4}-\d{2}-\d{2}$/.test(fromStr.trim())) {
    safeFrom.setHours(0, 0, 0, 0);
  }
  return { from: safeFrom, to: safeTo };
}

function bucketDateKey(
  date: Date,
  granularity: 'day' | 'week' | 'month',
): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (granularity === 'month') return `${y}-${m}`;
  if (granularity === 'week') {
    const temp = new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate()));
    const dayNum = temp.getUTCDay() || 7;
    temp.setUTCDate(temp.getUTCDate() - dayNum + 1);
    const wy = temp.getUTCFullYear();
    const wm = String(temp.getUTCMonth() + 1).padStart(2, '0');
    const wd = String(temp.getUTCDate()).padStart(2, '0');
    return `${wy}-${wm}-${wd}`;
  }
  return `${y}-${m}-${d}`;
}

export async function getDashboardOverview(params: {
  from?: string;
  to?: string;
  granularity?: 'day' | 'week' | 'month';
}) {
  await ensureCatalogSeeded();
  const { from, to } = parseDateWindow(params.from, params.to);
  const granularity = params.granularity || 'day';

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);

  const [
    allOrderRows,
    allOrderItemRows,
    allProductRows,
    allCategoryRows,
    sessionRows,
    eventRows,
    onlineRows,
    settings,
  ] = await Promise.all([
    db.select().from(orders).orderBy(desc(orders.createdAt)),
    db.select().from(orderItems),
    db.select().from(products),
    db.select().from(categories),
    db
      .select()
      .from(analyticsSessions)
      .where(
        and(
          gte(analyticsSessions.startedAt, from),
          lte(analyticsSessions.startedAt, to),
        ),
      ),
    db
      .select()
      .from(analyticsEvents)
      .where(
        and(
          gte(analyticsEvents.createdAt, from),
          lte(analyticsEvents.createdAt, to),
        ),
      ),
    db
      .select({ count: sql<number>`count(DISTINCT ${analyticsSessions.sessionId})::int` })
      .from(analyticsSessions)
      .where(gte(analyticsSessions.lastSeenAt, fiveMinAgo)),
    getStoreSettings(),
  ]);

  const rangeOrders = allOrderRows.filter(
    (o) => o.createdAt >= from && o.createdAt <= to,
  );
  const todayOrders = allOrderRows.filter((o) => o.createdAt >= startOfToday);

  const isRevenueOrder = (o: typeof orders.$inferSelect) =>
    o.status !== 'Cancelled' &&
    o.status !== 'Refunded' &&
    o.paymentStatus !== 'failed' &&
    o.paymentStatus !== 'refunded';

  const totalRevenuePaise = rangeOrders
    .filter(isRevenueOrder)
    .reduce((sum, o) => sum + o.totalPaise, 0);

  const todayRevenuePaise = todayOrders
    .filter(isRevenueOrder)
    .reduce((sum, o) => sum + o.totalPaise, 0);

  const pendingPaymentsCount = rangeOrders.filter(
    (o) =>
      o.paymentStatus === 'pending' ||
      o.paymentStatus === 'cod_pending' ||
      o.status === 'Pending Payment',
  ).length;

  const completedOrdersCount = rangeOrders.filter(
    (o) => o.status === 'Delivered' || o.paymentStatus === 'paid',
  ).length;

  const cancelledOrdersCount = rangeOrders.filter(
    (o) => o.status === 'Cancelled' || o.status === 'Refunded',
  ).length;

  const activeProducts = allProductRows.filter((p) => !p.isArchived);
  const lowStockProducts = activeProducts.filter(
    (p) => p.stockCount > 0 && p.stockCount <= p.lowStockThreshold,
  );
  const outOfStockProducts = activeProducts.filter((p) => p.stockCount <= 0);

  const uniqueVisitorSet = new Set(sessionRows.map((s) => s.visitorHash));
  const totalVisitors = sessionRows.length;
  const uniqueVisitors = uniqueVisitorSet.size;
  const onlineNow = settings.analyticsEnabled ? (onlineRows[0]?.count ?? 0) : 0;

  // Map orderId -> order for range filtering of order items
  const rangeOrderMap = new Map(rangeOrders.map((o) => [o.id, o]));
  const productMap = new Map(allProductRows.map((p) => [p.id, p]));
  const categoryNameMap = new Map(allCategoryRows.map((c) => [c.slug, c.name]));

  // Top-performing products & bestselling categories from REAL order_items
  const prodPerfMap = new Map<
    number,
    {
      productId: number;
      name: string;
      sku: string;
      categorySlug: string;
      unitsSold: number;
      revenuePaise: number;
      stockCount: number;
      imageUrl: string;
    }
  >();
  const catSalesMap = new Map<
    string,
    { categorySlug: string; categoryName: string; unitsSold: number; revenuePaise: number }
  >();

  for (const item of allOrderItemRows) {
    const ord = rangeOrderMap.get(item.orderId);
    if (!ord || !isRevenueOrder(ord)) continue;
    const prod = productMap.get(item.productId);
    const lineRev = item.unitPricePaise * item.quantity;

    const existingProd = prodPerfMap.get(item.productId) || {
      productId: item.productId,
      name: prod?.name || item.productName,
      sku: prod?.sku || 'N/A',
      categorySlug: prod?.setCategorySlug || 'unknown',
      unitsSold: 0,
      revenuePaise: 0,
      stockCount: prod?.stockCount ?? 0,
      imageUrl: prod?.imageUrl || item.productImage,
    };
    existingProd.unitsSold += item.quantity;
    existingProd.revenuePaise += lineRev;
    prodPerfMap.set(item.productId, existingProd);

    const catSlug = prod?.setCategorySlug || 'other';
    const existingCat = catSalesMap.get(catSlug) || {
      categorySlug: catSlug,
      categoryName: categoryNameMap.get(catSlug) || catSlug,
      unitsSold: 0,
      revenuePaise: 0,
    };
    existingCat.unitsSold += item.quantity;
    existingCat.revenuePaise += lineRev;
    catSalesMap.set(catSlug, existingCat);
  }

  const topProducts = Array.from(prodPerfMap.values())
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, 8);

  const bestsellingCategories = Array.from(catSalesMap.values()).sort(
    (a, b) => b.revenuePaise - a.revenuePaise,
  );

  // Time series buckets (Visitors, Revenue, Orders)
  const bucketMap = new Map<
    string,
    {
      bucket: string;
      visitors: number;
      uniqueVisitorHashes: Set<string>;
      orders: number;
      revenuePaise: number;
    }
  >();

  // Pre-seed date buckets when granularity === 'day' and window <= 62 days so charts show clean continuous dates
  const daySpan = Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
  if (granularity === 'day' && daySpan <= 62) {
    for (let i = 0; i <= daySpan; i++) {
      const d = new Date(from.getTime() + i * 24 * 60 * 60 * 1000);
      if (d > to) break;
      const key = bucketDateKey(d, 'day');
      if (!bucketMap.has(key)) {
        bucketMap.set(key, {
          bucket: key,
          visitors: 0,
          uniqueVisitorHashes: new Set(),
          orders: 0,
          revenuePaise: 0,
        });
      }
    }
  }

  for (const s of sessionRows) {
    const key = bucketDateKey(s.startedAt, granularity);
    const entry = bucketMap.get(key) || {
      bucket: key,
      visitors: 0,
      uniqueVisitorHashes: new Set(),
      orders: 0,
      revenuePaise: 0,
    };
    entry.visitors += 1;
    entry.uniqueVisitorHashes.add(s.visitorHash);
    bucketMap.set(key, entry);
  }

  for (const o of rangeOrders) {
    const key = bucketDateKey(o.createdAt, granularity);
    const entry = bucketMap.get(key) || {
      bucket: key,
      visitors: 0,
      uniqueVisitorHashes: new Set(),
      orders: 0,
      revenuePaise: 0,
    };
    entry.orders += 1;
    if (isRevenueOrder(o)) {
      entry.revenuePaise += o.totalPaise;
    }
    bucketMap.set(key, entry);
  }

  const timeSeries = Array.from(bucketMap.values())
    .sort((a, b) => a.bucket.localeCompare(b.bucket))
    .map((b) => ({
      bucket: b.bucket,
      visitors: b.visitors,
      uniqueVisitors: b.uniqueVisitorHashes.size,
      orders: b.orders,
      revenueInr: Math.round(b.revenuePaise / 100),
      revenuePaise: b.revenuePaise,
    }));

  // Conversion funnel from real events & orders
  const pageViews = eventRows.filter((e) => e.eventType === 'page_view').length;
  const productViews = eventRows.filter((e) => e.eventType === 'product_view').length;
  const addToCartEvents = eventRows.filter((e) => e.eventType === 'add_to_cart').length;
  const checkoutStarts = eventRows.filter((e) => e.eventType === 'checkout_start').length;
  const completedPurchases = rangeOrders.filter(isRevenueOrder).length;
  const conversionRatePercent =
    totalVisitors > 0
      ? Number(((completedPurchases / totalVisitors) * 100).toFixed(2))
      : 0;

  return {
    dateRange: {
      from: from.toISOString(),
      to: to.toISOString(),
      granularity,
    },
    analyticsEnabled: settings.analyticsEnabled,
    kpis: {
      totalVisitors,
      uniqueVisitors,
      visitorsOnlineNow: onlineNow,
      totalOrders: rangeOrders.length,
      todayOrders: todayOrders.length,
      totalRevenuePaise,
      todayRevenuePaise,
      pendingPayments: pendingPaymentsCount,
      completedOrders: completedOrdersCount,
      cancelledOrders: cancelledOrdersCount,
      totalProducts: activeProducts.length,
      lowStockProducts: lowStockProducts.length,
      outOfStockProducts: outOfStockProducts.length,
      conversionRatePercent,
    },
    charts: {
      timeSeries,
      bestsellingCategories: bestsellingCategories.map((c) => ({
        ...c,
        revenueInr: Math.round(c.revenuePaise / 100),
      })),
      conversionFunnel: [
        { stage: 'Page Views', count: pageViews },
        { stage: 'Product Views', count: productViews },
        { stage: 'Add to Cart', count: addToCartEvents },
        { stage: 'Checkout Started', count: checkoutStarts },
        { stage: 'Orders Placed', count: completedPurchases },
      ],
    },
    topProducts,
    lowStockList: lowStockProducts.slice(0, 6).map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      stockCount: p.stockCount,
      lowStockThreshold: p.lowStockThreshold,
    })),
    outOfStockList: outOfStockProducts.slice(0, 6).map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      stockCount: p.stockCount,
    })),
  };
}

export async function getAnalyticsReport(params: { from?: string; to?: string }) {
  const { from, to } = parseDateWindow(params.from, params.to);
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
  const settings = await getStoreSettings();

  const [sessions, events, activeSessions] = await Promise.all([
    db
      .select()
      .from(analyticsSessions)
      .where(
        and(
          gte(analyticsSessions.startedAt, from),
          lte(analyticsSessions.startedAt, to),
        ),
      )
      .orderBy(desc(analyticsSessions.startedAt)),
    db
      .select()
      .from(analyticsEvents)
      .where(
        and(
          gte(analyticsEvents.createdAt, from),
          lte(analyticsEvents.createdAt, to),
        ),
      )
      .orderBy(desc(analyticsEvents.createdAt))
      .limit(200),
    db
      .select()
      .from(analyticsSessions)
      .where(gte(analyticsSessions.lastSeenAt, fiveMinAgo)),
  ]);

  const countBy = (items: string[]) => {
    const map = new Map<string, number>();
    for (const key of items) {
      const clean = key || 'Unknown';
      map.set(clean, (map.get(clean) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  };

  const avgDurationSec =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((sum, s) => sum + s.durationSeconds, 0) /
            sessions.length,
        )
      : 0;

  return {
    analyticsEnabled: settings.analyticsEnabled,
    dateRange: { from: from.toISOString(), to: to.toISOString() },
    summary: {
      onlineNow: settings.analyticsEnabled ? activeSessions.length : 0,
      totalSessions: sessions.length,
      uniqueVisitors: new Set(sessions.map((s) => s.visitorHash)).size,
      totalPageViews: events.filter((e) => e.eventType === 'page_view').length,
      productViews: events.filter((e) => e.eventType === 'product_view').length,
      categoryViews: events.filter((e) => e.eventType === 'category_view').length,
      addToCartCount: events.filter((e) => e.eventType === 'add_to_cart').length,
      checkoutStarts: events.filter((e) => e.eventType === 'checkout_start').length,
      purchases: events.filter((e) => e.eventType === 'purchase').length,
      avgSessionDurationSec: avgDurationSec,
    },
    trafficSources: countBy(sessions.map((s) => s.trafficSource)).slice(0, 10),
    deviceBreakdown: countBy(sessions.map((s) => s.deviceCategory)),
    regionBreakdown: countBy(sessions.map((s) => s.region)).slice(0, 12),
    topLandingPages: countBy(sessions.map((s) => s.landingPage)).slice(0, 10),
    recentEvents: events.slice(0, 60),
  };
}

// ==========================================
// Inventory Management & Inventory History
// ==========================================
export async function listAdminProducts(params: {
  search?: string;
  category?: string;
  status?: 'all' | 'published' | 'draft' | 'archived' | 'low_stock' | 'out_of_stock';
  page?: number;
  pageSize?: number;
}) {
  await ensureCatalogSeeded();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.search && params.search.trim()) {
    const term = `%${params.search.trim()}%`;
    conditions.push(
      or(
        ilike(products.name, term),
        ilike(products.sku, term),
        ilike(products.barcode, term),
        ilike(products.subtitle, term),
      ),
    );
  }
  if (params.category && params.category !== 'all') {
    conditions.push(eq(products.setCategorySlug, params.category));
  }
  if (params.status === 'published') {
    conditions.push(and(eq(products.isPublished, true), eq(products.isArchived, false)));
  } else if (params.status === 'draft') {
    conditions.push(and(eq(products.isPublished, false), eq(products.isArchived, false)));
  } else if (params.status === 'archived') {
    conditions.push(eq(products.isArchived, true));
  } else if (params.status === 'out_of_stock') {
    conditions.push(and(eq(products.isArchived, false), lte(products.stockCount, 0)));
  } else if (params.status === 'low_stock') {
    conditions.push(
      and(
        eq(products.isArchived, false),
        sql`${products.stockCount} > 0 AND ${products.stockCount} <= ${products.lowStockThreshold}`,
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(products)
      .where(whereClause)
      .orderBy(desc(products.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(whereClause),
  ]);

  return {
    products: rows,
    total: totalRows[0]?.count ?? 0,
    page,
    pageSize,
  };
}

export interface AdminProductUpsertInput {
  slug?: string;
  sku: string;
  barcode?: string;
  name: string;
  subtitle: string;
  description: string;
  setCategorySlug: string;
  collectionSlug: string;
  collectionSlugs?: string[];
  occasion: string;
  pricePaise: number;
  originalPricePaise?: number | null;
  badge?: string | null;
  fabric: string;
  craftsmanship: string;
  careInstructions: string;
  colorName: string;
  colorHex: string;
  colorVariants?: ProductColorVariant[];
  imageUrl: string;
  galleryUrls?: string[];
  sizes?: string[];
  bangleSizes?: string[];
  components?: ProductComponentItem[];
  stockCount: number;
  lowStockThreshold?: number;
  variantStock?: Record<string, number>;
  deliveryDaysMin?: number;
  deliveryDaysMax?: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isPublished?: boolean;
  isArchived?: boolean;
  isKurtiBanglePair?: boolean;
  showroomChamber?: string | null;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || `product-${Date.now()}`
  );
}

export async function createAdminProduct(
  actor: AdminActor,
  input: AdminProductUpsertInput,
) {
  await ensureCatalogSeeded();
  const slug = input.slug?.trim() ? slugify(input.slug) : slugify(input.name);
  const pricePaise = Math.max(100, Math.round(input.pricePaise));
  const originalPricePaise =
    input.originalPricePaise && input.originalPricePaise > pricePaise
      ? Math.round(input.originalPricePaise)
      : null;

  const colSlugs =
    input.collectionSlugs && input.collectionSlugs.length > 0
      ? Array.from(new Set(input.collectionSlugs))
      : [input.collectionSlug];

  const [created] = await db
    .insert(products)
    .values({
      slug,
      sku: input.sku.trim().toUpperCase(),
      barcode: input.barcode?.trim() || '',
      name: input.name.trim(),
      subtitle: input.subtitle.trim(),
      description: input.description.trim(),
      setCategorySlug: input.setCategorySlug,
      collectionSlug: input.collectionSlug,
      collectionSlugs: colSlugs,
      occasion: input.occasion,
      pricePaise,
      originalPricePaise,
      priceInr: Math.round(pricePaise / 100),
      originalPriceInr:
        originalPricePaise != null ? Math.round(originalPricePaise / 100) : null,
      badge: input.badge ?? null,
      fabric: input.fabric.trim(),
      craftsmanship: input.craftsmanship.trim(),
      careInstructions: input.careInstructions.trim(),
      colorName: input.colorName.trim(),
      colorHex: input.colorHex.trim() || '#B69A68',
      colorVariants: input.colorVariants ?? [],
      imageUrl: input.imageUrl.trim(),
      galleryUrls:
        input.galleryUrls && input.galleryUrls.length > 0
          ? input.galleryUrls
          : [input.imageUrl.trim()],
      sizes: input.sizes && input.sizes.length > 0 ? input.sizes : ['S', 'M', 'L', 'XL'],
      bangleSizes: input.bangleSizes ?? [],
      components: input.components ?? [],
      stockCount: Math.max(0, Math.round(input.stockCount)),
      lowStockThreshold: Math.max(0, Math.round(input.lowStockThreshold ?? 5)),
      variantStock: input.variantStock ?? {},
      deliveryDaysMin: input.deliveryDaysMin ?? 3,
      deliveryDaysMax: input.deliveryDaysMax ?? 5,
      isFeatured: Boolean(input.isFeatured),
      isNewArrival: Boolean(input.isNewArrival),
      isBestseller: Boolean(input.isBestseller),
      isPublished: input.isPublished !== false,
      isArchived: Boolean(input.isArchived),
      status: input.isArchived
        ? 'archived'
        : input.isPublished === false
          ? 'draft'
          : 'active',
      isKurtiBanglePair: Boolean(input.isKurtiBanglePair),
      showroomChamber: input.showroomChamber ?? null,
    })
    .returning();

  // Sync normalized product_images and product_variants tables
  const galleryList = Array.from(
    new Set([created.imageUrl, ...(created.galleryUrls || [])].filter(Boolean)),
  );
  if (galleryList.length > 0) {
    await db.insert(productImages).values(
      galleryList.map((url, idx) => ({
        productId: created.id,
        imageUrl: url,
        displayOrder: idx,
      })),
    );
  }

  const sizesList =
    Array.isArray(created.sizes) && created.sizes.length > 0
      ? created.sizes
      : ['Free Size'];
  const baseQty = Math.floor(created.stockCount / sizesList.length);
  let rem = created.stockCount - baseQty * sizesList.length;
  for (const sz of sizesList) {
    const qty =
      typeof created.variantStock?.[sz] === 'number'
        ? Math.max(0, Math.round(created.variantStock[sz]))
        : baseQty + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
    const skuPart = sz.toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 8) || 'STD';
    await db
      .insert(productVariants)
      .values({
        productId: created.id,
        size: sz,
        colour: created.colorName || 'Ivory',
        sku: `${created.sku}-${skuPart}`,
        stockQuantity: qty,
        reservedQuantity: 0,
      })
      .onConflictDoNothing();
  }

  await db.insert(inventoryLogs).values({
    productId: created.id,
    sku: created.sku,
    productName: created.name,
    previousStock: 0,
    newStock: created.stockCount,
    delta: created.stockCount,
    reason: 'Initial Product Creation',
    adminId: actor.id > 0 ? actor.id : null,
    adminEmail: actor.email,
    adminName: actor.name,
  });

  await recordAuditLog({
    actor,
    action: 'product.create',
    resourceType: 'product',
    resourceId: created.id,
    summary: `Created product ${created.name} (SKU: ${created.sku}, stock: ${created.stockCount})`,
  });

  return created;
}

export async function updateAdminProduct(
  actor: AdminActor,
  productId: number,
  input: Partial<AdminProductUpsertInput> & { stockAdjustmentReason?: string },
) {
  const existingRows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new Error('Product not found.');
  }

  const nextPricePaise =
    input.pricePaise !== undefined
      ? Math.max(100, Math.round(input.pricePaise))
      : existing.pricePaise;
  const nextOrigPaise =
    input.originalPricePaise !== undefined
      ? input.originalPricePaise && input.originalPricePaise > nextPricePaise
        ? Math.round(input.originalPricePaise)
        : null
      : existing.originalPricePaise;

  const nextStock =
    input.stockCount !== undefined
      ? Math.max(0, Math.round(input.stockCount))
      : existing.stockCount;

  const patch: Record<string, unknown> = {
    pricePaise: nextPricePaise,
    originalPricePaise: nextOrigPaise,
    priceInr: Math.round(nextPricePaise / 100),
    originalPriceInr:
      nextOrigPaise != null ? Math.round(nextOrigPaise / 100) : null,
    stockCount: nextStock,
  };

  if (input.sku !== undefined) patch.sku = input.sku.trim().toUpperCase();
  if (input.barcode !== undefined) patch.barcode = input.barcode.trim();
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.subtitle !== undefined) patch.subtitle = input.subtitle.trim();
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.setCategorySlug !== undefined) patch.setCategorySlug = input.setCategorySlug;
  if (input.collectionSlug !== undefined) patch.collectionSlug = input.collectionSlug;
  if (input.collectionSlugs !== undefined) patch.collectionSlugs = input.collectionSlugs;
  if (input.occasion !== undefined) patch.occasion = input.occasion;
  if (input.badge !== undefined) patch.badge = input.badge;
  if (input.fabric !== undefined) patch.fabric = input.fabric.trim();
  if (input.craftsmanship !== undefined) patch.craftsmanship = input.craftsmanship.trim();
  if (input.careInstructions !== undefined) patch.careInstructions = input.careInstructions.trim();
  if (input.colorName !== undefined) patch.colorName = input.colorName.trim();
  if (input.colorHex !== undefined) patch.colorHex = input.colorHex.trim();
  if (input.colorVariants !== undefined) patch.colorVariants = input.colorVariants;
  if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl.trim();
  if (input.galleryUrls !== undefined) patch.galleryUrls = input.galleryUrls;
  if (input.sizes !== undefined) patch.sizes = input.sizes;
  if (input.bangleSizes !== undefined) patch.bangleSizes = input.bangleSizes;
  if (input.components !== undefined) patch.components = input.components;
  if (input.lowStockThreshold !== undefined)
    patch.lowStockThreshold = Math.max(0, Math.round(input.lowStockThreshold));
  if (input.variantStock !== undefined) patch.variantStock = input.variantStock;
  if (input.deliveryDaysMin !== undefined) patch.deliveryDaysMin = input.deliveryDaysMin;
  if (input.deliveryDaysMax !== undefined) patch.deliveryDaysMax = input.deliveryDaysMax;
  if (typeof input.isFeatured === 'boolean') patch.isFeatured = input.isFeatured;
  if (typeof input.isNewArrival === 'boolean') patch.isNewArrival = input.isNewArrival;
  if (typeof input.isBestseller === 'boolean') patch.isBestseller = input.isBestseller;
  if (typeof input.isPublished === 'boolean') patch.isPublished = input.isPublished;
  if (typeof input.isArchived === 'boolean') patch.isArchived = input.isArchived;
  if (typeof input.isArchived === 'boolean' || typeof input.isPublished === 'boolean') {
    const nextArchived =
      typeof input.isArchived === 'boolean' ? input.isArchived : existing.isArchived;
    const nextPublished =
      typeof input.isPublished === 'boolean' ? input.isPublished : existing.isPublished;
    patch.status = nextArchived ? 'archived' : nextPublished ? 'active' : 'draft';
  }
  if (typeof input.isKurtiBanglePair === 'boolean')
    patch.isKurtiBanglePair = input.isKurtiBanglePair;
  if (input.showroomChamber !== undefined) patch.showroomChamber = input.showroomChamber;

  const [updated] = await db
    .update(products)
    .set(patch)
    .where(eq(products.id, productId))
    .returning();

  if (input.imageUrl !== undefined || input.galleryUrls !== undefined) {
    const nextGallery = Array.from(
      new Set([updated.imageUrl, ...(updated.galleryUrls || [])].filter(Boolean)),
    );
    await db.delete(productImages).where(eq(productImages.productId, updated.id));
    if (nextGallery.length > 0) {
      await db.insert(productImages).values(
        nextGallery.map((url, idx) => ({
          productId: updated.id,
          imageUrl: url,
          displayOrder: idx,
        })),
      );
    }
  }

  if (nextStock !== existing.stockCount) {
    await db.insert(inventoryLogs).values({
      productId: updated.id,
      sku: updated.sku,
      productName: updated.name,
      previousStock: existing.stockCount,
      newStock: nextStock,
      delta: nextStock - existing.stockCount,
      reason: input.stockAdjustmentReason?.trim() || 'Manual Admin Stock Update',
      adminId: actor.id > 0 ? actor.id : null,
      adminEmail: actor.email,
      adminName: actor.name,
    });
  }

  await recordAuditLog({
    actor,
    action: 'product.update',
    resourceType: 'product',
    resourceId: updated.id,
    summary: `Updated product ${updated.name} (SKU: ${updated.sku})`,
  });

  return updated;
}

export async function adjustProductStockWithLog(
  actor: AdminActor,
  params: {
    productId: number;
    newStock: number;
    variantStock?: Record<string, number>;
    reason: string;
  },
) {
  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(products)
      .where(eq(products.id, params.productId))
      .limit(1);
    const prod = rows[0];
    if (!prod) throw new Error('Product not found.');

    const cleanStock = Math.max(0, Math.round(params.newStock));
    const [updated] = await tx
      .update(products)
      .set({
        stockCount: cleanStock,
        ...(params.variantStock ? { variantStock: params.variantStock } : {}),
      })
      .where(eq(products.id, prod.id))
      .returning();

    if (params.variantStock) {
      for (const [sizeKey, qtyVal] of Object.entries(params.variantStock)) {
        const cleanQty = Math.max(0, Math.round(qtyVal));
        await tx
          .update(productVariants)
          .set({ stockQuantity: cleanQty, updatedAt: new Date() })
          .where(
            and(
              eq(productVariants.productId, prod.id),
              eq(productVariants.size, sizeKey),
            ),
          );
      }
    }

    const [log] = await tx
      .insert(inventoryLogs)
      .values({
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        previousStock: prod.stockCount,
        newStock: cleanStock,
        delta: cleanStock - prod.stockCount,
        reason: params.reason.trim() || 'Manual Stock Adjustment',
        adminId: actor.id > 0 ? actor.id : null,
        adminEmail: actor.email,
        adminName: actor.name,
      })
      .returning();

    return { product: updated, log };
  });

  await recordAuditLog({
    actor,
    action: 'inventory.adjust',
    resourceType: 'product',
    resourceId: result.product.id,
    summary: `Adjusted stock for ${result.product.sku}: ${result.log.previousStock} → ${result.log.newStock} (${result.log.reason})`,
  });

  return result;
}

export async function archiveOrDeleteAdminProduct(
  actor: AdminActor,
  productId: number,
  mode: 'archive' | 'restore' | 'delete',
) {
  const existingRows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  const prod = existingRows[0];
  if (!prod) throw new Error('Product not found.');

  if (mode === 'delete') {
    const orderedRef = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.productId, productId))
      .limit(1);

    if (orderedRef[0]) {
      // Preserve historical order integrity by archiving instead of hard-deleting
      const [archived] = await db
        .update(products)
        .set({ isArchived: true, isPublished: false })
        .where(eq(products.id, productId))
        .returning();
      await recordAuditLog({
        actor,
        action: 'product.archive',
        resourceType: 'product',
        resourceId: productId,
        summary: `Archived product ${prod.name} (has existing order history)`,
      });
      return {
        archivedInsteadOfDeleted: true,
        product: archived,
        message:
          'Product has existing order history, so it was safely archived and unpublished to protect financial records.',
      };
    }

    await db.delete(products).where(eq(products.id, productId));
    await recordAuditLog({
      actor,
      action: 'product.delete',
      resourceType: 'product',
      resourceId: productId,
      summary: `Permanently deleted product ${prod.name} (SKU: ${prod.sku})`,
    });
    return { deleted: true };
  }

  const nextArchived = mode === 'archive';
  const [updated] = await db
    .update(products)
    .set({
      isArchived: nextArchived,
      isPublished: nextArchived ? false : true,
    })
    .where(eq(products.id, productId))
    .returning();

  await recordAuditLog({
    actor,
    action: nextArchived ? 'product.archive' : 'product.restore',
    resourceType: 'product',
    resourceId: productId,
    summary: `${nextArchived ? 'Archived' : 'Restored'} product ${prod.name}`,
  });

  return { product: updated };
}

export async function listInventoryLogs(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, params.pageSize ?? 25));
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.search && params.search.trim()) {
    const term = `%${params.search.trim()}%`;
    conditions.push(
      or(
        ilike(inventoryLogs.sku, term),
        ilike(inventoryLogs.productName, term),
        ilike(inventoryLogs.reason, term),
        ilike(inventoryLogs.adminEmail, term),
      ),
    );
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(inventoryLogs)
      .where(whereClause)
      .orderBy(desc(inventoryLogs.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(inventoryLogs)
      .where(whereClause),
  ]);

  return {
    logs: rows,
    total: totalRows[0]?.count ?? 0,
    page,
    pageSize,
  };
}

// ==========================================
// Collections & Matching Sets Management
// ==========================================
export async function listAdminCategoriesWithCounts() {
  await ensureCatalogSeeded();
  const [cats, prods] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.displayOrder), asc(categories.id)),
    db.select().from(products),
  ]);

  return cats.map((c) => {
    const linkedProducts = prods.filter(
      (p) =>
        !p.isArchived &&
        (c.kind === 'set'
          ? p.setCategorySlug === c.slug
          : p.collectionSlug === c.slug ||
            (Array.isArray(p.collectionSlugs) && p.collectionSlugs.includes(c.slug))),
    );
    return {
      ...c,
      productCount: linkedProducts.length,
      productIds: linkedProducts.map((p) => p.id),
    };
  });
}

export async function createAdminCategory(
  actor: AdminActor,
  input: {
    name: string;
    slug?: string;
    kind: 'set' | 'collection';
    shortDescription: string;
    imageUrl: string;
    bannerUrl?: string;
    displayOrder?: number;
  },
) {
  const slug = input.slug?.trim() ? slugify(input.slug) : slugify(input.name);
  const [created] = await db
    .insert(categories)
    .values({
      slug,
      name: input.name.trim(),
      kind: input.kind,
      shortDescription: input.shortDescription.trim(),
      imageUrl: input.imageUrl.trim(),
      bannerUrl: input.bannerUrl?.trim() || '',
      displayOrder: input.displayOrder ?? 10,
    })
    .returning();

  await recordAuditLog({
    actor,
    action: 'collection.create',
    resourceType: 'category',
    resourceId: created.id,
    summary: `Created ${created.kind} "${created.name}" (${created.slug})`,
  });

  return created;
}

export async function updateAdminCategory(
  actor: AdminActor,
  id: number,
  input: {
    name?: string;
    shortDescription?: string;
    imageUrl?: string;
    bannerUrl?: string;
    displayOrder?: number;
    productIds?: number[];
  },
) {
  const existingRows = await db
    .select()
    .from(categories)
    .where(eq(categories.id, id))
    .limit(1);
  const existing = existingRows[0];
  if (!existing) throw new Error('Collection not found.');

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.shortDescription !== undefined)
    patch.shortDescription = input.shortDescription.trim();
  if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl.trim();
  if (input.bannerUrl !== undefined) patch.bannerUrl = input.bannerUrl.trim();
  if (input.displayOrder !== undefined) patch.displayOrder = input.displayOrder;

  const [updated] = await db
    .update(categories)
    .set(patch)
    .where(eq(categories.id, id))
    .returning();

  // If productIds supplied for a 'collection', sync membership across products.collectionSlugs
  if (Array.isArray(input.productIds) && existing.kind === 'collection') {
    const targetIds = new Set(input.productIds);
    const allProds = await db.select().from(products);
    for (const p of allProds) {
      const current = Array.isArray(p.collectionSlugs)
        ? [...p.collectionSlugs]
        : [p.collectionSlug];
      const hasSlug = current.includes(existing.slug);
      const shouldHave = targetIds.has(p.id);

      if (shouldHave && !hasSlug) {
        await db
          .update(products)
          .set({ collectionSlugs: [...current, existing.slug] })
          .where(eq(products.id, p.id));
      } else if (!shouldHave && hasSlug) {
        const nextSlugs = current.filter((s) => s !== existing.slug);
        await db
          .update(products)
          .set({
            collectionSlugs: nextSlugs.length > 0 ? nextSlugs : [p.collectionSlug],
          })
          .where(eq(products.id, p.id));
      }
    }
  }

  await recordAuditLog({
    actor,
    action: 'collection.update',
    resourceType: 'category',
    resourceId: updated.id,
    summary: `Updated collection "${updated.name}"`,
  });

  return updated;
}

// ==========================================
// Order Management & Activity Timeline
// ==========================================
export const ADMIN_ORDER_STATUSES = [
  'Pending Payment',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Cancellation Requested',
  'Return Requested',
  'Refunded',
] as const;

export async function listAdminOrders(params: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.search && params.search.trim()) {
    const term = `%${params.search.trim()}%`;
    conditions.push(
      or(
        ilike(orders.orderNumber, term),
        ilike(orders.customerName, term),
        ilike(orders.customerEmail, term),
        ilike(orders.customerPhone, term),
        ilike(orders.trackingNumber, term),
      ),
    );
  }
  if (params.status && params.status !== 'all') {
    conditions.push(eq(orders.status, params.status));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [orderRows, totalRows] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(whereClause)
      .orderBy(desc(orders.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(whereClause),
  ]);

  const enriched = await Promise.all(
    orderRows.map(async (ord) => {
      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, ord.id));
      // Strip razorpaySignature so sensitive verification artifacts are never leaked unnecessarily
      const { razorpaySignature: _sig, ...safeOrder } = ord;
      return {
        ...safeOrder,
        itemCount: items.reduce((s, i) => s + i.quantity, 0),
        items,
      };
    }),
  );

  return {
    orders: enriched,
    total: totalRows[0]?.count ?? 0,
    page,
    pageSize,
  };
}

export async function getAdminOrderDetail(orderId: number) {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  const ord = rows[0];
  if (!ord) return null;

  const [items, requests, timeline] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, ord.id)),
    db
      .select()
      .from(orderRequests)
      .where(eq(orderRequests.orderId, ord.id))
      .orderBy(desc(orderRequests.createdAt)),
    db
      .select()
      .from(orderTimeline)
      .where(eq(orderTimeline.orderId, ord.id))
      .orderBy(desc(orderTimeline.createdAt)),
  ]);

  const { razorpaySignature: _sig, ...safeOrder } = ord;
  return {
    ...safeOrder,
    items,
    requests,
    timeline,
  };
}

export async function updateAdminOrder(
  actor: AdminActor,
  orderId: number,
  updates: {
    status?: string;
    paymentStatus?: string;
    trackingNumber?: string;
    courierPartner?: string;
    internalNotes?: string;
  },
) {
  const existingRows = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  const existing = existingRows[0];
  if (!existing) throw new Error('Order not found.');

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  const changes: string[] = [];

  if (updates.status && updates.status !== existing.status) {
    patch.status = updates.status;
    changes.push(`Status: ${existing.status} → ${updates.status}`);
  }
  if (updates.paymentStatus && updates.paymentStatus !== existing.paymentStatus) {
    patch.paymentStatus = updates.paymentStatus;
    changes.push(`Payment: ${existing.paymentStatus} → ${updates.paymentStatus}`);
  }
  if (
    updates.trackingNumber !== undefined &&
    updates.trackingNumber.trim() !== existing.trackingNumber
  ) {
    patch.trackingNumber = updates.trackingNumber.trim();
    changes.push(`Tracking #: ${updates.trackingNumber.trim() || 'cleared'}`);
  }
  if (
    updates.courierPartner !== undefined &&
    updates.courierPartner.trim() !== existing.courierPartner
  ) {
    patch.courierPartner = updates.courierPartner.trim();
    changes.push(`Courier: ${updates.courierPartner.trim() || 'cleared'}`);
  }
  if (
    updates.internalNotes !== undefined &&
    updates.internalNotes !== existing.internalNotes
  ) {
    patch.internalNotes = updates.internalNotes;
    changes.push('Updated internal notes');
  }

  await db.update(orders).set(patch).where(eq(orders.id, orderId));

  if (changes.length > 0) {
    await db.insert(orderTimeline).values({
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      eventType: updates.trackingNumber ? 'shipping' : 'status_change',
      title: updates.status ? `Order marked ${updates.status}` : 'Order Updated',
      description: changes.join(' · '),
      actor: `${actor.name} (${actor.email})`,
    });

    await recordAuditLog({
      actor,
      action: 'order.update',
      resourceType: 'order',
      resourceId: existing.orderNumber,
      summary: `Order ${existing.orderNumber}: ${changes.join('; ')}`,
    });
  }

  return getAdminOrderDetail(orderId);
}

export async function processAdminOrderCancellationOrRefund(
  actor: AdminActor,
  orderId: number,
  params: {
    actionType: 'cancel' | 'refund';
    restockInventory: boolean;
    refundAmountPaise?: number;
    reason: string;
  },
) {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    const ord = rows[0];
    if (!ord) throw new Error('Order not found.');

    if (params.actionType === 'cancel' && ord.status === 'Delivered') {
      throw new Error(
        'Delivered orders cannot be cancelled directly. Use Refund / Return instead.',
      );
    }

    const alreadyRestocked =
      ord.status === 'Cancelled' || ord.status === 'Refunded';
    const nextStatus = params.actionType === 'refund' ? 'Refunded' : 'Cancelled';
    const refundPaise =
      params.actionType === 'refund'
        ? Math.min(
            ord.totalPaise,
            Math.max(0, Math.round(params.refundAmountPaise ?? ord.totalPaise)),
          )
        : ord.refundedAmountPaise;
    const nextPaymentStatus =
      params.actionType === 'refund'
        ? 'refunded'
        : ord.paymentStatus === 'paid'
          ? 'refunded'
          : ord.paymentStatus;

    await tx
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        refundedAmountPaise: refundPaise,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, ord.id));

    await tx
      .update(payments)
      .set({
        status: nextPaymentStatus,
        updatedAt: new Date(),
      })
      .where(eq(payments.orderId, ord.id));

    if (params.restockInventory && !alreadyRestocked) {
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
          const nextStock = prevStock + item.quantity;
          await tx
            .update(products)
            .set({ stockCount: nextStock })
            .where(eq(products.id, prod.id));

          if (item.productVariantId) {
            await tx
              .update(productVariants)
              .set({
                stockQuantity: sql`${productVariants.stockQuantity} + ${item.quantity}`,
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
            delta: item.quantity,
            reason: `Restocked from ${nextStatus} Order ${ord.orderNumber}`,
            adminId: actor.id > 0 ? actor.id : null,
            adminEmail: actor.email,
            adminName: actor.name,
          });
        }
      }
    }

    await tx.insert(orderTimeline).values({
      orderId: ord.id,
      orderNumber: ord.orderNumber,
      eventType: 'refund',
      title:
        params.actionType === 'refund'
          ? `Refund Processed (₹${(refundPaise / 100).toLocaleString('en-IN')})`
          : 'Order Cancelled by Admin',
      description: `${params.reason.trim()}${params.restockInventory && !alreadyRestocked ? ' · Inventory restocked.' : ''}`,
      actor: `${actor.name} (${actor.email})`,
    });
  });

  await recordAuditLog({
    actor,
    action: `order.${params.actionType}`,
    resourceType: 'order',
    resourceId: orderId,
    summary: `Processed ${params.actionType} on order #${orderId}: ${params.reason}`,
  });

  return getAdminOrderDetail(orderId);
}

// ==========================================
// Customer Management (Registered + Guest Aggregated)
// ==========================================
export async function listAdminCustomers(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const [userRows, orderRows, inquiryRows] = await Promise.all([
    db.select().from(users).orderBy(desc(users.createdAt)),
    db.select().from(orders).orderBy(desc(orders.createdAt)),
    db.select().from(contactInquiries),
  ]);

  const map = new Map<
    string,
    {
      email: string;
      userId: number | null;
      uid: string | null;
      name: string;
      phone: string;
      accountStatus: 'active' | 'suspended' | 'guest';
      authProvider: string;
      totalOrders: number;
      totalSpentPaise: number;
      lastOrderAt: Date | null;
      supportMessagesCount: number;
      createdAt: Date;
    }
  >();

  for (const u of userRows) {
    const key = u.email.toLowerCase();
    map.set(key, {
      email: key,
      userId: u.id,
      uid: u.uid,
      name: u.displayName || key.split('@')[0],
      phone: u.phone || '—',
      accountStatus: (u.accountStatus === 'suspended' ? 'suspended' : 'active'),
      authProvider: u.authProvider,
      totalOrders: 0,
      totalSpentPaise: 0,
      lastOrderAt: null,
      supportMessagesCount: 0,
      createdAt: u.createdAt,
    });
  }

  for (const o of orderRows) {
    const key = o.customerEmail.toLowerCase();
    const existing = map.get(key) || {
      email: key,
      userId: null,
      uid: null,
      name: o.customerName,
      phone: o.customerPhone,
      accountStatus: 'guest' as const,
      authProvider: 'guest',
      totalOrders: 0,
      totalSpentPaise: 0,
      lastOrderAt: null,
      supportMessagesCount: 0,
      createdAt: o.createdAt,
    };
    existing.totalOrders += 1;
    if (o.status !== 'Cancelled' && o.status !== 'Refunded') {
      existing.totalSpentPaise += o.totalPaise;
    }
    if (!existing.lastOrderAt || o.createdAt > existing.lastOrderAt) {
      existing.lastOrderAt = o.createdAt;
    }
    if (existing.phone === '—' && o.customerPhone) {
      existing.phone = o.customerPhone;
    }
    map.set(key, existing);
  }

  for (const inq of inquiryRows) {
    const key = inq.email.toLowerCase();
    const entry = map.get(key);
    if (entry) {
      entry.supportMessagesCount += 1;
    }
  }

  let list = Array.from(map.values()).sort(
    (a, b) =>
      (b.lastOrderAt?.getTime() ?? b.createdAt.getTime()) -
      (a.lastOrderAt?.getTime() ?? a.createdAt.getTime()),
  );

  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 20));
  const total = list.length;
  const paged = list.slice((page - 1) * pageSize, page * pageSize);

  return { customers: paged, total, page, pageSize };
}

export async function getAdminCustomerDetail(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  const [userRows, orderRows, inquiries] = await Promise.all([
    db.select().from(users).where(eq(users.email, cleanEmail)).limit(1),
    db
      .select()
      .from(orders)
      .where(eq(orders.customerEmail, cleanEmail))
      .orderBy(desc(orders.createdAt)),
    db
      .select()
      .from(contactInquiries)
      .where(eq(contactInquiries.email, cleanEmail))
      .orderBy(desc(contactInquiries.createdAt)),
  ]);

  const user = userRows[0];
  const safeOrders = orderRows.map(({ razorpaySignature: _sig, ...rest }) => rest);

  return {
    customer: {
      email: cleanEmail,
      userId: user?.id ?? null,
      name: user?.displayName || orderRows[0]?.customerName || cleanEmail,
      phone: user?.phone || orderRows[0]?.customerPhone || '—',
      accountStatus: user
        ? user.accountStatus === 'suspended'
          ? 'suspended'
          : 'active'
        : 'guest',
      createdAt: user?.createdAt ?? orderRows[0]?.createdAt ?? new Date(),
    },
    orders: safeOrders,
    inquiries,
  };
}

export async function updateCustomerAccountStatus(
  actor: AdminActor,
  userId: number,
  status: 'active' | 'suspended',
) {
  const [updated] = await db
    .update(users)
    .set({ accountStatus: status })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      accountStatus: users.accountStatus,
    });

  if (!updated) throw new Error('Registered customer account not found.');

  await recordAuditLog({
    actor,
    action: 'customer.status',
    resourceType: 'user',
    resourceId: updated.id,
    summary: `Set customer ${updated.email} status to ${status}`,
  });

  return updated;
}

// ==========================================
// Coupons & Offers Management
// ==========================================
export async function listAdminCoupons() {
  await ensureCatalogSeeded();
  return db.select().from(coupons).orderBy(desc(coupons.createdAt));
}

export async function createAdminCoupon(
  actor: AdminActor,
  input: {
    code: string;
    description: string;
    discountType: 'percent' | 'flat_paise';
    discountValue: number;
    offerScope: 'all' | 'first_order' | 'category' | 'product' | 'bundle';
    applicableCategories?: string[];
    applicableProductIds?: number[];
    minOrderPaise: number;
    maxDiscountPaise?: number | null;
    expiresAt?: string | null;
    maxUses?: number | null;
    perUserLimit?: number | null;
    active?: boolean;
  },
) {
  const cleanCode = input.code.trim().toUpperCase().replace(/\s+/g, '');
  const [created] = await db
    .insert(coupons)
    .values({
      code: cleanCode,
      description: input.description.trim(),
      discountType: input.discountType,
      discountValue: Math.max(1, Math.round(input.discountValue)),
      offerScope: input.offerScope || 'all',
      applicableCategories: input.applicableCategories ?? [],
      applicableProductIds: input.applicableProductIds ?? [],
      minOrderPaise: Math.max(0, Math.round(input.minOrderPaise)),
      maxDiscountPaise:
        input.maxDiscountPaise != null && input.maxDiscountPaise > 0
          ? Math.round(input.maxDiscountPaise)
          : null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      maxUses: input.maxUses != null && input.maxUses > 0 ? Math.round(input.maxUses) : null,
      perUserLimit:
        input.perUserLimit != null && input.perUserLimit > 0
          ? Math.round(input.perUserLimit)
          : null,
      active: input.active !== false,
    })
    .returning();

  await recordAuditLog({
    actor,
    action: 'coupon.create',
    resourceType: 'coupon',
    resourceId: created.id,
    summary: `Created coupon ${created.code} (${created.offerScope})`,
  });

  return created;
}

export async function updateAdminCoupon(
  actor: AdminActor,
  id: number,
  input: Partial<{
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
    active: boolean;
  }>,
) {
  const patch: Record<string, unknown> = {};
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.discountType !== undefined) patch.discountType = input.discountType;
  if (input.discountValue !== undefined)
    patch.discountValue = Math.max(1, Math.round(input.discountValue));
  if (input.offerScope !== undefined) patch.offerScope = input.offerScope;
  if (input.applicableCategories !== undefined)
    patch.applicableCategories = input.applicableCategories;
  if (input.applicableProductIds !== undefined)
    patch.applicableProductIds = input.applicableProductIds;
  if (input.minOrderPaise !== undefined)
    patch.minOrderPaise = Math.max(0, Math.round(input.minOrderPaise));
  if (input.maxDiscountPaise !== undefined)
    patch.maxDiscountPaise = input.maxDiscountPaise;
  if (input.expiresAt !== undefined)
    patch.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (input.maxUses !== undefined) patch.maxUses = input.maxUses;
  if (input.perUserLimit !== undefined) patch.perUserLimit = input.perUserLimit;
  if (typeof input.active === 'boolean') patch.active = input.active;

  const [updated] = await db
    .update(coupons)
    .set(patch)
    .where(eq(coupons.id, id))
    .returning();
  if (!updated) throw new Error('Coupon not found.');

  await recordAuditLog({
    actor,
    action: 'coupon.update',
    resourceType: 'coupon',
    resourceId: updated.id,
    summary: `Updated coupon ${updated.code} (active=${updated.active})`,
  });

  return updated;
}

export async function deleteAdminCoupon(actor: AdminActor, id: number) {
  const [deleted] = await db
    .delete(coupons)
    .where(eq(coupons.id, id))
    .returning();
  if (!deleted) throw new Error('Coupon not found.');

  await recordAuditLog({
    actor,
    action: 'coupon.delete',
    resourceType: 'coupon',
    resourceId: id,
    summary: `Deleted coupon ${deleted.code}`,
  });

  return { deleted: true };
}

// ==========================================
// Content Management (Live Storefront CMS) & Store Settings
// ==========================================
export async function getCmsContent(): Promise<StorefrontCmsData> {
  const rows = await db
    .select()
    .from(cmsContent)
    .where(eq(cmsContent.key, 'storefront_cms'))
    .limit(1);
  if (!rows[0]) {
    return DEFAULT_STOREFRONT_CMS;
  }
  return {
    ...DEFAULT_STOREFRONT_CMS,
    ...(rows[0].data as Partial<StorefrontCmsData>),
  };
}

export async function updateCmsContent(
  actor: AdminActor,
  updates: Partial<StorefrontCmsData>,
): Promise<StorefrontCmsData> {
  const current = await getCmsContent();
  const merged: StorefrontCmsData = {
    ...current,
    ...updates,
  };

  await db
    .insert(cmsContent)
    .values({
      key: 'storefront_cms',
      data: merged,
      updatedBy: actor.email,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: cmsContent.key,
      set: {
        data: merged,
        updatedBy: actor.email,
        updatedAt: new Date(),
      },
    });

  await recordAuditLog({
    actor,
    action: 'cms.update',
    resourceType: 'cms_content',
    resourceId: 'storefront_cms',
    summary: 'Updated live storefront CMS content (hero/announcement/footer/banners)',
  });

  return merged;
}

export async function getStoreSettings(): Promise<StoreSettingsData> {
  const rows = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.key, 'store_settings'))
    .limit(1);
  if (!rows[0]) {
    return DEFAULT_STORE_SETTINGS;
  }
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...(rows[0].data as Partial<StoreSettingsData>),
  };
}

export async function updateStoreSettings(
  actor: AdminActor,
  updates: Partial<StoreSettingsData>,
): Promise<StoreSettingsData> {
  const current = await getStoreSettings();
  const merged: StoreSettingsData = {
    ...current,
    ...updates,
  };

  await db
    .insert(storeSettings)
    .values({
      key: 'store_settings',
      data: merged,
      updatedBy: actor.email,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: {
        data: merged,
        updatedBy: actor.email,
        updatedAt: new Date(),
      },
    });

  await recordAuditLog({
    actor,
    action: 'settings.update',
    resourceType: 'store_settings',
    resourceId: 'store_settings',
    summary: 'Updated store configuration, shipping, tax, or analytics settings',
  });

  return merged;
}

// ==========================================
// Reviews & Customer Support
// ==========================================
export async function listAdminReviews() {
  const rows = await db
    .select({
      id: productReviews.id,
      productId: productReviews.productId,
      productName: products.name,
      productSlug: products.slug,
      authorName: productReviews.authorName,
      authorEmail: productReviews.authorEmail,
      rating: productReviews.rating,
      title: productReviews.title,
      comment: productReviews.comment,
      verifiedPurchase: productReviews.verifiedPurchase,
      moderationStatus: productReviews.moderationStatus,
      adminReply: productReviews.adminReply,
      repliedAt: productReviews.repliedAt,
      createdAt: productReviews.createdAt,
    })
    .from(productReviews)
    .innerJoin(products, eq(productReviews.productId, products.id))
    .orderBy(desc(productReviews.createdAt));

  return rows;
}

export async function moderateAdminReview(
  actor: AdminActor,
  reviewId: number,
  updates: { moderationStatus?: 'approved' | 'hidden'; adminReply?: string },
) {
  const patch: Record<string, unknown> = {};
  if (updates.moderationStatus) patch.moderationStatus = updates.moderationStatus;
  if (updates.adminReply !== undefined) {
    patch.adminReply = updates.adminReply.trim() || null;
    patch.repliedAt = updates.adminReply.trim() ? new Date() : null;
  }

  const [updated] = await db
    .update(productReviews)
    .set(patch)
    .where(eq(productReviews.id, reviewId))
    .returning();
  if (!updated) throw new Error('Review not found.');

  await recordAuditLog({
    actor,
    action: 'review.moderate',
    resourceType: 'product_review',
    resourceId: reviewId,
    summary: `Moderated review #${reviewId} (status=${updated.moderationStatus})`,
  });

  return updated;
}

export async function listAdminInquiries() {
  return db
    .select()
    .from(contactInquiries)
    .orderBy(desc(contactInquiries.createdAt));
}

export async function replyToAdminInquiry(
  actor: AdminActor,
  inquiryId: number,
  params: { status: 'open' | 'replied' | 'resolved'; adminReply: string },
) {
  const [updated] = await db
    .update(contactInquiries)
    .set({
      status: params.status,
      adminReply: params.adminReply.trim(),
      repliedBy: actor.email,
      repliedAt: new Date(),
    })
    .where(eq(contactInquiries.id, inquiryId))
    .returning();
  if (!updated) throw new Error('Customer inquiry not found.');

  await recordAuditLog({
    actor,
    action: 'inquiry.reply',
    resourceType: 'contact_inquiry',
    resourceId: inquiryId,
    summary: `Updated inquiry #${inquiryId} (${updated.email}) → ${params.status}`,
  });

  return updated;
}

export async function listAdminOrderRequests() {
  const rows = await db
    .select({
      id: orderRequests.id,
      orderId: orderRequests.orderId,
      orderNumber: orderRequests.orderNumber,
      requestType: orderRequests.requestType,
      reason: orderRequests.reason,
      details: orderRequests.details,
      status: orderRequests.status,
      adminNote: orderRequests.adminNote,
      resolvedBy: orderRequests.resolvedBy,
      resolvedAt: orderRequests.resolvedAt,
      createdAt: orderRequests.createdAt,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      totalPaise: orders.totalPaise,
      orderStatus: orders.status,
    })
    .from(orderRequests)
    .innerJoin(orders, eq(orderRequests.orderId, orders.id))
    .orderBy(desc(orderRequests.createdAt));

  return rows;
}

export async function updateAdminOrderRequest(
  actor: AdminActor,
  requestId: number,
  params: {
    status: 'Submitted' | 'Under Review' | 'Approved' | 'Refunded' | 'Rejected';
    adminNote?: string;
  },
) {
  const [updated] = await db
    .update(orderRequests)
    .set({
      status: params.status,
      adminNote: params.adminNote?.trim() || null,
      resolvedBy: actor.email,
      resolvedAt:
        params.status === 'Approved' ||
        params.status === 'Refunded' ||
        params.status === 'Rejected'
          ? new Date()
          : null,
    })
    .where(eq(orderRequests.id, requestId))
    .returning();
  if (!updated) throw new Error('Order request not found.');

  await recordAuditLog({
    actor,
    action: 'order_request.update',
    resourceType: 'order_request',
    resourceId: requestId,
    summary: `Updated ${updated.requestType} request for ${updated.orderNumber} → ${params.status}`,
  });

  return updated;
}

// ==========================================
// Live SQL Reports Engine (7 Reports, CSV-Ready)
// ==========================================
export type AdminReportType =
  | 'daily_sales'
  | 'monthly_sales'
  | 'product_performance'
  | 'inventory'
  | 'customers'
  | 'orders'
  | 'revenue';

export async function generateAdminReport(params: {
  reportType: AdminReportType;
  from?: string;
  to?: string;
}) {
  await ensureCatalogSeeded();
  const { from, to } = parseDateWindow(params.from, params.to);

  const [orderRows, itemRows, prodRows, customerData] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(and(gte(orders.createdAt, from), lte(orders.createdAt, to)))
      .orderBy(desc(orders.createdAt)),
    db.select().from(orderItems),
    db.select().from(products).orderBy(asc(products.id)),
    listAdminCustomers({ page: 1, pageSize: 500 }),
  ]);

  const validOrder = (o: typeof orders.$inferSelect) =>
    o.status !== 'Cancelled' && o.status !== 'Refunded' && o.paymentStatus !== 'failed';

  const orderMap = new Map(orderRows.map((o) => [o.id, o]));
  const prodMap = new Map(prodRows.map((p) => [p.id, p]));

  if (params.reportType === 'daily_sales' || params.reportType === 'monthly_sales') {
    const gran = params.reportType === 'monthly_sales' ? 'month' : 'day';
    const buckets = new Map<
      string,
      { period: string; orders: number; validOrders: number; grossPaise: number; discountsPaise: number; shippingPaise: number; netPaise: number }
    >();

    for (const o of orderRows) {
      const period = bucketDateKey(o.createdAt, gran);
      const entry = buckets.get(period) || {
        period,
        orders: 0,
        validOrders: 0,
        grossPaise: 0,
        discountsPaise: 0,
        shippingPaise: 0,
        netPaise: 0,
      };
      entry.orders += 1;
      if (validOrder(o)) {
        entry.validOrders += 1;
        entry.grossPaise += o.subtotalPaise;
        entry.discountsPaise += o.couponDiscountPaise;
        entry.shippingPaise += o.shippingPaise;
        entry.netPaise += o.totalPaise;
      }
      buckets.set(period, entry);
    }

    const rows = Array.from(buckets.values()).sort((a, b) =>
      b.period.localeCompare(a.period),
    );
    return {
      reportType: params.reportType,
      title:
        params.reportType === 'monthly_sales'
          ? 'Monthly Sales Report'
          : 'Daily Sales Report',
      columns: [
        'Period',
        'Total Orders',
        'Confirmed Orders',
        'Subtotal (INR)',
        'Coupon Discounts (INR)',
        'Shipping (INR)',
        'Net Revenue (INR)',
      ],
      rows: rows.map((r) => [
        r.period,
        r.orders,
        r.validOrders,
        (r.grossPaise / 100).toFixed(2),
        (r.discountsPaise / 100).toFixed(2),
        (r.shippingPaise / 100).toFixed(2),
        (r.netPaise / 100).toFixed(2),
      ]),
      summary: {
        totalOrders: rows.reduce((s, r) => s + r.orders, 0),
        netRevenueInr: (
          rows.reduce((s, r) => s + r.netPaise, 0) / 100
        ).toFixed(2),
      },
    };
  }

  if (params.reportType === 'product_performance') {
    const perf = new Map<
      number,
      { sku: string; name: string; category: string; units: number; revenuePaise: number; stock: number }
    >();
    for (const p of prodRows) {
      perf.set(p.id, {
        sku: p.sku,
        name: p.name,
        category: p.setCategorySlug,
        units: 0,
        revenuePaise: 0,
        stock: p.stockCount,
      });
    }
    for (const item of itemRows) {
      const o = orderMap.get(item.orderId);
      if (!o || !validOrder(o)) continue;
      const rec = perf.get(item.productId);
      if (rec) {
        rec.units += item.quantity;
        rec.revenuePaise += item.unitPricePaise * item.quantity;
      }
    }
    const sorted = Array.from(perf.values()).sort(
      (a, b) => b.revenuePaise - a.revenuePaise,
    );
    return {
      reportType: params.reportType,
      title: 'Product Performance Report',
      columns: ['SKU', 'Product Name', 'Category', 'Units Sold', 'Revenue (INR)', 'Current Stock'],
      rows: sorted.map((r) => [
        r.sku,
        r.name,
        r.category,
        r.units,
        (r.revenuePaise / 100).toFixed(2),
        r.stock,
      ]),
      summary: {
        totalUnitsSold: sorted.reduce((s, r) => s + r.units, 0),
        totalRevenueInr: (
          sorted.reduce((s, r) => s + r.revenuePaise, 0) / 100
        ).toFixed(2),
      },
    };
  }

  if (params.reportType === 'inventory') {
    return {
      reportType: params.reportType,
      title: 'Inventory Valuation & Stock Report',
      columns: [
        'SKU',
        'Barcode',
        'Product Name',
        'Category',
        'Selling Price (INR)',
        'Stock Qty',
        'Low Stock Threshold',
        'Status',
        'Inventory Value (INR)',
      ],
      rows: prodRows.map((p) => {
        const status = p.isArchived
          ? 'Archived'
          : p.stockCount <= 0
            ? 'Out of Stock'
            : p.stockCount <= p.lowStockThreshold
              ? 'Low Stock'
              : 'In Stock';
        return [
          p.sku,
          p.barcode || '—',
          p.name,
          p.setCategorySlug,
          (p.pricePaise / 100).toFixed(2),
          p.stockCount,
          p.lowStockThreshold,
          status,
          ((p.pricePaise * p.stockCount) / 100).toFixed(2),
        ];
      }),
      summary: {
        totalSkus: prodRows.length,
        totalUnitsOnHand: prodRows.reduce((s, p) => s + p.stockCount, 0),
        inventoryValueInr: (
          prodRows.reduce((s, p) => s + p.pricePaise * p.stockCount, 0) / 100
        ).toFixed(2),
      },
    };
  }

  if (params.reportType === 'customers') {
    return {
      reportType: params.reportType,
      title: 'Customer Directory & Spend Report',
      columns: [
        'Customer Name',
        'Email',
        'Mobile',
        'Account Type',
        'Total Orders',
        'Total Spend (INR)',
        'Last Order Date',
      ],
      rows: customerData.customers.map((c) => [
        c.name,
        c.email,
        c.phone,
        c.accountStatus,
        c.totalOrders,
        (c.totalSpentPaise / 100).toFixed(2),
        c.lastOrderAt ? c.lastOrderAt.toISOString().slice(0, 10) : '—',
      ]),
      summary: {
        totalCustomers: customerData.total,
        totalSpendInr: (
          customerData.customers.reduce((s, c) => s + c.totalSpentPaise, 0) / 100
        ).toFixed(2),
      },
    };
  }

  if (params.reportType === 'orders') {
    return {
      reportType: params.reportType,
      title: 'Orders Ledger Report',
      columns: [
        'Order Number',
        'Date',
        'Customer',
        'Email',
        'City',
        'Payment Method',
        'Payment Status',
        'Order Status',
        'Courier',
        'Tracking #',
        'Total (INR)',
      ],
      rows: orderRows.map((o) => [
        o.orderNumber,
        o.createdAt.toISOString().slice(0, 10),
        o.customerName,
        o.customerEmail,
        o.city,
        o.paymentMethod,
        o.paymentStatus,
        o.status,
        o.courierPartner || '—',
        o.trackingNumber || '—',
        (o.totalPaise / 100).toFixed(2),
      ]),
      summary: {
        totalOrders: orderRows.length,
        totalValueInr: (
          orderRows.reduce((s, o) => s + o.totalPaise, 0) / 100
        ).toFixed(2),
      },
    };
  }

  // Revenue breakdown by payment method & order status
  const byMethod = new Map<
    string,
    { method: string; orders: number; grossPaise: number; refundedPaise: number; netPaise: number }
  >();
  for (const o of orderRows) {
    const key = `${o.paymentMethod} (${o.paymentStatus})`;
    const entry = byMethod.get(key) || {
      method: key,
      orders: 0,
      grossPaise: 0,
      refundedPaise: 0,
      netPaise: 0,
    };
    entry.orders += 1;
    entry.grossPaise += o.totalPaise;
    entry.refundedPaise += o.refundedAmountPaise;
    if (validOrder(o)) {
      entry.netPaise += o.totalPaise - o.refundedAmountPaise;
    }
    byMethod.set(key, entry);
  }
  const revRows = Array.from(byMethod.values());
  return {
    reportType: 'revenue' as const,
    title: 'Revenue & Payment Reconciliation Report',
    columns: [
      'Payment Channel & Status',
      'Orders',
      'Gross Order Value (INR)',
      'Refunded (INR)',
      'Net Recognized Revenue (INR)',
    ],
    rows: revRows.map((r) => [
      r.method,
      r.orders,
      (r.grossPaise / 100).toFixed(2),
      (r.refundedPaise / 100).toFixed(2),
      (r.netPaise / 100).toFixed(2),
    ]),
    summary: {
      totalOrders: orderRows.length,
      netRecognizedRevenueInr: (
        revRows.reduce((s, r) => s + r.netPaise, 0) / 100
      ).toFixed(2),
      totalProductCatalog: prodMap.size,
    },
  };
}
