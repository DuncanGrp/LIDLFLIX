import React, { useRef, useState } from 'react';
import { formatUkDateTime } from '../utils/ukFormat';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
} from 'lucide-react';
import bgCinemaSpotlight from '../assets/images/hero_cinema_spotlight_1797127894871.jpg';
import bgModernCinema from '../assets/images/lidlflix_modern_cinema_1798154109143.jpg';
import bgNocturneLounge from '../assets/images/nocturne_cinema_lounge_1798147922147.jpg';
import bgPosterGeneral from '../assets/images/poster_the_general_1797127895263.jpg';
import bgPosterMetropolis from '../assets/images/poster_metropolis_1797127896395.jpg';
import bgPosterNight from '../assets/images/poster_night_living_dead_1797127895286.jpg';
import bgPosterNosferatu from '../assets/images/poster_nosferatu_1797127896485.jpg';
import bgPosterSherlock from '../assets/images/poster_sherlock_tv_1797127895660.jpg';
import { BrandMark } from './BrandMark';
import { KeyAccountSetupForm } from './KeyAccountSetupForm';
import { useAccount } from '../context/AccountContext';
import {
  ACCESS_KEY_PREFIX,
  formatAccessKeyInputAuto,
  isFullAccessKeyFormat,
  isValidStrictKeyUsername,
  normalizeKeyCodeInput,
} from '../services/firebaseAccount';
import { formatAccessDuration, formatAccessRemaining } from '../services/firebaseAdmin';
import { readLastLoginIdentifier, rememberLoginIdentifier } from '../utils/lastLogin';

interface AccessKeyGateProps {
  customMessage?: string;
}

const GATE_BG_IMAGES = [
  bgModernCinema,
  bgPosterMetropolis,
  bgNocturneLounge,
  bgPosterNight,
  bgCinemaSpotlight,
  bgPosterNosferatu,
  bgPosterSherlock,
  bgPosterGeneral,
];

function formatDateTime(ms: number): string {
  return formatUkDateTime(ms, { fallback: '' });
}

interface GateFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  autoCapitalize?: string;
  autoCorrect?: string;
  spellCheck?: boolean;
  maxLength?: number;
  mono?: boolean;
  autoFocus?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
  rightPaddingClass?: string;
  rightSlot?: React.ReactNode;
}

function GateField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  autoCapitalize,
  autoCorrect,
  spellCheck,
  maxLength,
  mono = false,
  autoFocus = false,
  inputRef,
  rightPaddingClass = 'pr-4',
  rightSlot,
}: GateFieldProps) {
  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        name={id}
        type={type}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=" "
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        spellCheck={spellCheck}
        maxLength={maxLength}
        className={`peer w-full h-14 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] pl-4 ${rightPaddingClass} pt-4 text-[15px] text-[#FFFFFF] placeholder-transparent transition-colors focus:outline-none focus:border-[#FFFFFF] focus:bg-[#1c1c1c] ${
          mono ? 'font-mono uppercase tracking-wider' : ''
        }`}
      />
      <label
        htmlFor={id}
        className="absolute left-4 top-1/2 -translate-y-1/2 text-[15px] leading-none text-[#8c8c8c] pointer-events-none transition-all duration-150 peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px]"
      >
        {label}
      </label>
      {rightSlot && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
          {rightSlot}
        </div>
      )}
    </div>
  );
}

