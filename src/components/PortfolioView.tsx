import React, { useMemo, useState } from 'react';
import { getLiveOptionLtp, isOptionSymbol } from '../data/indianOptions';
import { Holding, MarketIndex, Position, StockQuote } from '../types/trading';
import { formatINR, formatSignedINR } from '../utils/formatters';

interface PortfolioViewProps {
  holdings: Holding[];
  positions: Position[];
  stocks: StockQuote[];
  indices: MarketIndex[];
  onTradeStock: (symbol: string) => void;
  onTradeOptions: () => void;
  onSquareOffPosition: (position: Position, ltp: number) => Promise<void>;
}

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  holdings,
  positions,
  stocks,
  indices,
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
    return { invested, current, dayPnl, totalPnl, totalPct };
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
    <div className="space-y-6">
      {/* 4-Column Portfolio KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Invested Value (CNC)</div>
          <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {formatINR(holdingSummary.invested)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {holdings.length} delivery stocks
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Current Value</div>
          <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {formatINR(holdingSummary.current)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Live NSE valuation</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Overall Holdings P&L</div>
          <div
            className={`text-xl font-mono font-bold mt-1 tabular-nums ${
              holdingSummary.totalPnl >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedINR(holdingSummary.totalPnl)}
          </div>
          <div
            className={`text-xs font-mono mt-1 tabular-nums ${
              holdingSummary.totalPnl >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {holdingSummary.totalPct >= 0 ? '+' : ''}
            {holdingSummary.totalPct.toFixed(2)}% overall return
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">F&O & Intraday P&L</div>
          <div
            className={`text-xl font-mono font-bold mt-1 tabular-nums ${
              fnoAndIntradaySummary.totalPnl >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedINR(fnoAndIntradaySummary.totalPnl)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {fnoAndIntradaySummary.openCount} open positions
          </div>
        </div>
      </section>

      {/* Holdings / Positions Tabs & Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('holdings')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'holdings'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Delivery Holdings ({holdings.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('positions')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'positions'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              F&O & Intraday Positions ({positions.length})
            </button>
          </div>
        </div>

        {tab === 'holdings' ? (
          holdings.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No delivery holdings yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Buy any NSE or BSE stock using Delivery (CNC) in the Terminal to build your long-term portfolio.
              </p>
              <button
                type="button"
                onClick={() => onTradeStock('RELIANCE')}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
              >
                Explore Terminal
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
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
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
          )
        ) : positions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No active F&O or intraday positions
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Trade NIFTY / BANKNIFTY / SENSEX options or Intraday (MIS) equities to track live P&L here.
            </p>
            <button
              type="button"
              onClick={onTradeOptions}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
            >
              Open Option Chain
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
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
                            className="px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors disabled:opacity-50"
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
        )}
      </section>
    </div>
  );
};
