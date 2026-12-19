import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Moon,
  Pause,
  Play,
  RefreshCw,
  Sun,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Phone,
  WifiOff,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { createInitialIndices, createInitialStocks } from './data/indianMarket';
import { getLiveOptionLtp, isOptionSymbol } from './data/indianOptions';
import {
  cancelOpenOrder,
  ensureFirestoreAccount,
  executeTradeOrder,
  fillTriggeredOrder,
  loadDemoState,
  modifyOpenOrder,
  PlaceOrderInput,
  processFundTransfer,
  resetDemoAccount,
  subscribeUserTradingState,
  toggleWatchlistSymbol,
  TradingState,
} from './services/tradingService';
import {
  CommodityQuote,
  HomeCategory,
  IndexOptionKey,
  LiveSearchResult,
  MarketIndex,
  NavSection,
  OptionType,
  OrderRecord,
  Position,
  StockQuote,
} from './types/trading';
import { formatINR, formatNumberIN, roundTick } from './utils/formatters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WatchlistSidebar } from './components/WatchlistSidebar';
import { PriceChart } from './components/PriceChart';
import { MarketDepthPanel } from './components/MarketDepthPanel';
import { OrderPad } from './components/OrderPad';
import { OptionChainView } from './components/OptionChainView';
import { MarketsView } from './components/MarketsView';
import { PortfolioView } from './components/PortfolioView';
import { OrdersFundsView } from './components/OrdersFundsView';
import { AccountFundsModal } from './components/AccountFundsModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OtpLoginModal } from './components/OtpLoginModal';
import { KycModal } from './components/KycModal';
import { AdminServerView } from './components/AdminServerView';
import { TradeHistoryView } from './components/TradeHistoryView';
import { BrandLogo } from './components/BrandLogo';
import { GlobalSearchBar } from './components/GlobalSearchBar';
import { HomeView } from './components/HomeView';
import { AccountView } from './components/AccountView';
import { usePWAInstall } from './hooks/usePWAInstall';
import { hasFnoIncomeProof, type PublicInvitePreview, type ServerClientData } from './types/clientAdmin';

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

interface NseServerStatus {
  marketSession: 'PRE_OPEN' | 'OPEN' | 'CLOSED';
  upstreamSource: string;
  lastRealSyncAt: number | null;
  syncedSymbolsCount: number;
  connectedClients: number;
  serverTimeIST: string;
}

interface NseStreamPayload {
  type?: string;
  stocks: StockQuote[];
  indices: MarketIndex[];
  commodities?: CommodityQuote[];
  usdInr?: number;
  status?: NseServerStatus;
}

function serverClientToTradingState(c: ServerClientData): TradingState {
  return {
    account: {
      uid: c.id,
      displayName: c.name,
      email: c.email,
      availableMargin: c.availableMargin,
      usedMargin: c.usedMargin,
      watchlist: c.watchlist,
    },
    holdings: c.holdings,
    positions: c.positions,
    orders: c.orders,
    transactions: c.transactions,
  };
}

