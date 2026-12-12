import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Moon, Pause, Play, RefreshCw, Sun, CheckCircle2, AlertCircle, ShieldCheck, Phone, WifiOff } from 'lucide-react';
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
  LiveSearchResult,
  MarketIndex,
  NavSection,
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
import { usePWAInstall } from './hooks/usePWAInstall';
import type { PublicInvitePreview, ServerClientData } from './types/clientAdmin';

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
  const [nav, setNav] = useState<NavSection>('terminal');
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
  const [selectedSymbol, setSelectedSymbol] = useState<string>('RELIANCE');
  const [exchange, setExchange] = useState<'NSE' | 'BSE'>('NSE');
  const [pickedPrice, setPickedPrice] = useState<number | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);
  const [otpModalOpen, setOtpModalOpen] = useState<boolean>(false);
  const [kycModalOpen, setKycModalOpen] = useState<boolean>(false);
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

  // Poll server client record while OTP client session is active so Admin KYC/fund changes reflect promptly
  useEffect(() => {
    if (!clientToken) return;
    let active = true;
    const refreshClient = async () => {
      try {
        const res = await fetch('/api/client/me', {
          headers: { Authorization: `Bearer ${clientToken}` },
        });
        if (res.status === 401) {
          if (active) {
            setClientToken(null);
            setOtpClient(null);
            setTradingState(loadDemoState());
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; client?: ServerClientData };
        if (active && data.ok && data.client) {
          setOtpClient(data.client);
          setTradingState(serverClientToTradingState(data.client));
        }
      } catch {
        // Ignore polling blip
      }
    };
    const timer = window.setInterval(() => {
      void refreshClient();
    }, 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [clientToken]);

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

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
      sse?.close();
    };
  }, [feedLive, handleServerMarketPayload]);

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
    showToast('success', `Welcome ${client.name}. Live client account connected.`);
  };

  const handleOtpSignOut = () => {
    setClientToken(null);
    setOtpClient(null);
    setTradingState(loadDemoState());
    showToast('success', 'Signed out of OTP client account.');
  };

  const openOrderCount = tradingState.orders.filter((o) => o.status === 'OPEN').length;
  const marketSessionLabel =
    serverStatus?.marketSession === 'OPEN'
      ? 'NSE Open'
      : serverStatus?.marketSession === 'PRE_OPEN'
      ? 'NSE Pre-Open'
      : 'NSE After-Hours';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-14 flex items-center justify-between gap-8 sticky top-0 z-30">
        {/* Zone 1: Single-line Brand Logo & Wordmark */}
        <button
          type="button"
          onClick={() => setNav('terminal')}
          aria-label="Angel 0ne Home"
          className="shrink-0 cursor-pointer flex items-center"
        >
          <BrandLogo />
        </button>

        {/* Zone 2: Single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium">
          {(
            [
              { id: 'terminal', label: 'Terminal' },
              { id: 'options', label: 'Options' },
              { id: 'markets', label: 'Markets' },
              { id: 'portfolio', label: 'Portfolio' },
              { id: 'orders', label: openOrderCount > 0 ? `Orders (${openOrderCount})` : 'Orders' },
              { id: 'history', label: 'History' },
              { id: 'admin', label: 'Admin' },
            ] as const
          ).map((item) => {
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNav(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-100 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums cursor-pointer"
          >
            {formatINR(tradingState.account.availableMargin, false)} · Funds
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Nav Bar */}
      <div className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around gap-1 overflow-x-auto">
        {(
          [
            { id: 'terminal', label: 'Terminal' },
            { id: 'options', label: 'Options' },
            { id: 'markets', label: 'Markets' },
            { id: 'portfolio', label: 'Portfolio' },
            { id: 'orders', label: 'Orders' },
            { id: 'history', label: 'History' },
            { id: 'admin', label: 'Admin' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setNav(item.id)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              nav === item.id
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Workspace Market Index Strip & NSE Server Controls */}
      <div className="bg-white/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar text-xs font-mono tabular-nums">
            {indices.map((idx) => {
              const diff = idx.value - idx.prevClose;
              const pct = (diff / idx.prevClose) * 100;
              const up = diff >= 0;
              return (
                <button
                  key={idx.id}
                  type="button"
                  onClick={() => setNav('options')}
                  className="flex items-center gap-2 whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <span className="font-sans font-semibold text-slate-700 dark:text-slate-300">
                    {idx.name}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatNumberIN(idx.value)}
                  </span>
                  <span
                    className={
                      up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {up ? '+' : ''}
                    {pct.toFixed(2)}%
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0 text-xs overflow-x-auto no-scrollbar">
            <span className="hidden xl:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {marketSessionLabel}
              {serverStatus?.serverTimeIST ? ` · ${serverStatus.serverTimeIST} IST` : ''}
            </span>

            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                Offline
              </span>
            )}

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

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label="Toggle color theme"
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {invitePreview && !otpClient && (
          <div className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Welcome to Angel 0ne, {invitePreview.name || 'Trader'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Install the app on your device and sign in with +91 {invitePreview.mobile} ·{' '}
                {invitePreview.email} to start live trading & KYC.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PWAInstallButton label="Download App" />
              <button
                type="button"
                onClick={() => setOtpModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
              >
                Verify OTP & Complete KYC
              </button>
            </div>
          </div>
        )}
        {nav === 'terminal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Rail: Watchlist & Search */}
            <div className="lg:col-span-3">
              <WatchlistSidebar
                stocks={stocks}
                watchlist={tradingState.account.watchlist}
                selectedSymbol={activeStock.symbol}
                activeExchange={exchange}
                onSelectSymbol={(sym, ex) => {
                  setSelectedSymbol(sym);
                  if (ex) setExchange(ex);
                  setPickedPrice(null);
                }}
                onSelectLiveResult={handleSelectLiveResult}
                onToggleWatchlist={handleToggleWatchlist}
              />
            </div>

            {/* Center Stage: Quote Header + Chart + Market Depth */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-5">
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
            <div className="lg:col-span-3 lg:sticky lg:top-20">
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
        )}

        {nav === 'options' && (
          <OptionChainView
            indices={indices}
            availableMargin={tradingState.account.availableMargin}
            positions={tradingState.positions}
            onSubmitOrder={handleSubmitOrder}
            onOpenFunds={() => setAccountModalOpen(true)}
          />
        )}

        {nav === 'markets' && (
          <MarketsView
            indices={indices}
            stocks={stocks}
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
            onCancelOrder={handleCancelOrder}
            onModifyOrder={handleModifyOrder}
            onFundTransfer={handleFundTransfer}
          />
        )}

        {nav === 'history' && (
          <TradeHistoryView
            orders={tradingState.orders}
            positions={tradingState.positions}
            onTradeStock={handleSelectStock}
            onTradeOptions={() => setNav('options')}
          />
        )}

        {nav === 'admin' && (
          <AdminServerView
            adminToken={adminToken}
            onAdminTokenChange={setAdminToken}
            onShowToast={showToast}
          />
        )}
      </main>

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
        onClose={() => setKycModalOpen(false)}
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
      )}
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
