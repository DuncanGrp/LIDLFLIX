import React, { useEffect, useState } from 'react';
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
  UserPlus,
  X,
} from 'lucide-react';
import { KeyAccountSetupForm } from './KeyAccountSetupForm';
import { QrLoginPanel } from './QrLoginPanel';
import { useAccount } from '../context/AccountContext';
import {
  ACCESS_KEY_PREFIX,
  formatAccessKeyInputAuto,
  isFullAccessKeyFormat,
  isValidStrictKeyUsername,
} from '../services/firebaseAccount';

export function AuthModal() {
  const {
    user,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    login,
    loginWithGoogle,
    sendEmailSignInLink,
    pendingEmailLink,
    register,
    sendPasswordReset,
    resendVerificationEmail,
    checkEmailVerification,
    logout,
  } = useAccount();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [emailLinkMode, setEmailLinkMode] = useState(false);
  const [emailLinkSent, setEmailLinkSent] = useState(false);

  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState('');
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!authModalMode) {
      setPendingVerifyEmail(null);
      setVerifyNotice('');
      setResetMode(false);
      setResetSent(false);
      setEmailLinkMode(false);
      setEmailLinkSent(false);
      return;
    }
    setErrorMsg('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setResetMode(false);
    setResetSent(false);
    setEmailLinkMode(false);
    setEmailLinkSent(false);
    setPendingVerifyEmail(null);
    setVerifyNotice('');
  }, [authModalMode]);

  useEffect(() => {
    if (!authModalMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting && !checkingVerify && !resendingVerify) {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalMode, checkingVerify, closeAuthModal, resendingVerify, submitting]);

  if (!authModalMode) return null;

  const isRegister = authModalMode === 'register';
  const isKeyMode = authModalMode === 'key';
  const isQrMode = authModalMode === 'qr';
  const showVerificationScreen = Boolean(
    pendingVerifyEmail || (user && !user.emailVerified && !user.isKeyAccount && authModalMode)
  );
  const verifyTargetEmail = pendingVerifyEmail || user?.email || email;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();

    if (emailLinkMode) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Enter your account email address to receive a no-password sign-in link.');
        return;
      }
      setErrorMsg('');
      setSubmitting(true);
      try {
        await sendEmailSignInLink(cleanEmail);
        setEmailLinkSent(true);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to send sign-in link right now.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (resetMode) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Enter your account email address to receive a password reset link.');
        return;
      }
      setErrorMsg('');
      setSubmitting(true);
      try {
        await sendPasswordReset(cleanEmail);
        setResetSent(true);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to send reset email right now.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isRegister) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Please enter a valid email address.');
        return;
      }
    } else {
      const looksLikeEmail = cleanEmail.includes('@');
      const looksLikeKey =
        cleanEmail.toUpperCase().startsWith(ACCESS_KEY_PREFIX) || isFullAccessKeyFormat(cleanEmail);
      if (looksLikeEmail) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          setErrorMsg('Please enter a valid email address.');
          return;
        }
      } else if (looksLikeKey) {
        if (!isFullAccessKeyFormat(cleanEmail)) {
          setErrorMsg('Enter all 12 characters of your access key (LIDL-XXXX-XXXX-XXXX).');
          return;
        }
      } else if (!isValidStrictKeyUsername(cleanEmail)) {
        setErrorMsg('Enter your access key, username, or a valid email address.');
        return;
      }
    }

    const cleanUsername = username.trim();
    if (isRegister && !/^[a-zA-Z0-9._]{3,24}$/.test(cleanUsername)) {
      setErrorMsg(
        'Username must be 3–24 characters using only letters, numbers, dots, or underscores.'
      );
      return;
    }

    if (password.length < 6 || password.length > 128) {
      setErrorMsg('Password or PIN must be at least 6 characters.');
      return;
    }

    if (isRegister && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      if (isRegister) {
        const res = await register({
          email: cleanEmail,
          username: cleanUsername,
          displayName: displayName.trim() || cleanUsername,
          password,
        });
        if (res.needsEmailVerification) {
          setPendingVerifyEmail(res.user.email || cleanEmail);
          setVerifyNotice(
            'We sent a verification link to your email. Click the link, then press "I\'ve Verified" below.'
          );
        }
      } else {
        const signedIn = await login({
          email: cleanEmail,
          password,
        });
        if (!signedIn.emailVerified && !signedIn.isKeyAccount) {
          setPendingVerifyEmail(signedIn.email || cleanEmail);
          setVerifyNotice(
            'Please verify your email address so your watchlist and comments sync across devices.'
          );
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sign in right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setErrorMsg('');
    setCheckingVerify(true);
    try {
      const verified = await checkEmailVerification();
      if (!verified) {
        setErrorMsg(
          'Your email is not verified yet. Open the link in your inbox (check spam if needed), then try again.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not check verification status.');
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sign in with Google right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg('');
    setResendingVerify(true);
    try {
      await resendVerificationEmail();
      setVerifyNotice('Verification email resent. Check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setResendingVerify(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => !submitting && !checkingVerify && closeAuthModal()}
    >
      <div
        className="w-full max-w-md glass-elevated rounded-3xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#FFFFFF]">
              LIDLFLIX Account
            </p>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-[#FFFFFF]">
              {showVerificationScreen
                ? 'Verify Your Email'
                : emailLinkMode
                  ? 'Email Sign-In Link'
                  : resetMode
                    ? 'Reset Password'
                    : isKeyMode
                      ? 'Use Access Key'
                      : isQrMode
                        ? 'Scan QR to Sign In'
                        : isRegister
                          ? 'Create Your Account'
                          : 'Sign In'}
            </h2>
            <p className="text-xs text-[#B3B3B3]">
              {showVerificationScreen
                ? 'One quick step so your saved list and comments sync securely across devices.'
                : emailLinkMode
                  ? 'We will email you a one-tap sign-in link — no password required. Works for email accounts.'
                  : resetMode
                    ? 'Enter your account email to receive a reset link. Key accounts can change their password/PIN in Account Settings.'
                    : isKeyMode
                      ? 'Activate an unused key to create your own username and password or PIN — no email required.'
                      : isQrMode
                        ? 'Scan with a phone that is already signed in to send your LIDLFLIX account to this device.'
                        : isRegister
                          ? 'Save your My List and Continue Watching so you can log in from any device.'
                          : 'Sign in with your access key, username, email, or Google from any device.'}
            </p>
          </div>

          <button
            type="button"
            disabled={submitting || checkingVerify}
            onClick={closeAuthModal}
            className="w-8 h-8 rounded-xl glass-control text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close sign in dialog"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {showVerificationScreen ? (
          <div className="space-y-4">
            <div className="rounded-2xl glass-control !border-[#E61E2A]/70 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FFFFFF]">
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Verification sent to {verifyTargetEmail}</span>
              </div>
              <p className="text-xs text-[#D2D2D2] leading-relaxed">
                {verifyNotice ||
                  'Click the verification link in your inbox, then press "I\'ve Verified" below.'}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-[#E61E2A]/15 border border-[#E61E2A]/40 px-3 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={checkingVerify}
              onClick={() => void handleCheckVerification()}
              className="w-full py-2.5 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {checkingVerify ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>I&apos;ve Verified — Continue</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={resendingVerify}
                onClick={() => void handleResendVerification()}
                className="text-[#FFFFFF] hover:underline font-semibold cursor-pointer disabled:opacity-60"
              >
                {resendingVerify ? 'Sending...' : 'Resend Verification Email'}
              </button>

              <button
                type="button"
                onClick={() => void logout()}
                className="text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer"
              >
                Use Different Account
              </button>
            </div>
          </div>
        ) : emailLinkMode ? (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="lidlflix-email-link-input"
                className="block text-xs font-semibold text-[#D2D2D2]"
              >
                Email Address
              </label>
              <input
                id="lidlflix-email-link-input"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailLinkSent(false);
                  setErrorMsg('');
                }}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </div>

            {(emailLinkSent || pendingEmailLink) && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-3.5 py-3 text-xs text-emerald-200 leading-relaxed space-y-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Sign-in link sent to{' '}
                    <strong className="text-[#FFFFFF]">
                      {pendingEmailLink?.email || email.trim()}
                    </strong>
                    ! Tap the link on your signed-in phone and hit{' '}
                    <strong className="text-[#FFFFFF]">Approve</strong> (or open it on this device) — this screen will log in automatically.
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-[#FFFFFF] pl-6">
                  <span className="w-2 h-2 rounded-full bg-[#FFFFFF] animate-pulse shrink-0" />
                  <span>Waiting for approval from your email link...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-[#E61E2A]/15 border border-[#E61E2A]/40 px-3 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Sending Sign-In Link...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{emailLinkSent ? 'Resend Sign-In Link' : 'Send No-Password Sign-In Link'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEmailLinkMode(false);
                setEmailLinkSent(false);
                setErrorMsg('');
              }}
              className="w-full text-center text-xs text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer"
            >
              Back to Sign In
            </button>
          </form>
        ) : resetMode ? (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="lidlflix-reset-email"
                className="block text-xs font-semibold text-[#D2D2D2]"
              >
                Email Address
              </label>
              <input
                id="lidlflix-reset-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </div>

            {resetSent && (
              <div className="flex items-start gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 px-3 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Password reset email sent! Check your inbox and spam folder.</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-[#E61E2A]/15 border border-[#E61E2A]/40 px-3 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Sending Reset Link...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send Reset Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setResetMode(false);
                setResetSent(false);
                setErrorMsg('');
              }}
              className="w-full text-center text-xs text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <>
            {/* Mode switcher */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl glass-control">
              <button
                type="button"
                disabled={submitting}
                onClick={() => openAuthModal('login')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !isRegister && !isKeyMode && !isQrMode
                    ? 'glass-cobalt text-[#FFFFFF]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => openAuthModal('key')}
                className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isKeyMode
                    ? 'glass-gold text-[#141414]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Key</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => openAuthModal('qr')}
                className={`py-2 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isQrMode
                    ? 'glass-cobalt text-[#FFFFFF]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>QR</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => openAuthModal('register')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isRegister
                    ? 'glass-cobalt text-[#FFFFFF]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Sign Up
              </button>
            </div>

            {isKeyMode ? (
              <KeyAccountSetupForm
                compact
                onSwitchToSignIn={() => openAuthModal('login')}
              />
            ) : isQrMode ? (
              <QrLoginPanel compact onSuccess={closeAuthModal} />
            ) : (
            <>
            {/* Google Sign-In */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F2F2F2] disabled:opacity-60 text-[#0F172A] font-display font-bold text-sm inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors"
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
              <span>{submitting ? 'Connecting...' : 'Continue with Google'}</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] font-mono uppercase text-[#808080]">
              <span className="flex-1 h-px bg-[#FFFFFF]/10" aria-hidden="true" />
              <span>{isRegister ? 'or use email & password' : 'or key, username & email'}</span>
              <span className="flex-1 h-px bg-[#FFFFFF]/10" aria-hidden="true" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="lidlflix-auth-email"
                    className="block text-xs font-semibold text-[#D2D2D2]"
                  >
                    {isRegister ? 'Email Address' : 'Access Key, Username, or Email'}
                  </label>
                  {!isRegister && !email.toUpperCase().startsWith(ACCESS_KEY_PREFIX) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(ACCESS_KEY_PREFIX);
                        setErrorMsg('');
                      }}
                      className="text-[11px] font-mono font-semibold text-[#FFFFFF] hover:underline cursor-pointer"
                    >
                      Fill LIDL-
                    </button>
                  )}
                </div>
                <input
                  id="lidlflix-auth-email"
                  name={isRegister ? 'email' : 'username'}
                  type={isRegister ? 'email' : 'text'}
                  autoComplete={isRegister ? 'email' : 'username'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (
                      !isRegister &&
                      (next.toUpperCase().startsWith(ACCESS_KEY_PREFIX) ||
                        (email.toUpperCase().startsWith(ACCESS_KEY_PREFIX) &&
                          next.length > ACCESS_KEY_PREFIX.length))
                    ) {
                      setEmail(
                        next.length < ACCESS_KEY_PREFIX.length
                          ? ''
                          : formatAccessKeyInputAuto(next, email)
                      );
                    } else {
                      setEmail(next);
                    }
                    setErrorMsg('');
                  }}
                  placeholder={
                    isRegister ? 'you@example.com' : 'LIDL-XXXX-XXXX-XXXX, username, or email'
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] ${
                    !isRegister && email.toUpperCase().startsWith(ACCESS_KEY_PREFIX)
                      ? 'font-mono tracking-wider uppercase'
                      : ''
                  }`}
                />
              </div>

              {isRegister && (
                <>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="lidlflix-auth-username"
                      className="block text-xs font-semibold text-[#D2D2D2]"
                    >
                      Username
                    </label>
                    <input
                      id="lidlflix-auth-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      maxLength={24}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. alex.stream"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                    />
                    <p className="text-[11px] text-[#B3B3B3]">
                      3–24 characters using letters, numbers, dots, or underscores.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="lidlflix-auth-displayname"
                      className="block text-xs font-semibold text-[#D2D2D2]"
                    >
                      Display Name <span className="text-[#B3B3B3] font-normal">(optional)</span>
                    </label>
                    <input
                      id="lidlflix-auth-displayname"
                      name="displayName"
                      type="text"
                      autoComplete="name"
                      maxLength={40}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Name shown in comments and Watch Together"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="lidlflix-auth-password"
                    className="block text-xs font-semibold text-[#D2D2D2]"
                  >
                    {isRegister ? 'Password' : 'Password or PIN'}
                  </label>
                  {!isRegister && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetMode(true);
                        setErrorMsg('');
                      }}
                      className="text-[11px] text-[#FFFFFF] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="lidlflix-auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegister ? 'At least 6 characters' : 'Enter your password or PIN'}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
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

              {isRegister && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="lidlflix-auth-confirm"
                    className="block text-xs font-semibold text-[#D2D2D2]"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="lidlflix-auth-confirm"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                  />
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-[#E61E2A]/15 border border-[#E61E2A]/40 px-3 py-2.5 text-xs text-red-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>{isRegister ? 'Creating Account...' : 'Signing In...'}</span>
                  </>
                ) : isRegister ? (
                  <>
                    <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Create Free Account</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Sign In</span>
                  </>
                )}
              </button>

              {!isRegister && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setEmailLinkMode(true);
                    setEmailLinkSent(false);
                    setErrorMsg('');
                    if (!email.includes('@')) {
                      setEmail('');
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Email me a no-password sign-in link</span>
                </button>
              )}
            </form>
            </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
