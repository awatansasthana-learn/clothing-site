import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  Boxes,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquareText,
  Palette,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TicketPercent,
  Users,
  X,
} from 'lucide-react';
import { auth, googleAuthProvider } from '../../lib/firebase';
import {
  bootstrapSuperAdminApi,
  fetchAdminAuthStatus,
  fetchCurrentAdminApi,
  loginAdminApi,
  setAdminSessionToken,
} from '../../lib/adminApi';
import { useStore } from '../../context/StoreContext';
import type {
  AdminBootstrapStatus,
  AdminPermission,
  AdminProfile,
  AdminRole,
} from '../../types/admin';
import { AdminDashboardTab } from './AdminDashboardTab';
import { AdminInventoryTab } from './AdminInventoryTab';
import { AdminCollectionsTab } from './AdminCollectionsTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminCustomersTab } from './AdminCustomersTab';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';
import { AdminCouponsTab } from './AdminCouponsTab';
import { AdminCmsTab } from './AdminCmsTab';
import { AdminReviewsSupportTab } from './AdminReviewsSupportTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminSettingsTab } from './AdminSettingsTab';

type AdminTabKey =
  | 'dashboard'
  | 'inventory'
  | 'collections'
  | 'orders'
  | 'customers'
  | 'analytics'
  | 'coupons'
  | 'cms'
  | 'reviews_support'
  | 'reports'
  | 'settings';

interface NavItem {
  key: AdminTabKey;
  label: string;
  section: string;
  permission: AdminPermission;
  icon: typeof LayoutDashboard;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard Overview',
    section: 'Overview',
    permission: 'dashboard:view',
    icon: LayoutDashboard,
  },
  {
    key: 'inventory',
    label: 'Inventory & Stock',
    section: 'Catalogue',
    permission: 'inventory:manage',
    icon: Boxes,
  },
  {
    key: 'collections',
    label: 'Collections & Sets',
    section: 'Catalogue',
    permission: 'collections:manage',
    icon: Layers,
  },
  {
    key: 'orders',
    label: 'Orders & Invoices',
    section: 'Commerce',
    permission: 'orders:manage',
    icon: ShoppingBag,
  },
  {
    key: 'customers',
    label: 'Customers',
    section: 'Commerce',
    permission: 'customers:manage',
    icon: Users,
  },
  {
    key: 'coupons',
    label: 'Coupons & Offers',
    section: 'Commerce',
    permission: 'coupons:manage',
    icon: TicketPercent,
  },
  {
    key: 'cms',
    label: 'Storefront CMS',
    section: 'Editorial',
    permission: 'cms:manage',
    icon: Palette,
  },
  {
    key: 'reviews_support',
    label: 'Reviews & Support',
    section: 'Editorial',
    permission: 'reviews_support:manage',
    icon: MessageSquareText,
  },
  {
    key: 'analytics',
    label: 'Visitor Analytics',
    section: 'Intelligence',
    permission: 'analytics:view',
    icon: Activity,
  },
  {
    key: 'reports',
    label: 'Reports & Exports',
    section: 'Intelligence',
    permission: 'reports:view',
    icon: FileSpreadsheet,
  },
  {
    key: 'settings',
    label: 'Settings & RBAC',
    section: 'Governance',
    permission: 'settings:manage',
    icon: Settings,
  },
];

const DEFAULT_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  inventory_manager: 'Inventory Manager',
  order_manager: 'Order Manager',
  content_manager: 'Content Manager',
};

function parseTabFromPath(pathname: string): AdminTabKey | null {
  const segment = pathname.replace(/^\/admin\/?/, '').split('/')[0]?.trim();
  if (!segment) return null;
  const match = ADMIN_NAV_ITEMS.find((item) => item.key === segment);
  return match ? match.key : null;
}

