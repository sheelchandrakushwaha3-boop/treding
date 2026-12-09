import {
  IndexOptionKey,
  MarketIndex,
  OptionLegQuote,
  OptionStrikeRow,
  OptionType,
} from '../types/trading';
import { roundTick } from '../utils/formatters';

export interface IndexOptionConfig {
  key: IndexOptionKey;
  label: string;
  exchange: 'NFO' | 'BFO';
  lotSize: number;
  strikeStep: number;
  indexId: string;
  baseSpot: number;
}

export const INDEX_OPTION_CONFIGS: IndexOptionConfig[] = [
  {
    key: 'NIFTY',
    label: 'NIFTY 50',
    exchange: 'NFO',
    lotSize: 75,
    strikeStep: 50,
    indexId: 'NIFTY50',
    baseSpot: 24618.45,
  },
  {
    key: 'BANKNIFTY',
    label: 'NIFTY BANK',
    exchange: 'NFO',
    lotSize: 30,
    strikeStep: 100,
    indexId: 'BANKNIFTY',
    baseSpot: 52840.2,
  },
  {
    key: 'FINNIFTY',
    label: 'FINNIFTY',
    exchange: 'NFO',
    lotSize: 65,
    strikeStep: 50,
    indexId: 'NIFTY50', // Correlated to NIFTY / Banking
    baseSpot: 23940.0,
  },
  {
    key: 'SENSEX',
    label: 'BSE SENSEX',
    exchange: 'BFO',
    lotSize: 20,
    strikeStep: 100,
    indexId: 'SENSEX',
    baseSpot: 81492.75,
  },
];

export interface OptionExpiry {
  code: string;
  label: string;
  daysToExpiry: number;
}

export const OPTION_EXPIRIES: OptionExpiry[] = [
  { code: '12DEC', label: '12 Dec (Weekly)', daysToExpiry: 3 },
  { code: '19DEC', label: '19 Dec (Weekly)', daysToExpiry: 10 },
  { code: '26DEC', label: '26 Dec (Monthly)', daysToExpiry: 17 },
];

export function getIndexSpot(indexKey: IndexOptionKey, indices: MarketIndex[]): { spot: number; prevClose: number } {
  const cfg = INDEX_OPTION_CONFIGS.find((c) => c.key === indexKey) ?? INDEX_OPTION_CONFIGS[0];
  if (indexKey === 'FINNIFTY') {
    const nifty = indices.find((i) => i.id === 'NIFTY50');
    const ratio = nifty ? nifty.value / 24618.45 : 1;
    const prevRatio = nifty ? nifty.prevClose / 24618.45 : 1;
    return {
      spot: Number((cfg.baseSpot * ratio).toFixed(2)),
      prevClose: Number((cfg.baseSpot * prevRatio).toFixed(2)),
    };
  }
  const found = indices.find((i) => i.id === cfg.indexId);
  return {
    spot: found ? found.value : cfg.baseSpot,
    prevClose: found ? found.prevClose : cfg.baseSpot,
  };
}

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// Smooth approximate cumulative normal for Delta
function approxNormCdf(x: number): number {
  return 1 / (1 + Math.exp(-1.7 * x));
}

function computeOptionLeg(
  indexKey: IndexOptionKey,
  expiryCode: string,
  daysToExpiry: number,
  strike: number,
  spot: number,
  prevSpot: number,
  type: OptionType,
  vix: number,
  step: number
): OptionLegQuote {
  const distSteps = Math.abs(spot - strike) / step;
  const ivSkew = distSteps * 0.45;
  const iv = Number((Math.max(10.5, vix + (type === 'PE' && strike < spot ? ivSkew * 1.15 : ivSkew * 0.85))).toFixed(2));

  const timeFactor = Math.sqrt(daysToExpiry / 365);
  const sigma = iv / 100;
  const d1 = (Math.log(Math.max(1, spot) / strike) + 0.5 * sigma * sigma * (daysToExpiry / 365)) /
    Math.max(0.001, sigma * timeFactor);

  const callDelta = Number(Math.min(0.98, Math.max(0.02, approxNormCdf(d1))).toFixed(2));
  const delta = type === 'CE' ? callDelta : Number((callDelta - 1).toFixed(2));

  const intrinsic = type === 'CE' ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
  const atmExtrinsic = spot * sigma * timeFactor * 0.3989;
  const decay = Math.exp(-0.18 * distSteps * distSteps / Math.max(1, daysToExpiry * 0.5));
  const timeValue = Math.max(0.55, atmExtrinsic * decay);

  const ltp = roundTick(Math.max(0.5, intrinsic + timeValue));

  const prevIntrinsic = type === 'CE' ? Math.max(0, prevSpot - strike) : Math.max(0, strike - prevSpot);
  const prevDist = Math.abs(prevSpot - strike) / step;
  const prevDecay = Math.exp(-0.18 * prevDist * prevDist / Math.max(1, daysToExpiry * 0.5));
  const prevTimeVal = Math.max(0.55, prevSpot * sigma * timeFactor * 0.3989 * prevDecay);
  const prevClose = roundTick(Math.max(0.5, prevIntrinsic + prevTimeVal));

  const symbol = `${indexKey}${expiryCode}${strike}${type}`;
  const seed = hashCode(symbol);
  const oiWeight = Math.exp(-0.08 * distSteps);
  const baseOi = Math.floor((1800000 + (seed % 4200000)) * oiWeight);
  const oiChgPct = Number((((seed % 340) - 90) / 10).toFixed(1));
  const volume = Math.floor(baseOi * (1.8 + (seed % 30) / 10));

  return {
    symbol,
    ltp,
    prevClose,
    oi: baseOi,
    oiChgPct,
    volume,
    iv,
    delta,
  };
}

