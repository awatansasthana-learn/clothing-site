import path from 'node:path';
import express, { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import {
  ADMIN_ORDER_STATUSES,
  adjustProductStockWithLog,
  archiveOrDeleteAdminProduct,
  bootstrapFirstSuperAdmin,
  createAdminAccount,
  createAdminCategory,
  createAdminCoupon,
  createAdminProduct,
  deleteAdminCoupon,
  generateAdminReport,
  getAdminBootstrapStatus,
  getAdminCustomerDetail,
  getAdminOrderDetail,
  getAnalyticsReport,
  getCmsContent,
  getDashboardOverview,
  getStoreSettings,
  listAdminAccounts,
  listAdminCategoriesWithCounts,
  listAdminCoupons,
  listAdminCustomers,
  listAdminInquiries,
  listAdminOrderRequests,
  listAdminOrders,
  listAdminProducts,
  listAdminReviews,
  listAuditLogs,
  listInventoryLogs,
  loginAdminWithPassword,
  moderateAdminReview,
  processAdminOrderCancellationOrRefund,
  recordAnalyticsEvent,
  replyToAdminInquiry,
  updateAdminAccount,
  updateAdminCategory,
  updateAdminCoupon,
  updateAdminOrder,
  updateAdminOrderRequest,
  updateAdminProduct,
  updateCmsContent,
  updateCustomerAccountStatus,
  updateStoreSettings,
  type AdminReportType,
} from '../db/adminRepository.ts';
import {
  ADMIN_ROLE_LABELS,
  ADMIN_ROLE_PERMISSIONS,
  isSafeMediaOrLinkUrl,
  requireAdmin,
  saveValidatedUpload,
  type AdminRequest,
} from '../lib/adminAuth.ts';
import { getRazorpayConfig } from '../lib/razorpay.ts';

const safeUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((v) => isSafeMediaOrLinkUrl(v), {
    message: 'Only relative (/...) or https:// URLs are permitted.',
  });

const adminBootstrapSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(10, 'Admin password must be at least 10 characters long')
    .max(128),
  passcode: z.string().trim().optional(),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password').max(128),
});

const adminRoleEnum = z.enum([
  'super_admin',
  'inventory_manager',
  'order_manager',
  'content_manager',
]);

const createAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  role: adminRoleEnum,
  password: z.string().min(10, 'Password must be at least 10 characters').max(128),
});

const updateAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: adminRoleEnum.optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(10).max(128).optional(),
});

const analyticsEventSchema = z.object({
  sessionId: z.string().trim().min(8).max(128),
  visitorHash: z.string().trim().min(8).max(128),
  eventType: z.enum([
    'page_view',
    'product_view',
    'category_view',
    'add_to_cart',
    'checkout_start',
    'purchase',
    'heartbeat',
  ]),
  path: z.string().trim().min(1).max(240),
  productId: z.number().int().positive().optional(),
  productSlug: z.string().trim().max(120).optional(),
  categorySlug: z.string().trim().max(120).optional(),
  revenuePaise: z.number().int().min(0).optional(),
  trafficSource: z.string().trim().max(80).optional(),
  deviceCategory: z.enum(['desktop', 'mobile', 'tablet']).optional(),
  region: z.string().trim().max(80).optional(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
});

const componentItemSchema = z.object({
  name: z.string().trim().min(1).max(160),
  type: z.enum(['kurti', 'earrings', 'palazzo', 'dupatta', 'top', 'bangles']),
  material: z.string().trim().max(160).default(''),
  individualPricePaise: z.number().int().min(0),
  detail: z.string().trim().max(300).default(''),
  imageUrl: safeUrlSchema.default(''),
  canBuyIndividually: z.boolean().optional(),
  sizes: z.array(z.string().trim().max(24)).optional(),
});

const productUpsertSchema = z.object({
  slug: z.string().trim().max(120).optional(),
  sku: z.string().trim().min(2).max(60),
  barcode: z.string().trim().max(80).optional().default(''),
  name: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().min(2).max(240),
  description: z.string().trim().min(5).max(3000),
  setCategorySlug: z.string().trim().min(2).max(80),
  collectionSlug: z.string().trim().min(2).max(80),
  collectionSlugs: z.array(z.string().trim().min(1).max(80)).optional(),
  occasion: z.string().trim().min(2).max(40),
  pricePaise: z.number().int().min(100),
  originalPricePaise: z.number().int().min(0).nullable().optional(),
  badge: z.string().trim().max(40).nullable().optional(),
  fabric: z.string().trim().min(2).max(200),
  craftsmanship: z.string().trim().min(2).max(240),
  careInstructions: z.string().trim().min(2).max(300),
  colorName: z.string().trim().min(2).max(80),
  colorHex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default('#B69A68'),
  colorVariants: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
        productSlug: z.string().trim().max(120).optional(),
      }),
    )
    .optional(),
  imageUrl: safeUrlSchema.refine((v) => v.length > 0, {
    message: 'Primary product image is required',
  }),
  galleryUrls: z.array(safeUrlSchema).optional(),
  sizes: z.array(z.string().trim().min(1).max(24)).optional(),
  bangleSizes: z.array(z.string().trim().min(1).max(24)).optional(),
  components: z.array(componentItemSchema).optional(),
  stockCount: z.number().int().min(0).max(100000),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
  variantStock: z.record(z.string(), z.number().int().min(0)).optional(),
  deliveryDaysMin: z.number().int().min(1).max(30).optional(),
  deliveryDaysMax: z.number().int().min(1).max(60).optional(),
  isFeatured: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isBestseller: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isKurtiBanglePair: z.boolean().optional(),
  showroomChamber: z.string().trim().max(40).nullable().optional(),
  stockAdjustmentReason: z.string().trim().max(200).optional(),
});