export function AccessKeyGate({ customMessage }: AccessKeyGateProps) {
  const {
    user,
    authChecking,
    accessPass,
    accessChecking,
    openAuthModal,
    login,
    loginWithGoogle,
    sendEmailSignInLink,
    sendPasswordReset,
    pendingEmailLink,
    redeemAccessKey,
    resendVerificationEmail,
    checkEmailVerification,
    logout,
  } = useAccount();

  const [signedOutTab, setSignedOutTab] = useState<'key' | 'signin'>('signin');

  // Inline returning Sign In state (supports Key Account Username + PIN or Email + Password)
  const [loginIdentifier, setLoginIdentifier] = useState(() => readLastLoginIdentifier());
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const identifierRef = useRef<HTMLInputElement>(null);

  // Inline forgot-password state
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [sendingForgot, setSendingForgot] = useState(false);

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
      rememberLoginIdentifier(identifier);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = forgotEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setForgotError('Enter the email address for your account.');
      return;
    }
    setForgotError('');
    setSendingForgot(true);
    try {
      await sendPasswordReset(clean);
      setForgotSent(true);
    } catch (err) {
      setForgotError(
        err instanceof Error ? err.message : 'Unable to send reset email right now.'
      );
    } finally {
      setSendingForgot(false);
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
          : `Access unlocked for ${formatAccessDuration(pass.durationHours, false)} — ${formatAccessRemaining(pass.expiresAtMs)}.`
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

  const gateHeading = isCheckingState
    ? 'Sign In'
    : !user
      ? forgotMode
        ? 'Reset Password'
        : signedOutTab === 'key'
          ? 'Activate Your Key'
          : 'Welcome Back'
      : !user.emailVerified && !user.isKeyAccount
        ? 'Verify Your Email'
        : accessPass?.revoked
          ? 'Access Revoked'
          : isExpiredPass
            ? 'Access Expired'
            : 'Enter Your Access Key';

  const gateSubcopy = isCheckingState
    ? ''
    : !user
      ? forgotMode
        ? 'Enter your account email and we will send you a reset link.'
        : signedOutTab === 'key'
          ? 'Have a key? Turn it into your account in two quick steps.'
          : 'Sign in with Google, email, username, or an access key.'
      : !user.emailVerified && !user.isKeyAccount
        ? 'One quick step so your saved list and comments sync securely across devices.'
        : accessPass?.revoked
          ? 'Your pass was revoked by an administrator. Enter a new access key to restore access.'
          : isExpiredPass
            ? 'Your pass has ended. Enter a new access key to keep watching.'
            : 'Enter your access key to unlock LIDLFLIX.';

  return (
    <div className="min-h-screen relative text-[#FFFFFF] flex flex-col selection:bg-[#FFFFFF] selection:text-[#141414]">
      {/* Cinematic poster collage backdrop */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 grid-rows-4 sm:grid-rows-2 lg:grid-rows-1 h-full w-full opacity-45">
          {GATE_BG_IMAGES.map((src, idx) => (
            <img
              key={idx}
              src={src}
              alt=""
              className="w-full h-full object-cover select-none"
              draggable={false}
            />
          ))}
        </div>
        <div className="absolute inset-0 bg-black/55" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/90 via-black/35 to-black/95" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.7)_80%)]" />
      </div>

      {/* Top bar */}
      <header className="relative z-10 w-full px-5 sm:px-10 lg:px-14 py-5 sm:py-7 flex items-center justify-between">
        <BrandMark size="lg" />
        <span className="hidden sm:inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#D2D2D2]/80">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Private Access Gate</span>
        </span>
      </header>

      {/* Main */}
      <main className="relative z-10 flex-1 flex items-start sm:items-center justify-center px-4 pb-10 sm:pb-14">
        <div className="w-full max-w-[450px]">
          {customMessage?.trim() && (
            <p className="mb-5 text-center text-sm sm:text-[15px] text-[#E5E5E5] leading-relaxed drop-shadow-lg max-w-md mx-auto">
              {customMessage.trim()}
            </p>
          )}

          <div className="bg-black/75 sm:bg-black/70 backdrop-blur-[2px] rounded-[4px] px-6 py-8 sm:px-14 sm:py-12 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.95)]">
            <h1 className="font-display text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#FFFFFF] leading-tight">
              {gateHeading}
            </h1>
            {gateSubcopy && (
              <p className="mt-2 text-sm text-[#B3B3B3] leading-relaxed">{gateSubcopy}</p>
            )}

            {!isCheckingState && !user && !forgotMode && (
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-[4px] bg-[#161616]/80 border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setSignedOutTab('signin');
                    setLoginError('');
                  }}
                  className={`h-10 rounded-[4px] text-sm font-bold transition-colors cursor-pointer ${
                    signedOutTab === 'signin'
                      ? 'glass-cobalt text-[#141414]'
                      : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSignedOutTab('key');
                    setLoginError('');
                  }}
                  className={`h-10 rounded-[4px] text-sm font-bold transition-colors cursor-pointer ${
                    signedOutTab === 'key'
                      ? 'glass-cobalt text-[#141414]'
                      : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  Activate Key
                </button>
              </div>
            )}

            <div className="mt-6">
              {isCheckingState ? (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-9 h-9 rounded-full border-2 border-[#FFFFFF] border-t-transparent animate-spin" />
                  <p className="text-xs font-mono text-[#B3B3B3]">Checking access pass...</p>
                </div>
              ) : !user ? (
                signedOutTab === 'key' ? (
                  <KeyAccountSetupForm
                    onSwitchToSignIn={() => {
                      setSignedOutTab('signin');
                      setLoginError('');
                    }}
                  />
                ) : forgotMode ? (
                  <form
                    onSubmit={(e) => void handleSendForgot(e)}
                    className="space-y-4"
                    noValidate
                  >
                    <GateField
                      id="gate-forgot-email"
                      label="Email address"
                      type="email"
                      value={forgotEmail}
                      onChange={(val) => {
                        setForgotEmail(val);
                        setForgotSent(false);
                        setForgotError('');
                      }}
                      autoComplete="email"
                      autoFocus
                    />

                    {forgotSent && (
                      <div className="flex items-start gap-2 rounded-[4px] bg-emerald-500/15 border border-emerald-500/40 px-3 py-2.5 text-xs text-emerald-200">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Reset link sent! Check your inbox and spam folder.</span>
                      </div>
                    )}

                    {forgotError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                      >
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{forgotError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={sendingForgot}
                      className="w-full h-12 rounded-[4px] glass-cobalt disabled:opacity-60 font-display font-bold text-base text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {sendingForgot ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Send Reset Link</span>
                        </>
                      )}
                    </button>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMode(false);
                          setForgotSent(false);
                          setForgotError('');
                        }}
                        className="text-[13px] text-[#B3B3B3] hover:text-[#FFFFFF] hover:underline cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-5">
                    <form
                      onSubmit={(e) => void handleInlineSignIn(e)}
                      className="space-y-4"
                      noValidate
                    >
                      <GateField
                        id="gate-login-identifier"
                        label="Email, username, or access key"
                        value={loginIdentifier}
                        onChange={handleLoginIdentifierChange}
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        autoFocus
                        inputRef={identifierRef}
                        mono={loginIdentifier.toUpperCase().startsWith(ACCESS_KEY_PREFIX)}
                        rightPaddingClass={!loginIdentifier.trim() ? 'pr-20' : 'pr-4'}
                        rightSlot={
                          !loginIdentifier.trim() ? (
                            <button
                              type="button"
                              onClick={() => {
                                setLoginIdentifier(ACCESS_KEY_PREFIX);
                                setLoginError('');
                                identifierRef.current?.focus();
                              }}
                              className="px-2 py-1 text-[11px] font-mono font-semibold text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer transition-colors"
                            >
                              Use key
                            </button>
                          ) : undefined
                        }
                      />

                      <GateField
                        id="gate-login-password"
                        label="Password or PIN"
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(val) => {
                          setLoginPassword(val);
                          setLoginError('');
                        }}
                        autoComplete="current-password"
                        rightPaddingClass="pr-12"
                        rightSlot={
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            className="text-[#B3B3B3] hover:text-[#FFFFFF] p-1.5 cursor-pointer transition-colors"
                            aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                          >
                            {showLoginPassword ? (
                              <EyeOff className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <Eye className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        }
                      />

                      {loginError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                        >
                          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{loginError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={signingIn}
                        className="w-full h-12 rounded-[4px] glass-cobalt disabled:opacity-60 font-display font-bold text-base text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {signingIn ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                            <span>Signing In...</span>
                          </>
                        ) : (
                          <span>Sign In</span>
                        )}
                      </button>

                      <div className="flex items-center justify-center gap-3 text-[13px]">
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => {
                            setForgotMode(true);
                            setForgotSent(false);
                            setForgotError('');
                            setForgotEmail(
                              loginIdentifier.includes('@') ? loginIdentifier.trim() : ''
                            );
                            setEmailLinkMode(false);
                            setLoginError('');
                          }}
                          className="text-[#B3B3B3] hover:text-[#FFFFFF] hover:underline cursor-pointer transition-colors disabled:opacity-60"
                        >
                          Forgot password?
                        </button>
                        <span className="text-[#5a5a5a]" aria-hidden="true">
                          ·
                        </span>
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
                          className="text-[#B3B3B3] hover:text-[#FFFFFF] hover:underline cursor-pointer transition-colors disabled:opacity-60"
                        >
                          {emailLinkMode
                            ? 'Use password instead'
                            : 'Email me a sign-in link'}
                        </button>
                      </div>
                    </form>

                    {emailLinkMode && (
                      <form
                        onSubmit={(e) => void handleSendGateEmailLink(e)}
                        className="space-y-3.5 rounded-[4px] border border-white/10 bg-[#161616]/70 p-4"
                        noValidate
                      >
                        <p className="text-xs text-[#B3B3B3] leading-relaxed">
                          We&apos;ll email you a one-tap link — no password needed. Works for email accounts.
                        </p>
                        <GateField
                          id="gate-email-link-input"
                          label="Email address"
                          type="email"
                          value={emailLinkInput}
                          onChange={(val) => {
                            setEmailLinkInput(val);
                            setEmailLinkSent(false);
                            setEmailLinkError('');
                          }}
                          autoComplete="email"
                        />
                        {emailLinkError && (
                          <div
                            role="alert"
                            className="flex items-start gap-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3 py-2 text-xs text-[#FCA5A5]"
                          >
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{emailLinkError}</span>
                          </div>
                        )}
                        {(emailLinkSent || pendingEmailLink) && (
                          <div className="rounded-[4px] bg-emerald-500/15 border border-emerald-500/40 px-3 py-2.5 text-xs text-emerald-200 leading-relaxed space-y-1.5">
                            <div className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                Sign-in link sent! Open it on this device (or approve it from your phone) — this screen will log in automatically.
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] font-mono text-[#FFFFFF] pl-6">
                              <span className="w-2 h-2 rounded-full bg-[#FFFFFF] animate-pulse shrink-0" />
                              <span>Waiting for approval from your email link...</span>
                            </div>
                          </div>
                        )}
                        <button
                          type="submit"
                          disabled={sendingEmailLink}
                          className="w-full h-11 rounded-[4px] bg-[#2A2A2A] hover:bg-[#3A3A3A] border border-white/10 disabled:opacity-60 font-display font-bold text-sm text-[#FFFFFF] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          {sendingEmailLink ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                              <span>Sending Link...</span>
                            </>
                          ) : (
                            <>
                              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>{emailLinkSent ? 'Resend Sign-In Link' : 'Send Sign-In Link'}</span>
                            </>
                          )}
                        </button>
                      </form>
                    )}

                    <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-wider text-[#8C8C8C]">
                      <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                      <span>OR</span>
                      <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                    </div>

                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleGoogleSignIn()}
                      className="w-full h-12 rounded-[4px] bg-[#2A2A2A] hover:bg-[#3A3A3A] border border-white/10 disabled:opacity-60 text-[#FFFFFF] font-display font-bold text-sm inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors"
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

                    <div className="pt-5 border-t border-white/10 text-center">
                      <button
                        type="button"
                        onClick={() => openAuthModal('register')}
                        className="text-sm text-[#8C8C8C] hover:text-[#FFFFFF] hover:underline cursor-pointer transition-colors"
                      >
                        Prefer email? Create an email account
                      </button>
                    </div>
                  </div>
                )
              ) : !user.emailVerified && !user.isKeyAccount ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 text-xs">
                    <span className="font-mono text-[#D2D2D2] truncate">@{user.username}</span>
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="inline-flex items-center gap-1 text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  <div className="rounded-[4px] border border-white/15 bg-[#161616]/80 p-4 space-y-2">
                    <p className="text-xs font-semibold text-[#FFFFFF] flex items-center gap-2">
                      <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Verify your email to redeem a key</span>
                    </p>
                    <p className="text-xs text-[#B3B3B3] leading-relaxed">
                      Open the verification link sent to{' '}
                      <span className="text-[#FFFFFF] font-semibold">{user.email}</span>, then click below.
                    </p>
                  </div>

                  {verifyMsg && <p className="text-xs text-[#FFFFFF] font-medium">{verifyMsg}</p>}

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={checkingVerify}
                      onClick={() => void handleCheckVerify()}
                      className="w-full h-12 rounded-[4px] glass-cobalt font-display font-bold text-base text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-4 h-4 ${checkingVerify ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>{checkingVerify ? 'Checking...' : "I've Verified — Continue"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={resendingVerify}
                      onClick={() => void handleResendVerify()}
                      className="w-full h-11 rounded-[4px] bg-[#2A2A2A] hover:bg-[#3A3A3A] border border-white/10 text-xs font-semibold text-[#FFFFFF] cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {resendingVerify ? 'Sending...' : 'Resend Verification Email'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Signed-in account row */}
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#2A2A2A] border border-white/15 flex items-center justify-center font-display font-bold text-sm text-[#FFFFFF] shrink-0">
                        {(user.displayName || user.username || 'L').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-[#FFFFFF] truncate">{user.displayName}</p>
                          {user.isKeyAccount && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#B3B3B3] shrink-0">
                              <KeyRound className="w-3 h-3" aria-hidden="true" />
                              <span>Key Account</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-[#8C8C8C] truncate">
                          @{user.username}
                          {user.email && !user.isKeyAccount ? ` · ${user.email}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="px-2.5 py-1.5 rounded-[4px] bg-[#2A2A2A] hover:bg-[#3A3A3A] border border-white/10 text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  {/* Previous pass status callout if revoked */}
                  {accessPass?.revoked && (
                    <div className="rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 p-3.5 text-xs text-[#FCA5A5] flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Your previous access pass ({accessPass.activeKeyId || 'account pass'}) was revoked by an administrator.
                        {user.isKeyAccount
                          ? ' Your username, My List, and watch history are still saved — enter a new access key to restore access.'
                          : ' Enter a new access key to restore access.'}
                      </span>
                    </div>
                  )}

                  {/* Previous pass status callout if expired */}
                  {isExpiredPass && accessPass && (
                    <div className="rounded-[4px] bg-white/[0.06] border border-white/20 p-3.5 text-xs text-[#FDE68A] flex items-start gap-2.5">
                      <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#FFFFFF]" aria-hidden="true" />
                      <span>
                        Your {formatAccessDuration(accessPass.durationHours, false)} access pass expired on{' '}
                        <span className="font-mono font-semibold text-[#FFFFFF]">
                          {formatDateTime(accessPass.expiresAtMs)}
                        </span>
                        . Your @{user.username} profile, My List, and history are safely saved — redeem a fresh key to continue watching.
                      </span>
                    </div>
                  )}

                  {/* Key Redemption / Renewal Form */}
                  <form onSubmit={(e) => void handleRedeem(e)} className="space-y-4" noValidate>
                    <GateField
                      id="visitor-access-key-input"
                      label="Access key (LIDL-XXXX-XXXX-XXXX)"
                      value={keyCode}
                      onChange={(val) => {
                        setKeyCode(formatAccessKeyInputAuto(val, keyCode));
                        setError('');
                        setSuccessNote('');
                      }}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={19}
                      mono
                    />
                    <p className="text-[11px] text-[#8C8C8C] leading-relaxed">
                      LIDL- and hyphens fill automatically · Your duration starts the moment you unlock.
                    </p>

                    {error && (
                      <p
                        role="alert"
                        className="flex items-start gap-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{error}</span>
                      </p>
                    )}

                    {successNote && (
                      <p
                        role="status"
                        className="flex items-center gap-2 rounded-[4px] bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 font-semibold"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{successNote}</span>
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !isFullAccessKeyFormat(keyCode)}
                      className="w-full h-12 rounded-[4px] glass-cobalt disabled:opacity-50 font-display font-bold text-base text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{submitting ? 'Unlocking...' : 'Unlock LIDLFLIX'}</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-[#8C8C8C]">
            LIDLFLIX · Private access — sign in or activate your key.
          </p>
        </div>
      </main>
    </div>
  );
}
