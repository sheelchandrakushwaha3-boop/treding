import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  Coins,
  Megaphone,
  Percent,
  ShieldCheck,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { HomeCategory, MarketIndex, StockQuote } from '../types/trading';
import { formatINR, formatNumberIN, roundTick } from '../utils/formatters';

interface HomeViewProps {
  activeCategory: HomeCategory;
  onCategoryChange: (cat: HomeCategory) => void;
  stocks: StockQuote[];
  indices: MarketIndex[];
  onTradeStock: (symbol: string, exchange?: 'NSE' | 'BSE') => void;
  onViewAllMarkets: (sectorFilter?: string) => void;
  onOpenOptions: () => void;
  onShowToast?: (kind: 'success' | 'error', text: string) => void;
}

interface CommodityQuote {
  symbol: string;
  name: string;
  unit: string;
  price: number;
  prevClose: number;
  tradeProxySymbol: string;
}

type ProductDrawerKind = 'ipo' | 'pay_later' | 'stock_sip' | null;

const MOST_BOUGHT_SYMBOLS = [
  'YESBANK',
  'PNB',
  'HDFCBANK',
  'RELIANCE',
  'SUZLON',
  'TATAMOTORS',
  'ZOMATO',
  'TATASTEEL',
];

const BEST_ETF_SYMBOLS = [
  'TATAGOLD',
  'JUNIORBEES',
  'AONETMMQ50',
  'NIFTYBEES',
  'GOLDBEES',
];