const stockAdjustSchema = z.object({
  newStock: z.number().int().min(0).max(100000),
  variantStock: z.record(z.string(), z.number().int().min(0)).optional(),
  reason: z.string().trim().min(2, 'Enter a reason for the stock change').max(200),
});

const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(80).optional(),
  kind: z.enum(['set', 'collection']),
  shortDescription: z.string().trim().min(4).max(300),
  imageUrl: safeUrlSchema.refine((v) => v.length > 0, {
    message: 'Category image is required',
  }),
  bannerUrl: safeUrlSchema.optional().default(''),
  displayOrder: z.number().int().min(0).max(999).optional(),
});

const categoryUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  shortDescription: z.string().trim().min(4).max(300).optional(),
  imageUrl: safeUrlSchema.optional(),
  bannerUrl: safeUrlSchema.optional(),
  displayOrder: z.number().int().min(0).max(999).optional(),
  productIds: z.array(z.number().int().positive()).optional(),
});

const orderUpdateSchema = z.object({
  status: z.enum(ADMIN_ORDER_STATUSES).optional(),
  paymentStatus: z
    .enum(['pending', 'authorized', 'paid', 'failed', 'refunded', 'cod_pending'])
    .optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  courierPartner: z.string().trim().max(80).optional(),
  internalNotes: z.string().trim().max(2000).optional(),
});

const orderActionSchema = z.object({
  actionType: z.enum(['cancel', 'refund']),
  restockInventory: z.boolean().default(true),
  refundAmountPaise: z.number().int().min(0).optional(),
  reason: z.string().trim().min(3).max(300),
});

const couponSchema = z.object({
  code: z.string().trim().min(3).max(32),
  description: z.string().trim().min(3).max(200),
  discountType: z.enum(['percent', 'flat_paise']),
  discountValue: z.number().int().min(1),
  offerScope: z
    .enum(['all', 'first_order', 'category', 'product', 'bundle'])
    .default('all'),
  applicableCategories: z.array(z.string().trim()).optional(),
  applicableProductIds: z.array(z.number().int().positive()).optional(),
  minOrderPaise: z.number().int().min(0).default(0),
  maxDiscountPaise: z.number().int().min(0).nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  maxUses: z.number().int().min(1).nullable().optional(),
  perUserLimit: z.number().int().min(1).nullable().optional(),
  active: z.boolean().optional().default(true),
});

