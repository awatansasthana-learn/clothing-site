import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  KeyRound,
  Plus,
  Save,
  Settings,
  Shield,
  Upload,
  Users,
} from 'lucide-react';
import {
  createAdminUserApi,
  fetchAdminSettingsApi,
  fetchAdminUsersApi,
  fetchAuditLogsApi,
  updateAdminSettingsApi,
  updateAdminUserApi,
  uploadAdminMediaFile,
} from '../../lib/adminApi';
import type {
  AdminAccountRow,
  AdminProfile,
  AdminRole,
  AuditLogRow,
  StoreSettingsData,
} from '../../types/admin';
import { useStore } from '../../context/StoreContext';

export function AdminSettingsTab({
  currentAdmin,
  onNotify,
}: {
  currentAdmin: AdminProfile;
  onNotify: (msg: string) => void;
}) {
  const { refreshStorefrontConfig } = useStore();
  const canManageAdmins = currentAdmin.permissions.includes('admins:manage');

  const [subTab, setSubTab] = useState<'store' | 'team' | 'audit'>('store');
  const [settings, setSettings] = useState<StoreSettingsData | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<{
    razorpayConfigured: boolean;
    isTestMode: boolean;
    webhookConfigured: boolean;
    keyIdPreview: string;
  } | null>(null);
  const [roleMatrix, setRoleMatrix] = useState<Record<AdminRole, string[]>>({
    super_admin: [],
    inventory_manager: [],
    order_manager: [],
    content_manager: [],
  });
  const [roleLabels, setRoleLabels] = useState<Record<AdminRole, string>>({
    super_admin: 'Super Admin',
    inventory_manager: 'Inventory Manager',
    order_manager: 'Order Manager',
    content_manager: 'Content Manager',
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin accounts
  const [admins, setAdmins] = useState<AdminAccountRow[]>([]);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('inventory_manager');
  const [newPassword, setNewPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditSearch, setAuditSearch] = useState('');

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetchAdminSettingsApi();
      setSettings(res.settings);
      setPaymentStatus(res.paymentStatus);
      setRoleMatrix(res.roleMatrix);
      setRoleLabels(res.roleLabels);
    } catch (err: any) {
      onNotify(err?.message || 'Could not load store settings.');
    }
  }, [onNotify]);

  const loadAdmins = useCallback(async () => {
    if (!canManageAdmins) return;
    try {
      const res = await fetchAdminUsersApi();
      setAdmins(res.admins);
    } catch (err: any) {
      onNotify(err?.message || 'Could not load admin team.');
    }
  }, [canManageAdmins, onNotify]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await fetchAuditLogsApi({
        search: auditSearch.trim() || undefined,
        page: 1,
        pageSize: 50,
      });
      setAuditLogs(res.logs);
    } catch (err: any) {
      onNotify(err?.message || 'Could not load audit logs.');
    }
  }, [auditSearch, onNotify]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (subTab === 'team') loadAdmins();
    if (subTab === 'audit') loadAuditLogs();
  }, [subTab, loadAdmins, loadAuditLogs]);

  const handleUploadLogo = async (file: File | undefined) => {
    if (!file || !settings) return;
    try {
      const res = await uploadAdminMediaFile(file, 'logo');
      setSettings({ ...settings, storeLogoUrl: res.url });
      onNotify('Uploaded store logo. Save Settings to apply.');
    } catch (err: any) {
      onNotify(err?.message || 'Logo upload failed.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const { settings: updated } = await updateAdminSettingsApi(settings);
      setSettings(updated);
      await refreshStorefrontConfig();
      onNotify('Store settings saved to PostgreSQL.');
    } catch (err: any) {
      onNotify(err?.message || 'Could not save store settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      await createAdminUserApi({
        name: newName.trim(),
        email: newEmail.trim(),
        role: newRole,
        password: newPassword,
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      onNotify('Created new staff administrator account.');
      await loadAdmins();
    } catch (err: any) {
      onNotify(err?.message || 'Could not create admin account.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleUpdateAdmin = async (
    target: AdminAccountRow,
    patch: { role?: AdminRole; isActive?: boolean },
  ) => {
    try {
      await updateAdminUserApi(target.id, patch);
      onNotify(`Updated permissions for ${target.email}.`);
      await loadAdmins();
    } catch (err: any) {
      onNotify(err?.message || 'Update failed.');
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('store')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 border font-medium ${
            subTab === 'store'
              ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
              : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Store, Shipping, Tax &amp; Payments</span>
        </button>

        {canManageAdmins && (
          <button
            type="button"
            onClick={() => setSubTab('team')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border font-medium ${
              subTab === 'team'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Admin Accounts &amp; RBAC</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setSubTab('audit')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 border font-medium ${
            subTab === 'audit'
              ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
              : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Security Audit Trail</span>
        </button>
      </div>

      {subTab === 'store' && settings && (
        <form onSubmit={handleSaveSettings} className="space-y-5">
          {/* Store Identity */}
          <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8D9C5] pb-2.5">
              <h3 className="font-serif text-lg text-[#30251F]">
                Store Identity &amp; Contact
              </h3>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">Store Name</label>
                <input
                  required
                  value={settings.storeName}
                  onChange={(e) =>
                    setSettings({ ...settings, storeName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-medium">Store Logo URL (Optional)</label>
                  <label className="inline-flex items-center gap-1 text-[11px] text-[#8C6D3B] cursor-pointer underline">
                    <Upload className="w-3 h-3" />
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadLogo(e.target.files?.[0])}
                    />
                  </label>
                </div>
                <input
                  value={settings.storeLogoUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, storeLogoUrl: e.target.value })
                  }
                  placeholder="Leave blank for serif wordmark"
                  className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Contact Email</label>
                <input
                  type="email"
                  required
                  value={settings.contactEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, contactEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Contact Phone</label>
                <input
                  value={settings.contactPhone}
                  onChange={(e) =>
                    setSettings({ ...settings, contactPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">GSTIN</label>
                <input
                  value={settings.gstin}
                  onChange={(e) =>
                    setSettings({ ...settings, gstin: e.target.value })
                  }
                  className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Low-Stock Alert Email
                </label>
                <input
                  type="email"
                  value={settings.lowStockAlertEmail}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      lowStockAlertEmail: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">Atelier Address</label>
                <input
                  value={settings.storeAddress}
                  onChange={(e) =>
                    setSettings({ ...settings, storeAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
            </div>
          </section>

          {/* Shipping, Tax & Toggles */}
          <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4">
            <h3 className="font-serif text-lg text-[#30251F] border-b border-[#E8D9C5] pb-2">
              Shipping Rules, GST Tax &amp; Privacy Toggles
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-medium mb-1">
                  Free Shipping Threshold (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={Math.round(settings.freeShippingThresholdPaise / 100)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      freeShippingThresholdPaise: Math.max(
                        0,
                        Number(e.target.value) * 100,
                      ),
                    })
                  }
                  className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Standard Shipping (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={Math.round(settings.standardShippingFeePaise / 100)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      standardShippingFeePaise: Math.max(
                        0,
                        Number(e.target.value) * 100,
                      ),
                    })
                  }
                  className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Express Air Shipping (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={Math.round(settings.expressShippingFeePaise / 100)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      expressShippingFeePaise: Math.max(
                        0,
                        Number(e.target.value) * 100,
                      ),
                    })
                  }
                  className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">GST Tax Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  step={0.5}
                  value={settings.taxRatePercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      taxRatePercent: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FAF7F2]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.taxInclusive}
                  onChange={(e) =>
                    setSettings({ ...settings, taxInclusive: e.target.checked })
                  }
                />
                <span>Prices inclusive of GST</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.analyticsEnabled}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      analyticsEnabled: e.target.checked,
                    })
                  }
                />
                <span>Enable First-Party Storefront Analytics</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.emailOrderNotifications}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      emailOrderNotifications: e.target.checked,
                    })
                  }
                />
                <span>Send Email Order Confirmations</span>
              </label>
            </div>
          </section>

          {/* Read-Only Payment Gateway Status (Zero secret exposure) */}
          {paymentStatus && (
            <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-[#E8D9C5] pb-2">
                <KeyRound className="w-4 h-4 text-[#B69A68]" />
                <h3 className="font-serif text-lg text-[#30251F]">
                  Payment Gateway Status (Server Environment Managed)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-3 bg-[#FAF7F2] border border-[#E8D9C5]">
                  <p className="text-[10.5px] uppercase tracking-wider text-[#30251F]/60">
                    Razorpay API
                  </p>
                  <p className="mt-1 font-medium inline-flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-4 h-4 ${
                        paymentStatus.razorpayConfigured
                          ? 'text-[#16A34A]'
                          : 'text-[#D97706]'
                      }`}
                    />
                    <span>
                      {paymentStatus.razorpayConfigured
                        ? paymentStatus.isTestMode
                          ? 'Configured (Test Mode)'
                          : 'Configured (Live Mode)'
                        : 'Not Configured'}
                    </span>
                  </p>
                </div>
                <div className="p-3 bg-[#FAF7F2] border border-[#E8D9C5]">
                  <p className="text-[10.5px] uppercase tracking-wider text-[#30251F]/60">
                    Public Key ID
                  </p>
                  <p className="mt-1 font-mono">{paymentStatus.keyIdPreview}</p>
                </div>
                <div className="p-3 bg-[#FAF7F2] border border-[#E8D9C5]">
                  <p className="text-[10.5px] uppercase tracking-wider text-[#30251F]/60">
                    Webhook Secret
                  </p>
                  <p className="mt-1 font-medium">
                    {paymentStatus.webhookConfigured
                      ? 'Active & Verified'
                      : 'Not Configured'}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#30251F]/55">
                API keys and secrets are managed exclusively via server
                environment variables and are never editable or exposed in the
                browser.
              </p>
            </section>
          )}
        </form>
      )}

      {subTab === 'team' && canManageAdmins && (
        <div className="space-y-6">
          {/* Invite / Create Staff Admin */}
          <form
            onSubmit={handleCreateAdmin}
            className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#E8D9C5] pb-2">
              <Plus className="w-4 h-4 text-[#B69A68]" />
              <h3 className="font-serif text-lg text-[#30251F]">
                Add Administrator Account
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name"
                className="px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@zariandloom.in"
                className="px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as AdminRole)}
                className="px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
              >
                <option value="super_admin">Super Admin</option>
                <option value="inventory_manager">Inventory Manager</option>
                <option value="order_manager">Order Manager</option>
                <option value="content_manager">Content Manager</option>
              </select>
              <input
                type="password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Temporary password (10+ chars)"
                className="px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2]"
              />
            </div>
            <button
              type="submit"
              disabled={creatingAdmin}
              className="px-4 py-2 bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-50"
            >
              {creatingAdmin ? 'Creating...' : 'Create Staff Admin'}
            </button>
          </form>

          {/* Existing Admin Accounts Table */}
          <div className="bg-[#FFFCF8] border border-[#E8D9C5] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                  <th className="py-3 px-4 font-medium">Admin</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Last Login</th>
                  <th className="py-3 px-4 font-medium text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D9C5]/60">
                {admins.map((adm) => (
                  <tr key={adm.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#30251F]">{adm.name}</p>
                      <p className="text-[11px] text-[#30251F]/55">{adm.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        disabled={adm.id === currentAdmin.id}
                        value={adm.role}
                        onChange={(e) =>
                          handleUpdateAdmin(adm, {
                            role: e.target.value as AdminRole,
                          })
                        }
                        className="px-2.5 py-1 border border-[#E8D9C5] bg-[#FAF7F2] disabled:opacity-60"
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="inventory_manager">
                          Inventory Manager
                        </option>
                        <option value="order_manager">Order Manager</option>
                        <option value="content_manager">Content Manager</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 text-[10px] uppercase border ${
                          adm.isActive
                            ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                            : 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]'
                        }`}
                      >
                        {adm.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#30251F]/60">
                      {adm.lastLoginAt
                        ? new Date(adm.lastLoginAt).toLocaleString('en-IN')
                        : 'Never'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {adm.id !== currentAdmin.id && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateAdmin(adm, { isActive: !adm.isActive })
                          }
                          className="px-3 py-1 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                        >
                          {adm.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* RBAC Permission Matrix */}
          <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#B69A68]" />
              <h3 className="font-serif text-lg text-[#30251F]">
                Role-Based Access Control Matrix
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {(Object.keys(roleMatrix) as AdminRole[]).map((roleKey) => (
                <div
                  key={roleKey}
                  className="p-3.5 border border-[#E8D9C5] bg-[#FAF7F2] space-y-2"
                >
                  <p className="font-semibold text-[#30251F]">
                    {roleLabels[roleKey] || roleKey}
                  </p>
                  <ul className="space-y-1 text-[11px] font-mono text-[#30251F]/70">
                    {(roleMatrix[roleKey] || []).map((perm) => (
                      <li key={perm}>• {perm}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'audit' && (
        <div className="bg-[#FFFCF8] border border-[#E8D9C5] space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-xl text-[#30251F]">
              Administrator Security &amp; Activity Audit Trail
            </h3>
            <input
              type="search"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter by admin email, action, or resource..."
              className="w-72 px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2]"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                  <th className="py-2.5 px-3 font-medium">Timestamp</th>
                  <th className="py-2.5 px-3 font-medium">Actor</th>
                  <th className="py-2.5 px-3 font-medium">Action</th>
                  <th className="py-2.5 px-3 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D9C5]/60">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="py-2 px-3 font-mono text-[11px] text-[#30251F]/60 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3">
                      <p className="font-medium text-[#30251F]">
                        {log.adminName}
                      </p>
                      <p className="text-[10.5px] text-[#30251F]/55">
                        {log.adminEmail} ({log.adminRole})
                      </p>
                    </td>
                    <td className="py-2 px-3 font-mono text-[#8C6D3B]">
                      {log.action}
                    </td>
                    <td className="py-2 px-3 text-[#30251F]/80">
                      {log.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
