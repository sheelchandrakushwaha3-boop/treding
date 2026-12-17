import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_WATCHLIST } from '../data/indianMarket';
import {
  Exchange,
  FundTransaction,
  Holding,
  OrderRecord,
  OrderSide,
  OrderType,
  Position,
  ProductType,
  UserAccount,
} from '../types/trading';

export interface TradingState {
  account: UserAccount;
  holdings: Holding[];
  positions: Position[];
  orders: OrderRecord[];
  transactions: FundTransaction[];
}

export interface PlaceOrderInput {
  symbol: string;
  exchange: Exchange;
  side: OrderSide;
  orderType: OrderType;
  product: ProductType;
  quantity: number;
  limitPrice: number;
  triggerPrice: number;
  marketLtp: number;
}

export interface TradeResult {
  ok: boolean;
  message: string;
  order?: OrderRecord;
}

const DEMO_STORAGE_KEY = 'angel0ne_demo_trading_state_v1';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export function createDemoState(): TradingState {
  const now = Date.now();
  return {
    account: {
      uid: 'demo-trader',
      displayName: 'Demo Trader',
      email: 'demo@angel0ne.in',
      availableMargin: 468420.5,
      usedMargin: 0,
      watchlist: [...DEFAULT_WATCHLIST],
    },
    holdings: [
      {
        symbol: 'RELIANCE',
        exchange: 'NSE',
        quantity: 15,
        avgPrice: 1296.4,
        updatedAtMs: now - 3600_000 * 18,
      },
      {
        symbol: 'HDFCBANK',
        exchange: 'NSE',
        quantity: 8,
        avgPrice: 1748.2,
        updatedAtMs: now - 3600_000 * 42,
      },
      {
        symbol: 'TCS',
        exchange: 'NSE',
        quantity: 3,
        avgPrice: 4110.0,
        updatedAtMs: now - 3600_000 * 65,
      },
    ],
    positions: [],
    orders: [
      {
        id: 'ORD_DEMO_1',
        symbol: 'RELIANCE',
        exchange: 'NSE',
        side: 'BUY',
        orderType: 'MARKET',
        product: 'CNC',
        quantity: 15,
        price: 1296.4,
        triggerPrice: 0,
        executedPrice: 1296.4,
        status: 'EXECUTED',
        createdAtMs: now - 3600_000 * 18,
        updatedAtMs: now - 3600_000 * 18,
      },
      {
        id: 'ORD_DEMO_2',
        symbol: 'HDFCBANK',
        exchange: 'NSE',
        side: 'BUY',
        orderType: 'LIMIT',
        product: 'CNC',
        quantity: 8,
        price: 1748.2,
        triggerPrice: 0,
        executedPrice: 1748.2,
        status: 'EXECUTED',
        createdAtMs: now - 3600_000 * 42,
        updatedAtMs: now - 3600_000 * 42,
      },
    ],
    transactions: [
      {
        id: 'TX_DEMO_1',
        type: 'DEPOSIT',
        amount: 500000,
        method: 'UPI',
        status: 'SUCCESS',
        createdAtMs: now - 3600_000 * 72,
      },
    ],
  };
}

export function loadDemoState(): TradingState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = createDemoState();
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as TradingState;
  } catch {
    return createDemoState();
  }
}

export function saveDemoState(state: TradingState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in private mode
  }
}