const cmsUpdateSchema = z.object({
  heroEyebrow: z.string().trim().max(120).optional(),
  heroHeadingLine1: z.string().trim().max(120).optional(),
  heroHeadingLine2: z.string().trim().max(120).optional(),
  heroSupportingTagline: z.string().trim().max(400).optional(),
  heroVideoUrl: safeUrlSchema.optional(),
  heroPosterUrl: safeUrlSchema.optional(),
  announcementText: z.string().trim().max(240).optional(),
  announcementLinkText: z.string().trim().max(120).optional(),
  announcementLinkUrl: safeUrlSchema.optional(),
  homepageBanners: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        eyebrow: z.string().trim().max(100),
        title: z.string().trim().max(140),
        subtitle: z.string().trim().max(300),
        ctaLabel: z.string().trim().max(60),
        ctaLink: safeUrlSchema,
        imageUrl: safeUrlSchema,
      }),
    )
    .optional(),
  featuredProductIds: z.array(z.number().int().positive()).optional(),
  footerDescription: z.string().trim().max(500).optional(),
  footerPhone: z.string().trim().max(120).optional(),
  footerEmail: z.string().trim().email().optional(),
  footerLocations: z.string().trim().max(200).optional(),
  socialInstagramHandle: z.string().trim().max(80).optional(),
  socialInstagramUrl: safeUrlSchema.optional(),
  socialWhatsappUrl: safeUrlSchema.optional(),
  socialPinterestUrl: safeUrlSchema.optional(),
});

const settingsUpdateSchema = z.object({
  storeName: z.string().trim().min(2).max(120).optional(),
  storeLogoUrl: safeUrlSchema.optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().max(60).optional(),
  storeAddress: z.string().trim().max(300).optional(),
  gstin: z.string().trim().max(30).optional(),
  freeShippingThresholdPaise: z.number().int().min(0).optional(),
  standardShippingFeePaise: z.number().int().min(0).optional(),
  expressShippingFeePaise: z.number().int().min(0).optional(),
  taxRatePercent: z.number().min(0).max(28).optional(),
  taxInclusive: z.boolean().optional(),
  analyticsEnabled: z.boolean().optional(),
  emailOrderNotifications: z.boolean().optional(),
  lowStockAlertEmail: z.string().trim().email().optional(),
});

export function createPublicStorefrontRouter() {
  const router = Router();

  // Live CMS + Public safe Store Settings for storefront rendering
  router.get('/storefront/config', async (_req: Request, res: Response) => {
    try {
      const [cms, settings] = await Promise.all([
        getCmsContent(),
        getStoreSettings(),
      ]);
      res.json({
        cms,
        settings: {
          storeName: settings.storeName,
          storeLogoUrl: settings.storeLogoUrl,
          contactEmail: settings.contactEmail,
          contactPhone: settings.contactPhone,
          storeAddress: settings.storeAddress,
          gstin: settings.gstin,
          freeShippingThresholdPaise: settings.freeShippingThresholdPaise,
          standardShippingFeePaise: settings.standardShippingFeePaise,
          expressShippingFeePaise: settings.expressShippingFeePaise,
          taxRatePercent: settings.taxRatePercent,
          taxInclusive: settings.taxInclusive,
          analyticsEnabled: settings.analyticsEnabled,
        },
      });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to load storefront config' });
    }
  });

  // First-party privacy-conscious analytics ingestion endpoint (never stores PII)
  router.post('/analytics/event', async (req: Request, res: Response) => {
    try {
      const parsed = analyticsEventSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid analytics payload' });
      }
      const result = await recordAnalyticsEvent(parsed.data);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Analytics ingestion failed' });
    }
  });

  return router;
}

