import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { isOptionSymbol } from '../data/indianOptions';
import { OrderRecord, Position } from '../types/trading';
import { formatDateTimeIST, formatINR, formatSignedINR } from '../utils/formatters';

interface TradeHistoryViewProps {
  orders: OrderRecord[];
  positions: Position[];
  mobileOnly?: boolean;
  onTradeStock: (symbol: string) => void;
  onTradeOptions: () => void;
}

export const TradeHistoryView: React.FC<TradeHistoryViewProps> = ({
  orders,
  positions,
  mobileOnly = false,
  onTradeStock,
  onTradeOptions,
}) => {
  const [search, setSearch] = useState('');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [segmentFilter, setSegmentFilter] = useState<'ALL' | 'EQUITY' | 'OPTIONS'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'EXECUTED' | 'ALL'>('EXECUTED');

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status !== 'OPEN'),
    [orders]
  );

  const stats = useMemo(() => {
    let buyCount = 0;
    let sellCount = 0;
    let buyValue = 0;
    let sellValue = 0;

    for (const o of completedOrders) {
      if (o.status !== 'EXECUTED') continue;
      const px = o.executedPrice > 0 ? o.executedPrice : o.price;
      const val = o.quantity * px;
      if (o.side === 'BUY') {
        buyCount += 1;
        buyValue += val;
      } else {
        sellCount += 1;
        sellValue += val;
      }
    }

    const realizedPnl = positions.reduce((sum, p) => sum + (p.realizedPnl || 0), 0);

    return {
      totalExecuted: buyCount + sellCount,
      buyCount,
      sellCount,
      buyValue,
      sellValue,
      turnover: buyValue + sellValue,
      realizedPnl,
    };
  }, [completedOrders, positions]);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    return completedOrders.filter((o) => {
      if (statusFilter === 'EXECUTED' && o.status !== 'EXECUTED') return false;
      if (sideFilter !== 'ALL' && o.side !== sideFilter) return false;
      const isOpt = o.exchange === 'NFO' || o.exchange === 'BFO' || isOptionSymbol(o.symbol);
      if (segmentFilter === 'EQUITY' && isOpt) return false;
      if (segmentFilter === 'OPTIONS' && !isOpt) return false;
      if (q && !o.symbol.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [completedOrders, search, sideFilter, segmentFilter, statusFilter]);

  const handleExportCsv = () => {
    const header = ['Order ID', 'Time (IST)', 'Symbol', 'Exchange', 'Product', 'Side', 'Order Type', 'Qty', 'Price', 'Trade Value', 'Status'];
    const rows = filtered.map((o) => {
      const px = o.executedPrice > 0 ? o.executedPrice : o.price;
      const val = (o.quantity * px).toFixed(2);
      return [
        o.id,
        formatDateTimeIST(o.createdAtMs).replace(/,/g, ''),
        o.symbol,
        o.exchange,
        o.product,
        o.side,
        o.orderType,
        String(o.quantity),
        px.toFixed(2),
        val,
        o.status,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `angel0ne-trade-history-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Trade History Summary */}
      <section className={mobileOnly ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'}>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Executed Trades</div>
          <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {stats.totalExecuted}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400">{stats.buyCount} Buy</span>
            {' · '}
            <span className="text-rose-600 dark:text-rose-400">{stats.sellCount} Sell</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Buy Value</div>
          <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {formatINR(stats.buyValue)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Equity & Index Options
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Sell Value</div>
          <div className="text-xl font-mono font-bold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {formatINR(stats.sellValue)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Turnover {formatINR(stats.turnover, false)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Realized P&L</div>
          <div
            className={`text-xl font-mono font-bold mt-1 tabular-nums ${
              stats.realizedPnl >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedINR(stats.realizedPnl)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Booked intraday & F&O P&L
          </div>
        </div>
      </section>

      {/* Filters & Trade Book */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Buy & Sell Trade History
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete record of every executed equity and index option Buy/Sell trade
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search symbol..."
                className="w-40 pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg text-xs">
              {(['ALL', 'BUY', 'SELL'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSideFilter(s)}
                  className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                    sideFilter === s
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {s === 'ALL' ? 'All Sides' : s}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg text-xs">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'EQUITY', label: 'Equity' },
                  { id: 'OPTIONS', label: 'Options' },
                ] as const
              ).map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setSegmentFilter(seg.id)}
                  className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                    segmentFilter === seg.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Order status filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'EXECUTED' | 'ALL')}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="EXECUTED">Executed Only</option>
              <option value="ALL">Include Cancelled</option>
            </select>

            {filtered.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {completedOrders.length === 0
                ? 'No Buy or Sell trades executed yet'
                : 'No trades match your current filter'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Every equity stock or index option Buy/Sell order you place in the Terminal or Option Chain appears here with exact fill price, quantity, value, and timestamp.
            </p>
            {completedOrders.length === 0 && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onTradeStock('RELIANCE')}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500"
                >
                  Buy / Sell Stocks
                </button>
                <button
                  type="button"
                  onClick={onTradeOptions}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Trade Index Options
                </button>
              </div>
            )}
          </div>
        ) : mobileOnly ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {filtered.map((o) => {
              const px = o.executedPrice > 0 ? o.executedPrice : o.price;
              const value = o.quantity * px;
              const isOpt = o.exchange === 'NFO' || o.exchange === 'BFO' || isOptionSymbol(o.symbol);
              return (
                <div key={o.id} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{o.symbol}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {o.exchange} · {o.product} · {formatDateTimeIST(o.updatedAtMs || o.createdAtMs)}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        o.side === 'BUY'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {o.side} {o.quantity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      Fill {formatINR(px)} · Value <span className="font-semibold">{formatINR(value)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => (isOpt ? onTradeOptions() : onTradeStock(o.symbol))}
                      className="px-2.5 py-1 text-[11px] font-medium text-[#194BFF] dark:text-sky-400 border border-blue-200 dark:border-sky-800 rounded-md"
                    >
                      Trade
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-2.5 px-4">Date & Time (IST)</th>
                  <th className="py-2.5 px-4">Instrument</th>
                  <th className="py-2.5 px-4">Buy / Sell</th>
                  <th className="py-2.5 px-4 text-right">Qty</th>
                  <th className="py-2.5 px-4 text-right">Fill Price</th>
                  <th className="py-2.5 px-4 text-right">Trade Value</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {filtered.map((o) => {
                  const px = o.executedPrice > 0 ? o.executedPrice : o.price;
                  const value = o.quantity * px;
                  const isOpt = o.exchange === 'NFO' || o.exchange === 'BFO' || isOptionSymbol(o.symbol);
                  return (
                    <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDateTimeIST(o.updatedAtMs || o.createdAtMs)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {o.symbol}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {o.exchange} <span aria-hidden="true">·</span> {o.product}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            o.side === 'BUY'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {o.side}
                        </span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">{o.orderType}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {o.quantity}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(px)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(value)}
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
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => (isOpt ? onTradeOptions() : onTradeStock(o.symbol))}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          Trade Again
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
