import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  Mail,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { BrandMark } from './BrandMark';

export function EmailLinkCompletionOverlay() {
  const {
    user,
    authChecking,
    authModalMode,
    openAuthModal,
    loginWithGoogle,
    emailLinkState,
    emailLinkError,
    incomingCrossDeviceEmailLink,
    approveCrossDeviceEmailLink,
    switchEmailLinkToThisDevice,
    completeEmailLinkSignIn,
    dismissEmailLinkPrompt,
  } = useAccount();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  if (emailLinkState === 'idle') return null;
  // Let AuthModal sit cleanly on top when user taps "Sign In on This Phone"
  if (authModalMode && emailLinkState === 'cross_device_approve') return null;

  const errorMessage = localError || emailLinkError;
  const targetDevice = incomingCrossDeviceEmailLink?.deviceLabel || 'Another Device';
  const canApproveOnPhone = Boolean(user && user.emailVerified && !user.isKeyAccount);

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setLocalError('Please enter the email address where you received this sign-in link.');
      return;
    }
    setLocalError('');
    setSubmitting(true);
    try {
      await completeEmailLinkSignIn(clean);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Could not complete sign-in with this link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveOtherDevice = async () => {
    setLocalError('');
    setSubmitting(true);
    try {
      await approveCrossDeviceEmailLink();
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Could not approve the other device right now. Request a fresh link and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickGoogleSignIn = async () => {
    setLocalError('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to sign in with Google right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-link-dialog-title"
    >
      <div className="w-full max-w-md glass-elevated rounded-3xl p-6 sm:p-7 border border-[#FFFFFF]/15 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <BrandMark size="sm" />
            <h2
              id="email-link-dialog-title"
              className="font-display text-xl font-bold text-[#FFFFFF] pt-1"
            >
              {emailLinkState === 'completing'
                ? 'Signing You In...'
                : emailLinkState === 'cross_device_approve'
                  ? `Sign In ${targetDevice}`
                  : emailLinkState === 'cross_device_approved'
                    ? `${targetDevice} Approved`
                    : emailLinkState === 'error'
                      ? 'Sign-In Link Issue'
                      : 'Confirm Your Email'}
            </h2>
          </div>

          {emailLinkState !== 'completing' && (
            <button
              type="button"
              onClick={dismissEmailLinkPrompt}
              aria-label="Close email sign-in dialog"
              className="w-8 h-8 rounded-xl glass-control text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {emailLinkState === 'completing' ? (
          <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-8 h-8 text-[#FFFFFF] animate-spin" aria-hidden="true" />
            <p className="text-xs text-[#D2D2D2]">
              Verifying your no-password sign-in link and loading your LIDLFLIX account...
            </p>
          </div>
        ) : emailLinkState === 'cross_device_approved' ? (
          <div className="text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/45 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-300" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-display font-bold text-[#FFFFFF]">
                {targetDevice} is signing in automatically!
              </p>
              <p className="text-xs text-[#D2D2D2] leading-relaxed">
                Look back at <span className="text-[#FFFFFF] font-semibold">{targetDevice}</span> — it should log straight into your LIDLFLIX account within a second with no password needed.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissEmailLinkPrompt}
              className="w-full py-2.5 px-4 rounded-xl glass-gold font-display font-bold text-sm text-[#141414] cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : emailLinkState === 'cross_device_approve' ? (
          authChecking ? (
            <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 text-[#FFFFFF] animate-spin" aria-hidden="true" />
              <p className="text-xs text-[#D2D2D2]">Checking your account on this device...</p>
            </div>
          ) : canApproveOnPhone && user ? (
            <div className="space-y-4">
              <div className="rounded-2xl glass-control p-4 border border-[#FFFFFF]/10 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
                    <MonitorSmartphone className="w-5 h-5 text-[#FFFFFF]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#B3B3B3]">
                      Requested On
                    </p>
                    <p className="text-sm font-display font-bold text-[#FFFFFF] truncate">
                      {targetDevice}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#FFFFFF]/10 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#B3B3B3]">Signed in here as</span>
                  <span className="font-mono font-semibold text-[#FFFFFF] truncate">
                    @{user.username}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#D2D2D2] leading-relaxed text-center">
                Tap below to automatically log <span className="text-[#FFFFFF] font-semibold">{targetDevice}</span> into your LIDLFLIX account — no password needed.
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleApproveOtherDevice()}
                className="w-full py-3 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Signing In {targetDevice}...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Approve &amp; Sign In {targetDevice}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={switchEmailLinkToThisDevice}
                className="w-full text-center text-xs text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer"
              >
                Sign in this device instead
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl glass-control p-4 border border-[#FFFFFF]/10 space-y-2">
                <div className="flex items-center gap-2.5">
                  <MonitorSmartphone className="w-5 h-5 text-[#FFFFFF] shrink-0" aria-hidden="true" />
                  <p className="text-sm font-display font-bold text-[#FFFFFF]">
                    {targetDevice} is waiting to sign in
                  </p>
                </div>
                <p className="text-xs text-[#D2D2D2] leading-relaxed">
                  {user?.isKeyAccount
                    ? 'Email sign-in links can only approve standard Email or Google accounts. Sign in with your email/Google account here to approve, or use your Key Account on the other device.'
                    : 'Your email app opened this link in a signed-out browser tab. Sign in on this phone once so you can approve the other device.'}
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleQuickGoogleSignIn()}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F2F2F2] disabled:opacity-60 text-[#0F172A] font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Continue with Google to Approve</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => openAuthModal('login')}
                className="w-full py-2.5 px-4 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] hover:border-[#FFFFFF]/60 cursor-pointer"
              >
                Sign In with Email on This Phone
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={switchEmailLinkToThisDevice}
                className="w-full text-center text-xs text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer"
              >
                Sign in this phone instead (without approving {targetDevice})
              </button>
            </div>
          )
        ) : emailLinkState === 'error' ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-3 text-xs text-red-200 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {errorMessage ||
                  'This sign-in link has expired or was already used. Request a fresh link to sign in.'}
              </span>
            </div>

            <button
              type="button"
              onClick={dismissEmailLinkPrompt}
              className="w-full py-2.5 px-4 rounded-xl glass-gold font-display font-bold text-sm text-[#141414] cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmitEmail(e)} className="space-y-4" noValidate>
            <div className="rounded-2xl glass-control p-3.5 border border-[#FFFFFF]/10 text-xs text-[#D2D2D2] leading-relaxed flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Enter your email address once to finish signing into this device with no password needed.
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="email-link-confirm-input"
                className="block text-xs font-semibold text-[#D2D2D2]"
              >
                Account Email Address
              </label>
              <input
                id="email-link-confirm-input"
                type="email"
                autoComplete="email"
                autoFocus
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setLocalError('');
                }}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Completing Sign In...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Finish Passwordless Sign In</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
