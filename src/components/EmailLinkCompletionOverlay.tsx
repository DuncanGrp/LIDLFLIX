import React, { useState } from 'react';
import { AlertCircle, Loader2, Mail, Sparkles, X } from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { BrandMark } from './BrandMark';

export function EmailLinkCompletionOverlay() {
  const {
    emailLinkState,
    emailLinkError,
    completeEmailLinkSignIn,
    dismissEmailLinkPrompt,
  } = useAccount();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  if (emailLinkState === 'idle') return null;

  const errorMessage = localError || emailLinkError;

  const handleSubmit = async (e: React.FormEvent) => {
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

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-link-dialog-title"
    >
      <div className="w-full max-w-md glass-elevated rounded-3xl p-6 sm:p-7 border border-white/15 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <BrandMark size="sm" />
            <h2
              id="email-link-dialog-title"
              className="font-display text-xl font-bold text-[#F8FAFC] pt-1"
            >
              {emailLinkState === 'completing'
                ? 'Signing You In...'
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
              className="w-8 h-8 rounded-xl glass-control text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {emailLinkState === 'completing' ? (
          <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-8 h-8 text-[#FFD100] animate-spin" aria-hidden="true" />
            <p className="text-xs text-[#CBD5E1]">
              Verifying your no-password sign-in link and loading your LIDLFLIX account...
            </p>
          </div>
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
              className="w-full py-2.5 px-4 rounded-xl glass-gold font-display font-bold text-sm text-[#090B10] cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            <div className="rounded-2xl glass-control p-3.5 border border-white/10 text-xs text-[#CBD5E1] leading-relaxed flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#FFD100] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                You opened this sign-in link on a new device or browser. Enter your email address once to finish signing in with no password needed.
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="email-link-confirm-input"
                className="block text-xs font-semibold text-[#E2E8F0]"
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
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFD100]/80 focus:outline-none text-sm text-white placeholder:text-[#64748B] bg-[#090B10]"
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
              className="w-full py-3 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#090B10] inline-flex items-center justify-center gap-2 cursor-pointer"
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
