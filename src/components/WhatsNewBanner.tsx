import { useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';

export const WHATS_NEW_STORAGE_KEY = 'lidlflix_whats_new_dismissed';
export const WHATS_NEW_VERSION = 'refer-a-friend-v1';

interface WhatsNewBannerProps {
  onOpenRefer: () => void;
  overlayNav?: boolean;
}

/**
 * Dismissible "What's New" notice for the Refer a Friend update.
 * Shown until the visitor dismisses this version; bump WHATS_NEW_VERSION for future updates.
 */
export function WhatsNewBanner({ onOpenRefer, overlayNav = false }: WhatsNewBannerProps) {
  const [dismissedVersion, setDismissedVersion] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WHATS_NEW_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  if (dismissedVersion === WHATS_NEW_VERSION) return null;

  const dismiss = () => {
    setDismissedVersion(WHATS_NEW_VERSION);
    try {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, WHATS_NEW_VERSION);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      className={`relative z-20 max-w-[1440px] w-full mx-auto px-5 sm:px-6 lg:px-10 pt-3 ${
        overlayNav ? 'mt-[60px] lg:mt-[68px]' : ''
      }`}
    >
      <div
        role="region"
        aria-label="What's new"
        className="rounded-2xl glass-elevated !border-[#FFD100]/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-xl glass-gold text-[#141414] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="font-display text-sm font-bold text-[#FFFFFF] flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#E61E2A] text-[#141414] text-[10px] font-mono uppercase tracking-wider">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                New
              </span>
              <span>Refer a Friend is live</span>
            </p>
            <p className="text-xs sm:text-sm text-[#D2D2D2] leading-snug">
              Generate access keys to share with friends — 2 keys every 28 days to start, with
              more keys and longer access the more hours you watch. Reach Legend to hand out
              Lifetime keys.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              dismiss();
              onOpenRefer();
            }}
            className="px-3.5 py-1.5 rounded-xl glass-gold text-xs font-bold whitespace-nowrap text-[#141414] cursor-pointer"
          >
            Open Refer a Friend
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss update notice"
            className="w-8 h-8 rounded-xl glass-control text-[#D2D2D2] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
