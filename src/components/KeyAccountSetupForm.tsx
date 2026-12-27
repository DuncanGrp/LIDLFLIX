import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import {
  ACCESS_KEY_PREFIX,
  checkAccessKeyBeforeSetup,
  formatAccessKeyInputAuto,
  isFullAccessKeyFormat,
  isValidStrictKeyUsername,
  normalizeKeyCodeInput,
  normalizeStrictKeyUsername,
  type AccessKeyPrecheckResult,
} from '../services/firebaseAccount';
import { formatAccessDuration } from '../services/firebaseAdmin';
import type { UserAccessPass } from '../types/admin';

interface KeyAccountSetupFormProps {
  onSuccess?: (result: { username: string; pass?: UserAccessPass }) => void;
  onSwitchToSignIn?: () => void;
  compact?: boolean;
}

export function KeyAccountSetupForm({
  onSuccess,
  onSwitchToSignIn,
  compact = false,
}: KeyAccountSetupFormProps) {
  const { registerWithAccessKey, login } = useAccount();

  const [step, setStep] = useState<'key' | 'profile' | 'signin'>('key');
  const [accessKey, setAccessKey] = useState(ACCESS_KEY_PREFIX);
  const [recognizedUsername, setRecognizedUsername] = useState('');
  const [verifiedPassInfo, setVerifiedPassInfo] = useState<{
    isLifetime: boolean;
    durationHours: number;
  } | null>(null);
  const [checkingKey, setCheckingKey] = useState(false);
  const [keyCheckResult, setKeyCheckResult] = useState<AccessKeyPrecheckResult | null>(null);

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const normalizedKey = normalizeKeyCodeInput(accessKey);
  const isKeyFormatValid = isFullAccessKeyFormat(accessKey);
  const cleanUsernamePreview = normalizeStrictKeyUsername(username);
  const isUsernameValid = isValidStrictKeyUsername(username);

  const getBlockedKeyMessage = (result: AccessKeyPrecheckResult): string => {
    switch (result.state) {
      case 'owned_standard_account':
        return 'This access key is already owned by another account. If it belongs to you, sign in with your Email, Google, or Username on the Sign In tab.';
      case 'revoked':
        return 'This access key has been revoked by an administrator and can no longer be used.';
      case 'not_found':
        return 'That access key does not exist. Double-check the code and try again.';
      default:
        return '';
    }
  };

  // Automatically check key ownership and validity as soon as all 12 characters are entered
  useEffect(() => {
    if (step !== 'key') return;
    if (!isKeyFormatValid) {
      setKeyCheckResult(null);
      setCheckingKey(false);
      return;
    }

    let cancelled = false;
    setCheckingKey(true);
    setKeyCheckResult(null);
    setErrorMsg('');

    void checkAccessKeyBeforeSetup(normalizedKey)
      .then((result) => {
        if (cancelled) return;
        setKeyCheckResult(result);
        const blockedMsg = getBlockedKeyMessage(result);
        if (blockedMsg) {
          setErrorMsg(blockedMsg);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setKeyCheckResult(null);
        setErrorMsg('Could not verify this key right now. Please check your connection and try again.');
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingKey(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [step, isKeyFormatValid, normalizedKey]);

  const applyCheckResultAndAdvance = (result: AccessKeyPrecheckResult) => {
    setKeyCheckResult(result);

    if (result.state === 'available') {
      setRecognizedUsername('');
      setVerifiedPassInfo({
        isLifetime: result.isLifetime,
        durationHours: result.durationHours,
      });
      setErrorMsg('');
      setStep('profile');
      return;
    }

    if (result.state === 'owned_key_account') {
      setRecognizedUsername(result.username);
      setVerifiedPassInfo(null);
      setPassword('');
      setConfirmPassword('');
      setErrorMsg('');
      setStep('signin');
      return;
    }

    setRecognizedUsername('');
    setVerifiedPassInfo(null);
    setErrorMsg(getBlockedKeyMessage(result));
  };

  const handleContinueFromKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isKeyFormatValid) {
      setErrorMsg('Enter all 12 characters of your access key (LIDL-XXXX-XXXX-XXXX).');
      return;
    }

    if (checkingKey) return;

    setAccessKey(normalizedKey);

    if (keyCheckResult && keyCheckResult.keyId === normalizedKey) {
      applyCheckResultAndAdvance(keyCheckResult);
      return;
    }

    setErrorMsg('');
    setCheckingKey(true);
    try {
      const result = await checkAccessKeyBeforeSetup(normalizedKey);
      applyCheckResultAndAdvance(result);
    } catch {
      setKeyCheckResult(null);
      setErrorMsg('Could not verify this key right now. Please check your connection and try again.');
    } finally {
      setCheckingKey(false);
    }
  };

  const handleSignInWithRecognizedKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || password.length < 6) {
      setErrorMsg('Enter your password or PIN (at least 6 characters).');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const signedIn = await login({
        email: normalizedKey,
        password,
      });
      onSuccess?.({ username: signedIn.username });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Incorrect password or PIN. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isKeyFormatValid) {
      setStep('key');
      setErrorMsg('Enter all 12 characters of your access key (LIDL-XXXX-XXXX-XXXX).');
      return;
    }

    if (!isUsernameValid) {
      setErrorMsg(
        'Username must be 3–24 characters using only letters, numbers, dots, or underscores.'
      );
      return;
    }

    if (password.length < 6 || password.length > 128) {
      setErrorMsg('Password or PIN must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords / PINs do not match.');
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await registerWithAccessKey({
        accessKey: normalizedKey,
        username: cleanUsernamePreview,
        displayName: displayName.trim() || cleanUsernamePreview,
        password,
      });

      const durationLabel = res.pass.isLifetime
        ? 'Lifetime access'
        : `${formatAccessDuration(res.pass.durationHours, false)} access`;
      setSuccessMsg(`Welcome @${res.user.username}! ${durationLabel} unlocked.`);
      onSuccess?.({ username: res.user.username, pass: res.pass });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to activate key right now. Please try again.';
      const lower = message.toLowerCase();
      if (
        lower.includes('access key') ||
        lower.includes('redeemed') ||
        lower.includes('revoked') ||
        lower.includes('does not exist')
      ) {
        setStep('key');
      }
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'key') {
    const activeCheck =
      keyCheckResult && keyCheckResult.keyId === normalizedKey ? keyCheckResult : null;
    const isBlockedKey =
      activeCheck?.state === 'owned_standard_account' ||
      activeCheck?.state === 'revoked' ||
      activeCheck?.state === 'not_found';

    const availableDurationLabel =
      activeCheck?.state === 'available'
        ? activeCheck.isLifetime
          ? 'Lifetime Pass'
          : `${formatAccessDuration(activeCheck.durationHours, false)} Pass`
        : '';

    return (
      <form
        onSubmit={(e) => void handleContinueFromKey(e)}
        className={compact ? 'space-y-4' : 'space-y-5'}
        noValidate
      >
        <div className="rounded-[4px] bg-[#161616]/70 p-3.5 border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#FFFFFF]">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" aria-hidden="true" />
              <span>Enter Your Access Key</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B3B3B3]">
              Auto-verified
            </span>
          </div>
          <p className="text-xs text-[#B3B3B3] leading-relaxed">
            We check if your key is unused or already owned before opening account setup or sign-in.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="lidlflix-key-account-code"
            className="block text-xs font-semibold text-[#D2D2D2]"
          >
            Access Key Code
          </label>
          <input
            id="lidlflix-key-account-code"
            name="accessKey"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={19}
            value={accessKey}
            onChange={(e) => {
              setAccessKey(formatAccessKeyInputAuto(e.target.value, accessKey));
              setErrorMsg('');
            }}
            placeholder="LIDL-XXXX-XXXX-XXXX"
            className="w-full h-14 px-4 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] focus:border-[#FFFFFF] focus:bg-[#1c1c1c] focus:outline-none text-[15px] font-mono uppercase tracking-[0.14em] text-[#FFFFFF] placeholder:text-[#8C8C8C]"
          />
          <div className="flex items-center justify-between text-[11px] px-0.5">
            <span className="text-[#B3B3B3]">LIDL- and hyphens fill automatically</span>
            {checkingKey ? (
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#FFFFFF]">
                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                <span>Checking key...</span>
              </span>
            ) : activeCheck?.state === 'available' ? (
              <span className="font-mono font-semibold text-emerald-300">
                Available · {availableDurationLabel}
              </span>
            ) : activeCheck?.state === 'owned_key_account' ? (
              <span className="font-mono font-semibold text-[#FFFFFF]">
                Owned by @{activeCheck.username}
              </span>
            ) : isBlockedKey ? (
              <span className="font-mono font-semibold text-red-400">
                {activeCheck.state === 'owned_standard_account'
                  ? 'Already owned'
                  : activeCheck.state === 'revoked'
                    ? 'Revoked'
                    : 'Not found'}
              </span>
            ) : (
              <span className="font-mono font-semibold text-[#B3B3B3]">12 characters</span>
            )}
          </div>
        </div>

        {activeCheck?.state === 'available' && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[4px] bg-emerald-500/12 border border-emerald-400/35 px-3.5 py-2.5 text-xs text-emerald-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Key verified and unused ({availableDurationLabel}). Continue to create your username and password/PIN.
            </span>
          </div>
        )}

        {activeCheck?.state === 'owned_key_account' && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[4px] bg-[#161616]/70 border border-white/20 px-3.5 py-2.5 text-xs text-[#FEF08A]"
          >
            <ShieldAlert className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              This key is already owned by <strong className="text-[#FFFFFF]">@{activeCheck.username}</strong>. Continue below to sign in with your password or PIN.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="space-y-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            {activeCheck?.state === 'owned_standard_account' && onSwitchToSignIn && (
              <button
                type="button"
                onClick={onSwitchToSignIn}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF] hover:underline cursor-pointer pl-6"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Go to Sign In</span>
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={!isKeyFormatValid || checkingKey || isBlockedKey}
          className="w-full h-12 px-4 rounded-[4px] glass-cobalt disabled:opacity-50 font-display font-bold text-sm text-[#FFFFFF] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          {checkingKey ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>Checking Key...</span>
            </>
          ) : activeCheck?.state === 'owned_key_account' ? (
            <>
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Continue to Sign In as @{activeCheck.username}</span>
            </>
          ) : activeCheck?.state === 'available' ? (
            <>
              <span>Continue to Account Setup</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </>
          ) : isBlockedKey ? (
            <span>Key Cannot Be Used for New Setup</span>
          ) : (
            <>
              <span>Check Key &amp; Continue</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    );
  }

  if (step === 'signin') {
    return (
      <form
        onSubmit={(e) => void handleSignInWithRecognizedKey(e)}
        className="space-y-4"
        noValidate
      >
        <div className="flex items-center justify-between gap-3 rounded-[4px] bg-[#161616]/70 px-3.5 py-3 border border-emerald-400/35">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
              Key Recognized · Welcome Back
            </p>
            <p className="text-sm font-display font-bold text-[#FFFFFF] truncate">
              @{recognizedUsername}
            </p>
            <p className="text-[11px] font-mono text-[#FFFFFF] tracking-wider truncate">
              {normalizedKey}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setStep('key');
              setPassword('');
              setErrorMsg('');
            }}
            className="px-2.5 py-1.5 rounded-[4px] bg-[#2A2A2A] hover:bg-[#3A3A3A] border border-white/10 text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Change</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="lidlflix-key-signin-password"
            className="block text-xs font-semibold text-[#D2D2D2]"
          >
            Enter Your Password or PIN
          </label>
          <div className="relative">
            <input
              id="lidlflix-key-signin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              maxLength={128}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg('');
              }}
              placeholder="Enter your password or PIN"
              className="w-full h-14 pl-4 pr-11 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] focus:border-[#FFFFFF] focus:bg-[#1c1c1c] focus:outline-none text-[15px] text-[#FFFFFF] placeholder:text-[#8C8C8C]"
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
            className="flex items-start gap-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-12 px-4 rounded-[4px] glass-cobalt disabled:opacity-60 font-display font-bold text-sm text-[#FFFFFF] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>Signing In...</span>
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign In as @{recognizedUsername}</span>
            </>
          )}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => void handleCompleteSetup(e)} className="space-y-4" noValidate>
      {/* Selected Key Summary Chip */}
      <div className="flex items-center justify-between gap-3 rounded-[4px] bg-[#161616]/70 px-3.5 py-2.5 border border-white/20">
        <div className="min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
            Step 2 of 2 · Verified Unused Key
            {verifiedPassInfo
              ? ` · ${
                  verifiedPassInfo.isLifetime
                    ? 'Lifetime Pass'
                    : formatAccessDuration(verifiedPassInfo.durationHours, false)
                }`
              : ''}
          </p>
          <p className="text-xs sm:text-sm font-mono font-bold text-[#FFFFFF] tracking-wider truncate">
            {normalizedKey}
          </p>
        </div>
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setStep('key');
            setErrorMsg('');
          }}
          className="px-2.5 py-1.5 rounded-[4px] bg-[#2A2A2A] hover:bg-[#3A3A3A] border border-white/10 text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>
      </div>

      {/* Username */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="lidlflix-key-username"
            className="block text-xs font-semibold text-[#D2D2D2]"
          >
            Choose a Username
          </label>
          {cleanUsernamePreview.length > 0 && (
            <span
              className={`text-[11px] font-mono ${
                isUsernameValid ? 'text-emerald-300' : 'text-[#B3B3B3]'
              }`}
            >
              @{cleanUsernamePreview}
            </span>
          )}
        </div>
        <div className="relative">
          <User
            className="w-4 h-4 text-[#808080] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="lidlflix-key-username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={24}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setErrorMsg('');
            }}
            placeholder="e.g. alex.stream"
            className="w-full h-12 pl-10 pr-4 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] focus:border-[#FFFFFF] focus:bg-[#1c1c1c] focus:outline-none text-[15px] text-[#FFFFFF] placeholder:text-[#8C8C8C]"
          />
        </div>
        <p className="text-[11px] text-[#B3B3B3]">
          3–24 characters (letters, numbers, dots, or underscores). Sign back in anytime with your key or username.
        </p>
      </div>

      {/* Optional Display Name */}
      <div className="space-y-1.5">
        <label
          htmlFor="lidlflix-key-displayname"
          className="block text-xs font-semibold text-[#D2D2D2]"
        >
          Display Name <span className="text-[#B3B3B3] font-normal">(optional)</span>
        </label>
        <input
          id="lidlflix-key-displayname"
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={40}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Name shown in comments & Watch Together"
          className="w-full h-12 px-4 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] focus:border-[#FFFFFF] focus:bg-[#1c1c1c] focus:outline-none text-[15px] text-[#FFFFFF] placeholder:text-[#8C8C8C]"
        />
      </div>

      {/* Password or PIN */}
      <div className="space-y-1.5">
        <label
          htmlFor="lidlflix-key-password"
          className="block text-xs font-semibold text-[#D2D2D2]"
        >
          Password or 6+ Character PIN
        </label>
        <div className="relative">
          <input
            id="lidlflix-key-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            maxLength={128}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorMsg('');
            }}
            placeholder="At least 6 characters or 6-digit PIN"
            className="w-full h-12 pl-4 pr-11 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] focus:border-[#FFFFFF] focus:bg-[#1c1c1c] focus:outline-none text-[15px] text-[#FFFFFF] placeholder:text-[#8C8C8C]"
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
        {password.length > 0 && password.length < 6 && (
          <p className="text-[11px] text-[#FDE68A]">
            Use at least 6 characters (or a 6-digit PIN).
          </p>
        )}
      </div>

      {/* Confirm Password or PIN */}
      <div className="space-y-1.5">
        <label
          htmlFor="lidlflix-key-confirm-password"
          className="block text-xs font-semibold text-[#D2D2D2]"
        >
          Confirm Password / PIN
        </label>
        <input
          id="lidlflix-key-confirm-password"
          name="confirmPassword"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          maxLength={128}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            setErrorMsg('');
          }}
          placeholder="Re-enter your password or PIN"
          className="w-full h-12 px-4 rounded-[4px] bg-[#161616]/90 border border-[#5a5a5a] focus:border-[#FFFFFF] focus:bg-[#1c1c1c] focus:outline-none text-[15px] text-[#FFFFFF] placeholder:text-[#8C8C8C]"
        />
        {confirmPassword.length > 0 && (
          <p
            className={`text-[11px] ${
              password === confirmPassword ? 'text-emerald-300' : 'text-[#FDE68A]'
            }`}
          >
            {password === confirmPassword
              ? 'Passwords / PINs match.'
              : 'Passwords / PINs do not match yet.'}
          </p>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[4px] bg-[#E61E2A]/15 border border-[#E61E2A]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[4px] bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 px-4 rounded-xl glass-gold disabled:opacity-60 font-display font-bold text-sm text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Activating Key &amp; Creating Account...</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Activate Key &amp; Create Account</span>
          </>
        )}
      </button>
    </form>
  );
}
