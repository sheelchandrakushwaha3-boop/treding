import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Link2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  AdminOverviewStats,
  ClientInviteData,
  PaymentUpiMethod,
  ServerClientData,
} from '../types/clientAdmin';
import { formatDateTimeIST, formatINR } from '../utils/formatters';
import {
  buildAndroidManifestXml,
  buildGradleProperties,
  buildMainActivityKt,
} from '../utils/androidProjectTemplates';
import { PWAInstallButton } from './PWAInstallButton';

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
  const [hasResetKey, setHasResetKey] = useState(false);
  const [adminEmail, setAdminEmail] = useState('indrashttraa@gmail.com');
  const [editingAdminEmail, setEditingAdminEmail] = useState(false);
  const [adminEmailDraft, setAdminEmailDraft] = useState('indrashttraa@gmail.com');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  const [editingPassword, setEditingPassword] = useState(false);
  const [currentPasswordDraft, setCurrentPasswordDraft] = useState('');
  const [newPasswordDraft, setNewPasswordDraft] = useState('');

  const [loadingData, setLoadingData] = useState(false);
  const [clients, setClients] = useState<ServerClientData[]>([]);
  const [invites, setInvites] = useState<ClientInviteData[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentUpiMethod[]>([]);
  const [stats, setStats] = useState<AdminOverviewStats>({
    totalClients: 0,
    pendingKycCount: 0,
    approvedKycCount: 0,
    totalInvites: 0,
    totalAum: 0,
    totalOrders: 0,
  });

  const [activeTab, setActiveTab] = useState<'clients' | 'payments' | 'invites'>('clients');
  const [upiLabel, setUpiLabel] = useState('');
  const [upiIdInput, setUpiIdInput] = useState('');
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');
  const [upiQrError, setUpiQrError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [kycRemarks, setKycRemarks] = useState('');
  const [fundAmount, setFundAmount] = useState('25000');
  const [actionBusy, setActionBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [shareBaseUrl, setShareBaseUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin.replace('https://ais-dev-', 'https://ais-pre-');
  });
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [androidPkg, setAndroidPkg] = useState<'com.tradepro.app' | 'com.angel0ne.trading'>(
    'com.tradepro.app'
  );
  const [previewAndroidFile, setPreviewAndroidFile] = useState<
    'MainActivity.kt' | 'AndroidManifest.xml' | 'gradle.properties' | null
  >(null);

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
          hasResetKey?: boolean;
        };
        if (data.adminEmail) {
          setAdminEmail(data.adminEmail);
          setAdminEmailDraft(data.adminEmail);
        }
        setHasPasscode(data.hasPasscode);
        setUsesEnv(data.usesEnv);
        setHasResetKey(Boolean(data.hasResetKey));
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
        shareBaseUrl?: string;
        clients: ServerClientData[];
        invites: ClientInviteData[];
        paymentMethods?: PaymentUpiMethod[];
        stats: AdminOverviewStats;
      };
      if (data.adminEmail) {
        setAdminEmail(data.adminEmail);
        setAdminEmailDraft(data.adminEmail);
      }
      if (data.shareBaseUrl) {
        setShareBaseUrl(data.shareBaseUrl);
      }
      setClients(data.clients || []);
      setInvites(data.invites || []);
      setPaymentMethods(data.paymentMethods || []);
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

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (resetNewPassword.length < 6) {
      setAuthError('New password must be at least 6 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setAuthError('New passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail.trim(),
          recoveryKey: recoveryKey.trim(),
          newPassword: resetNewPassword,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        adminEmail?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Could not reset Admin password.');
        return;
      }
      setRecoveryKey('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setForgotMode(false);
      onAdminTokenChange(data.token);
      onShowToast('success', data.message || 'Admin password reset successfully.');
    } catch {
      setAuthError('Network error resetting Admin password.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || actionBusy) return;
    if (newPasswordDraft.length < 6) {
      onShowToast('error', 'New password must be at least 6 characters.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentPasswordDraft,
          newPassword: newPasswordDraft,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Failed to update Admin password.');
        return;
      }
      setCurrentPasswordDraft('');
      setNewPasswordDraft('');
      setEditingPassword(false);
      onShowToast('success', data.message || 'Admin password updated.');
    } catch {
      onShowToast('error', 'Network error updating Admin password.');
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

  const handleAdminFunds = async (clientId: string, action: 'CREDIT' | 'DEBIT' | 'SET') => {
    if (!adminToken || actionBusy) return;
    const amt = Number(fundAmount);
    if (!Number.isFinite(amt) || (action === 'SET' ? amt < 0 : amt <= 0)) {
      onShowToast(
        'error',
        action === 'SET' ? 'Enter a valid non-negative INR balance.' : 'Enter a positive INR amount.'
      );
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
        action === 'CREDIT'
          ? `Added ${formatINR(amt)} to client wallet.`
          : action === 'DEBIT'
          ? `Reduced ${formatINR(amt)} from client wallet.`
          : `Client balance set to ${formatINR(amt)}.`
      );
      await fetchOverview();
    } catch {
      onShowToast('error', 'Network error updating client margin.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUpiQrError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setUpiQrError('Only JPG, PNG, or WebP QR images are allowed.');
      return;
    }
    if (file.size > 1_300_000) {
      setUpiQrError('QR image is too large. Please upload an image under 1.3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUpiQrDataUrl(reader.result);
      }
    };
    reader.onerror = () => setUpiQrError('Could not read QR image file.');
    reader.readAsDataURL(file);
  };

  const handleAddPaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || actionBusy) return;
    const label = upiLabel.trim();
    const upi = upiIdInput.trim();
    if (label.length < 2) {
      onShowToast('error', 'Enter a label (e.g. Primary GPay / PhonePe UPI).');
      return;
    }
    if (!upi && !upiQrDataUrl) {
      onShowToast('error', 'Provide either a UPI ID or upload a Payment QR Code image.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/payment-methods', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          label,
          upiId: upi,
          qrImageDataUrl: upiQrDataUrl || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        paymentMethods?: PaymentUpiMethod[];
      };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Failed to add UPI / QR code.');
        return;
      }
      setUpiLabel('');
      setUpiIdInput('');
      setUpiQrDataUrl('');
      setUpiQrError(null);
      if (Array.isArray(data.paymentMethods)) {
        setPaymentMethods(data.paymentMethods);
      } else {
        await fetchOverview();
      }
      onShowToast('success', 'UPI ID / QR Code added and visible to clients.');
    } catch {
      onShowToast('error', 'Network error saving UPI / QR code.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleTogglePaymentMethod = async (method: PaymentUpiMethod) => {
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/payment-methods/${encodeURIComponent(method.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ isActive: !method.isActive }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        paymentMethods?: PaymentUpiMethod[];
      };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Could not update UPI / QR visibility.');
        return;
      }
      if (Array.isArray(data.paymentMethods)) {
        setPaymentMethods(data.paymentMethods);
      } else {
        await fetchOverview();
      }
      onShowToast(
        'success',
        `${method.label} is now ${!method.isActive ? 'ACTIVE (visible to clients)' : 'HIDDEN from clients'}.`
      );
    } catch {
      onShowToast('error', 'Network error updating UPI / QR status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeletePaymentMethod = async (method: PaymentUpiMethod) => {
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/admin/payment-methods/${encodeURIComponent(method.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        paymentMethods?: PaymentUpiMethod[];
      };
      if (!res.ok || !data.ok) {
        onShowToast('error', data.error || 'Could not delete UPI / QR entry.');
        return;
      }
      if (Array.isArray(data.paymentMethods)) {
        setPaymentMethods(data.paymentMethods);
      } else {
        await fetchOverview();
      }
      onShowToast('success', `Deleted ${method.label}.`);
    } catch {
      onShowToast('error', 'Network error deleting UPI / QR entry.');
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

  const resolvedBaseUrl = useMemo(() => {
    const clean = shareBaseUrl.trim().replace(/\/+$/, '');
    if (/^https?:\/\/[a-zA-Z0-9.:-]+$/i.test(clean)) return clean;
    if (typeof window === 'undefined') return '';
    return window.location.origin.replace('https://ais-dev-', 'https://ais-pre-');
  }, [shareBaseUrl]);

  const universalLoginUrl = resolvedBaseUrl ? `${resolvedBaseUrl}/mobile` : '/mobile';
  const livePreviewMobileUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/mobile` : universalLoginUrl;
  const adminConsoleUrl = resolvedBaseUrl ? `${resolvedBaseUrl}/admin` : '/admin';

  const buildInviteUrl = (code: string) => {
    if (!resolvedBaseUrl) return `/mobile?invite=${encodeURIComponent(code)}`;
    return `${resolvedBaseUrl}/mobile?invite=${encodeURIComponent(code)}`;
  };

  const handleDownloadTwaManifest = () => {
    const base = resolvedBaseUrl || 'https://your-published-app.run.app';
    let host = 'your-published-app.run.app';
    try {
      host = new URL(base).host;
    } catch {
      // fallback host
    }
    const twaConfig = {
      packageId: 'com.angel0ne.trading',
      host,
      name: 'Angel 0ne',
      launcherName: 'Angel 0ne',
      display: 'standalone',
      themeColor: '#0f172a',
      backgroundColor: '#0f172a',
      startUrl: '/mobile',
      iconUrl: `${base}/pwa-512x512.png`,
      maskableIconUrl: `${base}/pwa-maskable-512x512.png`,
      webManifestUrl: `${base}/manifest.webmanifest`,
      enableNotifications: true,
      appVersionName: '1.0.0',
      appVersionCode: 1,
    };
    const blob = new Blob([JSON.stringify(twaConfig, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'twa-manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('success', 'Downloaded twa-manifest.json for Android APK build.');
  };

  const downloadTextFile = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('success', `Downloaded ${filename} for Android Studio.`);
  };

  const getAndroidFileContent = (
    file: 'MainActivity.kt' | 'AndroidManifest.xml' | 'gradle.properties'
  ): string => {
    const base =
      resolvedBaseUrl ||
      'https://ais-pre-yaovgocvdwutf5egdm4qyc-921765341444.asia-northeast1.run.app';
    if (file === 'MainActivity.kt') {
      return buildMainActivityKt({
        baseUrl: base,
        packageName: androidPkg,
        clientOtpLogin: true,
      });
    }
    if (file === 'AndroidManifest.xml') {
      return buildAndroidManifestXml('Angel 0ne');
    }
    return buildGradleProperties();
  };

  const handleSaveShareUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/share-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ shareBaseUrl: resolvedBaseUrl }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; shareBaseUrl?: string };
      if (!res.ok || !data.ok || !data.shareBaseUrl) {
        onShowToast('error', data.error || 'Could not save base link URL.');
        return;
      }
      setShareBaseUrl(data.shareBaseUrl);
      onShowToast('success', 'Client share link domain saved.');
    } catch {
      onShowToast('error', 'Network error saving share URL.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleImportBulkLines = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: InviteDraftRow[] = [];
    for (let i = 0; i < lines.length && parsed.length < 50; i++) {
      const parts = lines[i].split(/[,;\t|]+/).map((p) => p.trim());
      if (parts.length >= 2) {
        const hasNameFirst = parts.length >= 3;
        parsed.push({
          id: `bulk-${Date.now()}-${i}`,
          name: hasNameFirst ? parts[0] : '',
          mobile: hasNameFirst ? parts[1] : parts[0],
          email: hasNameFirst ? parts[2] : parts[1],
        });
      }
    }
    if (parsed.length === 0) {
      onShowToast('error', 'Format each line as: Name, 10-digit Mobile, Email');
      return;
    }
    setInviteRows(parsed);
    setBulkMode(false);
    setBulkText('');
    onShowToast('success', `Loaded ${parsed.length} client rows. Click Generate Links.`);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(key);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      onShowToast('error', 'Unable to copy link.');
    }
  };

  const handleNativeShare = async (title: string, text: string, url: string) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // User cancelled or unsupported; fallback to copy
      }
    }
    await handleCopyText('universal', url);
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

          {!bootstrapLoading && forgotMode ? (
            <div className="space-y-4">
              {usesEnv ? (
                <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                  <div className="font-bold">Admin Password Environment Secret (ADMIN_PASSCODE) se set hai</div>
                  <p>
                    1. <strong>AI Studio Settings / Secrets</strong> open karein.<br />
                    2. <strong>ADMIN_PASSCODE</strong> naam ka variable dhundhkar naya password save karein.<br />
                    3. App restart / republish karein aur us naye password se login karein.
                  </p>
                  <p className="text-[11px] opacity-90">
                    Note: Admin Login ke liye Gmail ka password nahi lagta — sirf <strong>ADMIN_PASSCODE</strong> aur Email <strong>{adminEmail}</strong> lagta hai.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {hasResetKey
                      ? 'Enter your Admin Recovery Key (ADMIN_RESET_KEY) to set a new master password.'
                      : 'Recovery key set nahi hai. AI Studio Settings / Secrets me ADMIN_RESET_KEY (ya ADMIN_PASSCODE) set karein, phir password reset karein.'}
                  </p>
                  <div>
                    <label
                      htmlFor="admin-reset-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Admin Email ID
                    </label>
                    <input
                      id="admin-reset-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-recovery-key"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Recovery Key (ADMIN_RESET_KEY)
                    </label>
                    <input
                      id="admin-recovery-key"
                      type="password"
                      required
                      value={recoveryKey}
                      onChange={(e) => setRecoveryKey(e.target.value)}
                      placeholder="Enter server recovery key"
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-reset-new-pw"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      New Admin Password (min 6 chars)
                    </label>
                    <input
                      id="admin-reset-new-pw"
                      type="password"
                      required
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-reset-confirm-pw"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="admin-reset-confirm-pw"
                      type="password"
                      required
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {authBusy ? 'Resetting Password...' : 'Reset Admin Password'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setAuthError(null);
                }}
                className="w-full py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                ← Back to Admin Login
              </button>
            </div>
          ) : !bootstrapLoading ? (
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
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {hasPasscode ? 'Admin Password' : 'Create Master Password (min 6 chars)'}
                  </label>
                  {hasPasscode && (
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setAuthError(null);
                      }}
                      className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
                {hasPasscode && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Note: Yeh Gmail ka password nahi hai — yeh Admin Console ka alag password hai.
                  </p>
                )}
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
          ) : null}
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
                    setEditingPassword(false);
                  }}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
                >
                  Change Email
                </button>
              )}
              {!editingPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassword(true);
                    setEditingAdminEmail(false);
                  }}
                  className="text-[11px] font-medium text-sky-600 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-200 underline cursor-pointer"
                >
                  Change Password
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
            ) : editingPassword ? (
              usesEnv ? (
                <div className="mt-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Password is set via <strong>ADMIN_PASSCODE</strong> secret in AI Studio Settings / Secrets. Update it there and restart/republish.
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingPassword(false)}
                    className="font-semibold underline cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleChangePassword} className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    required
                    value={currentPasswordDraft}
                    onChange={(e) => setCurrentPasswordDraft(e.target.value)}
                    placeholder="Current password"
                    className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="password"
                    required
                    value={newPasswordDraft}
                    onChange={(e) => setNewPasswordDraft(e.target.value)}
                    placeholder="New password (min 6)"
                    className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md"
                  >
                    Update Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPassword(false);
                      setCurrentPasswordDraft('');
                      setNewPasswordDraft('');
                    }}
                    className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                </form>
              )
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Full operational control: multi-client app download links, Aadhaar/PAN/ITR/photo KYC review, margin credit/debit, and account status
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton compact label="Download App" />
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
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('clients')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'clients'
              ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Clients &amp; KYC Approvals ({clients.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'payments'
              ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          UPI ID &amp; QR Settings ({paymentMethods.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invites')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'invites'
              ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Multi-Client App Download Links ({invites.length})
        </button>
      </div>

      {activeTab === 'payments' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Add New UPI ID / QR Form (Admin Only) */}
          <form
            onSubmit={handleAddPaymentMethod}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <QrCode className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Add Official UPI ID / QR Code</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sirf Admin yahan se UPI ID aur Payment QR Code add, hide/show ya delete kar sakta hai. Clients ko Add Funds karte waqt sirf active UPI/QR dikhega.
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="admin-upi-label"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Account / Display Label
              </label>
              <input
                id="admin-upi-label"
                type="text"
                required
                value={upiLabel}
                onChange={(e) => setUpiLabel(e.target.value)}
                placeholder="e.g. Main Business UPI (GPay / PhonePe)"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="admin-upi-id"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                UPI ID (Optional if QR uploaded)
              </label>
              <input
                id="admin-upi-id"
                type="text"
                value={upiIdInput}
                onChange={(e) => setUpiIdInput(e.target.value)}
                placeholder="e.g. merchant@okaxis or 9876543210@ybl"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="admin-upi-qr-file"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Upload Payment QR Image (JPG / PNG / WebP, max 1.3 MB)
              </label>
              <input
                id="admin-upi-qr-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleQrFileChange}
                className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 dark:file:bg-sky-950 dark:file:text-sky-300 hover:file:bg-sky-100"
              />
              {upiQrError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{upiQrError}</p>
              )}
              {upiQrDataUrl && isSafeDataImage(upiQrDataUrl) && (
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <img
                    src={upiQrDataUrl}
                    alt="QR Code Preview"
                    className="w-20 h-20 object-contain bg-white rounded border border-slate-200 p-1"
                  />
                  <div className="space-y-1.5 text-xs">
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                      QR Code ready to save
                    </div>
                    <button
                      type="button"
                      onClick={() => setUpiQrDataUrl('')}
                      className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Remove QR image
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={actionBusy}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {actionBusy ? 'Saving...' : 'Save UPI ID / QR Code'}
            </button>
          </form>

          {/* Saved UPI / QR List */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Saved Payment UPI IDs &amp; QR Codes ({paymentMethods.length}/10)
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {paymentMethods.filter((m) => m.isActive).length} active for clients
              </span>
            </div>

            {paymentMethods.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <QrCode className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Abhi koi UPI ID ya QR Code add nahi hai. Left side form se apna official UPI ID / QR upload karein.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {paymentMethods.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3 ${
                      m.isActive
                        ? 'bg-slate-50/70 dark:bg-slate-950/60 border-emerald-200 dark:border-emerald-900/70'
                        : 'bg-slate-50/40 dark:bg-slate-950/30 border-slate-200 dark:border-slate-800 opacity-75'
                    }`}
                  >
                    {m.qrImageDataUrl && isSafeDataImage(m.qrImageDataUrl) ? (
                      <img
                        src={m.qrImageDataUrl}
                        alt={`${m.label} QR`}
                        className="w-20 h-20 object-contain bg-white rounded-lg border border-slate-200 p-1 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                        <QrCode className="w-6 h-6" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {m.label}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            m.isActive
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {m.isActive ? 'ACTIVE' : 'HIDDEN'}
                        </span>
                      </div>
                      {m.upiId && (
                        <div className="text-xs font-mono text-sky-700 dark:text-sky-300 truncate">
                          {m.upiId}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400">
                        Added: {formatDateTimeIST(m.createdAtMs)}
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-col gap-1.5 shrink-0">
                      {m.upiId && (
                        <button
                          type="button"
                          onClick={() => void handleCopyText(m.id, m.upiId)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {copiedCode === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy UPI
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleTogglePaymentMethod(m)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                      >
                        {m.isActive ? (
                          <>
                            <EyeOff className="w-3 h-3" />
                            Hide
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" />
                            Show
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleDeletePaymentMethod(m)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'invites' ? (
        <div className="space-y-5">
          {/* Universal Multi-Client Link & App Domain Configuration */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-6 space-y-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Mobile Client App Link (/mobile)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dedicated mobile-only link for clients (never opens desktop view). Client enters Mobile + Email OTP, completes KYC, and their Angel 0ne mobile trading app opens once verified.
                </p>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-sky-700 dark:text-sky-300 truncate max-w-full">
                    {universalLoginUrl}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyText('universal', universalLoginUrl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900"
                    >
                      {copiedCode === 'universal' ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedCode === 'universal' ? 'Copied' : 'Copy Mobile Link'}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Open Angel 0ne Mobile App, sign in with Mobile + Email OTP & complete KYC: ${universalLoginUrl}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="w-3 h-3" />
                      WhatsApp
                    </a>
                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(
                        universalLoginUrl
                      )}&text=${encodeURIComponent(
                        'Open Angel 0ne Mobile App, verify with Mobile + Email OTP & complete KYC'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-sky-500 text-white hover:bg-sky-600"
                    >
                      <Send className="w-3 h-3" />
                      Telegram
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void handleNativeShare(
                          'Angel 0ne Mobile App',
                          'Open Angel 0ne Mobile App, verify OTP & complete KYC:',
                          universalLoginUrl
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-800 dark:bg-sky-600 text-white hover:bg-slate-700 dark:hover:bg-sky-500"
                    >
                      <Share2 className="w-3 h-3" />
                      Share
                    </button>
                  </div>
                </div>
                {livePreviewMobileUrl !== universalLoginUrl && (
                  <div className="p-2 rounded-lg bg-blue-50/70 dark:bg-sky-950/30 border border-blue-200 dark:border-sky-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      Live Testing Mobile Link:{' '}
                      <span className="font-mono text-[#194BFF] dark:text-sky-300">
                        {livePreviewMobileUrl}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyText('preview-mobile', livePreviewMobileUrl)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 font-semibold rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-sky-800 text-[#194BFF] dark:text-sky-300 shrink-0"
                    >
                      {copiedCode === 'preview-mobile' ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedCode === 'preview-mobile' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Admin Server Direct URL:{' '}
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {adminConsoleUrl}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSaveShareUrl} className="lg:col-span-6 space-y-1.5">
                <label
                  htmlFor="admin-share-base-url"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Published / Public App Domain (for Android client links)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="admin-share-base-url"
                    type="url"
                    required
                    value={shareBaseUrl}
                    onChange={(e) => setShareBaseUrl(e.target.value)}
                    placeholder="https://your-published-app.run.app"
                    className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 rounded-lg shrink-0"
                  >
                    Save Domain
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tip: Click <strong>Publish</strong> in AI Studio to get a public URL and save it here so clients open the app on any Android phone without login walls.
                </p>
              </form>
            </div>

            {/* Android APK Package & Native Android Studio Kit */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Android APK & Android Studio Source Kit (Auto-Connected)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Download ready-to-build <code className="font-mono">MainActivity.kt</code>, <code className="font-mono">AndroidManifest.xml</code>, and <code className="font-mono">gradle.properties</code> connected live to your Angel 0ne server & OTP login (replaces static TradePro templates).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTwaManifest}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download twa-manifest.json
                </button>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Package:</span>
                    <button
                      type="button"
                      onClick={() => setAndroidPkg('com.tradepro.app')}
                      className={`px-2 py-0.5 rounded font-mono border ${
                        androidPkg === 'com.tradepro.app'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      com.tradepro.app
                    </button>
                    <button
                      type="button"
                      onClick={() => setAndroidPkg('com.angel0ne.trading')}
                      className={`px-2 py-0.5 rounded font-mono border ${
                        androidPkg === 'com.angel0ne.trading'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      com.angel0ne.trading
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      ['MainActivity.kt', 'AndroidManifest.xml', 'gradle.properties'] as const
                    ).map((fileName) => (
                      <div key={fileName} className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewAndroidFile((prev) => (prev === fileName ? null : fileName))
                          }
                          className={`px-2 py-1 text-[11px] font-mono ${
                            previewAndroidFile === fileName
                              ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {fileName}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              `android-${fileName}`,
                              getAndroidFileContent(fileName)
                            )
                          }
                          title={`Copy ${fileName}`}
                          className="px-1.5 py-1 border-l border-slate-200 dark:border-slate-700 text-slate-500 hover:text-sky-600"
                        >
                          {copiedCode === `android-${fileName}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(fileName, getAndroidFileContent(fileName))
                          }
                          title={`Download ${fileName}`}
                          className="px-1.5 py-1 border-l border-slate-200 dark:border-slate-700 text-slate-500 hover:text-sky-600"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {previewAndroidFile && (
                  <pre className="max-h-64 overflow-auto p-3 rounded-md bg-slate-900 text-slate-100 text-[11px] font-mono leading-relaxed">
                    {getAndroidFileContent(previewAndroidFile)}
                  </pre>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Bulk Invite Generator */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Personalized Client Links
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pre-fill Name, Mobile & Email for each client.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBulkMode((v) => !v)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                  >
                    {bulkMode ? 'Row Form' : 'Bulk Paste'}
                  </button>
                  {!bulkMode && (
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
                  )}
                </div>
              </div>

              {bulkMode ? (
                <div className="space-y-3">
                  <textarea
                    rows={6}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`Amit Verma, 9876543210, amit@gmail.com\nPriya Singh, 9811223344, priya@gmail.com`}
                    className="w-full p-3 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleImportBulkLines}
                    className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 rounded-lg"
                  >
                    Parse Clients & Preview Rows
                  </button>
                </div>
              ) : (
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
              )}
            </div>

            {/* Generated Invites Table */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Active Client Download Links
                </h2>
                {invites.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        'all',
                        invites
                          .map(
                            (inv) =>
                              `${inv.name || 'Trader'} (+91 ${inv.mobile}): ${buildInviteUrl(inv.code)}`
                          )
                          .join('\n')
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copiedCode === 'all' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedCode === 'all' ? 'All Copied' : 'Copy All Links'}
                  </button>
                )}
              </div>

              {invites.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  No personalized links created yet. Use the Universal Multi-Client Link above or add clients on the left.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {invites.map((inv) => {
                    const linkUrl = buildInviteUrl(inv.code);
                    const shareText = `Hello ${inv.name || 'Trader'}, open the Angel 0ne App on Android and log in with OTP + KYC here: ${linkUrl}`;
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
                              onClick={() => void handleCopyText(inv.code, linkUrl)}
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
                              href={`https://t.me/share/url?url=${encodeURIComponent(
                                linkUrl
                              )}&text=${encodeURIComponent(shareText)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-sky-500 text-white hover:bg-sky-600"
                            >
                              <Send className="w-3 h-3" />
                              Telegram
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

                  <div className="flex flex-wrap gap-1.5">
                    {[1000, 5000, 10000, 25000, 50000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setFundAmount(String(v))}
                        className="px-2 py-1 text-[11px] font-mono font-medium rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-500 cursor-pointer"
                      >
                        ₹{v.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      className="w-36 px-3 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleAdminFunds(selectedClient.id, 'CREDIT')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Add Funds (+)
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleAdminFunds(selectedClient.id, 'DEBIT')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Reduce Funds (-)
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleAdminFunds(selectedClient.id, 'SET')}
                      className="px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Set Exact Balance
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
                              F&amp;O Income Proof
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.incomeProofType === 'BANK_STATEMENT'
                                ? `6-Mo Bank Statement${
                                    selectedClient.kyc.bankStatementBankName
                                      ? ` (${selectedClient.kyc.bankStatementBankName})`
                                      : ''
                                  }`
                                : selectedClient.kyc.incomeProofType === 'ITR' ||
                                  selectedClient.kyc.itrAckNumber
                                ? `ITR (${selectedClient.kyc.itrAssessmentYear || 'AY N/A'})`
                                : 'Skipped (Equity Only)'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {selectedClient.kyc.incomeProofType === 'BANK_STATEMENT'
                                ? 'Statement Period'
                                : 'ITR Acknowledgement'}
                            </div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {selectedClient.kyc.incomeProofType === 'BANK_STATEMENT'
                                ? selectedClient.kyc.bankStatementPeriod || 'Last 6 Months'
                                : selectedClient.kyc.itrAckNumber || '—'}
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
                          {
                            label: '6-Mo Bank Statement',
                            url: selectedClient.kyc.bankStatementDocDataUrl,
                          },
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

                {/* Client Buy / Sell Trade History */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Client Buy / Sell Trade History ({selectedClient.orders.length})
                  </div>
                  {selectedClient.orders.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No Buy or Sell trades recorded for this client yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950">
                            <th className="py-2 px-3">Time</th>
                            <th className="py-2 px-3">Symbol</th>
                            <th className="py-2 px-3">Side</th>
                            <th className="py-2 px-3 text-right">Qty</th>
                            <th className="py-2 px-3 text-right">Price</th>
                            <th className="py-2 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {selectedClient.orders.slice(0, 25).map((ord) => {
                            const px = ord.executedPrice > 0 ? ord.executedPrice : ord.price;
                            return (
                              <tr key={ord.id}>
                                <td className="py-2 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                  {formatDateTimeIST(ord.createdAtMs)}
                                </td>
                                <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">
                                  {ord.symbol}{' '}
                                  <span className="font-normal text-[11px] text-slate-500">
                                    · {ord.product}
                                  </span>
                                </td>
                                <td
                                  className={`py-2 px-3 font-semibold ${
                                    ord.side === 'BUY'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {ord.side}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums">
                                  {ord.quantity}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums">
                                  {formatINR(px)}
                                </td>
                                <td className="py-2 px-3 text-right text-[11px] text-slate-600 dark:text-slate-300">
                                  {ord.status}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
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
