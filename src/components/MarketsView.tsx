import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Search } from 'lucide-react';
import { MarketIndex, StockQuote } from '../types/trading';
import { formatINR, formatMarketCap, formatNumberIN, formatVolumeIN } from '../utils/formatters';

interface MarketsViewProps {
  indices: MarketIndex[];
  stocks: StockQuote[];
  onTradeStock: (symbol: string) => void;
}

type MoverFilter = 'gainers' | 'losers' | 'volume' | 'all';

export const MarketsView: React.FC<MarketsViewProps> = ({
  indices,
  stocks,
  onTradeStock,
}) => {
  const [filter, setFilter] = useState<MoverFilter>('gainers');
  const [sector, setSector] = useState<string>('ALL');
  const [queryText, setQueryText] = useState('');

  const sectors = useMemo(() => {
    const set = new Set(stocks.map((s) => s.sector));
    return ['ALL', ...Array.from(set).sort()];
  }, [stocks]);

  const breadth = useMemo(() => {
    let advances = 0;
    let declines = 0;
    for (const s of stocks) {
      if (s.ltp >= s.prevClose) advances++;
      else declines++;
    }
    return { advances, declines };
  }, [stocks]);

  const displayedStocks = useMemo(() => {
    let list = stocks;
    if (sector !== 'ALL') {
      list = list.filter((s) => s.sector === sector);
    }
    if (queryText.trim()) {
      const q = queryText.trim().toUpperCase();
      list = list.filter((s) => s.symbol.includes(q) || s.name.toUpperCase().includes(q));
    }

    if (filter === 'gainers') {
      return [...list].sort(
        (a, b) => (b.ltp - b.prevClose) / b.prevClose - (a.ltp - a.prevClose) / a.prevClose
      );
    }
    if (filter === 'losers') {
      return [...list].sort(
        (a, b) => (a.ltp - a.prevClose) / a.prevClose - (b.ltp - b.prevClose) / b.prevClose
      );
    }
    if (filter === 'volume') {
      return [...list].sort((a, b) => b.volume * b.ltp - a.volume * a.ltp);
    }
    return list;
  }, [stocks, filter, sector, queryText]);

  return (
    <div className="space-y-6">
      {/* Indian Benchmark Indices */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {indices.map((idx) => {
          const diff = idx.value - idx.prevClose;
          const pct = (diff / idx.prevClose) * 100;
          const isUp = diff >= 0;
          return (
            <div
              key={idx.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{idx.name}</span>
                <span>{idx.exchange}</span>
              </div>
              <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatNumberIN(idx.value)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {isUp ? '+' : ''}
                  {diff.toFixed(2)} ({isUp ? '+' : ''}
                  {pct.toFixed(2)}%)
                </span>
                <span className="text-slate-400 dark:text-slate-500">
                  H {formatNumberIN(idx.high, 0)} · L {formatNumberIN(idx.low, 0)}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Market Screener & Movers Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              NSE Equity Market Movers
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Market Breadth <span aria-hidden="true">·</span> {breadth.advances} Advances{' '}
              <span aria-hidden="true">·</span> {breadth.declines} Declines
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Filter ticker..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              aria-label="Filter by sector"
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              {sectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec === 'ALL' ? 'All Sectors' : sec}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(
                [
                  { id: 'gainers', label: 'Top Gainers' },
                  { id: 'losers', label: 'Top Losers' },
                  { id: 'volume', label: 'Most Active' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-4">Company</th>
                <th className="py-2.5 px-4 text-right">LTP</th>
                <th className="py-2.5 px-4 text-right">Change</th>
                <th className="py-2.5 px-4 text-right">Day High / Low</th>
                <th className="py-2.5 px-4 text-right">Volume</th>
                <th className="py-2.5 px-4 text-right">Market Cap</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {displayedStocks.map((s) => {
                const diff = s.ltp - s.prevClose;
                const pct = (diff / s.prevClose) * 100;
                const isUp = diff >= 0;
                return (
                  <tr
                    key={s.symbol}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{s.symbol}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {s.name} <span aria-hidden="true">·</span> {s.sector}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatINR(s.ltp)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-medium tabular-nums ${
                        isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isUp ? '+' : ''}
                      {diff.toFixed(2)} ({isUp ? '+' : ''}
                      {pct.toFixed(2)}%)
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {formatNumberIN(s.high)} / {formatNumberIN(s.low)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {formatVolumeIN(s.volume)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {formatMarketCap(s.marketCapCr)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onTradeStock(s.symbol)}
                        className="px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 rounded-md hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap shrink-0"
                      >
                        Trade
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
