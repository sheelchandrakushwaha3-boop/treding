import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, TrendingUp, X } from 'lucide-react';
import { LiveSearchResult, StockQuote } from '../types/trading';
import { formatINR, roundTick } from '../utils/formatters';

interface GlobalSearchBarProps {
  stocks: StockQuote[];
  placeholder?: string;
  onSelectStock: (symbol: string, exchange?: 'NSE' | 'BSE') => void;
  onSelectLiveResult: (result: LiveSearchResult) => Promise<void>;
  onOpenOptionsIndex: (indexSymbol: 'NIFTY' | 'BANKNIFTY' | 'FINNIFTY' | 'SENSEX') => void;
}

const INDEX_SHORTCUTS: Array<{
  key: 'NIFTY' | 'BANKNIFTY' | 'FINNIFTY' | 'SENSEX';
  title: string;
  subtitle: string;
}> = [
  { key: 'NIFTY', title: 'NIFTY 50 Option Chain', subtitle: 'NFO · Weekly & Monthly F&O' },
  { key: 'BANKNIFTY', title: 'BANKNIFTY Option Chain', subtitle: 'NFO · Index F&O' },
  { key: 'SENSEX', title: 'SENSEX Option Chain', subtitle: 'BFO · BSE Index F&O' },
  { key: 'FINNIFTY', title: 'FINNIFTY Option Chain', subtitle: 'NFO · Financial Services F&O' },
];

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({
  stocks,
  placeholder = 'Search for Nifty, Banknifty',
  onSelectStock,
  onSelectLiveResult,
  onOpenOptionsIndex,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<LiveSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = query.trim();

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!trimmed) {
      setRemoteResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/nse/search?q=${encodeURIComponent(trimmed)}&exchange=ALL`,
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
        if (!controller.signal.aborted) setRemoteResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const localMatches = useMemo(() => {
    const q = trimmed.toUpperCase();
    if (!q) {
      return stocks.slice(0, 6);
    }
    return stocks
      .filter(
        (s) =>
          s.symbol.includes(q) ||
          s.name.toUpperCase().includes(q) ||
          s.sector.toUpperCase().includes(q)
      )
      .slice(0, 8);
  }, [stocks, trimmed]);

  const matchingIndices = useMemo(() => {
    const q = trimmed.toUpperCase();
    if (!q) return INDEX_SHORTCUTS.slice(0, 2);
    return INDEX_SHORTCUTS.filter((idx) => idx.key.includes(q) || idx.title.includes(q));
  }, [trimmed]);

  const combinedRemote = useMemo(() => {
    const localSet = new Set(localMatches.map((s) => `${s.exchange}:${s.symbol}`));
    return remoteResults.filter((r) => !localSet.has(`${r.exchange}:${r.symbol}`)).slice(0, 8);
  }, [remoteResults, localMatches]);

  const handlePickRemote = async (item: LiveSearchResult) => {
    const key = `${item.exchange}:${item.symbol}`;
    if (loadingKey) return;
    setLoadingKey(key);
    try {
      await onSelectLiveResult(item);
      setOpen(false);
      setQuery('');
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search NSE, BSE stocks, ETFs, and F&O indices"
          className="w-full h-10 pl-10 pr-9 text-sm bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-600/30 transition-colors"
        />
        {searching && (
          <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin absolute right-8" />
        )}
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOpen(true);
            }}
            aria-label="Clear search"
            className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-h-[70vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {/* Index F&O Shortcuts */}
          {matchingIndices.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Indices & F&O
              </div>
              {matchingIndices.map((idx) => (
                <button
                  key={idx.key}
                  type="button"
                  onClick={() => {
                    onOpenOptionsIndex(idx.key);
                    setOpen(false);
                    setQuery('');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {idx.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {idx.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap shrink-0">
                    Option Chain
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Local Live Tracked Equities & ETFs */}
          {localMatches.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {trimmed ? 'NSE & BSE Matches' : 'Popular Stocks & ETFs'}
              </div>
              {localMatches.map((stock) => {
                const ltp = roundTick(stock.ltp);
                const diff = ltp - stock.prevClose;
                const pct = (diff / stock.prevClose) * 100;
                const isUp = diff >= 0;
                return (
                  <button
                    key={stock.symbol}
                    type="button"
                    onClick={() => {
                      onSelectStock(stock.symbol, stock.exchange);
                      setOpen(false);
                      setQuery('');
                    }}
                    className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {stock.symbol}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">
                          {stock.exchange} · {stock.sector}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {stock.name}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(ltp)}
                      </div>
                      <div
                        className={`text-[11px] ${
                          isUp
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isUp ? '+' : ''}
                        {pct.toFixed(2)}%
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Live All-NSE / All-BSE Upstream Search */}
          {trimmed && combinedRemote.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                All NSE & BSE Directory
              </div>
              {combinedRemote.map((item) => {
                const key = `${item.exchange}:${item.symbol}`;
                const hasLtp = typeof item.ltp === 'number' && item.ltp > 0;
                const prev =
                  typeof item.prevClose === 'number' && item.prevClose > 0
                    ? item.prevClose
                    : item.ltp ?? 1;
                const pct = hasLtp ? (((item.ltp as number) - prev) / prev) * 100 : 0;
                const isUp = pct >= 0;
                const isLoading = loadingKey === key;

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handlePickRemote(item)}
                    className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.symbol}
                        </span>
                        <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400">
                          {item.exchange}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.name}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0 flex items-center gap-2">
                      {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />}
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {hasLtp ? formatINR(item.ltp as number) : 'Open Quote'}
                        </div>
                        {hasLtp && (
                          <div
                            className={`text-[11px] ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isUp ? '+' : ''}
                            {pct.toFixed(2)}%
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {trimmed &&
            !searching &&
            matchingIndices.length === 0 &&
            localMatches.length === 0 &&
            combinedRemote.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No stocks, ETFs, or indices matched &ldquo;{trimmed}&rdquo;.
              </div>
            )}
        </div>
      )}
    </div>
  );
};