export async function ensureFirestoreAccount(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const txId = makeId('TX');
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Trader').slice(0, 100),
        email: (user.email || 'trader@angel0ne.in').slice(0, 150),
        availableMargin: 500000,
        usedMargin: 0,
        watchlist: [...DEFAULT_WATCHLIST],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
        id: txId,
        type: 'DEPOSIT',
        amount: 500000,
        method: 'UPI',
        status: 'SUCCESS',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserTradingState(
  uid: string,
  onUpdate: (partial: Partial<TradingState>) => void
): () => void {
  const unsubUser = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        onUpdate({
          account: {
            uid: String(d.uid),
            displayName: String(d.displayName),
            email: String(d.email),
            availableMargin: Number(d.availableMargin) || 0,
            usedMargin: Number(d.usedMargin) || 0,
            watchlist: Array.isArray(d.watchlist) ? (d.watchlist as string[]) : [...DEFAULT_WATCHLIST],
          },
        });
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
  );

  const unsubHoldings = onSnapshot(
    query(collection(db, 'users', uid, 'holdings'), limit(50)),
    (snap) => {
      const holdings: Holding[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          symbol: String(d.symbol),
          exchange: (d.exchange === 'BSE' ? 'BSE' : 'NSE') as 'NSE' | 'BSE',
          quantity: Number(d.quantity) || 0,
          avgPrice: Number(d.avgPrice) || 0,
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onUpdate({ holdings });
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/holdings`)
  );

  const unsubPositions = onSnapshot(
    query(collection(db, 'users', uid, 'positions'), orderBy('createdAt', 'desc'), limit(50)),
    (snap) => {
      const positions: Position[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id),
          symbol: String(d.symbol),
          exchange: d.exchange as Exchange,
          product: d.product as ProductType,
          side: d.side as OrderSide,
          quantity: Number(d.quantity) || 0,
          avgPrice: Number(d.avgPrice) || 0,
          realizedPnl: Number(d.realizedPnl) || 0,
          status: d.status as 'OPEN' | 'CLOSED',
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onUpdate({ positions });
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/positions`)
  );

  const unsubOrders = onSnapshot(
    query(collection(db, 'users', uid, 'orders'), orderBy('createdAt', 'desc'), limit(50)),
    (snap) => {
      const orders: OrderRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id),
          symbol: String(d.symbol),
          exchange: d.exchange as Exchange,
          side: d.side as OrderSide,
          orderType: d.orderType as OrderType,
          product: d.product as ProductType,
          quantity: Number(d.quantity) || 0,
          price: Number(d.price) || 0,
          triggerPrice: Number(d.triggerPrice) || 0,
          executedPrice: Number(d.executedPrice) || 0,
          status: d.status as OrderRecord['status'],
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onUpdate({ orders });
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/orders`)
  );

  const unsubTx = onSnapshot(
    query(collection(db, 'users', uid, 'transactions'), orderBy('createdAt', 'desc'), limit(50)),
    (snap) => {
      const transactions: FundTransaction[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id),
          type: d.type as 'DEPOSIT' | 'WITHDRAW',
          amount: Number(d.amount) || 0,
          method: d.method as 'UPI' | 'NETBANKING' | 'IMPS',
          status: 'SUCCESS',
          createdAtMs: toMillis(d.createdAt),
        };
      });
      onUpdate({ transactions });
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`)
  );

  return () => {
    unsubUser();
    unsubHoldings();
    unsubPositions();
    unsubOrders();
    unsubTx();
  };
}

export function calculateRequiredMargin(
  side: OrderSide,
  product: ProductType,
  qty: number,
  price: number,
  existingHoldings: Holding[],
  existingPositions: Position[],
  symbol: string,
  exchange?: Exchange
): number {
  const gross = qty * price;
  const isFno =
    exchange === 'NFO' || exchange === 'BFO' || exchange === 'MCX' || product === 'NRML';

  if (isFno) {
    const openPos = existingPositions.find(
      (p) => p.symbol === symbol && (p.product === product || p.exchange === exchange) && p.status === 'OPEN'
    );
    const uncoveredQty =
      openPos && openPos.side !== side ? Math.max(0, qty - openPos.quantity) : qty;

    if (uncoveredQty === 0) return 0;

    if (side === 'BUY') {
      // Option Buying requires 100% of premium upfront
      return round2(uncoveredQty * price);
    }
    // Option Selling (Writing): SPAN + Exposure margin (~₹1,500 per share/unit equivalent scaled by product)
    const lotMarginFactor = product === 'MIS' ? 0.55 : 1.0;
    const perUnitMargin = Math.max(price * 2.5, 950) * lotMarginFactor;
    return round2(uncoveredQty * perUnitMargin);
  }

  if (product === 'CNC') {
    if (side === 'BUY') return round2(gross);
    return 0; // Selling existing CNC holdings requires shares, not cash margin
  }
  // Intraday MIS: 5x leverage -> 20% margin
  const openPos = existingPositions.find(
    (p) => p.symbol === symbol && p.product === 'MIS' && p.status === 'OPEN'
  );
  if (openPos && openPos.side !== side) {
    // Closing or reducing existing MIS position requires no additional margin for the covered portion
    const excessQty = Math.max(0, qty - openPos.quantity);
    return round2(excessQty * price * 0.2);
  }
  return round2(gross * 0.2);
}

