import React, { useEffect, useState } from 'react';
import { Check, Copy, QrCode, Smartphone } from 'lucide-react';
import type { PaymentUpiMethod } from '../types/clientAdmin';

interface AdminUpiPaymentPanelProps {
  compact?: boolean;
}

export const AdminUpiPaymentPanel: React.FC<AdminUpiPaymentPanelProps> = ({
  compact = false,
}) => {
  const [methods, setMethods] = useState<PaymentUpiMethod[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payment-methods')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; paymentMethods?: PaymentUpiMethod[] } | null) => {
        if (!active || !data?.ok || !Array.isArray(data.paymentMethods)) return;
        const activeList = data.paymentMethods.filter((m) => m.isActive);
        setMethods(activeList);
        if (activeList.length > 0) {
          setSelectedId(activeList[0].id);
        }
      })
      .catch(() => {
        // Ignore fetch errors quietly
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  if (loading) {
    return (
      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        Loading payment UPI / QR details...
      </div>
    );
  }

  if (methods.length === 0) {
    return (
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
        <QrCode className="w-4 h-4 shrink-0 text-slate-400" />
        <span>Pay using your linked UPI ID or ask Admin to add official UPI / QR code.</span>
      </div>
    );
  }

  const selected = methods.find((m) => m.id === selectedId) ?? methods[0];

  return (
    <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-sky-800/70 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#194BFF] dark:text-sky-400">
          <Smartphone className="w-3.5 h-3.5" />
          <span>Official UPI ID &amp; QR</span>
        </div>
        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
          Verified
        </span>
      </div>

      {methods.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {methods.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                selected.id === m.id
                  ? 'border-[#194BFF] bg-blue-50 dark:bg-sky-950/50 text-[#194BFF] dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      <div className={`flex ${compact ? 'items-center gap-3' : 'flex-col sm:flex-row sm:items-center gap-3'}`}>
        {selected.qrImageDataUrl && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(selected.qrImageDataUrl) && (
          <div className="p-1.5 bg-white rounded-xl border border-slate-200 shadow-xs shrink-0 self-center sm:self-auto">
            <img
              src={selected.qrImageDataUrl}
              alt={`${selected.label} Payment QR`}
              className={compact ? 'w-24 h-24 object-contain' : 'w-32 h-32 object-contain'}
            />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {selected.label}
          </div>
          {selected.upiId ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 truncate">
                {selected.upiId}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy(selected.id, selected.upiId)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#194BFF] text-white text-[10px] font-semibold shrink-0 hover:bg-blue-700 cursor-pointer"
              >
                {copiedId === selected.id ? (
                  <>
                    <Check className="w-3 h-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
          ) : null}
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Scan QR or copy UPI ID above to transfer funds via GPay / PhonePe / Paytm.
          </p>
        </div>
      </div>
    </div>
  );
};
