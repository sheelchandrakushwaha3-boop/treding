import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Loader2, Search, X } from 'lucide-react';
import { LiveSearchResult, MarketIndex, StockQuote } from '../types/trading';
import { formatINR, formatMarketCap, formatNumberIN, formatVolumeIN, roundTick } from '../utils/formatters';

interface MarketsViewProps {
  indices: MarketIndex[];
  stocks: StockQuote[];
  initialSector?: string;
  mobileOnly?: boolean;
  onTradeStock: (symbol: string, exchange?: 'NSE' | 'BSE') => void;
  onSelectLiveResult: (result: LiveSearchResult) => Promise<void>;
}

type MoverFilter = 'gainers' | 'losers' | 'volume' | 'all';
type MarketExchangeView = 'NSE' | 'BSE';

export const MarketsView: React.FC<MarketsViewProps> = ({
  indices,
  stocks,
  initialSector,
  mobileOnly = false,
  onTradeStock,
  onSelectLiveResult,
}) => {
  const [filter, setFilter] = useState<MoverFilter>('gainers');
  const [exchangeView, setExchangeView] = useState<MarketExchangeView>('NSE');
  const [sector, setSector] = useState<string>(initialSector || 'ALL');

  useEffect(() => {
    if (initialSector) setSector(initialSector);
  }, [initialSector]);
  const [queryText, setQueryText] = useState('');
  const [remoteResults, setRemoteResults] = useState<LiveSearchResult[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [loadingSymbolKey, setLoadingSymbolKey] = useState<string | null>(null);

  const trimmedQuery = queryText.trim();

  useEffect(() => {
    if (!trimmedQuery) {
      setRemoteResults([]);
      setSearchingRemote(false);
      return;
    }

    const controller = new AbortController();
    setSearchingRemote(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/nse/search?q=${encodeURIComponent(trimmedQuery)}&exchange=ALL`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setRemoteResults([]);
          return;
        }
        const data = (await res.json()) as { ok?: boolean; results?: LiveSearchResult[] };
        if (!controller.signal.aborted) {
          setRemoteResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRemoteResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchingRemote(false);
        }
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery]);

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
    if (trimmedQuery) {
      const q = trimmedQuery.toUpperCase();
      list = list.filter(
        (s) =>
          s.symbol.includes(q) ||
          s.name.toUpperCase().includes(q) ||
          s.sector.toUpperCase().includes(q)
      );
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
  }, [stocks, filter, sector, trimmedQuery]);

  const handleTradeRemote = async (item: LiveSearchResult) => {
    const key = `${item.exchange}:${item.symbol}`;
    if (loadingSymbolKey) return;
    setLoadingSymbolKey(key);
    try {
      await onSelectLiveResult(item);
    } finally {
      setLoadingSymbolKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Indian Benchmark Indices */}
      <section className={mobileOnly ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'}>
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

      {/* Live NSE & BSE Global Share Search Results (when searching) */}
      {trimmedQuery && (
        <section className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800/70 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live NSE & BSE Search Results for &ldquo;{trimmedQuery}&rdquo;
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click Trade on any NSE or BSE share to load live chart, market depth, and order pad.
              </p>
            </div>
            {searchingRemote && (
              <div className="inline-flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Searching...</span>
              </div>
            )}
          </div>

          {remoteResults.length === 0 && !searchingRemote ? (
            <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
              No additional NSE/BSE listings matched &ldquo;{trimmedQuery}&rdquo;.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                    <th className="py-2 px-4">Share</th>
                    <th className="py-2 px-4">Exchange</th>
                    <th className="py-2 px-4 text-right">Live LTP</th>
                    <th className="py-2 px-4 text-right">Change</th>
                    <th className="py-2 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {remoteResults.map((item) => {
                    const key = `${item.exchange}:${item.symbol}`;
                    const hasLtp = typeof item.ltp === 'number' && item.ltp > 0;
                    const prev =
                      typeof item.prevClose === 'number' && item.prevClose > 0
                        ? item.prevClose
                        : item.ltp ?? 1;
                    const diff = hasLtp ? (item.ltp as number) - prev : 0;
                    const pct = hasLtp ? (diff / prev) * 100 : 0;
                    const isUp = diff >= 0;
                    const busy = loadingSymbolKey === key;

                    return (
                      <tr key={key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.symbol}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.name} · {item.sector}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                              item.exchange === 'BSE'
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                : 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {item.exchange}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {hasLtp ? formatINR(item.ltp as number) : 'Live on Open'}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono font-medium tabular-nums ${
                            isUp
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {hasLtp
                            ? `${isUp ? '+' : ''}${diff.toFixed(2)} (${isUp ? '+' : ''}${pct.toFixed(2)}%)`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleTradeRemote(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 rounded-md hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                            Trade {item.exchange}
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
      )}

      {/* Market Screener & Movers Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {exchangeView} Equity Market Movers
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
                placeholder="Search any NSE / BSE share..."
                className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              {trimmedQuery && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(['NSE', 'BSE'] as const).map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setExchangeView(ex)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    exchangeView === ex
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {ex}
                </button>
              ))}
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
                <th className="py-2.5 px-4 text-right">LTP ({exchangeView})</th>
                <th className="py-2.5 px-4 text-right">Change</th>
                <th className="py-2.5 px-4 text-right">Day High / Low</th>
                <th className="py-2.5 px-4 text-right">Volume</th>
                <th className="py-2.5 px-4 text-right">Market Cap</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {displayedStocks.map((s) => {
                const offset = exchangeView === 'BSE' ? s.bseOffset : 0;
                const ltp = roundTick(s.ltp + offset);
                const prev = roundTick(s.prevClose + offset);
                const diff = ltp - prev;
                const pct = (diff / prev) * 100;
                const isUp = diff >= 0;
                return (
                  <tr
                    key={s.symbol}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {s.symbol}{' '}
                        <span className="text-[10px] font-normal text-slate-400">
                          {exchangeView}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {s.name} <span aria-hidden="true">·</span> {s.sector}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatINR(ltp)}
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
                      {formatNumberIN(roundTick(s.high + offset))} /{' '}
                      {formatNumberIN(roundTick(s.low + offset))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {formatVolumeIN(s.volume)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {s.marketCapCr > 0 ? formatMarketCap(s.marketCapCr) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onTradeStock(s.symbol, exchangeView)}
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
