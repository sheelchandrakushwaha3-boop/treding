import React, { useState } from 'react';
import { getLiveOptionLtp, isOptionSymbol } from '../data/indianOptions';
import { FundTransaction, MarketIndex, OrderRecord, StockQuote } from '../types/trading';
import { formatDateTimeIST, formatINR, formatTimeIST } from '../utils/formatters';

interface OrdersFundsViewProps {
  orders: OrderRecord[];
  transactions: FundTransaction[];
  availableMargin: number;
  usedMargin: number;
  stocks: StockQuote[];
  indices: MarketIndex[];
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
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('open')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'open'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Open Orders ({openOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'history'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Executed & History ({historyOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('funds')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'funds'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Funds & Ledger
          </button>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          Available Margin:{' '}
          <strong className="text-slate-900 dark:text-slate-100">{formatINR(availableMargin)}</strong>
          <span className="mx-2 text-slate-300 dark:text-slate-700">|</span>
          Used Margin:{' '}
          <strong className="text-slate-900 dark:text-slate-100">{formatINR(usedMargin)}</strong>
        </div>
      </div>

      {/* Open Orders */}
      {tab === 'open' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {openOrders.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No pending open orders
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Limit and Stop-Loss orders waiting for market trigger appear here and fill automatically when price hits your target.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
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
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-sky-600 rounded hover:bg-sky-700"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingOrderId(null)}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded"
                                >
                                  Discard
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEdit(o)}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  Modify
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onCancelOrder(o)}
                                  className="px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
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
          )}
        </section>
      )}

      {/* Executed & Cancelled History */}
      {tab === 'history' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {historyOrders.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No executed or cancelled orders recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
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
                        className={`py-3 px-4 text-right font-medium ${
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
          )}
        </section>
      )}

      {/* Funds Wallet & Ledger */}
      {tab === 'funds' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Instant Funds Transfer
            </h3>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              <button
                type="button"
                onClick={() => setFundType('DEPOSIT')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  fundType === 'DEPOSIT'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Add Funds
              </button>
              <button
                type="button"
                onClick={() => setFundType('WITHDRAW')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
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
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[10000, 25000, 50000, 100000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setFundAmount(String(amt))}
                      className="px-2.5 py-1 text-xs font-mono rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      ₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
                  Payment Rail
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
                  {(['UPI', 'NETBANKING', 'IMPS'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFundMethod(m)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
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

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors disabled:opacity-50"
              >
                {busy
                  ? 'Processing...'
                  : fundType === 'DEPOSIT'
                  ? `Add ₹${Number(fundAmount || 0).toLocaleString('en-IN')}`
                  : `Withdraw ₹${Number(fundAmount || 0).toLocaleString('en-IN')}`}
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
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
