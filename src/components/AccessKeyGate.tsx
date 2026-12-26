import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { KeyAccountSetupForm } from './KeyAccountSetupForm';
import { QrLoginPanel } from './QrLoginPanel';
import { useAccount } from '../context/AccountContext';
import {
  ACCESS_KEY_PREFIX,
  formatAccessKeyInputAuto,
  isFullAccessKeyFormat,
  isValidStrictKeyUsername,
  normalizeKeyCodeInput,
} from '../services/firebaseAccount';
import { formatAccessDuration } from '../services/firebaseAdmin';

interface AccessKeyGateProps {
  customMessage?: string;
  onOpenAdminDashboard: () => void;
  onOpenAdminKeys: () => void;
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
    login,
    loginWithGoogle,
    sendEmailSignInLink,
    pendingEmailLink,
    redeemAccessKey,
    resendVerificationEmail,
    checkEmailVerification,
    logout,
  } = useAccount();

  const [signedOutTab, setSignedOutTab] = useState<'key' | 'signin' | 'qr'>('key');

  // Inline returning Sign In state (supports Key Account Username + PIN or Email + Password)
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Inline passwordless email link state
  const [emailLinkMode, setEmailLinkMode] = useState(false);
  const [emailLinkInput, setEmailLinkInput] = useState('');
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [emailLinkError, setEmailLinkError] = useState('');
  const [sendingEmailLink, setSendingEmailLink] = useState(false);

  // Signed-in key redemption / renewal state
  const [keyCode, setKeyCode] = useState(ACCESS_KEY_PREFIX);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successNote, setSuccessNote] = useState('');
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState('');

  const handleLoginIdentifierChange = (raw: string) => {
    const upper = raw.toUpperCase();
    if (
      upper.startsWith(ACCESS_KEY_PREFIX) ||
      (loginIdentifier.toUpperCase().startsWith(ACCESS_KEY_PREFIX) && raw.length > ACCESS_KEY_PREFIX.length)
    ) {
      if (raw.length < ACCESS_KEY_PREFIX.length) {
        setLoginIdentifier('');
      } else {
        setLoginIdentifier(formatAccessKeyInputAuto(raw, loginIdentifier));
      }
    } else {
      setLoginIdentifier(raw);
    }
    setLoginError('');
  };

  const handleInlineSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const identifier = loginIdentifier.trim();
    const isEmail = identifier.includes('@');
    const looksLikeKey =
      identifier.toUpperCase().startsWith(ACCESS_KEY_PREFIX) || isFullAccessKeyFormat(identifier);

    if (isEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
        setLoginError('Please enter a valid email address.');
        return;
      }
    } else if (looksLikeKey) {
      if (!isFullAccessKeyFormat(identifier)) {
        setLoginError('Enter all 12 characters of your access key (LIDL-XXXX-XXXX-XXXX).');
        return;
      }
    } else if (!isValidStrictKeyUsername(identifier)) {
      setLoginError('Enter your access key, username, or a valid email address.');
      return;
    }

    if (!loginPassword || loginPassword.length < 6) {
      setLoginError('Enter your password or PIN (at least 6 characters).');
      return;
    }

    setLoginError('');
    setSigningIn(true);
    try {
      await login({ email: identifier, password: loginPassword });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginError('');
    setSigningIn(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendGateEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailLinkInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailLinkError('Enter a valid email address to receive a no-password sign-in link.');
      return;
    }
    setEmailLinkError('');
    setSendingEmailLink(true);
    try {
      await sendEmailSignInLink(clean);
      setEmailLinkSent(true);
    } catch (err) {
      setEmailLinkError(err instanceof Error ? err.message : 'Unable to send sign-in link right now.');
    } finally {
      setSendingEmailLink(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFullAccessKeyFormat(keyCode)) {
      setError('Enter all 12 characters of your access key (LIDL-XXXX-XXXX-XXXX).');
      return;
    }
    const cleaned = normalizeKeyCodeInput(keyCode);

    setError('');
    setSuccessNote('');
    setSubmitting(true);
    try {
      const pass = await redeemAccessKey(cleaned);
      setKeyCode(ACCESS_KEY_PREFIX);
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
    <div className="min-h-screen relative text-[#F8FAFC] flex flex-col items-center justify-center px-5 py-12 selection:bg-[#FFD100] selection:text-[#090B10]">
      <div className="apple-glass-backdrop" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3 flex flex-col items-center">
          <BrandMark size="lg" />

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#FFD100]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Private Access Gate</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] tracking-tight">
              Access Key Required
            </h1>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {customMessage?.trim() ||
                'Use an access key to create your own LIDLFLIX username right away, or sign back in with your existing account.'}
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="glass-elevated rounded-3xl p-6 sm:p-7 space-y-5 border border-white/15 shadow-2xl">
          {isCheckingState ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-9 h-9 rounded-full border-2 border-[#FFD100] border-t-transparent animate-spin" />
              <p className="text-xs font-mono text-[#94A3B8]">Checking access pass...</p>
            </div>
          ) : !user ? (
            <div className="space-y-5">
              {/* Primary Mode Switcher: Use Key, Returning Sign In, or QR Code */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl glass-control">
                <button
                  type="button"
                  onClick={() => {
                    setSignedOutTab('key');
                    setLoginError('');
                  }}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    signedOutTab === 'key'
                      ? 'glass-gold text-[#090B10]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Use Key</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSignedOutTab('signin');
                    setLoginError('');
                  }}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    signedOutTab === 'signin'
                      ? 'glass-cobalt text-white'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSignedOutTab('qr');
                    setLoginError('');
                  }}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    signedOutTab === 'qr'
                      ? 'glass-cobalt text-white'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>QR Code</span>
                </button>
              </div>

              {signedOutTab === 'key' ? (
                <KeyAccountSetupForm
                  onSwitchToSignIn={() => {
                    setSignedOutTab('signin');
                    setLoginError('');
                  }}
                />
              ) : signedOutTab === 'qr' ? (
                <QrLoginPanel />
              ) : (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F1F5F9] disabled:opacity-60 text-[#0F172A] font-display font-bold text-sm inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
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
                    <span>{signingIn ? 'Connecting...' : 'Continue with Google'}</span>
                  </button>

                  <div className="flex items-center gap-3 text-[11px] font-mono uppercase text-[#64748B]">
                    <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
                    <span>or key, username &amp; email</span>
                    <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
                  </div>

                  <form onSubmit={(e) => void handleInlineSignIn(e)} className="space-y-3.5" noValidate>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="gate-login-identifier"
                          className="block text-xs font-semibold text-[#E2E8F0]"
                        >
                          Access Key, Username, or Email
                        </label>
                        {!loginIdentifier.toUpperCase().startsWith(ACCESS_KEY_PREFIX) && (
                          <button
                            type="button"
                            onClick={() => {
                              setLoginIdentifier(ACCESS_KEY_PREFIX);
                              setLoginError('');
                            }}
                            className="text-[11px] font-mono font-semibold text-[#FFD100] hover:underline cursor-pointer"
                          >
                            Fill LIDL-
                          </button>
                        )}
                      </div>
                      <input
                        id="gate-login-identifier"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={loginIdentifier}
                        onChange={(e) => handleLoginIdentifierChange(e.target.value)}
                        placeholder="LIDL-XXXX-XXXX-XXXX, username, or email"
                        className={`w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFD100]/80 focus:outline-none text-sm text-white placeholder:text-[#64748B] bg-[#090B10] ${
                          loginIdentifier.toUpperCase().startsWith(ACCESS_KEY_PREFIX)
                            ? 'font-mono tracking-wider uppercase'
                            : ''
                        }`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="gate-login-password"
                        className="block text-xs font-semibold text-[#E2E8F0]"
                      >
                        Password or PIN
                      </label>
                      <div className="relative">
                        <input
                          id="gate-login-password"
                          type={showLoginPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            setLoginError('');
                          }}
                          placeholder="Enter your password or PIN"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl glass-control focus:!border-[#FFD100]/80 focus:outline-none text-sm text-white placeholder:text-[#64748B] bg-[#090B10]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white p-1 cursor-pointer"
                          aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        >
                          {showLoginPassword ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {loginError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-red-200"
                      >
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{loginError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full py-2.5 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#090B10] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {signingIn ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                          <span>Signing In...</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Sign In</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => {
                        setEmailLinkMode((prev) => !prev);
                        setEmailLinkSent(false);
                        setEmailLinkError('');
                        setLoginError('');
                        if (loginIdentifier.includes('@')) {
                          setEmailLinkInput(loginIdentifier.trim());
                        }
                      }}
                      className="w-full py-2 px-3 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-[#FFD100] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {emailLinkMode
                          ? 'Hide email link sign-in'
                          : 'Email me a no-password sign-in link'}
                      </span>
                    </button>
                  </form>

                  {emailLinkMode && (
                    <form
                      onSubmit={(e) => void handleSendGateEmailLink(e)}
                      className="rounded-2xl glass-control p-3.5 border border-[#FFD100]/30 space-y-3"
                      noValidate
                    >
                      <div className="space-y-1">
                        <label
                          htmlFor="gate-email-link-input"
                          className="block text-xs font-semibold text-[#FFD100]"
                        >
                          No-Password Email Sign-In Link
                        </label>
                        <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                          Enter your email and tap the link we send to sign straight in without a password.
                        </p>
                      </div>
                      <input
                        id="gate-email-link-input"
                        type="email"
                        autoComplete="email"
                        value={emailLinkInput}
                        onChange={(e) => {
                          setEmailLinkInput(e.target.value);
                          setEmailLinkSent(false);
                          setEmailLinkError('');
                        }}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFD100]/80 focus:outline-none text-sm text-white placeholder:text-[#64748B] bg-[#090B10]"
                      />
                      {emailLinkError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3 py-2 text-xs text-red-200"
                        >
                          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{emailLinkError}</span>
                        </div>
                      )}
                      {(emailLinkSent || pendingEmailLink) && (
                        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-2.5 text-xs text-emerald-200 leading-relaxed space-y-1.5">
                          <div className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              Sign-in link sent! Tap it on your signed-in phone and hit{' '}
                              <strong className="text-white">Approve</strong> (or open it on this device) — this screen will log in automatically.
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-[#FFD100] pl-6">
                            <span className="w-2 h-2 rounded-full bg-[#FFD100] animate-pulse shrink-0" />
                            <span>Waiting for approval from your email link...</span>
                          </div>
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={sendingEmailLink}
                        className="w-full py-2.5 px-4 rounded-xl glass-cobalt disabled:opacity-60 font-display font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {sendingEmailLink ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                            <span>Sending Link...</span>
                          </>
                        ) : (
                          <>
                            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{emailLinkSent ? 'Resend Sign-In Link' : 'Send Sign-In Link'}</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}

                  <div className="pt-1 border-t border-white/10 text-center">
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#FFD100] font-semibold cursor-pointer transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Create an email account instead</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : !user.emailVerified && !user.isKeyAccount ? (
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

              <div className="rounded-2xl glass-control !border-[#FFD100]/45 p-4 space-y-2">
                <p className="text-xs font-semibold text-[#FFD100] flex items-center gap-2">
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Verify your email to redeem a key</span>
                </p>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Open the verification link sent to{' '}
                  <span className="text-white font-semibold">{user.email}</span>, then click below.
                </p>
              </div>

              {verifyMsg && <p className="text-xs text-[#FFD100] font-medium">{verifyMsg}</p>}

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={checkingVerify}
                  onClick={() => void handleCheckVerify()}
                  className="w-full px-5 py-3 rounded-xl glass-gold font-display font-bold text-sm text-[#090B10] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-white truncate">{user.displayName}</p>
                    {user.isKeyAccount && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#FFD100] shrink-0">
                        <KeyRound className="w-3 h-3" aria-hidden="true" />
                        <span>Key Account</span>
                      </span>
                    )}
                  </div>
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
                <div className="rounded-2xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 p-3.5 text-xs text-[#FCA5A5] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Your previous access pass ({accessPass.activeKeyId || 'account pass'}) was revoked by an administrator.
                    {user.isKeyAccount
                      ? ' Your username, My List, and watch history are still saved — enter a new access key to restore access.'
                      : ' Enter a new access key to restore access.'}
                  </span>
                </div>
              )}

              {isExpiredPass && accessPass && (
                <div className="rounded-2xl bg-[#FFD100]/10 border border-[#FFD100]/35 p-3.5 text-xs text-[#FDE68A] flex items-start gap-2.5">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#FFD100]" aria-hidden="true" />
                  <span>
                    Your {formatAccessDuration(accessPass.durationHours, false)} access pass expired on{' '}
                    <span className="font-mono font-semibold text-white">
                      {formatDateTime(accessPass.expiresAtMs)}
                    </span>
                    . Your @{user.username} profile, My List, and history are safely saved — redeem a fresh key to continue watching.
                  </span>
                </div>
              )}

              {/* Key Redemption / Renewal Form */}
              <form onSubmit={(e) => void handleRedeem(e)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="visitor-access-key-input"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {isExpiredPass || accessPass?.revoked ? 'Enter New Access Key' : 'Enter Access Key'}
                  </label>
                  <input
                    id="visitor-access-key-input"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={19}
                    value={keyCode}
                    onChange={(e) => {
                      setKeyCode(formatAccessKeyInputAuto(e.target.value, keyCode));
                      setError('');
                      setSuccessNote('');
                    }}
                    placeholder="LIDL-XXXX-XXXX-XXXX"
                    className="w-full px-4 py-3 rounded-xl glass-control focus:!border-[#FFD100] focus:outline-none text-sm sm:text-base font-mono uppercase tracking-[0.14em] text-white placeholder:text-[#64748B] bg-[#090B10] text-center"
                  />
                  <p className="text-[11px] text-[#94A3B8] text-center">
                    LIDL- and hyphens fill automatically · Duration begins when you unlock
                  </p>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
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
                  disabled={submitting || !isFullAccessKeyFormat(keyCode)}
                  className="w-full px-5 py-3 rounded-xl glass-gold disabled:opacity-50 font-display font-bold text-sm text-[#090B10] inline-flex items-center justify-center gap-2 cursor-pointer"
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
            <ShieldCheck className="w-3.5 h-3.5 text-[#FFD100]" aria-hidden="true" />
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
            <KeyRound className="w-3.5 h-3.5 text-[#FFD100]" aria-hidden="true" />
            <span>Key Generator</span>
          </button>
        </div>
      </div>
    </div>
  );
}
