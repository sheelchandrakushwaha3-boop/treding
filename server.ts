import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { registerApiRoutes } from './server/routes.ts';
import {
  buildDynamicStockQuote,
  buildOrderBook,
  createInitialIndices,
  createInitialStocks,
  tickIndices,
  tickStocks,
} from './src/data/indianMarket.ts';
import type {
  CandlePoint,
  CommodityQuote,
  LiveSearchResult,
  MarketIndex,
  StockQuote,
} from './src/types/trading.ts';
import { roundTick } from './src/utils/formatters.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const YAHOO_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface NseServerStatus {
  marketSession: 'PRE_OPEN' | 'OPEN' | 'CLOSED';
  upstreamSource: string;
  lastRealSyncAt: number | null;
  syncedSymbolsCount: number;
  connectedClients: number;
  serverTimeIST: string;
}

const INDEX_YAHOO_SYMBOLS: Record<string, string> = {
  NIFTY50: '^NSEI',
  SENSEX: '^BSESN',
  BANKNIFTY: '^NSEBANK',
  INDIAVIX: '^INDIAVIX',
};

const STOCK_YAHOO_OVERRIDES: Record<string, string[]> = {
  ZOMATO: ['ETERNAL.NS', 'ZOMATO.NS'],
  TATAMOTORS: ['TATAMOTORS.NS', 'TMPV.NS', 'TATAMOTORS.BO'],
};

const MAX_TRACKED_STOCKS = 120;
const BASE_SYMBOL_SET = new Set(createInitialStocks().map((s) => s.symbol));

interface YahooSearchQuote {
  symbol?: string;
  shortname?: string;
  longname?: string;
  exchange?: string;
  exchDisp?: string;
  quoteType?: string;
  typeDisp?: string;
  sector?: string;
  sectorDisp?: string;
}

interface YahooSearchResponse {
  quotes?: YahooSearchQuote[];
}

const searchCache = new Map<string, { ts: number; results: LiveSearchResult[] }>();
const quoteSnapshotCache = new Map<
  string,
  { ts: number; ltp: number; prevClose: number; chart: YahooChartResponse | null }
>();

const APP_BUILD_ID = `v2.5.${Date.now().toString(36)}`;

let stocksState: StockQuote[] = createInitialStocks();
let indicesState: MarketIndex[] = createInitialIndices();
let usdInrState = 86.5;
let commoditiesState: CommodityQuote[] = [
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
];
let tickCount = 0;
let lastRealSyncAt: number | null = null;
let syncedSymbolsCount = 0;
let upstreamSource = 'NSE Server (Initializing)';
let syncInProgress = false;

function tickCommodities(items: CommodityQuote[]): CommodityQuote[] {
  return items.map((c) => {
    const pct = (Math.random() - 0.495) * 0.0014;
    const raw = Math.max(1, c.price * (1 + pct));
    const nextPrice = c.symbol === 'NATURALGAS' ? Number(raw.toFixed(2)) : Math.round(raw);
    return {
      ...c,
      price: nextPrice,
    };
  });
}

