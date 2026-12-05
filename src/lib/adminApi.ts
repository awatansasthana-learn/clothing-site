import { auth } from './firebase';
import type {
  AdminAccountRow,
  AdminBootstrapStatus,
  AdminCategoryRow,
  AdminCouponRow,
  AdminCustomerRow,
  AdminInquiryRow,
  AdminOrderRequestRow,
  AdminOrderRow,
  AdminProductRow,
  AdminProfile,
  AdminReportResponse,
  AdminReviewRow,
  AdminRole,
  AnalyticsReportData,
  AuditLogRow,
  DashboardOverviewData,
  InventoryLogRow,
  ProductComponentItem,
  StorefrontCmsData,
  StoreSettingsData,
} from '../types/admin';

// Admin session token lives strictly in JS memory — NEVER persisted to localStorage/sessionStorage
let inMemoryAdminToken: string | null = null;

export function setAdminSessionToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getAdminSessionToken(): string | null {
  return inMemoryAdminToken;
}

async function resolveAdminBearer(): Promise<string | null> {
  if (inMemoryAdminToken) return inMemoryAdminToken;
  if (auth.currentUser) {
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }
  return null;
}

async function adminFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await resolveAdminBearer();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

// ==========================================
// Auth & Bootstrap
// ==========================================
export function fetchAdminAuthStatus(): Promise<AdminBootstrapStatus> {
  return fetch('/api/admin/auth/status').then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Could not check admin status');
    return data;
  });
}

export async function bootstrapSuperAdminApi(payload: {
  name: string;
  email: string;
  password: string;
  passcode?: string;
}): Promise<{ token: string; admin: AdminProfile }> {
  const res = await fetch('/api/admin/auth/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Setup failed');
  setAdminSessionToken(data.token);
  return data;
}

export async function loginAdminApi(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; admin: AdminProfile }> {
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Invalid credentials');
  setAdminSessionToken(data.token);
  return data;
}

export function fetchCurrentAdminApi(): Promise<{
  admin: AdminProfile;
  roleLabels: Record<AdminRole, string>;
  roleMatrix: Record<AdminRole, string[]>;
}> {
  return adminFetch('/api/admin/auth/me');
}

// ==========================================
// Media Upload Helper (JPG, PNG, WebP, MP4 <= 8MB)
// ==========================================
export async function uploadAdminMediaFile(
  file: File,
  prefix = 'media',
): Promise<{ url: string; filename: string; mimeType: string; sizeBytes: number }> {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('File must be 8 MB or smaller.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
  return adminFetch('/api/admin/uploads', {
    method: 'POST',
    body: JSON.stringify({ dataUrl, prefix }),
  });
}

// ==========================================
// 1. Dashboard Overview
// ==========================================
export function fetchAdminDashboard(params: {
  from?: string;
  to?: string;
  granularity?: 'day' | 'week' | 'month';
}): Promise<DashboardOverviewData> {
  const sp = new URLSearchParams();
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.granularity) sp.set('granularity', params.granularity);
  return adminFetch(`/api/admin/dashboard?${sp.toString()}`);
}

