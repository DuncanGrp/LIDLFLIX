import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  MonitorSmartphone,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import {
  approveQrLoginSessionOnPhone,
  isValidQrSessionId,
  type QrLoginSessionPayload,
} from '../services/firebaseQrLogin';
import { BrandMark } from '../components/BrandMark';

interface QrLoginApprovePageProps {
  sessionId: string;
  deviceLabel?: string;
  onDone: () => void;
}

export function QrLoginApprovePage({
  sessionId,
  deviceLabel,
  onDone,
}: QrLoginApprovePageProps) {
  const { user, authChecking, accessPass, openAuthModal } = useAccount();

  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState<QrLoginSessionPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const validSession = isValidQrSessionId(sessionId);
  const friendlyDevice = (deviceLabel || '').trim().slice(0, 60) || 'Another Device';
  const isVerifiedReady = Boolean(user && (user.emailVerified || user.isKeyAccount));

  const handleApprove = async () => {
    if (!user || approving) return;
    setErrorMsg('');
    setApproving(true);
    try {
      const result = await approveQrLoginSessionOnPhone({
        sessionId,
        user,
        activeKeyId: accessPass?.activeKeyId || null,
      });
      setApproved(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not send your account right now. Generate a fresh QR code and try again.'
      );
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="min-h-screen relative text-[#F8FAFC] flex flex-col items-center justify-center px-5 py-10">
      <div className="apple-glass-backdrop" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark size="lg" />
        </div>

        <div className="glass-elevated rounded-3xl p-6 sm:p-7 border border-white/15 shadow-2xl space-y-5">
          {!validSession ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E61E2A]/20 border border-[#E61E2A]/45 mx-auto flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-400" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display text-xl font-bold text-white">Invalid QR Code</h1>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  This QR sign-in link is malformed or expired. Tap Refresh on the other device and scan the new code.
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3 rounded-xl glass-gold font-display font-bold text-sm text-[#090B10] cursor-pointer"
              >
                Open LIDLFLIX
              </button>
            </div>
          ) : authChecking ? (
            <div className="py-8 flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-8 h-8 text-[#FFD100] animate-spin" aria-hidden="true" />
              <p className="text-xs text-[#CBD5E1]">Checking your phone session...</p>
            </div>
          ) : approved ? (
            <div className="text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/45 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-300" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                  Sent to {friendlyDevice}
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Ready on Your Other Device
                </h1>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {approved.accountType === 'google'
                    ? `We sent @${approved.username} to ${friendlyDevice}. Tap "Continue with Google" on that screen to finish signing in.`
                    : approved.accountType === 'key'
                      ? `We sent @${approved.username} and your access key to ${friendlyDevice}. Enter your password or PIN on that screen to finish signing in.`
                      : `We sent @${approved.username} to ${friendlyDevice}. Enter your email and password on that screen to finish signing in.`}
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3 rounded-xl glass-gold font-display font-bold text-sm text-[#090B10] cursor-pointer"
              >
                Done · Back to LIDLFLIX
              </button>
            </div>
          ) : !user ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl glass-cobalt flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#FFD100]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#FFD100]">
                    QR Quick Sign-In
                  </p>
                  <h1 className="font-display text-xl font-bold text-white">
                    Sign In on This Phone First
                  </h1>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Once you&apos;re signed into LIDLFLIX on your phone, you can send your account straight to <strong className="text-white">{friendlyDevice}</strong>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="w-full py-3 px-4 rounded-xl glass-gold font-display font-bold text-sm text-[#090B10] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign In on This Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('key')}
                  className="w-full py-2.5 px-4 rounded-xl glass-control font-display font-bold text-xs text-white inline-flex items-center justify-center gap-2 cursor-pointer hover:border-[#FFD100]/50"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#FFD100] shrink-0" aria-hidden="true" />
                  <span>Use Access Key Instead</span>
                </button>
              </div>
            </div>
          ) : !isVerifiedReady ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FFD100]/15 border border-[#FFD100]/40 mx-auto flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-[#FFD100]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display text-xl font-bold text-white">
                  Verify Your Email First
                </h1>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Please verify your email address before sending your account to another device.
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3 rounded-xl glass-control font-display font-bold text-sm text-white cursor-pointer"
              >
                Back to LIDLFLIX
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl glass-cobalt flex items-center justify-center shrink-0">
                  <MonitorSmartphone className="w-5 h-5 text-[#FFD100]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#FFD100]">
                    QR Quick Sign-In
                  </p>
                  <h1 className="font-display text-xl font-bold text-white">
                    Send Account to {friendlyDevice}?
                  </h1>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Only approve this if you scanned the QR code on a TV, tablet, or computer you are using right now.
                  </p>
                </div>
              </div>

              {/* Active phone account summary */}
              <div className="rounded-2xl glass-control p-4 border border-white/10 flex items-center gap-3.5">
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.displayName}
                    className="w-11 h-11 rounded-full object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full glass-cobalt flex items-center justify-center font-display font-bold text-base text-[#FFD100] shrink-0">
                    {(user.displayName || user.username || 'L').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-display font-bold text-white truncate">
                    {user.displayName}
                  </p>
                  <p className="text-xs font-mono text-[#FFD100] truncate">@{user.username}</p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    {user.isKeyAccount
                      ? accessPass?.activeKeyId
                        ? `Key Account · ${accessPass.activeKeyId}`
                        : 'Key Account'
                      : 'Signed-in LIDLFLIX Account'}
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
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

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={approving}
                  onClick={() => void handleApprove()}
                  className="w-full py-3 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#090B10] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  {approving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>Sending to {friendlyDevice}...</span>
                    </>
                  ) : (
                    <>
                      <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Send My Account to This Device</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={approving}
                  onClick={onDone}
                  className="w-full py-2.5 px-4 rounded-xl glass-control font-semibold text-xs text-[#CBD5E1] hover:text-white cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
