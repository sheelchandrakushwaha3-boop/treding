import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, Star, X } from 'lucide-react';
import { LiveSearchResult, StockQuote } from '../types/trading';
import { formatNumberIN, roundTick } from '../utils/formatters';

interface WatchlistSidebarProps {
  stocks: StockQuote[];
  watchlist: string[];
  selectedSymbol: string;
  activeExchange: 'NSE' | 'BSE';
  onSelectSymbol: (symbol: string, exchange?: 'NSE' | 'BSE') => void;
  onSelectLiveResult: (result: LiveSearchResult) => Promise<void>;
  onToggleWatchlist: (symbol: string) => void;
}

type FilterTab = 'watchlist' | 'all' | 'gainers' | 'losers';
type SearchExchangeScope = 'ALL' | 'NSE' | 'BSE';

export const WatchlistSidebar: React.FC<WatchlistSidebarProps> = ({
  stocks,
  watchlist,
  selectedSymbol,
  activeExchange,
  onSelectSymbol,
  onSelectLiveResult,
  onToggleWatchlist,
}) => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<FilterTab>('watchlist');
  const [searchScope, setSearchScope] = useState<SearchExchangeScope>('ALL');
  const [remoteResults, setRemoteResults] = useState<LiveSearchResult[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [selectingKey, setSelectingKey] = useState<string | null>(null);

  const trimmedSearch = search.trim();

  // Live server search across ALL NSE (.NS) & BSE (.BO) shares & ETFs
  useEffect(() => {
    if (!trimmedSearch) {
      setRemoteResults([]);
      setSearchingRemote(false);
      return;
    }

    const controller = new AbortController();
    setSearchingRemote(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/nse/search?q=${encodeURIComponent(trimmedSearch)}&exchange=${searchScope}`,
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
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedSearch, searchScope]);

  const filteredLocalStocks = useMemo(() => {
    const q = trimmedSearch.toUpperCase();
    let list = stocks;

    if (q) {
      list = stocks.filter(
        (s) =>
          s.symbol.includes(q) ||
          s.name.toUpperCase().includes(q) ||
          s.sector.toUpperCase().includes(q)
      );
    } else if (tab === 'watchlist') {
      list = stocks.filter((s) => watchlist.includes(s.symbol));
    } else if (tab === 'gainers') {
      list = [...stocks].sort(
        (a, b) => (b.ltp - b.prevClose) / b.prevClose - (a.ltp - a.prevClose) / a.prevClose
      );
    } else if (tab === 'losers') {
      list = [...stocks].sort(
        (a, b) => (a.ltp - a.prevClose) / a.prevClose - (b.ltp - b.prevClose) / b.prevClose
      );
    }

    return list;
  }, [stocks, watchlist, trimmedSearch, tab]);

  // Unified NSE + BSE results when searching
  const combinedSearchResults = useMemo(() => {
    if (!trimmedSearch) return [];
    const seen = new Set<string>();
    const merged: LiveSearchResult[] = [];

    // Remote results first (already includes tracked + all live NSE/BSE matches with live prices)
    for (const r of remoteResults) {
      if (searchScope !== 'ALL' && r.exchange !== searchScope) continue;
      const key = `${r.exchange}:${r.symbol}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(r);
    }

    // Ensure local matches always appear immediately even before network completes
    for (const s of filteredLocalStocks) {
      if ((searchScope === 'ALL' || searchScope === 'NSE') && s.exchange !== 'BSE') {
        const key = `NSE:${s.symbol}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push({
            symbol: s.symbol,
            yahooSymbol: s.yahooSymbol?.endsWith('.NS') ? s.yahooSymbol : `${s.symbol}.NS`,
            name: s.name,
            exchange: 'NSE',
            sector: s.sector,
            instrumentType: 'EQUITY',
            ltp: s.ltp,
            prevClose: s.prevClose,
          });
        }
      }
      if (searchScope === 'ALL' || searchScope === 'BSE') {
        const key = `BSE:${s.symbol}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push({
            symbol: s.symbol,
            yahooSymbol: s.yahooSymbol?.endsWith('.BO') ? s.yahooSymbol : `${s.symbol}.BO`,
            name: s.name,
            exchange: 'BSE',
            sector: s.sector,
            instrumentType: 'EQUITY',
            ltp: roundTick(s.ltp + s.bseOffset),
            prevClose: roundTick(s.prevClose + s.bseOffset),
          });
        }
      }
    }

    return merged;
  }, [trimmedSearch, remoteResults, filteredLocalStocks, searchScope]);

  const handleClickLiveItem = async (item: LiveSearchResult) => {
    const key = `${item.exchange}:${item.symbol}`;
    if (selectingKey) return;
    setSelectingKey(key);
    try {
      await onSelectLiveResult(item);
    } finally {
      setSelectingKey(null);
    }
  };

  return (
    <aside className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[520px] lg:h-[calc(100vh-150px)] lg:min-h-[640px]">
      {/* Search Bar */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all NSE / BSE shares (e.g. ZOMATO, SUZLON, HAL)"
            aria-label="Search all NSE and BSE shares"
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
          {trimmedSearch && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Segmented Tabs: Watchlist/Movers when idle, Exchange Scope when searching */}
        {trimmedSearch ? (
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {(
              [
                { id: 'ALL', label: 'All (NSE+BSE)' },
                { id: 'NSE', label: 'NSE Live' },
                { id: 'BSE', label: 'BSE Live' },
              ] as const
            ).map((scope) => (
              <button
                key={scope.id}
                type="button"
                onClick={() => setSearchScope(scope.id)}
                className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  searchScope === scope.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {scope.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {(
              [
                { id: 'watchlist', label: 'Watchlist' },
                { id: 'all', label: 'All' },
                { id: 'gainers', label: 'Gainers' },
                { id: 'losers', label: 'Losers' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stock List / Live NSE & BSE Search Results */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
        {trimmedSearch ? (
          <>
            {searchingRemote && (
              <div className="px-3 py-2 flex items-center gap-2 text-[11px] text-sky-600 dark:text-sky-400 bg-sky-50/60 dark:bg-sky-950/20">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Searching all NSE & BSE live shares...</span>
              </div>
            )}

            {combinedSearchResults.length === 0 && !searchingRemote ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No NSE/BSE shares found
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Try another company name, NSE symbol (e.g. MAZDOCK, PAYTM), or BSE scrip code.
                </p>
              </div>
            ) : (
              combinedSearchResults.map((item) => {
                const key = `${item.exchange}:${item.symbol}`;
                const isSelected =
                  item.symbol === selectedSymbol && item.exchange === activeExchange;
                const inWatchlist = watchlist.includes(item.symbol);
                const hasPrice = typeof item.ltp === 'number' && item.ltp > 0;
                const prev =
                  typeof item.prevClose === 'number' && item.prevClose > 0
                    ? item.prevClose
                    : item.ltp ?? 1;
                const change = hasPrice ? (item.ltp as number) - prev : 0;
                const changePct = hasPrice ? (change / prev) * 100 : 0;
                const isUp = change >= 0;
                const isLoadingRow = selectingKey === key;

                return (
                  <div
                    key={key}
                    onClick={() => void handleClickLiveItem(item)}
                    className={`group flex items-center justify-between px-3 py-2.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-sky-50/80 dark:bg-sky-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        aria-label={
                          inWatchlist
                            ? `Remove ${item.symbol} from watchlist`
                            : `Add ${item.symbol} to watchlist`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(item.symbol);
                          void handleClickLiveItem(item);
                        }}
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors shrink-0"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            inWatchlist
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-600 group-hover:text-slate-400'
                          }`}
                        />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[13px] font-semibold truncate ${
                              isSelected
                                ? 'text-sky-700 dark:text-sky-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.symbol}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1 py-0.5 rounded ${
                              item.exchange === 'BSE'
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                : 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {item.exchange}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                          {item.name}
                        </p>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0 pl-2">
                      {isLoadingRow ? (
                        <div className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Open</span>
                        </div>
                      ) : hasPrice ? (
                        <>
                          <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                            ₹{formatNumberIN(item.ltp as number)}
                          </div>
                          <div
                            className={`text-[11px] font-medium ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isUp ? '+' : ''}
                            {change.toFixed(2)} ({isUp ? '+' : ''}
                            {changePct.toFixed(2)}%)
                          </div>
                        </>
                      ) : (
                        <span className="text-[11px] font-sans font-medium text-sky-600 dark:text-sky-400">
                          Load Live
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </>
        ) : filteredLocalStocks.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No stocks found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tab === 'watchlist'
                ? 'Star any stock from the All tab or Search to track it here.'
                : 'Try searching by symbol or company name.'}
            </p>
          </div>
        ) : (
          filteredLocalStocks.map((stock) => {
            const displayPrice = roundTick(
              stock.ltp + (activeExchange === 'BSE' ? stock.bseOffset : 0)
            );
            const displayPrev = roundTick(
              stock.prevClose + (activeExchange === 'BSE' ? stock.bseOffset : 0)
            );
            const change = displayPrice - displayPrev;
            const changePct = (change / displayPrev) * 100;
            const isUp = change >= 0;
            const isSelected = stock.symbol === selectedSymbol;
            const inWatchlist = watchlist.includes(stock.symbol);

            return (
              <div
                key={stock.symbol}
                className={`group flex items-center justify-between px-3 py-2.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-sky-50/80 dark:bg-sky-950/35'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
                onClick={() => onSelectSymbol(stock.symbol, stock.exchange)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    aria-label={
                      inWatchlist
                        ? `Remove ${stock.symbol} from watchlist`
                        : `Add ${stock.symbol} to watchlist`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWatchlist(stock.symbol);
                    }}
                    className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors shrink-0"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        inWatchlist
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600 group-hover:text-slate-400'
                      }`}
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[13px] font-semibold truncate ${
                          isSelected
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {stock.symbol}
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        {activeExchange === 'BSE' ? 'BSE' : stock.exchange}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[135px]">
                      {stock.name}
                    </p>
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0 pl-2">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                    ₹{formatNumberIN(displayPrice)}
                  </div>
                  <div
                    className={`text-[11px] font-medium ${
                      isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isUp ? '+' : ''}
                    {change.toFixed(2)} ({isUp ? '+' : ''}
                    {changePct.toFixed(2)}%)
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Summary */}
      <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {trimmedSearch
            ? `${combinedSearchResults.length} Live Matches`
            : `${filteredLocalStocks.length} Instruments`}
        </span>
        <span>All NSE & BSE Live</span>
      </div>
    </aside>
  );
};
