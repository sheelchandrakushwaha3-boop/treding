import React, { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Briefcase,
  Building2,
  ChevronRight,
  ClipboardList,
  FileText,
  History,
  LogIn,
  LogOut,
  Moon,
  Phone,
  RotateCcw,
  ServerCog,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FundTransaction } from '../types/trading';
import type { ServerClientData } from '../types/clientAdmin';
import { formatDateTimeIST, formatINR } from '../utils/formatters';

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
  const [transferMode, setTransferMode] = useState<'DEPOSIT' | 'WITHDRAW' | null>(null);
  const [amountInput, setAmountInput] = useState('25000');
  const [method, setMethod] = useState<'UPI' | 'NETBANKING' | 'IMPS'>('UPI');
  const [upiApp, setUpiApp] = useState<'GPay' | 'PhonePe' | 'Paytm' | 'UPI ID'>('GPay');
  const [upiId, setUpiId] = useState('trader@okaxis');
  const [busy, setBusy] = useState(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferMode || busy || parsedAmount <= 0 || invalidWithdraw || isFrozen) return;
    setBusy(true);
    try {
      await onFundTransfer(transferMode, parsedAmount, method);
      setTransferMode(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-6 max-w-4xl mx-auto">
      {/* Client Profile Header Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#194BFF] text-white font-display font-bold text-base flex items-center justify-center shrink-0">
            {initials || 'A1'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                {clientTitle}
              </h1>
              {otpClient?.kyc?.status === 'APPROVED' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                  <UserCheck className="w-3 h-3" />
                  Verified
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Client ID {clientCode}
              {otpClient?.mobile ? ` · +91 ${otpClient.mobile}` : ''}
              {otpClient?.email ? ` · ${otpClient.email}` : user?.email ? ` · ${user.email}` : ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </section>

      {isFrozen && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          Account is currently frozen by Admin. Fund transfers and new orders are paused.
        </div>
      )}

      {/* Angel One Style Trading Balance & Funds Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Trading Balance
              </div>
              <div className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                {formatINR(availableMargin)}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              View Ledger →
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 font-mono tabular-nums">
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Available Margin
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatINR(availableMargin)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Used Margin
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatINR(usedMargin)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Total Cash
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatINR(totalBalance)}
              </div>
            </div>
          </div>

          {/* Primary Add Funds / Withdraw Buttons matching Angel One */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={isFrozen}
              onClick={() =>
                setTransferMode((prev) => (prev === 'DEPOSIT' ? null : 'DEPOSIT'))
              }
              className="h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#194BFF] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ArrowDownToLine className="w-4 h-4" />
              <span>ADD FUNDS</span>
            </button>
            <button
              type="button"
              disabled={isFrozen}
              onClick={() =>
                setTransferMode((prev) => (prev === 'WITHDRAW' ? null : 'WITHDRAW'))
              }
              className="h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[#194BFF] dark:border-sky-400 text-[#194BFF] dark:text-sky-400 hover:bg-blue-50/50 dark:hover:bg-sky-950/30 text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ArrowUpFromLine className="w-4 h-4" />
              <span>WITHDRAW</span>
            </button>
          </div>
        </div>

        {/* Inline Add / Withdraw Funds Sheet */}
        {transferMode && (
          <form
            onSubmit={handleSubmit}
            className="bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {transferMode === 'DEPOSIT' ? 'Add Funds to Angel 0ne' : 'Withdraw Funds to Bank'}
              </h2>
              <button
                type="button"
                onClick={() => setTransferMode(null)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="acct-transfer-amt"
                  className="font-medium text-slate-700 dark:text-slate-300"
                >
                  Enter Amount (₹)
                </label>
                {transferMode === 'WITHDRAW' && (
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(Math.floor(availableMargin)))}
                    className="text-[#194BFF] dark:text-sky-400 font-mono font-semibold hover:underline cursor-pointer"
                  >
                    Withdrawable {formatINR(availableMargin, false)}
                  </button>
                )}
              </div>
              <input
                id="acct-transfer-amt"
                type="number"
                min={100}
                step={100}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base font-mono font-bold tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
              <div className="flex flex-wrap gap-2">
                {[5000, 10000, 25000, 50000, 100000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmountInput(String(v))}
                    className="px-3 py-1.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#194BFF] cursor-pointer"
                  >
                    +₹{v.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Payment Mode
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

              {method === 'UPI' ? (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['GPay', 'PhonePe', 'Paytm', 'UPI ID'] as const).map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setUpiApp(app)}
                        className={`py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                          upiApp === app
                            ? 'border-[#194BFF] text-[#194BFF] bg-white dark:bg-slate-900'
                            : 'border-slate-200 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="Enter UPI ID (e.g. name@okaxis)"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs">
                  <Building2 className="w-4 h-4 text-[#194BFF] shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      HDFC Bank Ltd · A/C •••• 4821
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Primary Verified Bank Account (IMPS / NEFT)
                    </div>
                  </div>
                </div>
              )}
            </div>

            {invalidWithdraw && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                Withdrawal exceeds available balance ({formatINR(availableMargin)}).
              </p>
            )}

            <button
              type="submit"
              disabled={busy || parsedAmount <= 0 || invalidWithdraw || isFrozen}
              className={`w-full py-3 px-4 text-xs sm:text-sm font-bold text-white rounded-xl transition-colors disabled:opacity-50 cursor-pointer ${
                transferMode === 'DEPOSIT'
                  ? 'bg-[#194BFF] hover:bg-blue-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {busy
                ? 'Processing...'
                : transferMode === 'DEPOSIT'
                ? `PROCEED TO ADD ₹${parsedAmount.toLocaleString('en-IN')}`
                : `CONFIRM WITHDRAW ₹${parsedAmount.toLocaleString('en-IN')}`}
            </button>
          </form>
        )}
      </section>

      {/* Recent Fund Transactions */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Recent Funds Transactions
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {transactions.length} entries
          </span>
        </div>
        {transactions.length === 0 ? (
          <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
            No deposits or withdrawals recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.slice(0, 6).map((tx) => (
              <div key={tx.id} className="px-5 py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {tx.type === 'DEPOSIT' ? 'Funds Added' : 'Bank Withdrawal'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {tx.method} · {formatDateTimeIST(tx.createdAtMs)}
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
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    Success
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Angel One Account Menu Rows */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={onOpenPortfolio}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <Briefcase className="w-4 h-4 text-[#194BFF] dark:text-sky-400" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Portfolio & Holdings
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                View equity holdings, open F&O positions & P&L
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={onOpenOrders}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <ClipboardList className="w-4 h-4 text-[#194BFF] dark:text-sky-400" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Order Book & Positions
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Open, pending, and executed orders
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <History className="w-4 h-4 text-[#194BFF] dark:text-sky-400" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Trades & Charges Report
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Full tradebook, brokerage & P&L history
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={onOpenKyc}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <FileText className="w-4 h-4 text-[#194BFF] dark:text-sky-400" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Profile, Bank & KYC Details
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {otpClient
                  ? `KYC Status: ${otpClient.kyc?.status ?? 'NOT SUBMITTED'}`
                  : 'Aadhaar, PAN, Bank & Demat profile'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        {onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <ServerCog className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Admin Server Console
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Manage clients, invite links, KYC & live funds
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </section>

      {/* Session / Sign Out Controls */}
      <section className="space-y-2.5">
        {otpClient ? (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenKyc}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[#194BFF] hover:bg-blue-700 rounded-xl transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Manage KYC Documents
            </button>
            <button
              type="button"
              onClick={onOtpSignOut}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        ) : user ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onOpenOtpLogin}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[#194BFF] hover:bg-blue-700 rounded-xl transition-colors cursor-pointer"
            >
              <Phone className="w-4 h-4" />
              Client OTP Login
            </button>
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Google Sign-In
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Wallet
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