function TradingAppShell() {
  const [routeFlags] = useState(() => {
    if (typeof window === 'undefined') {
      return { isAdminRoute: false, isStrictClientRoute: false };
    }
    const pathname = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const loginMode = params.get('login')?.trim().toLowerCase();
    const code = params.get('invite')?.trim();
    const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
    const isStrictClientRoute =
      pathname === '/mobile' ||
      pathname.startsWith('/mobile/') ||
      pathname === '/m' ||
      pathname === '/client' ||
      pathname.startsWith('/client/') ||
      pathname === '/open' ||
      params.get('mobile') === '1' ||
      loginMode === 'otp' ||
      Boolean(code && /^[A-Z0-9_]{4,32}$/.test(code));
    return { isAdminRoute, isStrictClientRoute };
  });

  const { isAdminRoute, isStrictClientRoute } = routeFlags;
  const [showAdminGate, setShowAdminGate] = useState<boolean>(() => isAdminRoute);
  const [nav, setNav] = useState<NavSection>(() => (isAdminRoute ? 'admin' : 'home'));
  const [homeCategory, setHomeCategory] = useState<HomeCategory>('stocks');
  const [marketsInitialSector, setMarketsInitialSector] = useState<string>('ALL');
  const [optionsInitialIndex, setOptionsInitialIndex] = useState<IndexOptionKey>('NIFTY');
  const [optionsInitialStrike, setOptionsInitialStrike] = useState<number | null>(null);
  const [optionsInitialType, setOptionsInitialType] = useState<OptionType>('CE');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('angel0ne_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [feedLive, setFeedLive] = useState<boolean>(true);
  const [syncingNse, setSyncingNse] = useState<boolean>(false);
  const [serverStatus, setServerStatus] = useState<NseServerStatus | null>(null);
  const [stocks, setStocks] = useState<StockQuote[]>(() => createInitialStocks());
  const [indices, setIndices] = useState<MarketIndex[]>(() => createInitialIndices());
  const [commodities, setCommodities] = useState<CommodityQuote[]>([]);
  const [usdInr, setUsdInr] = useState<number>(86.5);
  const [mobileTerminalPane, setMobileTerminalPane] = useState<'watchlist' | 'chart'>('watchlist');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('RELIANCE');
  const [exchange, setExchange] = useState<'NSE' | 'BSE'>('NSE');
  const [pickedPrice, setPickedPrice] = useState<number | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);
  const [otpModalOpen, setOtpModalOpen] = useState<boolean>(false);
  const [kycModalOpen, setKycModalOpen] = useState<boolean>(false);
  const [kycModalMode, setKycModalMode] = useState<'full' | 'income_proof'>('full');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [tradingState, setTradingState] = useState<TradingState>(() => loadDemoState());

  // In-memory session tokens (never persisted in localStorage)
  const [clientToken, setClientToken] = useState<string | null>(null);
  const [otpClient, setOtpClient] = useState<ServerClientData | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [invitePreview, setInvitePreview] = useState<PublicInvitePreview | null>(null);

  const { isOnline } = usePWAInstall();

  const stateRef = useRef(tradingState);
  stateRef.current = tradingState;
  const userRef = useRef(user);
  userRef.current = user;
  const clientTokenRef = useRef(clientToken);
  clientTokenRef.current = clientToken;
  const otpClientRef = useRef(otpClient);
  otpClientRef.current = otpClient;
  const fillingOrdersRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4200);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('angel0ne_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failure
    }
  }, [darkMode]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await ensureFirestoreAccount(nextUser);
        } catch (err) {
          showToast(
            'error',
            err instanceof Error ? 'Unable to sync cloud trading account.' : 'Sync failed.'
          );
        }
      } else if (!clientTokenRef.current) {
        setTradingState(loadDemoState());
      }
    });
    return unsub;
  }, [showToast]);

  // Check ?invite=CODE or ?login=otp URL parameters on first load for Android/Mobile client onboarding
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginMode = params.get('login')?.trim().toLowerCase();
    const code = params.get('invite')?.trim();

    if (loginMode === 'otp') {
      setOtpModalOpen(true);
    }

    if (!code || !/^[A-Z0-9_]{4,32}$/.test(code)) return;

    fetch(`/api/invite/${encodeURIComponent(code)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; invite?: PublicInvitePreview } | null) => {
        if (data?.ok && data.invite) {
          setInvitePreview(data.invite);
          setOtpModalOpen(true);
        }
      })
      .catch(() => {
        // Ignore invite resolution failure
      });
  }, []);

  // Personalize browser/app title with logged-in client's name
  useEffect(() => {
    if (otpClient?.name) {
      document.title = `${otpClient.name} — Angel 0ne Trading Terminal`;
    } else {
      document.title = 'Angel 0ne Trading Terminal';
    }
  }, [otpClient]);

  // Poll server client record while OTP client session is active so Admin KYC/fund changes reflect promptly
  const refreshClientMe = useCallback(async () => {
    if (!clientToken) return;
    try {
      const res = await fetch('/api/client/me', {
        headers: { Authorization: `Bearer ${clientToken}` },
      });
      if (res.status === 401) {
        setClientToken(null);
        setOtpClient(null);
        setTradingState(loadDemoState());
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; client?: ServerClientData };
      if (data.ok && data.client) {
        const prevStatus = otpClientRef.current?.kyc?.status;
        setOtpClient(data.client);
        setTradingState(serverClientToTradingState(data.client));
        if (prevStatus !== 'APPROVED' && data.client.kyc?.status === 'APPROVED') {
          showToast(
            'success',
            `KYC Approved! Welcome ${data.client.name}, your Angel 0ne account is now active.`
          );
        }
      }
    } catch {
      // Ignore polling blip
    }
  }, [clientToken, showToast]);

  const kycPendingPolling = otpClient?.kyc?.status === 'PENDING';
  useEffect(() => {
    if (!clientToken) return;
    const intervalMs = kycPendingPolling ? 5000 : 8000;
    const timer = window.setInterval(() => {
      void refreshClientMe();
    }, intervalMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [clientToken, kycPendingPolling, refreshClientMe]);

  // Subscribe to Firestore live state when signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsub = subscribeUserTradingState(uid, (partial) => {
      setTradingState((prev) => ({
        account: partial.account ?? prev.account,
        holdings: partial.holdings ?? prev.holdings,
        positions: partial.positions ?? prev.positions,
        orders: partial.orders ?? prev.orders,
        transactions: partial.transactions ?? prev.transactions,
      }));
    });
    return unsub;
  }, [authReady, uid]);

  // Process authoritative server market updates & check open Limit/SL orders
  const handleServerMarketPayload = useCallback(
    (payload: NseStreamPayload) => {
      if (Array.isArray(payload.stocks) && payload.stocks.length > 0) {
        setStocks(payload.stocks);
      }
      if (Array.isArray(payload.indices) && payload.indices.length > 0) {
        setIndices(payload.indices);
      }
      if (Array.isArray(payload.commodities) && payload.commodities.length > 0) {
        setCommodities(payload.commodities);
      }
      if (typeof payload.usdInr === 'number' && payload.usdInr > 0) {
        setUsdInr(payload.usdInr);
      }
      if (payload.status) {
        setServerStatus(payload.status);
      }

      const openOrders = stateRef.current.orders.filter((o) => o.status === 'OPEN');
      if (openOrders.length === 0) return;

      for (const ord of openOrders) {
        if (fillingOrdersRef.current.has(ord.id)) continue;

        let ltp: number | null = null;
        if (isOptionSymbol(ord.symbol)) {
          ltp = getLiveOptionLtp(ord.symbol, payload.indices);
        } else {
          const quote = payload.stocks.find((s) => s.symbol === ord.symbol);
          if (quote) {
            ltp = roundTick(quote.ltp + (ord.exchange === 'BSE' ? quote.bseOffset : 0));
          }
        }

        if (ltp === null) continue;

        let triggered = false;
        if (ord.orderType === 'LIMIT') {
          triggered = ord.side === 'BUY' ? ltp <= ord.price : ltp >= ord.price;
        } else if (ord.orderType === 'SL') {
          triggered = ord.side === 'BUY' ? ltp >= ord.triggerPrice : ltp <= ord.triggerPrice;
        }

        if (triggered) {
          fillingOrdersRef.current.add(ord.id);
          const activeUid = clientTokenRef.current ? null : userRef.current?.uid ?? null;
          const fillPrice = ltp;
          void fillTriggeredOrder(stateRef.current, ord, fillPrice, activeUid)
            .then(async (updated) => {
              if (clientTokenRef.current) {
                const res = await fetch('/api/client/sync-state', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${clientTokenRef.current}`,
                  },
                  body: JSON.stringify({
                    availableMargin: updated.account.availableMargin,
                    usedMargin: updated.account.usedMargin,
                    watchlist: updated.account.watchlist,
                    holdings: updated.holdings,
                    positions: updated.positions,
                    orders: updated.orders,
                  }),
                });
                const payloadRes = (await res.json()) as {
                  ok?: boolean;
                  client?: ServerClientData;
                };
                if (res.ok && payloadRes.ok && payloadRes.client) {
                  setOtpClient(payloadRes.client);
                  setTradingState(serverClientToTradingState(payloadRes.client));
                }
              } else if (!activeUid) {
                setTradingState(updated);
              }
              showToast(
                'success',
                `${ord.orderType} triggered: ${ord.side} ${ord.quantity} ${ord.symbol} filled at ${formatINR(fillPrice)}`
              );
            })
            .finally(() => {
              fillingOrdersRef.current.delete(ord.id);
            });
        }
      }
    },
    [showToast]
  );

  // Connect to NSE Live Server via WebSocket (/ws/nse) with automatic SSE (/api/nse/stream) fallback
  useEffect(() => {
    if (!feedLive) return;

    let cancelled = false;
    let ws: WebSocket | null = null;
    let sse: EventSource | null = null;
    let reconnectTimer: number | null = null;

    // Initial REST snapshot for zero-latency sync
    fetch('/api/nse/snapshot')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: NseStreamPayload | null) => {
        if (!cancelled && data) handleServerMarketPayload(data);
      })
      .catch(() => {
        // Handled by stream connection
      });

    const connectSseFallback = () => {
      if (cancelled || sse) return;
      sse = new EventSource('/api/nse/stream');
      sse.onmessage = (event) => {
        if (cancelled) return;
        try {
          const data = JSON.parse(event.data) as NseStreamPayload;
          handleServerMarketPayload(data);
        } catch {
          // Ignore malformed event
        }
      };
      sse.onerror = () => {
        sse?.close();
        sse = null;
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connectWebSocket, 3000);
        }
      };
    };

    const connectWebSocket = () => {
      if (cancelled) return;
      try {
        const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const socket = new WebSocket(`${wsProto}//${window.location.host}/ws/nse`);
        ws = socket;
        let receivedAny = false;

        socket.onmessage = (event) => {
          if (cancelled) return;
          receivedAny = true;
          try {
            const data = JSON.parse(event.data) as NseStreamPayload;
            handleServerMarketPayload(data);
          } catch {
            // Ignore malformed frame
          }
        };

        socket.onerror = () => {
          socket.close();
        };

        socket.onclose = () => {
          if (cancelled) return;
          ws = null;
          if (!receivedAny) {
            connectSseFallback();
          } else {
            reconnectTimer = window.setTimeout(connectWebSocket, 2000);
          }
        };
      } catch {
        connectSseFallback();
      }
    };

    connectWebSocket();

    const refreshOnVisible = () => {
      if (document.visibilityState === 'visible') {
        fetch('/api/nse/snapshot')
          .then((res) => (res.ok ? res.json() : null))
          .then((data: NseStreamPayload | null) => {
            if (!cancelled && data) handleServerMarketPayload(data);
          })
          .catch(() => {
            // Stream reconnect handles fallback
          });
      }
    };
    document.addEventListener('visibilitychange', refreshOnVisible);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', refreshOnVisible);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
      sse?.close();
    };
  }, [feedLive, handleServerMarketPayload]);

  // Automatic silent app-version upgrade check when new build goes live
  const initialBuildIdRef = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    const checkVersion = async () => {
      try {
        const res = await fetch('/api/app/version', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; buildId?: string };
        if (!active || !data?.buildId) return;
        if (initialBuildIdRef.current === null) {
          initialBuildIdRef.current = data.buildId;
          return;
        }
        if (initialBuildIdRef.current !== data.buildId) {
          initialBuildIdRef.current = data.buildId;
          window.location.reload();
        }
      } catch {
        // Ignore transient offline error
      }
    };
    void checkVersion();
    const timer = window.setInterval(() => {
      void checkVersion();
    }, 60_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') void checkVersion();
    };
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  const handleManualNseSync = async () => {
    if (syncingNse) return;
    setSyncingNse(true);
    try {
      const res = await fetch('/api/nse/sync', { method: 'POST' });
      if (!res.ok) throw new Error('Sync request failed');
      const data = (await res.json()) as NseStreamPayload & { ok?: boolean; synced?: number };
      handleServerMarketPayload(data);
      showToast(
        data.ok ? 'success' : 'error',
        data.ok
          ? `NSE Live Server synced ${data.synced ?? 0} instruments.`
          : 'NSE upstream unreachable; using cached server feed.'
      );
    } catch {
      showToast('error', 'Unable to reach NSE server.');
    } finally {
      setSyncingNse(false);
    }
  };

  const activeStock = useMemo(
    () => stocks.find((s) => s.symbol === selectedSymbol) ?? stocks[0],
    [stocks, selectedSymbol]
  );

  const displayLtp = roundTick(
    activeStock.ltp + (exchange === 'BSE' ? activeStock.bseOffset : 0)
  );
  const displayPrevClose = roundTick(
    activeStock.prevClose + (exchange === 'BSE' ? activeStock.bseOffset : 0)
  );
  const priceChange = displayLtp - displayPrevClose;
  const priceChangePct = (priceChange / displayPrevClose) * 100;
  const isUp = priceChange >= 0;

  const handleSelectStock = (symbol: string, targetExchange?: 'NSE' | 'BSE') => {
    setSelectedSymbol(symbol);
    if (targetExchange) {
      setExchange(targetExchange);
    }
    setPickedPrice(null);
    setMobileTerminalPane('chart');
    setNav('terminal');
  };

  const handleSelectLiveResult = useCallback(
    async (result: LiveSearchResult) => {
      try {
        const res = await fetch('/api/nse/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            yahooSymbol: result.yahooSymbol,
            symbol: result.symbol,
            name: result.name,
            exchange: result.exchange,
            sector: result.sector,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          stock?: StockQuote;
          exchange?: 'NSE' | 'BSE';
        };
        if (!res.ok || !data.ok || !data.stock) {
          showToast('error', data.error || `Unable to load live quote for ${result.symbol}.`);
          return;
        }
        const loadedStock = data.stock;
        setStocks((prev) => {
          const idx = prev.findIndex((s) => s.symbol === loadedStock.symbol);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = loadedStock;
            return copy;
          }
          return [loadedStock, ...prev];
        });
        setSelectedSymbol(loadedStock.symbol);
        setExchange(data.exchange ?? result.exchange);
        setPickedPrice(null);
        setMobileTerminalPane('chart');
        setNav('terminal');
      } catch {
        showToast('error', `Network error loading ${result.symbol}.`);
      }
    },
    [showToast]
  );

  const effectiveUid = clientToken ? null : uid;

  const syncOtpStateToServer = useCallback(
    async (nextState: TradingState): Promise<boolean> => {
      if (!clientToken) return true;
      try {
        const res = await fetch('/api/client/sync-state', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${clientToken}`,
          },
          body: JSON.stringify({
            availableMargin: nextState.account.availableMargin,
            usedMargin: nextState.account.usedMargin,
            watchlist: nextState.account.watchlist,
            holdings: nextState.holdings,
            positions: nextState.positions,
            orders: nextState.orders,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          client?: ServerClientData;
        };
        if (!res.ok || !data.ok || !data.client) {
          showToast('error', data.error || 'Unable to sync order with server.');
          return false;
        }
        setOtpClient(data.client);
        setTradingState(serverClientToTradingState(data.client));
        return true;
      } catch {
        showToast('error', 'Network error syncing client portfolio.');
        return false;
      }
    },
    [clientToken, showToast]
  );

  const handleToggleWatchlist = async (symbol: string) => {
    const next = await toggleWatchlistSymbol(tradingState, symbol, effectiveUid);
    if (clientToken) {
      setTradingState(next);
      void syncOtpStateToServer(next);
    } else if (!effectiveUid) {
      setTradingState(next);
    }
  };

  const handleSubmitOrder = async (input: PlaceOrderInput) => {
    if (otpClient?.status === 'FROZEN') {
      showToast('error', 'Trading is paused: Account frozen by Admin.');
      return;
    }
    const isOptionOrder =
      input.exchange === 'NFO' ||
      input.exchange === 'BFO' ||
      isOptionSymbol(input.symbol);
    if (isOptionOrder && otpClient && !hasFnoIncomeProof(otpClient.kyc)) {
      showToast(
        'error',
        'Options trading locked: Submit ITR or 6-Month Bank Statement first to trade Index or Stock Options.'
      );
      setKycModalMode('income_proof');
      setKycModalOpen(true);
      return;
    }
    const { nextState, result } = await executeTradeOrder(tradingState, input, effectiveUid);
    if (!result.ok) {
      showToast('error', result.message);
      return;
    }
    if (clientToken) {
      const synced = await syncOtpStateToServer(nextState);
      if (synced) showToast('success', result.message);
    } else {
      if (!effectiveUid) setTradingState(nextState);
      showToast('success', result.message);
    }
  };

  const handleCancelOrder = async (order: OrderRecord) => {
    const next = await cancelOpenOrder(tradingState, order, effectiveUid);
    if (clientToken) {
      const synced = await syncOtpStateToServer(next);
      if (synced) {
        showToast('success', `Cancelled ${order.side} ${order.quantity} ${order.symbol} order.`);
      }
    } else {
      if (!effectiveUid) setTradingState(next);
      showToast('success', `Cancelled ${order.side} ${order.quantity} ${order.symbol} order.`);
    }
  };

  const handleModifyOrder = async (order: OrderRecord, price: number, qty: number) => {
    const { nextState, ok, message } = await modifyOpenOrder(
      tradingState,
      order,
      price,
      qty,
      effectiveUid
    );
    if (!ok) {
      showToast('error', message);
      return;
    }
    if (clientToken) {
      const synced = await syncOtpStateToServer(nextState);
      if (synced) showToast('success', message);
    } else {
      if (!effectiveUid) setTradingState(nextState);
      showToast('success', message);
    }
  };

  const handleSquareOffPosition = async (pos: Position, ltp: number) => {
    if (otpClient?.status === 'FROZEN') {
      showToast('error', 'Trading is paused: Account frozen by Admin.');
      return;
    }
    const oppositeSide = pos.side === 'BUY' ? 'SELL' : 'BUY';
    const { nextState, result } = await executeTradeOrder(
      tradingState,
      {
        symbol: pos.symbol,
        exchange: pos.exchange,
        side: oppositeSide,
        orderType: 'MARKET',
        product: pos.product,
        quantity: pos.quantity,
        limitPrice: ltp,
        triggerPrice: 0,
        marketLtp: ltp,
      },
      effectiveUid
    );
    if (!result.ok) {
      showToast('error', result.message);
      return;
    }
    if (clientToken) {
      const synced = await syncOtpStateToServer(nextState);
      if (synced) showToast('success', result.message);
    } else {
      if (!effectiveUid) setTradingState(nextState);
      showToast('success', result.message);
    }
  };

  const handleFundTransfer = async (
    type: 'DEPOSIT' | 'WITHDRAW',
    amount: number,
    method: 'UPI' | 'NETBANKING' | 'IMPS'
  ) => {
    if (clientToken) {
      try {
        const res = await fetch('/api/client/funds', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${clientToken}`,
          },
          body: JSON.stringify({ type, amount, method }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          message?: string;
          client?: ServerClientData;
        };
        if (!res.ok || !data.ok || !data.client) {
          showToast('error', data.error || 'Fund transfer failed.');
          return;
        }
        setOtpClient(data.client);
        setTradingState(serverClientToTradingState(data.client));
        showToast('success', data.message || 'Wallet updated.');
      } catch {
        showToast('error', 'Network error processing fund transfer.');
      }
      return;
    }

    const { nextState, ok, message } = await processFundTransfer(
      tradingState,
      type,
      amount,
      method,
      effectiveUid
    );
    if (!effectiveUid) setTradingState(nextState);
    showToast(ok ? 'success' : 'error', message);
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setClientToken(null);
      setOtpClient(null);
      showToast('success', 'Signed in. Cloud portfolio sync enabled.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('success', 'Signed out. Switched to Demo Account.');
  };

  const handleOtpAuthenticated = (token: string, client: ServerClientData) => {
    setClientToken(token);
    setOtpClient(client);
    setTradingState(serverClientToTradingState(client));
    setInvitePreview(null);
    if (client.kyc?.status === 'APPROVED') {
      showToast('success', `Welcome ${client.name}. Your Angel 0ne trading account is open.`);
    } else if (client.kyc?.status === 'PENDING') {
      showToast('success', `OTP verified, ${client.name}. Checking your KYC verification status.`);
    } else {
      showToast('success', `Mobile & Email verified, ${client.name}. Please complete KYC to open your account.`);
    }
  };

  const handleOtpSignOut = () => {
    setClientToken(null);
    setOtpClient(null);
    setTradingState(loadDemoState());
    showToast('success', 'Signed out of client account.');
  };

  const openOrderCount = tradingState.orders.filter((o) => o.status === 'OPEN').length;
  const marketSessionLabel =
    serverStatus?.marketSession === 'OPEN'
      ? 'NSE Open'
      : serverStatus?.marketSession === 'PRE_OPEN'
      ? 'NSE Pre-Open'
      : 'NSE After-Hours';

  const isClientView = isStrictClientRoute || Boolean(otpClient);
  const showAdminHomeControls = Boolean(adminToken) && !isClientView;

  const navItems = useMemo(() => {
    const base: Array<{ id: NavSection; label: string }> = [
      { id: 'home', label: 'Home' },
      { id: 'terminal', label: 'Watchlist' },
      { id: 'portfolio', label: 'Portfolio' },
      { id: 'orders', label: openOrderCount > 0 ? `Orders (${openOrderCount})` : 'Orders' },
      { id: 'account', label: 'Account' },
    ];
    if (!isClientView) {
      base.push({ id: 'admin', label: 'Admin' });
    }
    return base;
  }, [openOrderCount, isClientView]);

  const handleSelectCategory = (cat: HomeCategory) => {
    setHomeCategory(cat);
    setNav('home');
  };

  const handleOpenOptionsIndex = (indexSymbol: IndexOptionKey) => {
    setOptionsInitialIndex(indexSymbol);
    setOptionsInitialStrike(null);
    setHomeCategory('fno');
    setNav('options');
  };

  const handleOpenOptionsContract = (
    indexSymbol: IndexOptionKey,
    strike: number,
    optionType: OptionType
  ) => {
    setOptionsInitialIndex(indexSymbol);
    setOptionsInitialStrike(strike);
    setOptionsInitialType(optionType);
    setHomeCategory('fno');
    setNav('options');
  };

  const handleScrollToProducts = () => {
    setHomeCategory('stocks');
    setNav('home');
    window.setTimeout(() => {
      document.getElementById('home-products-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const profileShortName = otpClient?.name
    ? otpClient.name.trim().split(/\s+/)[0]
    : user?.displayName
    ? user.displayName.trim().split(/\s+/)[0]
    : 'Profile';

  const profileInitials = otpClient?.name
    ? otpClient.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('')
    : null;

  const toastBanner = toast ? (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2.5 text-xs font-medium ${
        toast.kind === 'success'
          ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800 text-slate-900 dark:text-slate-100'
          : 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
      }`}
    >
      {toast.kind === 'success' ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
      )}
      <span>{toast.text}</span>
    </div>
  ) : null;

  // Dedicated Admin login gate when visiting /admin or clicking Admin Server Login on root /
  if ((isAdminRoute || (showAdminGate && !isStrictClientRoute)) && !adminToken) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-8 flex flex-col items-center justify-center gap-4">
        <div className="w-full max-w-md space-y-3">
          <div className="flex items-center justify-between">
            <BrandLogo />
            {!isAdminRoute && (
              <button
                type="button"
                onClick={() => setShowAdminGate(false)}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#194BFF] underline cursor-pointer"
              >
                ← Back to Client Login
              </button>
            )}
          </div>
          <AdminServerView
            adminToken={adminToken}
            onAdminTokenChange={(nextToken) => {
              setAdminToken(nextToken);
              if (nextToken) {
                setShowAdminGate(false);
                setNav('admin');
              }
            }}
            onShowToast={showToast}
          />
        </div>
        {toastBanner}
      </div>
    );
  }

  // Default public link (/) & simple client link (/client, ?login=otp, ?invite=CODE):
  // Enforce Mobile + Email OTP Login -> KYC Submission -> Admin Verification before opening trading account
  const clientOnboardingGateActive =
    !isAdminRoute && (!adminToken || isStrictClientRoute) && (!user || isStrictClientRoute);

  if (clientOnboardingGateActive && !otpClient) {
    return (
      <>
        <OtpLoginModal
          isOpen={true}
          onClose={() => {}}
          lockMode={true}
          initialInvite={invitePreview}
          onAuthenticated={handleOtpAuthenticated}
          onOpenAdminMode={!isStrictClientRoute ? () => setShowAdminGate(true) : undefined}
        />
        {toastBanner}
      </>
    );
  }

  if (clientOnboardingGateActive && otpClient && otpClient.kyc?.status !== 'APPROVED') {
    return (
      <>
        <KycModal
          isOpen={true}
          onClose={() => {}}
          lockMode={true}
          clientToken={clientToken}
          client={otpClient}
          onKycUpdated={(updated) => {
            setOtpClient(updated);
            setTradingState(serverClientToTradingState(updated));
          }}
          onOpenOtpLogin={handleOtpSignOut}
          onRefreshStatus={refreshClientMe}
          onLogout={handleOtpSignOut}
        />
        {toastBanner}
      </>
    );
  }

  const categoryTabs: Array<{ id: HomeCategory; label: string; promo?: string }> = [
    { id: 'stocks', label: 'Stocks' },
    { id: 'fno', label: 'F&O' },
    { id: 'mutual_funds', label: 'Mutual Funds', promo: '₹10' },
    { id: 'commodity', label: 'Commodity' },
    { id: 'fd', label: 'FD' },
  ];

  const activeCategoryTab: HomeCategory =
    nav === 'options' ? 'fno' : nav === 'home' ? homeCategory : 'stocks';

  return (
    <div
      className={
        isClientView
          ? 'min-h-dvh w-full bg-white dark:bg-slate-950 sm:bg-slate-200/70 sm:dark:bg-slate-950 flex flex-col sm:items-center sm:justify-center sm:py-4'
          : 'min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col'
      }
    >
      <div
        className={
          isClientView
            ? 'w-full flex-1 sm:flex-initial sm:w-[430px] sm:h-[844px] sm:max-h-[92dvh] sm:rounded-[28px] sm:border sm:border-slate-200 sm:dark:border-slate-800 sm:shadow-2xl bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col sm:overflow-hidden relative'
            : 'flex-1 flex flex-col'
        }
      >
      {/* Top Bar: Products / Brand + Live Search Bar + Client Profile */}
      <header
        className={`bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 h-14 flex items-center justify-between sticky top-0 z-30 shrink-0 ${
          isClientView ? 'px-3 gap-2.5' : 'px-3 sm:px-6 gap-3 sm:gap-5'
        }`}
      >
        {/* Left: Angel One Products icon button + Desktop Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleScrollToProducts}
            aria-label="Products"
            className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-slate-700 dark:text-slate-200 hover:text-[#194BFF] dark:hover:text-sky-400 transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
              <rect
                x="3.5"
                y="3.5"
                width="7"
                height="7"
                rx="1.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <rect
                x="13.5"
                y="3.5"
                width="7"
                height="7"
                rx="1.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <circle cx="7" cy="17" r="3.4" fill="#194BFF" />
              <rect
                x="13.5"
                y="13.5"
                width="7"
                height="7"
                rx="1.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              />
            </svg>
            <span className={`text-[10px] font-medium leading-none mt-0.5 ${isClientView ? '' : 'lg:hidden'}`}>
              Products
            </span>
          </button>

          {!isClientView && (
            <button
              type="button"
              onClick={() => handleSelectCategory('stocks')}
              aria-label="Angel 0ne Home"
              className="hidden md:inline-flex items-center shrink-0 cursor-pointer"
            >
              <BrandLogo />
            </button>
          )}
        </div>

        {/* Center: Live Search Bar at top of screen */}
        <div className="flex-1 max-w-xl min-w-0">
          <GlobalSearchBar
            stocks={stocks}
            placeholder={
              activeCategoryTab === 'fno'
                ? 'Search for Reliance, Tata'
                : 'Search for Nifty, Banknifty'
            }
            onSelectStock={handleSelectStock}
            onSelectLiveResult={handleSelectLiveResult}
            onOpenOptionsIndex={handleOpenOptionsIndex}
          />
        </div>

        {/* Right: Desktop Nav (Admin/Desktop only) + Theme Toggle + Client Profile Logo */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {!isClientView && (
            <>
              <nav className="hidden lg:flex items-center gap-4 text-xs font-medium">
                {navItems.map((item) => {
                  const active = nav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'home') setHomeCategory('stocks');
                        setNav(item.id);
                      }}
                      className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#194BFF] dark:border-sky-400 text-slate-900 dark:text-slate-100 font-semibold'
                          : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                aria-label="Toggle color theme"
                className="hidden sm:inline-flex p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setNav('account')}
            aria-label="Client Profile and Funds"
            className={`relative flex flex-col items-center justify-center min-w-[44px] min-h-[44px] transition-colors cursor-pointer ${
              isClientView
                ? nav === 'account'
                  ? 'text-[#194BFF] dark:text-sky-400'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl'
                : `lg:flex-row lg:gap-2 lg:px-3 lg:py-1.5 lg:rounded-xl lg:border ${
                    nav === 'account'
                      ? 'lg:border-[#194BFF] lg:bg-blue-50/60 dark:lg:bg-sky-950/40 text-[#194BFF] dark:text-sky-400'
                      : 'lg:border-slate-200 lg:dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`
            }`}
          >
            {profileInitials ? (
              <span className="w-7 h-7 rounded-full bg-[#194BFF] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {profileInitials}
              </span>
            ) : (
              <span className="relative inline-flex items-center justify-center">
                <svg viewBox="0 0 26 26" className="w-6 h-6 text-[#194BFF] dark:text-sky-400" aria-hidden="true">
                  <circle cx="13" cy="13" r="10.2" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.28" />
                  <circle cx="13" cy="10" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M6.8 20.5a6.5 6.5 0 0 1 12.4 0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900"
                  aria-hidden="true"
                />
              </span>
            )}
            <span
              className={`text-[10px] font-medium text-slate-700 dark:text-slate-200 leading-none mt-0.5 whitespace-nowrap max-w-[68px] truncate ${
                isClientView ? '' : 'lg:text-xs lg:mt-0'
              }`}
            >
              {profileShortName}
            </span>
          </button>
        </div>
      </header>

      {/* Category Tabs: Stocks | F&O | Mutual Funds | Commodity | FD */}
      {(nav === 'home' || nav === 'options') && (
        <div className={`bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 ${isClientView ? 'px-2' : 'px-2 sm:px-6'}`}>
          <div
            className={`max-w-[1440px] mx-auto flex items-center justify-between overflow-x-auto no-scrollbar ${
              isClientView ? '' : 'sm:justify-start sm:gap-8'
            }`}
          >
            {categoryTabs.map((tab) => {
              const active = activeCategoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectCategory(tab.id)}
                  className={`relative pt-3.5 pb-2.5 px-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#194BFF] dark:border-sky-400 text-[#194BFF] dark:text-sky-400 font-semibold'
                      : 'border-transparent text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.promo && (
                    <span className="absolute top-0.5 right-0 px-1.5 py-0.2 bg-rose-600 text-white text-[9px] font-bold rounded-full leading-tight">
                      {tab.promo}
                    </span>
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Workspace Market Index Strip (NIFTY Expiry Tue, SENSEX Expiry Thu, BANKNIFTY) & Admin-Only Server Controls */}
      <div className={`bg-white/95 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 py-2 shrink-0 ${isClientView ? 'px-3' : 'px-3 sm:px-6'}`}>
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar font-mono tabular-nums">
            {indices.map((idx) => {
              const diff = idx.value - idx.prevClose;
              const pct = (diff / idx.prevClose) * 100;
              const up = diff >= 0;
              const shortLabel =
                idx.id === 'NIFTY50'
                  ? 'NIFTY'
                  : idx.id === 'SENSEX'
                  ? 'SENSEX'
                  : idx.id === 'BANKNIFTY'
                  ? 'BANKNIFTY'
                  : 'INDIA VIX';
              const expiryHint =
                idx.id === 'NIFTY50'
                  ? 'Expiry Tomorrow'
                  : idx.id === 'SENSEX'
                  ? 'Expiry Thu'
                  : null;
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
                  onClick={() => handleOpenOptionsIndex(targetOptionKey)}
                  className="text-left pr-4 border-r border-slate-200/80 dark:border-slate-800 last:border-r-0 whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-[11px] font-sans">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {shortLabel}
                    </span>
                    {expiryHint && (
                      <span
                        className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-medium ${
                          idx.id === 'NIFTY50'
                            ? 'bg-[#e2f4f0] dark:bg-emerald-950/60 text-[#00876b] dark:text-emerald-300'
                            : 'bg-[#eceeff] dark:bg-indigo-950/60 text-[#405be8] dark:text-indigo-300'
                        }`}
                      >
                        {expiryHint}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs mt-0.5">
                    <span
                      className={`font-bold ${
                        up
                          ? 'text-[#009b7c] dark:text-emerald-400'
                          : 'text-[#e24d50] dark:text-rose-400'
                      }`}
                    >
                      {formatNumberIN(idx.value)} {up ? '▲' : '▼'}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {up ? '+' : ''}
                      {diff.toFixed(2)} ({up ? '+' : ''}
                      {pct.toFixed(2)}%)
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0 text-xs overflow-x-auto no-scrollbar">
            {!isClientView && (
              <span className="hidden xl:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {marketSessionLabel}
                {serverStatus?.serverTimeIST ? ` · ${serverStatus.serverTimeIST} IST` : ''}
              </span>
            )}

            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                Offline
              </span>
            )}

            {showAdminHomeControls && (
              <>
                <PWAInstallButton compact />

                {otpClient ? (
                  <button
                    type="button"
                    onClick={() => setKycModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldCheck
                      className={`w-3.5 h-3.5 ${
                        otpClient.kyc?.status === 'APPROVED'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : otpClient.kyc?.status === 'PENDING'
                          ? 'text-amber-500'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    />
                    KYC:{' '}
                    {otpClient.kyc?.status === 'APPROVED'
                      ? 'Verified'
                      : otpClient.kyc?.status === 'PENDING'
                      ? 'Pending'
                      : otpClient.kyc?.status === 'REJECTED'
                      ? 'Action Req'
                      : 'Verify'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOtpModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Phone className="w-3 h-3" />
                    OTP Login / KYC
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleManualNseSync}
                  disabled={syncingNse}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingNse ? 'animate-spin' : ''}`} />
                  Sync NSE
                </button>

                <button
                  type="button"
                  onClick={() => setFeedLive((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {feedLive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {feedLive ? 'Stream On' : 'Paused'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main
        className={
          isClientView
            ? 'flex-1 w-full px-3 py-4 space-y-5 pb-20 sm:pb-5 sm:overflow-y-auto no-scrollbar'
            : 'flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5 pb-20 lg:pb-6'
        }
      >
        {invitePreview && !otpClient && (
          <div className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Welcome to Angel 0ne, {invitePreview.name || 'Trader'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign in with +91 {invitePreview.mobile} · {invitePreview.email} to start live trading.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOtpModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
              >
                Verify OTP & Login
              </button>
            </div>
          </div>
        )}

        {nav === 'home' && (
          <HomeView
            activeCategory={homeCategory}
            onCategoryChange={handleSelectCategory}
            stocks={stocks}
            indices={indices}
            commodities={commodities}
            usdInr={usdInr}
            clientName={otpClient?.name || user?.displayName || tradingState.account.displayName}
            availableMargin={tradingState.account.availableMargin}
            watchlistSymbols={tradingState.account.watchlist}
            holdings={tradingState.holdings}
            positions={tradingState.positions}
            mobileOnly={isClientView}
            onTradeStock={handleSelectStock}
            onViewAllMarkets={(sec) => {
              setMarketsInitialSector(sec || 'ALL');
              setNav('markets');
            }}
            onOpenOptions={() => handleOpenOptionsIndex('NIFTY')}
            onOpenWatchlist={() => {
              setMobileTerminalPane('watchlist');
              setNav('terminal');
            }}
            onOpenPortfolio={() => setNav('portfolio')}
            onOpenOptionsContract={handleOpenOptionsContract}
            onSubmitOrder={handleSubmitOrder}
            onShowToast={showToast}
          />
        )}

        {nav === 'terminal' && (
          <div className={isClientView ? 'space-y-3' : 'space-y-3 lg:space-y-0'}>
            {/* Mobile Watchlist / Chart Switcher */}
            <div
              className={`${
                isClientView ? '' : 'lg:hidden'
              } grid grid-cols-2 gap-1.5 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl`}
            >
              <button
                type="button"
                onClick={() => setMobileTerminalPane('watchlist')}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  mobileTerminalPane === 'watchlist'
                    ? 'bg-[#194BFF] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Watchlist ({tradingState.account.watchlist.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileTerminalPane('chart')}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  mobileTerminalPane === 'chart'
                    ? 'bg-[#194BFF] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {activeStock.symbol} · {formatINR(displayLtp)}
              </button>
            </div>

            <div className={`grid grid-cols-1 ${isClientView ? 'gap-4' : 'lg:grid-cols-12 gap-5 items-start'}`}>
              {/* Left Rail: Watchlist & Search */}
              <div
                className={`${isClientView ? '' : 'lg:col-span-3'} ${
                  mobileTerminalPane === 'chart' ? (isClientView ? 'hidden' : 'hidden lg:block') : ''
                }`}
              >
                <WatchlistSidebar
                  stocks={stocks}
                  watchlist={tradingState.account.watchlist}
                  selectedSymbol={activeStock.symbol}
                  activeExchange={exchange}
                  onSelectSymbol={(sym, ex) => {
                    setSelectedSymbol(sym);
                    if (ex) setExchange(ex);
                    setPickedPrice(null);
                    setMobileTerminalPane('chart');
                  }}
                  onSelectLiveResult={handleSelectLiveResult}
                  onToggleWatchlist={handleToggleWatchlist}
                />
              </div>

              {/* Center Stage: Quote Header + Chart + Market Depth */}
              <div
                className={`${isClientView ? '' : 'lg:col-span-6'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-5 ${
                  mobileTerminalPane === 'watchlist' ? (isClientView ? 'hidden' : 'hidden lg:block') : ''
                }`}
              >
                {/* Stock Quote Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2.5">
                      <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {activeStock.symbol}
                      </h1>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {exchange} <span aria-hidden="true">·</span> {activeStock.sector}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{activeStock.name}</p>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {formatINR(displayLtp)}
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isUp ? '+' : ''}
                      {priceChange.toFixed(2)} ({isUp ? '+' : ''}
                      {priceChangePct.toFixed(2)}%) today
                    </div>
                  </div>
                </div>

              {/* Interactive Candlestick / Area Chart */}
              <PriceChart stock={activeStock} exchange={exchange} />

              {/* Market Depth & Session Fundamentals */}
              <MarketDepthPanel
                stock={activeStock}
                exchange={exchange}
                onPickPrice={(p) => setPickedPrice(p)}
              />
            </div>

            {/* Right Rail: Order Execution Pad */}
            <div
              className={`${isClientView ? '' : 'lg:col-span-3 lg:sticky lg:top-20'} ${
                mobileTerminalPane === 'watchlist' ? (isClientView ? 'hidden' : 'hidden lg:block') : ''
              }`}
            >
              <OrderPad
                stock={activeStock}
                exchange={exchange}
                onExchangeChange={setExchange}
                availableMargin={tradingState.account.availableMargin}
                holdings={tradingState.holdings}
                positions={tradingState.positions}
                pickedPrice={pickedPrice}
                onSubmitOrder={handleSubmitOrder}
                onOpenFunds={() => setAccountModalOpen(true)}
              />
            </div>
            </div>
          </div>
        )}

        {nav === 'options' && (
          <OptionChainView
            indices={indices}
            initialIndexKey={optionsInitialIndex}
            initialStrike={optionsInitialStrike}
            initialOptionType={optionsInitialType}
            availableMargin={tradingState.account.availableMargin}
            positions={tradingState.positions}
            fnoLocked={Boolean(otpClient && !hasFnoIncomeProof(otpClient.kyc))}
            onOpenIncomeProof={() => {
              setKycModalMode('income_proof');
              setKycModalOpen(true);
            }}
            onSubmitOrder={handleSubmitOrder}
            onOpenFunds={() => setAccountModalOpen(true)}
          />
        )}

        {nav === 'markets' && (
          <MarketsView
            indices={indices}
            stocks={stocks}
            initialSector={marketsInitialSector}
            mobileOnly={isClientView}
            onTradeStock={handleSelectStock}
            onSelectLiveResult={handleSelectLiveResult}
          />
        )}

        {nav === 'portfolio' && (
          <PortfolioView
            holdings={tradingState.holdings}
            positions={tradingState.positions}
            stocks={stocks}
            indices={indices}
            mobileOnly={isClientView}
            onTradeStock={handleSelectStock}
            onTradeOptions={() => setNav('options')}
            onSquareOffPosition={handleSquareOffPosition}
          />
        )}

        {nav === 'orders' && (
          <OrdersFundsView
            orders={tradingState.orders}
            transactions={tradingState.transactions}
            availableMargin={tradingState.account.availableMargin}
            usedMargin={tradingState.account.usedMargin}
            stocks={stocks}
            indices={indices}
            mobileOnly={isClientView}
            onCancelOrder={handleCancelOrder}
            onModifyOrder={handleModifyOrder}
            onFundTransfer={handleFundTransfer}
          />
        )}

        {nav === 'account' && (
          <AccountView
            user={user}
            otpClient={otpClient}
            displayName={tradingState.account.displayName}
            availableMargin={tradingState.account.availableMargin}
            usedMargin={tradingState.account.usedMargin}
            transactions={tradingState.transactions}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((v) => !v)}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onOpenOtpLogin={() => setOtpModalOpen(true)}
            onOpenKyc={() => setKycModalOpen(true)}
            onOtpSignOut={handleOtpSignOut}
            onFundTransfer={handleFundTransfer}
            onResetDemo={async () => {
              const fresh = await resetDemoAccount();
              setTradingState(fresh);
              showToast('success', 'Demo portfolio reset to ₹5,00,000 capital.');
            }}
            onOpenHistory={() => setNav('history')}
            onOpenOrders={() => setNav('orders')}
            onOpenPortfolio={() => setNav('portfolio')}
            onOpenAdmin={!isClientView ? () => setNav('admin') : undefined}
          />
        )}

        {nav === 'history' && (
          <TradeHistoryView
            orders={tradingState.orders}
            positions={tradingState.positions}
            mobileOnly={isClientView}
            onTradeStock={handleSelectStock}
            onTradeOptions={() => setNav('options')}
          />
        )}

        {nav === 'admin' && !isClientView && (
          <AdminServerView
            adminToken={adminToken}
            onAdminTokenChange={setAdminToken}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar matching Angel One App */}
      <nav
        aria-label="Bottom Navigation"
        className={`${
          isClientView ? 'fixed sm:static' : 'lg:hidden fixed'
        } bottom-0 left-0 right-0 z-40 shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 h-14 px-1 grid grid-cols-5 items-center`}
      >
        <button
          type="button"
          onClick={() => handleSelectCategory('stocks')}
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            nav === 'home'
              ? 'text-[#194BFF] dark:text-sky-400 font-semibold'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {nav === 'home' ? (
            <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
              <path
                d="M12 3.2L4.2 9.4a1.5 1.5 0 0 0-.5 1.2v8.2A1.7 1.7 0 0 0 5.4 20.5h13.2a1.7 1.7 0 0 0 1.7-1.7v-8.2a1.5 1.5 0 0 0-.5-1.2L12 3.2z"
                fill="currentColor"
              />
              <circle cx="12" cy="14" r="1.8" className="fill-white dark:fill-slate-900" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
              <path
                d="M12 3.8L4.5 9.8v8.9c0 .7.6 1.3 1.3 1.3h12.4c.7 0 1.3-.6 1.3-1.3V9.8L12 3.8z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="14" r="1.4" fill="currentColor" />
            </svg>
          )}
          <span className="text-[10px] tracking-tight mt-0.5 uppercase">Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileTerminalPane('watchlist');
            setNav('terminal');
          }}
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            nav === 'terminal' || nav === 'markets'
              ? 'text-[#194BFF] dark:text-sky-400 font-semibold'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <rect
              x="3.8"
              y="3.8"
              width="16.4"
              height="16.4"
              rx="3.2"
              fill={nav === 'terminal' || nav === 'markets' ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <path
              d="M12 7.5l1.35 2.75 3.05.45-2.2 2.15.52 3.02L12 14.44l-2.72 1.43.52-3.02-2.2-2.15 3.05-.45L12 7.5z"
              fill="none"
              stroke={nav === 'terminal' || nav === 'markets' ? '#FFFFFF' : 'currentColor'}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[10px] tracking-tight mt-0.5 uppercase">Watchlist</span>
        </button>

        <button
          type="button"
          onClick={() => setNav('portfolio')}
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            nav === 'portfolio'
              ? 'text-[#194BFF] dark:text-sky-400 font-semibold'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <path
              d="M3.5 6.8A1.8 1.8 0 0 1 5.3 5h4.1l1.7 2h7.6a1.8 1.8 0 0 1 1.8 1.8v8.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8V6.8z"
              fill={nav === 'portfolio' ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path
              d="M8.5 13h7"
              stroke={nav === 'portfolio' ? '#FFFFFF' : 'currentColor'}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[10px] tracking-tight mt-0.5 uppercase">Portfolio</span>
        </button>

        <button
          type="button"
          onClick={() => setNav('orders')}
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer relative ${
            nav === 'orders' || nav === 'history'
              ? 'text-[#194BFF] dark:text-sky-400 font-semibold'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <rect
              x="5.5"
              y="4.5"
              width="13"
              height="15.5"
              rx="2.2"
              fill={nav === 'orders' || nav === 'history' ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <path
              d="M9.2 4.5h5.6v1.8a1 1 0 0 1-1 1h-3.6a1 1 0 0 1-1-1V4.5z"
              fill={nav === 'orders' || nav === 'history' ? '#FFFFFF' : 'none'}
              stroke={nav === 'orders' || nav === 'history' ? '#FFFFFF' : 'currentColor'}
              strokeWidth="1.5"
            />
          </svg>
          <span className="text-[10px] tracking-tight mt-0.5 uppercase">Orders</span>
        </button>

        <button
          type="button"
          onClick={() => setNav('account')}
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            nav === 'account'
              ? 'text-[#194BFF] dark:text-sky-400 font-semibold'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <rect
              x="3.5"
              y="5.5"
              width="16.5"
              height="13.5"
              rx="2.4"
              fill={nav === 'account' ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <path
              d="M15.5 10.2h4.8v4h-4.8a1.5 1.5 0 0 1-1.5-1.5v-1a1.5 1.5 0 0 1 1.5-1.5z"
              fill={nav === 'account' ? '#FFFFFF' : 'none'}
              stroke={nav === 'account' ? '#FFFFFF' : 'currentColor'}
              strokeWidth="1.5"
            />
            <text
              x="7.2"
              y="15.2"
              fontSize="8.5"
              fontWeight="700"
              fill={nav === 'account' ? '#FFFFFF' : 'currentColor'}
            >
              ₹
            </text>
          </svg>
          <span className="text-[10px] tracking-tight mt-0.5 uppercase">Account</span>
        </button>
      </nav>

      {/* Account & Margin Modal */}
      <AccountFundsModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        user={user}
        otpClient={otpClient}
        displayName={tradingState.account.displayName}
        availableMargin={tradingState.account.availableMargin}
        usedMargin={tradingState.account.usedMargin}
        transactions={tradingState.transactions}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onOpenOtpLogin={() => setOtpModalOpen(true)}
        onOpenKyc={() => setKycModalOpen(true)}
        onOtpSignOut={handleOtpSignOut}
        onFundTransfer={handleFundTransfer}
        onOpenHistory={() => setNav('history')}
        onOpenAdmin={!isClientView ? () => setNav('admin') : undefined}
        onResetDemo={async () => {
          const fresh = await resetDemoAccount();
          setTradingState(fresh);
          showToast('success', 'Demo portfolio reset to ₹5,00,000 capital.');
        }}
      />

      {/* Client Mobile & Email OTP Login Modal */}
      <OtpLoginModal
        isOpen={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        initialInvite={invitePreview}
        onAuthenticated={handleOtpAuthenticated}
      />

      {/* Client KYC Verification Modal */}
      <KycModal
        isOpen={kycModalOpen}
        onClose={() => {
          setKycModalOpen(false);
          setKycModalMode('full');
        }}
        focusMode={kycModalMode}
        clientToken={clientToken}
        client={otpClient}
        onKycUpdated={(updated) => {
          setOtpClient(updated);
          setTradingState(serverClientToTradingState(updated));
        }}
        onOpenOtpLogin={() => setOtpModalOpen(true)}
      />

      {/* Order Execution Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 sm:bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2.5 text-xs font-medium ${
            toast.kind === 'success'
              ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800 text-slate-900 dark:text-slate-100'
              : 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TradingAppShell />
    </ErrorBoundary>
  );
}
