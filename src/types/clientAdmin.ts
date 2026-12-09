import type { FundTransaction, Holding, OrderRecord, Position } from './trading';

export type ClientKycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ClientKycData {
  status: ClientKycStatus;
  fullName: string;
  aadhaarNumber: string;
  panNumber: string;
  itrAssessmentYear: string;
  itrAckNumber: string;
  incomeSlab: string;
  livePhotoDataUrl: string;
  aadhaarDocDataUrl?: string;
  panDocDataUrl?: string;
  itrDocDataUrl?: string;
  submittedAtMs: number;
  reviewedAtMs?: number;
  remarks?: string;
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

export interface AdminOverviewStats {
  totalClients: number;
  pendingKycCount: number;
  approvedKycCount: number;
  totalInvites: number;
  totalAum: number;
  totalOrders: number;
}