// ==========================================
// 2. Inventory & Logs
// ==========================================
export function fetchAdminInventory(params: {
  search?: string;
  category?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  products: AdminProductRow[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.category) sp.set('category', params.category);
  if (params.status) sp.set('status', params.status);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  return adminFetch(`/api/admin/inventory?${sp.toString()}`);
}

export function createAdminProductApi(
  payload: Record<string, unknown>,
): Promise<{ product: AdminProductRow }> {
  return adminFetch('/api/admin/inventory', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminProductApi(
  id: number,
  payload: Record<string, unknown>,
): Promise<{ product: AdminProductRow }> {
  return adminFetch(`/api/admin/inventory/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function adjustAdminStockApi(
  id: number,
  payload: {
    newStock: number;
    variantStock?: Record<string, number>;
    reason: string;
  },
): Promise<{ product: AdminProductRow; log: InventoryLogRow }> {
  return adminFetch(`/api/admin/inventory/${id}/stock`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function archiveOrDeleteProductApi(
  id: number,
  mode: 'archive' | 'restore' | 'delete',
): Promise<{ deleted?: boolean; archivedInsteadOfDeleted?: boolean; message?: string }> {
  return adminFetch(`/api/admin/inventory/${id}?mode=${mode}`, {
    method: 'DELETE',
  });
}

export function fetchInventoryLogsApi(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ logs: InventoryLogRow[]; total: number; page: number; pageSize: number }> {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  return adminFetch(`/api/admin/inventory/logs?${sp.toString()}`);
}

// ==========================================
// 3. Collections & Matching Sets
// ==========================================
export function fetchAdminCollectionsApi(): Promise<{
  categories: AdminCategoryRow[];
  products: AdminProductRow[];
}> {
  return adminFetch('/api/admin/collections');
}

export function createAdminCollectionApi(payload: {
  name: string;
  slug?: string;
  kind: 'set' | 'collection';
  shortDescription: string;
  imageUrl: string;
  bannerUrl?: string;
  displayOrder?: number;
}): Promise<{ category: AdminCategoryRow }> {
  return adminFetch('/api/admin/collections', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminCollectionApi(
  id: number,
  payload: {
    name?: string;
    shortDescription?: string;
    imageUrl?: string;
    bannerUrl?: string;
    displayOrder?: number;
    productIds?: number[];
  },
): Promise<{ category: AdminCategoryRow }> {
  return adminFetch(`/api/admin/collections/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function updateMatchingSetApi(
  productId: number,
  payload: {
    components: ProductComponentItem[];
    pricePaise: number;
    originalPricePaise?: number | null;
  },
): Promise<{ product: AdminProductRow }> {
  return adminFetch(`/api/admin/matching-sets/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// 4. Orders
// ==========================================
export function fetchAdminOrdersApi(params: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  orders: AdminOrderRow[];
  total: number;
  page: number;
  pageSize: number;
  statuses: string[];
}> {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.status) sp.set('status', params.status);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  return adminFetch(`/api/admin/orders?${sp.toString()}`);
}

export function fetchAdminOrderDetailApi(
  orderId: number,
): Promise<{ order: AdminOrderRow }> {
  return adminFetch(`/api/admin/orders/${orderId}`);
}

export function updateAdminOrderApi(
  orderId: number,
  payload: {
    status?: string;
    paymentStatus?: string;
    trackingNumber?: string;
    courierPartner?: string;
    internalNotes?: string;
  },
): Promise<{ order: AdminOrderRow }> {
  return adminFetch(`/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function processAdminOrderActionApi(
  orderId: number,
  payload: {
    actionType: 'cancel' | 'refund';
    restockInventory: boolean;
    refundAmountPaise?: number;
    reason: string;
  },
): Promise<{ order: AdminOrderRow }> {
  return adminFetch(`/api/admin/orders/${orderId}/action`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// 5. Customers
// ==========================================
export function fetchAdminCustomersApi(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  customers: AdminCustomerRow[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  return adminFetch(`/api/admin/customers?${sp.toString()}`);
}

export function fetchAdminCustomerDetailApi(email: string): Promise<{
  customer: {
    email: string;
    userId: number | null;
    name: string;
    phone: string;
    accountStatus: 'active' | 'suspended' | 'guest';
    createdAt: string;
  };
  orders: AdminOrderRow[];
  inquiries: AdminInquiryRow[];
}> {
  return adminFetch(
    `/api/admin/customers/detail?email=${encodeURIComponent(email)}`,
  );
}

export function updateCustomerStatusApi(
  userId: number,
  status: 'active' | 'suspended',
): Promise<{ user: { id: number; accountStatus: string } }> {
  return adminFetch(`/api/admin/customers/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

// ==========================================
// 6. Visitor Analytics
// ==========================================
export function fetchAdminAnalyticsApi(params: {
  from?: string;
  to?: string;
}): Promise<AnalyticsReportData> {
  const sp = new URLSearchParams();
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  return adminFetch(`/api/admin/analytics?${sp.toString()}`);
}

// ==========================================
// 7. Coupons
// ==========================================
export function fetchAdminCouponsApi(): Promise<{ coupons: AdminCouponRow[] }> {
  return adminFetch('/api/admin/coupons');
}

export function createAdminCouponApi(
  payload: Record<string, unknown>,
): Promise<{ coupon: AdminCouponRow }> {
  return adminFetch('/api/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminCouponApi(
  id: number,
  payload: Record<string, unknown>,
): Promise<{ coupon: AdminCouponRow }> {
  return adminFetch(`/api/admin/coupons/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminCouponApi(id: number): Promise<{ deleted: boolean }> {
  return adminFetch(`/api/admin/coupons/${id}`, { method: 'DELETE' });
}

// ==========================================
// 8. CMS
// ==========================================
export function fetchAdminCmsApi(): Promise<{
  cms: StorefrontCmsData;
  products: AdminProductRow[];
}> {
  return adminFetch('/api/admin/cms');
}

export function updateAdminCmsApi(
  payload: Partial<StorefrontCmsData>,
): Promise<{ cms: StorefrontCmsData }> {
  return adminFetch('/api/admin/cms', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// 9. Reviews & Support
// ==========================================
export function fetchReviewsSupportApi(): Promise<{
  reviews: AdminReviewRow[];
  inquiries: AdminInquiryRow[];
  orderRequests: AdminOrderRequestRow[];
}> {
  return adminFetch('/api/admin/reviews-support');
}

export function moderateReviewApi(
  id: number,
  payload: { moderationStatus?: 'approved' | 'hidden'; adminReply?: string },
): Promise<{ review: AdminReviewRow }> {
  return adminFetch(`/api/admin/reviews/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function replyInquiryApi(
  id: number,
  payload: { status: 'open' | 'replied' | 'resolved'; adminReply: string },
): Promise<{ inquiry: AdminInquiryRow }> {
  return adminFetch(`/api/admin/inquiries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function updateOrderRequestApi(
  id: number,
  payload: {
    status: 'Submitted' | 'Under Review' | 'Approved' | 'Refunded' | 'Rejected';
    adminNote?: string;
  },
): Promise<{ request: AdminOrderRequestRow }> {
  return adminFetch(`/api/admin/order-requests/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// 10. Reports
// ==========================================
export function fetchAdminReportApi(params: {
  type: string;
  from?: string;
  to?: string;
}): Promise<AdminReportResponse> {
  const sp = new URLSearchParams({ type: params.type });
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  return adminFetch(`/api/admin/reports?${sp.toString()}`);
}

// ==========================================
// 11. Settings, Admin Users & Audit Logs
// ==========================================
export function fetchAdminSettingsApi(): Promise<{
  settings: StoreSettingsData;
  paymentStatus: {
    razorpayConfigured: boolean;
    isTestMode: boolean;
    webhookConfigured: boolean;
    keyIdPreview: string;
  };
  roleMatrix: Record<AdminRole, string[]>;
  roleLabels: Record<AdminRole, string>;
}> {
  return adminFetch('/api/admin/settings');
}

export function updateAdminSettingsApi(
  payload: Partial<StoreSettingsData>,
): Promise<{ settings: StoreSettingsData }> {
  return adminFetch('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminUsersApi(): Promise<{
  admins: AdminAccountRow[];
  roleLabels: Record<AdminRole, string>;
  roleMatrix: Record<AdminRole, string[]>;
}> {
  return adminFetch('/api/admin/users');
}

export function createAdminUserApi(payload: {
  name: string;
  email: string;
  role: AdminRole;
  password: string;
}): Promise<{ admin: AdminAccountRow }> {
  return adminFetch('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminUserApi(
  id: number,
  payload: {
    name?: string;
    role?: AdminRole;
    isActive?: boolean;
    password?: string;
  },
): Promise<{ admin: AdminAccountRow }> {
  return adminFetch(`/api/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAuditLogsApi(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ logs: AuditLogRow[]; total: number; page: number; pageSize: number }> {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  return adminFetch(`/api/admin/audit-logs?${sp.toString()}`);
}
