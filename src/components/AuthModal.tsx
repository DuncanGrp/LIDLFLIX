import React, { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn, UserPlus, X } from 'lucide-react';
import { useAccount } from '../context/AccountContext';

export function AuthModal() {
  const { authModalMode, openAuthModal, closeAuthModal, login, register } = useAccount();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!authModalMode) return;
    setErrorMsg('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  }, [authModalMode]);

  useEffect(() => {
    if (!authModalMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalMode, closeAuthModal, submitting]);

  if (!authModalMode) return null;

  const isRegister = authModalMode === 'register';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim();

    if (!/^[a-zA-Z0-9._]{3,24}$/.test(cleanUsername)) {
      setErrorMsg(
        'Username must be 3–24 characters using only letters, numbers, dots, or underscores.'
      );
      return;
    }

    if (password.length < 6 || password.length > 128) {
      setErrorMsg('Password must be at least 6 characters.');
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
        await register({
          username: cleanUsername,
          displayName: displayName.trim() || cleanUsername,
          password,
        });
      } else {
        await login({
          username: cleanUsername,
          password,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sign in right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => !submitting && closeAuthModal()}
    >
      <div
        className="w-full max-w-md bg-[#0F1420] border border-white/15 rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-wider text-[#FFF000]">
              LIDLFLIX Account
            </p>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-white">
              {isRegister ? 'Create Your Account' : 'Sign In'}
            </h2>
            <p className="text-xs text-[#94A3B8]">
              {isRegister
                ? 'Save your My List and Continue Watching so you can log in from any device.'
                : 'Access your My List, Continue Watching, and profile anywhere.'}
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={closeAuthModal}
            className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close sign in dialog"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#07090F] border border-white/10">
          <button
            type="button"
            disabled={submitting}
            onClick={() => openAuthModal('login')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !isRegister
                ? 'bg-[#0050AA] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => openAuthModal('register')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRegister
                ? 'bg-[#0050AA] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="lidlflix-auth-username"
              className="block text-xs font-semibold text-[#E2E8F0]"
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
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
            {isRegister && (
              <p className="text-[11px] text-[#94A3B8]">
                3–24 characters using letters, numbers, dots, or underscores.
              </p>
            )}
          </div>

          {isRegister && (
            <div className="space-y-1.5">
              <label
                htmlFor="lidlflix-auth-displayname"
                className="block text-xs font-semibold text-[#E2E8F0]"
              >
                Display Name <span className="text-[#94A3B8] font-normal">(optional)</span>
              </label>
              <input
                id="lidlflix-auth-displayname"
                name="displayName"
                type="text"
                autoComplete="name"
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Name shown in your profile and Watch Together"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="lidlflix-auth-password"
              className="block text-xs font-semibold text-[#E2E8F0]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="lidlflix-auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 6 characters' : 'Enter your password'}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white p-1 cursor-pointer"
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
                className="block text-xs font-semibold text-[#E2E8F0]"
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
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-[#E60A14]/15 border border-[#E60A14]/40 px-3 py-2.5 text-xs text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-[#FFF000] hover:brightness-95 disabled:opacity-60 text-[#07090F] font-display font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-all"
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
        </form>
      </div>
    </div>
  );
}
