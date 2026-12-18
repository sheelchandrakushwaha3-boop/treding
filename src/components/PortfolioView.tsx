import React, { useMemo, useState } from 'react';
import { getLiveOptionLtp, isOptionSymbol } from '../data/indianOptions';
import { Holding, MarketIndex, Position, StockQuote } from '../types/trading';
import { formatINR, formatSignedINR } from '../utils/formatters';

interface PortfolioViewProps {
  holdings: Holding[];
  positions: Position[];
  stocks: StockQuote[];
  indices: MarketIndex[];
  mobileOnly?: boolean;
  onTradeStock: (symbol: string) => void;
  onTradeOptions: () => void;
  onSquareOffPosition: (position: Position, ltp: number) => Promise<void>;
}

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  holdings,
  positions,
  stocks,
  indices,
  mobileOnly = false,
  onTradeStock,
  onTradeOptions,
  onSquareOffPosition,
}) => {
  const [tab, setTab] = useState<'holdings' | 'positions'>(() =>
    positions.some((p) => p.status === 'OPEN') ? 'positions' : 'holdings'
  );
  const [squaringId, setSquaringId] = useState<string | null>(null);

  const stockMap = useMemo(() => {
    const map = new Map<string, StockQuote>();
    for (const s of stocks) map.set(s.symbol, s);
    return map;
  }, [stocks]);

  const getPositionLtp = (p: Position): number => {
    if (isOptionSymbol(p.symbol)) {
      return getLiveOptionLtp(p.symbol, indices) ?? p.avgPrice;
    }
    return stockMap.get(p.symbol)?.ltp ?? p.avgPrice;
  };

  const holdingSummary = useMemo(() => {
    let invested = 0;
    let current = 0;
    let dayPnl = 0;

    for (const h of holdings) {
      const q = stockMap.get(h.symbol);
      const ltp = q ? q.ltp : h.avgPrice;
      const prev = q ? q.prevClose : h.avgPrice;
      invested += h.quantity * h.avgPrice;
      current += h.quantity * ltp;
      dayPnl += h.quantity * (ltp - prev);
    }

    const totalPnl = current - invested;
    const totalPct = invested > 0 ? (totalPnl / invested) * 100 : 0;
    const dayPct = current - dayPnl > 0 ? (dayPnl / (current - dayPnl)) * 100 : 0;
    return { invested, current, dayPnl, dayPct, totalPnl, totalPct };
  }, [holdings, stockMap]);

  const fnoAndIntradaySummary = useMemo(() => {
    let totalPnl = 0;
    let openCount = 0;
    for (const p of positions) {
      const ltp = getPositionLtp(p);
      const unrealized =
        p.status === 'OPEN'
          ? (p.side === 'BUY' ? ltp - p.avgPrice : p.avgPrice - ltp) * p.quantity
          : 0;
      totalPnl += p.realizedPnl + unrealized;
      if (p.status === 'OPEN') openCount++;
    }
    return { totalPnl, openCount };
  }, [positions, stockMap, indices]);

  return (
    <div className={mobileOnly ? 'space-y-5 pb-4' : 'space-y-5 pb-20 lg:pb-6'}>
      {/* Angel One Overall Portfolio Summary Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {tab === 'holdings' ? 'Equity Holdings' : 'F&O & Intraday Positions'}
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              LIVE
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {tab === 'holdings'
              ? `${holdings.length} stocks`
              : `${fnoAndIntradaySummary.openCount} open`}
          </span>
        </div>

        {tab === 'holdings' ? (
          <div className={`p-5 grid grid-cols-2 ${mobileOnly ? '' : 'lg:grid-cols-4'} gap-4 font-mono tabular-nums`}>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Current Value
              </div>
              <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatINR(holdingSummary.current)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Invested Value
              </div>
              <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatINR(holdingSummary.invested)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Overall Gain / Loss
              </div>
              <div
                className={`text-base sm:text-lg font-bold mt-0.5 ${
                  holdingSummary.totalPnl >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatSignedINR(holdingSummary.totalPnl)}{' '}
                <span className="text-xs font-semibold">
                  ({holdingSummary.totalPct >= 0 ? '+' : ''}
                  {holdingSummary.totalPct.toFixed(2)}%)
                </span>
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Today&apos;s Gain / Loss
              </div>
              <div
                className={`text-base sm:text-lg font-bold mt-0.5 ${
                  holdingSummary.dayPnl >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatSignedINR(holdingSummary.dayPnl)}{' '}
                <span className="text-xs font-semibold">
                  ({holdingSummary.dayPct >= 0 ? '+' : ''}
                  {holdingSummary.dayPct.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 grid grid-cols-2 gap-4 font-mono tabular-nums">
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Total F&amp;O &amp; Intraday P&amp;L
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold mt-0.5 ${
                  fnoAndIntradaySummary.totalPnl >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatSignedINR(fnoAndIntradaySummary.totalPnl)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Active Positions
              </div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {fnoAndIntradaySummary.openCount} Open · {positions.length} Total
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Holdings / Positions Tabs & List */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-6">
          <button
            type="button"
            onClick={() => setTab('holdings')}
            className={`py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'holdings'
                ? 'border-[#194BFF] text-[#194BFF] dark:border-sky-400 dark:text-sky-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Holdings ({holdings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('positions')}
            className={`py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'positions'
                ? 'border-[#194BFF] text-[#194BFF] dark:border-sky-400 dark:text-sky-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Positions ({positions.length})
          </button>
        </div>

        {tab === 'holdings' ? (
          holdings.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No delivery holdings yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Buy any NSE or BSE stock using Delivery (CNC) to build your long-term portfolio.
              </p>
              <button
                type="button"
                onClick={() => onTradeStock('RELIANCE')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#194BFF] rounded-xl hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Explore Terminal
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Angel One Card Rows */}
              <div className={`${mobileOnly ? '' : 'md:hidden'} divide-y divide-slate-100 dark:divide-slate-800`}>
                {holdings.map((h) => {
                  const q = stockMap.get(h.symbol);
                  const ltp = q ? q.ltp : h.avgPrice;
                  const curVal = h.quantity * ltp;
                  const pnl = curVal - h.quantity * h.avgPrice;
                  const pnlPct = h.avgPrice > 0 ? ((ltp - h.avgPrice) / h.avgPrice) * 100 : 0;
                  const isUp = pnl >= 0;

                  return (
                    <button
                      key={h.symbol}
                      type="button"
                      onClick={() => onTradeStock(h.symbol)}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {h.symbol}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-500">
                            {h.exchange} · CNC
                          </span>
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {h.quantity} Qty · Avg {formatINR(h.avgPrice)}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div
                          className={`text-sm font-bold ${
                            isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedINR(pnl)}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          LTP {formatINR(ltp)} ({pnlPct >= 0 ? '+' : ''}
                          {pnlPct.toFixed(2)}%)
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className={mobileOnly ? 'hidden' : 'hidden md:block overflow-x-auto'}>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                      <th className="py-2.5 px-4">Symbol</th>
                      <th className="py-2.5 px-4 text-right">Qty</th>
                      <th className="py-2.5 px-4 text-right">Avg. Cost</th>
                      <th className="py-2.5 px-4 text-right">LTP</th>
                      <th className="py-2.5 px-4 text-right">Current Val.</th>
                      <th className="py-2.5 px-4 text-right">Net P&L</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                    {holdings.map((h) => {
                      const q = stockMap.get(h.symbol);
                      const ltp = q ? q.ltp : h.avgPrice;
                      const curVal = h.quantity * ltp;
                      const pnl = curVal - h.quantity * h.avgPrice;
                      const pnlPct = h.avgPrice > 0 ? ((ltp - h.avgPrice) / h.avgPrice) * 100 : 0;
                      const isUp = pnl >= 0;

                      return (
                        <tr key={h.symbol} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{h.symbol}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {h.exchange} <span aria-hidden="true">·</span> CNC
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                            {h.quantity}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                            {formatINR(h.avgPrice)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {formatINR(ltp)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                            {formatINR(curVal)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                              isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            <div>{formatSignedINR(pnl)}</div>
                            <div className="text-[11px] font-normal">
                              ({pnlPct >= 0 ? '+' : ''}
                              {pnlPct.toFixed(2)}%)
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onTradeStock(h.symbol)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 border border-[#194BFF]/30 dark:border-sky-400/30 rounded-lg hover:bg-blue-50 dark:hover:bg-sky-950/30 transition-colors cursor-pointer"
                            >
                              Buy / Sell
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : positions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No active F&amp;O or intraday positions
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Trade NIFTY / BANKNIFTY / SENSEX options or Intraday (MIS) equities to track live P&amp;L here.
            </p>
            <button
              type="button"
              onClick={onTradeOptions}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#194BFF] rounded-xl hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Open Option Chain
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Position Cards */}
            <div className={`${mobileOnly ? '' : 'md:hidden'} divide-y divide-slate-100 dark:divide-slate-800`}>
              {positions.map((p) => {
                const ltp = getPositionLtp(p);
                const unrealized =
                  p.status === 'OPEN'
                    ? (p.side === 'BUY' ? ltp - p.avgPrice : p.avgPrice - ltp) * p.quantity
                    : 0;
                const totalPnl = p.realizedPnl + unrealized;
                const isUp = totalPnl >= 0;

                return (
                  <div key={p.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {p.symbol}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              p.side === 'BUY'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                            }`}
                          >
                            {p.side} {p.quantity}
                          </span>
                          <span>{p.exchange} · {p.product}</span>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div
                          className={`text-sm font-bold ${
                            isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedINR(totalPnl)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          LTP {formatINR(ltp)} · Avg {formatINR(p.avgPrice)}
                        </div>
                      </div>
                    </div>

                    {p.status === 'OPEN' && (
                      <button
                        type="button"
                        disabled={squaringId === p.id}
                        onClick={async () => {
                          setSquaringId(p.id);
                          try {
                            await onSquareOffPosition(p, ltp);
                          } finally {
                            setSquaringId(null);
                          }
                        }}
                        className="w-full py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {squaringId === p.id ? 'Exiting...' : 'Exit / Square Off'}
                      </button>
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
                    <th className="py-2.5 px-4">Contract / Symbol</th>
                    <th className="py-2.5 px-4 text-right">Side · Qty</th>
                    <th className="py-2.5 px-4 text-right">Avg. Price</th>
                    <th className="py-2.5 px-4 text-right">LTP</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                    <th className="py-2.5 px-4 text-right">Total P&L</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {positions.map((p) => {
                    const ltp = getPositionLtp(p);
                    const unrealized =
                      p.status === 'OPEN'
                        ? (p.side === 'BUY' ? ltp - p.avgPrice : p.avgPrice - ltp) * p.quantity
                        : 0;
                    const totalPnl = p.realizedPnl + unrealized;
                    const isUp = totalPnl >= 0;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{p.symbol}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {p.exchange} <span aria-hidden="true">·</span> {p.product}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span
                            className={
                              p.side === 'BUY'
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : 'text-rose-600 dark:text-rose-400 font-semibold'
                            }
                          >
                            {p.side}
                          </span>{' '}
                          <span className="text-slate-900 dark:text-slate-100">{p.quantity}</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatINR(p.avgPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatINR(ltp)}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">
                          {p.status}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedINR(totalPnl)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {p.status === 'OPEN' ? (
                            <button
                              type="button"
                              disabled={squaringId === p.id}
                              onClick={async () => {
                                setSquaringId(p.id);
                                try {
                                  await onSquareOffPosition(p, ltp);
                                } finally {
                                  setSquaringId(null);
                                }
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {squaringId === p.id ? 'Exiting...' : 'Square Off'}
                            </button>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">Closed</span>
                          )}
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
    </div>
  );
};