async function syncRealCommodities(): Promise<number> {
  try {
    const [fx, gold, silver, crude, natgas] = await Promise.all([
      fetchLiveYahooMeta('USDINR=X'),
      fetchLiveYahooMeta('GC=F'),
      fetchLiveYahooMeta('SI=F'),
      fetchLiveYahooMeta('CL=F'),
      fetchLiveYahooMeta('NG=F'),
    ]);

    if (fx?.ltp) usdInrState = fx.ltp;
    const usdInr = usdInrState;
    const ounceToTenGram = 10 / 31.1035;
    const ounceToKg = 1000 / 31.1035;
    let synced = 0;

    commoditiesState = commoditiesState.map((item) => {
      if (item.symbol === 'GOLD' && gold) {
        synced++;
        return {
          ...item,
          price: Math.round(gold.ltp * usdInr * ounceToTenGram),
          prevClose: Math.round(gold.prevClose * usdInr * ounceToTenGram),
        };
      }
      if (item.symbol === 'SILVER' && silver) {
        synced++;
        return {
          ...item,
          price: Math.round(silver.ltp * usdInr * ounceToKg),
          prevClose: Math.round(silver.prevClose * usdInr * ounceToKg),
        };
      }
      if (item.symbol === 'CRUDEOIL' && crude) {
        synced++;
        return {
          ...item,
          price: Math.round(crude.ltp * usdInr),
          prevClose: Math.round(crude.prevClose * usdInr),
        };
      }
      if (item.symbol === 'NATURALGAS' && natgas) {
        synced++;
        return {
          ...item,
          price: Number((natgas.ltp * usdInr).toFixed(2)),
          prevClose: Number((natgas.prevClose * usdInr).toFixed(2)),
        };
      }
      return item;
    });

    return synced;
  } catch {
    return 0;
  }
}

function getIstMarketInfo(): { session: 'PRE_OPEN' | 'OPEN' | 'CLOSED'; istTime: string } {
  const now = new Date();
  const istString = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const mins = hour * 60 + minute;

  const isWeekend = weekday === 'Sat' || weekday === 'Sun';
  if (isWeekend) return { session: 'CLOSED', istTime: istString };
  if (mins >= 9 * 60 && mins < 9 * 60 + 15) return { session: 'PRE_OPEN', istTime: istString };
  if (mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30) return { session: 'OPEN', istTime: istString };
  return { session: 'CLOSED', istTime: istString };
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        regularMarketVolume?: number;
        fiftyTwoWeekHigh?: number;
        fiftyTwoWeekLow?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function fetchYahooChart(ticker: string): Promise<YahooChartResponse | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      ticker
    )}?interval=5m&range=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': YAHOO_UA,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as YahooChartResponse;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function parseCandlesFromYahooResult(
  result: NonNullable<NonNullable<YahooChartResponse['chart']>['result']>[number] | undefined
): CandlePoint[] {
  const timestamps = result?.timestamp ?? [];
  const q = result?.indicators?.quote?.[0];
  const parsedCandles: CandlePoint[] = [];
  if (q && timestamps.length > 0) {
    for (let k = 0; k < timestamps.length; k++) {
      const o = q.open?.[k];
      const h = q.high?.[k];
      const l = q.low?.[k];
      const c = q.close?.[k];
      if (
        typeof o === 'number' &&
        typeof h === 'number' &&
        typeof l === 'number' &&
        typeof c === 'number'
      ) {
        const timeStr = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(timestamps[k] * 1000));
        parsedCandles.push({
          time: timeStr,
          open: roundTick(o),
          high: roundTick(h),
          low: roundTick(l),
          close: roundTick(c),
          volume: Math.max(0, Math.floor(q.volume?.[k] ?? 10000)),
        });
      }
    }
  }
  return parsedCandles;
}