export function createAdminRouter(publicUploadsDir: string) {
  const router = Router();

  // ==========================================
  // Admin Auth (No public registration — one-time locked bootstrap + login only)
  // ==========================================
  router.get('/auth/status', async (_req: Request, res: Response) => {
    try {
      const status = await getAdminBootstrapStatus();
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Could not check admin status' });
    }
  });

  router.post('/auth/bootstrap', async (req: Request, res: Response) => {
    try {
      const parsed = adminBootstrapSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Check bootstrap fields',
        });
      }
      const result = await bootstrapFirstSuperAdmin(parsed.data);
      res.status(201).json(result);
    } catch (error: any) {
      const status = error.message?.includes('already complete') ? 409 : 400;
      res.status(status).json({ error: error.message || 'Bootstrap failed' });
    }
  });

  router.post('/auth/login', async (req: Request, res: Response) => {
    try {
      const parsed = adminLoginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid credentials',
        });
      }
      const result = await loginAdminWithPassword(parsed.data);
      res.json(result);
    } catch (error: any) {
      res.status(401).json({ error: error.message || 'Invalid credentials' });
    }
  });

  router.get('/auth/me', requireAdmin(), (req: AdminRequest, res: Response) => {
    res.json({
      admin: req.admin,
      roleLabels: ADMIN_ROLE_LABELS,
      roleMatrix: ADMIN_ROLE_PERMISSIONS,
    });
  });

  // ==========================================
  // Secure Media Upload Endpoint (Images/MP4 up to 8MB, magic-byte verified)
  // ==========================================
  router.post(
    '/uploads',
    express.json({ limit: '12mb' }),
    requireAdmin(),
    async (req: AdminRequest, res: Response) => {
      try {
        const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
        const prefix = typeof req.body?.prefix === 'string' ? req.body.prefix : 'media';
        if (!dataUrl) {
          return res.status(400).json({ error: 'Missing file payload.' });
        }
        const saved = await saveValidatedUpload(
          path.resolve(publicUploadsDir),
          dataUrl,
          prefix,
        );
        res.status(201).json(saved);
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Upload rejected.' });
      }
    },
  );

  // ==========================================
  // 1. Dashboard Overview
  // ==========================================
  router.get(
    '/dashboard',
    requireAdmin('dashboard:view'),
    async (req: AdminRequest, res: Response) => {
      try {
        const granRaw = String(req.query.granularity || 'day');
        const granularity =
          granRaw === 'week' || granRaw === 'month' ? granRaw : 'day';
        const data = await getDashboardOverview({
          from: typeof req.query.from === 'string' ? req.query.from : undefined,
          to: typeof req.query.to === 'string' ? req.query.to : undefined,
          granularity,
        });
        res.json(data);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to compute dashboard' });
      }
    },
  );

  // ==========================================
  // 2. Inventory Management & Inventory History
  // ==========================================
  router.get(
    '/inventory',
    requireAdmin('inventory:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const statusRaw = String(req.query.status || 'all');
        const allowed = [
          'all',
          'published',
          'draft',
          'archived',
          'low_stock',
          'out_of_stock',
        ] as const;
        const status = allowed.includes(statusRaw as any)
          ? (statusRaw as (typeof allowed)[number])
          : 'all';

        const data = await listAdminProducts({
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          category:
            typeof req.query.category === 'string' ? req.query.category : undefined,
          status,
          page: Number(req.query.page || 1),
          pageSize: Number(req.query.pageSize || 20),
        });
        res.json(data);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load inventory' });
      }
    },
  );

  router.post(
    '/inventory',
    requireAdmin('inventory:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const parsed = productUpsertSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Check product fields',
          });
        }
        const product = await createAdminProduct(req.admin!, parsed.data);
        res.status(201).json({ product });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not create product' });
      }
    },
  );

  router.patch(
    '/inventory/:id',
    requireAdmin('inventory:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid product ID' });
        }
        const parsed = productUpsertSchema.partial().safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid product update',
          });
        }
        const product = await updateAdminProduct(req.admin!, id, parsed.data);
        res.json({ product });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update product' });
      }
    },
  );

  router.post(
    '/inventory/:id/stock',
    requireAdmin('inventory:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid product ID' });
        }
        const parsed = stockAdjustSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid stock adjustment',
          });
        }
        const result = await adjustProductStockWithLog(req.admin!, {
          productId: id,
          ...parsed.data,
        });
        res.json(result);
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not adjust stock' });
      }
    },
  );

  router.delete(
    '/inventory/:id',
    requireAdmin('inventory:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid product ID' });
        }
        const modeRaw = String(req.query.mode || 'archive');
        const mode =
          modeRaw === 'delete' || modeRaw === 'restore' ? modeRaw : 'archive';
        const result = await archiveOrDeleteAdminProduct(req.admin!, id, mode);
        res.json(result);
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Product action failed' });
      }
    },
  );

  router.get(
    '/inventory/logs',
    requireAdmin('inventory:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const data = await listInventoryLogs({
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          page: Number(req.query.page || 1),
          pageSize: Number(req.query.pageSize || 25),
        });
        res.json(data);
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Failed to load inventory logs' });
      }
    },
  );

  // ==========================================
  // 3. Collections & Matching Sets
  // ==========================================
  router.get(
    '/collections',
    requireAdmin('collections:manage'),
    async (_req: AdminRequest, res: Response) => {
      try {
        const [categoriesList, productsRes] = await Promise.all([
          listAdminCategoriesWithCounts(),
          listAdminProducts({ page: 1, pageSize: 100 }),
        ]);
        res.json({
          categories: categoriesList,
          products: productsRes.products,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load collections' });
      }
    },
  );

  router.post(
    '/collections',
    requireAdmin('collections:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const parsed = categoryCreateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Check collection fields',
          });
        }
        const category = await createAdminCategory(req.admin!, parsed.data);
        res.status(201).json({ category });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not create collection' });
      }
    },
  );

  router.patch(
    '/collections/:id',
    requireAdmin('collections:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid collection ID' });
        }
        const parsed = categoryUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid collection update',
          });
        }
        const category = await updateAdminCategory(req.admin!, id, parsed.data);
        res.json({ category });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update collection' });
      }
    },
  );

  router.patch(
    '/matching-sets/:productId',
    requireAdmin('collections:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const productId = Number(req.params.productId);
        if (!Number.isInteger(productId) || productId <= 0) {
          return res.status(400).json({ error: 'Invalid product ID' });
        }
        const schema = z.object({
          components: z.array(componentItemSchema),
          pricePaise: z.number().int().min(100),
          originalPricePaise: z.number().int().min(0).nullable().optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid matching set payload',
          });
        }
        const product = await updateAdminProduct(req.admin!, productId, parsed.data);
        res.json({ product });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update matching set' });
      }
    },
  );

  // ==========================================
  // 4. Order Management
  // ==========================================
  router.get(
    '/orders',
    requireAdmin('orders:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const data = await listAdminOrders({
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          page: Number(req.query.page || 1),
          pageSize: Number(req.query.pageSize || 20),
        });
        res.json({ ...data, statuses: ADMIN_ORDER_STATUSES });
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load orders' });
      }
    },
  );

  router.get(
    '/orders/:id',
    requireAdmin('orders:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid order ID' });
        }
        const order = await getAdminOrderDetail(id);
        if (!order) return res.status(404).json({ error: 'Order not found' });
        res.json({ order });
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load order' });
      }
    },
  );

  router.patch(
    '/orders/:id',
    requireAdmin('orders:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid order ID' });
        }
        const parsed = orderUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid order update',
          });
        }
        const order = await updateAdminOrder(req.admin!, id, parsed.data);
        res.json({ order });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update order' });
      }
    },
  );

  router.post(
    '/orders/:id/action',
    requireAdmin('orders:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid order ID' });
        }
        const parsed = orderActionSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid order action',
          });
        }
        const order = await processAdminOrderCancellationOrRefund(
          req.admin!,
          id,
          parsed.data,
        );
        res.json({ order });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Order action failed' });
      }
    },
  );

  // ==========================================
  // 5. Customer Management
  // ==========================================
  router.get(
    '/customers',
    requireAdmin('customers:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const data = await listAdminCustomers({
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          page: Number(req.query.page || 1),
          pageSize: Number(req.query.pageSize || 20),
        });
        res.json(data);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load customers' });
      }
    },
  );

  router.get(
    '/customers/detail',
    requireAdmin('customers:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const email = typeof req.query.email === 'string' ? req.query.email : '';
        if (!email) return res.status(400).json({ error: 'Customer email required' });
        const detail = await getAdminCustomerDetail(email);
        res.json(detail);
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Failed to load customer detail' });
      }
    },
  );

  router.patch(
    '/customers/:userId/status',
    requireAdmin('customers:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const userId = Number(req.params.userId);
        const status =
          req.body?.status === 'suspended' ? 'suspended' : 'active';
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(400).json({ error: 'Invalid user ID' });
        }
        const user = await updateCustomerAccountStatus(req.admin!, userId, status);
        res.json({ user });
      } catch (error: any) {
        res
          .status(400)
          .json({ error: error.message || 'Could not update customer status' });
      }
    },
  );

  // ==========================================
  // 6. Website Visitor Analytics
  // ==========================================
  router.get(
    '/analytics',
    requireAdmin('analytics:view'),
    async (req: AdminRequest, res: Response) => {
      try {
        const data = await getAnalyticsReport({
          from: typeof req.query.from === 'string' ? req.query.from : undefined,
          to: typeof req.query.to === 'string' ? req.query.to : undefined,
        });
        res.json(data);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load analytics' });
      }
    },
  );

  // ==========================================
  // 7. Coupons & Offers
  // ==========================================
  router.get(
    '/coupons',
    requireAdmin('coupons:manage'),
    async (_req: AdminRequest, res: Response) => {
      try {
        const list = await listAdminCoupons();
        res.json({ coupons: list });
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load coupons' });
      }
    },
  );

  router.post(
    '/coupons',
    requireAdmin('coupons:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const parsed = couponSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Check coupon fields',
          });
        }
        const coupon = await createAdminCoupon(req.admin!, parsed.data);
        res.status(201).json({ coupon });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not create coupon' });
      }
    },
  );

  router.patch(
    '/coupons/:id',
    requireAdmin('coupons:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid coupon ID' });
        }
        const parsed = couponSchema.partial().safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid coupon update',
          });
        }
        const coupon = await updateAdminCoupon(req.admin!, id, parsed.data);
        res.json({ coupon });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update coupon' });
      }
    },
  );

  router.delete(
    '/coupons/:id',
    requireAdmin('coupons:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid coupon ID' });
        }
        const result = await deleteAdminCoupon(req.admin!, id);
        res.json(result);
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not delete coupon' });
      }
    },
  );

  // ==========================================
  // 8. Content Management (CMS)
  // ==========================================
  router.get(
    '/cms',
    requireAdmin('cms:manage'),
    async (_req: AdminRequest, res: Response) => {
      try {
        const [cms, productsRes] = await Promise.all([
          getCmsContent(),
          listAdminProducts({ page: 1, pageSize: 100 }),
        ]);
        res.json({ cms, products: productsRes.products });
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load CMS content' });
      }
    },
  );

  router.put(
    '/cms',
    requireAdmin('cms:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const parsed = cmsUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid CMS payload',
          });
        }
        const cms = await updateCmsContent(req.admin!, parsed.data);
        res.json({ cms });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not save CMS content' });
      }
    },
  );

  // ==========================================
  // 9. Reviews & Customer Support
  // ==========================================
  router.get(
    '/reviews-support',
    requireAdmin('reviews_support:manage'),
    async (_req: AdminRequest, res: Response) => {
      try {
        const [reviews, inquiries, orderRequests] = await Promise.all([
          listAdminReviews(),
          listAdminInquiries(),
          listAdminOrderRequests(),
        ]);
        res.json({ reviews, inquiries, orderRequests });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Failed to load reviews & support' });
      }
    },
  );

  router.patch(
    '/reviews/:id',
    requireAdmin('reviews_support:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const schema = z.object({
          moderationStatus: z.enum(['approved', 'hidden']).optional(),
          adminReply: z.string().trim().max(1000).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!Number.isInteger(id) || !parsed.success) {
          return res.status(400).json({ error: 'Invalid review update' });
        }
        const review = await moderateAdminReview(req.admin!, id, parsed.data);
        res.json({ review });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update review' });
      }
    },
  );

  router.patch(
    '/inquiries/:id',
    requireAdmin('reviews_support:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const schema = z.object({
          status: z.enum(['open', 'replied', 'resolved']),
          adminReply: z.string().trim().max(2000).default(''),
        });
        const parsed = schema.safeParse(req.body);
        if (!Number.isInteger(id) || !parsed.success) {
          return res.status(400).json({ error: 'Invalid inquiry response' });
        }
        const inquiry = await replyToAdminInquiry(req.admin!, id, parsed.data);
        res.json({ inquiry });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update inquiry' });
      }
    },
  );

  router.patch(
    '/order-requests/:id',
    requireAdmin('reviews_support:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const schema = z.object({
          status: z.enum([
            'Submitted',
            'Under Review',
            'Approved',
            'Refunded',
            'Rejected',
          ]),
          adminNote: z.string().trim().max(1000).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!Number.isInteger(id) || !parsed.success) {
          return res.status(400).json({ error: 'Invalid request update' });
        }
        const request = await updateAdminOrderRequest(req.admin!, id, parsed.data);
        res.json({ request });
      } catch (error: any) {
        res
          .status(400)
          .json({ error: error.message || 'Could not update order request' });
      }
    },
  );

  // ==========================================
  // 10. Reports
  // ==========================================
  router.get(
    '/reports',
    requireAdmin('reports:view'),
    async (req: AdminRequest, res: Response) => {
      try {
        const rawType = String(req.query.type || 'daily_sales');
        const allowed: AdminReportType[] = [
          'daily_sales',
          'monthly_sales',
          'product_performance',
          'inventory',
          'customers',
          'orders',
          'revenue',
        ];
        const reportType = allowed.includes(rawType as AdminReportType)
          ? (rawType as AdminReportType)
          : 'daily_sales';

        const report = await generateAdminReport({
          reportType,
          from: typeof req.query.from === 'string' ? req.query.from : undefined,
          to: typeof req.query.to === 'string' ? req.query.to : undefined,
        });
        res.json(report);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to generate report' });
      }
    },
  );

  // ==========================================
  // 11. Settings, RBAC Admin Accounts & Audit Logs
  // ==========================================
  router.get(
    '/settings',
    requireAdmin('settings:manage'),
    async (_req: AdminRequest, res: Response) => {
      try {
        const settings = await getStoreSettings();
        const rzp = getRazorpayConfig();
        // NEVER expose secret keys — read-only configuration status only
        res.json({
          settings,
          paymentStatus: {
            razorpayConfigured: rzp.configured,
            isTestMode: rzp.isTestMode,
            webhookConfigured: rzp.webhookConfigured,
            keyIdPreview: rzp.configured
              ? `${rzp.keyId.slice(0, 10)}••••`
              : 'Not configured',
          },
          roleMatrix: ADMIN_ROLE_PERMISSIONS,
          roleLabels: ADMIN_ROLE_LABELS,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load settings' });
      }
    },
  );

  router.put(
    '/settings',
    requireAdmin('settings:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const parsed = settingsUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid settings payload',
          });
        }
        const settings = await updateStoreSettings(req.admin!, parsed.data);
        res.json({ settings });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not save settings' });
      }
    },
  );

  router.get(
    '/users',
    requireAdmin('admins:manage'),
    async (_req: AdminRequest, res: Response) => {
      try {
        const admins = await listAdminAccounts();
        res.json({
          admins,
          roleLabels: ADMIN_ROLE_LABELS,
          roleMatrix: ADMIN_ROLE_PERMISSIONS,
        });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Failed to load admin accounts' });
      }
    },
  );

  router.post(
    '/users',
    requireAdmin('admins:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const parsed = createAdminUserSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid admin account data',
          });
        }
        const admin = await createAdminAccount(req.admin!, parsed.data);
        res.status(201).json({ admin });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not create admin' });
      }
    },
  );

  router.patch(
    '/users/:id',
    requireAdmin('admins:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'Invalid admin ID' });
        }
        const parsed = updateAdminUserSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid admin update',
          });
        }
        const admin = await updateAdminAccount(req.admin!, id, parsed.data);
        res.json({ admin });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Could not update admin' });
      }
    },
  );

  router.get(
    '/audit-logs',
    requireAdmin('settings:manage'),
    async (req: AdminRequest, res: Response) => {
      try {
        const data = await listAuditLogs({
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          page: Number(req.query.page || 1),
          pageSize: Number(req.query.pageSize || 25),
        });
        res.json(data);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to load audit logs' });
      }
    },
  );

  return router;
}
