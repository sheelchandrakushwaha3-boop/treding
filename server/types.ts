import type {
  FundTransaction,
  Holding,
  OrderRecord,
  Position,
} from '../src/types/trading.ts';

export type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type IncomeProofType = 'NONE' | 'ITR' | 'BANK_STATEMENT';

export interface ClientKycRecord {
  status: KycStatus;
  fullName: string;
  aadhaarNumber: string;
  panNumber: string;
  incomeProofType?: IncomeProofType;
  itrAssessmentYear?: string;
  itrAckNumber?: string;
  incomeSlab: string;
  livePhotoDataUrl: string;
  aadhaarDocDataUrl?: string;
  panDocDataUrl?: string;
  itrDocDataUrl?: string;
  bankStatementDocDataUrl?: string;
  bankStatementBankName?: string;
  bankStatementPeriod?: string;
  incomeProofSubmittedAtMs?: number;
  submittedAtMs: number;
  reviewedAtMs?: number;
  remarks?: string;
}

export interface ServerClientRecord {
  id: string;
  name: string;
  mobile: string;
  email: string;
  status: 'ACTIVE' | 'FROZEN';
  inviteCode?: string;
  availableMargin: number;
  usedMargin: number;
  watchlist: string[];
  holdings: Holding[];
  positions: Position[];
  orders: OrderRecord[];
  transactions: FundTransaction[];
  kyc: ClientKycRecord | null;
  createdAtMs: number;
  lastLoginAtMs: number;
}

export interface ClientInviteRecord {
  code: string;
  name: string;
  mobile: string;
  email: string;
  status: 'SENT' | 'OPENED' | 'REGISTERED';
  createdAtMs: number;
  openedAtMs?: number;
  registeredClientId?: string;
}

export interface AdminCredentialHash {
  salt: string;
  hash: string;
  claimedAtMs: number;
}

export interface PaymentUpiRecord {
  id: string;
  label: string;
  upiId: string;
  qrImageDataUrl?: string;
  isActive: boolean;
  createdAtMs: number;
}

export interface ServerStoreData {
  adminEmail: string;
  shareBaseUrl?: string;
  adminCredential: AdminCredentialHash | null;
  clients: ServerClientRecord[];
  invites: ClientInviteRecord[];
  paymentMethods?: PaymentUpiRecord[];
}
