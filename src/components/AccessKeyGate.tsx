import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { formatAccessDuration } from '../services/firebaseAdmin';

interface AccessKeyGateProps {
  customMessage?: string;
  onOpenAdminDashboard: () => void;
  onOpenAdminKeys: () => void;
}

function formatKeyInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return clean.slice(0, 24);
}

function formatDateTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

export function AccessKeyGate({
  customMessage,
  onOpenAdminDashboard,
  onOpenAdminKeys,
}: AccessKeyGateProps) {
  const {
    user,
    authChecking,
    accessPass,
    accessChecking,
    openAuthModal,
    redeemAccessKey,
    resendVerificationEmail,
    checkEmailVerification,
    logout,
  } = useAccount();

  const [keyCode, setKeyCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successNote, setSuccessNote] = useState('');
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState('');

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyCode.trim().toUpperCase();
    if (!cleaned) {
      setError('Enter your access key code (e.g. LIDL-XXXX-XXXX-XXXX).');
      return;
    }

    setError('');
    setSuccessNote('');
    setSubmitting(true);
    try {
      const pass = await redeemAccessKey(cleaned);
      setKeyCode('');
      setSuccessNote(
        pass.isLifetime
          ? 'Lifetime access unlocked!'
          : `Access unlocked for ${formatAccessDuration(pass.durationHours, false)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to redeem access key.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerify = async () => {
    setCheckingVerify(true);
    setVerifyMsg('');
    try {
      const verified = await checkEmailVerification();
      if (!verified) {
        setVerifyMsg('Still waiting on verification. Click the link sent to your inbox first.');
      }
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Could not verify status right now.');
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleResendVerify = async () => {
    setResendingVerify(true);
    setVerifyMsg('');
    try {
      await resendVerificationEmail();
      setVerifyMsg('Verification link resent. Check your inbox and spam folder.');
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Unable to resend link right now.');
    } finally {
      setResendingVerify(false);
    }
  };

  const isCheckingState = authChecking || (Boolean(user?.emailVerified) && accessChecking);
  const isExpiredPass = Boolean(
    accessPass && !accessPass.revoked && !accessPass.isLifetime && accessPass.expiresAtMs > 0
  );

  return (
    <div className="min-h-screen relative text-[#F8FAFC] flex flex-col items-center justify-center px-5 py-12 selection:bg-[#FFF000] selection:text-[#07090F]">
      <div className="apple-glass-backdrop" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center px-4 py-2 rounded-2xl bg-[#0050AA] border-2 border-[#FFF000] shadow-xl shadow-[#0050AA]/30 font-display text-xl font-extrabold tracking-tight">
            <span className="text-[#FFF000]">LIDL</span>
            <span className="text-white ml-0.5">FLIX</span>
            <span className="ml-1.5 w-2 h-2 rounded-full bg-[#E60A14]" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#FFF000]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Private Access Gate</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Access Key Required
            </h1>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {customMessage?.trim() ||
                'Sign in to your account and redeem a single-use LIDLFLIX access key to unlock the catalog.'}
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="glass-elevated rounded-3xl p-6 sm:p-7 space-y-5 border border-white/15 shadow-2xl">
          {isCheckingState ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-9 h-9 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin" />
              <p className="text-xs font-mono text-[#94A3B8]">Checking access pass...</p>
            </div>
          ) : !user ? (
            <div className="space-y-5">
              <div className="rounded-2xl glass-control p-4 space-y-2 border border-white/10">
                <p className="text-xs font-semibold text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
                  <span>Step 1 · Sign in before redeeming your key</span>
                </p>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Keys lock onto your verified account when activated and keep track of your remaining pass time across devices.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="w-full px-5 py-3 rounded-xl glass-gold font-display font-bold text-sm text-[#07090F] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign In to Enter Key</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="w-full px-5 py-3 rounded-xl glass-cobalt font-display font-bold text-sm text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Create Account</span>
                </button>
              </div>
            </div>
          ) : !user.emailVerified ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 text-xs">
                <span className="font-mono text-[#CBD5E1] truncate">@{user.username}</span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-white cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>

              <div className="rounded-2xl glass-control !border-[#FFF000]/45 p-4 space-y-2">
                <p className="text-xs font-semibold text-[#FFF000] flex items-center gap-2">
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Verify your email to redeem a key</span>
                </p>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Open the verification link sent to <span className="text-white font-semibold">{user.email}</span>, then click below.
                </p>
              </div>

              {verifyMsg && (
                <p className="text-xs text-[#FFF000] font-medium">{verifyMsg}</p>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={checkingVerify}
                  onClick={() => void handleCheckVerify()}
                  className="w-full px-5 py-3 rounded-xl glass-gold font-display font-bold text-sm text-[#07090F] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${checkingVerify ? 'animate-spin' : ''}`} />
                  <span>{checkingVerify ? 'Checking...' : "I've Verified — Continue"}</span>
                </button>
                <button
                  type="button"
                  disabled={resendingVerify}
                  onClick={() => void handleResendVerify()}
                  className="w-full px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {resendingVerify ? 'Sending...' : 'Resend Verification Email'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Signed-in user bar */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user.displayName}</p>
                  <p className="text-[11px] font-mono text-[#94A3B8] truncate">
                    @{user.username}
                    {user.email ? ` · ${user.email}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>

              {/* Previous pass status callout if revoked or expired */}
              {accessPass?.revoked && (
                <div className="rounded-2xl bg-[#E60A14]/15 border border-[#E60A14]/45 p-3.5 text-xs text-[#FCA5A5] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Your previous access pass ({accessPass.activeKeyId || 'account pass'}) was revoked by an administrator. Enter a new access key to restore access.
                  </span>
                </div>
              )}

              {isExpiredPass && accessPass && (
                <div className="rounded-2xl bg-[#FFF000]/10 border border-[#FFF000]/35 p-3.5 text-xs text-[#FDE68A] flex items-start gap-2.5">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#FFF000]" aria-hidden="true" />
                  <span>
                    Your {formatAccessDuration(accessPass.durationHours, false)} access pass expired on{' '}
                    <span className="font-mono font-semibold text-white">
                      {formatDateTime(accessPass.expiresAtMs)}
                    </span>
                    . Redeem a fresh key to continue watching.
                  </span>
                </div>
              )}

              {/* Key Redemption Form */}
              <form onSubmit={(e) => void handleRedeem(e)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="visitor-access-key-input"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Enter Access Key
                  </label>
                  <input
                    id="visitor-access-key-input"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={keyCode}
                    onChange={(e) => {
                      setKeyCode(formatKeyInput(e.target.value));
                      setError('');
                      setSuccessNote('');
                    }}
                    placeholder="LIDL-XXXX-XXXX-XXXX"
                    className="w-full px-4 py-3 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm sm:text-base font-mono uppercase tracking-[0.14em] text-white placeholder:text-[#64748B] bg-[#07090F] text-center"
                  />
                  <p className="text-[11px] text-[#94A3B8] text-center">
                    Single-use key · Duration begins the moment you unlock
                  </p>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-[#E60A14]/15 border border-[#E60A14]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}

                {successNote && (
                  <p
                    role="status"
                    className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{successNote}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || !keyCode.trim()}
                  className="w-full px-5 py-3 rounded-xl glass-gold disabled:opacity-50 font-display font-bold text-sm text-[#07090F] inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#FFF000]/15"
                >
                  <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitting ? 'Unlocking...' : 'Unlock LIDLFLIX'}</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Admin Access Footer */}
        <div className="flex items-center justify-center gap-5 pt-1 text-xs text-[#94A3B8]">
          <button
            type="button"
            onClick={onOpenAdminDashboard}
            className="hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span>Admin Dashboard</span>
          </button>
          <span aria-hidden="true" className="text-[#475569]">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenAdminKeys}
            className="hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span>Key Generator</span>
          </button>
        </div>
      </div>
    </div>
  );
}