export function isOrderImmediatelyExecutable(input: PlaceOrderInput): boolean {
  if (input.orderType === 'MARKET') return true;
  if (input.orderType === 'LIMIT') {
    if (input.side === 'BUY') return input.limitPrice >= input.marketLtp;
    return input.limitPrice <= input.marketLtp;
  }
  if (input.orderType === 'SL') {
    if (input.side === 'BUY') return input.marketLtp >= input.triggerPrice;
    return input.marketLtp <= input.triggerPrice;
  }
  return false;
}

export async function executeTradeOrder(
  state: TradingState,
  input: PlaceOrderInput,
  uid: string | null
): Promise<{ nextState: TradingState; result: TradeResult }> {
  const qty = Math.floor(input.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { nextState: state, result: { ok: false, message: 'Enter a valid quantity of at least 1.' } };
  }

  const refPrice = input.orderType === 'MARKET' ? input.marketLtp : input.limitPrice;
  if (!Number.isFinite(refPrice) || refPrice <= 0) {
    return { nextState: state, result: { ok: false, message: 'Enter a valid positive price.' } };
  }

  if (input.orderType === 'SL' && (!Number.isFinite(input.triggerPrice) || input.triggerPrice <= 0)) {
    return { nextState: state, result: { ok: false, message: 'Enter a valid trigger price for Stop Loss order.' } };
  }

  const isFno =
    input.exchange === 'NFO' ||
    input.exchange === 'BFO' ||
    input.exchange === 'MCX' ||
    input.product === 'NRML';

  // Validate CNC SELL holdings (equity delivery only)
  const existingHolding = state.holdings.find((h) => h.symbol === input.symbol);
  if (!isFno && input.product === 'CNC' && input.side === 'SELL') {
    const heldQty = existingHolding?.quantity || 0;
    if (heldQty < qty) {
      return {
        nextState: state,
        result: {
          ok: false,
          message: `Insufficient ${input.symbol} delivery holdings (${heldQty} held). Switch to Intraday (MIS) to short sell.`,
        },
      };
    }
  }

  const requiredMargin = calculateRequiredMargin(
    input.side,
    input.product,
    qty,
    refPrice,
    state.holdings,
    state.positions,
    input.symbol,
    input.exchange
  );

  if (requiredMargin > state.account.availableMargin) {
    return {
      nextState: state,
      result: {
        ok: false,
        message: `Insufficient margin. Required ₹${requiredMargin.toLocaleString('en-IN')}, available ₹${state.account.availableMargin.toLocaleString('en-IN')}.`,
      },
    };
  }

  const now = Date.now();
  const orderId = makeId('ORD');
  const shouldExecuteNow = isOrderImmediatelyExecutable(input);
  const execPrice =
    input.orderType === 'MARKET'
      ? input.marketLtp
      : input.side === 'BUY'
      ? Math.min(input.marketLtp, input.limitPrice)
      : Math.max(input.marketLtp, input.limitPrice);

  const newOrder: OrderRecord = {
    id: orderId,
    symbol: input.symbol,
    exchange: input.exchange,
    side: input.side,
    orderType: input.orderType,
    product: input.product,
    quantity: qty,
    price: round2(refPrice),
    triggerPrice: input.orderType === 'SL' ? round2(input.triggerPrice) : 0,
    executedPrice: shouldExecuteNow ? round2(execPrice) : 0,
    status: shouldExecuteNow ? 'EXECUTED' : 'OPEN',
    createdAtMs: now,
    updatedAtMs: now,
  };

  let nextAvailable = state.account.availableMargin;
  let nextUsed = state.account.usedMargin;
  let nextHoldings = [...state.holdings];
  let nextPositions = [...state.positions];

  const batch = uid ? writeBatch(db) : null;

  if (batch && uid) {
    batch.set(doc(db, 'users', uid, 'orders', orderId), {
      id: orderId,
      symbol: newOrder.symbol,
      exchange: newOrder.exchange,
      side: newOrder.side,
      orderType: newOrder.orderType,
      product: newOrder.product,
      quantity: newOrder.quantity,
      price: newOrder.price,
      triggerPrice: newOrder.triggerPrice,
      executedPrice: newOrder.executedPrice,
      status: newOrder.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!shouldExecuteNow) {
    // Open LIMIT / SL order blocks required margin
    nextAvailable = round2(Math.max(0, nextAvailable - requiredMargin));
    nextUsed = round2(nextUsed + requiredMargin);
  } else {
    // Immediate execution
    if (!isFno && input.product === 'CNC') {
      if (input.side === 'BUY') {
        const tradeCost = round2(qty * execPrice);
        nextAvailable = round2(Math.max(0, nextAvailable - tradeCost));
        if (existingHolding) {
          const totalQty = existingHolding.quantity + qty;
          const newAvg = round2(
            (existingHolding.quantity * existingHolding.avgPrice + qty * execPrice) / totalQty
          );
          const updated: Holding = {
            ...existingHolding,
            quantity: totalQty,
            avgPrice: newAvg,
            updatedAtMs: now,
          };
          nextHoldings = nextHoldings.map((h) => (h.symbol === input.symbol ? updated : h));
          if (batch && uid) {
            batch.update(doc(db, 'users', uid, 'holdings', input.symbol), {
              quantity: totalQty,
              avgPrice: newAvg,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const created: Holding = {
            symbol: input.symbol,
            exchange: input.exchange === 'BSE' ? 'BSE' : 'NSE',
            quantity: qty,
            avgPrice: round2(execPrice),
            updatedAtMs: now,
          };
          nextHoldings.unshift(created);
          if (batch && uid) {
            batch.set(doc(db, 'users', uid, 'holdings', input.symbol), {
              symbol: created.symbol,
              exchange: created.exchange,
              quantity: created.quantity,
              avgPrice: created.avgPrice,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } else if (existingHolding) {
        // CNC SELL
        const proceeds = round2(qty * execPrice);
        nextAvailable = round2(nextAvailable + proceeds);
        const remQty = existingHolding.quantity - qty;
        if (remQty <= 0) {
          nextHoldings = nextHoldings.filter((h) => h.symbol !== input.symbol);
          if (batch && uid) {
            batch.delete(doc(db, 'users', uid, 'holdings', input.symbol));
          }
        } else {
          nextHoldings = nextHoldings.map((h) =>
            h.symbol === input.symbol ? { ...h, quantity: remQty, updatedAtMs: now } : h
          );
          if (batch && uid) {
            batch.update(doc(db, 'users', uid, 'holdings', input.symbol), {
              quantity: remQty,
              avgPrice: existingHolding.avgPrice,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    } else {
      // Intraday MIS or F&O NRML/MIS position execution
      const openPos = nextPositions.find(
        (p) => p.symbol === input.symbol && p.product === input.product && p.status === 'OPEN'
      );

      const getUnitMargin = (sideArg: OrderSide, priceArg: number) => {
        if (!isFno) return priceArg * 0.2;
        if (sideArg === 'BUY') return priceArg;
        return Math.max(priceArg * 2.5, 950) * (input.product === 'MIS' ? 0.55 : 1.0);
      };

      if (!openPos) {
        const marginBlocked = round2(qty * getUnitMargin(input.side, execPrice));
        nextAvailable = round2(Math.max(0, nextAvailable - marginBlocked));
        nextUsed = round2(nextUsed + marginBlocked);
        const posId = makeId('POS');
        const createdPos: Position = {
          id: posId,
          symbol: input.symbol,
          exchange: input.exchange,
          product: input.product,
          side: input.side,
          quantity: qty,
          avgPrice: round2(execPrice),
          realizedPnl: 0,
          status: 'OPEN',
          createdAtMs: now,
          updatedAtMs: now,
        };
        nextPositions.unshift(createdPos);
        if (batch && uid) {
          batch.set(doc(db, 'users', uid, 'positions', posId), {
            id: posId,
            symbol: createdPos.symbol,
            exchange: createdPos.exchange,
            product: createdPos.product,
            side: createdPos.side,
            quantity: createdPos.quantity,
            avgPrice: createdPos.avgPrice,
            realizedPnl: 0,
            status: 'OPEN',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (openPos.side === input.side) {
        // Adding to same-side position
        const marginBlocked = round2(qty * getUnitMargin(input.side, execPrice));
        nextAvailable = round2(Math.max(0, nextAvailable - marginBlocked));
        nextUsed = round2(nextUsed + marginBlocked);
        const totalQty = openPos.quantity + qty;
        const newAvg = round2((openPos.quantity * openPos.avgPrice + qty * execPrice) / totalQty);
        nextPositions = nextPositions.map((p) =>
          p.id === openPos.id ? { ...p, quantity: totalQty, avgPrice: newAvg, updatedAtMs: now } : p
        );
        if (batch && uid) {
          batch.update(doc(db, 'users', uid, 'positions', openPos.id), {
            quantity: totalQty,
            avgPrice: newAvg,
            realizedPnl: openPos.realizedPnl,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        // Opposite-side order: square off existing position
        const closeQty = Math.min(openPos.quantity, qty);
        const pnlPerShare = openPos.side === 'BUY' ? execPrice - openPos.avgPrice : openPos.avgPrice - execPrice;
        const realizedDelta = round2(pnlPerShare * closeQty);
        const releasedMargin = round2(closeQty * getUnitMargin(openPos.side, openPos.avgPrice));

        nextUsed = round2(Math.max(0, nextUsed - releasedMargin));
        nextAvailable = round2(Math.max(0, nextAvailable + releasedMargin + realizedDelta));

        const remainingOpen = openPos.quantity - closeQty;
        const newRealized = round2(openPos.realizedPnl + realizedDelta);

        if (remainingOpen === 0) {
          nextPositions = nextPositions.map((p) =>
            p.id === openPos.id
              ? { ...p, quantity: 0, realizedPnl: newRealized, status: 'CLOSED', updatedAtMs: now }
              : p
          );
          if (batch && uid) {
            batch.update(doc(db, 'users', uid, 'positions', openPos.id), {
              quantity: 0,
              realizedPnl: newRealized,
              status: 'CLOSED',
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          nextPositions = nextPositions.map((p) =>
            p.id === openPos.id
              ? { ...p, quantity: remainingOpen, realizedPnl: newRealized, updatedAtMs: now }
              : p
          );
          if (batch && uid) {
            batch.update(doc(db, 'users', uid, 'positions', openPos.id), {
              quantity: remainingOpen,
              avgPrice: openPos.avgPrice,
              realizedPnl: newRealized,
              updatedAt: serverTimestamp(),
            });
          }
        }

        // If user reversed beyond existing position size, open remainder in opposite direction
        const flipQty = qty - closeQty;
        if (flipQty > 0) {
          const flipMargin = round2(flipQty * getUnitMargin(input.side, execPrice));
          nextAvailable = round2(Math.max(0, nextAvailable - flipMargin));
          nextUsed = round2(nextUsed + flipMargin);
          const flipId = makeId('POS');
          const flippedPos: Position = {
            id: flipId,
            symbol: input.symbol,
            exchange: input.exchange,
            product: input.product,
            side: input.side,
            quantity: flipQty,
            avgPrice: round2(execPrice),
            realizedPnl: 0,
            status: 'OPEN',
            createdAtMs: now,
            updatedAtMs: now,
          };
          nextPositions.unshift(flippedPos);
          if (batch && uid) {
            batch.set(doc(db, 'users', uid, 'positions', flipId), {
              id: flipId,
              symbol: flippedPos.symbol,
              exchange: flippedPos.exchange,
              product: flippedPos.product,
              side: flippedPos.side,
              quantity: flipQty,
              avgPrice: flippedPos.avgPrice,
              realizedPnl: 0,
              status: 'OPEN',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    }
  }

  if (batch && uid) {
    batch.update(doc(db, 'users', uid), {
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }

  const nextState: TradingState = {
    ...state,
    account: {
      ...state.account,
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
    },
    holdings: nextHoldings,
    positions: nextPositions,
    orders: [newOrder, ...state.orders].slice(0, 50),
  };

  if (!uid) saveDemoState(nextState);

  return {
    nextState,
    result: {
      ok: true,
      order: newOrder,
      message: shouldExecuteNow
        ? `${input.side} ${qty} ${input.symbol} executed at ₹${execPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
        : `${input.side} ${input.orderType} order for ${qty} ${input.symbol} placed at ₹${refPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    },
  };
}

function getOrderMarginAmount(
  side: OrderSide,
  product: ProductType,
  exchange: Exchange,
  qty: number,
  price: number
): number {
  const isFno = exchange === 'NFO' || exchange === 'BFO' || product === 'NRML';
  if (isFno) {
    if (side === 'BUY') return round2(qty * price);
    const factor = product === 'MIS' ? 0.55 : 1.0;
    return round2(qty * Math.max(price * 2.5, 950) * factor);
  }
  if (product === 'CNC') {
    return side === 'BUY' ? round2(qty * price) : 0;
  }
  return round2(qty * price * 0.2);
}

export async function cancelOpenOrder(
  state: TradingState,
  order: OrderRecord,
  uid: string | null
): Promise<TradingState> {
  if (order.status !== 'OPEN') return state;

  const releasedMargin = getOrderMarginAmount(
    order.side,
    order.product,
    order.exchange,
    order.quantity,
    order.price
  );

  const nextAvailable = round2(state.account.availableMargin + releasedMargin);
  const nextUsed = round2(Math.max(0, state.account.usedMargin - releasedMargin));
  const now = Date.now();

  if (uid) {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'orders', order.id), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/orders/${order.id}`);
    }
  }

  const nextState: TradingState = {
    ...state,
    account: {
      ...state.account,
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
    },
    orders: state.orders.map((o) =>
      o.id === order.id ? { ...o, status: 'CANCELLED', updatedAtMs: now } : o
    ),
  };
  if (!uid) saveDemoState(nextState);
  return nextState;
}

export async function modifyOpenOrder(
  state: TradingState,
  order: OrderRecord,
  newPrice: number,
  newQty: number,
  uid: string | null
): Promise<{ nextState: TradingState; ok: boolean; message: string }> {
  if (order.status !== 'OPEN') {
    return { nextState: state, ok: false, message: 'Only open orders can be modified.' };
  }
  const cleanQty = Math.floor(newQty);
  const cleanPrice = round2(newPrice);
  if (cleanQty <= 0 || cleanPrice <= 0) {
    return { nextState: state, ok: false, message: 'Quantity and price must be positive.' };
  }

  const oldBlocked = getOrderMarginAmount(
    order.side,
    order.product,
    order.exchange,
    order.quantity,
    order.price
  );

  const newBlocked = getOrderMarginAmount(
    order.side,
    order.product,
    order.exchange,
    cleanQty,
    cleanPrice
  );

  const delta = round2(newBlocked - oldBlocked);
  if (delta > state.account.availableMargin) {
    return { nextState: state, ok: false, message: 'Insufficient available margin for modified order.' };
  }

  const nextAvailable = round2(Math.max(0, state.account.availableMargin - delta));
  const nextUsed = round2(Math.max(0, state.account.usedMargin + delta));
  const now = Date.now();

  if (uid) {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'orders', order.id), {
      price: cleanPrice,
      triggerPrice: order.triggerPrice,
      quantity: cleanQty,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/orders/${order.id}`);
    }
  }

  const nextState: TradingState = {
    ...state,
    account: {
      ...state.account,
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
    },
    orders: state.orders.map((o) =>
      o.id === order.id ? { ...o, price: cleanPrice, quantity: cleanQty, updatedAtMs: now } : o
    ),
  };
  if (!uid) saveDemoState(nextState);
  return { nextState, ok: true, message: `Modified ${order.symbol} order.` };
}

export async function processFundTransfer(
  state: TradingState,
  type: 'DEPOSIT' | 'WITHDRAW',
  amount: number,
  method: 'UPI' | 'NETBANKING' | 'IMPS',
  uid: string | null
): Promise<{ nextState: TradingState; ok: boolean; message: string }> {
  const cleanAmount = round2(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return { nextState: state, ok: false, message: 'Enter a valid amount greater than ₹0.' };
  }
  if (type === 'WITHDRAW' && cleanAmount > state.account.availableMargin) {
    return {
      nextState: state,
      ok: false,
      message: `Cannot withdraw more than available margin (₹${state.account.availableMargin.toLocaleString('en-IN')}).`,
    };
  }

  const nextAvailable =
    type === 'DEPOSIT'
      ? round2(state.account.availableMargin + cleanAmount)
      : round2(state.account.availableMargin - cleanAmount);

  const txId = makeId('TX');
  const now = Date.now();
  const tx: FundTransaction = {
    id: txId,
    type,
    amount: cleanAmount,
    method,
    status: 'SUCCESS',
    createdAtMs: now,
  };

  if (uid) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'transactions', txId), {
      id: txId,
      type,
      amount: cleanAmount,
      method,
      status: 'SUCCESS',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      availableMargin: nextAvailable,
      usedMargin: state.account.usedMargin,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
    }
  }

  const nextState: TradingState = {
    ...state,
    account: {
      ...state.account,
      availableMargin: nextAvailable,
    },
    transactions: [tx, ...state.transactions].slice(0, 50),
  };
  if (!uid) saveDemoState(nextState);
  return {
    nextState,
    ok: true,
    message: `${type === 'DEPOSIT' ? 'Added' : 'Withdrew'} ₹${cleanAmount.toLocaleString('en-IN')} via ${method}.`,
  };
}

export async function toggleWatchlistSymbol(
  state: TradingState,
  symbol: string,
  uid: string | null
): Promise<TradingState> {
  const exists = state.account.watchlist.includes(symbol);
  const nextWatchlist = exists
    ? state.account.watchlist.filter((s) => s !== symbol)
    : [symbol, ...state.account.watchlist].slice(0, 25);

  if (uid) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        watchlist: nextWatchlist,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

  const nextState: TradingState = {
    ...state,
    account: {
      ...state.account,
      watchlist: nextWatchlist,
    },
  };
  if (!uid) saveDemoState(nextState);
  return nextState;
}

export async function resetDemoAccount(): Promise<TradingState> {
  const fresh = createDemoState();
  saveDemoState(fresh);
  return fresh;
}

// Helper for auto-filling open LIMIT / SL orders when market LTP crosses target
export async function fillTriggeredOrder(
  state: TradingState,
  order: OrderRecord,
  fillPrice: number,
  uid: string | null
): Promise<TradingState> {
  if (order.status !== 'OPEN') return state;

  // Release the margin originally blocked when the order was placed, then execute cleanly
  const blockedWhenPlaced = getOrderMarginAmount(
    order.side,
    order.product,
    order.exchange,
    order.quantity,
    order.price
  );

  const unlockedState: TradingState = {
    ...state,
    account: {
      ...state.account,
      availableMargin: round2(state.account.availableMargin + blockedWhenPlaced),
      usedMargin: round2(Math.max(0, state.account.usedMargin - blockedWhenPlaced)),
    },
  };

  // Mark order executed and apply portfolio effect
  const now = Date.now();
  const batch = uid ? writeBatch(db) : null;
  if (batch && uid) {
    batch.update(doc(db, 'users', uid, 'orders', order.id), {
      status: 'EXECUTED',
      executedPrice: round2(fillPrice),
      updatedAt: serverTimestamp(),
    });
  }

  let nextAvailable = unlockedState.account.availableMargin;
  let nextUsed = unlockedState.account.usedMargin;
  let nextHoldings = [...unlockedState.holdings];
  let nextPositions = [...unlockedState.positions];

  if (order.product === 'CNC') {
    const existingHolding = nextHoldings.find((h) => h.symbol === order.symbol);
    if (order.side === 'BUY') {
      nextAvailable = round2(Math.max(0, nextAvailable - order.quantity * fillPrice));
      if (existingHolding) {
        const totalQty = existingHolding.quantity + order.quantity;
        const newAvg = round2(
          (existingHolding.quantity * existingHolding.avgPrice + order.quantity * fillPrice) / totalQty
        );
        nextHoldings = nextHoldings.map((h) =>
          h.symbol === order.symbol ? { ...h, quantity: totalQty, avgPrice: newAvg, updatedAtMs: now } : h
        );
        if (batch && uid) {
          batch.update(doc(db, 'users', uid, 'holdings', order.symbol), {
            quantity: totalQty,
            avgPrice: newAvg,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const created: Holding = {
          symbol: order.symbol,
          exchange: order.exchange === 'BSE' ? 'BSE' : 'NSE',
          quantity: order.quantity,
          avgPrice: round2(fillPrice),
          updatedAtMs: now,
        };
        nextHoldings.unshift(created);
        if (batch && uid) {
          batch.set(doc(db, 'users', uid, 'holdings', order.symbol), {
            symbol: created.symbol,
            exchange: created.exchange,
            quantity: created.quantity,
            avgPrice: created.avgPrice,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } else if (existingHolding) {
      nextAvailable = round2(nextAvailable + order.quantity * fillPrice);
      const rem = existingHolding.quantity - order.quantity;
      if (rem <= 0) {
        nextHoldings = nextHoldings.filter((h) => h.symbol !== order.symbol);
        if (batch && uid) {
          batch.delete(doc(db, 'users', uid, 'holdings', order.symbol));
        }
      } else {
        nextHoldings = nextHoldings.map((h) =>
          h.symbol === order.symbol ? { ...h, quantity: rem, updatedAtMs: now } : h
        );
        if (batch && uid) {
          batch.update(doc(db, 'users', uid, 'holdings', order.symbol), {
            quantity: rem,
            avgPrice: existingHolding.avgPrice,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
  } else {
    const blocked = getOrderMarginAmount(
      order.side,
      order.product,
      order.exchange,
      order.quantity,
      fillPrice
    );
    nextAvailable = round2(Math.max(0, nextAvailable - blocked));
    nextUsed = round2(nextUsed + blocked);
    const posId = makeId('POS');
    const createdPos: Position = {
      id: posId,
      symbol: order.symbol,
      exchange: order.exchange,
      product: order.product,
      side: order.side,
      quantity: order.quantity,
      avgPrice: round2(fillPrice),
      realizedPnl: 0,
      status: 'OPEN',
      createdAtMs: now,
      updatedAtMs: now,
    };
    nextPositions.unshift(createdPos);
    if (batch && uid) {
      batch.set(doc(db, 'users', uid, 'positions', posId), {
        id: posId,
        symbol: createdPos.symbol,
        exchange: createdPos.exchange,
        product: createdPos.product,
        side: createdPos.side,
        quantity: createdPos.quantity,
        avgPrice: createdPos.avgPrice,
        realizedPnl: 0,
        status: 'OPEN',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (batch && uid) {
    batch.update(doc(db, 'users', uid), {
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/orders/${order.id}`);
    }
  }

  const nextState: TradingState = {
    ...unlockedState,
    account: {
      ...unlockedState.account,
      availableMargin: nextAvailable,
      usedMargin: nextUsed,
    },
    holdings: nextHoldings,
    positions: nextPositions,
    orders: unlockedState.orders.map((o) =>
      o.id === order.id
        ? { ...o, status: 'EXECUTED', executedPrice: round2(fillPrice), updatedAtMs: now }
        : o
    ),
  };
  if (!uid) saveDemoState(nextState);
  return nextState;
}
