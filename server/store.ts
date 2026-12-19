import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_WATCHLIST } from '../src/data/indianMarket.ts';
import type {
  AdminCredentialHash,
  ClientInviteRecord,
  ServerClientRecord,
  ServerStoreData,
} from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'angel0ne_store.json');

if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

function ensureStoreDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export const DEFAULT_ADMIN_EMAIL = 'indrashttraa@gmail.com';

export function loadStore(): ServerStoreData {
  ensureStoreDir();
  if (!fs.existsSync(STORE_PATH)) {
    const empty: ServerStoreData = {
      adminEmail: DEFAULT_ADMIN_EMAIL,
      adminCredential: null,
      clients: [],
      invites: [],
      paymentMethods: [],
    };
    saveStore(empty);
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerStoreData>;
    return {
      adminEmail: parsed.adminEmail || DEFAULT_ADMIN_EMAIL,
      shareBaseUrl: typeof parsed.shareBaseUrl === 'string' ? parsed.shareBaseUrl : undefined,
      adminCredential: parsed.adminCredential ?? null,
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      invites: Array.isArray(parsed.invites) ? parsed.invites : [],
      paymentMethods: Array.isArray(parsed.paymentMethods) ? parsed.paymentMethods : [],
    };
  } catch {
    return {
      adminEmail: DEFAULT_ADMIN_EMAIL,
      adminCredential: null,
      clients: [],
      invites: [],
      paymentMethods: [],
    };
  }
}

export function saveStore(data: ServerStoreData): void {
  ensureStoreDir();
  const tmpPath = path.resolve(DATA_DIR, `angel0ne_store_${process.pid}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPasswordScrypt(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasswordScrypt(password: string, cred: AdminCredentialHash): boolean {
  const computed = crypto.scryptSync(password, cred.salt, 64);
  const expected = Buffer.from(cred.hash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export interface SignedTokenPayload {
  role: 'admin' | 'client';
  sub: string;
  exp: number;
}

export function signAuthToken(role: 'admin' | 'client', sub: string, ttlSeconds: number): string {
  const payload: SignedTokenPayload = {
    role,
    sub,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAuthToken(token: string | undefined): SignedTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedTokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'client') return null;
    if (!parsed.sub || typeof parsed.sub !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function normalizeIndianMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const ten = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(ten)) return null;
  return ten;
}

export function normalizeEmail(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (clean.length < 5 || clean.length > 150) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return null;
  return clean;
}

export function createClientRecord(params: {
  name: string;
  mobile: string;
  email: string;
  inviteCode?: string;
}): ServerClientRecord {
  const now = Date.now();
  const id = `CLT_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  return {
    id,
    name: params.name.trim().slice(0, 100) || 'Trader',
    mobile: params.mobile,
    email: params.email,
    status: 'ACTIVE',
    inviteCode: params.inviteCode,
    availableMargin: 100000,
    usedMargin: 0,
    watchlist: [...DEFAULT_WATCHLIST],
    holdings: [],
    positions: [],
    orders: [],
    transactions: [
      {
        id: `TX_${Date.now()}_WELCOME`,
        type: 'DEPOSIT',
        amount: 100000,
        method: 'UPI',
        status: 'SUCCESS',
        createdAtMs: now,
      },
    ],
    kyc: null,
    createdAtMs: now,
    lastLoginAtMs: now,
  };
}

export function createInviteRecord(params: {
  name: string;
  mobile: string;
  email: string;
}): ClientInviteRecord {
  const code = `A0_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  return {
    code,
    name: params.name.trim().slice(0, 80) || 'Invited Client',
    mobile: params.mobile,
    email: params.email,
    status: 'SENT',
    createdAtMs: Date.now(),
  };
}

export function isValidImageDataUrl(val: unknown, allowPdf = false): val is string {
  if (typeof val !== 'string') return false;
  if (val.length > 1_800_000) return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val)) return true;
  if (allowPdf && /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(val)) return true;
  return false;
}
