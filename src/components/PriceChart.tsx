import React, { useMemo, useState } from 'react';
import { CandlePoint, StockQuote, Timeframe } from '../types/trading';
import { getHistoricalCandles } from '../data/indianMarket';
import { formatINR, formatNumberIN, formatVolumeIN } from '../utils/formatters';

interface PriceChartProps {
  stock: StockQuote;
  exchange: 'NSE' | 'BSE';
}

const TIMEFRAMES: Timeframe[] = ['1D', '1W', '1M', '3M', '1Y'];

function computeEMA(candles: CandlePoint[], period = 12): number[] {
  if (candles.length === 0) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [candles[0].close];
  for (let i = 1; i < candles.length; i++) {
    ema.push(candles[i].close * k + ema[i - 1] * (1 - k));
  }
  return ema;
}

export const PriceChart: React.FC<PriceChartProps> = ({ stock, exchange }) => {
  const [timeframe, setTimeframe] = useState<Timeframe>('1D');
  const [chartMode, setChartMode] = useState<'candles' | 'line'>('candles');
  const [showEma, setShowEma] = useState<boolean>(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const offset = exchange === 'BSE' ? stock.bseOffset : 0;

  const candles = useMemo(() => {
    const raw = getHistoricalCandles(stock, timeframe);
    if (offset === 0) return raw;
    return raw.map((c) => ({
      ...c,
      open: c.open + offset,
      high: c.high + offset,
      low: c.low + offset,
      close: c.close + offset,
    }));
  }, [stock, timeframe, offset]);

  const emaValues = useMemo(() => computeEMA(candles, 10), [candles]);

  const width = 820;
  const height = 340;
  const padTop = 16;
  const padBottom = 58; // Includes volume area & X-axis
  const padLeft = 10;
  const padRight = 76;
  const chartHeight = height - padTop - padBottom;
  const volHeight = 36;
  const plotWidth = width - padLeft - padRight;

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    if (candles.length === 0) return { minPrice: 0, maxPrice: 100, maxVol: 1 };
    let lo = Infinity;
    let hi = -Infinity;
    let mv = 1;
    for (const c of candles) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
      if (c.volume > mv) mv = c.volume;
    }
    const span = Math.max(hi - lo, hi * 0.005);
    return {
      minPrice: lo - span * 0.08,
      maxPrice: hi + span * 0.08,
      maxVol: mv,
    };
  }, [candles]);

  const priceToY = (price: number) => {
    const ratio = (price - minPrice) / Math.max(0.01, maxPrice - minPrice);
    return padTop + chartHeight - ratio * chartHeight;
  };

  const idxToX = (idx: number) => {
    if (candles.length <= 1) return padLeft + plotWidth / 2;
    const step = plotWidth / candles.length;
    return padLeft + idx * step + step / 2;
  };

  const yTicks = useMemo(() => {
    const steps = 4;
    const arr: number[] = [];
    for (let i = 0; i <= steps; i++) {
      arr.push(minPrice + ((maxPrice - minPrice) * i) / steps);
    }
    return arr;
  }, [minPrice, maxPrice]);

  const currentLtp = candles.length > 0 ? candles[candles.length - 1].close : stock.ltp + offset;
  const firstOpen = candles.length > 0 ? candles[0].open : stock.open + offset;
  const isPositiveOverall = currentLtp >= firstOpen;
  const activeCandle = hoverIdx !== null && candles[hoverIdx] ? candles[hoverIdx] : candles[candles.length - 1];

  const linePath = useMemo(() => {
    if (candles.length === 0) return '';
    return candles
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${idxToX(i).toFixed(1)} ${priceToY(c.close).toFixed(1)}`)
      .join(' ');
  }, [candles, minPrice, maxPrice]);

  const areaPath = useMemo(() => {
    if (candles.length === 0) return '';
    const lastX = idxToX(candles.length - 1).toFixed(1);
    const firstX = idxToX(0).toFixed(1);
    const baseY = (padTop + chartHeight).toFixed(1);
    return `${linePath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [linePath, candles.length]);

  const emaPath = useMemo(() => {
    if (!showEma || emaValues.length === 0) return '';
    return emaValues
      .map((val, i) => `${i === 0 ? 'M' : 'L'} ${idxToX(i).toFixed(1)} ${priceToY(val).toFixed(1)}`)
      .join(' ');
  }, [showEma, emaValues, minPrice, maxPrice]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (candles.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const step = plotWidth / candles.length;
    const idx = Math.floor((relX - padLeft) / step);
    if (idx >= 0 && idx < candles.length) {
      setHoverIdx(idx);
    } else {
      setHoverIdx(null);
    }
  };

  const candleWidth = Math.max(3, Math.min(11, (plotWidth / Math.max(1, candles.length)) * 0.62));
  const ltpY = priceToY(currentLtp);

  return (
    <div className="flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                timeframe === tf
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEma((v) => !v)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showEma
                ? 'border-amber-500/50 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            EMA 10
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => setChartMode('candles')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartMode === 'candles'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Candles
            </button>
            <button
              type="button"
              onClick={() => setChartMode('line')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartMode === 'line'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Area
            </button>
          </div>
        </div>
      </div>

      {/* OHLCV Live Readout */}
      {activeCandle && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          <span className="text-slate-700 dark:text-slate-300 font-medium">{activeCandle.time}</span>
          <span>
            O <strong className="font-medium text-slate-900 dark:text-slate-100">{formatNumberIN(activeCandle.open)}</strong>
          </span>
          <span>
            H <strong className="font-medium text-emerald-600 dark:text-emerald-400">{formatNumberIN(activeCandle.high)}</strong>
          </span>
          <span>
            L <strong className="font-medium text-rose-600 dark:text-rose-400">{formatNumberIN(activeCandle.low)}</strong>
          </span>
          <span>
            C <strong className="font-medium text-slate-900 dark:text-slate-100">{formatNumberIN(activeCandle.close)}</strong>
          </span>
          <span>
            Vol <strong className="font-medium text-slate-700 dark:text-slate-300">{formatVolumeIN(activeCandle.volume)}</strong>
          </span>
        </div>
      )}

      {/* SVG Interactive Chart */}
      <div className="relative w-full select-none">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[290px] sm:h-[340px] overflow-visible"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="angelAreaGradUp" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#16a34a" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#16a34a" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="angelAreaGradDown" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#dc2626" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Right Y-Axis Labels */}
          {yTicks.map((val, idx) => {
            const y = priceToY(val);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800/80"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={width - padRight + 8}
                  y={y + 4}
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                >
                  {formatNumberIN(val)}
                </text>
              </g>
            );
          })}

          {/* Volume Histogram Bars */}
          {candles.map((c, idx) => {
            const x = idxToX(idx) - candleWidth / 2;
            const vh = (c.volume / maxVol) * volHeight;
            const y = padTop + chartHeight + 8 + (volHeight - vh);
            const isUp = c.close >= c.open;
            return (
              <rect
                key={`vol-${idx}`}
                x={x}
                y={y}
                width={candleWidth}
                height={Math.max(1, vh)}
                fill={isUp ? 'rgba(22, 163, 74, 0.28)' : 'rgba(220, 38, 38, 0.28)'}
                rx={1}
              />
            );
          })}

          {/* Candles or Area Line */}
          {chartMode === 'line' ? (
            <>
              <path
                d={areaPath}
                fill={isPositiveOverall ? 'url(#angelAreaGradUp)' : 'url(#angelAreaGradDown)'}
              />
              <path
                d={linePath}
                fill="none"
                stroke={isPositiveOverall ? '#16a34a' : '#dc2626'}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </>
          ) : (
            candles.map((c, idx) => {
              const cx = idxToX(idx);
              const yOpen = priceToY(c.open);
              const yClose = priceToY(c.close);
              const yHigh = priceToY(c.high);
              const yLow = priceToY(c.low);
              const isUp = c.close >= c.open;
              const color = isUp ? '#16a34a' : '#dc2626';
              const bodyTop = Math.min(yOpen, yClose);
              const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
              return (
                <g key={`c-${idx}`}>
                  <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1.25" />
                  <rect
                    x={cx - candleWidth / 2}
                    y={bodyTop}
                    width={candleWidth}
                    height={bodyH}
                    fill={color}
                    rx={1}
                  />
                </g>
              );
            })
          )}

          {/* EMA 10 Overlay */}
          {showEma && emaPath && (
            <path d={emaPath} fill="none" stroke="#d97706" strokeWidth="1.5" strokeOpacity="0.85" />
          )}

          {/* Current LTP Horizontal Reference Line & Tag */}
          <line
            x1={padLeft}
            y1={ltpY}
            x2={width - padRight}
            y2={ltpY}
            stroke={isPositiveOverall ? '#16a34a' : '#dc2626'}
            strokeDasharray="4 4"
            strokeWidth="1"
            strokeOpacity="0.7"
          />
          <rect
            x={width - padRight + 4}
            y={ltpY - 10}
            width={68}
            height={20}
            rx={4}
            fill={isPositiveOverall ? '#16a34a' : '#dc2626'}
          />
          <text
            x={width - padRight + 10}
            y={ltpY + 4}
            className="fill-white text-[11px] font-mono font-semibold tabular-nums"
          >
            {formatNumberIN(currentLtp)}
          </text>

          {/* Hover Crosshair */}
          {hoverIdx !== null && candles[hoverIdx] && (
            <g>
              <line
                x1={idxToX(hoverIdx)}
                y1={padTop}
                x2={idxToX(hoverIdx)}
                y2={padTop + chartHeight + volHeight + 8}
                stroke="currentColor"
                className="text-slate-400 dark:text-slate-500"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <line
                x1={padLeft}
                y1={priceToY(candles[hoverIdx].close)}
                x2={width - padRight}
                y2={priceToY(candles[hoverIdx].close)}
                stroke="currentColor"
                className="text-slate-400 dark:text-slate-500"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <circle
                cx={idxToX(hoverIdx)}
                cy={priceToY(candles[hoverIdx].close)}
                r={4}
                fill="#0284c7"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          )}

          {/* X-Axis Timestamps */}
          {candles.map((c, idx) => {
            const interval = Math.max(1, Math.floor(candles.length / 6));
            if (idx % interval !== 0 && idx !== candles.length - 1) return null;
            return (
              <text
                key={`xt-${idx}`}
                x={idxToX(idx)}
                y={height - 2}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {c.time}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Subtle footer note */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/70 text-xs text-slate-500 dark:text-slate-400">
        <span>
          {exchange} Live Feed <span aria-hidden="true">·</span> Last Close {formatINR(stock.prevClose + offset)}
        </span>
        <span>Tick Size ₹0.05</span>
      </div>
    </div>
  );
};