export function buildOptionChain(
  indexKey: IndexOptionKey,
  expiryCode: string,
  indices: MarketIndex[]
): {
  config: IndexOptionConfig;
  spot: number;
  prevClose: number;
  atmStrike: number;
  rows: OptionStrikeRow[];
} {
  const config = INDEX_OPTION_CONFIGS.find((c) => c.key === indexKey) ?? INDEX_OPTION_CONFIGS[0];
  const expiry = OPTION_EXPIRIES.find((e) => e.code === expiryCode) ?? OPTION_EXPIRIES[0];
  const { spot, prevClose } = getIndexSpot(indexKey, indices);
  const vix = indices.find((i) => i.id === 'INDIAVIX')?.value ?? 13.8;

  const atmStrike = Math.round(spot / config.strikeStep) * config.strikeStep;
  const rows: OptionStrikeRow[] = [];

  for (let offset = -7; offset <= 7; offset++) {
    const strike = atmStrike + offset * config.strikeStep;
    const ce = computeOptionLeg(
      indexKey,
      expiry.code,
      expiry.daysToExpiry,
      strike,
      spot,
      prevClose,
      'CE',
      vix,
      config.strikeStep
    );
    const pe = computeOptionLeg(
      indexKey,
      expiry.code,
      expiry.daysToExpiry,
      strike,
      spot,
      prevClose,
      'PE',
      vix,
      config.strikeStep
    );
    rows.push({
      strike,
      isAtm: strike === atmStrike,
      ce,
      pe,
    });
  }

  return { config, spot, prevClose, atmStrike, rows };
}

export function isOptionSymbol(symbol: string): boolean {
  return /^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)\d{2}[A-Z]{3}\d+(CE|PE)$/.test(symbol);
}

export function getOptionLotSize(symbol: string): number {
  if (symbol.startsWith('BANKNIFTY')) return 30;
  if (symbol.startsWith('FINNIFTY')) return 65;
  if (symbol.startsWith('SENSEX')) return 20;
  if (symbol.startsWith('NIFTY')) return 75;
  return 1;
}

export function getLiveOptionLtp(symbol: string, indices: MarketIndex[]): number | null {
  const match = symbol.match(/^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)(\d{2}[A-Z]{3})(\d+)(CE|PE)$/);
  if (!match) return null;
  const [, indexKeyRaw, expiryCode, strikeRaw, optTypeRaw] = match;
  const indexKey = indexKeyRaw as IndexOptionKey;
  const strike = Number(strikeRaw);
  const optType = optTypeRaw as OptionType;

  const cfg = INDEX_OPTION_CONFIGS.find((c) => c.key === indexKey);
  const exp = OPTION_EXPIRIES.find((e) => e.code === expiryCode) ?? OPTION_EXPIRIES[0];
  if (!cfg || !Number.isFinite(strike)) return null;

  const { spot, prevClose } = getIndexSpot(indexKey, indices);
  const vix = indices.find((i) => i.id === 'INDIAVIX')?.value ?? 13.8;
  const leg = computeOptionLeg(
    indexKey,
    exp.code,
    exp.daysToExpiry,
    strike,
    spot,
    prevClose,
    optType,
    vix,
    cfg.strikeStep
  );
  return leg.ltp;
}
