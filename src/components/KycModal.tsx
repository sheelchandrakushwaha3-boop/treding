import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import type { ServerClientData } from '../types/clientAdmin';
import { formatDateTimeIST } from '../utils/formatters';
import { BrandLogo } from './BrandLogo';

interface KycModalProps {
  isOpen: boolean;
  onClose: () => void;
  lockMode?: boolean;
  clientToken: string | null;
  client: ServerClientData | null;
  onKycUpdated: (updatedClient: ServerClientData) => void;
  onOpenOtpLogin: () => void;
  onRefreshStatus?: () => Promise<void>;
  onLogout?: () => void;
}

const MAX_UPLOAD_BYTES = 1_500_000;

function readFileAsDataUrl(file: File, allowPdf: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('File size must be under 1.5 MB.'));
      return;
    }
    const validImage = /^image\/(jpeg|png|webp)$/i.test(file.type);
    const validPdf = allowPdf && file.type === 'application/pdf';
    if (!validImage && !validPdf) {
      reject(
        new Error(
          allowPdf
            ? 'Only JPG, PNG, WebP images or PDF files are supported.'
            : 'Only JPG, PNG, or WebP photos are supported.'
        )
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read selected file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const KycModal: React.FC<KycModalProps> = ({
  isOpen,
  onClose,
  lockMode = false,
  clientToken,
  client,
  onKycUpdated,
  onOpenOtpLogin,
  onRefreshStatus,
  onLogout,
}) => {
  const [fullName, setFullName] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [itrAssessmentYear, setItrAssessmentYear] = useState('AY 2025-26');
  const [itrAckNumber, setItrAckNumber] = useState('');
  const [incomeSlab, setIncomeSlab] = useState('₹5L – ₹10L');

  const [livePhotoDataUrl, setLivePhotoDataUrl] = useState('');
  const [aadhaarDocDataUrl, setAadhaarDocDataUrl] = useState('');
  const [panDocDataUrl, setPanDocDataUrl] = useState('');
  const [itrDocDataUrl, setItrDocDataUrl] = useState('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editingPending, setEditingPending] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setError(null);
      setSuccessMsg(null);
      return;
    }
    if (client) {
      setFullName(client.kyc?.fullName || client.name || '');
      if (client.kyc) {
        setAadhaarNumber(client.kyc.aadhaarNumber || '');
        setPanNumber(client.kyc.panNumber || '');
        setItrAssessmentYear(client.kyc.itrAssessmentYear || 'AY 2025-26');
        setItrAckNumber(client.kyc.itrAckNumber || '');
        setIncomeSlab(client.kyc.incomeSlab || '₹5L – ₹10L');
        setLivePhotoDataUrl(client.kyc.livePhotoDataUrl || '');
        setAadhaarDocDataUrl(client.kyc.aadhaarDocDataUrl || '');
        setPanDocDataUrl(client.kyc.panDocDataUrl || '');
        setItrDocDataUrl(client.kyc.itrDocDataUrl || '');
      }
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, client, stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera access is unavailable in this browser. Upload a selfie photo below.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError('Camera permission denied or device busy. You can upload a selfie photo instead.');
      stopCamera();
    }
  };

  const captureLivePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const canvas = document.createElement('canvas');
    const maxW = 640;
    const scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.78);
    setLivePhotoDataUrl(jpegUrl);
    stopCamera();
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
    allowPdf: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file, allowPdf);
      setter(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientToken) return;
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/client/kyc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          aadhaarNumber: aadhaarNumber.replace(/\s+/g, ''),
          panNumber: panNumber.trim().toUpperCase(),
          itrAssessmentYear,
          itrAckNumber: itrAckNumber.trim().toUpperCase(),
          incomeSlab,
          livePhotoDataUrl,
          aadhaarDocDataUrl: aadhaarDocDataUrl || undefined,
          panDocDataUrl: panDocDataUrl || undefined,
          itrDocDataUrl: itrDocDataUrl || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        client?: ServerClientData;
      };
      if (!res.ok || !data.ok || !data.client) {
        setError(data.error || 'KYC submission failed.');
        return;
      }
      onKycUpdated(data.client);
      setEditingPending(false);
      setSuccessMsg(data.message || 'KYC submitted for Admin verification.');
    } catch {
      setError('Network error while submitting KYC documents.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    if (!onRefreshStatus || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  if (!isOpen) return null;

  const kycStatus = client?.kyc?.status ?? 'NOT_SUBMITTED';
  const showPendingWaitingCard = lockMode && kycStatus === 'PENDING' && !editingPending;

  const card = (
    <div
      className={`w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden flex flex-col ${
        lockMode ? 'max-h-[94vh]' : 'max-h-[92vh]'
      }`}
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="space-y-1">
          {lockMode && (
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <BrandLogo />
            </div>
          )}
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {showPendingWaitingCard
              ? 'KYC Verification in Progress'
              : 'Complete Your KYC Verification'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {showPendingWaitingCard
              ? 'Once Admin verifies your KYC, your Angel 0ne trading account opens automatically.'
              : 'Aadhaar Card · PAN Card · Income Tax Return (ITR) · Live Selfie Photo'}
          </p>
        </div>
        {lockMode && onLogout ? (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onLogout();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close KYC modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {lockMode && (
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-medium shrink-0">
          <span className="text-emerald-600 dark:text-emerald-400">1. OTP Verified ✓</span>
          <span className="text-slate-300 dark:text-slate-700">→</span>
          <span
            className={
              kycStatus === 'PENDING'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-[#194BFF] dark:text-sky-400 font-semibold'
            }
          >
            {kycStatus === 'PENDING' ? '2. KYC Submitted ✓' : '2. Submit KYC'}
          </span>
          <span className="text-slate-300 dark:text-slate-700">→</span>
          <span
            className={
              kycStatus === 'PENDING'
                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                : 'text-slate-400 dark:text-slate-500'
            }
          >
            3. Verified & Open
          </span>
        </div>
      )}

      <div className="p-5 overflow-y-auto space-y-5">
          {!clientToken || !client ? (
            <div className="py-8 px-4 text-center space-y-4">
              <ShieldAlert className="w-9 h-9 text-amber-500 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Mobile & Email OTP Login Required for KYC
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Verify your 10-digit Indian mobile number and email address via OTP first so your
                  Aadhaar, PAN, ITR, and Live Photo can be verified by the Admin Server.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOtpLogin();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
              >
                Login with Mobile & Email OTP
              </button>
            </div>
          ) : (
            <>
              {/* Current KYC Status Summary */}
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {client.name} <span className="text-slate-400">·</span> +91 {client.mobile}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">{client.email}</div>
                </div>
                <div className="text-right text-xs">
                  <div
                    className={`font-semibold ${
                      kycStatus === 'APPROVED'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : kycStatus === 'REJECTED'
                        ? 'text-rose-600 dark:text-rose-400'
                        : kycStatus === 'PENDING'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    KYC Status: {kycStatus.replace('_', ' ')}
                  </div>
                  {client.kyc?.submittedAtMs && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Submitted {formatDateTimeIST(client.kyc.submittedAtMs)}
                    </div>
                  )}
                </div>
              </div>

              {client.kyc?.remarks && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                  Admin Remarks: {client.kyc.remarks}
                </div>
              )}

              {showPendingWaitingCard ? (
                <div className="py-4 space-y-4">
                  <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 flex items-start gap-3">
                    <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        Your KYC is under Admin verification
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        Thank you, <span className="font-semibold">{client.name}</span>. Your
                        Aadhaar, PAN, ITR, and live selfie have been received. As soon as our Admin
                        approves your KYC, your Angel 0ne trading account will open automatically on
                        this screen.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Client ID</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {client.id}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">PAN Number</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {client.kyc?.panNumber || 'Submitted'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Aadhaar</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {client.kyc?.aadhaarNumber
                          ? `XXXX-XXXX-${client.kyc.aadhaarNumber.slice(-4)}`
                          : 'Submitted'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">ITR Ack No.</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {client.kyc?.itrAckNumber || 'Submitted'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {onRefreshStatus && (
                      <button
                        type="button"
                        onClick={() => void handleRefresh()}
                        disabled={refreshing}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[#194BFF] hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                        {refreshing ? 'Checking Approval Status...' : 'Check Verification Status'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingPending(true)}
                      className="py-2.5 px-3.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Edit KYC Docs
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {error && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                      {error}
                    </div>
                  )}

                  {successMsg && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{successMsg}</span>
                    </div>
                  )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="kyc-full-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Full Legal Name (as per PAN & Aadhaar)
                    </label>
                    <input
                      id="kyc-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Aadhaar */}
                  <div>
                    <label
                      htmlFor="kyc-aadhaar"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Aadhaar Card Number (12 digits)
                    </label>
                    <input
                      id="kyc-aadhaar"
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      required
                      value={aadhaarNumber}
                      onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                      placeholder="123456789012"
                      className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* PAN */}
                  <div>
                    <label
                      htmlFor="kyc-pan"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      PAN Card Number
                    </label>
                    <input
                      id="kyc-pan"
                      type="text"
                      maxLength={10}
                      required
                      value={panNumber}
                      onChange={(e) => setPanNumber(e.target.value.toUpperCase().slice(0, 10))}
                      placeholder="ABCDE1234F"
                      className="w-full px-3 py-2 text-xs font-mono uppercase bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* ITR Assessment Year */}
                  <div>
                    <label
                      htmlFor="kyc-itr-ay"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      ITR Assessment Year
                    </label>
                    <select
                      id="kyc-itr-ay"
                      value={itrAssessmentYear}
                      onChange={(e) => setItrAssessmentYear(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      <option value="AY 2025-26">AY 2025-26</option>
                      <option value="AY 2024-25">AY 2024-25</option>
                      <option value="AY 2023-24">AY 2023-24</option>
                      <option value="AY 2022-23">AY 2022-23</option>
                    </select>
                  </div>

                  {/* ITR Acknowledgement Number */}
                  <div>
                    <label
                      htmlFor="kyc-itr-ack"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      ITR Acknowledgement Number
                    </label>
                    <input
                      id="kyc-itr-ack"
                      type="text"
                      required
                      value={itrAckNumber}
                      onChange={(e) => setItrAckNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. 924810421024819"
                      className="w-full px-3 py-2 text-xs font-mono uppercase bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Income Slab */}
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="kyc-income-slab"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Annual Income (as per ITR / Derivatives F&O Eligibility)
                    </label>
                    <select
                      id="kyc-income-slab"
                      value={incomeSlab}
                      onChange={(e) => setIncomeSlab(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      <option value="Below ₹5L">Below ₹5L</option>
                      <option value="₹5L – ₹10L">₹5L – ₹10L</option>
                      <option value="₹10L – ₹25L">₹10L – ₹25L</option>
                      <option value="₹25L – ₹50L">₹25L – ₹50L</option>
                      <option value="Above ₹50L">Above ₹50L</option>
                    </select>
                  </div>
                </div>

                {/* Live Camera Selfie Verification */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Live Selfie Photo (Mandatory)
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Capture a clear live face photo via camera or upload a recent selfie.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!cameraActive && (
                        <button
                          type="button"
                          onClick={() => void startCamera()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          {livePhotoDataUrl ? 'Retake via Camera' : 'Open Live Camera'}
                        </button>
                      )}
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Photo
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => void handleFileChange(e, setLivePhotoDataUrl, false)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {cameraError && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">{cameraError}</p>
                  )}

                  {cameraActive && (
                    <div className="space-y-2.5">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-60 object-cover rounded-lg bg-slate-950 border border-slate-800"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={captureLivePhoto}
                          className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                        >
                          Capture Live Photo
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg"
                        >
                          Cancel Camera
                        </button>
                      </div>
                    </div>
                  )}

                  {!cameraActive && livePhotoDataUrl && (
                    <div className="flex items-center gap-4">
                      <img
                        src={livePhotoDataUrl}
                        alt="Live KYC Selfie Preview"
                        className="w-24 h-24 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                      />
                      <div className="space-y-1 text-xs">
                        <div className="font-medium text-emerald-600 dark:text-emerald-400">
                          Live Photo Ready
                        </div>
                        <button
                          type="button"
                          onClick={() => void startCamera()}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Retake Live Photo
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Optional Document Scans */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      label: 'Aadhaar Copy (opt)',
                      value: aadhaarDocDataUrl,
                      setter: setAadhaarDocDataUrl,
                    },
                    {
                      label: 'PAN Copy (opt)',
                      value: panDocDataUrl,
                      setter: setPanDocDataUrl,
                    },
                    {
                      label: 'ITR-V PDF/Img (opt)',
                      value: itrDocDataUrl,
                      setter: setItrDocDataUrl,
                    },
                  ].map((doc) => (
                    <label
                      key={doc.label}
                      className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-400 transition-colors cursor-pointer flex flex-col items-center justify-center text-center gap-1"
                    >
                      <FileText
                        className={`w-4 h-4 ${
                          doc.value ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {doc.value ? 'Attached ✓' : doc.label}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={(e) => void handleFileChange(e, doc.setter, true)}
                        className="hidden"
                      />
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={busy || !livePhotoDataUrl}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  {busy ? 'Submitting KYC Documents...' : 'Submit Complete KYC for Admin Approval'}
                </button>
              </form>
                </>
              )}
            </>
          )}
        </div>
      </div>
    );

  if (lockMode) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      {card}
    </div>
  );
};
