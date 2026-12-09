import React, { useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import { StockQuote } from '../types/trading';
import { formatNumberIN } from '../utils/formatters';

interface WatchlistSidebarProps {
  stocks: StockQuote[];
  watchlist: string[];
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  onToggleWatchlist: (symbol: string) => void;
}

type FilterTab = 'watchlist' | 'all' | 'gainers' | 'losers';

export const WatchlistSidebar: React.FC<WatchlistSidebarProps> = ({
  stocks,
  watchlist,
  selectedSymbol,
  onSelectSymbol,
  onToggleWatchlist,
}) => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<FilterTab>('watchlist');

  const filteredStocks = useMemo(() => {
    const q = search.trim().toUpperCase();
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
  }, [stocks, watchlist, search, tab]);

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
            placeholder="Search NSE stocks (e.g. RELIANCE, TCS)"
            aria-label="Search NSE stocks"
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
        </div>

        {/* Segmented Filter Tabs */}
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
      </div>

      {/* Stock List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
        {filteredStocks.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No stocks found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tab === 'watchlist' && !search
                ? 'Star any stock from the All tab to track it here.'
                : 'Try searching by symbol or company name.'}
            </p>
          </div>
        ) : (
          filteredStocks.map((stock) => {
            const change = stock.ltp - stock.prevClose;
            const changePct = (change / stock.prevClose) * 100;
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
                onClick={() => onSelectSymbol(stock.symbol)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    aria-label={inWatchlist ? `Remove ${stock.symbol} from watchlist` : `Add ${stock.symbol} to watchlist`}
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
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">NSE</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[135px]">
                      {stock.name}
                    </p>
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0 pl-2">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                    ₹{formatNumberIN(stock.ltp)}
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
        <span>{filteredStocks.length} Instruments</span>
        <span>Watchlist {watchlist.length}/25</span>
      </div>
    </aside>
  );
};