function renderInstrumentMark(symbol: string) {
  switch (symbol) {
    case 'YESBANK':
      return (
        <div className="w-11 h-11 rounded-full bg-[#004EFF] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <path
              d="M7 15.5l4.2 4L21.5 9"
              fill="none"
              stroke="#FF2E2E"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
    case 'PNB':
      return (
        <div className="w-11 h-11 rounded-full bg-[#A10035] flex items-center justify-center shrink-0">
          <span className="text-[#FFD200] font-display text-lg font-extrabold leading-none">
            प
          </span>
        </div>
      );
    case 'HDFCBANK':
      return (
        <div className="w-11 h-11 rounded-full bg-[#004C8F] flex items-center justify-center shrink-0">
          <div className="w-6 h-6 bg-[#ED232A] flex items-center justify-center rounded-[2px]">
            <div className="w-3.5 h-3.5 border-2 border-white bg-[#004C8F]" />
          </div>
        </div>
      );
    case 'TATAGOLD':
      return (
        <div className="w-11 h-11 rounded-full bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
          <span className="text-[8px] font-bold tracking-tight text-teal-600 text-center leading-tight px-1">
            TATA
            <br />
            GOLD
          </span>
        </div>
      );
    case 'JUNIORBEES':
      return (
        <div className="w-11 h-11 rounded-full bg-[#DC2626] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <polygon points="12,3 21,12 12,21 3,12" fill="#FFFFFF" />
            <circle cx="12" cy="12" r="3" fill="#DC2626" />
          </svg>
        </div>
      );
    case 'AONETMMQ50':
      return (
        <div className="w-11 h-11 rounded-full bg-[#194BFF] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <polygon points="12,4 20,19 4,19" fill="#FFFFFF" opacity="0.95" />
          </svg>
        </div>
      );
    default: {
      const palette = [
        'bg-sky-600 text-white',
        'bg-emerald-600 text-white',
        'bg-indigo-600 text-white',
        'bg-amber-600 text-white',
        'bg-slate-800 text-white',
      ];
      const idx = symbol.charCodeAt(0) % palette.length;
      return (
        <div
          className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 font-display text-xs font-bold ${palette[idx]}`}
        >
          {symbol.slice(0, 3)}
        </div>
      );
    }
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  activeCategory,
  onCategoryChange,
  stocks,
  onTradeStock,
  onViewAllMarkets,
  onOpenOptions,
  onShowToast,
}) => {
  const [activeProductModal, setActiveProductModal] = useState<ProductDrawerKind>(null);
  const [commodities, setCommodities] = useState<CommodityQuote[]>([
    {
      symbol: 'GOLD',
      name: 'MCX Gold (10g)',
      unit: 'per 10 gm',
      price: 111240,
      prevClose: 111310,
      tradeProxySymbol: 'TATAGOLD',
    },
    {
      symbol: 'SILVER',
      name: 'MCX Silver (1kg)',
      unit: 'per 1 kg',
      price: 129800,
      prevClose: 131700,
      tradeProxySymbol: 'GOLDBEES',
    },
    {
      symbol: 'CRUDEOIL',
      name: 'MCX Crude Oil (1 bbl)',
      unit: 'per Barrel',
      price: 7135,
      prevClose: 7569,
      tradeProxySymbol: 'ONGC',
    },
    {
      symbol: 'NATURALGAS',
      name: 'MCX Natural Gas',
      unit: 'per mmBtu',
      price: 284.5,
      prevClose: 288.2,
      tradeProxySymbol: 'RELIANCE',
    },
  ]);
  const [usdInr, setUsdInr] = useState<number>(86.5);
  const [sipMonthly, setSipMonthly] = useState<number>(500);
  const [sipYears, setSipYears] = useState<number>(5);
  const [fdAmount, setFdAmount] = useState<number>(100000);
  const [fdYears, setFdYears] = useState<number>(2);
  const [mtfAmount, setMtfAmount] = useState<number>(50000);
  const [appliedIpos, setAppliedIpos] = useState<string[]>([]);

  useEffect(() => {
    if (activeCategory !== 'commodity') return;
    let mounted = true;
    fetch('/api/nse/commodities')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { ok?: boolean; usdInr?: number; commodities?: CommodityQuote[] } | null
        ) => {
          if (mounted && data?.ok && Array.isArray(data.commodities) && data.commodities.length > 0) {
            setCommodities(data.commodities);
            if (typeof data.usdInr === 'number') setUsdInr(data.usdInr);
          }
        }
      )
      .catch(() => {
        // Keep seeded live fallback
      });
    return () => {
      mounted = false;
    };
  }, [activeCategory]);

  const stockMap = useMemo(() => {
    const map = new Map<string, StockQuote>();
    for (const st of stocks) map.set(st.symbol, st);
    return map;
  }, [stocks]);

  const mostBoughtList = useMemo(() => {
    const found: StockQuote[] = [];
    for (const sym of MOST_BOUGHT_SYMBOLS) {
      const s = stockMap.get(sym);
      if (s) found.push(s);
    }
    return found;
  }, [stockMap]);

  const bestEtfList = useMemo(() => {
    const found: StockQuote[] = [];
    for (const sym of BEST_ETF_SYMBOLS) {
      const s = stockMap.get(sym);
      if (s) found.push(s);
    }
    return found;
  }, [stockMap]);

  const sipProjectedValue = useMemo(() => {
    const months = sipYears * 12;
    const monthlyRate = 0.14 / 12;
    const fv =
      sipMonthly *
      ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) *
      (1 + monthlyRate);
    return Math.round(fv);
  }, [sipMonthly, sipYears]);

  if (activeCategory === 'mutual_funds') {
    const funds = [
      {
        name: 'Angel One Nifty 50 Index Direct Growth',
        category: 'Large Cap Index',
        minSip: 10,
        cagr3y: '15.8%',
        nav: '₹24.82',
        etfSymbol: 'NIFTYBEES',
      },
      {
        name: 'Nippon India Nifty Next 50 Junior Plan',
        category: 'Large & Mid Cap',
        minSip: 100,
        cagr3y: '21.4%',
        nav: '₹79.69',
        etfSymbol: 'JUNIORBEES',
      },
      {
        name: 'Tata Gold Direct Plan Growth',
        category: 'Precious Metals',
        minSip: 100,
        cagr3y: '18.9%',
        nav: '₹12.31',
        etfSymbol: 'TATAGOLD',
      },
      {
        name: 'Momentum Quality 50 Index Fund',
        category: 'Factor Smart Beta',
        minSip: 500,
        cagr3y: '24.2%',
        nav: '₹10.45',
        etfSymbol: 'AONETMMQ50',
      },
    ];

    return (
      <div className="space-y-6 pb-20 lg:pb-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Direct Mutual Funds — Start SIP with ₹10
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Zero commission direct plans with instant SIP estimation and linked NSE ETF execution.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400 block">Monthly SIP</span>
              <input
                type="number"
                min={10}
                step={50}
                value={sipMonthly}
                onChange={(e) => setSipMonthly(Math.max(10, Number(e.target.value) || 10))}
                className="mt-1 w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold"
              />
            </div>
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400 block">Period (Yrs)</span>
              <input
                type="number"
                min={1}
                max={30}
                value={sipYears}
                onChange={(e) => setSipYears(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
                className="mt-1 w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold"
              />
            </div>
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400 block">
                Est. Value (@14% p.a.)
              </span>
              <div className="mt-2 text-base font-bold text-emerald-600 dark:text-emerald-400">
                {formatINR(sipProjectedValue, false)}
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {funds.map((fund) => (
            <div
              key={fund.name}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {fund.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {fund.category} · Min SIP ₹{fund.minSip} · NAV {fund.nav}
                </div>
                <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  3Y CAGR {fund.cagr3y}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onTradeStock(fund.etfSymbol, 'NSE')}
                className="px-4 py-2 text-xs font-semibold bg-[#194BFF] hover:bg-blue-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Invest Now
              </button>
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (activeCategory === 'commodity') {
    return (
      <div className="space-y-6 pb-20 lg:pb-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Commodity Markets (Gold, Silver, Crude Oil & Natural Gas)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live INR commodity conversion · USD/INR ₹{usdInr.toFixed(2)} · Click Trade to buy linked NSE commodity ETFs & stocks.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOptions}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Index F&O Chain
          </button>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {commodities.map((c) => {
            const diff = c.price - c.prevClose;
            const pct = c.prevClose > 0 ? (diff / c.prevClose) * 100 : 0;
            const isUp = diff >= 0;
            return (
              <div
                key={c.symbol}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {c.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.unit}</div>
                  </div>
                  <Coins className="w-5 h-5 text-amber-500 shrink-0" />
                </div>
                <div className="font-mono tabular-nums">
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {formatINR(c.price)}
                  </div>
                  <div
                    className={`text-xs font-semibold ${
                      isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isUp ? '▲' : '▼'} {isUp ? '+' : ''}
                    {diff.toFixed(2)} ({isUp ? '+' : ''}
                    {pct.toFixed(2)}%)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onTradeStock(c.tradeProxySymbol, 'NSE')}
                  className="w-full py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  Trade {c.tradeProxySymbol}
                </button>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  if (activeCategory === 'fd') {
    const fdPlans = [
      { issuer: 'Suryoday Small Finance Bank', rate: 8.6, rating: 'DICGC ₹5L Insured', tenure: '2–5 Yrs' },
      { issuer: 'Unity Small Finance Bank', rate: 8.55, rating: 'DICGC ₹5L Insured', tenure: '1001 Days' },
      { issuer: 'Shriram Finance Ltd', rate: 8.47, rating: 'ICRA AA+', tenure: '36–60 Mos' },
      { issuer: 'Bajaj Finance Ltd', rate: 8.35, rating: 'CRISIL AAA', tenure: '24–44 Mos' },
    ];

    return (
      <div className="space-y-6 pb-20 lg:pb-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Fixed Deposits — Up to 8.60% p.a. Returns
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Zero savings account needed · Compare bank & AAA NBFC fixed deposit maturity payouts.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400 block">Deposit (₹)</span>
              <input
                type="number"
                min={5000}
                step={5000}
                value={fdAmount}
                onChange={(e) => setFdAmount(Math.max(5000, Number(e.target.value) || 5000))}
                className="mt-1 w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold"
              />
            </div>
            <div>
              <span className="font-sans text-slate-500 dark:text-slate-400 block">Years</span>
              <input
                type="number"
                min={1}
                max={10}
                value={fdYears}
                onChange={(e) => setFdYears(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                className="mt-1 w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold"
              />
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fdPlans.map((plan) => {
            const maturity = Math.round(fdAmount * Math.pow(1 + plan.rate / 100 / 4, 4 * fdYears));
            return (
              <div
                key={plan.issuer}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {plan.issuer}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {plan.rating} · Tenure {plan.tenure}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    Maturity: <strong className="text-emerald-600 dark:text-emerald-400">{formatINR(maturity, false)}</strong>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {plan.rate.toFixed(2)}%
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onShowToast?.(
                        'success',
                        `FD quote ready: ${plan.issuer} (${formatINR(fdAmount, false)} → ${formatINR(maturity, false)})`
                      )
                    }
                    className="mt-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#194BFF] text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Book FD
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // Default: 'stocks' Home Screen matching screenshot layout cleanly on mobile & desktop
  return (
    <div className="space-y-7 pb-20 lg:pb-6">
      {/* Section 1: Most Bought */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Most Bought
          </h2>
          <button
            type="button"
            onClick={() => onViewAllMarkets()}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex lg:grid lg:grid-cols-4 xl:grid-cols-6 gap-3.5 overflow-x-auto pb-1 no-scrollbar snap-x">
          {mostBoughtList.map((stock) => {
            const ltp = roundTick(stock.ltp);
            const prev = roundTick(stock.prevClose);
            const diff = ltp - prev;
            const pct = prev > 0 ? (diff / prev) * 100 : 0;
            const isUp = diff >= 0;

            return (
              <button
                key={stock.symbol}
                type="button"
                onClick={() => onTradeStock(stock.symbol, 'NSE')}
                className="min-w-[148px] sm:min-w-[162px] lg:min-w-0 snap-start bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/50 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div>{renderInstrumentMark(stock.symbol)}</div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {stock.symbol}
                  </div>
                  <div className="font-mono tabular-nums">
                    <div
                      className={`text-sm font-bold flex items-center gap-1 ${
                        isUp
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <span>{formatINR(ltp)}</span>
                      <span className="text-[10px]" aria-hidden="true">
                        {isUp ? '▲' : '▼'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isUp ? '+' : '-'}₹{Math.abs(diff).toFixed(2)} ({isUp ? '+' : '-'}
                      {Math.abs(pct).toFixed(2)}%)
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Products */}
      <section
        id="home-products-section"
        className="space-y-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80"
      >
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          Products
        </h2>

        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 sm:gap-4 max-w-2xl">
          <button
            type="button"
            onClick={() => setActiveProductModal((prev) => (prev === 'ipo' ? null : 'ipo'))}
            className="flex flex-col items-center gap-2 p-2.5 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              IPO
            </span>
          </button>

          <button
            type="button"
            onClick={() => onCategoryChange('commodity')}
            className="flex flex-col items-center gap-2 p-2.5 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Commodity
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewAllMarkets('ETF')}
            className="flex flex-col items-center gap-2 p-2.5 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-10 h-10 rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              ETF
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveProductModal((prev) => (prev === 'pay_later' ? null : 'pay_later'))
            }
            className="flex flex-col items-center gap-2 p-2.5 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Pay Later
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveProductModal((prev) => (prev === 'stock_sip' ? null : 'stock_sip'))
            }
            className="flex flex-col items-center gap-2 p-2.5 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Stock SIP
            </span>
          </button>
        </div>

        {/* Interactive Product Detail Panels */}
        {activeProductModal === 'ipo' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Open & Upcoming Mainboard IPOs
              </h3>
              <button
                type="button"
                onClick={() => setActiveProductModal(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { name: 'National Highways Infra Trust', band: '₹124 – ₹130', lot: 115, minAmt: 14950 },
                { name: 'Bharat Clean Energy Ltd', band: '₹342 – ₹360', lot: 41, minAmt: 14760 },
              ].map((ipo) => {
                const applied = appliedIpos.includes(ipo.name);
                return (
                  <div
                    key={ipo.name}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {ipo.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        Band {ipo.band} · {ipo.lot} Shares · Min {formatINR(ipo.minAmt, false)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={applied}
                      onClick={() => {
                        setAppliedIpos((prev) => [...prev, ipo.name]);
                        onShowToast?.('success', `IPO UPI mandate request submitted for ${ipo.name}.`);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                        applied
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                          : 'bg-[#194BFF] text-white hover:bg-blue-700'
                      }`}
                    >
                      {applied ? 'Applied' : 'Apply IPO'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeProductModal === 'pay_later' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Pay Later (MTF) — Up to 4x Margin Buying Power
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProductModal(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Your Capital (₹)</span>
                <input
                  type="number"
                  min={5000}
                  step={5000}
                  value={mtfAmount}
                  onChange={(e) => setMtfAmount(Math.max(5000, Number(e.target.value) || 5000))}
                  className="mt-1 w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                />
              </div>
              <div className="font-mono tabular-nums">
                <span className="font-sans text-slate-500 dark:text-slate-400 block">
                  4x MTF Buying Power
                </span>
                <strong className="text-sm text-indigo-600 dark:text-indigo-400">
                  {formatINR(mtfAmount * 4, false)}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => onTradeStock('HDFCBANK', 'NSE')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#194BFF] text-white hover:bg-blue-700 cursor-pointer"
              >
                Trade Eligible Stocks
              </button>
            </div>
          </div>
        )}

        {activeProductModal === 'stock_sip' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Popular Stock & ETF SIP Picks
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProductModal(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {['HDFCBANK', 'RELIANCE', 'TCS', 'NIFTYBEES', 'JUNIORBEES', 'TATAGOLD'].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => onTradeStock(sym, 'NSE')}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Start {sym} SIP
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Find the Best ETF for You */}
      <section className="space-y-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Find the Best ETF for You
          </h2>
          <button
            type="button"
            onClick={() => onViewAllMarkets('ETF')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex lg:grid lg:grid-cols-5 gap-3.5 overflow-x-auto pb-1 no-scrollbar snap-x">
          {bestEtfList.map((etf) => {
            const ltp = roundTick(etf.ltp);
            const prev = roundTick(etf.prevClose);
            const diff = ltp - prev;
            const pct = prev > 0 ? (diff / prev) * 100 : 0;
            const isUp = diff >= 0;

            return (
              <button
                key={etf.symbol}
                type="button"
                onClick={() => onTradeStock(etf.symbol, 'NSE')}
                className="min-w-[148px] sm:min-w-[162px] lg:min-w-0 snap-start bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/50 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div>{renderInstrumentMark(etf.symbol)}</div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {etf.symbol}
                  </div>
                  <div className="font-mono tabular-nums">
                    <div
                      className={`text-sm font-bold flex items-center gap-1 ${
                        isUp
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <span>{formatINR(ltp)}</span>
                      <span className="text-[10px]" aria-hidden="true">
                        {isUp ? '▲' : '▼'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isUp ? '+' : '-'}₹{Math.abs(diff).toFixed(2)} ({isUp ? '+' : '-'}
                      {Math.abs(pct).toFixed(2)}%)
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Quick Snapshot Row for Desktop Balance */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onViewAllMarkets()}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/40 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Live NSE & BSE Equities
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
            {formatNumberIN(stocks.length, 0)}+ Streaming Shares
          </div>
          <div className="text-xs text-[#194BFF] dark:text-sky-400 font-semibold mt-1.5">
            Explore Market Movers →
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenOptions}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/40 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Index F&O Option Chain
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
            NIFTY · BANKNIFTY · SENSEX
          </div>
          <div className="text-xs text-[#194BFF] dark:text-sky-400 font-semibold mt-1.5">
            Open Live Option Chain →
          </div>
        </button>

        <button
          type="button"
          onClick={() => onCategoryChange('mutual_funds')}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/40 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Wealth & Diversification
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
            Direct SIPs, Commodities & FDs
          </div>
          <div className="text-xs text-[#194BFF] dark:text-sky-400 font-semibold mt-1.5">
            Start SIP from ₹10 →
          </div>
        </button>
      </section>
    </div>
  );
};
