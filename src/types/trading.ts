export type Exchange = 'NSE' | 'BSE' | 'NFO' | 'BFO' | 'MCX';
export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'MARKET' | 'LIMIT' | 'SL';
export type ProductType = 'CNC' | 'MIS' | 'NRML';
export type OrderStatus = 'OPEN' | 'EXECUTED' | 'CANCELLED' | 'REJECTED';
export type Timeframe = '1D' | '1W' | '1M' | '3M' | '1Y';
export type NavSection =
  | 'home'
  | 'terminal'
  | 'options'
  | 'markets'
  | 'portfolio'
  | 'orders'
  | 'history'
  | 'account'
  | 'admin';

export type HomeCategory = 'stocks' | 'fno' | 'mutual_funds' | 'commodity' | 'fd';

export type IndexOptionKey = 'NIFTY' | 'BANKNIFTY' | 'FINNIFTY' | 'SENSEX';
export type OptionType = 'CE' | 'PE';

export interface OptionLegQuote {
  symbol: string;
  ltp: number;
  prevClose: number;
  oi: number;
  oiChgPct: number;
  volume: number;
  iv: number;
  delta: number;
}

export interface OptionStrikeRow {
  strike: number;
  isAtm: boolean;
  ce: OptionLegQuote;
  pe: OptionLegQuote;
}

export interface SelectedOptionContract {
  indexKey: IndexOptionKey;
  exchange: 'NFO' | 'BFO';
  expiryCode: string;
  expiryLabel: string;
  strike: number;
  optionType: OptionType;
  symbol: string;
  lotSize: number;
  ltp: number;
  iv: number;
  delta: number;
  oi: number;
}

export interface CandlePoint {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface DepthLevel {
  price: number;
  qty: number;
  orders: number;
}

export interface StockQuote {
  symbol: string;
  name: string;
  sector: string;
  isin: string;
  exchange: 'NSE' | 'BSE';
  yahooSymbol?: string;
  ltp: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  marketCapCr: number;
  peRatio: number;
  week52High: number;
  week52Low: number;
  bseOffset: number;
  bids: DepthLevel[];
  asks: DepthLevel[];
  intradayCandles: CandlePoint[];
}

export interface LiveSearchResult {
  symbol: string;
  yahooSymbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  sector: string;
  instrumentType: string;
  ltp: number | null;
  prevClose: number | null;
}

export interface MarketIndex {
  id: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  value: number;
  prevClose: number;
  high: number;
  low: number;
}

export interface CommodityQuote {
  symbol: string;
  name: string;
  unit: string;
  price: number;
  prevClose: number;
  tradeProxySymbol: string;
}

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  availableMargin: number;
  usedMargin: number;
  watchlist: string[];
}

export interface Holding {
  symbol: string;
  exchange: 'NSE' | 'BSE';
  quantity: number;
  avgPrice: number;
  updatedAtMs: number;
}

export interface Position {
  id: string;
  symbol: string;
  exchange: Exchange;
  product: ProductType;
  side: OrderSide;
  quantity: number;
  avgPrice: number;
  realizedPnl: number;
  status: 'OPEN' | 'CLOSED';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OrderRecord {
  id: string;
  symbol: string;
  exchange: Exchange;
  side: OrderSide;
  orderType: OrderType;
  product: ProductType;
  quantity: number;
  price: number;
  triggerPrice: number;
  executedPrice: number;
  status: OrderStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FundTransaction {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAW';
  amount: number;
  method: 'UPI' | 'NETBANKING' | 'IMPS';
  status: 'SUCCESS';
  createdAtMs: number;
}