export function AdminPortalPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshStorefrontConfig, reloadCatalog } = useStore();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authStatus, setAuthStatus] = useState<AdminBootstrapStatus | null>(null);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [roleLabels, setRoleLabels] = useState<Record<AdminRole, string>>(
    DEFAULT_ROLE_LABELS,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Login & Bootstrap form state
  const [name, setName] = useState('Store Owner');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Admin workspace toast
  const [notice, setNotice] = useState<string | null>(null);

  const notify = useCallback(
    (msg: string) => {
      setNotice(msg);
      // Keep storefront React context fresh whenever catalog/CMS/settings change
      void refreshStorefrontConfig();
      void reloadCatalog();
    },
    [refreshStorefrontConfig, reloadCatalog],
  );

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(t);
  }, [notice]);

  const hydrateSession = useCallback(async () => {
    setCheckingAuth(true);
    setAuthError('');
    try {
      const status = await fetchAdminAuthStatus();
      setAuthStatus(status);
      if (status.suggestedOwnerEmail && !email) {
        setEmail(status.suggestedOwnerEmail);
      }

      try {
        const me = await fetchCurrentAdminApi();
        setAdmin(me.admin);
        if (me.roleLabels) {
          setRoleLabels(me.roleLabels);
        }
      } catch {
        setAdmin(null);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to reach admin service.',
      );
    } finally {
      setCheckingAuth(false);
    }
  }, [email]);

  useEffect(() => {
    void hydrateSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const permittedNavItems = useMemo(() => {
    if (!admin) return [];
    return ADMIN_NAV_ITEMS.filter((item) =>
      admin.permissions.includes(item.permission),
    );
  }, [admin]);

  const requestedTab = parseTabFromPath(location.pathname);

  const activeTab: AdminTabKey = useMemo(() => {
    if (requestedTab) {
      const allowed = permittedNavItems.some((item) => item.key === requestedTab);
      if (allowed) return requestedTab;
    }
    return permittedNavItems[0]?.key ?? 'dashboard';
  }, [permittedNavItems, requestedTab]);

  const unauthorizedRouteRequested = Boolean(
    admin &&
      requestedTab &&
      !permittedNavItems.some((item) => item.key === requestedTab),
  );

  const activeNavMeta = useMemo(
    () =>
      ADMIN_NAV_ITEMS.find((item) => item.key === activeTab) ??
      ADMIN_NAV_ITEMS[0],
    [activeTab],
  );

  const handleSelectTab = (tab: string) => {
    const valid = ADMIN_NAV_ITEMS.find((item) => item.key === tab);
    if (!valid) return;
    if (!admin?.permissions.includes(valid.permission)) {
      setNotice(`Your role does not have access to ${valid.label}.`);
      return;
    }
    navigate(`/admin/${valid.key}`);
    setMobileMenuOpen(false);
  };

  const handleBootstrapSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (password.length < 10) {
      setAuthError('Password must be at least 10 characters long.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await bootstrapSuperAdminApi({
        name: name.trim(),
        email: email.trim(),
        password,
        passcode: passcode.trim() || undefined,
      });
      setAdmin(res.admin);
      setPassword('');
      setPasscode('');
      setAuthStatus((prev) =>
        prev ? { ...prev, needsBootstrap: false } : prev,
      );
      setNotice('Super Admin account initialized. Welcome to Zari & Loom.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Initialization failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      const res = await loginAdminApi({
        email: email.trim(),
        password,
      });
      setAdmin(res.admin);
      setPassword('');
      setNotice(`Signed in as ${res.admin.name}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setAuthError('');
    setSubmitting(true);
    try {
      setAdminSessionToken(null);
      await signInWithPopup(auth, googleAuthProvider);
      const me = await fetchCurrentAdminApi();
      setAdmin(me.admin);
      if (me.roleLabels) setRoleLabels(me.roleLabels);
      setAuthStatus((prev) =>
        prev ? { ...prev, needsBootstrap: false } : prev,
      );
      setNotice(`Signed in via Google as ${me.admin.name}.`);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'This Google account is not authorized for the Admin Portal.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setAdminSessionToken(null);
    setAdmin(null);
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Ignore Firebase sign-out network errors
      }
    }
    navigate('/admin');
  };

  // Group permitted navigation items by section
  const groupedNav = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of permittedNavItems) {
      const existing = map.get(item.section) ?? [];
      existing.push(item);
      map.set(item.section, existing);
    }
    return Array.from(map.entries());
  }, [permittedNavItems]);

  // Loading state
  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center px-6">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto border-2 border-[#B69A68] border-t-transparent rounded-full animate-spin" />
          <p className="font-serif text-xl text-[#30251F] tracking-wide">
            Zari &amp; Loom Atelier Portal
          </p>
          <p className="text-xs uppercase tracking-[0.2em] text-[#7D6B5E]">
            Verifying Administrator Credentials
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated Gate (Bootstrap or Login)
  if (!admin) {
    const needsBootstrap = Boolean(authStatus?.needsBootstrap);
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#30251F] flex flex-col lg:flex-row">
        {/* Left Editorial Panel */}
        <aside className="lg:w-[44%] bg-[#241A14] text-[#FFFCF8] p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#B69A68]/30">
          <div>
            <div className="inline-flex items-center gap-2.5 text-[11px] uppercase tracking-[0.26em] text-[#D7BE92] mb-6">
              <ShieldCheck className="w-4 h-4" />
              Protected Executive Portal
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-light tracking-wide leading-tight text-[#FFFCF8]">
              Zari &amp; Loom
            </h1>
            <p className="mt-2 text-xs uppercase tracking-[0.25em] text-[#B69A68]">
              Matching Sets, Made for Her
            </p>
            <p className="mt-8 text-sm leading-relaxed text-[#E8D9C5]/85 max-w-md">
              Centralized operations suite for inventory, curated matching sets,
              order fulfilment, GST invoicing, customer care, first-party
              visitor intelligence, and live storefront editorial control.
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-[#E8D9C5]/15 space-y-3 text-xs text-[#E8D9C5]/75">
            <div className="flex items-center gap-2.5">
              <Lock className="w-3.5 h-3.5 text-[#B69A68]" />
              <span>Role-Based Access Control (Super Admin &amp; Staff Roles)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#B69A68]" />
              <span>Live PostgreSQL Telemetry — Zero Demo Placeholders</span>
            </div>
            <div className="pt-3">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-[#D7BE92] hover:text-[#FFFCF8] transition-colors uppercase tracking-[0.18em] text-[11px]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Return to Storefront
              </Link>
            </div>
          </div>
        </aside>

        {/* Right Auth Panel */}
        <main className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
          <div className="w-full max-w-md bg-[#FFFCF8] border border-[#E8D9C5] shadow-[0_24px_60px_-28px_rgba(48,37,31,0.22)] p-8 sm:p-10">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#B69A68] mb-2">
              <KeyRound className="w-3.5 h-3.5" />
              {needsBootstrap ? 'One-Time Owner Setup' : 'Authorized Staff Sign-In'}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#30251F]">
              {needsBootstrap
                ? 'Initialize Super Admin'
                : 'Sign In to Atelier Admin'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#6E5D52]">
              {needsBootstrap
                ? 'Create the primary Super Admin account for Zari & Loom. Once completed, public setup locks permanently.'
                : 'Restricted to authorized Zari & Loom administrators. Customer storefront accounts cannot access this portal.'}
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-5 px-4 py-3 bg-[#FDF2F2] border border-[#B77C83]/50 text-[#7F2E37] text-xs leading-relaxed"
              >
                {authError}
              </div>
            )}

            <form
              onSubmit={
                needsBootstrap ? handleBootstrapSubmit : handleLoginSubmit
              }
              className="mt-6 space-y-4"
            >
              {needsBootstrap && (
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#5C4B40] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Store Owner"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#E8D9C5] text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#5C4B40] mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@zariandloom.in"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#E8D9C5] text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#5C4B40] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={needsBootstrap ? 10 : 1}
                    autoComplete={
                      needsBootstrap ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      needsBootstrap
                        ? 'Minimum 10 characters'
                        : 'Enter admin password'
                    }
                    className="w-full px-3.5 py-2.5 pr-10 bg-[#FAF7F2] border border-[#E8D9C5] text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D6B5E] hover:text-[#30251F]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {needsBootstrap && authStatus?.requiresPasscode && (
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#5C4B40] mb-1.5">
                    Bootstrap Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Configured server bootstrap passcode"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#E8D9C5] text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#241A14] hover:bg-[#30251F] text-[#FFFCF8] text-xs uppercase tracking-[0.2em] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Authenticating...'
                  : needsBootstrap
                    ? 'Create Super Admin Account'
                    : 'Sign In to Portal'}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E8D9C5]" />
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#8E7C6E]">
                Or Authorized SSO
              </span>
              <div className="h-px flex-1 bg-[#E8D9C5]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleAdminSignIn}
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#FAF7F2] hover:bg-[#F3E5DF]/70 border border-[#E8D9C5] text-[#30251F] text-xs uppercase tracking-[0.16em] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#B69A68]" />
              {needsBootstrap
                ? 'Continue with Owner Google Account'
                : 'Sign In with Authorized Google Account'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Authenticated Executive Atelier Layout
  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand mark */}
      <div className="px-6 py-6 border-b border-[#E8D9C5]/15">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-serif text-xl tracking-wide text-[#FFFCF8]">
              Zari &amp; Loom
            </p>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#B69A68] mt-0.5">
              Atelier Admin
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-[#E8D9C5] hover:text-white p-1"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Role-filtered Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {groupedNav.map(([section, items]) => (
          <div key={section}>
            <p className="px-3 mb-2 text-[10px] uppercase tracking-[0.22em] text-[#B69A68]/80">
              {section}
            </p>
            <div className="space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeTab === item.key && !unauthorizedRouteRequested;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTab(item.key)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left text-xs tracking-wide transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#B69A68]/20 text-[#FFFCF8] border-l-2 border-[#B69A68]'
                        : 'text-[#E8D9C5]/80 hover:text-[#FFFCF8] hover:bg-white/5 border-l-2 border-transparent'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#D7BE92]' : 'text-[#B69A68]/75'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Admin Identity Footer */}
      <div className="p-4 border-t border-[#E8D9C5]/15 bg-[#1C140F]">
        <div className="px-2 pb-3">
          <p className="text-xs font-medium text-[#FFFCF8] truncate">
            {admin.name}
          </p>
          <p className="text-[11px] text-[#E8D9C5]/65 truncate">{admin.email}</p>
          <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] bg-[#B69A68]/20 text-[#D7BE92] border border-[#B69A68]/35">
            {roleLabels[admin.role] || admin.role}
          </span>
        </div>
        <div className="flex items-center gap-2 pt-2 border-t border-[#E8D9C5]/10">
          <Link
            to="/"
            className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] uppercase tracking-[0.14em] text-[#E8D9C5] hover:text-[#FFFCF8] bg-white/5 hover:bg-white/10 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-[#E8B4B8] hover:text-white bg-white/5 hover:bg-[#7F2E37]/40 transition-colors cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
            Exit
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#30251F] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#241A14] border-r border-[#3E2E24] z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#241A14]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#241A14] z-10 h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-20 bg-[#FFFCF8]/95 backdrop-blur border-b border-[#E8D9C5] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#30251F] hover:bg-[#FAF7F2]"
              aria-label="Open admin navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#B69A68]">
                {activeNavMeta.section}
              </p>
              <h1 className="font-serif text-lg sm:text-xl text-[#30251F] truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-medium text-[#30251F]">
                {admin.name}
              </span>
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#8A7567]">
                {roleLabels[admin.role] || admin.role}
              </span>
            </div>
            <Link
              to="/"
              className="px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:bg-[#F3E5DF]/70 text-[11px] uppercase tracking-[0.14em] text-[#30251F] transition-colors inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#B69A68]" />
              <span className="hidden sm:inline">View Store</span>
            </Link>
          </div>
        </header>

        {/* Active Tab Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {unauthorizedRouteRequested ? (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-10 text-center max-w-lg mx-auto my-12">
              <Lock className="w-8 h-8 mx-auto text-[#B69A68] mb-3" />
              <h2 className="font-serif text-2xl text-[#30251F]">
                Role Access Restricted
              </h2>
              <p className="mt-2 text-sm text-[#6E5D52]">
                Your assigned role ({roleLabels[admin.role] || admin.role}) does
                not include permission for this section.
              </p>
              <button
                type="button"
                onClick={() => handleSelectTab(permittedNavItems[0]?.key || 'dashboard')}
                className="mt-6 px-5 py-2.5 bg-[#241A14] text-[#FFFCF8] text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Return to Permitted Workspace
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <AdminDashboardTab onJumpToTab={handleSelectTab} />
              )}
              {activeTab === 'inventory' && (
                <AdminInventoryTab onNotify={notify} />
              )}
              {activeTab === 'collections' && (
                <AdminCollectionsTab onNotify={notify} />
              )}
              {activeTab === 'orders' && <AdminOrdersTab onNotify={notify} />}
              {activeTab === 'customers' && (
                <AdminCustomersTab onNotify={notify} />
              )}
              {activeTab === 'analytics' && <AdminAnalyticsTab />}
              {activeTab === 'coupons' && <AdminCouponsTab onNotify={notify} />}
              {activeTab === 'cms' && <AdminCmsTab onNotify={notify} />}
              {activeTab === 'reviews_support' && (
                <AdminReviewsSupportTab onNotify={notify} />
              )}
              {activeTab === 'reports' && <AdminReportsTab onNotify={notify} />}
              {activeTab === 'settings' && (
                <AdminSettingsTab currentAdmin={admin} onNotify={notify} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Admin Notification Toast */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 max-w-sm px-5 py-3.5 bg-[#241A14] text-[#FFFCF8] border border-[#B69A68]/60 shadow-2xl text-xs tracking-wide flex items-center gap-3"
        >
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[#E8D9C5]/70 hover:text-white"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
