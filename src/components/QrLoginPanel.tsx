import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  QrCode,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import {
  QR_SESSION_TTL_MS,
  buildQrLoginScanUrl,
  cleanupQrLoginSession,
  detectFriendlyDeviceLabel,
  generateQrSessionId,
  subscribeToQrLoginSession,
  type QrLoginSessionPayload,
} from '../services/firebaseQrLogin';

interface QrLoginPanelProps {
  compact?: boolean;
  onSuccess?: () => void;
}

export function QrLoginPanel({ compact = false, onSuccess }: QrLoginPanelProps) {
  const { login, loginWithGoogle, sendEmailSignInLink } = useAccount();

  const deviceLabel = useMemo(() => detectFriendlyDeviceLabel(), []);
  const [sessionId, setSessionId] = useState<string>(() => generateQrSessionId());
  const [expiresAtMs, setExpiresAtMs] = useState<number>(() => Date.now() + QR_SESSION_TTL_MS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrGenerating, setQrGenerating] = useState<boolean>(true);
  const [approvedSession, setApprovedSession] = useState<QrLoginSessionPayload | null>(null);

  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingEmailLink, setSendingEmailLink] = useState(false);
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const passwordRef = useRef<HTMLInputElement | null>(null);

  const scanUrl = useMemo(
    () => buildQrLoginScanUrl(sessionId, deviceLabel),
    [sessionId, deviceLabel]
  );

  const remainingSec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const isExpired = !approvedSession && remainingSec <= 0;

  const regenerateQr = useCallback(() => {
    setApprovedSession(null);
    setEmailInput('');
    setPasswordInput('');
    setEmailLinkSent(false);
    setErrorMsg('');
    setSessionId(generateQrSessionId());
    setExpiresAtMs(Date.now() + QR_SESSION_TTL_MS);
    setNowMs(Date.now());
  }, []);

  // Countdown tick while waiting for phone scan
  useEffect(() => {
    if (approvedSession) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [approvedSession]);

  // Render crisp local QR code (no external third-party QR servers)
  useEffect(() => {
    let active = true;
    setQrGenerating(true);
    void QRCode.toDataURL(scanUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: compact ? 200 : 228,
      color: {
        dark: '#141414',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrGenerating(false);
        }
      })
      .catch(() => {
        if (active) {
          setQrDataUrl('');
          setQrGenerating(false);
          setErrorMsg('Could not generate QR code. Tap Refresh to try again.');
        }
      });

    return () => {
      active = false;
    };
  }, [scanUrl, compact]);

  // Real-time Firestore listener waiting for the phone to tap Approve
  useEffect(() => {
    if (approvedSession || isExpired) return;
    const unsubscribe = subscribeToQrLoginSession(
      sessionId,
      (payload) => {
        setApprovedSession(payload);
        setErrorMsg('');
      },
      () => {
        // Ignore transient offline errors; Firestore reconnects automatically
      }
    );
    return () => unsubscribe();
  }, [sessionId, approvedSession, isExpired]);

  // Auto-focus password/PIN input once the phone approves a Key Account
  useEffect(() => {
    if (approvedSession?.accountType === 'key') {
      window.setTimeout(() => {
        passwordRef.current?.focus();
      }, 60);
    }
  }, [approvedSession]);

  const handleCompleteKeyOrEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvedSession) return;

    const identifier =
      approvedSession.accountType === 'key'
        ? approvedSession.loginHint || approvedSession.username
        : emailInput.trim();

    if (!identifier) {
      setErrorMsg('Enter your account email address to finish signing in.');
      return;
    }
    if (!passwordInput || passwordInput.length < 6) {
      setErrorMsg('Enter your password or PIN (at least 6 characters).');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await login({
        email: identifier,
        password: passwordInput,
      });
      void cleanupQrLoginSession(approvedSession.id);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Incorrect password or PIN. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogleSignIn = async () => {
    if (!approvedSession) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      void cleanupQrLoginSession(approvedSession.id);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendQrEmailLink = async () => {
    const clean = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setErrorMsg('Enter your account email above first so we know where to send the sign-in link.');
      return;
    }
    setErrorMsg('');
    setSendingEmailLink(true);
    try {
      await sendEmailSignInLink(clean);
      setEmailLinkSent(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send sign-in link right now.'
      );
    } finally {
      setSendingEmailLink(false);
    }
  };

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  if (approvedSession) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl glass-control px-4 py-3.5 border border-emerald-400/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                Phone Connected
              </p>
              <p className="text-sm font-display font-bold text-[#FFFFFF] truncate">
                {approvedSession.displayName}{' '}
                <span className="font-mono text-xs text-[#FFFFFF] font-semibold">
                  @{approvedSession.username}
                </span>
              </p>
              {approvedSession.accountType === 'key' && approvedSession.loginHint && (
                <p className="text-[11px] font-mono text-[#D2D2D2] truncate">
                  {approvedSession.loginHint}
                </p>
              )}
              {approvedSession.accountType === 'email' && approvedSession.loginHint && (
                <p className="text-[11px] font-mono text-[#D2D2D2] truncate">
                  {approvedSession.loginHint}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={regenerateQr}
            className="px-2.5 py-1.5 rounded-lg glass-control text-[11px] font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer shrink-0 disabled:opacity-50"
          >
            New QR
          </button>
        </div>

        {approvedSession.accountType === 'google' ? (
          <div className="space-y-3">
            <p className="text-xs text-[#D2D2D2] leading-relaxed text-center">
              Your phone sent your Google account (<span className="text-[#FFFFFF] font-semibold">@{approvedSession.username}</span>). Tap below to finish signing in on this device.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCompleteGoogleSignIn()}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#F2F2F2] disabled:opacity-60 text-[#0F172A] font-display font-bold text-sm inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.02 21.17 7.19 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.02 14.03c-.25-.74-.39-1.53-.39-2.35s.14-1.61.39-2.35V6.19H1.01C.37 7.47 0 8.9 0 11.68s.37 4.21 1.01 5.49l4.01-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.02 2.83 1.01 6.86l4.01 3.14c.98-2.95 3.73-5.25 6.98-5.25z"
                    />
                  </svg>
                  <span>Continue with Google as @{approvedSession.username}</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleCompleteKeyOrEmailSignIn(e)} className="space-y-3.5">
            {approvedSession.accountType === 'email' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="qr-complete-email"
                  className="block text-xs font-semibold text-[#D2D2D2]"
                >
                  Confirm Account Email
                </label>
                <input
                  id="qr-complete-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder={approvedSession.loginHint || 'you@example.com'}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="qr-complete-password"
                className="block text-xs font-semibold text-[#D2D2D2]"
              >
                {approvedSession.accountType === 'key'
                  ? 'Enter Your Password or PIN to Finish'
                  : 'Enter Your Password to Finish'}
              </label>
              <div className="relative">
                <input
                  ref={passwordRef}
                  id="qr-complete-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  maxLength={128}
                  required
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder={
                    approvedSession.accountType === 'key'
                      ? 'Your Key Account password or PIN'
                      : 'Your account password'
                  }
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#B3B3B3] hover:text-[#FFFFFF] p-1 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {emailLinkSent && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-200 leading-relaxed space-y-1.5">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Sign-in link sent! Tap it on your signed-in phone and hit{' '}
                    <strong className="text-[#FFFFFF]">Approve</strong> — this device will sign in automatically with no password.
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-[#FFFFFF] pl-6">
                  <span className="w-2 h-2 rounded-full bg-[#FFFFFF] animate-pulse shrink-0" />
                  <span>Waiting for approval from your phone...</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || sendingEmailLink}
              className="w-full py-3 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  {approvedSession.accountType === 'key' ? (
                    <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Sign In as @{approvedSession.username}</span>
                </>
              )}
            </button>

            {approvedSession.accountType === 'email' && (
              <button
                type="button"
                disabled={submitting || sendingEmailLink}
                onClick={() => void handleSendQrEmailLink()}
                className="w-full py-2.5 px-3 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                {sendingEmailLink ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>Sending Sign-In Link...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {emailLinkSent
                        ? 'Resend No-Password Sign-In Link'
                        : 'Or email me a no-password sign-in link'}
                    </span>
                  </>
                )}
              </button>
            )}
          </form>
        )}
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-3.5' : 'space-y-4'}>
      <div className="rounded-2xl glass-control p-3.5 border border-[#FFFFFF]/10 space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#FFFFFF]">
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" aria-hidden="true" />
            <span>Scan with Your Signed-In Phone</span>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#B3B3B3] tabular-nums">
            {isExpired ? 'Expired' : formatCountdown(remainingSec)}
          </span>
        </div>
        <p className="text-xs text-[#B3B3B3] leading-relaxed">
          Point your phone camera at this code to send your LIDLFLIX account straight to this screen.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center">
        <div className="relative rounded-2xl bg-white p-3 shadow-xl border-2 border-[#FFFFFF]/50">
          {qrGenerating ? (
            <div
              className={`${
                compact ? 'w-[184px] h-[184px]' : 'w-[208px] h-[208px]'
              } flex items-center justify-center`}
            >
              <Loader2 className="w-7 h-7 text-[#141414] animate-spin" aria-hidden="true" />
            </div>
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Scan this QR code with your phone to send your LIDLFLIX account"
              className={`${
                compact ? 'w-[184px] h-[184px]' : 'w-[208px] h-[208px]'
              } block rounded-lg select-none ${isExpired ? 'opacity-20 blur-[2px]' : ''}`}
            />
          ) : (
            <div
              className={`${
                compact ? 'w-[184px] h-[184px]' : 'w-[208px] h-[208px]'
              } flex items-center justify-center text-[#141414]`}
            >
              <QrCode className="w-10 h-10 opacity-40" aria-hidden="true" />
            </div>
          )}

          {isExpired && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <button
                type="button"
                onClick={regenerateQr}
                className="px-4 py-2 rounded-xl bg-[#141414] text-[#FFFFFF] font-display font-bold text-xs inline-flex items-center gap-1.5 shadow-lg cursor-pointer hover:bg-[#1F1F1F] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                <span>Refresh QR Code</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-[11px] text-[#B3B3B3] px-1">
        <span className="inline-flex items-center gap-1.5">
          {!isExpired && (
            <span className="w-2 h-2 rounded-full bg-[#FFFFFF] animate-pulse shrink-0" />
          )}
          <span>{isExpired ? 'Code expired — tap Refresh' : `Waiting for phone · ${deviceLabel}`}</span>
        </span>
        <button
          type="button"
          onClick={regenerateQr}
          className="text-[#FFFFFF] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
