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
    ltp: 867.65,
    prevClose: 854.00,
    volume: 14250800,
    marketCapCr: 1358900,
    peRatio: 19.6,
    week52High: 1020.00,
    week52Low: 713.40,
  },
  {
    symbol: 'YESBANK',
    name: 'Yes Bank Ltd',
    sector: 'Private Banking',
    isin: 'INE528G01035',
    ltp: 18.06,
    prevClose: 18.07,
    volume: 94210500,
    marketCapCr: 56700,
    peRatio: 26.8,
    week52High: 28.55,
    week52Low: 16.02,
  },
  {
    symbol: 'PNB',
    name: 'Punjab National Bank',
    sector: 'Public Banking',
    isin: 'INE160A01022',
    ltp: 150.95,
    prevClose: 151.18,
    volume: 41250800,
    marketCapCr: 166100,
    peRatio: 11.4,
    week52High: 164.80,
    week52Low: 92.40,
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
  {
    symbol: 'KOTAKBANK',
    name: 'Kotak Mahindra Bank Ltd',
    sector: 'Private Banking',
    isin: 'INE237A01028',
    ltp: 1795.40,
    prevClose: 1782.15,
    volume: 4210800,
    marketCapCr: 356900,
    peRatio: 19.2,
    week52High: 1942.00,
    week52Low: 1543.85,
  },
  {
    symbol: 'HINDUNILVR',
    name: 'Hindustan Unilever Ltd',
    sector: 'FMCG & Consumer',
    isin: 'INE030A01027',
    ltp: 2418.60,
    prevClose: 2401.30,
    volume: 1840200,
    marketCapCr: 568400,
    peRatio: 54.8,
    week52High: 3035.00,
    week52Low: 2172.05,
  },
  {
    symbol: 'HCLTECH',
    name: 'HCL Technologies Ltd',
    sector: 'IT Services',
    isin: 'INE860A01027',
    ltp: 1864.20,
    prevClose: 1848.90,
    volume: 2910400,
    marketCapCr: 505800,
    peRatio: 29.4,
    week52High: 1986.00,
    week52Low: 1235.00,
  },
  {
    symbol: 'TITAN',
    name: 'Titan Company Ltd',
    sector: 'Consumer Discretionary',
    isin: 'INE280A01028',
    ltp: 3425.80,
    prevClose: 3392.40,
    volume: 1620300,
    marketCapCr: 304200,
    peRatio: 82.1,
    week52High: 3867.00,
    week52Low: 3055.65,
  },
  {
    symbol: 'M&M',
    name: 'Mahindra & Mahindra Ltd',
    sector: 'Automobiles',
    isin: 'INE101A01026',
    ltp: 3042.50,
    prevClose: 2998.10,
    volume: 3120500,
    marketCapCr: 378400,
    peRatio: 31.6,
    week52High: 3222.10,
    week52Low: 1575.00,
  },
  {
    symbol: 'NTPC',
    name: 'NTPC Ltd',
    sector: 'Power & Utilities',
    isin: 'INE733E01010',
    ltp: 368.40,
    prevClose: 363.75,
    volume: 14820100,
    marketCapCr: 357200,
    peRatio: 17.5,
    week52High: 448.45,
    week52Low: 292.80,
  },
  {
    symbol: 'ONGC',
    name: 'Oil & Natural Gas Corp Ltd',
    sector: 'Oil, Gas & Telecom',
    isin: 'INE213A01029',
    ltp: 256.85,
    prevClose: 253.90,
    volume: 18420900,
    marketCapCr: 323100,
    peRatio: 7.9,
    week52High: 345.00,
    week52Low: 205.25,
  },
  {
    symbol: 'POWERGRID',
    name: 'Power Grid Corp of India Ltd',
    sector: 'Power & Utilities',
    isin: 'INE752E01010',
    ltp: 318.20,
    prevClose: 315.40,
    volume: 11240500,
    marketCapCr: 295900,
    peRatio: 18.8,
    week52High: 366.25,
    week52Low: 247.30,
  },
  {
    symbol: 'COALINDIA',
    name: 'Coal India Ltd',
    sector: 'Metals & Mining',
    isin: 'INE522F01014',
    ltp: 416.75,
    prevClose: 411.20,
    volume: 8940200,
    marketCapCr: 256800,
    peRatio: 7.4,
    week52High: 543.55,
    week52Low: 362.00,
  },
  {
    symbol: 'ASIANPAINT',
    name: 'Asian Paints Ltd',
    sector: 'Consumer Discretionary',
    isin: 'INE021A01026',
    ltp: 2462.30,
    prevClose: 2484.10,
    volume: 1920400,
    marketCapCr: 236200,
    peRatio: 48.2,
    week52High: 3422.95,
    week52Low: 2248.00,
  },
  {
    symbol: 'ULTRACEMCO',
    name: 'UltraTech Cement Ltd',
    sector: 'Materials & Cement',
    isin: 'INE481G01011',
    ltp: 11480.00,
    prevClose: 11365.50,
    volume: 412800,
    marketCapCr: 331400,
    peRatio: 44.5,
    week52High: 12145.35,
    week52Low: 9250.00,
  },
  {
    symbol: 'ADANIPORTS',
    name: 'Adani Ports & SEZ Ltd',
    sector: 'Engineering & Infra',
    isin: 'INE742F01042',
    ltp: 1246.90,
    prevClose: 1231.40,
    volume: 4210600,
    marketCapCr: 269300,
    peRatio: 26.8,
    week52High: 1621.40,
    week52Low: 995.65,
  },
  {
    symbol: 'JSWSTEEL',
    name: 'JSW Steel Ltd',
    sector: 'Metals & Mining',
    isin: 'INE019A01038',
    ltp: 984.50,
    prevClose: 972.10,
    volume: 3180200,
    marketCapCr: 240700,
    peRatio: 29.1,
    week52High: 1063.00,
    week52Low: 762.00,
  },
  {
    symbol: 'HINDALCO',
    name: 'Hindalco Industries Ltd',
    sector: 'Metals & Mining',
    isin: 'INE038A01020',
    ltp: 652.40,
    prevClose: 644.85,
    volume: 5910200,
    marketCapCr: 146600,
    peRatio: 12.6,
    week52High: 772.65,
    week52Low: 496.40,
  },
  {
    symbol: 'BAJAJ-AUTO',
    name: 'Bajaj Auto Ltd',
    sector: 'Automobiles',
    isin: 'INE917I01010',
    ltp: 9120.40,
    prevClose: 9042.00,
    volume: 612400,
    marketCapCr: 254600,
    peRatio: 32.8,
    week52High: 12774.00,
    week52Low: 6692.00,
  },
  {
    symbol: 'CIPLA',
    name: 'Cipla Ltd',
    sector: 'Healthcare & Pharma',
    isin: 'INE059A01026',
    ltp: 1518.60,
    prevClose: 1502.25,
    volume: 2140900,
    marketCapCr: 122600,
    peRatio: 27.4,
    week52High: 1702.05,
    week52Low: 1317.40,
  },
  {
    symbol: 'DRREDDY',
    name: "Dr. Reddy's Laboratories Ltd",
    sector: 'Healthcare & Pharma',
    isin: 'INE089A01031',
    ltp: 1264.80,
    prevClose: 1251.40,
    volume: 1940500,
    marketCapCr: 105500,
    peRatio: 19.3,
    week52High: 1421.49,
    week52Low: 1122.00,
  },
  {
    symbol: 'TRENT',
    name: 'Trent Ltd',
    sector: 'Retail & Consumer',
    isin: 'INE849A01020',
    ltp: 6840.25,
    prevClose: 6755.00,
    volume: 1480200,
    marketCapCr: 243100,
    peRatio: 138.4,
    week52High: 8345.00,
    week52Low: 2990.00,
  },
  {
    symbol: 'HAL',
    name: 'Hindustan Aeronautics Ltd',
    sector: 'Defence & Aerospace',
    isin: 'INE066F01020',
    ltp: 4285.60,
    prevClose: 4218.40,
    volume: 2840600,
    marketCapCr: 286600,
    peRatio: 35.9,
    week52High: 5674.75,
    week52Low: 2765.00,
  },
  {
    symbol: 'BEL',
    name: 'Bharat Electronics Ltd',
    sector: 'Defence & Aerospace',
    isin: 'INE263A01024',
    ltp: 312.45,
    prevClose: 306.80,
    volume: 24150200,
    marketCapCr: 228400,
    peRatio: 48.6,
    week52High: 340.50,
    week52Low: 171.90,
  },
  {
    symbol: 'SUZLON',
    name: 'Suzlon Energy Ltd',
    sector: 'Renewable Energy',
    isin: 'INE040H01021',
    ltp: 64.20,
    prevClose: 62.85,
    volume: 58420100,
    marketCapCr: 87600,
    peRatio: 82.4,
    week52High: 86.04,
    week52Low: 33.90,
  },
  {
    symbol: 'IRCTC',
    name: 'Indian Railway Catering & Tourism Corp',
    sector: 'Railways & Travel',
    isin: 'INE335Y01020',
    ltp: 824.30,
    prevClose: 815.10,
    volume: 3920400,
    marketCapCr: 65900,
    peRatio: 54.1,
    week52High: 1138.90,
    week52Low: 745.00,
  },
  {
    symbol: 'BSE',
    name: 'BSE Ltd',
    sector: 'Capital Markets',
    isin: 'INE118H01025',
    ltp: 5420.50,
    prevClose: 5340.00,
    volume: 2140900,
    marketCapCr: 73400,
    peRatio: 64.2,
    week52High: 6133.40,
    week52Low: 2115.00,
  },
  {
    symbol: 'TATAGOLD',
    name: 'Tata Gold Exchange Traded Fund',
    sector: 'ETF',
    isin: 'INF277KA1976',
    ltp: 12.31,
    prevClose: 12.44,
    volume: 18420500,
    marketCapCr: 0,
    peRatio: 0,
    week52High: 14.20,
    week52Low: 8.45,
  },
  {
    symbol: 'JUNIORBEES',
    name: 'Nippon India ETF Nifty Next 50 Junior BeES',
    sector: 'ETF',
    isin: 'INF732E01045',
    ltp: 796.93,
    prevClose: 794.93,
    volume: 1420800,
    marketCapCr: 0,
    peRatio: 0,
    week52High: 864.50,
    week52Low: 632.00,
  },
  {
    symbol: 'AONETMMQ50',
    name: 'Angel One Nifty Total Market Momentum Quality 50 ETF',
    sector: 'ETF',
    isin: 'INF0RLP01014',
    ltp: 10.45,
    prevClose: 10.52,
    volume: 940200,
    marketCapCr: 0,
    peRatio: 0,
    week52High: 12.10,
    week52Low: 8.90,
  },
  {
    symbol: 'NIFTYBEES',
    name: 'Nippon India ETF Nifty 50 BeES',
    sector: 'ETF',
    isin: 'INF204KB14I2',
    ltp: 295.95,
    prevClose: 294.05,
    volume: 3820100,
    marketCapCr: 0,
    peRatio: 0,
    week52High: 312.40,
    week52Low: 241.00,
  },
  {
    symbol: 'GOLDBEES',
    name: 'Nippon India ETF Gold BeES',
    sector: 'ETF',
    isin: 'INF204KB17I5',
    ltp: 104.51,
    prevClose: 105.45,
    volume: 9640200,
    marketCapCr: 0,
    peRatio: 0,
    week52High: 118.40,
    week52Low: 74.20,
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

export function buildDynamicStockQuote(params: {
  symbol: string;
  name: string;
  sector?: string;
  exchange: 'NSE' | 'BSE';
  yahooSymbol: string;
  ltp: number;
  prevClose: number;
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
  week52High?: number;
  week52Low?: number;
  bseOffset?: number;
  intradayCandles?: CandlePoint[];
}): StockQuote {
  const safeLtp = roundTick(Math.max(0.05, params.ltp));
  const safePrev = roundTick(Math.max(0.05, params.prevClose || safeLtp));
  const candles =
    params.intradayCandles && params.intradayCandles.length >= 4
      ? params.intradayCandles
      : buildIntradayCandles(params.symbol, safePrev, safeLtp);
  const { bids, asks } = buildOrderBook(safeLtp, hashSymbol(params.symbol));

  return {
    symbol: params.symbol.toUpperCase(),
    name: params.name,
    sector: params.sector || 'Equities',
    isin: `IN${String(hashSymbol(params.symbol)).padStart(10, '0').slice(0, 10)}`,
    exchange: params.exchange,
    yahooSymbol: params.yahooSymbol,
    ltp: safeLtp,
    prevClose: safePrev,
    open: roundTick(params.open ?? candles[0]?.open ?? safeLtp),
    high: roundTick(params.high ?? Math.max(...candles.map((c) => c.high), safeLtp)),
    low: roundTick(params.low ?? Math.min(...candles.map((c) => c.low), safeLtp)),
    volume: Math.max(1000, Math.floor(params.volume ?? 450000)),
    marketCapCr: 0,
    peRatio: 0,
    week52High: roundTick(params.week52High ?? safeLtp * 1.18),
    week52Low: roundTick(params.week52Low ?? Math.max(1, safeLtp * 0.78)),
    bseOffset: params.bseOffset ?? 0,
    bids,
    asks,
    intradayCandles: candles,
  };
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
