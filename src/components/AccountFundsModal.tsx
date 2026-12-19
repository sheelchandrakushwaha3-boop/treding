import React, { useState } from 'react';
import { X, LogIn, LogOut, RotateCcw, Phone, ShieldCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { FundTransaction } from '../types/trading';
import type { ServerClientData } from '../types/clientAdmin';
import { formatDateTimeIST, formatINR } from '../utils/formatters';
import { AdminUpiPaymentPanel } from './AdminUpiPaymentPanel';

interface AccountFundsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  otpClient: ServerClientData | null;
  displayName: string;
  availableMargin: number;
  usedMargin: number;
  transactions: FundTransaction[];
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
  onOpenHistory?: () => void;
  onOpenAdmin?: () => void;
}

export const AccountFundsModal: React.FC<AccountFundsModalProps> = ({
  isOpen,
  onClose,
  user,
  otpClient,
  displayName,
  availableMargin,
  usedMargin,
  transactions,
  onGoogleSignIn,
  onSignOut,
  onOpenOtpLogin,
  onOpenKyc,
  onOtpSignOut,
  onFundTransfer,
  onResetDemo,
  onOpenHistory,
  onOpenAdmin,
}) => {
  const [transferType, setTransferType] = useState<'DEPOSIT' | 'WITHDRAW'>('DEPOSIT');
  const [amountInput, setAmountInput] = useState('50000');
  const [method, setMethod] = useState<'UPI' | 'NETBANKING' | 'IMPS'>('UPI');
  const [upiOrBank, setUpiOrBank] = useState('trader@okaxis');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const parsedAmount = Number(amountInput) || 0;
  const invalidWithdraw = transferType === 'WITHDRAW' && parsedAmount > availableMargin;
  const isFrozen = otpClient?.status === 'FROZEN';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || parsedAmount <= 0 || invalidWithdraw || isFrozen) return;
    setBusy(true);
    try {
      await onFundTransfer(transferType, parsedAmount, method);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Funds, Payments & Account
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {otpClient
                ? `OTP Client: +91 ${otpClient.mobile} · ${otpClient.email}`
                : user
                ? `Signed in as ${user.email}`
                : 'Demo Trading Wallet (Local Session)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {isFrozen && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              Account is currently frozen by Admin. Fund transfers and new orders are paused.
            </div>
          )}

          {/* Margin Overview */}
          <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Available / Withdrawable
              </div>
              <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                {formatINR(availableMargin)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Used Margin</div>
              <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                {formatINR(usedMargin)}
              </div>
            </div>
          </div>

          {/* Add Funds vs Withdraw Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => setTransferType('DEPOSIT')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                transferType === 'DEPOSIT'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Add Funds (Deposit)
            </button>
            <button
              type="button"
              onClick={() => setTransferType('WITHDRAW')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                transferType === 'WITHDRAW'
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Withdraw to Bank
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="modal-transfer-amt" className="font-medium text-slate-700 dark:text-slate-300">
                  {transferType === 'DEPOSIT' ? 'Deposit Amount (INR)' : 'Withdraw Amount (INR)'}
                </label>
                {transferType === 'WITHDRAW' && (
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(Math.floor(availableMargin)))}
                    className="text-sky-600 dark:text-sky-400 hover:underline font-mono"
                  >
                    Max {formatINR(availableMargin, false)}
                  </button>
                )}
              </div>
              <input
                id="modal-transfer-amt"
                type="number"
                min={100}
                step={100}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap gap-1.5">
                {[10000, 25000, 50000, 100000, 250000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmountInput(String(v))}
                    className="px-2 py-1 text-[11px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    ₹{v.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(transferType === 'DEPOSIT'
                ? (['UPI', 'NETBANKING', 'IMPS'] as const)
                : (['IMPS', 'UPI', 'NETBANKING'] as const)
              ).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    method === m
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {transferType === 'DEPOSIT' && method === 'UPI' && (
              <AdminUpiPaymentPanel compact />
            )}

            {/* UPI / Bank Account Reference */}
            <div className="space-y-1">
              <label htmlFor="payment-ref" className="text-xs text-slate-600 dark:text-slate-400 block">
                {method === 'UPI' ? 'UPI ID (GPay / PhonePe / Paytm)' : 'Linked Bank Account'}
              </label>
              <input
                id="payment-ref"
                type="text"
                value={method === 'UPI' ? upiOrBank : 'HDFC Bank A/C •••• 4821 (IFSC HDFC0000240)'}
                onChange={(e) => setUpiOrBank(e.target.value)}
                readOnly={method !== 'UPI'}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200"
              />
            </div>

            {invalidWithdraw && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                Withdrawal exceeds available balance ({formatINR(availableMargin)}).
              </p>
            )}

            <button
              type="submit"
              disabled={busy || parsedAmount <= 0 || invalidWithdraw || isFrozen}
              className={`w-full py-2.5 px-4 text-xs font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${
                transferType === 'DEPOSIT'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {busy
                ? 'Processing...'
                : transferType === 'DEPOSIT'
                ? `Add ₹${parsedAmount.toLocaleString('en-IN')} via ${method}`
                : `Withdraw ₹${parsedAmount.toLocaleString('en-IN')} via ${method}`}
            </button>
          </form>

          {/* Recent Transactions Preview */}
          {transactions.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recent Wallet Activity
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70 max-h-32 overflow-y-auto">
                {transactions.slice(0, 5).map((tx) => (
                  <div key={tx.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {tx.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'}
                      </span>{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        · {tx.method} · {formatDateTimeIST(tx.createdAtMs)}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        tx.type === 'DEPOSIT'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'DEPOSIT' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Client OTP Auth, KYC & Cloud Sync */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            {otpClient ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 dark:text-slate-200 truncate">
                    Client Verified <span aria-hidden="true">·</span> {otpClient.name} (KYC{' '}
                    {otpClient.kyc?.status ?? 'NOT SUBMITTED'})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onOtpSignOut();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenKyc();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Manage Aadhaar / PAN / ITR / Live Photo KYC
                </button>
              </div>
            ) : user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Cloud Sync Active <span aria-hidden="true">·</span> {displayName}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOtpLogin();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Client Login with Mobile & Email OTP + KYC
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onGoogleSignIn();
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Sign in with Google to Sync Portfolio
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onResetDemo();
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo Portfolio (₹5,00,000)
                </button>
              </div>
            )}

            {(onOpenHistory || onOpenAdmin) && (
              <div className="flex flex-wrap gap-2 pt-2">
                {onOpenHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHistory();
                    }}
                    className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Trade History
                  </button>
                )}
                {onOpenAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="flex-1 py-2 px-3 text-xs font-semibold text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                  >
                    Admin Server
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
