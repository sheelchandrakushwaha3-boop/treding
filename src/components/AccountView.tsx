import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeIndianRupee,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  Eye,
  EyeOff,
  Gift,
  Landmark,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Phone,
  ReceiptText,
  RotateCcw,
  ServerCog,
  ShieldCheck,
  Smartphone,
  Sun,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FundTransaction } from '../types/trading';
import type { ServerClientData } from '../types/clientAdmin';
import { formatDateTimeIST, formatINR } from '../utils/formatters';
import { AdminUpiPaymentPanel } from './AdminUpiPaymentPanel';

interface AccountViewProps {
  user: User | null;
  otpClient: ServerClientData | null;
  displayName: string;
  availableMargin: number;
  usedMargin: number;
  transactions: FundTransaction[];
  darkMode: boolean;
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenOtpLogin: () => void;
  onOpenKyc: () => void;
  onOtpSignOut: () => void;
  onFundTransfer: (
    type: 'DEPOSIT' | 'WITHDRAW',
    amount: number,
    method: 'UPI' | 'NETBANKING' | 'IMPS'
  ) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenHistory: () => void;
  onOpenOrders: () => void;
  onOpenPortfolio: () => void;
  onOpenAdmin?: () => void;
}

type FundSheetReceipt = {
  type: 'DEPOSIT' | 'WITHDRAW';
  amount: number;
  method: string;
  refId: string;
  timestamp: string;
};

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  otpClient,
  displayName,
  availableMargin,
  usedMargin,
  transactions,
  darkMode,
  onToggleTheme,
  onGoogleSignIn,
  onSignOut,
  onOpenOtpLogin,
  onOpenKyc,
  onOtpSignOut,
  onFundTransfer,
  onResetDemo,
  onOpenHistory,
  onOpenOrders,
  onOpenPortfolio,
  onOpenAdmin,
}) => {
  const [hideBalance, setHideBalance] = useState(false);
  const [showMarginBreakdown, setShowMarginBreakdown] = useState(false);
  const [transferMode, setTransferMode] = useState<'DEPOSIT' | 'WITHDRAW' | null>(null);
  const [amountInput, setAmountInput] = useState('10000');
  const [method, setMethod] = useState<'UPI' | 'NETBANKING' | 'IMPS'>('UPI');
  const [upiApp, setUpiApp] = useState<'GPay' | 'PhonePe' | 'Paytm' | 'UPI ID'>('GPay');
  const [upiId, setUpiId] = useState('client@okaxis');
  const [withdrawSpeed, setWithdrawSpeed] = useState<'INSTANT' | 'STANDARD'>('INSTANT');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<FundSheetReceipt | null>(null);

  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [activeInfoSheet, setActiveInfoSheet] = useState<'pledge' | 'charges' | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedRefer, setCopiedRefer] = useState(false);

  const parsedAmount = Number(amountInput) || 0;
  const invalidWithdraw = transferMode === 'WITHDRAW' && parsedAmount > availableMargin;
  const isFrozen = otpClient?.status === 'FROZEN';
  const totalBalance = availableMargin + usedMargin;

  const clientTitle = otpClient?.name || user?.displayName || displayName || 'Trader';
  const clientCode = otpClient?.id || (user ? user.uid.slice(0, 8).toUpperCase() : 'A5248912');
  const initials = clientTitle
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const kycStatus = otpClient?.kyc?.status;
  const maskedBankLabel = otpClient?.kyc?.panNumber
    ? `Primary Verified Bank · PAN ${otpClient.kyc.panNumber}`
    : 'HDFC Bank Ltd · A/C •••• 4821';

  const handleCopyClientId = async () => {
    try {
      await navigator.clipboard.writeText(clientCode);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyReferLink = async () => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/mobile`
        : 'https://angel0ne.app/mobile';
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRefer(true);
      window.setTimeout(() => setCopiedRefer(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const openTransferSheet = (mode: 'DEPOSIT' | 'WITHDRAW') => {
    setReceipt(null);
    setAmountInput(mode === 'DEPOSIT' ? '10000' : String(Math.min(10000, Math.floor(availableMargin)) || 1000));
    setMethod(mode === 'WITHDRAW' && withdrawSpeed === 'INSTANT' ? 'IMPS' : 'UPI');
    setTransferMode((prev) => (prev === mode ? null : mode));
  };

  const handleSubmitFundTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferMode || busy || parsedAmount <= 0 || invalidWithdraw || isFrozen) return;
    setBusy(true);
    try {
      await new Promise((r) => window.setTimeout(r, 450));
      const finalMethod: 'UPI' | 'NETBANKING' | 'IMPS' =
        transferMode === 'WITHDRAW'
          ? withdrawSpeed === 'INSTANT'
            ? 'IMPS'
            : 'NETBANKING'
          : method;

      await onFundTransfer(transferMode, parsedAmount, finalMethod);
      const refNum = `ANG${Math.floor(10000000 + Math.random() * 89999999)}`;
      setReceipt({
        type: transferMode,
        amount: parsedAmount,
        method:
          transferMode === 'DEPOSIT' && finalMethod === 'UPI'
            ? `UPI (${upiApp})`
            : transferMode === 'WITHDRAW'
            ? withdrawSpeed === 'INSTANT'
              ? 'Instant Payout (IMPS)'
              : 'Standard Payout (NEFT)'
            : finalMethod,
        refId: refNum,
        timestamp: formatDateTimeIST(Date.now()),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3.5 pb-20 lg:pb-6 max-w-2xl mx-auto">
      {/* 1. Angel One Mobile Profile Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenKyc}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#194BFF] to-[#0E268A] text-white font-display font-bold text-base flex items-center justify-center shrink-0 shadow-xs">
              {initials || 'A1'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#194BFF] transition-colors">
                  {clientTitle}
                </h1>
                {kycStatus === 'APPROVED' && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    <UserCheck className="w-3 h-3" />
                    Verified
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                  {clientCode}
                </span>
                {otpClient?.mobile && (
                  <span className="truncate">· +91 {otpClient.mobile}</span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyClientId()}
              aria-label="Copy Client ID"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {copiedId ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle Dark Mode"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </section>

      {isFrozen && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
          Account is currently paused by Admin. Fund transfers and new orders are disabled.
        </div>
      )}

      {/* 2. Angel One Trading Balance Card (Exact WITHDRAW + ADD FUNDS Flow) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Trading Balance
                </span>
                <button
                  type="button"
                  onClick={() => setHideBalance((v) => !v)}
                  aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowMarginBreakdown((v) => !v)}
                className="flex items-center gap-1.5 mt-1 cursor-pointer group"
              >
                <span className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {hideBalance ? '₹ ••••••' : formatINR(availableMargin)}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    showMarginBreakdown ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAllTransactions((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer pt-0.5"
            >
              <span>Transaction History</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Expandable Angel One Margin Summary Breakdown */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 font-mono tabular-nums">
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Available Cash
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {hideBalance ? '••••' : formatINR(availableMargin)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Used Margin
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {hideBalance ? '••••' : formatINR(usedMargin)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Total Balance
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {hideBalance ? '••••' : formatINR(totalBalance)}
              </div>
            </div>
          </div>

          {showMarginBreakdown && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-100 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Opening Balance</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {hideBalance ? '••••' : formatINR(totalBalance)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pledged Collateral</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  ₹0.00
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Withdrawable Balance</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {hideBalance ? '••••' : formatINR(availableMargin)}
                </span>
              </div>
            </div>
          )}

          {/* Angel One Exact CTA Pair: WITHDRAW (Outlined) + ADD FUNDS (Solid Blue) */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={isFrozen}
              onClick={() => openTransferSheet('WITHDRAW')}
              className={`h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                transferMode === 'WITHDRAW'
                  ? 'bg-blue-50 dark:bg-sky-950/50 border-[#194BFF] text-[#194BFF] dark:text-sky-300'
                  : 'border-[#194BFF] dark:border-sky-400 text-[#194BFF] dark:text-sky-400 hover:bg-blue-50/40 dark:hover:bg-sky-950/30'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>WITHDRAW</span>
            </button>
            <button
              type="button"
              disabled={isFrozen}
              onClick={() => openTransferSheet('DEPOSIT')}
              className="h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#194BFF] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>ADD FUNDS</span>
            </button>
          </div>
        </div>

        {/* Angel One Add Funds / Withdraw Interactive Process Sheet */}
        {transferMode && (
          <div className="bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            {receipt ? (
              <div className="space-y-4 text-center py-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {receipt.type === 'DEPOSIT'
                      ? 'Funds Added Successfully!'
                      : 'Withdrawal Request Submitted'}
                  </div>
                  <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatINR(receipt.amount)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5 text-left">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Reference ID</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {receipt.refId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Payment Mode</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {receipt.method}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Updated Balance</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatINR(availableMargin)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Time</span>
                    <span className="text-slate-700 dark:text-slate-300">{receipt.timestamp}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setTransferMode(null);
                  }}
                  className="w-full h-11 rounded-xl bg-[#194BFF] hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitFundTransfer} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#194BFF]" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {transferMode === 'DEPOSIT' ? 'Add Funds' : 'Withdraw Funds'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTransferMode(null)}
                    aria-label="Close fund sheet"
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Enter Amount Box */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="acct-transfer-amt"
                      className="font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Enter Amount
                    </label>
                    {transferMode === 'WITHDRAW' && (
                      <button
                        type="button"
                        onClick={() => setAmountInput(String(Math.floor(availableMargin)))}
                        className="text-[#194BFF] dark:text-sky-400 font-mono font-semibold hover:underline cursor-pointer"
                      >
                        Max: {formatINR(availableMargin, false)}
                      </button>
                    )}
                  </div>
                  <div className="relative flex items-center h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus-within:border-[#194BFF] focus-within:ring-2 focus-within:ring-[#194BFF]/15">
                    <span className="pl-3.5 text-base font-mono font-bold text-slate-500">₹</span>
                    <input
                      id="acct-transfer-amt"
                      type="number"
                      min={100}
                      step={100}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="flex-1 h-full px-2.5 text-lg font-mono font-bold tabular-nums bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[1000, 5000, 10000, 25000, 50000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setAmountInput(String(v))}
                        className="px-2.5 py-1.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#194BFF] cursor-pointer"
                      >
                        +₹{v.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Linked Bank Card */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Landmark className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {maskedBankLabel}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Verified Primary Bank Account
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    Primary
                  </span>
                </div>

                {/* Payment Mode / Withdrawal Type */}
                {transferMode === 'DEPOSIT' ? (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Pay Using
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['UPI', 'NETBANKING', 'IMPS'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMethod(m)}
                          className={`py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                            method === m
                              ? 'border-[#194BFF] bg-blue-50/70 dark:bg-sky-950/40 text-[#194BFF] dark:text-sky-400'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {m === 'NETBANKING' ? 'Net Banking' : m}
                        </button>
                      ))}
                    </div>

                    {method === 'UPI' && (
                      <div className="space-y-2.5">
                        <AdminUpiPaymentPanel compact />
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['GPay', 'PhonePe', 'Paytm', 'UPI ID'] as const).map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={`py-2 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                                upiApp === app
                                  ? 'border-[#194BFF] text-[#194BFF] bg-white dark:bg-slate-900'
                                  : 'border-slate-200 dark:border-slate-800 text-slate-500 bg-white/60 dark:bg-slate-900/50'
                              }`}
                            >
                              {app}
                            </button>
                          ))}
                        </div>
                        {upiApp === 'UPI ID' && (
                          <input
                            type="text"
                            value={upiId}
                            onChange={(e) => setUpiId(e.target.value)}
                            placeholder="yourname@okaxis"
                            className="w-full h-11 px-3 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
                          />
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Select Withdrawal Speed
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setWithdrawSpeed('INSTANT')}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          withdrawSpeed === 'INSTANT'
                            ? 'border-[#194BFF] bg-blue-50/70 dark:bg-sky-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Instant Payout
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                          Within 15 mins · IMPS
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWithdrawSpeed('STANDARD')}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          withdrawSpeed === 'STANDARD'
                            ? 'border-[#194BFF] bg-blue-50/70 dark:bg-sky-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Standard Bank
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          1 working day · NEFT
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {invalidWithdraw && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                    Amount exceeds withdrawable balance ({formatINR(availableMargin)}).
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || parsedAmount <= 0 || invalidWithdraw || isFrozen}
                  className={`w-full h-11 px-4 text-xs sm:text-sm font-bold text-white rounded-xl transition-colors disabled:opacity-50 cursor-pointer ${
                    transferMode === 'DEPOSIT'
                      ? 'bg-[#194BFF] hover:bg-blue-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {busy
                    ? 'Processing Request...'
                    : transferMode === 'DEPOSIT'
                    ? `PROCEED TO PAY ₹${parsedAmount.toLocaleString('en-IN')}`
                    : `CONFIRM WITHDRAWAL ₹${parsedAmount.toLocaleString('en-IN')}`}
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* 3. Expandable Transaction History (Pay-in / Pay-out) */}
      {showAllTransactions && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Funds Transaction History ({transactions.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAllTransactions(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Hide
            </button>
          </div>
          {transactions.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              No fund deposits or withdrawals yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {transactions.map((tx) => (
                <div key={tx.id} className="px-4 py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        tx.type === 'DEPOSIT'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'DEPOSIT' ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {tx.type === 'DEPOSIT' ? 'Funds Added' : 'Bank Withdrawal'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tx.method} · {formatDateTimeIST(tx.createdAtMs)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div
                      className={`font-bold ${
                        tx.type === 'DEPOSIT'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'DEPOSIT' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-sans">
                      Success
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. Angel One Reports & Statements Group */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 pt-3.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Reports & Portfolio
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <button
            type="button"
            onClick={onOpenPortfolio}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Profit & Loss (P&L)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Equity holdings, open F&O positions & returns
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                <ReceiptText className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Trades & Charges
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Executed tradebook, brokerage & tax summary
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenOrders}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Statements & Order Book
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Open, executed & cancelled order logs
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveInfoSheet((v) => (v === 'pledge' ? null : 'pledge'))}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pledge Holdings
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Get instant F&O margin against equity shares
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>

        {activeInfoSheet === 'pledge' && (
          <div className="p-4 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-100 dark:border-slate-800 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-slate-100">
                CDSL Margin Pledge Status
              </span>
              <button
                type="button"
                onClick={() => setActiveInfoSheet(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              Pledge your CNC delivery holdings in Portfolio to unlock up to 80% collateral margin for Nifty / BankNifty option selling.
            </p>
            <button
              type="button"
              onClick={onOpenPortfolio}
              className="text-[#194BFF] dark:text-sky-400 font-semibold hover:underline cursor-pointer"
            >
              View Eligible Holdings →
            </button>
          </div>
        )}
      </section>

      {/* 5. Angel One Profile, KYC & Preferences Group */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 pt-3.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Profile & Settings
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <button
            type="button"
            onClick={onOpenKyc}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Profile, Bank & KYC Details
                  </span>
                  {kycStatus === 'APPROVED' && (
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Approved
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {otpClient
                    ? `PAN, Aadhaar, Demat & Bank (${kycStatus ?? 'NOT SUBMITTED'})`
                    : 'Demat, Bank Account, PAN & Nominee details'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveInfoSheet((v) => (v === 'charges' ? null : 'charges'))}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center shrink-0">
                <BadgeIndianRupee className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Brokerage & Margin Plans
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  ₹0 Delivery · Flat ₹20 Intraday & F&O
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => void handleCopyReferLink()}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Refer & Earn
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {copiedRefer ? 'Mobile invite link copied!' : 'Invite friends to open Angel 0ne account'}
                </div>
              </div>
            </div>
            {copiedRefer ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  App Theme ({darkMode ? 'Dark' : 'Light'})
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between Angel Light and Dark mode
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <ServerCog className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Admin Server Console
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Manage clients, mobile links, KYC & live funds
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          )}
        </div>

        {activeInfoSheet === 'charges' && (
          <div className="p-4 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-100 dark:border-slate-800 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-slate-100">
                Angel 0ne Standard Brokerage
              </span>
              <button
                type="button"
                onClick={() => setActiveInfoSheet(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">Equity Delivery</div>
                <div className="font-mono font-bold text-emerald-600 mt-0.5">₹0 Brokerage</div>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">Intraday & F&O</div>
                <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  ₹20 / order
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 6. Angel One Logout / Session Bar */}
      <section className="space-y-3">
        {otpClient ? (
          <button
            type="button"
            onClick={onOtpSignOut}
            className="w-full h-11 inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        ) : user ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-11 inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onOpenOtpLogin}
              className="h-11 inline-flex items-center justify-center gap-2 px-4 text-xs font-bold text-white bg-[#194BFF] hover:bg-blue-700 rounded-xl transition-colors cursor-pointer"
            >
              <Phone className="w-4 h-4" />
              Client OTP Login
            </button>
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="h-11 inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Google Sign-In
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="h-11 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Wallet
            </button>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 py-1">
          <Smartphone className="w-3.5 h-3.5" />
          <span>Angel 0ne Broking · NSE · BSE · NFO · CDSL</span>
        </div>
      </section>
    </div>
  );
};
