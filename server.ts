import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { registerApiRoutes } from './server/routes.ts';
import {
  buildOrderBook,
  createInitialIndices,
  createInitialStocks,
  tickIndices,
  tickStocks,
} from './src/data/indianMarket.ts';
import type { CandlePoint, MarketIndex, StockQuote } from './src/types/trading.ts';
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
};

let stocksState: StockQuote[] = createInitialStocks();
let indicesState: MarketIndex[] = createInitialIndices();
let tickCount = 0;
let lastRealSyncAt: number | null = null;
let syncedSymbolsCount = 0;
let upstreamSource = 'NSE Server (Initializing)';
let syncInProgress = false;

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

    // 2. Sync NSE stocks in small batches to avoid upstream rate limits
    const batchSize = 6;
    for (let start = 0; start < stocksState.length; start += batchSize) {
      const slice = stocksState.slice(start, start + batchSize);
      await Promise.all(
        slice.map(async (stock, offsetIdx) => {
          const candidates = STOCK_YAHOO_OVERRIDES[stock.symbol] ?? [`${stock.symbol}.NS`];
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
          const timestamps = result.timestamp ?? [];
          const q = result.indicators?.quote?.[0];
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

    if (updatedCount > 0) {
      lastRealSyncAt = Date.now();
      syncedSymbolsCount = updatedCount;
      upstreamSource = 'NSE Live Feed (NSI)';
    } else {
      upstreamSource = 'NSE Server (Cached Feed)';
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
        status: getStatusPayload(getConnectedCount()),
      })
    );
  });

  // REST Endpoints for NSE Live Server
  app.get('/api/nse/status', (_req, res) => {
    res.json(getStatusPayload(getConnectedCount()));
  });

  app.get('/api/nse/snapshot', (_req, res) => {
    res.json({
      stocks: stocksState,
      indices: indicesState,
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
    });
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
      },
      appType: 'spa',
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

  // Authoritative server-side NSE tick broadcast (every 1.2s)
  setInterval(() => {
    tickCount += 1;
    indicesState = tickIndices(indicesState);
    stocksState = tickStocks(stocksState, tickCount);
    broadcastTick();
  }, 1200);
}

void startServer();
