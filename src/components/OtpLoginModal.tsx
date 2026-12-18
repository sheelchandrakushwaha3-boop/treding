import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  KeyRound,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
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
  const [showInviteField, setShowInviteField] = useState(false);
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
      if (initialInvite.code) setShowInviteField(true);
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

  const formBody = (
    <>
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {step === 'request' ? (
        <form onSubmit={handleRequestOtp} className="flex-1 flex flex-col gap-4">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="otp-client-mobile"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Mobile Number
              </label>
              <div className="flex items-center h-12 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-[#194BFF] focus-within:ring-2 focus-within:ring-[#194BFF]/15 overflow-hidden transition-all">
                <span className="h-full px-3.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 shrink-0 select-none">
                  +91
                </span>
                <input
                  id="otp-client-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter 10-digit mobile"
                  required
                  className="flex-1 h-full px-3.5 text-base font-mono bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="otp-client-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative flex items-center h-12 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-[#194BFF] focus-within:ring-2 focus-within:ring-[#194BFF]/15 transition-all">
                <Mail className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
                <input
                  id="otp-client-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  required
                  className="flex-1 h-full px-3 text-base bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="otp-client-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Full Name (as per PAN / Aadhaar)
              </label>
              <div className="relative flex items-center h-12 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-[#194BFF] focus-within:ring-2 focus-within:ring-[#194BFF]/15 transition-all">
                <User className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
                <input
                  id="otp-client-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  className="flex-1 h-full px-3 text-base bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            {!initialInvite?.code && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowInviteField((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#194BFF] dark:text-sky-400 py-1 cursor-pointer"
                >
                  <span>Have a Referral / Invite Code?</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${showInviteField ? 'rotate-180' : ''}`}
                  />
                </button>
                {showInviteField && (
                  <input
                    id="otp-invite-code"
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="ANG_XXXXXXXX"
                    className="mt-1.5 w-full h-11 px-3.5 text-sm font-mono uppercase bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#194BFF]"
                  />
                )}
              </div>
            )}
          </div>

          <div className="mt-auto pt-4 space-y-3">
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Instant OTP login followed by quick Aadhaar/PAN KYC verification</span>
            </div>

            <button
              type="submit"
              disabled={busy || mobile.replace(/\D/g, '').length < 10}
              className="w-full h-12 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#194BFF] hover:bg-blue-700 active:scale-[0.99] rounded-xl shadow-lg shadow-blue-600/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              <span>{busy ? 'Sending OTP...' : 'Proceed with OTP'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="flex-1 flex flex-col gap-4">
          <div className="space-y-4">
            {statusMessage && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{statusMessage}</p>
            )}

            {!smsSent && previewOtp && (
              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-sky-950/40 border border-blue-200 dark:border-sky-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[#194BFF] dark:text-sky-300 font-semibold">
                    Instant Verification OTP
                  </div>
                  <div className="text-xl font-mono font-bold text-slate-900 dark:text-sky-100 tracking-[0.25em] mt-0.5">
                    {previewOtp}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOtp(previewOtp)}
                  className="min-h-[40px] px-3.5 text-xs font-semibold rounded-lg bg-[#194BFF] text-white hover:bg-blue-700 cursor-pointer"
                >
                  Auto-fill OTP
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="otp-code-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Enter 6-Digit OTP
              </label>
              <div className="relative flex items-center h-14 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-[#194BFF] focus-within:ring-2 focus-within:ring-[#194BFF]/15">
                <KeyRound className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
                <input
                  id="otp-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="• • • • • •"
                  required
                  className="flex-1 h-full px-3 text-xl font-mono font-bold tracking-[0.35em] text-center bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Edit Mobile / Email
              </button>
              <button
                type="button"
                onClick={() => void handleRequestOtp()}
                disabled={busy}
                className="min-h-[40px] px-2 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Resend OTP
              </button>
            </div>
          </div>

          <div className="mt-auto pt-4">
            <button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="w-full h-12 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] rounded-xl shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{busy ? 'Verifying OTP...' : 'Verify OTP & Continue to KYC'}</span>
            </button>
          </div>
        </form>
      )}
    </>
  );

  if (lockMode) {
    return (
      <div className="min-h-dvh w-full bg-white dark:bg-slate-950 sm:bg-slate-100 sm:dark:bg-slate-950 flex flex-col sm:items-center sm:justify-center sm:p-5">
        <div className="w-full flex-1 sm:flex-initial sm:max-w-[420px] sm:min-h-[740px] sm:max-h-[92dvh] bg-white dark:bg-slate-900 sm:rounded-[28px] sm:border sm:border-slate-200 sm:dark:border-slate-800 sm:shadow-2xl flex flex-col overflow-hidden">
          {/* Native Angel One Mobile Blue Header */}
          <div className="bg-gradient-to-br from-[#194BFF] via-[#163EE0] to-[#0E268A] px-5 pt-6 pb-9 text-white shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="bg-white rounded-xl px-2.5 py-1.5 shadow-xs inline-flex items-center">
                <BrandLogo />
              </div>
              <span className="text-xs font-medium text-blue-100">Step 1 of 3</span>
            </div>

            <div className="mt-5 space-y-1">
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                {step === 'request' ? 'Welcome to Angel 0ne' : 'Verify Mobile OTP'}
              </h1>
              <p className="text-xs sm:text-sm text-blue-100">
                {step === 'request'
                  ? 'Enter mobile number & email to login or open your account'
                  : `6-digit security code for +91 ${mobile}`}
              </p>
            </div>

            {/* Clean 3-Step Onboarding Progress Bar */}
            <div className="mt-4 grid grid-cols-3 gap-1.5" aria-label="Account activation steps">
              <div className="h-1 rounded-full bg-white" />
              <div className="h-1 rounded-full bg-white/30" />
              <div className="h-1 rounded-full bg-white/30" />
            </div>
          </div>

          {/* Curved Mobile Sheet Container */}
          <div className="flex-1 bg-white dark:bg-slate-900 rounded-t-[26px] -mt-5 px-5 pt-6 pb-5 flex flex-col overflow-y-auto">
            {formBody}

            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Install on Home Screen:</span>
                <PWAInstallButton compact label="Install App" />
              </div>
              {onOpenAdminMode && (
                <button
                  type="button"
                  onClick={onOpenAdminMode}
                  className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#194BFF] dark:hover:text-sky-400 underline cursor-pointer"
                >
                  Admin Login
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {step === 'request' ? 'Client Mobile & Email Login' : 'Verify Mobile OTP'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {step === 'request'
                ? 'Verify mobile & email with OTP to connect your account'
                : `Enter 6-digit OTP for +91 ${mobile}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close OTP login modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1 flex flex-col">
          {formBody}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Using on mobile? Install for 1-tap access:
            </span>
            <PWAInstallButton compact label="Install App" />
          </div>
        </div>
      </div>
    </div>
  );
};
