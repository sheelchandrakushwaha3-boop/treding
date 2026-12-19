import type { FundTransaction, Holding, OrderRecord, Position } from './trading';

export type ClientKycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type IncomeProofType = 'NONE' | 'ITR' | 'BANK_STATEMENT';

export interface ClientKycData {
  status: ClientKycStatus;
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

export function hasFnoIncomeProof(kyc: ClientKycData | null | undefined): boolean {
  if (!kyc) return false;
  if (kyc.incomeProofType === 'ITR') {
    return Boolean(
      (kyc.itrAckNumber && kyc.itrAckNumber.trim().length >= 5) ||
        Boolean(kyc.itrDocDataUrl)
    );
  }
  if (kyc.incomeProofType === 'BANK_STATEMENT') {
    return Boolean(kyc.bankStatementDocDataUrl);
  }
  if (kyc.incomeProofType === 'NONE') {
    return false;
  }
  // Backward compatibility for records submitted before incomeProofType was added
  return Boolean(
    (kyc.itrAckNumber && kyc.itrAckNumber.trim().length >= 5) ||
      Boolean(kyc.itrDocDataUrl) ||
      Boolean(kyc.bankStatementDocDataUrl)
  );
}

export interface ServerClientData {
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
  kyc: ClientKycData | null;
  createdAtMs: number;
  lastLoginAtMs: number;
}

export interface ClientInviteData {
  code: string;
  name: string;
  mobile: string;
  email: string;
  status: 'SENT' | 'OPENED' | 'REGISTERED';
  createdAtMs: number;
  openedAtMs?: number;
  registeredClientId?: string;
}

export interface PublicInvitePreview {
  code: string;
  name: string;
  mobile: string;
  email: string;
  status: 'SENT' | 'OPENED' | 'REGISTERED';
}

export interface PaymentUpiMethod {
  id: string;
  label: string;
  upiId: string;
  qrImageDataUrl?: string;
  isActive: boolean;
  createdAtMs: number;
}

export interface AdminOverviewStats {
  totalClients: number;
  pendingKycCount: number;
  approvedKycCount: number;
  totalInvites: number;
  totalAum: number;
  totalOrders: number;
}
