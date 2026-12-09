import type { CandlePoint, DepthLevel, MarketIndex, StockQuote, Timeframe } from '../types/trading.ts';
import { roundTick } from '../utils/formatters.ts';

interface SeedStock {
  symbol: string;
  name: string;
  sector: string;
  isin: string;
  ltp: number;
  prevClose: number;
  volume: number;
  marketCapCr: number;
  peRatio: number;
  week52High: number;
  week52Low: number;
}

const SEED_STOCKS: SeedStock[] = [
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd',
    sector: 'Oil, Gas & Telecom',
    isin: 'INE002A01018',
    ltp: 1324.80,
    prevClose: 1308.45,
    volume: 8421500,
    marketCapCr: 1792400,
    peRatio: 26.4,
    week52High: 1608.80,
    week52Low: 1185.25,
  },
  {
    symbol: 'TCS',
    name: 'Tata Consultancy Services Ltd',
    sector: 'IT Services',
    isin: 'INE467B01029',
    ltp: 4168.50,
    prevClose: 4132.10,
    volume: 2145300,
    marketCapCr: 1508200,
    peRatio: 30.8,
    week52High: 4592.25,
    week52Low: 3591.50,
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd',
    sector: 'Private Banking',
    isin: 'INE040A01034',
    ltp: 1784.25,
    prevClose: 1766.90,
    volume: 14250800,
    marketCapCr: 1358900,
    peRatio: 19.6,
    week52High: 1880.00,
    week52Low: 1426.80,
  },
  {
    symbol: 'INFY',
    name: 'Infosys Ltd',
    sector: 'IT Services',
    isin: 'INE009A01021',
    ltp: 1912.60,
    prevClose: 1928.40,
    volume: 6320100,
    marketCapCr: 794100,
    peRatio: 28.2,
    week52High: 2006.45,
    week52Low: 1358.35,
  },
  {
    symbol: 'ICICIBANK',
    name: 'ICICI Bank Ltd',
    sector: 'Private Banking',
    isin: 'INE090A01021',
    ltp: 1318.90,
    prevClose: 1299.50,
    volume: 11840200,
    marketCapCr: 928400,
    peRatio: 18.9,
    week52High: 1362.35,
    week52Low: 985.50,
  },
  {
    symbol: 'SBIN',
    name: 'State Bank of India',
    sector: 'Public Banking',
    isin: 'INE062A01020',
    ltp: 842.35,
    prevClose: 831.20,
    volume: 19450600,
    marketCapCr: 751800,
    peRatio: 10.8,
    week52High: 912.00,
    week52Low: 600.65,
  },
  {
    symbol: 'BHARTIARTL',
    name: 'Bharti Airtel Ltd',
    sector: 'Telecommunications',
    isin: 'INE397D01024',
    ltp: 1648.75,
    prevClose: 1621.30,
    volume: 5180900,
    marketCapCr: 940200,
    peRatio: 54.2,
    week52High: 1779.00,
    week52Low: 1020.40,
  },
  {
    symbol: 'TATAMOTORS',
    name: 'Tata Motors Ltd',
    sector: 'Automobiles',
    isin: 'INE155A01022',
    ltp: 814.60,
    prevClose: 829.85,
    volume: 15920400,
    marketCapCr: 299800,
    peRatio: 9.4,
    week52High: 1179.00,
    week52Low: 717.70,
  },
  {
    symbol: 'ITC',
    name: 'ITC Ltd',
    sector: 'FMCG & Consumer',
    isin: 'INE154A01025',
    ltp: 478.90,
    prevClose: 474.15,
    volume: 16210300,
    marketCapCr: 598900,
    peRatio: 28.5,
    week52High: 528.50,
    week52Low: 399.35,
  },
  {
    symbol: 'LT',
    name: 'Larsen & Toubro Ltd',
    sector: 'Engineering & Infra',
    isin: 'INE018A01030',
    ltp: 3685.40,
    prevClose: 3642.10,
    volume: 2390400,
    marketCapCr: 506800,
    peRatio: 36.1,
    week52High: 3963.50,
    week52Low: 3175.00,
  },
  {
    symbol: 'BAJFINANCE',
    name: 'Bajaj Finance Ltd',
    sector: 'Financial Services',
    isin: 'INE296A01024',
    ltp: 7142.00,
    prevClose: 7065.50,
    volume: 1185200,
    marketCapCr: 442100,
    peRatio: 29.3,
    week52High: 7829.00,
    week52Low: 6187.80,
  },
  {
    symbol: 'ADANIENT',
    name: 'Adani Enterprises Ltd',
    sector: 'Diversified Metals & Infra',
    isin: 'INE423A01024',
    ltp: 2518.30,
    prevClose: 2554.75,
    volume: 4820100,
    marketCapCr: 290600,
    peRatio: 58.7,
    week52High: 3743.90,
    week52Low: 2142.00,
  },
  {
    symbol: 'MARUTI',
    name: 'Maruti Suzuki India Ltd',
    sector: 'Automobiles',
    isin: 'INE585B01010',
    ltp: 11890.50,
    prevClose: 11795.00,
    volume: 492100,
    marketCapCr: 373800,
    peRatio: 25.8,
    week52High: 13680.00,
    week52Low: 10025.00,
  },
  {
    symbol: 'SUNPHARMA',
    name: 'Sun Pharmaceutical Inds Ltd',
    sector: 'Healthcare & Pharma',
    isin: 'INE044A01036',
    ltp: 1842.15,
    prevClose: 1824.80,
    volume: 2980400,
    marketCapCr: 441900,
    peRatio: 39.4,
    week52High: 1960.35,
    week52Low: 1258.50,
  },
  {
    symbol: 'AXISBANK',
    name: 'Axis Bank Ltd',
    sector: 'Private Banking',
    isin: 'INE238A01034',
    ltp: 1168.40,
    prevClose: 1178.90,
    volume: 8910500,
    marketCapCr: 361500,
    peRatio: 13.7,
    week52High: 1339.65,
    week52Low: 995.70,
  },
  {
    symbol: 'ZOMATO',
    name: 'Eternal Ltd (Zomato)',
    sector: 'Consumer Tech',
    isin: 'INE758T01015',
    ltp: 274.85,
    prevClose: 266.40,
    volume: 42150900,
    marketCapCr: 265100,
    peRatio: 214.0,
    week52High: 304.70,
    week52Low: 121.45,
  },
  {
    symbol: 'TATASTEEL',
    name: 'Tata Steel Ltd',
    sector: 'Metals & Mining',
    isin: 'INE081A01020',
    ltp: 148.65,
    prevClose: 151.10,
    volume: 38410200,
    marketCapCr: 185400,
    peRatio: 44.2,
    week52High: 184.60,
    week52Low: 128.20,
  },
  {
    symbol: 'WIPRO',
    name: 'Wipro Ltd',
    sector: 'IT Services',
    isin: 'INE075A01022',
    ltp: 302.40,
    prevClose: 298.85,
    volume: 9840100,
    marketCapCr: 316200,
    peRatio: 25.1,
    week52High: 324.60,
    week52Low: 208.50,
  },
];

function seededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function hashSymbol(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildOrderBook(ltp: number, seedVal: number): { bids: DepthLevel[]; asks: DepthLevel[] } {
  const rand = seededRandom(Math.round(ltp * 20) + seedVal);
  const step = ltp > 5000 ? 1.0 : ltp > 1000 ? 0.25 : 0.05;
  const bids: DepthLevel[] = [];
  const asks: DepthLevel[] = [];

  for (let i = 0; i < 5; i++) {
    const bidPrice = roundTick(ltp - step * (i + 1));
    const askPrice = roundTick(ltp + step * (i + 1));
    bids.push({
      price: bidPrice,
      qty: Math.floor(120 + rand() * 3400),
      orders: Math.floor(3 + rand() * 48),
    });
    asks.push({
      price: askPrice,
      qty: Math.floor(110 + rand() * 3200),
      orders: Math.floor(3 + rand() * 45),
    });
  }
  return { bids, asks };
}

function buildIntradayCandles(symbol: string, prevClose: number, currentLtp: number): CandlePoint[] {
  const rand = seededRandom(hashSymbol(symbol) + 101);
  const points = 46; // 09:15 to 15:30 intervals
  const candles: CandlePoint[] = [];
  let cursor = prevClose * (0.996 + rand() * 0.008);

  const startMinutes = 9 * 60 + 15;
  for (let i = 0; i < points; i++) {
    const totalMin = startMinutes + i * 8;
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    const drift = (currentLtp - cursor) / (points - i);
    const volatility = prevClose * 0.0028;
    const open = roundTick(cursor);
    const move = drift + (rand() - 0.5) * volatility;
    const close = i === points - 1 ? roundTick(currentLtp) : roundTick(Math.max(1, open + move));
    const high = roundTick(Math.max(open, close) + rand() * volatility * 0.65);
    const low = roundTick(Math.max(1, Math.min(open, close) - rand() * volatility * 0.65));
    const volume = Math.floor(25000 + rand() * 190000);
    candles.push({
      time: `${hh}:${mm}`,
      open,
      high,
      low,
      close,
      volume,
    });
    cursor = close;
  }
  return candles;
}

export function getHistoricalCandles(stock: StockQuote, timeframe: Timeframe): CandlePoint[] {
  if (timeframe === '1D') {
    return stock.intradayCandles;
  }

  const config: Record<Exclude<Timeframe, '1D'>, { count: number; volPct: number; labelPrefix: string }> = {
    '1W': { count: 35, volPct: 0.007, labelPrefix: 'D' },
    '1M': { count: 30, volPct: 0.015, labelPrefix: 'Day' },
    '3M': { count: 48, volPct: 0.022, labelPrefix: 'S' },
    '1Y': { count: 52, volPct: 0.035, labelPrefix: 'W' },
  };

  const { count, volPct } = config[timeframe];
  const rand = seededRandom(hashSymbol(stock.symbol) + timeframe.charCodeAt(0) * 17);
  const targetEnd = stock.ltp;
  let startPrice =
    timeframe === '1Y'
      ? stock.week52Low + (stock.week52High - stock.week52Low) * (0.2 + rand() * 0.35)
      : targetEnd * (0.91 + rand() * 0.12);

  const candles: CandlePoint[] = [];
  const now = new Date();
  const stepDays = timeframe === '1W' ? 0.2 : timeframe === '1M' ? 1 : timeframe === '3M' ? 2 : 7;

  for (let i = 0; i < count; i++) {
    const dt = new Date(now.getTime() - (count - 1 - i) * stepDays * 86400 * 1000);
    const label = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const drift = (targetEnd - startPrice) / (count - i);
    const swing = startPrice * volPct;
    const open = roundTick(startPrice);
    const close = i === count - 1 ? roundTick(targetEnd) : roundTick(Math.max(1, open + drift + (rand() - 0.48) * swing));
    const high = roundTick(Math.max(open, close) + rand() * swing * 0.55);
    const low = roundTick(Math.max(1, Math.min(open, close) - rand() * swing * 0.55));
    const volume = Math.floor(stock.volume * (0.55 + rand() * 0.85));
    candles.push({
      time: label,
      open,
      high,
      low,
      close,
      volume,
    });
    startPrice = close;
  }

  return candles;
}

export function createInitialStocks(): StockQuote[] {
  return SEED_STOCKS.map((s) => {
    const candles = buildIntradayCandles(s.symbol, s.prevClose, s.ltp);
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const { bids, asks } = buildOrderBook(s.ltp, hashSymbol(s.symbol));

    return {
      symbol: s.symbol,
      name: s.name,
      sector: s.sector,
      isin: s.isin,
      exchange: 'NSE',
      ltp: s.ltp,
      prevClose: s.prevClose,
      open: candles[0].open,
      high: Math.max(...highs, s.ltp),
      low: Math.min(...lows, s.ltp),
      volume: s.volume,
      marketCapCr: s.marketCapCr,
      peRatio: s.peRatio,
      week52High: s.week52High,
      week52Low: s.week52Low,
      bseOffset: roundTick((hashSymbol(s.symbol) % 7 - 3) * 0.15),
      bids,
      asks,
      intradayCandles: candles,
    };
  });
}

export function createInitialIndices(): MarketIndex[] {
  return [
    { id: 'NIFTY50', name: 'NIFTY 50', exchange: 'NSE', value: 24618.45, prevClose: 24482.10, high: 24654.80, low: 24451.20 },
    { id: 'SENSEX', name: 'BSE SENSEX', exchange: 'BSE', value: 81492.75, prevClose: 81048.30, high: 81612.40, low: 80960.15 },
    { id: 'BANKNIFTY', name: 'NIFTY BANK', exchange: 'NSE', value: 52840.20, prevClose: 52510.65, high: 52975.00, low: 52430.50 },
    { id: 'INDIAVIX', name: 'INDIA VIX', exchange: 'NSE', value: 13.84, prevClose: 14.22, high: 14.48, low: 13.62 },
  ];
}

export function tickStocks(stocks: StockQuote[], tickCount: number): StockQuote[] {
  return stocks.map((stock, idx) => {
    // Update ~65% of stocks per tick for natural staggered tape feel
    const shouldMove = (tickCount + idx) % 3 !== 0;
    if (!shouldMove) return stock;

    const noise = (Math.random() - 0.492) * 0.0022; // slight upward/mean-reverting micro movement
    const nextLtp = roundTick(Math.max(1, stock.ltp * (1 + noise)));
    const nextHigh = Math.max(stock.high, nextLtp);
    const nextLow = Math.min(stock.low, nextLtp);
    const addedVol = Math.floor(800 + Math.random() * 14000);
    const { bids, asks } = buildOrderBook(nextLtp, tickCount + idx * 13);

    const lastCandle = stock.intradayCandles[stock.intradayCandles.length - 1];
    const updatedCandles = [...stock.intradayCandles];
    if (lastCandle) {
      updatedCandles[updatedCandles.length - 1] = {
        ...lastCandle,
        close: nextLtp,
        high: Math.max(lastCandle.high, nextLtp),
        low: Math.min(lastCandle.low, nextLtp),
        volume: lastCandle.volume + addedVol,
      };
    }

    return {
      ...stock,
      ltp: nextLtp,
      high: nextHigh,
      low: nextLow,
      volume: stock.volume + addedVol,
      bids,
      asks,
      intradayCandles: updatedCandles,
    };
  });
}

export function tickIndices(indices: MarketIndex[]): MarketIndex[] {
  return indices.map((idx) => {
    const pct = idx.id === 'INDIAVIX' ? (Math.random() - 0.5) * 0.003 : (Math.random() - 0.493) * 0.0008;
    const nextVal = Number((idx.value * (1 + pct)).toFixed(2));
    return {
      ...idx,
      value: nextVal,
      high: Math.max(idx.high, nextVal),
      low: Math.min(idx.low, nextVal),
    };
  });
}

export const DEFAULT_WATCHLIST = [
  'RELIANCE',
  'TCS',
  'HDFCBANK',
  'INFY',
  'ICICIBANK',
  'SBIN',
  'BHARTIARTL',
  'TATAMOTORS',
  'ZOMATO',
  'ITC',
];
