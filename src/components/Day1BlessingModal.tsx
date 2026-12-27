import { useEffect, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { Day1Badge } from './Day1Badge';

interface Day1BlessingModalProps {
  isOpen: boolean;
  displayName: string;
  onActivate: () => Promise<void>;
  onKeepClassic: () => Promise<void>;
}

export function Day1BlessingModal({
  isOpen,
  displayName,
  onActivate,
  onKeepClassic,
}: Day1BlessingModalProps) {
  const [busyAction, setBusyAction] = useState<'activate' | 'classic' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');
    setBusyAction(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyAction) {
        setBusyAction('classic');
        void onKeepClassic().finally(() => setBusyAction(null));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyAction, isOpen, onKeepClassic]);

  if (!isOpen) return null;

  const handleActivate = async () => {
    if (busyAction) return;
    setErrorMessage('');
    setBusyAction('activate');
    try {
      await onActivate();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to activate theme right now.'
      );
      setBusyAction(null);
    }
  };

  const handleKeepClassic = async () => {
    if (busyAction) return;
    setErrorMessage('');
    setBusyAction('classic');
    try {
      await onKeepClassic();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 selection:bg-[#F6D365] selection:text-[#090704]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day1-blessing-title"
      onClick={() => void handleKeepClassic()}
    >
      <div
        className="w-full max-w-lg rounded-3xl overflow-hidden relative shadow-2xl border border-[#F6D365]/35 bg-[#09070B]"
        style={{
          backgroundImage:
            'radial-gradient(85% 60% at 50% 0%, rgba(246, 211, 101, 0.22) 0%, rgba(217, 155, 38, 0.06) 48%, transparent 80%)',
          boxShadow:
            'inset 0 1px 0 rgba(254, 240, 138, 0.35), 0 30px 70px -15px rgba(0, 0, 0, 0.9), 0 0 48px -16px rgba(246, 201, 69, 0.32)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={Boolean(busyAction)}
          onClick={() => void handleKeepClassic()}
          className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-[#FFFFFF]/5 hover:bg-[#FFFFFF]/10 border border-[#F6D365]/25 text-[#C4B89B] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
          aria-label="Close blessing reveal"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="p-6 sm:p-8 space-y-6 text-center">
          {/* Halo Medallion */}
          <div className="mx-auto w-20 h-20 rounded-full flex items-center justify-center border border-[#F6D365]/45 bg-[#15110A] shadow-[0_0_36px_rgba(246,201,69,0.32)]">
            <Sparkles className="w-9 h-9 text-[#FDE68A]" aria-hidden="true" />
          </div>

          <div className="space-y-2.5">
            <div className="inline-flex items-center justify-center gap-2 text-xs font-mono text-[#F6D365]">
              <Day1Badge size="sm" showLabel />
              <span aria-hidden="true">·</span>
              <span>Private Founder Blessing</span>
            </div>

            <h2
              id="day1-blessing-title"
              className="font-display text-2xl sm:text-3xl font-extrabold text-[#FBF8F1] tracking-tight text-balance"
            >
              You Were Here From Day 1
            </h2>

            <p className="text-sm text-[#C4B89B] leading-relaxed max-w-md mx-auto">
              Thank you, <span className="text-[#FBF8F1] font-semibold">{displayName}</span>. An
              administrator has personally blessed your account with our private{' '}
              <span className="text-[#F6D365] font-semibold">Celestial Gold &amp; Obsidian</span>{' '}
              sanctuary theme and your Day 1 emblem.
            </p>
          </div>

          {/* Palette & Perk Preview Strip */}
          <div className="grid grid-cols-3 gap-2.5 pt-1 text-left">
            <div className="rounded-2xl p-3 border border-[#F6D365]/25 bg-[#120F0A]/90 space-y-2">
              <div
                className="h-6 rounded-lg border border-[#F6D365]/35"
                style={{
                  background:
                    'radial-gradient(circle at 50% 0%, rgba(246,211,101,0.45), #07050A 78%)',
                }}
              />
              <p className="text-xs font-semibold text-[#FBF8F1]">Golden Aura</p>
            </div>
            <div className="rounded-2xl p-3 border border-[#F6D365]/25 bg-[#120F0A]/90 space-y-2">
              <div
                className="h-6 rounded-lg"
                style={{
                  background: 'linear-gradient(180deg, #fef08a 0%, #f6c945 55%, #d99b26 100%)',
                }}
              />
              <p className="text-xs font-semibold text-[#FBF8F1]">Celestial Gold</p>
            </div>
            <div className="rounded-2xl p-3 border border-[#F6D365]/25 bg-[#120F0A]/90 space-y-2">
              <div className="h-6 rounded-lg bg-[#09070B] border border-[#F6D365]/30 flex items-center justify-center">
                <Day1Badge size="sm" showLabel />
              </div>
              <p className="text-xs font-semibold text-[#FBF8F1]">Day 1 Emblem</p>
            </div>
          </div>

          {errorMessage && (
            <p className="text-xs text-red-300" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => void handleActivate()}
              className="w-full sm:flex-1 px-5 py-3 rounded-xl font-bold text-sm text-[#090704] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60 transition-transform active:scale-[0.99]"
              style={{
                background: 'linear-gradient(180deg, #fef08a 0%, #f6c945 55%, #d99b26 100%)',
                boxShadow: '0 12px 28px -8px rgba(246, 201, 69, 0.55)',
              }}
            >
              <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>
                {busyAction === 'activate' ? 'Activating...' : 'Activate Day 1 Theme'}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => void handleKeepClassic()}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#FFFFFF]/5 hover:bg-[#FFFFFF]/10 border border-[#F6D365]/25 text-sm font-semibold text-[#E5DEC9] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap disabled:opacity-60 transition-colors"
            >
              {busyAction === 'classic' ? 'Saving...' : 'Keep Classic Theme'}
            </button>
          </div>

          <p className="text-xs text-[#948870]">
            You can switch between Classic and Day 1 Celestial anytime in Account settings.
          </p>
        </div>
      </div>
    </div>
  );
}