async function fetchYahooSearch(query: string): Promise<YahooSearchQuote[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      query
    )}&quotesCount=30&newsCount=0&enableFuzzyQuery=true`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': YAHOO_UA,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as YahooSearchResponse;
    return Array.isArray(data.quotes) ? data.quotes : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchLiveYahooMeta(yahooSymbol: string): Promise<{
  ltp: number;
  prevClose: number;
  chart: YahooChartResponse | null;
} | null> {
  const cached = quoteSnapshotCache.get(yahooSymbol);
  if (cached && Date.now() - cached.ts < 15_000) {
    return { ltp: cached.ltp, prevClose: cached.prevClose, chart: cached.chart };
  }

  const chart = await fetchYahooChart(yahooSymbol);
  const meta = chart?.chart?.result?.[0]?.meta;
  if (!meta || typeof meta.regularMarketPrice !== 'number' || meta.regularMarketPrice <= 0) {
    return null;
  }

  const ltp = roundTick(meta.regularMarketPrice);
  const prevClose = roundTick(
    typeof meta.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
      ? meta.chartPreviousClose
      : typeof meta.previousClose === 'number' && meta.previousClose > 0
      ? meta.previousClose
      : ltp
  );
  quoteSnapshotCache.set(yahooSymbol, { ts: Date.now(), ltp, prevClose, chart });
  return { ltp, prevClose, chart };
}

function upsertTrackedStock(nextStock: StockQuote): StockQuote {
  const existingIdx = stocksState.findIndex((s) => s.symbol === nextStock.symbol);
  if (existingIdx >= 0) {
    stocksState[existingIdx] = nextStock;
    return nextStock;
  }

  stocksState = [nextStock, ...stocksState];
  if (stocksState.length > MAX_TRACKED_STOCKS) {
    // Keep all base stocks and drop oldest dynamically added entries
    const kept: StockQuote[] = [];
    for (const s of stocksState) {
      if (BASE_SYMBOL_SET.has(s.symbol) || kept.length < MAX_TRACKED_STOCKS) {
        kept.push(s);
      }
    }
    stocksState = kept;
  }
  return nextStock;
}

async function syncRealNseQuotes(): Promise<number> {
  if (syncInProgress) return syncedSymbolsCount;
  syncInProgress = true;
  let updatedCount = 0;

  try {
    // 1. Sync Indian benchmark indices
    await Promise.all(
      indicesState.map(async (idx, i) => {
        const yahooSym = INDEX_YAHOO_SYMBOLS[idx.id];
        if (!yahooSym) return;
        const data = await fetchYahooChart(yahooSym);
        const meta = data?.chart?.result?.[0]?.meta;
        if (meta && typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0) {
          const prev =
            typeof meta.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
              ? meta.chartPreviousClose
              : typeof meta.previousClose === 'number' && meta.previousClose > 0
              ? meta.previousClose
              : idx.prevClose;
          indicesState[i] = {
            ...idx,
            value: Number(meta.regularMarketPrice.toFixed(2)),
            prevClose: Number(prev.toFixed(2)),
            high: Number((meta.regularMarketDayHigh ?? meta.regularMarketPrice).toFixed(2)),
            low: Number((meta.regularMarketDayLow ?? meta.regularMarketPrice).toFixed(2)),
          };
          updatedCount += 1;
        }
      })
    );

    // 2. Sync NSE & tracked BSE stocks in small batches to avoid upstream rate limits
    const batchSize = 10;
    for (let start = 0; start < stocksState.length; start += batchSize) {
      const slice = stocksState.slice(start, start + batchSize);
      await Promise.all(
        slice.map(async (stock, offsetIdx) => {
          const defaultSuffix = stock.exchange === 'BSE' ? '.BO' : '.NS';
          const candidates =
            STOCK_YAHOO_OVERRIDES[stock.symbol] ??
            (stock.yahooSymbol ? [stock.yahooSymbol] : [`${stock.symbol}${defaultSuffix}`]);
          let payload: YahooChartResponse | null = null;
          for (const candidate of candidates) {
            payload = await fetchYahooChart(candidate);
            if (payload?.chart?.result?.[0]?.meta?.regularMarketPrice) break;
          }
          const result = payload?.chart?.result?.[0];
          const meta = result?.meta;
          if (!meta || typeof meta.regularMarketPrice !== 'number' || meta.regularMarketPrice <= 0) {
            return;
          }

          const ltp = roundTick(meta.regularMarketPrice);
          const prevClose = roundTick(
            typeof meta.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
              ? meta.chartPreviousClose
              : typeof meta.previousClose === 'number' && meta.previousClose > 0
              ? meta.previousClose
              : stock.prevClose
          );

          // Parse real intraday 5m candles if available
          const parsedCandles = parseCandlesFromYahooResult(result);

          const { bids, asks } = buildOrderBook(ltp, tickCount + start + offsetIdx);
          const targetIdx = start + offsetIdx;
          stocksState[targetIdx] = {
            ...stock,
            ltp,
            prevClose,
            open: parsedCandles[0]?.open ?? stock.open,
            high: roundTick(meta.regularMarketDayHigh ?? Math.max(stock.high, ltp)),
            low: roundTick(meta.regularMarketDayLow ?? Math.min(stock.low, ltp)),
            volume:
              typeof meta.regularMarketVolume === 'number' && meta.regularMarketVolume > 0
                ? Math.floor(meta.regularMarketVolume)
                : stock.volume,
            week52High: roundTick(meta.fiftyTwoWeekHigh ?? stock.week52High),
            week52Low: roundTick(meta.fiftyTwoWeekLow ?? stock.week52Low),
            bids,
            asks,
            intradayCandles: parsedCandles.length >= 4 ? parsedCandles : stock.intradayCandles,
          };
          updatedCount += 1;
        })
      );
    }

      updatedCount += await syncRealCommodities();

    if (updatedCount > 0) {
      lastRealSyncAt = Date.now();
      syncedSymbolsCount = updatedCount;
      upstreamSource = 'NSE / BSE Live Feed';
    } else {
      upstreamSource = 'NSE / BSE Server (Cached Feed)';
    }
  } finally {
    syncInProgress = false;
  }

  return updatedCount;
}

function getStatusPayload(clientCount: number): NseServerStatus {
  const { session, istTime } = getIstMarketInfo();
  return {
    marketSession: session,
    upstreamSource,
    lastRealSyncAt,
    syncedSymbolsCount,
    connectedClients: clientCount,
    serverTimeIST: istTime,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const sseClients = new Set<express.Response>();

  httpServer.on('upgrade', (request, socket, head) => {
    const reqPath = request.url?.split('?')[0];
    if (reqPath === '/ws/nse') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  const getConnectedCount = () => wss.clients.size + sseClients.size;

  const broadcastTick = () => {
    const payload = JSON.stringify({
      type: 'nse:tick',
      stocks: stocksState,
      indices: indicesState,
      commodities: commoditiesState,
      usdInr: usdInrState,
      status: getStatusPayload(getConnectedCount()),
    });

    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }

    for (const res of sseClients) {
      res.write(`data: ${payload}\n\n`);
    }
  };

  wss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        type: 'nse:snapshot',
        stocks: stocksState,
        indices: indicesState,
        commodities: commoditiesState,
        usdInr: usdInrState,
        status: getStatusPayload(getConnectedCount()),
      })
    );
  });

  app.get('/api/app/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, buildId: APP_BUILD_ID, serverTime: Date.now() });
  });

  // REST Endpoints for NSE Live Server
  app.get('/api/nse/status', (_req, res) => {
    res.json(getStatusPayload(getConnectedCount()));
  });

  app.get('/api/nse/snapshot', (_req, res) => {
    res.json({
      stocks: stocksState,
      indices: indicesState,
      commodities: commoditiesState,
      usdInr: usdInrState,
      status: getStatusPayload(getConnectedCount()),
    });
  });

  app.post('/api/nse/sync', async (_req, res) => {
    const count = await syncRealNseQuotes();
    broadcastTick();
    res.json({
      ok: count > 0,
      synced: count,
      status: getStatusPayload(getConnectedCount()),
      stocks: stocksState,
      indices: indicesState,
      commodities: commoditiesState,
      usdInr: usdInrState,
    });
  });

  app.get('/api/nse/commodities', async (_req, res) => {
    await syncRealCommodities();
    res.json({
      ok: true,
      usdInr: usdInrState,
      commodities: commoditiesState,
    });
  });

  // Live search across ALL NSE (.NS) and BSE (.BO) shares & ETFs
  app.get('/api/nse/search', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const exchangeParam =
      typeof req.query.exchange === 'string' ? req.query.exchange.trim().toUpperCase() : 'ALL';
    const exchangeFilter: 'ALL' | 'NSE' | 'BSE' =
      exchangeParam === 'NSE' || exchangeParam === 'BSE' ? exchangeParam : 'ALL';

    if (!rawQuery || rawQuery.length > 48) {
      res.json({ ok: true, query: rawQuery, results: [] });
      return;
    }

    const cacheKey = `${exchangeFilter}:${rawQuery.toUpperCase()}`;
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 20_000) {
      res.json({ ok: true, query: rawQuery, results: cached.results });
      return;
    }

    const upperQ = rawQuery.toUpperCase();
    const seenKeys = new Set<string>();
    const candidates: LiveSearchResult[] = [];

    // 1. Instant matches from currently tracked live server stocks
    for (const st of stocksState) {
      if (
        st.symbol.includes(upperQ) ||
        st.name.toUpperCase().includes(upperQ) ||
        st.sector.toUpperCase().includes(upperQ)
      ) {
        if (exchangeFilter === 'ALL' || exchangeFilter === 'NSE') {
          const ySym = st.yahooSymbol && st.yahooSymbol.endsWith('.NS') ? st.yahooSymbol : `${st.symbol}.NS`;
          const key = `NSE:${st.symbol}`;
          if (st.exchange !== 'BSE' && !seenKeys.has(key)) {
            seenKeys.add(key);
            candidates.push({
              symbol: st.symbol,
              yahooSymbol: ySym,
              name: st.name,
              exchange: 'NSE',
              sector: st.sector,
              instrumentType: 'EQUITY',
              ltp: st.ltp,
              prevClose: st.prevClose,
            });
          }
        }
        if (exchangeFilter === 'ALL' || exchangeFilter === 'BSE') {
          const ySym = st.yahooSymbol && st.yahooSymbol.endsWith('.BO') ? st.yahooSymbol : `${st.symbol}.BO`;
          const key = `BSE:${st.symbol}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            candidates.push({
              symbol: st.symbol,
              yahooSymbol: ySym,
              name: st.name,
              exchange: 'BSE',
              sector: st.sector,
              instrumentType: 'EQUITY',
              ltp: roundTick(st.ltp + st.bseOffset),
              prevClose: roundTick(st.prevClose + st.bseOffset),
            });
          }
        }
      }
    }

    // 2. Live upstream search across ALL NSE (.NS) and BSE (.BO) equities & ETFs
    const yahooQuotes = await fetchYahooSearch(rawQuery);
    for (const qItem of yahooQuotes) {
      const ySym = (qItem.symbol || '').trim().toUpperCase();
      if (!ySym) continue;
      const isNse = ySym.endsWith('.NS') || qItem.exchange === 'NSI';
      const isBse = ySym.endsWith('.BO') || qItem.exchange === 'BSE';
      if (!isNse && !isBse) continue;

      const qType = (qItem.quoteType || 'EQUITY').toUpperCase();
      if (qType !== 'EQUITY' && qType !== 'ETF') continue;

      const ex: 'NSE' | 'BSE' = isBse && !isNse ? 'BSE' : 'NSE';
      if (exchangeFilter !== 'ALL' && exchangeFilter !== ex) continue;

      const cleanSym = ySym.replace(/\.(NS|BO)$/i, '');
      const key = `${ex}:${cleanSym}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      candidates.push({
        symbol: cleanSym,
        yahooSymbol: ySym.endsWith('.NS') || ySym.endsWith('.BO') ? ySym : `${cleanSym}${ex === 'BSE' ? '.BO' : '.NS'}`,
        name: qItem.longname || qItem.shortname || cleanSym,
        exchange: ex,
        sector: qItem.sectorDisp || qItem.sector || (qType === 'ETF' ? 'ETF' : 'Equities'),
        instrumentType: qType,
        ltp: null,
        prevClose: null,
      });
    }

    // 3. Direct symbol probe fallback when user types exact NSE/BSE ticker or BSE scrip code
    if (candidates.length < 4 && /^[A-Z0-9&-]{2,18}$/.test(upperQ)) {
      const probes: Array<{ yahooSymbol: string; exchange: 'NSE' | 'BSE' }> = [];
      if (exchangeFilter === 'ALL' || exchangeFilter === 'NSE') {
        if (!seenKeys.has(`NSE:${upperQ}`) && !/^\d{5,6}$/.test(upperQ)) {
          probes.push({ yahooSymbol: `${upperQ}.NS`, exchange: 'NSE' });
        }
      }
      if (exchangeFilter === 'ALL' || exchangeFilter === 'BSE') {
        if (!seenKeys.has(`BSE:${upperQ}`)) {
          probes.push({ yahooSymbol: `${upperQ}.BO`, exchange: 'BSE' });
        }
      }

      await Promise.all(
        probes.map(async (p) => {
          const live = await fetchLiveYahooMeta(p.yahooSymbol);
          if (!live) return;
          const key = `${p.exchange}:${upperQ}`;
          if (seenKeys.has(key)) return;
          seenKeys.add(key);
          candidates.push({
            symbol: upperQ,
            yahooSymbol: p.yahooSymbol,
            name: upperQ,
            exchange: p.exchange,
            sector: 'Equities',
            instrumentType: 'EQUITY',
            ltp: live.ltp,
            prevClose: live.prevClose,
          });
        })
      );
    }

    // 4. Enrich top 10 search results without LTP using live quotes in parallel
    const topSlice = candidates.slice(0, 14);
    await Promise.all(
      topSlice.map(async (item) => {
        if (item.ltp !== null) return;
        const live = await fetchLiveYahooMeta(item.yahooSymbol);
        if (live) {
          item.ltp = live.ltp;
          item.prevClose = live.prevClose;
        }
      })
    );

    const finalResults = topSlice.filter((r) => r.ltp !== null || candidates.length <= 6);
    searchCache.set(cacheKey, { ts: Date.now(), results: finalResults });
    res.json({ ok: true, query: rawQuery, results: finalResults });
  });

  // Load any searched NSE/BSE share into the live server feed for charting, depth & trading
  app.post('/api/nse/select', async (req, res) => {
    const body = req.body as {
      yahooSymbol?: string;
      symbol?: string;
      name?: string;
      exchange?: string;
      sector?: string;
    };

    const rawYahoo = typeof body.yahooSymbol === 'string' ? body.yahooSymbol.trim().toUpperCase() : '';
    const requestedExchange: 'NSE' | 'BSE' = body.exchange === 'BSE' ? 'BSE' : 'NSE';
    const cleanSymbol =
      (typeof body.symbol === 'string' && body.symbol.trim().toUpperCase()) ||
      rawYahoo.replace(/\.(NS|BO)$/i, '');

    if (!cleanSymbol || !/^[A-Z0-9&._-]{1,24}$/.test(cleanSymbol)) {
      res.status(400).json({ ok: false, error: 'Invalid NSE/BSE symbol.' });
      return;
    }

    const primaryYahoo =
      rawYahoo && /^[A-Z0-9&._-]{1,24}\.(NS|BO)$/.test(rawYahoo)
        ? rawYahoo
        : `${cleanSymbol}${requestedExchange === 'BSE' ? '.BO' : '.NS'}`;

    const alternateYahoo = primaryYahoo.endsWith('.BO')
      ? `${cleanSymbol}.NS`
      : `${cleanSymbol}.BO`;

    const [primaryLive, altLive] = await Promise.all([
      fetchLiveYahooMeta(primaryYahoo),
      fetchLiveYahooMeta(alternateYahoo),
    ]);

    const activeLive = primaryLive ?? altLive;
    if (!activeLive) {
      // Fallback to existing server stock if already tracked
      const existing = stocksState.find((s) => s.symbol === cleanSymbol);
      if (existing) {
        res.json({ ok: true, stock: existing, exchange: requestedExchange });
        return;
      }
      res.status(404).json({ ok: false, error: `Live quote unavailable for ${cleanSymbol}.` });
      return;
    }

    const result = activeLive.chart?.chart?.result?.[0];
    const meta = result?.meta;
    const parsedCandles = parseCandlesFromYahooResult(result);

    // Base LTP is NSE when available; BSE offset represents real BSE - NSE price spread
    const nseMeta = primaryYahoo.endsWith('.NS') ? primaryLive : altLive;
    const bseMeta = primaryYahoo.endsWith('.BO') ? primaryLive : altLive;

    const baseLtp = nseMeta ? nseMeta.ltp : activeLive.ltp;
    const basePrevClose = nseMeta ? nseMeta.prevClose : activeLive.prevClose;
    const bseOffset = nseMeta && bseMeta ? roundTick(bseMeta.ltp - nseMeta.ltp) : 0;

    const existing = stocksState.find((s) => s.symbol === cleanSymbol);
    const nextStock = buildDynamicStockQuote({
      symbol: cleanSymbol,
      name:
        (typeof body.name === 'string' && body.name.trim()) ||
        existing?.name ||
        cleanSymbol,
      sector:
        (typeof body.sector === 'string' && body.sector.trim()) ||
        existing?.sector ||
        'Equities',
      exchange: nseMeta ? 'NSE' : 'BSE',
      yahooSymbol: nseMeta ? `${cleanSymbol}.NS` : primaryYahoo,
      ltp: baseLtp,
      prevClose: basePrevClose,
      open: parsedCandles[0]?.open ?? existing?.open,
      high: meta?.regularMarketDayHigh ?? existing?.high,
      low: meta?.regularMarketDayLow ?? existing?.low,
      volume: meta?.regularMarketVolume ?? existing?.volume,
      week52High: meta?.fiftyTwoWeekHigh ?? existing?.week52High,
      week52Low: meta?.fiftyTwoWeekLow ?? existing?.week52Low,
      bseOffset,
      intradayCandles: parsedCandles.length >= 4 ? parsedCandles : existing?.intradayCandles,
    });

    const saved = upsertTrackedStock(nextStock);
    broadcastTick();
    res.json({ ok: true, stock: saved, exchange: requestedExchange });
  });

  app.get('/api/nse/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    sseClients.add(res);
    res.write(
      `data: ${JSON.stringify({
        type: 'nse:snapshot',
        stocks: stocksState,
        indices: indicesState,
        commodities: commoditiesState,
        usdInr: usdInrState,
        status: getStatusPayload(getConnectedCount()),
      })}\n\n`
    );

    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  // Admin, Multi-Client Invite, OTP Auth & KYC API routes
  registerApiRoutes(app);

  // Mount Vite middleware in dev, or static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    process.env.DISABLE_HMR = process.env.DISABLE_HMR ?? 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) {
          next();
          return;
        }
        const cleanClient = transformed.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR disabled in preview: WebSocket transport skipped */'
        );
        res.setHeader('Content-Type', 'application/javascript');
        res.send(cleanClient);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Angel 0ne NSE Live Server listening on http://0.0.0.0:${PORT}`);
    // Initial sync with live NSE quotes
    void syncRealNseQuotes().then(() => {
      broadcastTick();
    });
  });

  // Periodic upstream NSE quote sync (every 20s)
  setInterval(() => {
    void syncRealNseQuotes();
  }, 20_000);

  // Authoritative server-side NSE + MCX tick broadcast (every 1.2s)
  setInterval(() => {
    tickCount += 1;
    indicesState = tickIndices(indicesState);
    stocksState = tickStocks(stocksState, tickCount);
    commoditiesState = tickCommodities(commoditiesState);
    broadcastTick();
  }, 1200);
}

void startServer();
