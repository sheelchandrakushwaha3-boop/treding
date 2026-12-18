import React, { useEffect, useState } from 'react';
import { KeyRound, Mail, Phone, ShieldCheck, User, X } from 'lucide-react';
import type { PublicInvitePreview, ServerClientData } from '../types/clientAdmin';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface OtpLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  lockMode?: boolean;
  initialInvite?: PublicInvitePreview | null;
  onAuthenticated: (token: string, client: ServerClientData) => void;
  onOpenAdminMode?: () => void;
}

export const OtpLoginModal: React.FC<OtpLoginModalProps> = ({
  isOpen,
  onClose,
  lockMode = false,
  initialInvite,
  onAuthenticated,
  onOpenAdminMode,
}) => {
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [otp, setOtp] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [smsSent, setSmsSent] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialInvite) {
      setName(initialInvite.name || '');
      setMobile(initialInvite.mobile || '');
      setEmail(initialInvite.email || '');
      setInviteCode(initialInvite.code || '');
    }
  }, [initialInvite]);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          mobile: mobile.trim(),
          email: email.trim(),
          inviteCode: inviteCode.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        smsSent?: boolean;
        previewOtp?: string;
        mobile?: string;
        email?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to send OTP.');
        return;
      }
      if (data.mobile) setMobile(data.mobile);
      if (data.email) setEmail(data.email);
      setSmsSent(Boolean(data.smsSent));
      setPreviewOtp(data.previewOtp || null);
      setStatusMessage(data.message || '6-digit OTP generated.');
      setStep('verify');
    } catch {
      setError('Network error while requesting OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: mobile.trim(),
          email: email.trim(),
          otp: otp.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        client?: ServerClientData;
      };
      if (!res.ok || !data.ok || !data.token || !data.client) {
        setError(data.error || 'OTP verification failed.');
        return;
      }
      setOtp('');
      setPreviewOtp(null);
      setStep('request');
      onAuthenticated(data.token, data.client);
      if (!lockMode) {
        onClose();
      }
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setBusy(false);
    }
  };

  const card = (
    <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="space-y-1">
          {lockMode && (
            <div className="mb-1.5">
              <BrandLogo />
            </div>
          )}
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {step === 'request' ? 'Client Mobile & Email Login' : 'Verify Mobile OTP'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {step === 'request'
              ? 'Enter your mobile number, email ID & name to get OTP and open your trading account'
              : `Enter the 6-digit OTP sent for +91 ${mobile}`}
          </p>
        </div>
        {!lockMode && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close OTP login modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {lockMode && (
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-medium shrink-0">
          <span className="text-[#194BFF] dark:text-sky-400 font-semibold">
            1. Mobile &amp; Email OTP
          </span>
          <span className="text-slate-300 dark:text-slate-700">→</span>
          <span className="text-slate-400 dark:text-slate-500">2. Submit KYC</span>
          <span className="text-slate-300 dark:text-slate-700">→</span>
          <span className="text-slate-400 dark:text-slate-500">3. Verified &amp; Open</span>
        </div>
      )}

      <div className="p-5 space-y-4 overflow-y-auto">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="space-y-3.5">
            <div>
              <label
                htmlFor="otp-client-mobile"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Mobile Number (10-digit India)
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="otp-client-mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="9876543210"
                  required
                  className="w-full pl-8 pr-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="otp-client-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Email ID
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="otp-client-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@example.com"
                  required
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="otp-client-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Your Full Name (App will open with your name)
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="otp-client-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  required
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {!inviteCode && (
              <div>
                <label
                  htmlFor="otp-invite-code"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Admin Invite Code (optional)
                </label>
                <input
                  id="otp-invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="ANG_XXXXXXXX"
                  className="w-full px-3 py-2 text-xs font-mono uppercase bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors disabled:opacity-50"
            >
              {busy ? 'Sending OTP...' : 'Send 6-Digit OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {statusMessage && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{statusMessage}</p>
            )}

            {!smsSent && previewOtp && (
              <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-sky-700 dark:text-sky-300 font-medium">
                    Instant Verification OTP (SMS Gateway not set)
                  </div>
                  <div className="text-base font-mono font-bold text-sky-900 dark:text-sky-100 tracking-widest">
                    {previewOtp}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOtp(previewOtp)}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded bg-sky-600 text-white hover:bg-sky-700"
                >
                  Auto-fill
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="otp-code-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Enter 6-Digit OTP
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="otp-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  required
                  className="w-full pl-8 pr-3 py-2.5 text-sm font-mono tracking-widest bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {busy
                ? 'Opening Your Account...'
                : `Verify OTP & Open App${name.trim() ? ` as ${name.trim()}` : ''}`}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setError(null);
                }}
                className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Edit Mobile / Email
              </button>
              <button
                type="button"
                onClick={() => void handleRequestOtp()}
                disabled={busy}
                className="text-sky-600 dark:text-sky-400 font-medium hover:underline"
              >
                Resend OTP
              </button>
            </div>
          </form>
        )}

        {!lockMode && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Using on Android? Install for 1-tap access:
            </span>
            <PWAInstallButton compact label="Install App" />
          </div>
        )}

        {lockMode && onOpenAdminMode && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Broker / Operations Team?
            </span>
            <button
              type="button"
              onClick={onOpenAdminMode}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#194BFF] dark:hover:text-sky-400 underline cursor-pointer"
            >
              Admin Server Login
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (lockMode) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      {card}
    </div>
  );
};
