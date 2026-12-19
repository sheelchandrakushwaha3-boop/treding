import React, { useEffect, useMemo, useState } from 'react';
import {
  buildOptionChain,
  INDEX_OPTION_CONFIGS,
  OPTION_EXPIRIES,
} from '../data/indianOptions';
import {
  IndexOptionKey,
  MarketIndex,
  OptionType,
  OrderSide,
  OrderType,
  Position,
  ProductType,
} from '../types/trading';
import { calculateRequiredMargin, PlaceOrderInput } from '../services/tradingService';
import { formatINR, formatNumberIN, roundTick } from '../utils/formatters';

interface OptionChainViewProps {
  indices: MarketIndex[];
  initialIndexKey?: IndexOptionKey;
  initialStrike?: number | null;
  initialOptionType?: OptionType;
  availableMargin: number;
  positions: Position[];
  fnoLocked?: boolean;
  onOpenIncomeProof?: () => void;
  onSubmitOrder: (input: PlaceOrderInput) => Promise<void>;
  onOpenFunds: () => void;
}

export const OptionChainView: React.FC<OptionChainViewProps> = ({
  indices,
  initialIndexKey,
  initialStrike,
  initialOptionType,
  availableMargin,
  positions,
  fnoLocked = false,
  onOpenIncomeProof,
  onSubmitOrder,
  onOpenFunds,
}) => {
  const [indexKey, setIndexKey] = useState<IndexOptionKey>(initialIndexKey ?? 'NIFTY');
  const [expiryCode, setExpiryCode] = useState<string>(OPTION_EXPIRIES[0].code);
  const [selectedStrike, setSelectedStrike] = useState<number | null>(initialStrike ?? null);
  const [selectedType, setSelectedType] = useState<OptionType>(initialOptionType ?? 'CE');

  useEffect(() => {
    if (initialIndexKey) {
      setIndexKey(initialIndexKey);
    }
    if (typeof initialStrike === 'number') {
      setSelectedStrike(initialStrike);
    }
    if (initialOptionType) {
      setSelectedType(initialOptionType);
    }
  }, [initialIndexKey, initialStrike, initialOptionType]);

  // Order ticket state
  const [side, setSide] = useState<OrderSide>('BUY');
  const [product, setProduct] = useState<ProductType>('NRML');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [lotsInput, setLotsInput] = useState<string>('1');
  const [priceInput, setPriceInput] = useState<string>('');
  const [triggerInput, setTriggerInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const chain = useMemo(
    () => buildOptionChain(indexKey, expiryCode, indices),
    [indexKey, expiryCode, indices]
  );

  // Default to ATM strike when switching index or expiry unless explicit initialStrike matches
  useEffect(() => {
    if (
      typeof initialStrike === 'number' &&
      indexKey === initialIndexKey &&
      chain.rows.some((r) => r.strike === initialStrike)
    ) {
      setSelectedStrike(initialStrike);
      return;
    }
    setSelectedStrike(chain.atmStrike);
  }, [indexKey, expiryCode]);

  const activeRow = useMemo(() => {
    return (
      chain.rows.find((r) => r.strike === selectedStrike) ??
      chain.rows.find((r) => r.isAtm) ??
      chain.rows[0]
    );
  }, [chain, selectedStrike]);

  const activeLeg = selectedType === 'CE' ? activeRow.ce : activeRow.pe;
  const activeExpiry = OPTION_EXPIRIES.find((e) => e.code === expiryCode) ?? OPTION_EXPIRIES[0];

  useEffect(() => {
    setPriceInput(activeLeg.ltp.toFixed(2));
    setTriggerInput(activeLeg.ltp.toFixed(2));
  }, [activeLeg.symbol]);

  const pcr = useMemo(() => {
    const totalCeOi = chain.rows.reduce((sum, r) => sum + r.ce.oi, 0);
    const totalPeOi = chain.rows.reduce((sum, r) => sum + r.pe.oi, 0);
    return totalCeOi > 0 ? totalPeOi / totalCeOi : 1;
  }, [chain]);

  const maxOi = useMemo(() => {
    let peak = 1;
    for (const r of chain.rows) {
      if (r.ce.oi > peak) peak = r.ce.oi;
      if (r.pe.oi > peak) peak = r.pe.oi;
    }
    return peak;
  }, [chain]);

  const spotDiff = chain.spot - chain.prevClose;
  const spotPct = (spotDiff / chain.prevClose) * 100;
  const spotUp = spotDiff >= 0;

  const lots = Math.max(0, Math.floor(Number(lotsInput) || 0));
  const totalQty = lots * chain.config.lotSize;
  const limitPrice = orderType === 'MARKET' ? activeLeg.ltp : Number(priceInput) || 0;
  const triggerPrice = orderType === 'SL' ? Number(triggerInput) || 0 : 0;

  const requiredMargin = calculateRequiredMargin(
    side,
    product,
    totalQty,
    limitPrice,
    [],
    positions,
    activeLeg.symbol,
    chain.config.exchange
  );

  const orderValue = totalQty * limitPrice;
  const estCharges = orderValue > 0 ? 20 + orderValue * 0.00065 : 0;
  const insufficientMargin = requiredMargin > availableMargin;

  const openContractPos = positions.find(
    (p) => p.symbol === activeLeg.symbol && p.status === 'OPEN'
  );

  const handleSelectLeg = (strike: number, type: OptionType, chosenSide?: OrderSide) => {
    setSelectedStrike(strike);
    setSelectedType(type);
    if (chosenSide) setSide(chosenSide);
  };

  const handlePlaceOptionOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fnoLocked && onOpenIncomeProof) {
      onOpenIncomeProof();
      return;
    }
    if (submitting || totalQty <= 0) return;
    setSubmitting(true);
    try {
      await onSubmitOrder({
        symbol: activeLeg.symbol,
        exchange: chain.config.exchange,
        side,
        orderType,
        product,
        quantity: totalQty,
        limitPrice: roundTick(limitPrice),
        triggerPrice: roundTick(triggerPrice),
        marketLtp: activeLeg.ltp,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {fnoLocked && (
        <div className="bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-amber-900 dark:text-amber-200">
              Index &amp; Stock Options Locked — Income Proof Required
            </div>
            <p className="text-amber-800 dark:text-amber-300">
              Options trading chalu karne ke liye apna <strong>ITR</strong> ya <strong>Last 6 Months Bank Statement</strong> submit karein.
            </p>
          </div>
          {onOpenIncomeProof && (
            <button
              type="button"
              onClick={onOpenIncomeProof}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#194BFF] hover:bg-blue-700 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              Submit ITR / 6-Mo Bank Stmt
            </button>
          )}
        </div>
      )}

      {/* Index & Expiry Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {INDEX_OPTION_CONFIGS.map((cfg) => (
              <button
                key={cfg.key}
                type="button"
                onClick={() => setIndexKey(cfg.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  indexKey === cfg.key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {cfg.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {OPTION_EXPIRIES.map((exp) => (
              <button
                key={exp.code}
                type="button"
                onClick={() => setExpiryCode(exp.code)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  expiryCode === exp.code
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {exp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums">
          <div>
            <span className="font-sans text-slate-500 dark:text-slate-400 mr-2">Spot</span>
            <strong className="text-sm text-slate-900 dark:text-slate-100">
              {formatNumberIN(chain.spot)}
            </strong>{' '}
            <span className={spotUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              ({spotUp ? '+' : ''}
              {spotPct.toFixed(2)}%)
            </span>
          </div>
          <div className="text-slate-600 dark:text-slate-300">
            <span className="font-sans text-slate-500 dark:text-slate-400 mr-1.5">ATM</span>
            <strong>{chain.atmStrike}</strong>
          </div>
          <div className="text-slate-600 dark:text-slate-300">
            <span className="font-sans text-slate-500 dark:text-slate-400 mr-1.5">Lot Size</span>
            <strong>{chain.config.lotSize}</strong>
          </div>
          <div className="text-slate-600 dark:text-slate-300">
            <span className="font-sans text-slate-500 dark:text-slate-400 mr-1.5">PCR</span>
            <strong>{pcr.toFixed(2)}</strong>
          </div>
        </div>
      </section>

      {/* Main Split: Option Chain Table + Order Ticket */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Option Chain Table */}
        <section className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              CALLS (CE)
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {chain.config.label} · {activeExpiry.label} · {chain.config.exchange}
            </span>
            <span className="font-semibold text-rose-700 dark:text-rose-400">
              PUTS (PE)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-2 px-2.5 text-right">OI (L)</th>
                  <th className="py-2 px-2.5 text-right hidden sm:table-cell">IV%</th>
                  <th className="py-2 px-2.5 text-right">Call LTP</th>
                  <th className="py-2 px-2 text-center">Trade CE</th>
                  <th className="py-2 px-3 text-center bg-slate-100/80 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 font-semibold">
                    Strike
                  </th>
                  <th className="py-2 px-2 text-center">Trade PE</th>
                  <th className="py-2 px-2.5 text-left">Put LTP</th>
                  <th className="py-2 px-2.5 text-left hidden sm:table-cell">IV%</th>
                  <th className="py-2 px-2.5 text-left">OI (L)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {chain.rows.map((row) => {
                  const isCeItm = row.strike < chain.spot;
                  const isPeItm = row.strike > chain.spot;
                  const isCeSelected = activeRow.strike === row.strike && selectedType === 'CE';
                  const isPeSelected = activeRow.strike === row.strike && selectedType === 'PE';

                  const ceChg = row.ce.ltp - row.ce.prevClose;
                  const peChg = row.pe.ltp - row.pe.prevClose;

                  const ceOiPct = Math.min(100, Math.round((row.ce.oi / maxOi) * 100));
                  const peOiPct = Math.min(100, Math.round((row.pe.oi / maxOi) * 100));

                  return (
                    <React.Fragment key={row.strike}>
                      {row.isAtm && (
                        <tr className="bg-blue-50/80 dark:bg-sky-950/50 border-y border-blue-200 dark:border-sky-800">
                          <td colSpan={9} className="py-1.5 px-3 text-center">
                            <span className="inline-flex items-center gap-2 text-[11px] font-sans font-semibold text-[#194BFF] dark:text-sky-300">
                              <span>{chain.config.key} Spot</span>
                              <span className="font-mono tabular-nums font-bold">
                                {formatNumberIN(chain.spot)}
                              </span>
                              <span
                                className={`font-mono tabular-nums ${
                                  spotUp
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                ({spotUp ? '+' : ''}
                                {spotPct.toFixed(2)}%)
                              </span>
                              <span className="text-slate-400" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                PCR {pcr.toFixed(2)}
                              </span>
                            </span>
                          </td>
                        </tr>
                      )}
                      <tr
                        className={
                          row.isAtm
                            ? 'bg-sky-50/60 dark:bg-sky-950/25'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                        }
                      >
                        {/* CALL OI */}
                        <td
                          onClick={() => handleSelectLeg(row.strike, 'CE')}
                          className={`relative py-2.5 px-2.5 text-right cursor-pointer overflow-hidden ${
                            isCeItm ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                          } ${isCeSelected ? 'ring-1 ring-inset ring-sky-500' : ''}`}
                        >
                          <div
                            className="absolute inset-y-1 right-0 bg-rose-500/12 dark:bg-rose-500/20 pointer-events-none rounded-l"
                            style={{ width: `${ceOiPct}%` }}
                          />
                          <div className="relative text-slate-700 dark:text-slate-300">
                          {(row.ce.oi / 100000).toFixed(1)}
                        </div>
                        <div
                          className={`text-[10px] ${
                            row.ce.oiChgPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {row.ce.oiChgPct >= 0 ? '+' : ''}
                          {row.ce.oiChgPct}%
                        </div>
                      </td>

                      {/* CALL IV */}
                      <td
                        onClick={() => handleSelectLeg(row.strike, 'CE')}
                        className={`py-2.5 px-2.5 text-right text-slate-500 dark:text-slate-400 hidden sm:table-cell cursor-pointer ${
                          isCeItm ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                        }`}
                      >
                        {row.ce.iv.toFixed(1)}%
                      </td>

                      {/* CALL LTP */}
                      <td
                        onClick={() => handleSelectLeg(row.strike, 'CE')}
                        className={`py-2.5 px-2.5 text-right cursor-pointer ${
                          isCeItm ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                        }`}
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatNumberIN(row.ce.ltp)}
                        </div>
                        <div
                          className={`text-[10px] ${
                            ceChg >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {ceChg >= 0 ? '+' : ''}
                          {ceChg.toFixed(2)}
                        </div>
                      </td>

                      {/* CALL B/S */}
                      <td className="py-2 px-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSelectLeg(row.strike, 'CE', 'BUY')}
                            className="w-6 h-6 text-[11px] font-sans font-semibold rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-600 hover:text-white transition-colors"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectLeg(row.strike, 'CE', 'SELL')}
                            className="w-6 h-6 text-[11px] font-sans font-semibold rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-600 hover:text-white transition-colors"
                          >
                            S
                          </button>
                        </div>
                      </td>

                      {/* STRIKE */}
                      <td className="py-2.5 px-3 text-center font-bold bg-slate-100/70 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100">
                        <div>{row.strike}</div>
                        {row.isAtm && (
                          <div className="text-[9px] font-sans font-semibold text-sky-600 dark:text-sky-400">
                            ATM
                          </div>
                        )}
                      </td>

                      {/* PUT B/S */}
                      <td className="py-2 px-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSelectLeg(row.strike, 'PE', 'BUY')}
                            className="w-6 h-6 text-[11px] font-sans font-semibold rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-600 hover:text-white transition-colors"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectLeg(row.strike, 'PE', 'SELL')}
                            className="w-6 h-6 text-[11px] font-sans font-semibold rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-600 hover:text-white transition-colors"
                          >
                            S
                          </button>
                        </div>
                      </td>

                      {/* PUT LTP */}
                      <td
                        onClick={() => handleSelectLeg(row.strike, 'PE')}
                        className={`py-2.5 px-2.5 text-left cursor-pointer ${
                          isPeItm ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                        }`}
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatNumberIN(row.pe.ltp)}
                        </div>
                        <div
                          className={`text-[10px] ${
                            peChg >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {peChg >= 0 ? '+' : ''}
                          {peChg.toFixed(2)}
                        </div>
                      </td>

                      {/* PUT IV */}
                      <td
                        onClick={() => handleSelectLeg(row.strike, 'PE')}
                        className={`py-2.5 px-2.5 text-left text-slate-500 dark:text-slate-400 hidden sm:table-cell cursor-pointer ${
                          isPeItm ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                        }`}
                      >
                        {row.pe.iv.toFixed(1)}%
                      </td>

                      {/* PUT OI */}
                      <td
                        onClick={() => handleSelectLeg(row.strike, 'PE')}
                        className={`relative py-2.5 px-2.5 text-left cursor-pointer overflow-hidden ${
                          isPeItm ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                        } ${isPeSelected ? 'ring-1 ring-inset ring-sky-500' : ''}`}
                      >
                        <div
                          className="absolute inset-y-1 left-0 bg-emerald-500/12 dark:bg-emerald-500/20 pointer-events-none rounded-r"
                          style={{ width: `${peOiPct}%` }}
                        />
                        <div className="relative text-slate-700 dark:text-slate-300">
                          {(row.pe.oi / 100000).toFixed(1)}
                        </div>
                        <div
                          className={`relative text-[10px] ${
                            row.pe.oiChgPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {row.pe.oiChgPct >= 0 ? '+' : ''}
                          {row.pe.oiChgPct}%
                        </div>
                      </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Option Order Execution Ticket */}
        <aside className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 xl:sticky xl:top-20">
          <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {chain.config.key} {activeExpiry.code} {activeRow.strike} {selectedType}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {chain.config.exchange} <span aria-hidden="true">·</span> 1 Lot = {chain.config.lotSize} Qty{' '}
                <span aria-hidden="true">·</span> Delta {activeLeg.delta}
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                {formatINR(activeLeg.ltp)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                IV {activeLeg.iv.toFixed(1)}%
              </div>
            </div>
          </div>

          <form onSubmit={handlePlaceOptionOrder} className="space-y-4">
            {/* BUY / SELL */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              <button
                type="button"
                onClick={() => setSide('BUY')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  side === 'BUY'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                BUY {selectedType}
              </button>
              <button
                type="button"
                onClick={() => setSide('SELL')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  side === 'SELL'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                SELL {selectedType}
              </button>
            </div>

            {/* Product Type */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Product</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {product === 'NRML' ? 'Carryforward till Expiry' : 'Intraday Square-off'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
                <button
                  type="button"
                  onClick={() => setProduct('NRML')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    product === 'NRML'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Overnight (NRML)
                </button>
                <button
                  type="button"
                  onClick={() => setProduct('MIS')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    product === 'MIS'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Intraday (MIS)
                </button>
              </div>
            </div>

            {/* Order Type */}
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
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    orderType === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Lots Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="option-lots" className="text-slate-600 dark:text-slate-300 font-medium">
                  Lots ({totalQty.toLocaleString('en-IN')} Qty)
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 5, 10].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => setLotsInput(String(lots + inc))}
                      className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      +{inc}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="option-lots"
                type="number"
                min={1}
                step={1}
                value={lotsInput}
                onChange={(e) => setLotsInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Limit / SL Price */}
            <div className="grid grid-cols-2 gap-3">
              <div className={orderType === 'SL' ? 'col-span-1' : 'col-span-2'}>
                <label htmlFor="opt-price" className="text-xs text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  {orderType === 'MARKET' ? 'Market Premium' : 'Limit Price (₹)'}
                </label>
                <input
                  id="opt-price"
                  type="number"
                  step="0.05"
                  disabled={orderType === 'MARKET'}
                  value={orderType === 'MARKET' ? activeLeg.ltp.toFixed(2) : priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60"
                />
              </div>

              {orderType === 'SL' && (
                <div className="col-span-1">
                  <label htmlFor="opt-trigger" className="text-xs text-slate-600 dark:text-slate-300 font-medium block mb-1">
                    Trigger Price (₹)
                  </label>
                  <input
                    id="opt-trigger"
                    type="number"
                    step="0.05"
                    value={triggerInput}
                    onChange={(e) => setTriggerInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            {openContractPos && (
              <div className="text-xs text-slate-600 dark:text-slate-400 py-2 border-y border-slate-100 dark:border-slate-800/80 flex justify-between">
                <span>Open Position ({openContractPos.side})</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {openContractPos.quantity} Qty @ {formatINR(openContractPos.avgPrice)}
                </span>
              </div>
            )}

            {/* Margin Breakdown */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Premium Value</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatINR(orderValue)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Brokerage (Flat ₹20) & STT</span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {formatINR(estCharges)}
                </span>
              </div>
              <div className="flex justify-between font-medium pt-1">
                <span className="text-slate-700 dark:text-slate-200">
                  {side === 'SELL' ? 'SPAN + Exposure Margin' : 'Margin Required'}
                </span>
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

            {insufficientMargin && (
              <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                Insufficient margin. Add funds or reduce lots.
              </div>
            )}

            {fnoLocked ? (
              <button
                type="button"
                onClick={onOpenIncomeProof}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#194BFF] hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
              >
                Submit ITR / 6-Mo Bank Stmt to Trade
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || totalQty <= 0 || insufficientMargin}
                className={`w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                  side === 'BUY'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {submitting
                  ? 'Placing Option Order...'
                  : `${side === 'BUY' ? 'Buy' : 'Sell'} ${lots} Lot${lots === 1 ? '' : 's'} (${totalQty} Qty)`}
              </button>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
};
