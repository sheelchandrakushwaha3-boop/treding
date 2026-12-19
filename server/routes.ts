import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import {
  createClientRecord,
  createInviteRecord,
  hashPasswordScrypt,
  isValidImageDataUrl,
  loadStore,
  normalizeEmail,
  normalizeIndianMobile,
  saveStore,
  signAuthToken,
  verifyAuthToken,
  verifyPasswordScrypt,
} from './store.ts';
import type { ClientInviteRecord, PaymentUpiRecord, ServerClientRecord } from './types.ts';

interface OtpChallenge {
  otpHash: string;
  expiresAtMs: number;
  attemptsLeft: number;
  name: string;
  inviteCode?: string;
}

const otpChallenges = new Map<string, OtpChallenge>();
const OTP_HMAC_KEY = crypto.randomBytes(32);

function hashOtp(otp: string): string {
  return crypto.createHmac('sha256', OTP_HMAC_KEY).update(otp).digest('hex');
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const payload = verifyAuthToken(extractBearer(req));
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

interface ClientAuthedRequest extends Request {
  clientId?: string;
}

function requireClient(req: ClientAuthedRequest, res: Response, next: NextFunction): void {
  const payload = verifyAuthToken(extractBearer(req));
  if (!payload || payload.role !== 'client') {
    res.status(401).json({ error: 'Client session expired or invalid. Please log in again.' });
    return;
  }
  req.clientId = payload.sub;
  next();
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function registerApiRoutes(app: Express): void {
  // ---------------- ADMIN AUTH & BOOTSTRAP ----------------
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const store = loadStore();
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const envResetKey = process.env.ADMIN_RESET_KEY?.trim();
    res.json({
      adminEmail: store.adminEmail,
      hasPasscode: Boolean(envPass || store.adminCredential),
      usesEnv: Boolean(envPass),
      hasResetKey: Boolean(envResetKey),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();
    if (envPass || store.adminCredential) {
      res.status(403).json({ error: 'Admin passcode is already configured.' });
      return;
    }

    const emailInput = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : null;
    if (req.body?.email && !emailInput) {
      res.status(400).json({ error: 'Enter a valid Admin Email ID.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Admin password must be between 6 and 100 characters.' });
      return;
    }

    if (emailInput) {
      store.adminEmail = emailInput;
    }
    store.adminCredential = {
      ...hashPasswordScrypt(password),
      claimedAtMs: Date.now(),
    };
    saveStore(store);

    const token = signAuthToken('admin', store.adminEmail, 43200);
    res.json({ ok: true, token, adminEmail: store.adminEmail });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'Enter the admin password.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();

    if (emailRaw) {
      const normalized = normalizeEmail(emailRaw);
      if (!normalized || normalized !== store.adminEmail) {
        res.status(401).json({ error: 'Admin email ID does not match the configured admin account.' });
        return;
      }
    }

    let verified = false;
    if (envPass) {
      verified = timingSafeStringMatch(password, envPass);
    } else if (store.adminCredential) {
      verified = verifyPasswordScrypt(password, store.adminCredential);
    } else {
      res.status(400).json({ error: 'Admin password has not been claimed yet.' });
      return;
    }

    if (!verified) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }

    const token = signAuthToken('admin', store.adminEmail, 43200);
    res.json({ ok: true, token, adminEmail: store.adminEmail });
  });

  app.post('/api/admin/email', requireAdmin, (req, res) => {
    const nextEmail = normalizeEmail(String(req.body?.email ?? ''));
    if (!nextEmail) {
      res.status(400).json({ error: 'Enter a valid Admin Email ID.' });
      return;
    }
    const store = loadStore();
    store.adminEmail = nextEmail;
    saveStore(store);
    res.json({ ok: true, adminEmail: store.adminEmail });
  });

  app.post('/api/admin/change-password', requireAdmin, (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      res.status(400).json({
        error:
          'Password is controlled by the ADMIN_PASSCODE environment secret. Update ADMIN_PASSCODE in AI Studio Settings / Secrets and restart/republish.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!currentPassword) {
      res.status(400).json({ error: 'Enter your current Admin password.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'New password must be between 6 and 100 characters.' });
      return;
    }

    const store = loadStore();
    if (!store.adminCredential || !verifyPasswordScrypt(currentPassword, store.adminCredential)) {
      res.status(401).json({ error: 'Current Admin password is incorrect.' });
      return;
    }

    store.adminCredential = {
      ...hashPasswordScrypt(newPassword),
      claimedAtMs: Date.now(),
    };
    saveStore(store);
    res.json({ ok: true, message: 'Admin password updated successfully.' });
  });

  app.post('/api/admin/reset-password', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      res.status(400).json({
        error:
          'ADMIN_PASSCODE secret is active. Update ADMIN_PASSCODE in AI Studio Settings / Secrets and restart/republish to change your Admin password.',
      });
      return;
    }

    const envResetKey = process.env.ADMIN_RESET_KEY?.trim();
    if (!envResetKey) {
      res.status(400).json({
        error:
          'Recovery key is not configured. Set ADMIN_RESET_KEY (or ADMIN_PASSCODE) in AI Studio Settings / Secrets to reset your Admin password safely.',
      });
      return;
    }

    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const recoveryKey =
      typeof req.body?.recoveryKey === 'string' ? req.body.recoveryKey.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    const store = loadStore();
    if (emailRaw) {
      const normalized = normalizeEmail(emailRaw);
      if (!normalized || normalized !== store.adminEmail) {
        res.status(401).json({ error: 'Admin email ID does not match the configured admin account.' });
        return;
      }
    }
    if (!recoveryKey || !timingSafeStringMatch(recoveryKey, envResetKey)) {
      res.status(401).json({ error: 'Invalid Admin Recovery Key.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'New password must be between 6 and 100 characters.' });
      return;
    }

    store.adminCredential = {
      ...hashPasswordScrypt(newPassword),
      claimedAtMs: Date.now(),
    };
    saveStore(store);

    const token = signAuthToken('admin', store.adminEmail, 43200);
    res.json({
      ok: true,
      token,
      adminEmail: store.adminEmail,
      message: 'Admin password reset successfully.',
    });
  });

  app.post('/api/admin/share-url', requireAdmin, (req, res) => {
    const raw = String(req.body?.shareBaseUrl ?? '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[a-zA-Z0-9.:-]+$/i.test(raw)) {
      res.status(400).json({ error: 'Enter a valid http:// or https:// base app URL.' });
      return;
    }
    const store = loadStore();
    store.shareBaseUrl = raw;
    saveStore(store);
    res.json({ ok: true, shareBaseUrl: store.shareBaseUrl });
  });

  // ---------------- ADMIN SERVER OPERATIONS ----------------
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = loadStore();
    const totalAum = store.clients.reduce(
      (sum, c) => sum + (c.availableMargin || 0) + (c.usedMargin || 0),
      0
    );
    const pendingKycCount = store.clients.filter((c) => c.kyc?.status === 'PENDING').length;
    const approvedKycCount = store.clients.filter((c) => c.kyc?.status === 'APPROVED').length;
    const totalOrders = store.clients.reduce((sum, c) => sum + c.orders.length, 0);

    res.json({
      adminEmail: store.adminEmail,
      shareBaseUrl: store.shareBaseUrl || '',
      clients: store.clients,
      invites: store.invites,
      paymentMethods: store.paymentMethods || [],
      stats: {
        totalClients: store.clients.length,
        pendingKycCount,
        approvedKycCount,
        totalInvites: store.invites.length,
        totalAum: round2(totalAum),
        totalOrders,
      },
    });
  });

  app.post('/api/admin/invites', requireAdmin, (req, res) => {
    const items = Array.isArray(req.body?.invites) ? req.body.invites : [];
    if (items.length === 0 || items.length > 50) {
      res.status(400).json({ error: 'Provide between 1 and 50 client invite entries.' });
      return;
    }

    const store = loadStore();
    const created: ClientInviteRecord[] = [];
    const errors: string[] = [];

    for (let i = 0; i < items.length; i++) {
      const entry = items[i] as { name?: string; mobile?: string; email?: string };
      const mobile = normalizeIndianMobile(String(entry?.mobile ?? ''));
      const email = normalizeEmail(String(entry?.email ?? ''));
      const name = String(entry?.name ?? '').trim();

      if (!mobile || !email) {
        errors.push(`Row ${i + 1}: valid 10-digit Indian mobile and email required.`);
        continue;
      }

      const invite = createInviteRecord({ name, mobile, email });
      created.push(invite);
      store.invites.unshift(invite);
    }

    if (created.length === 0) {
      res.status(400).json({ error: errors[0] || 'No valid invite entries found.' });
      return;
    }

    saveStore(store);
    res.json({ ok: true, created, errors });
  });

  app.delete('/api/admin/invites/:code', requireAdmin, (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!/^[A-Z0-9_]{4,32}$/.test(code)) {
      res.status(400).json({ error: 'Invalid invite code.' });
      return;
    }
    const store = loadStore();
    store.invites = store.invites.filter((inv) => inv.code !== code);
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/kyc-decision', requireAdmin, (req, res) => {
    const clientId = String(req.body?.clientId ?? '').trim();
    const decision = String(req.body?.decision ?? '').trim();
    const remarks = String(req.body?.remarks ?? '').trim().slice(0, 300);

    if (!clientId || (decision !== 'APPROVED' && decision !== 'REJECTED')) {
      res.status(400).json({ error: 'Valid clientId and decision (APPROVED/REJECTED) required.' });
      return;
    }

    const store = loadStore();
    const client = store.clients.find((c) => c.id === clientId);
    if (!client || !client.kyc) {
      res.status(404).json({ error: 'Client KYC submission not found.' });
      return;
    }

    client.kyc.status = decision;
    client.kyc.reviewedAtMs = Date.now();
    client.kyc.remarks = remarks || (decision === 'APPROVED' ? 'Verified by Admin' : 'Documents rejected');
    saveStore(store);
    res.json({ ok: true, client });
  });

  app.post('/api/admin/client-funds', requireAdmin, (req, res) => {
    const clientId = String(req.body?.clientId ?? '').trim();
    const action = String(req.body?.action ?? '').trim().toUpperCase();
    const amount = round2(Number(req.body?.amount));

    const isValidAction = action === 'CREDIT' || action === 'DEBIT' || action === 'SET';
    const isValidAmount =
      Number.isFinite(amount) &&
      amount <= 100_000_000 &&
      (action === 'SET' ? amount >= 0 : amount > 0);

    if (!clientId || !isValidAction || !isValidAmount) {
      res.status(400).json({
        error:
          action === 'SET'
            ? 'Valid clientId and non-negative balance amount required.'
            : 'Valid clientId, action (CREDIT/DEBIT/SET), and positive amount required.',
      });
      return;
    }

    const store = loadStore();
    const client = store.clients.find((c) => c.id === clientId);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }

    if (action === 'DEBIT' && amount > client.availableMargin) {
      res.status(400).json({ error: 'Debit amount exceeds client available margin.' });
      return;
    }

    const prevMargin = round2(client.availableMargin || 0);
    let nextMargin = prevMargin;
    let txType: 'DEPOSIT' | 'WITHDRAW' = 'DEPOSIT';
    let txAmount = amount;

    if (action === 'CREDIT') {
      nextMargin = round2(prevMargin + amount);
      txType = 'DEPOSIT';
      txAmount = amount;
    } else if (action === 'DEBIT') {
      nextMargin = round2(prevMargin - amount);
      txType = 'WITHDRAW';
      txAmount = amount;
    } else {
      nextMargin = amount;
      const diff = round2(nextMargin - prevMargin);
      txType = diff >= 0 ? 'DEPOSIT' : 'WITHDRAW';
      txAmount = Math.abs(diff);
    }

    client.availableMargin = nextMargin;

    if (txAmount > 0) {
      client.transactions.unshift({
        id: `TX_${Date.now()}_ADM`,
        type: txType,
        amount: txAmount,
        method: 'IMPS',
        status: 'SUCCESS',
        createdAtMs: Date.now(),
      });
      client.transactions = client.transactions.slice(0, 50);
    }
    saveStore(store);

    res.json({ ok: true, client });
  });

  // ---------------- ADMIN UPI ID & QR CODE MANAGEMENT ----------------
  app.get('/api/payment-methods', (_req, res) => {
    const store = loadStore();
    const activeMethods = (store.paymentMethods || []).filter((m) => m.isActive);
    res.json({ ok: true, paymentMethods: activeMethods });
  });

  app.post('/api/admin/payment-methods', requireAdmin, (req, res) => {
    const label = String(req.body?.label ?? '').trim().slice(0, 80);
    const upiId = String(req.body?.upiId ?? '').trim().slice(0, 100);
    const rawQr = req.body?.qrImageDataUrl;
    const qrImageDataUrl = typeof rawQr === 'string' && rawQr.trim() ? rawQr.trim() : undefined;

    if (label.length < 2) {
      res.status(400).json({ error: 'Enter a valid label (e.g. Main Business UPI).' });
      return;
    }
    if (!upiId && !qrImageDataUrl) {
      res.status(400).json({ error: 'Provide either a UPI ID or a Payment QR code image.' });
      return;
    }
    if (upiId && (!upiId.includes('@') || /\s/.test(upiId) || upiId.length < 5)) {
      res.status(400).json({ error: 'Enter a valid UPI ID (e.g. merchant@okaxis).' });
      return;
    }
    if (qrImageDataUrl && !isValidImageDataUrl(qrImageDataUrl, false)) {
      res.status(400).json({ error: 'Invalid QR image. Upload a JPG, PNG, or WebP image (max 1.5MB).' });
      return;
    }

    const store = loadStore();
    const current = store.paymentMethods || [];
    if (current.length >= 10) {
      res.status(400).json({ error: 'Maximum 10 UPI / QR entries allowed. Delete an old entry first.' });
      return;
    }

    const paymentMethod: PaymentUpiRecord = {
      id: `UPI_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      label,
      upiId,
      qrImageDataUrl,
      isActive: true,
      createdAtMs: Date.now(),
    };

    store.paymentMethods = [paymentMethod, ...current];
    saveStore(store);

    res.json({ ok: true, paymentMethod, paymentMethods: store.paymentMethods });
  });

  app.patch('/api/admin/payment-methods/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^UPI_[A-Z0-9]{6,16}$/.test(id)) {
      res.status(400).json({ error: 'Invalid payment method ID.' });
      return;
    }
    const store = loadStore();
    const current = store.paymentMethods || [];
    const target = current.find((m) => m.id === id);
    if (!target) {
      res.status(404).json({ error: 'UPI / QR entry not found.' });
      return;
    }
    if (typeof req.body?.isActive === 'boolean') {
      target.isActive = req.body.isActive;
    } else {
      target.isActive = !target.isActive;
    }
    saveStore(store);
    res.json({ ok: true, paymentMethod: target, paymentMethods: current });
  });

  app.delete('/api/admin/payment-methods/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^UPI_[A-Z0-9]{6,16}$/.test(id)) {
      res.status(400).json({ error: 'Invalid payment method ID.' });
      return;
    }
    const store = loadStore();
    const current = store.paymentMethods || [];
    const next = current.filter((m) => m.id !== id);
    if (next.length === current.length) {
      res.status(404).json({ error: 'UPI / QR entry not found.' });
      return;
    }
    store.paymentMethods = next;
    saveStore(store);
    res.json({ ok: true, paymentMethods: next });
  });

  app.post('/api/admin/client-status', requireAdmin, (req, res) => {
    const clientId = String(req.body?.clientId ?? '').trim();
    const status = String(req.body?.status ?? '').trim();

    if (!clientId || (status !== 'ACTIVE' && status !== 'FROZEN')) {
      res.status(400).json({ error: 'Valid clientId and status (ACTIVE/FROZEN) required.' });
      return;
    }

    const store = loadStore();
    const client = store.clients.find((c) => c.id === clientId);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }

    client.status = status;
    saveStore(store);
    res.json({ ok: true, client });
  });

  // ---------------- PUBLIC INVITE RESOLUTION ----------------
  app.get('/api/invite/:code', (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!/^[A-Z0-9_]{4,32}$/.test(code)) {
      res.status(404).json({ error: 'Invalid invite link.' });
      return;
    }
    const store = loadStore();
    const invite = store.invites.find((inv) => inv.code === code);
    if (!invite) {
      res.status(404).json({ error: 'Invite link not found or expired.' });
      return;
    }
    if (invite.status === 'SENT') {
      invite.status = 'OPENED';
      invite.openedAtMs = Date.now();
      saveStore(store);
    }
    res.json({
      ok: true,
      invite: {
        code: invite.code,
        name: invite.name,
        mobile: invite.mobile,
        email: invite.email,
        status: invite.status,
      },
    });
  });

  // ---------------- CLIENT MOBILE + EMAIL OTP AUTH ----------------
  async function sendMobileSmsOtp(mobile: string, otp: string): Promise<boolean> {
    const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();
    const webhookUrl = process.env.SMS_WEBHOOK_URL?.trim();

    if (fast2smsKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const smsRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            authorization: fast2smsKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            route: 'otp',
            variables_values: otp,
            numbers: mobile,
          }),
        });
        if (smsRes.ok) return true;
      } catch {
        // Fallback to preview/webhook if provider fails
      } finally {
        clearTimeout(timeout);
      }
    }

    if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const hookRes = await fetch(webhookUrl, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mobile: `+91${mobile}`,
            otp,
            message: `Your Angel 0ne login OTP is ${otp}. Valid for 5 minutes.`,
          }),
        });
        if (hookRes.ok) return true;
      } catch {
        // Fallback cleanly
      } finally {
        clearTimeout(timeout);
      }
    }

    return false;
  }

  app.post('/api/auth/request-otp', async (req, res) => {
    const mobile = normalizeIndianMobile(String(req.body?.mobile ?? ''));
    const email = normalizeEmail(String(req.body?.email ?? ''));
    const name = String(req.body?.name ?? '').trim().slice(0, 100);
    const inviteCode = String(req.body?.inviteCode ?? '').trim().slice(0, 32);

    if (!mobile) {
      res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const key = `${mobile}:${email}`;
    otpChallenges.set(key, {
      otpHash: hashOtp(otp),
      expiresAtMs: Date.now() + 5 * 60_000,
      attemptsLeft: 5,
      name,
      inviteCode: inviteCode || undefined,
    });

    const smsSent = await sendMobileSmsOtp(mobile, otp);

    res.json({
      ok: true,
      mobile,
      email,
      smsSent,
      message: smsSent
        ? `6-digit OTP sent to your mobile +91 ${mobile}.`
        : `6-digit OTP generated for +91 ${mobile} (${email}).`,
      ...(smsSent ? {} : { previewOtp: otp }),
    });
  });

  app.post('/api/auth/verify-otp', (req, res) => {
    const mobile = normalizeIndianMobile(String(req.body?.mobile ?? ''));
    const email = normalizeEmail(String(req.body?.email ?? ''));
    const otp = String(req.body?.otp ?? '').trim();

    if (!mobile || !email || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Valid mobile number, email, and 6-digit OTP are required.' });
      return;
    }

    const key = `${mobile}:${email}`;
    const challenge = otpChallenges.get(key);
    if (!challenge) {
      res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
      return;
    }
    if (Date.now() > challenge.expiresAtMs) {
      otpChallenges.delete(key);
      res.status(400).json({ error: 'OTP expired. Please request a new OTP.' });
      return;
    }
    if (challenge.attemptsLeft <= 0) {
      otpChallenges.delete(key);
      res.status(429).json({ error: 'Too many incorrect attempts. Request a new OTP.' });
      return;
    }

    const candidateHash = hashOtp(otp);
    const valid = timingSafeStringMatch(candidateHash, challenge.otpHash);
    if (!valid) {
      challenge.attemptsLeft -= 1;
      res.status(401).json({
        error: `Incorrect OTP. ${challenge.attemptsLeft} attempt(s) remaining.`,
      });
      return;
    }

    otpChallenges.delete(key);

    const store = loadStore();
    let client = store.clients.find((c) => c.mobile === mobile || c.email === email);
    if (!client) {
      client = createClientRecord({
        name: challenge.name || email.split('@')[0],
        mobile,
        email,
        inviteCode: challenge.inviteCode,
      });
      store.clients.unshift(client);
    } else {
      client.lastLoginAtMs = Date.now();
      if (challenge.name && challenge.name.length >= 2) {
        client.name = challenge.name;
      }
    }

    if (challenge.inviteCode) {
      const inv = store.invites.find((item) => item.code === challenge.inviteCode);
      if (inv) {
        inv.status = 'REGISTERED';
        inv.registeredClientId = client.id;
      }
    }

    saveStore(store);
    const token = signAuthToken('client', client.id, 86400);
    res.json({ ok: true, token, client });
  });

  // ---------------- CLIENT AUTHENTICATED OPERATIONS ----------------
  app.get('/api/client/me', requireClient, (req: ClientAuthedRequest, res) => {
    const store = loadStore();
    const client = store.clients.find((c) => c.id === req.clientId);
    if (!client) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    res.json({ ok: true, client });
  });

  app.post('/api/client/kyc', requireClient, (req: ClientAuthedRequest, res) => {
    const store = loadStore();
    const client = store.clients.find((c) => c.id === req.clientId);
    if (!client) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }

    const fullName = String(req.body?.fullName ?? '').trim();
    const aadhaarNumber = String(req.body?.aadhaarNumber ?? '').replace(/\s+/g, '');
    const panNumber = String(req.body?.panNumber ?? '').trim().toUpperCase();
    const rawProofType = String(req.body?.incomeProofType ?? '').trim().toUpperCase();
    const itrAssessmentYear = String(req.body?.itrAssessmentYear ?? '').trim();
    const itrAckNumber = String(req.body?.itrAckNumber ?? '').trim().toUpperCase();
    const incomeSlab = String(req.body?.incomeSlab ?? '').trim();
    const bankStatementBankName = String(req.body?.bankStatementBankName ?? '').trim().slice(0, 80);
    const bankStatementPeriod = String(req.body?.bankStatementPeriod ?? 'Last 6 Months').trim().slice(0, 60);
    const livePhotoDataUrl = req.body?.livePhotoDataUrl;
    const aadhaarDocDataUrl = req.body?.aadhaarDocDataUrl;
    const panDocDataUrl = req.body?.panDocDataUrl;
    const itrDocDataUrl = req.body?.itrDocDataUrl;
    const bankStatementDocDataUrl = req.body?.bankStatementDocDataUrl;

    const incomeProofType: 'NONE' | 'ITR' | 'BANK_STATEMENT' =
      rawProofType === 'ITR' || rawProofType === 'BANK_STATEMENT' || rawProofType === 'NONE'
        ? rawProofType
        : itrAckNumber || itrDocDataUrl
        ? 'ITR'
        : bankStatementDocDataUrl
        ? 'BANK_STATEMENT'
        : 'NONE';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Full name as per PAN/Aadhaar is required.' });
      return;
    }
    if (!/^\d{12}$/.test(aadhaarNumber)) {
      res.status(400).json({ error: 'Enter a valid 12-digit Aadhaar card number.' });
      return;
    }
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
      res.status(400).json({ error: 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).' });
      return;
    }
    if (!isValidImageDataUrl(livePhotoDataUrl, false)) {
      res.status(400).json({ error: 'Please capture or upload a valid live selfie photo for KYC.' });
      return;
    }

    if (aadhaarDocDataUrl && !isValidImageDataUrl(aadhaarDocDataUrl, true)) {
      res.status(400).json({ error: 'Invalid Aadhaar document format (use JPG/PNG/PDF).' });
      return;
    }
    if (panDocDataUrl && !isValidImageDataUrl(panDocDataUrl, true)) {
      res.status(400).json({ error: 'Invalid PAN document format (use JPG/PNG/PDF).' });
      return;
    }
    if (itrDocDataUrl && !isValidImageDataUrl(itrDocDataUrl, true)) {
      res.status(400).json({ error: 'Invalid ITR document format (use JPG/PNG/PDF).' });
      return;
    }
    if (bankStatementDocDataUrl && !isValidImageDataUrl(bankStatementDocDataUrl, true)) {
      res.status(400).json({ error: 'Invalid Bank Statement format (use PDF/JPG/PNG).' });
      return;
    }

    if (incomeProofType === 'ITR') {
      const hasItrAck = itrAckNumber.length >= 5 && itrAckNumber.length <= 32;
      if (!itrAssessmentYear || (!hasItrAck && !itrDocDataUrl)) {
        res.status(400).json({
          error: 'Enter valid ITR Acknowledgement Number or upload ITR-V PDF/Image (or choose Skip for Now).',
        });
        return;
      }
    } else if (incomeProofType === 'BANK_STATEMENT') {
      if (!bankStatementDocDataUrl) {
        res.status(400).json({
          error: 'Please upload your last 6 months Bank Statement (PDF/JPG/PNG) or choose Skip for Now.',
        });
        return;
      }
    }

    const now = Date.now();
    client.kyc = {
      status: 'PENDING',
      fullName,
      aadhaarNumber,
      panNumber,
      incomeProofType,
      itrAssessmentYear: incomeProofType === 'ITR' ? itrAssessmentYear : '',
      itrAckNumber: incomeProofType === 'ITR' ? itrAckNumber : '',
      incomeSlab: incomeSlab || '₹5L – ₹10L',
      livePhotoDataUrl,
      aadhaarDocDataUrl: aadhaarDocDataUrl || undefined,
      panDocDataUrl: panDocDataUrl || undefined,
      itrDocDataUrl: incomeProofType === 'ITR' ? itrDocDataUrl || undefined : undefined,
      bankStatementDocDataUrl:
        incomeProofType === 'BANK_STATEMENT' ? bankStatementDocDataUrl || undefined : undefined,
      bankStatementBankName:
        incomeProofType === 'BANK_STATEMENT' ? bankStatementBankName || undefined : undefined,
      bankStatementPeriod:
        incomeProofType === 'BANK_STATEMENT' ? bankStatementPeriod || 'Last 6 Months' : undefined,
      incomeProofSubmittedAtMs: incomeProofType !== 'NONE' ? now : undefined,
      submittedAtMs: now,
    };
    saveStore(store);

    const proofSummary =
      incomeProofType === 'ITR'
        ? 'ITR'
        : incomeProofType === 'BANK_STATEMENT'
        ? '6-Month Bank Statement'
        : 'Income Proof skipped (Equity only until submitted)';

    res.json({
      ok: true,
      client,
      message: `KYC submitted (${proofSummary}). Pending Admin approval.`,
    });
  });

  app.post('/api/client/income-proof', requireClient, (req: ClientAuthedRequest, res) => {
    const store = loadStore();
    const client = store.clients.find((c) => c.id === req.clientId);
    if (!client) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    if (!client.kyc) {
      res.status(400).json({ error: 'Please complete basic KYC first before adding F&O income proof.' });
      return;
    }

    const rawProofType = String(req.body?.incomeProofType ?? '').trim().toUpperCase();
    if (rawProofType !== 'ITR' && rawProofType !== 'BANK_STATEMENT') {
      res.status(400).json({ error: 'Choose either ITR or 6-Month Bank Statement to activate Options trading.' });
      return;
    }

    const itrAssessmentYear = String(req.body?.itrAssessmentYear ?? '').trim();
    const itrAckNumber = String(req.body?.itrAckNumber ?? '').trim().toUpperCase();
    const itrDocDataUrl = req.body?.itrDocDataUrl;
    const bankStatementDocDataUrl = req.body?.bankStatementDocDataUrl;
    const bankStatementBankName = String(req.body?.bankStatementBankName ?? '').trim().slice(0, 80);
    const bankStatementPeriod = String(req.body?.bankStatementPeriod ?? 'Last 6 Months').trim().slice(0, 60);
    const incomeSlab = String(req.body?.incomeSlab ?? '').trim();

    if (itrDocDataUrl && !isValidImageDataUrl(itrDocDataUrl, true)) {
      res.status(400).json({ error: 'Invalid ITR document format (use JPG/PNG/PDF).' });
      return;
    }
    if (bankStatementDocDataUrl && !isValidImageDataUrl(bankStatementDocDataUrl, true)) {
      res.status(400).json({ error: 'Invalid Bank Statement format (use PDF/JPG/PNG).' });
      return;
    }

    if (rawProofType === 'ITR') {
      const hasItrAck = itrAckNumber.length >= 5 && itrAckNumber.length <= 32;
      if (!itrAssessmentYear || (!hasItrAck && !itrDocDataUrl)) {
        res.status(400).json({
          error: 'Enter valid ITR Assessment Year and Acknowledgement Number, or attach ITR-V copy.',
        });
        return;
      }
      client.kyc.incomeProofType = 'ITR';
      client.kyc.itrAssessmentYear = itrAssessmentYear;
      client.kyc.itrAckNumber = itrAckNumber;
      if (itrDocDataUrl) client.kyc.itrDocDataUrl = itrDocDataUrl;
    } else {
      if (!bankStatementDocDataUrl) {
        res.status(400).json({
          error: 'Please upload your last 6 months Bank Statement (PDF, JPG, or PNG).',
        });
        return;
      }
      client.kyc.incomeProofType = 'BANK_STATEMENT';
      client.kyc.bankStatementDocDataUrl = bankStatementDocDataUrl;
      client.kyc.bankStatementBankName = bankStatementBankName || undefined;
      client.kyc.bankStatementPeriod = bankStatementPeriod || 'Last 6 Months';
    }

    if (incomeSlab) {
      client.kyc.incomeSlab = incomeSlab;
    }
    client.kyc.incomeProofSubmittedAtMs = Date.now();
    saveStore(store);

    res.json({
      ok: true,
      client,
      message:
        rawProofType === 'ITR'
          ? 'ITR submitted! Index Options & Stock Options trading is now unlocked.'
          : '6-Month Bank Statement submitted! Index Options & Stock Options trading is now unlocked.',
    });
  });

  app.post('/api/client/funds', requireClient, (req: ClientAuthedRequest, res) => {
    const store = loadStore();
    const client = store.clients.find((c) => c.id === req.clientId);
    if (!client) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }

    const type = String(req.body?.type ?? '').trim();
    const amount = round2(Number(req.body?.amount));
    const method = String(req.body?.method ?? 'UPI').trim();

    if ((type !== 'DEPOSIT' && type !== 'WITHDRAW') || !Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
      res.status(400).json({ error: 'Valid transfer type and positive amount required.' });
      return;
    }
    if (method !== 'UPI' && method !== 'NETBANKING' && method !== 'IMPS') {
      res.status(400).json({ error: 'Valid payment method (UPI, NETBANKING, IMPS) required.' });
      return;
    }
    if (client.status === 'FROZEN') {
      res.status(403).json({ error: 'Account is currently frozen by Admin.' });
      return;
    }
    if (type === 'WITHDRAW' && amount > client.availableMargin) {
      res.status(400).json({ error: 'Insufficient withdrawable margin.' });
      return;
    }

    client.availableMargin =
      type === 'DEPOSIT'
        ? round2(client.availableMargin + amount)
        : round2(client.availableMargin - amount);

    client.transactions.unshift({
      id: `TX_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      type,
      amount,
      method,
      status: 'SUCCESS',
      createdAtMs: Date.now(),
    });
    client.transactions = client.transactions.slice(0, 50);
    saveStore(store);

    res.json({
      ok: true,
      client,
      message: `${type === 'DEPOSIT' ? 'Added' : 'Withdrew'} ₹${amount.toLocaleString('en-IN')} via ${method}.`,
    });
  });

  app.post('/api/client/sync-state', requireClient, (req: ClientAuthedRequest, res) => {
    const store = loadStore();
    const client = store.clients.find((c) => c.id === req.clientId);
    if (!client) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    if (client.status === 'FROZEN') {
      res.status(403).json({ error: 'Trading is paused: Account frozen by Admin.' });
      return;
    }

    const availableMargin = Number(req.body?.availableMargin);
    const usedMargin = Number(req.body?.usedMargin);
    if (
      !Number.isFinite(availableMargin) ||
      availableMargin < 0 ||
      !Number.isFinite(usedMargin) ||
      usedMargin < 0
    ) {
      res.status(400).json({ error: 'Invalid margin balances.' });
      return;
    }

    client.availableMargin = round2(availableMargin);
    client.usedMargin = round2(usedMargin);
    if (Array.isArray(req.body?.watchlist)) {
      client.watchlist = (req.body.watchlist as unknown[])
        .filter((s): s is string => typeof s === 'string')
        .slice(0, 25);
    }
    if (Array.isArray(req.body?.holdings)) {
      client.holdings = (req.body.holdings as ServerClientRecord['holdings']).slice(0, 50);
    }
    if (Array.isArray(req.body?.positions)) {
      client.positions = (req.body.positions as ServerClientRecord['positions']).slice(0, 50);
    }
    if (Array.isArray(req.body?.orders)) {
      client.orders = (req.body.orders as ServerClientRecord['orders']).slice(0, 50);
    }

    saveStore(store);
    res.json({ ok: true, client });
  });
}
