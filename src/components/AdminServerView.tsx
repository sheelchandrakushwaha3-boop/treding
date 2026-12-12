import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  AdminOverviewStats,
  ClientInviteData,
  ServerClientData,
} from '../types/clientAdmin';
import { formatDateTimeIST, formatINR } from '../utils/formatters';

interface AdminServerViewProps {
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onShowToast: (kind: 'success' | 'error', text: string) => void;
}

interface InviteDraftRow {
  id: string;
  name: string;
  mobile: string;
  email: string;
}

function isSafeDataImage(val?: string): boolean {
  return typeof val === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(val);
}

function isSafeDataDocument(val?: string): boolean {
  return (
    typeof val === 'string' &&
    /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/i.test(val)
  );
}

export const AdminServerView: React.FC<AdminServerViewProps> = ({
  adminToken,
  onAdminTokenChange,
  onShowToast,
}) => {
  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  const [hasPasscode, setHasPasscode] = useState(true);
  const [usesEnv, setUsesEnv] = useState(false);
  const [adminEmail, setAdminEmail] = useState('indrashtraa@gamil.com');
  const [editingAdminEmail, setEditingAdminEmail] = useState(false);
  const [adminEmailDraft, setAdminEmailDraft] = useState('indrashtraa@gamil.com');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [clients, setClients] = useState<ServerClientData[]>([]);
  const [invites, setInvites] = useState<ClientInviteData[]>([]);
  const [stats, setStats] = useState<AdminOverviewStats>({
    totalClients: 0,
    pendingKycCount: 0,
    approvedKycCount: 0,
    totalInvites: 0,
    totalAum: 0,
    totalOrders: 0,
  });

  const [activeTab, setActiveTab] = useState<'clients' | 'invites'>('clients');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [kycRemarks, setKycRemarks] = useState('');
  const [fundAmount, setFundAmount] = useState('25000');
  const [actionBusy, setActionBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [inviteRows, setInviteRows] = useState<InviteDraftRow[]>([
    { id: 'row-1', name: '', mobile: '', email: '' },
  ]);

  const checkBootstrap = useCallback(async () => {
    setBootstrapLoading(true);
    try {
      const res = await fetch('/api/admin/bootstrap-status');
      if (res.ok) {
        const data = (await res.json()) as {
          adminEmail?: string;
          hasPasscode: boolean;
          usesEnv: boolean;
        };
        if (data.adminEmail) {
          setAdminEmail(data.adminEmail);
          setAdminEmailDraft(data.adminEmail);
        }
        setHasPasscode(data.hasPasscode);
        setUsesEnv(data.usesEnv);
      }
    } catch {
      // Ignore network failure during initial check
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkBootstrap();
  }, [checkBootstrap]);

  const fetchOverview = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onAdminTokenChange(null);
        onShowToast('error', 'Admin session expired. Please sign in again.');
        return;
      }
      if (!res.ok) throw new Error('Failed to load overview');
      const data = (await res.json()) as {
        adminEmail?: string;
        clients: ServerClientData[];
        invites: ClientInviteData[];
        stats: AdminOverviewStats;
      };
      if (data.adminEmail) {
        setAdminEmail(data.adminEmail);
        setAdminEmailDraft(data.adminEmail);
      }
      setClients(data.clients || []);
      setInvites(data.invites || []);
      setStats(data.stats);
      if (data.clients.length > 0) {
        setSelectedClientId((prev) =>
          prev && data.clients.some((c) => c.id === prev) ? prev : data.clients[0].id
        );
      }
    } catch {
      onShowToast('error', 'Unable to fetch Admin Server records.');
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, onAdminTokenChange, onShowToast]);

  useEffect(() => {
    if (adminToken) {
      void fetchOverview();
    }
  }, [adminToken, fetchOverview]);

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!hasPasscode) {
      if (password.length < 6) {
        setAuthError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }
    setAuthBusy(true);
    try {
      const endpoint = hasPasscode ? '/api/admin/login' : '/api/admin/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail.trim(), password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        adminEmail?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      if (data.adminEmail) {
        setAdminEmail(data.adminEmail);
        setAdminEmailDraft(data.adminEmail);
      }
      setPassword('');
      setConfirmPassword('');
      setHasPasscode(true);
      onAdminTokenChange(data.token);
      onShowToast('success', 'Signed in to Angel 0ne Admin Server.');
    } catch {
      setAuthError('Network error connecting to Admin Server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ email: adminEmailDraft.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; adminEmail?: string };
      if (!res.ok || !data.ok || !data.adminEmail) {
        onShowToast('error', data.error || 'Failed to update Admin Email ID.');
        return;
      }
      setAdminEmail(data.adminEmail);
      setAdminEmailDraft(data.adminEmail);
      setEditingAdminEmail(false);
      onShowToast('success', `Admin Email ID updated to ${data.adminEmail}.`);
    } catch {
      onShowToast('error', 'Network error updating Admin Email ID.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleGenerateInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const payload = inviteRows
        .filter((r) => r.mobile.trim() || r.email.trim())
        .map((r) => ({
          name: r.name.trim(),
          mobile: r.mobile.trim(),
          email: r.email.trim(),
        }));
      if (payload.length === 0) {
        onShowToast('error', 'Enter at least one client mobile number and email.');
        return;
      }
      const res = await fetch('/api/admin/invites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ invites: payload }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        created?: ClientInviteData[];
        errors?: string[];
      };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Unable to create invites.');
        return;
      }
      setInviteRows([{ id: `row-${Date.now()}`, name: '', mobile: '', email: '' }]);
      onShowToast(
        'success',
        `Created ${data.created?.length ?? 0} client app download invite link(s).`
      );
      await fetchOverview();
    } catch {
      onShowToast('error', 'Network error creating invite links.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/invites/${encodeURIComponent(code)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) throw new Error('Failed');
      onShowToast('success', `Revoked invite ${code}.`);
      await fetchOverview();
    } catch {
      onShowToast('error', 'Could not revoke invite.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleKycDecision = async (clientId: string, decision: 'APPROVED' | 'REJECTED') => {
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/kyc-decision', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          clientId,
          decision,
          remarks: kycRemarks.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'KYC decision failed.');
        return;
      }
      setKycRemarks('');
      onShowToast('success', `Client KYC ${decision.toLowerCase()}.`);
      await fetchOverview();
    } catch {
      onShowToast('error', 'Network error updating KYC status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAdminFunds = async (clientId: string, action: 'CREDIT' | 'DEBIT') => {
    if (!adminToken || actionBusy) return;
    const amt = Number(fundAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onShowToast('error', 'Enter a positive INR amount.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/client-funds', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ clientId, action, amount: amt }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Fund adjustment failed.');
        return;
      }
      onShowToast(
        'success',
        `${action === 'CREDIT' ? 'Credited' : 'Debited'} ${formatINR(amt)} successfully.`
      );
      await fetchOverview();
    } catch {
      onShowToast('error', 'Network error updating client margin.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleClientStatus = async (client: ServerClientData) => {
    if (!adminToken || actionBusy) return;
    const nextStatus = client.status === 'ACTIVE' ? 'FROZEN' : 'ACTIVE';
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/client-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ clientId: client.id, status: nextStatus }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Status update failed.');
        return;
      }
      onShowToast('success', `${client.name} account is now ${nextStatus}.`);
      await fetchOverview();
    } catch {
      onShowToast('error', 'Network error updating account status.');
    } finally {
      setActionBusy(false);
    }
  };

  const buildInviteUrl = (code: string) => {
    if (typeof window === 'undefined') return `/?invite=${code}`;
    return `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
  };

  const handleCopyInvite = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(code));
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      onShowToast('error', 'Unable to copy invite link.');
    }
  };

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.kyc?.panNumber || '').toLowerCase().includes(q)
    );
  }, [clients, searchQuery]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? filteredClients[0] ?? null,
    [clients, selectedClientId, filteredClients]
  );

  // Unauthenticated Admin Gate
  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {bootstrapLoading
                ? 'Checking Admin Server...'
                : hasPasscode
                ? 'Angel 0ne Admin Server Login'
                : 'Claim Admin Server Master Password'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hasPasscode
                ? usesEnv
                  ? 'Authenticated via configured ADMIN_PASSCODE environment secret.'
                  : 'Sign in to manage multiple client app download links, KYC approvals, and live trading margin.'
                : 'First-time setup: create a master password to lock Admin Server operations.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {authError}
            </div>
          )}

          {!bootstrapLoading && (
            <form onSubmit={handleClaimOrLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Admin Email ID
                </label>
                <input
                  id="admin-email-input"
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {hasPasscode ? 'Admin Password' : 'Create Master Password (min 6 chars)'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              {!hasPasscode && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Confirm Master Password
                  </label>
                  <input
                    id="admin-password-confirm"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {authBusy
                  ? 'Authenticating...'
                  : hasPasscode
                  ? 'Unlock Admin Server'
                  : 'Claim Admin Password & Enter'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Summary */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Admin Control Server
              </h1>
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400">
                · {adminEmail}
              </span>
              {!editingAdminEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminEmailDraft(adminEmail);
                    setEditingAdminEmail(true);
                  }}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline"
                >
                  Change Email
                </button>
              )}
            </div>
            {editingAdminEmail ? (
              <form onSubmit={handleSaveAdminEmail} className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  required
                  value={adminEmailDraft}
                  onChange={(e) => setAdminEmailDraft(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingAdminEmail(false)}
                  className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Full operational control: multi-client app download links, Aadhaar/PAN/ITR/photo KYC review, margin credit/debit, and account status
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchOverview()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => onAdminTokenChange(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <LogOut className="w-3.5 h-3.5" />
              Lock Admin
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Clients</div>
            <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {stats.totalClients}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending KYC Reviews</div>
            <div className="text-lg font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {stats.pendingKycCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">App Download Invites</div>
            <div className="text-lg font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5">
              {stats.totalInvites}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Client Margin</div>
            <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {formatINR(stats.totalAum)}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('clients')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'clients'
              ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Clients & KYC Approvals ({clients.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invites')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'invites'
              ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Multi-Client App Download Links ({invites.length})
        </button>
      </div>

      {activeTab === 'invites' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Bulk Invite Generator */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Send App Download Links
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add one or multiple clients to generate personalized PWA download & OTP onboarding URLs.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setInviteRows((prev) => [
                    ...prev,
                    { id: `row-${Date.now()}-${prev.length}`, name: '', mobile: '', email: '' },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Client
              </button>
            </div>

            <form onSubmit={handleGenerateInvites} className="space-y-3">
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {inviteRows.map((row, index) => (
                  <div
                    key={row.id}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                      <span>Client #{index + 1}</span>
                      {inviteRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setInviteRows((prev) => prev.filter((item) => item.id !== row.id))
                          }
                          className="text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Client Name (e.g. Amit Verma)"
                      value={row.name}
                      onChange={(e) =>
                        setInviteRows((prev) =>
                          prev.map((item) =>
                            item.id === row.id ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="tel"
                        required
                        placeholder="10-digit Mobile"
                        value={row.mobile}
                        onChange={(e) =>
                          setInviteRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, mobile: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Email ID"
                        value={row.email}
                        onChange={(e) =>
                          setInviteRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, email: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={actionBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" />
                {actionBusy
                  ? 'Generating Links...'
                  : `Generate ${inviteRows.length} App Download Link${inviteRows.length > 1 ? 's' : ''}`}
              </button>
            </form>
          </div>

          {/* Generated Invites Table */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Active Client Download Links
            </h2>

            {invites.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No invite links created yet. Add one or more clients on the left to generate shareable download links.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {invites.map((inv) => {
                  const linkUrl = buildInviteUrl(inv.code);
                  const shareText = `Hello ${inv.name || 'Trader'}, install the Angel 0ne Trading App and complete your OTP Login & KYC here: ${linkUrl}`;
                  const safeWhatsappHref = `https://wa.me/91${inv.mobile.replace(/\D/g, '')}?text=${encodeURIComponent(shareText)}`;
                  const safeMailtoHref = `mailto:${encodeURIComponent(inv.email)}?subject=${encodeURIComponent('Download Angel 0ne Trading App')}&body=${encodeURIComponent(shareText)}`;

                  return (
                    <div key={inv.code} className="py-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {inv.name || 'Invited Trader'}{' '}
                            <span className="text-slate-400 font-normal">·</span>{' '}
                            <span className="font-mono text-slate-600 dark:text-slate-300">
                              +91 {inv.mobile}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {inv.email} · Code <span className="font-mono">{inv.code}</span> ·{' '}
                            <span
                              className={
                                inv.status === 'REGISTERED'
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : inv.status === 'OPENED'
                                  ? 'text-sky-600 dark:text-sky-400 font-semibold'
                                  : 'text-slate-500'
                              }
                            >
                              {inv.status}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyInvite(inv.code)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            {copiedCode === inv.code ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedCode === inv.code ? 'Copied' : 'Copy Link'}
                          </button>
                          <a
                            href={safeWhatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </a>
                          <a
                            href={safeMailtoHref}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-sky-600 text-white hover:bg-sky-700"
                          >
                            <Mail className="w-3 h-3" />
                            Email
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleRevokeInvite(inv.code)}
                            aria-label={`Revoke invite ${inv.code}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {linkUrl}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Client Directory */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client name, mobile, email, PAN..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            {filteredClients.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No registered OTP clients yet. Share an invite link or sign in with Mobile + Email OTP to register a client.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[540px] overflow-y-auto">
                {filteredClients.map((c) => {
                  const selected = selectedClient?.id === c.id;
                  const kycStatus = c.kyc?.status ?? 'NOT_SUBMITTED';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedClientId(c.id)}
                      className={`w-full text-left py-3 px-3 rounded-lg transition-colors ${
                        selected
                          ? 'bg-sky-50/80 dark:bg-sky-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {c.name}
                        </span>
                        <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatINR(c.availableMargin, false)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate font-mono">+91 {c.mobile}</span>
                        <span>
                          <span
                            className={
                              c.status === 'FROZEN'
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {c.status}
                          </span>
                          {' · '}
                          <span
                            className={
                              kycStatus === 'APPROVED'
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : kycStatus === 'PENDING'
                                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                : kycStatus === 'REJECTED'
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : ''
                            }
                          >
                            KYC {kycStatus.replace('_', ' ')}
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Client Inspector & Controls */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            {!selectedClient ? (
              <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
                Select a client from the directory to review KYC documents, live selfie photo, fund balance, and trading permissions.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {selectedClient.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      +91 {selectedClient.mobile} · {selectedClient.email}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Client ID: {selectedClient.id} · Last Login:{' '}
                      {formatDateTimeIST(selectedClient.lastLoginAtMs)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleToggleClientStatus(selectedClient)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      selectedClient.status === 'ACTIVE'
                        ? 'border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                        : 'border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                    }`}
                  >
                    {selectedClient.status === 'ACTIVE' ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Freeze Client Trading
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        Activate Client Account
                      </>
                    )}
                  </button>
                </div>

                {/* Admin Margin & Funds Power Control */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <Wallet className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      Client Wallet & Margin Control
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      Available: <strong>{formatINR(selectedClient.availableMargin)}</strong> · Used:{' '}
                      <strong>{formatINR(selectedClient.usedMargin)}</strong> · Orders:{' '}
                      <strong>{selectedClient.orders.length}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={100}
                      step={500}
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      className="w-36 px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleAdminFunds(selectedClient.id, 'CREDIT')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                    >
                      Credit Funds (+)
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleAdminFunds(selectedClient.id, 'DEBIT')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
                    >
                      Debit Funds (-)
                    </button>
                  </div>
                </div>

                {/* KYC Inspection & Approval */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <UserCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      KYC Documents & Live Photo Review
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {selectedClient.kyc?.status ?? 'NOT SUBMITTED'}
                    </span>
                  </div>

                  {!selectedClient.kyc ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                      Client has not submitted Aadhaar, PAN, ITR, or Live Photo KYC yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                        {isSafeDataImage(selectedClient.kyc.livePhotoDataUrl) && (
                          <div className="space-y-1">
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              Live Selfie Photo
                            </div>
                            <img
                              src={selectedClient.kyc.livePhotoDataUrl}
                              alt={`${selectedClient.name} Live KYC`}
                              className="w-full h-36 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-2 grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Legal Name
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.fullName}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Aadhaar Number
                            </div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.aadhaarNumber}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              PAN Number
                            </div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.panNumber}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              ITR Assessment Year
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.itrAssessmentYear}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              ITR Acknowledgement
                            </div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.itrAckNumber}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Income Slab
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.incomeSlab}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Attached Doc Previews */}
                      <div className="flex flex-wrap gap-2">
                        {[
                          { label: 'Aadhaar Copy', url: selectedClient.kyc.aadhaarDocDataUrl },
                          { label: 'PAN Copy', url: selectedClient.kyc.panDocDataUrl },
                          { label: 'ITR-V Copy', url: selectedClient.kyc.itrDocDataUrl },
                        ]
                          .filter((d) => isSafeDataDocument(d.url))
                          .map((doc) => (
                            <a
                              key={doc.label}
                              href={doc.url}
                              download={`${selectedClient.name.replace(/\s+/g, '_')}_${doc.label}`}
                              className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Download {doc.label}
                            </a>
                          ))}
                      </div>

                      {/* Approval Action */}
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                        <input
                          type="text"
                          value={kycRemarks}
                          onChange={(e) => setKycRemarks(e.target.value)}
                          placeholder="Optional Admin verification remarks..."
                          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleKycDecision(selectedClient.id, 'APPROVED')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve KYC
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleKycDecision(selectedClient.id, 'REJECTED')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject KYC
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
