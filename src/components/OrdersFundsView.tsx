import React, { useState } from 'react';
import { getLiveOptionLtp, isOptionSymbol } from '../data/indianOptions';
import { FundTransaction, MarketIndex, OrderRecord, StockQuote } from '../types/trading';
import { formatDateTimeIST, formatINR, formatTimeIST } from '../utils/formatters';
import { AdminUpiPaymentPanel } from './AdminUpiPaymentPanel';

interface OrdersFundsViewProps {
  orders: OrderRecord[];
  transactions: FundTransaction[];
  availableMargin: number;
  usedMargin: number;
  stocks: StockQuote[];
  indices: MarketIndex[];
  mobileOnly?: boolean;
  onCancelOrder: (order: OrderRecord) => Promise<void>;
  onModifyOrder: (order: OrderRecord, price: number, qty: number) => Promise<void>;
  onFundTransfer: (
    type: 'DEPOSIT' | 'WITHDRAW',
    amount: number,
    method: 'UPI' | 'NETBANKING' | 'IMPS'
  ) => Promise<void>;
}

export const OrdersFundsView: React.FC<OrdersFundsViewProps> = ({
  orders,
  transactions,
  availableMargin,
  usedMargin,
  stocks,
  indices,
  mobileOnly = false,
  onCancelOrder,
  onModifyOrder,
  onFundTransfer,
}) => {
  const [tab, setTab] = useState<'open' | 'history' | 'funds'>(() =>
    orders.some((o) => o.status === 'OPEN') ? 'open' : 'history'
  );
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState('');
  const [fundType, setFundType] = useState<'DEPOSIT' | 'WITHDRAW'>('DEPOSIT');
  const [fundAmount, setFundAmount] = useState('25000');
  const [fundMethod, setFundMethod] = useState<'UPI' | 'NETBANKING' | 'IMPS'>('UPI');
  const [busy, setBusy] = useState(false);

  const openOrders = orders.filter((o) => o.status === 'OPEN');
  const historyOrders = orders.filter((o) => o.status !== 'OPEN');

  const startEdit = (o: OrderRecord) => {
    setEditingOrderId(o.id);
    setEditPrice(String(o.price));
    setEditQty(String(o.quantity));
  };

  const handleSaveModify = async (o: OrderRecord) => {
    setBusy(true);
    try {
      await onModifyOrder(o, Number(editPrice), Number(editQty));
      setEditingOrderId(null);
    } finally {
      setBusy(false);
    }
  };

  const handleFundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await onFundTransfer(fundType, Number(fundAmount), fundMethod);
    } finally {
      setBusy(false);
    }
  };

  const getLtp = (symbol: string) => {
    if (isOptionSymbol(symbol)) {
      return getLiveOptionLtp(symbol, indices) ?? 0;
    }
    return stocks.find((s) => s.symbol === symbol)?.ltp ?? 0;
  };

  return (
    <div className={mobileOnly ? 'space-y-5 pb-4' : 'space-y-5 pb-20 lg:pb-6'}>
      {/* Angel One Underline Navigation Tabs + Live Margin Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 flex items-center justify-between flex-wrap gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab('open')}
              className={`py-3.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'open'
                  ? 'border-[#194BFF] text-[#194BFF] dark:border-sky-400 dark:text-sky-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Open Orders ({openOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`py-3.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'history'
                  ? 'border-[#194BFF] text-[#194BFF] dark:border-sky-400 dark:text-sky-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Executed ({historyOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('funds')}
              className={`py-3.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'funds'
                  ? 'border-[#194BFF] text-[#194BFF] dark:border-sky-400 dark:text-sky-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Funds &amp; Ledger
            </button>
          </div>

          <div className="py-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Avail:{' '}
            <strong className="text-slate-900 dark:text-slate-100">{formatINR(availableMargin)}</strong>
            <span className="mx-2 text-slate-300 dark:text-slate-700">|</span>
            Used:{' '}
            <strong className="text-slate-900 dark:text-slate-100">{formatINR(usedMargin)}</strong>
          </div>
        </div>
      </div>

      {/* Open Orders */}
      {tab === 'open' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {openOrders.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No pending open orders
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Limit and Stop-Loss orders waiting for market trigger appear here and execute live when price hits target.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Open Order Cards */}
              <div className={`${mobileOnly ? '' : 'md:hidden'} divide-y divide-slate-100 dark:divide-slate-800`}>
                {openOrders.map((o) => {
                  const isEditing = editingOrderId === o.id;
                  return (
                    <div key={o.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                o.side === 'BUY'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                              }`}
                            >
                              {o.side}
                            </span>
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {o.symbol}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            {o.exchange} · {o.product} · {o.orderType} · {formatTimeIST(o.createdAtMs)}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {o.quantity} Qty @ {formatINR(o.price)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            LTP {formatINR(getLtp(o.symbol))}
                          </div>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                            className="w-20 px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                          <input
                            type="number"
                            step="0.05"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            className="w-24 px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSaveModify(o)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#194BFF] rounded-lg cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingOrderId(null)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(o)}
                            className="py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Modify
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancelOrder(o)}
                            className="py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            Cancel Order
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className={mobileOnly ? 'hidden' : 'hidden md:block overflow-x-auto'}>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Instrument</th>
                      <th className="py-2.5 px-4">Type · Side</th>
                      <th className="py-2.5 px-4 text-right">Qty</th>
                      <th className="py-2.5 px-4 text-right">Order Price</th>
                      <th className="py-2.5 px-4 text-right">Current LTP</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                    {openOrders.map((o) => {
                      const isEditing = editingOrderId === o.id;
                      return (
                        <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatTimeIST(o.createdAtMs)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{o.symbol}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {o.exchange} <span aria-hidden="true">·</span> {o.product}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`font-semibold ${
                                o.side === 'BUY'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {o.side}
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-300">{o.orderType}</span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                min={1}
                                value={editQty}
                                onChange={(e) => setEditQty(e.target.value)}
                                className="w-20 px-2 py-1 text-right bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                              />
                            ) : (
                              o.quantity
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                step="0.05"
                                value={editPrice}
                                onChange={(e) => setEditPrice(e.target.value)}
                                className="w-24 px-2 py-1 text-right bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                              />
                            ) : (
                              formatINR(o.price)
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                            {formatINR(getLtp(o.symbol))}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleSaveModify(o)}
                                    className="px-2.5 py-1 text-xs font-medium text-white bg-[#194BFF] rounded-lg hover:bg-blue-700 cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingOrderId(null)}
                                    className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
                                  >
                                    Discard
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(o)}
                                    className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    Modify
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onCancelOrder(o)}
                                    className="px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {/* Executed & Cancelled History */}
      {tab === 'history' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {historyOrders.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No executed or cancelled orders recorded yet.
            </div>
          ) : (
            <>
              {/* Mobile History Cards */}
              <div className={`${mobileOnly ? '' : 'md:hidden'} divide-y divide-slate-100 dark:divide-slate-800`}>
                {historyOrders.map((o) => (
                  <div key={o.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            o.side === 'BUY'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                          }`}
                        >
                          {o.side}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {o.symbol}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {o.exchange} · {o.product} · {o.orderType} · {formatTimeIST(o.createdAtMs)}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {o.quantity} @ {formatINR(o.executedPrice > 0 ? o.executedPrice : o.price)}
                      </div>
                      <div
                        className={`text-[10px] font-bold mt-0.5 ${
                          o.status === 'EXECUTED'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {o.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className={mobileOnly ? 'hidden' : 'hidden md:block overflow-x-auto'}>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Instrument</th>
                      <th className="py-2.5 px-4">Side · Type</th>
                      <th className="py-2.5 px-4 text-right">Qty</th>
                      <th className="py-2.5 px-4 text-right">Fill / Order Price</th>
                      <th className="py-2.5 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                    {historyOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDateTimeIST(o.createdAtMs)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{o.symbol}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {o.exchange} <span aria-hidden="true">·</span> {o.product}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-semibold ${
                              o.side === 'BUY'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {o.side}
                          </span>{' '}
                          <span className="text-slate-600 dark:text-slate-300">{o.orderType}</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {o.quantity}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatINR(o.executedPrice > 0 ? o.executedPrice : o.price)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold ${
                            o.status === 'EXECUTED'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {o.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {/* Funds Wallet & Ledger */}
      {tab === 'funds' && (
        <div className={`grid grid-cols-1 ${mobileOnly ? '' : 'lg:grid-cols-12'} gap-5`}>
          <section className={`${mobileOnly ? '' : 'lg:col-span-5'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4`}>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Instant Funds Transfer
            </h3>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => setFundType('DEPOSIT')}
                className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  fundType === 'DEPOSIT'
                    ? 'bg-white dark:bg-slate-900 text-[#194BFF] dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Add Funds
              </button>
              <button
                type="button"
                onClick={() => setFundType('WITHDRAW')}
                className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  fundType === 'WITHDRAW'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Withdraw
              </button>
            </div>

            <form onSubmit={handleFundSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="fund-amount" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Amount (INR)
                </label>
                <input
                  id="fund-amount"
                  type="number"
                  min={100}
                  step={100}
                  value={fundAmount}
                  onChange={(e) => setFundAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[10000, 25000, 50000, 100000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setFundAmount(String(amt))}
                      className="px-2.5 py-1 text-xs font-mono rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      +₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
                  Payment Rail
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
                  {(['UPI', 'NETBANKING', 'IMPS'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFundMethod(m)}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        fundMethod === m
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {fundType === 'DEPOSIT' && fundMethod === 'UPI' && (
                <AdminUpiPaymentPanel compact />
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 text-sm font-bold text-white bg-[#194BFF] rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {busy
                  ? 'Processing...'
                  : fundType === 'DEPOSIT'
                  ? `ADD ₹${Number(fundAmount || 0).toLocaleString('en-IN')}`
                  : `WITHDRAW ₹${Number(fundAmount || 0).toLocaleString('en-IN')}`}
              </button>
            </form>
          </section>

          <section className={`${mobileOnly ? '' : 'lg:col-span-7'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden`}>
            <div className="p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Transaction Ledger
              </h3>
            </div>
            {transactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No deposits or withdrawals yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-4 py-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {tx.type === 'DEPOSIT' ? 'Funds Added' : 'Funds Withdrawn'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tx.method} <span aria-hidden="true">·</span> {formatDateTimeIST(tx.createdAtMs)}
                      </div>
                    </div>
                    <div
                      className={`font-mono font-semibold tabular-nums ${
                        tx.type === 'DEPOSIT'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'DEPOSIT' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
