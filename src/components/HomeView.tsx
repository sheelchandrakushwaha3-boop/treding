import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Coins,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  CommodityQuote,
  Holding,
  HomeCategory,
  IndexOptionKey,
  MarketIndex,
  OptionType,
  OrderSide,
  Position,
  StockQuote,
} from '../types/trading';
import { buildOptionChain, OPTION_EXPIRIES } from '../data/indianOptions';
import type { PlaceOrderInput } from '../services/tradingService';
import { formatINR, formatNumberIN, roundTick } from '../utils/formatters';

interface HomeViewProps {
  activeCategory: HomeCategory;
  onCategoryChange: (cat: HomeCategory) => void;
  stocks: StockQuote[];
  indices: MarketIndex[];
  commodities?: CommodityQuote[];
  usdInr?: number;
  clientName?: string;
  availableMargin?: number;
  watchlistSymbols?: string[];
  holdings?: Holding[];
  positions?: Position[];
  mobileOnly?: boolean;
  onTradeStock: (symbol: string, exchange?: 'NSE' | 'BSE') => void;
  onViewAllMarkets: (sectorFilter?: string) => void;
  onOpenOptions: () => void;
  onOpenWatchlist?: () => void;
  onOpenPortfolio?: () => void;
  onOpenOptionsContract?: (
    indexKey: IndexOptionKey,
    strike: number,
    optionType: OptionType
  ) => void;
  onSubmitOrder?: (input: PlaceOrderInput) => Promise<void>;
  onShowToast?: (kind: 'success' | 'error', text: string) => void;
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
    case 'RELIANCE':
      return (
        <div className="w-11 h-11 rounded-full bg-[#B45309] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
            <circle cx="12" cy="12" r="7" fill="none" stroke="#FDE68A" strokeWidth="2.2" />
            <path d="M9 15.5V8.5h3.5a2.3 2.3 0 0 1 0 4.6H9m2.8 0 2.7 2.4" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'TATAMOTORS':
    case 'TATASTEEL':
      return (
        <div className="w-11 h-11 rounded-full bg-[#0F3D91] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
            <path d="M5.5 7.5h13M12 7.5v9.5" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="12" cy="12" rx="8.5" ry="6.2" fill="none" stroke="#93C5FD" strokeWidth="1.4" />
          </svg>
        </div>
      );
    case 'SUZLON':
      return (
        <div className="w-11 h-11 rounded-full bg-[#0D9488] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
            <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" />
            <path d="M12 9.5L10.5 4h3L12 9.5zM14.2 13l5-1.5-1.5 2.8L14.2 13zM9.8 13l-3.5 1.3-1.5-2.8L9.8 13z" fill="#FFFFFF" />
          </svg>
        </div>
      );
    case 'ZOMATO':
      return (
        <div className="w-11 h-11 rounded-full bg-[#E23744] flex items-center justify-center shrink-0">
          <span className="font-display text-xs font-extrabold italic tracking-tight text-white">
            zom
          </span>
        </div>
      );
    case 'NIFTYBEES':
      return (
        <div className="w-11 h-11 rounded-full bg-[#1E3A8A] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <path d="M6 17V7l6 10V7M15 7v10M15 12h3" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'GOLDBEES':
      return (
        <div className="w-11 h-11 rounded-full bg-[#D97706] flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <polygon points="5,17 7.5,11 16.5,11 19,17" fill="#FEF3C7" />
            <polygon points="8,10 10,6 14,6 16,10" fill="#FFFFFF" />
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
  indices,
  commodities: streamedCommodities,
  usdInr: streamedUsdInr,
  clientName,
  availableMargin = 0,
  watchlistSymbols = ['RELIANCE', 'TCS', 'HDFCBANK'],
  holdings = [],
  positions = [],
  mobileOnly = false,
  onTradeStock,
  onViewAllMarkets,
  onOpenOptions,
  onOpenWatchlist,
  onOpenPortfolio,
  onOpenOptionsContract,
  onSubmitOrder,
  onShowToast,
}) => {
  const [activeProductModal, setActiveProductModal] = useState<ProductDrawerKind>(null);
  const [localCommodities, setLocalCommodities] = useState<CommodityQuote[]>([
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
  const [localUsdInr, setLocalUsdInr] = useState<number>(86.5);
  const [moverTab, setMoverTab] = useState<'gainers' | 'losers' | 'active'>('gainers');
  const [sipMonthly, setSipMonthly] = useState<number>(500);
  const [sipYears, setSipYears] = useState<number>(5);
  const [fdAmount, setFdAmount] = useState<number>(100000);
  const [fdYears, setFdYears] = useState<number>(2);
  const [mtfAmount, setMtfAmount] = useState<number>(50000);
  const [momentumTf, setMomentumTf] = useState<'5m' | '15m' | '30m' | '1h' | '1d'>('5m');
  const [selectedMcxSymbol, setSelectedMcxSymbol] = useState<string | null>(null);
  const [mcxLeg, setMcxLeg] = useState<'CE' | 'PE' | 'FUT'>('CE');
  const [mcxSide, setMcxSide] = useState<OrderSide>('BUY');
  const [mcxLots, setMcxLots] = useState<number>(1);
  const [mcxSubmitting, setMcxSubmitting] = useState<boolean>(false);
  const [appliedIpos, setAppliedIpos] = useState<string[]>([]);

  const commodities =
    streamedCommodities && streamedCommodities.length > 0 ? streamedCommodities : localCommodities;
  const usdInr = typeof streamedUsdInr === 'number' ? streamedUsdInr : localUsdInr;

  useEffect(() => {
    if (streamedCommodities && streamedCommodities.length > 0) return;
    if (activeCategory !== 'commodity' && activeCategory !== 'fno') return;
    let mounted = true;
    fetch('/api/nse/commodities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; usdInr?: number; commodities?: CommodityQuote[] } | null) => {
        if (mounted && data?.ok && Array.isArray(data.commodities) && data.commodities.length > 0) {
          setLocalCommodities(data.commodities);
          if (typeof data.usdInr === 'number') setLocalUsdInr(data.usdInr);
        }
      })
      .catch(() => {
        // Keep seeded live fallback
      });
    return () => {
      mounted = false;
    };
  }, [activeCategory, streamedCommodities]);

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

  const momentumContracts = useMemo(() => {
    const expiryCode = OPTION_EXPIRIES[0].code;
    const niftyChain = buildOptionChain('NIFTY', expiryCode, indices);
    const sensexChain = buildOptionChain('SENSEX', expiryCode, indices);
    const bankChain = buildOptionChain('BANKNIFTY', expiryCode, indices);
    const finChain = buildOptionChain('FINNIFTY', expiryCode, indices);

    const tfShift =
      momentumTf === '5m'
        ? 0
        : momentumTf === '15m'
        ? 1
        : momentumTf === '30m'
        ? 2
        : momentumTf === '1h'
        ? -1
        : -2;

    const pickRow = (rows: typeof niftyChain.rows, atmOffset: number) => {
      const atmIdx = rows.findIndex((r) => r.isAtm);
      const safeIdx = Math.min(rows.length - 1, Math.max(0, (atmIdx >= 0 ? atmIdx : 7) + atmOffset));
      return rows[safeIdx] ?? rows[0];
    };

    const candidates: Array<{
      indexKey: IndexOptionKey;
      mark: string;
      expiryText: string;
      strike: number;
      optionType: OptionType;
      ltp: number;
      prevClose: number;
    }> = [
      (() => {
        const r = pickRow(niftyChain.rows, 3 + (tfShift > 0 ? 1 : 0));
        return {
          indexKey: 'NIFTY',
          mark: 'N',
          expiryText: '15 Dec 2026',
          strike: r.strike,
          optionType: 'CE',
          ltp: r.ce.ltp,
          prevClose: r.ce.prevClose,
        };
      })(),
      (() => {
        const r = pickRow(niftyChain.rows, -2 + tfShift);
        return {
          indexKey: 'NIFTY',
          mark: 'N',
          expiryText: '15 Dec 2026',
          strike: r.strike,
          optionType: 'PE',
          ltp: r.pe.ltp,
          prevClose: r.pe.prevClose,
        };
      })(),
      (() => {
        const r = pickRow(sensexChain.rows, 2 + tfShift);
        return {
          indexKey: 'SENSEX',
          mark: 'S',
          expiryText: '17 Dec 2026',
          strike: r.strike,
          optionType: 'CE',
          ltp: r.ce.ltp,
          prevClose: r.ce.prevClose,
        };
      })(),
      (() => {
        const r = pickRow(bankChain.rows, 1 + tfShift);
        return {
          indexKey: 'BANKNIFTY',
          mark: 'B',
          expiryText: '19 Dec 2026',
          strike: r.strike,
          optionType: 'CE',
          ltp: r.ce.ltp,
          prevClose: r.ce.prevClose,
        };
      })(),
      (() => {
        const r = pickRow(finChain.rows, -1 + tfShift);
        return {
          indexKey: 'FINNIFTY',
          mark: 'F',
          expiryText: '19 Dec 2026',
          strike: r.strike,
          optionType: 'PE',
          ltp: r.pe.ltp,
          prevClose: r.pe.prevClose,
        };
      })(),
    ];

    return candidates;
  }, [indices, momentumTf]);

  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    const salutation =
      hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const cleanName = clientName && clientName !== 'Demo Trader' ? `, ${clientName.split(/\s+/)[0]}` : '';
    return `${salutation}${cleanName} · Welcome to your live market dashboard`;
  }, [clientName]);

  const homeWatchlistQuotes = useMemo(() => {
    const raw = Array.isArray(watchlistSymbols) && watchlistSymbols.length > 0
      ? watchlistSymbols
      : ['RELIANCE', 'TCS', 'HDFCBANK'];
    const items: StockQuote[] = [];
    for (const sym of raw) {
      const s = stockMap.get(sym);
      if (s) items.push(s);
      if (items.length >= 4) break;
    }
    return items;
  }, [watchlistSymbols, stockMap]);

  const portfolioSnapshot = useMemo(() => {
    let investedValue = 0;
    let totalPnl = 0;
    for (const h of Array.isArray(holdings) ? holdings : []) {
      const quote = stockMap.get(h.symbol);
      const ltp = quote ? quote.ltp : h.avgPrice;
      investedValue += h.quantity * h.avgPrice;
      totalPnl += (ltp - h.avgPrice) * h.quantity;
    }
    for (const p of Array.isArray(positions) ? positions : []) {
      const quote = stockMap.get(p.symbol);
      const ltp = quote ? quote.ltp : p.avgPrice;
      const sign = p.side === 'BUY' ? 1 : -1;
      totalPnl += (ltp - p.avgPrice) * p.quantity * sign + (p.realizedPnl || 0);
    }
    return {
      investedValue: roundTick(investedValue),
      totalPnl: roundTick(totalPnl),
      holdingsCount: Array.isArray(holdings) ? holdings.length : 0,
      positionsCount: Array.isArray(positions) ? positions.length : 0,
    };
  }, [holdings, positions, stockMap]);

  if (activeCategory === 'fno') {
    const fnoCommodityConfig: Array<{
      symbol: string;
      displayName: string;
      expiryLabel: string;
      iconBg: string;
    }> = [
      {
        symbol: 'CRUDEOIL',
        displayName: 'Crude Oil',
        expiryLabel: 'Options Expiry Wed',
        iconBg: 'bg-[#dce5ff] dark:bg-indigo-950/70 border-[#edf0f6] dark:border-slate-700',
      },
      {
        symbol: 'NATURALGAS',
        displayName: 'Natural Gas',
        expiryLabel: 'Options Expiry 23 Dec',
        iconBg: 'bg-[#ffc9ca] dark:bg-rose-950/70 border-[#edf0f6] dark:border-slate-700',
      },
      {
        symbol: 'GOLD',
        displayName: 'Gold',
        expiryLabel: 'Options Expiry 31 Dec',
        iconBg: 'bg-[#fff0bd] dark:bg-amber-950/70 border-[#edf0f6] dark:border-slate-700',
      },
      {
        symbol: 'SILVER',
        displayName: 'Silver',
        expiryLabel: 'Options Expiry 28 Dec',
        iconBg: 'bg-[#e9ebef] dark:bg-slate-800 border-[#edf0f6] dark:border-slate-700',
      },
    ];

    const renderCommodityIcon = (sym: string) => {
      if (sym === 'CRUDEOIL') {
        return (
          <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" stroke="#40506d" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="15" cy="7" rx="9" ry="4" />
            <path d="M6 7v17c0 2 4 4 9 4s9-2 9-4V7M6 13c0 2 4 4 9 4s9-2 9-4M6 20c0 2 4 4 9 4s9-2 9-4" />
            <path d="M18 14c-2 3-3 4-3 6a3 3 0 0 0 6 0c0-2-1-3-3-6Z" fill="#405be8" stroke="#405be8" />
          </svg>
        );
      }
      if (sym === 'NATURALGAS') {
        return (
          <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" stroke="#40506d" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 3c2 5-2 6-1 10 2-1 4-3 4-5 5 6 6 10 3 15a8 8 0 0 1-15-4c0-5 3-8 6-12 0 4 1 5 3 6 1-4 2-6 0-10Z" fill="#d94e52" stroke="#d94e52" />
            <path d="M7 27h18m-16-3 2 3 2-3 2 3 2-3 2 3 2-3" />
          </svg>
        );
      }
      if (sym === 'GOLD') {
        return (
          <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" stroke="#40506d" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 17h18l3 8H4l3-8Z" />
            <path d="M11 5h11l3 9H8l3-9Z" fill="#f5a13b" stroke="#f5a13b" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" stroke="#40506d" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="18" r="6" />
          <circle cx="22" cy="18" r="6" />
          <circle cx="16" cy="7" r="4" fill="#b9bec8" stroke="#b9bec8" />
          <path d="M15 5h2m-1-1v6m-2-3h4" stroke="white" />
        </svg>
      );
    };

    const tfButtons: Array<{ id: '5m' | '15m' | '30m' | '1h' | '1d'; label: string }> = [
      { id: '5m', label: '5 Min' },
      { id: '15m', label: '15 Min' },
      { id: '30m', label: '30 Min' },
      { id: '1h', label: '1 Hour' },
      { id: '1d', label: '1 Day' },
    ];

    return (
      <div className={mobileOnly ? 'space-y-6 pb-4' : 'space-y-6 pb-20 lg:pb-6'}>
        {/* Top Commodities 2x2 Grid matching 1212_7d91873c.html */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-[#202a39] dark:text-slate-100">
                Top Commodities
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e0f3ef] dark:bg-emerald-950/60 text-[11px] font-bold text-[#00977b] dark:text-emerald-400 tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00977b] animate-pulse" aria-hidden="true" />
                LIVE
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCategoryChange('commodity')}
              className="inline-flex items-center gap-0.5 text-sm font-semibold text-[#405be8] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className={`grid grid-cols-2 ${mobileOnly ? '' : 'lg:grid-cols-4'} gap-3`}>
            {fnoCommodityConfig.map((cfg) => {
              const live = commodities.find((c) => c.symbol === cfg.symbol);
              const price = live?.price ?? 0;
              const prev = live?.prevClose ?? price;
              const diff = price - prev;
              const pct = prev > 0 ? (diff / prev) * 100 : 0;
              const isUp = diff >= 0;

              return (
                <button
                  key={cfg.symbol}
                  type="button"
                  onClick={() => {
                    setSelectedMcxSymbol(cfg.symbol);
                    setMcxLeg('CE');
                    setMcxSide('BUY');
                    setMcxLots(1);
                  }}
                  className="bg-[#f5f6fa] dark:bg-slate-800/70 border border-[#e5eaf2] dark:border-slate-800 rounded-[13px] overflow-hidden text-left hover:border-[#405be8]/60 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5 flex-1">
                    <div
                      className={`w-12 h-12 rounded-full border-2 flex items-center justify-center ${cfg.iconBg}`}
                    >
                      {renderCommodityIcon(cfg.symbol)}
                    </div>

                    <div>
                      <div className="text-base sm:text-lg font-medium text-[#263344] dark:text-slate-100 truncate">
                        {cfg.displayName}
                      </div>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded-[5px] bg-[#f1f3f8] dark:bg-slate-800 text-[11px] font-medium text-[#627086] dark:text-slate-400">
                        MCX
                      </span>
                    </div>

                    <div className="font-mono tabular-nums pt-0.5">
                      <div
                        className={`text-base sm:text-lg font-semibold flex items-center gap-1 whitespace-nowrap ${
                          isUp
                            ? 'text-[#009b7c] dark:text-emerald-400'
                            : 'text-[#e24d50] dark:text-rose-400'
                        }`}
                      >
                        <span>{formatINR(price)}</span>
                        <span className="text-[11px]" aria-hidden="true">
                          {isUp ? '▲' : '▼'}
                        </span>
                      </div>
                      <div className="text-xs sm:text-[13px] text-[#59677c] dark:text-slate-400 mt-1 whitespace-nowrap">
                        {isUp ? '+' : '-'}₹{Math.abs(diff).toFixed(2)} ({isUp ? '+' : '-'}
                        {Math.abs(pct).toFixed(2)}%)
                      </div>
                    </div>
                  </div>

                  <div className="py-2.5 px-2 text-center text-[11px] font-semibold text-[#263344] dark:text-slate-300 truncate">
                    {cfg.expiryLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Options in Momentum separated by clean 8px band */}
        <section className="space-y-4 pt-5 border-t-8 border-[#f3f5f9] dark:border-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#202a39] dark:text-slate-100">
              Options in Momentum
            </h2>
            <button
              type="button"
              onClick={onOpenOptions}
              className="inline-flex items-center gap-0.5 text-sm font-semibold text-[#405be8] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {tfButtons.map((btn) => {
              const active = momentumTf === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setMomentumTf(btn.id)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#405be8] text-[#405be8] bg-white dark:bg-slate-900 ring-1 ring-inset ring-[#405be8] dark:border-sky-400 dark:text-sky-400 dark:ring-sky-400'
                      : 'border-[#e5eaf2] dark:border-slate-700 text-[#435064] dark:text-slate-300 bg-white dark:bg-slate-900 hover:border-slate-300'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-[#e5eaf2] dark:border-slate-800 rounded-2xl divide-y divide-[#e5eaf2] dark:divide-slate-800">
            {momentumContracts.map((c) => {
              const diff = c.ltp - c.prevClose;
              const pct = c.prevClose > 0 ? (diff / c.prevClose) * 100 : 0;
              const isUp = diff >= 0;

              return (
                <button
                  key={`${c.indexKey}-${c.strike}-${c.optionType}`}
                  type="button"
                  onClick={() => {
                    if (onOpenOptionsContract) {
                      onOpenOptionsContract(c.indexKey, c.strike, c.optionType);
                    } else {
                      onOpenOptions();
                    }
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full border border-[#e5eaf2] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#373c8b] dark:text-sky-300 flex items-center justify-center shrink-0 font-display font-extrabold text-sm">
                      {c.mark}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-semibold text-[#263344] dark:text-slate-100">
                        {c.indexKey}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#627086] dark:text-slate-400 truncate mt-0.5">
                        {c.expiryText.replace(' 2026', '')} · {c.strike} {c.optionType}
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div
                      className={`text-sm sm:text-base font-semibold flex items-center justify-end gap-1 ${
                        isUp
                          ? 'text-[#009b7c] dark:text-emerald-400'
                          : 'text-[#e24d50] dark:text-rose-400'
                      }`}
                    >
                      <span>{formatINR(c.ltp)}</span>
                      <span className="text-[10px]" aria-hidden="true">
                        {isUp ? '▲' : '▼'}
                      </span>
                    </div>
                    <div className="text-xs text-[#627086] dark:text-slate-400 mt-0.5">
                      {isUp ? '+' : '-'}₹{Math.abs(diff).toFixed(2)} ({isUp ? '+' : '-'}
                      {Math.abs(pct).toFixed(2)}%)
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* F&O Tools & Quick Navigation (Angel One style) */}
        <section className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            F&O Tools
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: 'NIFTY Option Chain',
                sub: 'Live OI & Greeks',
                onClick: () =>
                  onOpenOptionsContract
                    ? onOpenOptionsContract('NIFTY', Math.round((indices[0]?.value ?? 25900) / 50) * 50, 'CE')
                    : onOpenOptions(),
              },
              {
                label: 'BANKNIFTY Chain',
                sub: 'Bank Index F&O',
                onClick: () =>
                  onOpenOptionsContract
                    ? onOpenOptionsContract(
                        'BANKNIFTY',
                        Math.round((indices[2]?.value ?? 64300) / 100) * 100,
                        'CE'
                      )
                    : onOpenOptions(),
              },
              {
                label: 'SENSEX Option Chain',
                sub: 'BFO Weekly Expiry',
                onClick: () =>
                  onOpenOptionsContract
                    ? onOpenOptionsContract(
                        'SENSEX',
                        Math.round((indices[1]?.value ?? 84300) / 100) * 100,
                        'CE'
                      )
                    : onOpenOptions(),
              },
              {
                label: 'All Commodities',
                sub: 'Gold · Silver · Crude',
                onClick: () => onCategoryChange('commodity'),
              },
            ].map((tool) => (
              <button
                key={tool.label}
                type="button"
                onClick={tool.onClick}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 text-left hover:border-blue-500/50 transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {tool.label}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {tool.sub}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Active Index & Stock Futures */}
        <section className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Active Futures
            </h2>
            <button
              type="button"
              onClick={onOpenOptions}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Option Chain</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                title: 'NIFTY DEC FUT',
                lot: 'Lot 75',
                spot: indices.find((i) => i.id === 'NIFTY50')?.value ?? 25930,
                prev: indices.find((i) => i.id === 'NIFTY50')?.prevClose ?? 25880,
                onTap: () => onOpenOptions(),
              },
              {
                title: 'BANKNIFTY DEC FUT',
                lot: 'Lot 30',
                spot: indices.find((i) => i.id === 'BANKNIFTY')?.value ?? 64380,
                prev: indices.find((i) => i.id === 'BANKNIFTY')?.prevClose ?? 64250,
                onTap: () =>
                  onOpenOptionsContract
                    ? onOpenOptionsContract(
                        'BANKNIFTY',
                        Math.round((indices.find((i) => i.id === 'BANKNIFTY')?.value ?? 64380) / 100) * 100,
                        'CE'
                      )
                    : onOpenOptions(),
              },
              {
                title: 'SENSEX DEC FUT',
                lot: 'Lot 20',
                spot: indices.find((i) => i.id === 'SENSEX')?.value ?? 84390,
                prev: indices.find((i) => i.id === 'SENSEX')?.prevClose ?? 84200,
                onTap: () =>
                  onOpenOptionsContract
                    ? onOpenOptionsContract(
                        'SENSEX',
                        Math.round((indices.find((i) => i.id === 'SENSEX')?.value ?? 84390) / 100) * 100,
                        'CE'
                      )
                    : onOpenOptions(),
              },
            ].map((fut) => {
              const futPrice = roundTick(fut.spot * 1.0038);
              const futPrev = roundTick(fut.prev * 1.0038);
              const diff = futPrice - futPrev;
              const pct = futPrev > 0 ? (diff / futPrev) * 100 : 0;
              const isUp = diff >= 0;
              return (
                <button
                  key={fut.title}
                  type="button"
                  onClick={fut.onTap}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left hover:border-blue-500/50 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {fut.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {fut.lot} · NFO/BFO
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div
                      className={`text-sm font-bold ${
                        isUp
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatNumberIN(futPrice)} {isUp ? '▲' : '▼'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isUp ? '+' : ''}
                      {pct.toFixed(2)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* MCX Commodity Options & Futures Quick Trade Sheet */}
        {selectedMcxSymbol &&
          (() => {
            const metaMap: Record<
              string,
              { name: string; expiry: string; lotSize: number; step: number; optBasePct: number }
            > = {
              CRUDEOIL: { name: 'Crude Oil', expiry: 'Options Expiry Wed', lotSize: 100, step: 100, optBasePct: 0.022 },
              NATURALGAS: { name: 'Natural Gas', expiry: 'Options Expiry 23 Dec', lotSize: 1250, step: 10, optBasePct: 0.032 },
              GOLD: { name: 'Gold', expiry: 'Options Expiry 31 Dec', lotSize: 10, step: 500, optBasePct: 0.015 },
              SILVER: { name: 'Silver', expiry: 'Options Expiry 28 Dec', lotSize: 5, step: 1000, optBasePct: 0.018 },
            };
            const live = commodities.find((c) => c.symbol === selectedMcxSymbol);
            const info = metaMap[selectedMcxSymbol] ?? metaMap.CRUDEOIL;
            const spot = live?.price ?? 7150;
            const atmStrike = Math.round(spot / info.step) * info.step;
            const ceLtp = roundTick(Math.max(2.5, spot * info.optBasePct));
            const peLtp = roundTick(Math.max(2.5, spot * (info.optBasePct * 0.94)));
            const activeLtp = mcxLeg === 'CE' ? ceLtp : mcxLeg === 'PE' ? peLtp : spot;
            const totalQty = Math.max(1, mcxLots) * info.lotSize;
            const estMargin =
              mcxLeg === 'FUT' || mcxSide === 'SELL'
                ? roundTick(totalQty * activeLtp * 0.12)
                : roundTick(totalQty * activeLtp);
            const contractSymbol =
              mcxLeg === 'FUT'
                ? `${selectedMcxSymbol}DECFUT`
                : `${selectedMcxSymbol}DEC${atmStrike}${mcxLeg}`;

            return (
              <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {info.name} MCX F&O
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Spot {formatINR(spot)} · {info.expiry} · Lot {info.lotSize}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedMcxSymbol(null)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 px-2 py-1 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                      {(['CE', 'PE', 'FUT'] as const).map((leg) => (
                        <button
                          key={leg}
                          type="button"
                          onClick={() => setMcxLeg(leg)}
                          className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            mcxLeg === leg
                              ? 'bg-white dark:bg-slate-900 text-[#194BFF] dark:text-sky-400 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {leg === 'FUT' ? 'Futures' : `${atmStrike} ${leg}`}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setMcxSide('BUY')}
                        className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                          mcxSide === 'BUY'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        BUY
                      </button>
                      <button
                        type="button"
                        onClick={() => setMcxSide('SELL')}
                        className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                          mcxSide === 'SELL'
                            ? 'bg-rose-600 text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        SELL
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="text-xs">
                        <span className="text-slate-500 dark:text-slate-400 block">
                          Lots ({totalQty} Qty)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={mcxLots}
                          onChange={(e) => setMcxLots(Math.max(1, Number(e.target.value) || 1))}
                          className="mt-1 w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-semibold"
                        />
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                          {contractSymbol}
                        </div>
                        <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                          {formatINR(activeLtp)}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-500 dark:text-slate-400">Est. Margin</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(estMargin)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-500 dark:text-slate-400">Available Margin</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {formatINR(availableMargin)}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={mcxSubmitting}
                        onClick={async () => {
                          if (!onSubmitOrder) {
                            onTradeStock(live?.tradeProxySymbol ?? 'TATAGOLD', 'NSE');
                            setSelectedMcxSymbol(null);
                            return;
                          }
                          setMcxSubmitting(true);
                          try {
                            await onSubmitOrder({
                              symbol: contractSymbol,
                              exchange: 'MCX',
                              side: mcxSide,
                              orderType: 'MARKET',
                              product: 'NRML',
                              quantity: totalQty,
                              limitPrice: activeLtp,
                              triggerPrice: 0,
                              marketLtp: activeLtp,
                            });
                            setSelectedMcxSymbol(null);
                          } finally {
                            setMcxSubmitting(false);
                          }
                        }}
                        className={`flex-1 py-2.5 px-4 text-xs font-bold text-white rounded-xl transition-colors disabled:opacity-50 cursor-pointer ${
                          mcxSide === 'BUY'
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-rose-600 hover:bg-rose-700'
                        }`}
                      >
                        {mcxSubmitting
                          ? 'Placing MCX Order...'
                          : `${mcxSide} ${mcxLots} Lot ${contractSymbol}`}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMcxSymbol(null);
                          onTradeStock(live?.tradeProxySymbol ?? 'TATAGOLD', 'NSE');
                        }}
                        className="px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        ETF
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
    );
  }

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

  // Default: 'stocks' Home Screen combining Angel One & TradePro mobile dashboard layout cleanly
  return (
    <div className={mobileOnly ? 'space-y-6 pb-4' : 'space-y-6 pb-20 lg:pb-6'}>
      {/* Greeting + 2x2 Market Indices Grid + Markets at a Glance Banner */}
      <section className="space-y-3.5">
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
          {greetingText}
        </p>

        <div className={`grid grid-cols-2 ${mobileOnly ? '' : 'lg:grid-cols-4'} gap-3`}>
          {indices.map((idx) => {
            const diff = idx.value - idx.prevClose;
            const pct = idx.prevClose > 0 ? (diff / idx.prevClose) * 100 : 0;
            const isUp = diff >= 0;
            const targetOptionKey: IndexOptionKey =
              idx.id === 'SENSEX'
                ? 'SENSEX'
                : idx.id === 'BANKNIFTY'
                ? 'BANKNIFTY'
                : 'NIFTY';
            return (
              <button
                key={idx.id}
                type="button"
                onClick={() =>
                  onOpenOptionsContract
                    ? onOpenOptionsContract(
                        targetOptionKey,
                        Math.round(idx.value / (idx.id === 'NIFTY50' ? 50 : 100)) *
                          (idx.id === 'NIFTY50' ? 50 : 100),
                        'CE'
                      )
                    : onOpenOptions()
                }
                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 text-left hover:border-blue-500/50 hover:shadow-xs transition-all cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  {idx.name}
                </div>
                <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
                  {formatNumberIN(idx.value)}
                </div>
                <div
                  className={`text-xs font-bold font-mono tabular-nums mt-1 flex items-center gap-1 ${
                    isUp
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <span>
                    {isUp ? '▲' : '▼'} {Math.abs(pct).toFixed(2)}%
                  </span>
                  <span className="font-sans font-normal text-slate-400">today</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Navy Gradient Markets Banner */}
        <button
          type="button"
          onClick={() => onViewAllMarkets()}
          className="w-full rounded-2xl bg-gradient-to-r from-[#111c35] to-[#203c75] text-white p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:opacity-95 transition-opacity cursor-pointer shadow-xs"
        >
          <div>
            <div className="text-sm sm:text-base font-bold">Markets at a glance</div>
            <p className="text-xs text-blue-100/80 mt-0.5">
              Track live NSE, BSE equities &amp; option chains in real time
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-[11px] font-bold tracking-wide whitespace-nowrap shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            LIVE FEED
          </span>
        </button>
      </section>

      {/* Quick Access 4-Column Shortcut Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Quick access
          </h2>
          <button
            type="button"
            onClick={() => onViewAllMarkets()}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer"
          >
            <span>See all</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
          {[
            {
              label: 'Buy / Sell',
              icon: (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M7 17V7m0 0-3 3m3-3 3 3M17 7v10m0 0-3-3m3 3 3-3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ),
              onClick: () => onTradeStock(stocks[0]?.symbol || 'RELIANCE', 'NSE'),
            },
            {
              label: 'IPO',
              icon: (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="4" y="4" width="16" height="16" rx="3" />
                  <path d="M8 9h8M8 13h8M8 17h5" strokeLinecap="round" />
                </svg>
              ),
              onClick: () => setActiveProductModal((prev) => (prev === 'ipo' ? null : 'ipo')),
            },
            {
              label: 'Mutual Funds',
              icon: (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8" />
                  <circle cx="12" cy="12" r="3" fill="currentColor" />
                </svg>
              ),
              onClick: () => onCategoryChange('mutual_funds'),
            },
            {
              label: 'F&O',
              icon: (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 16l5-5 4 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M16 7h4v4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ),
              onClick: () => onCategoryChange('fno'),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl py-3 px-1.5 flex flex-col items-center gap-2 hover:border-blue-500/50 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[#edf2ff] dark:bg-sky-950/60 text-[#194BFF] dark:text-sky-400 flex items-center justify-center">
                {item.icon}
              </div>
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 text-center leading-tight">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>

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

        <div className={mobileOnly ? 'flex gap-3.5 overflow-x-auto pb-1 no-scrollbar snap-x' : 'flex lg:grid lg:grid-cols-4 xl:grid-cols-6 gap-3.5 overflow-x-auto pb-1 no-scrollbar snap-x'}>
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
                className={`min-w-[148px] ${mobileOnly ? '' : 'sm:min-w-[162px] lg:min-w-0'} snap-start bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/50 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3`}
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
          {/* IPO - Megaphone with red/coral cone */}
          <button
            type="button"
            onClick={() => setActiveProductModal((prev) => (prev === 'ipo' ? null : 'ipo'))}
            className="flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-9 h-9 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
                <path
                  d="M7 14.5v4a2 2 0 0 0 2 2h2.2l1.8 4.8h2.5l-1.6-4.8h.6l9.5 3.8V8.2L14.5 12H9a2 2 0 0 0-2 2.5z"
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-700 dark:text-slate-200"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M15 12.2l8.5-3.4v14.8L15 20.1v-7.9z" fill="#EF4444" opacity="0.88" />
                <path d="M11 12v8.2" stroke="currentColor" className="text-slate-800 dark:text-slate-100" strokeWidth="1.8" />
              </svg>
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              IPO
            </span>
          </button>

          {/* Commodity - Dark barrel + gold ingot */}
          <button
            type="button"
            onClick={() => onCategoryChange('commodity')}
            className="flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-9 h-9 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
                <ellipse cx="13" cy="8.5" rx="6" ry="2.4" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.7" />
                <path d="M7 8.5v13.5c0 1.3 2.7 2.4 6 2.4" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.7" strokeLinecap="round" />
                <path d="M19 8.5v8.5" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.7" />
                <path d="M7 13.5c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.5" />
                <path d="M13 18.2c0-.9.8-1.5.8-1.5s.8.6.8 1.5a.8.8 0 0 1-1.6 0z" fill="#194BFF" />
                <polygon points="14,25 16.5,19.5 25,19.5 27.5,25" fill="#F59E0B" />
              </svg>
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Commodity
            </span>
          </button>

          {/* ETF - Grey outline left arrow + solid cyan right arrow */}
          <button
            type="button"
            onClick={() => onViewAllMarkets('ETF')}
            className="flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-9 h-9 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
                <path
                  d="M21 11.5H12.5V8.5L6.5 13.5l6 5v-3H21v-4z"
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-600 dark:text-slate-300"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M11 17.5h8.5v-3l6 5-6 5v-3H11v-4z"
                  fill="#06B6D4"
                />
              </svg>
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              ETF
            </span>
          </button>

          {/* Pay Later - Purple wedge circle with % */}
          <button
            type="button"
            onClick={() =>
              setActiveProductModal((prev) => (prev === 'pay_later' ? null : 'pay_later'))
            }
            className="flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-9 h-9 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
                <circle cx="16" cy="16" r="10.5" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.6" />
                <path d="M16 5.5A10.5 10.5 0 0 1 26.5 16H16V5.5z" fill="#7C3AED" opacity="0.88" />
                <circle cx="16" cy="16" r="7" className="fill-slate-50 dark:fill-slate-950" />
                <circle cx="13.8" cy="13.8" r="1.3" fill="none" stroke="currentColor" className="text-slate-800 dark:text-slate-100" strokeWidth="1.4" />
                <circle cx="18.2" cy="18.2" r="1.3" fill="none" stroke="currentColor" className="text-slate-800 dark:text-slate-100" strokeWidth="1.4" />
                <path d="M18.8 13.2l-5.6 5.6" stroke="currentColor" className="text-slate-800 dark:text-slate-100" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Pay Later
            </span>
          </button>

          {/* Stock SIP - Green leaves sprout */}
          <button
            type="button"
            onClick={() =>
              setActiveProductModal((prev) => (prev === 'stock_sip' ? null : 'stock_sip'))
            }
            className="flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer min-h-[72px]"
          >
            <div className="w-9 h-9 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
                <path d="M16 26V10" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M16 14c-4.5-.5-7.5-3.2-7.5-7 3.8 0 6.8 2.4 7.5 7z" fill="#10B981" />
                <path d="M16 17.5c4.5-.5 7.5-3.2 7.5-7-3.8 0-6.8 2.4-7.5 7z" fill="#059669" />
                <path d="M11 23c1.6-2 3.2-3 5-3s3.4 1 5 3" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-200" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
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

        <div className={mobileOnly ? 'flex gap-3.5 overflow-x-auto pb-1 no-scrollbar snap-x' : 'flex lg:grid lg:grid-cols-5 gap-3.5 overflow-x-auto pb-1 no-scrollbar snap-x'}>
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
                className={`min-w-[148px] ${mobileOnly ? '' : 'sm:min-w-[162px] lg:min-w-0'} snap-start bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/50 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3`}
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

      {/* Section 4: Live Market Movers (Gainers / Losers / Most Active) */}
      <section className="space-y-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Market Movers
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              LIVE
            </span>
          </div>
          <button
            type="button"
            onClick={() => onViewAllMarkets()}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'gainers', label: 'Gainers' },
              { id: 'losers', label: 'Losers' },
              { id: 'active', label: 'Most Active' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMoverTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                moverTab === tab.id
                  ? 'border-[#194BFF] text-[#194BFF] bg-[#eaf0ff] dark:border-sky-400 dark:text-sky-400 dark:bg-sky-950/30'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {[...stocks]
            .filter((s) => s.prevClose > 0 && s.sector !== 'ETF')
            .sort((a, b) => {
              if (moverTab === 'active') {
                return (b.volume || 0) - (a.volume || 0);
              }
              const pa = (a.ltp - a.prevClose) / a.prevClose;
              const pb = (b.ltp - b.prevClose) / b.prevClose;
              return moverTab === 'gainers' ? pb - pa : pa - pb;
            })
            .slice(0, 5)
            .map((stock) => {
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
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {renderInstrumentMark(stock.symbol)}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {stock.symbol}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {stock.name} · NSE
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div
                      className={`text-sm font-bold ${
                        isUp
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatINR(ltp)} {isUp ? '▲' : '▼'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {isUp ? '+' : '-'}₹{Math.abs(diff).toFixed(2)} ({isUp ? '+' : '-'}
                      {Math.abs(pct).toFixed(2)}%)
                    </div>
                  </div>
                </button>
              );
            })}
        </div>
      </section>

      {/* Section 5: My Watchlist (Live pinned symbols) */}
      <section className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            My Watchlist
          </h2>
          <button
            type="button"
            onClick={() => (onOpenWatchlist ? onOpenWatchlist() : onViewAllMarkets())}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer"
          >
            <span>Edit</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {homeWatchlistQuotes.map((stock) => {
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
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {stock.symbol}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {stock.name} · NSE
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatINR(ltp)}
                  </div>
                  <div
                    className={`text-xs font-semibold ${
                      isUp
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isUp ? '+' : '-'}
                    {Math.abs(pct).toFixed(2)}%
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 6: Portfolio Snapshot */}
      <section className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Portfolio Snapshot
          </h2>
          <button
            type="button"
            onClick={() => (onOpenPortfolio ? onOpenPortfolio() : onViewAllMarkets())}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#194BFF] dark:text-sky-400 hover:underline cursor-pointer"
          >
            <span>Details</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => (onOpenPortfolio ? onOpenPortfolio() : onViewAllMarkets())}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/40 transition-colors cursor-pointer"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">Invested value</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
              {formatINR(portfolioSnapshot.investedValue)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {portfolioSnapshot.holdingsCount} Holding(s) · Margin {formatINR(availableMargin, false)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => (onOpenPortfolio ? onOpenPortfolio() : onViewAllMarkets())}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-blue-500/40 transition-colors cursor-pointer"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">Live P&amp;L</div>
            <div
              className={`text-lg font-extrabold font-mono tabular-nums mt-1.5 ${
                portfolioSnapshot.totalPnl >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {portfolioSnapshot.totalPnl >= 0 ? '+' : ''}
              {formatINR(portfolioSnapshot.totalPnl)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {portfolioSnapshot.positionsCount} Active F&amp;O / Intraday Position(s)
            </p>
          </button>
        </div>
      </section>

      {/* Live Quick Snapshot Row for Desktop Balance */}
      <section className={`grid grid-cols-1 ${mobileOnly ? '' : 'md:grid-cols-3'} gap-4 pt-2 border-t border-slate-200/70 dark:border-slate-800/80`}>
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
