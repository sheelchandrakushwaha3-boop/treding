import React, { useEffect, useState } from 'react';
import {
  Exchange,
  Holding,
  OrderSide,
  OrderType,
  Position,
  ProductType,
  StockQuote,
} from '../types/trading';
import { calculateRequiredMargin, PlaceOrderInput } from '../services/tradingService';
import { formatINR, roundTick } from '../utils/formatters';

interface OrderPadProps {
  stock: StockQuote;
  exchange: 'NSE' | 'BSE';
  onExchangeChange: (ex: 'NSE' | 'BSE') => void;
  availableMargin: number;
  holdings: Holding[];
  positions: Position[];
  pickedPrice: number | null;
  onSubmitOrder: (input: PlaceOrderInput) => Promise<void>;
  onOpenFunds: () => void;
}

export const OrderPad: React.FC<OrderPadProps> = ({
  stock,
  exchange,
  onExchangeChange,
  availableMargin,
  holdings,
  positions,
  pickedPrice,
  onSubmitOrder,
  onOpenFunds,
}) => {
  const [side, setSide] = useState<OrderSide>('BUY');
  const [product, setProduct] = useState<ProductType>('CNC');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [qtyInput, setQtyInput] = useState<string>('5');
  const [priceInput, setPriceInput] = useState<string>('');
  const [triggerInput, setTriggerInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const ltp = roundTick(stock.ltp + (exchange === 'BSE' ? stock.bseOffset : 0));

  useEffect(() => {
    setPriceInput(ltp.toFixed(2));
    setTriggerInput(ltp.toFixed(2));
  }, [stock.symbol, exchange]);

  useEffect(() => {
    if (pickedPrice && pickedPrice > 0) {
      setOrderType('LIMIT');
      setPriceInput(roundTick(pickedPrice).toFixed(2));
    }
  }, [pickedPrice]);

  const qty = Math.max(0, Math.floor(Number(qtyInput) || 0));
  const limitPrice = orderType === 'MARKET' ? ltp : Number(priceInput) || 0;
  const triggerPrice = orderType === 'SL' ? Number(triggerInput) || 0 : 0;

  const requiredMargin = calculateRequiredMargin(
    side,
    product,
    qty,
    limitPrice,
    holdings,
    positions,
    stock.symbol
  );

  const orderValue = qty * limitPrice;
  const estCharges =
    orderValue <= 0
      ? 0
      : product === 'CNC'
      ? Math.max(1.5, orderValue * 0.0011)
      : Math.min(20, orderValue * 0.0003) + orderValue * 0.00035;

  const heldQty = holdings.find((h) => h.symbol === stock.symbol)?.quantity || 0;
  const openMisPos = positions.find(
    (p) => p.symbol === stock.symbol && p.product === 'MIS' && p.status === 'OPEN'
  );

  const insufficientMargin = requiredMargin > availableMargin;
  const insufficientHoldings = product === 'CNC' && side === 'SELL' && qty > heldQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmitOrder({
        symbol: stock.symbol,
        exchange: exchange as Exchange,
        side,
        orderType,
        product,
        quantity: qty,
        limitPrice,
        triggerPrice,
        marketLtp: ltp,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-4">
      {/* Header + Exchange Switch */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {stock.symbol}
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            LTP {formatINR(ltp)}
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg shrink-0">
          {(['NSE', 'BSE'] as const).map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => onExchangeChange(ex)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                exchange === ex
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* BUY / SELL Segmented Control */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          <button
            type="button"
            onClick={() => setSide('BUY')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              side === 'BUY'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            BUY
          </button>
          <button
            type="button"
            onClick={() => setSide('SELL')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              side === 'SELL'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            SELL
          </button>
        </div>

        {/* Product Type (CNC Delivery vs MIS Intraday) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Product</span>
            <span className="text-slate-500 dark:text-slate-400">
              {product === 'MIS' ? '5x Intraday Margin' : 'Longterm Delivery'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => setProduct('CNC')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                product === 'CNC'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Delivery (CNC)
            </button>
            <button
              type="button"
              onClick={() => setProduct('MIS')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                product === 'MIS'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Intraday (MIS)
            </button>
          </div>
        </div>

        {/* Order Type */}
        <div className="space-y-1.5">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block">Order Type</span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {(
              [
                { id: 'MARKET', label: 'Market' },
                { id: 'LIMIT', label: 'Limit' },
                { id: 'SL', label: 'SL' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setOrderType(t.id)}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  orderType === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quantity */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="order-qty" className="text-slate-600 dark:text-slate-300 font-medium">
              Quantity (Shares)
            </label>
            <div className="flex items-center gap-1">
              {[1, 5, 10, 50].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => setQtyInput(String(qty + inc))}
                  className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  +{inc}
                </button>
              ))}
            </div>
          </div>
          <input
            id="order-qty"
            type="number"
            min={1}
            step={1}
            value={qtyInput}
            onChange={(e) => setQtyInput(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
        </div>

        {/* Price Input */}
        <div className="grid grid-cols-2 gap-3">
          <div className={orderType === 'SL' ? 'col-span-1' : 'col-span-2'}>
            <label htmlFor="order-price" className="text-xs text-slate-600 dark:text-slate-300 font-medium block mb-1">
              {orderType === 'MARKET' ? 'Market Price' : 'Limit Price (₹)'}
            </label>
            <input
              id="order-price"
              type="number"
              step="0.05"
              disabled={orderType === 'MARKET'}
              value={orderType === 'MARKET' ? ltp.toFixed(2) : priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          {orderType === 'SL' && (
            <div className="col-span-1">
              <label htmlFor="trigger-price" className="text-xs text-slate-600 dark:text-slate-300 font-medium block mb-1">
                Trigger Price (₹)
              </label>
              <input
                id="trigger-price"
                type="number"
                step="0.05"
                value={triggerInput}
                onChange={(e) => setTriggerInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>
          )}
        </div>

        {/* Existing Position / Holding Context */}
        {(heldQty > 0 || openMisPos) && (
          <div className="text-xs text-slate-600 dark:text-slate-400 py-2 border-y border-slate-100 dark:border-slate-800/80 flex flex-col gap-1">
            {heldQty > 0 && (
              <div className="flex justify-between">
                <span>Delivery Holdings</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {heldQty} shares
                </span>
              </div>
            )}
            {openMisPos && (
              <div className="flex justify-between">
                <span>Open MIS ({openMisPos.side})</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {openMisPos.quantity} @ {formatINR(openMisPos.avgPrice)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Margin & Charges Summary */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Order Value</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(orderValue)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Est. Brokerage & Taxes</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatINR(estCharges)}
            </span>
          </div>
          <div className="flex justify-between font-medium pt-1">
            <span className="text-slate-700 dark:text-slate-200">Margin Required</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(requiredMargin)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Available Margin</span>
            <button
              type="button"
              onClick={onOpenFunds}
              className="font-mono tabular-nums text-sky-600 dark:text-sky-400 hover:underline"
            >
              {formatINR(availableMargin)} + Add
            </button>
          </div>
        </div>

        {(insufficientMargin || insufficientHoldings) && (
          <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
            {insufficientMargin
              ? 'Insufficient margin. Add funds or lower quantity.'
              : `You only hold ${heldQty} delivery shares to sell.`}
          </div>
        )}

        {/* Primary Order Submit CTA */}
        <button
          type="submit"
          disabled={submitting || qty <= 0 || insufficientMargin || insufficientHoldings}
          className={`w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            side === 'BUY'
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          {submitting
            ? 'Submitting...'
            : `${side === 'BUY' ? 'Buy' : 'Sell'} ${qty} ${stock.symbol} (${product})`}
        </button>
      </form>
    </aside>
  );
};
