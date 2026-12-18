import React, { useState } from 'react';
import { ArrowLeft, Lock, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import { useAdmin } from '../../context/AdminContext';
import { ADMIN_BOOTSTRAP_EMAIL } from '../../firebase';
import { requestPasswordReset } from '../../services/firebaseAccount';
import {
  registerBootstrapAdminWithEmail,
  signInAdminWithEmail,
  signInAdminWithGoogle,
} from '../../services/firebaseAdmin';

interface AdminAuthGateProps {
  eyebrow?: string;
  title?: string;
  onBackToSite: () => void;
}

export function AdminAuthGate({
  eyebrow = 'LIDLFLIX Private Dashboard',
  title = 'Admin Dashboard Sign In',
  onBackToSite,
}: AdminAuthGateProps) {
  const { adminUser, adminAuthChecking, clearAdminSession, refreshAdminStatus } = useAdmin();

  const [emailInput, setEmailInput] = useState(ADMIN_BOOTSTRAP_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [adminEmailMode, setAdminEmailMode] = useState<'signin' | 'signup'>('signin');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  const isAdminEmailUnverified = Boolean(
    adminUser &&
      adminUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL &&
      !adminUser.emailVerified
  );
  const isWrongSignedInUser = Boolean(
    adminUser && adminUser.email?.toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL
  );

  const handleGoogleAdminSignIn = async () => {
    setAuthError('');
    setAuthNotice('');
    setAuthSubmitting(true);
    try {
      await signInAdminWithGoogle();
      await refreshAdminStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');

    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid admin email address.');
      return;
    }

    if (passwordInput.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    if (adminEmailMode === 'signup' && passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      if (adminEmailMode === 'signup') {
        await registerBootstrapAdminWithEmail(cleanEmail, passwordInput);
        setAuthNotice('Admin account created! Verify your email inbox link, then refresh below.');
      } else {
        await signInAdminWithEmail(cleanEmail, passwordInput);
      }
      await refreshAdminStatus();
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleForgotAdminPassword = async () => {
    const cleanEmail = emailInput.trim();
    if (!cleanEmail) {
      setAuthError('Enter your admin email above first.');
      return;
    }
    setAuthError('');
    setAuthNotice('');
    try {
      await requestPasswordReset(cleanEmail);
      setAuthNotice(`Password reset link sent to ${cleanEmail}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-4">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to LIDLFLIX</span>
        </button>

        <div className="glass-elevated rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#FFF000]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#FFF000]">
                {eyebrow}
              </p>
              <h1 className="font-display text-2xl font-bold text-white">{title}</h1>
            </div>
          </div>

          {adminAuthChecking ? (
            <div className="h-28 rounded-xl glass-control animate-pulse" />
          ) : isAdminEmailUnverified && adminUser ? (
            <div className="space-y-4">
              <div className="rounded-xl glass-control !border-[#0050AA]/60 p-4 space-y-2">
                <p className="text-xs font-semibold text-[#FFF000] inline-flex items-center gap-2">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Verify {adminUser.email}</span>
                </p>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Click the verification link sent to your inbox, then press Check Status below.
                </p>
              </div>

              {authNotice && <p className="text-xs text-emerald-300">{authNotice}</p>}
              {authError && (
                <p role="alert" className="text-xs text-[#FCA5A5]">
                  {authError}
                </p>
              )}

              <button
                type="button"
                onClick={() => void refreshAdminStatus()}
                className="w-full px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>I&apos;ve Verified — Unlock Console</span>
              </button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    void sendEmailVerification(adminUser)
                      .then(() => setAuthNotice('Verification email resent.'))
                      .catch((err) =>
                        setAuthError(
                          err instanceof Error ? err.message : 'Unable to resend email.'
                        )
                      );
                  }}
                  className="text-[#FFF000] hover:underline font-semibold cursor-pointer"
                >
                  Resend Link
                </button>
                <button
                  type="button"
                  onClick={() => void clearAdminSession()}
                  className="text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : isWrongSignedInUser && adminUser ? (
            <div className="space-y-4">
              <p className="text-xs text-[#FCA5A5] leading-relaxed">
                Signed in as <span className="text-white font-semibold">{adminUser.email}</span>,
                which does not have Admin access. Sign in with your Admin account (
                <span className="font-mono text-[#FFF000]">{ADMIN_BOOTSTRAP_EMAIL}</span>) to
                continue.
              </p>
              <button
                type="button"
                onClick={() => void clearAdminSession()}
                className="w-full px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-sm cursor-pointer"
              >
                Sign Out &amp; Switch Account
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Secured by Google Firebase Auth — admin access is verified server-side.
              </p>

              <button
                type="button"
                disabled={authSubmitting}
                onClick={() => void handleGoogleAdminSignIn()}
                className="w-full px-5 py-3 rounded-xl glass-gold font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{authSubmitting ? 'Connecting...' : 'Sign in with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] font-mono uppercase text-[#64748B]">
                <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
                <span>or email &amp; password</span>
                <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass-control">
                <button
                  type="button"
                  onClick={() => {
                    setAdminEmailMode('signin');
                    setAuthError('');
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    adminEmailMode === 'signin'
                      ? 'glass-cobalt text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminEmailMode('signup');
                    setAuthError('');
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    adminEmailMode === 'signup'
                      ? 'glass-cobalt text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  First-Time Setup
                </button>
              </div>

              <form onSubmit={handleEmailAdminSubmit} className="space-y-3.5" noValidate>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CBD5E1]">Admin Email</span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#CBD5E1]">Password</label>
                    {adminEmailMode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => void handleForgotAdminPassword()}
                        className="text-[11px] text-[#FFF000] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete={
                      adminEmailMode === 'signup' ? 'new-password' : 'current-password'
                    }
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={
                      adminEmailMode === 'signup'
                        ? 'Choose password (6+ characters)'
                        : 'Enter password'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                  />
                </div>

                {adminEmailMode === 'signup' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Confirm Password</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </label>
                )}

                {authNotice && <p className="text-xs text-emerald-300">{authNotice}</p>}
                {authError && (
                  <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full px-5 py-2.5 rounded-xl glass-cobalt text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {authSubmitting
                    ? 'Verifying...'
                    : adminEmailMode === 'signup'
                      ? 'Create Admin Login'
                      : 'Sign In with Email'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
