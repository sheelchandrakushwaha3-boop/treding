import React from 'react';
import { StockQuote } from '../types/trading';
import { formatINR, formatMarketCap, formatNumberIN, formatVolumeIN } from '../utils/formatters';

interface MarketDepthPanelProps {
  stock: StockQuote;
  exchange: 'NSE' | 'BSE';
  onPickPrice: (price: number) => void;
}

export const MarketDepthPanel: React.FC<MarketDepthPanelProps> = ({
  stock,
  exchange,
  onPickPrice,
}) => {
  const offset = exchange === 'BSE' ? stock.bseOffset : 0;
  const totalBidQty = stock.bids.reduce((acc, b) => acc + b.qty, 0);
  const totalAskQty = stock.asks.reduce((acc, a) => acc + a.qty, 0);
  const maxDepthQty = Math.max(
    ...stock.bids.map((b) => b.qty),
    ...stock.asks.map((a) => a.qty),
    1
  );
  const bidPct = (totalBidQty / Math.max(1, totalBidQty + totalAskQty)) * 100;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-5 border-t border-slate-200 dark:border-slate-800">
      {/* 5-Level Market Depth */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Market Depth (Top 5 Bids & Asks)
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">Click price to fill order</span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
          {/* Bids Table */}
          <div>
            <div className="grid grid-cols-3 pb-1.5 border-b border-slate-200 dark:border-slate-800 text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400">
              <span>Bid</span>
              <span className="text-right">Orders</span>
              <span className="text-right">Qty</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {stock.bids.map((b, i) => {
                const barWidth = Math.round((b.qty / maxDepthQty) * 100);
                const price = b.price + offset;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onPickPrice(price)}
                    className="relative w-full grid grid-cols-3 py-1.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 transition-colors"
                  >
                    <span
                      className="absolute inset-y-0 right-0 bg-emerald-500/10 pointer-events-none"
                      style={{ width: `${barWidth}%` }}
                    />
                    <span className="relative text-emerald-600 dark:text-emerald-400 font-medium">
                      {formatNumberIN(price)}
                    </span>
                    <span className="relative text-right text-slate-500 dark:text-slate-400">
                      {b.orders}
                    </span>
                    <span className="relative text-right text-slate-800 dark:text-slate-200">
                      {b.qty.toLocaleString('en-IN')}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Total Bids</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {totalBidQty.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Asks Table */}
          <div>
            <div className="grid grid-cols-3 pb-1.5 border-b border-slate-200 dark:border-slate-800 text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400">
              <span>Ask</span>
              <span className="text-right">Orders</span>
              <span className="text-right">Qty</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {stock.asks.map((a, i) => {
                const barWidth = Math.round((a.qty / maxDepthQty) * 100);
                const price = a.price + offset;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onPickPrice(price)}
                    className="relative w-full grid grid-cols-3 py-1.5 text-left hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-rose-500/10 pointer-events-none"
                      style={{ width: `${barWidth}%` }}
                    />
                    <span className="relative text-rose-600 dark:text-rose-400 font-medium">
                      {formatNumberIN(price)}
                    </span>
                    <span className="relative text-right text-slate-500 dark:text-slate-400">
                      {a.orders}
                    </span>
                    <span className="relative text-right text-slate-800 dark:text-slate-200">
                      {a.qty.toLocaleString('en-IN')}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Total Asks</span>
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {totalAskQty.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Bid vs Ask Ratio Bar */}
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded-full bg-rose-500/30 overflow-hidden flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${bidPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>Buyers {bidPct.toFixed(1)}%</span>
            <span>Sellers {(100 - bidPct).toFixed(1)}%</span>
          </div>
        </div>
      </div>

      {/* Key Stock Fundamentals & OHLC */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Session Statistics & Fundamentals
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">ISIN {stock.isin}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">Open</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatINR(stock.open + offset)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">Prev. Close</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatINR(stock.prevClose + offset)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">Volume</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatVolumeIN(stock.volume)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">Day High</div>
            <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
              {formatINR(stock.high + offset)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">Day Low</div>
            <div className="font-mono font-semibold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
              {formatINR(stock.low + offset)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">Market Cap</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatMarketCap(stock.marketCapCr)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">52W High</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatINR(stock.week52High)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">52W Low</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatINR(stock.week52Low)}
            </div>
          </div>
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="text-slate-500 dark:text-slate-400">P/E Ratio</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {stock.peRatio.toFixed(1)}x
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
